import {
  JEV_DECISION_KINDS,
  JEV_DECISIONS,
} from "../../constants/jev.constants";
import { JEV_OUTCOMES } from "../jev-confidence-log";
import type { JevAnswer } from "../jev-system-one";
import { JEV_DECISION_REGISTRY } from "./jev-decision.registry";
import type { JevDecisionShadow } from "./jev-decision.types";
import {
  formatJevAnswerMetricsRecord,
  formatJevDecisionShadowRecord,
  type JevShadowInput,
  parseFallbackResult,
  startJevDecisionShadow,
} from "./jev-decision-shadow";

/** Nest colours its log lines, so production messages end in an ANSI reset. */
const ANSI_RESET = "\u001b[39m";
const PRIORITY = JEV_DECISION_REGISTRY[JEV_DECISION_KINDS.PRIORITY_SCORES];
const INCREMENTAL =
  JEV_DECISION_REGISTRY[JEV_DECISION_KINDS.INCREMENTAL_PRIORITY];

const PRIORITY_ANSWERS: Record<string, JevAnswer> = {
  newsletter: { type: "noul", noul: 0.15 },
  urgencyScore: {
    type: "score",
    score: 3.73,
    confidence: 0.73,
    probabilities: { "0": 0, "1": 0, "2": 0, "3": 0.27, "4": 0.73 },
  },
};
const PRIORITY_INPUT = { assignedCategoryName: "Investors", hasGoals: false };

const INCREMENTAL_ANSWERS: Record<string, JevAnswer> = {
  needsFullRecalc: { type: "noul", noul: 0.1 },
  categoryMightChange: { type: "noul", noul: 0.05 },
  urgencyChange: {
    type: "score",
    score: 2.6,
    confidence: 0.6,
    probabilities: { "0": 0, "1": 0, "2": 0.4, "3": 0.6, "4": 0 },
  },
};

const METRICS_LINE =
  "[JEV-ANSWER-METRICS] decision=prioritise-email-prompts outcome=below_threshold confidence=0.70 threshold=0.80 min_key=newsletter newsletter.conf=0.70 newsletter.p_yes=0.15 urgencyScore.conf=0.73 urgencyScore.points=93 urgencyScore.sd=11.10 urgencyScore.adj=1.00";
const SHADOW_LINE =
  "[JEV-DECISION-SHADOW] decision=prioritise-email-prompts confidence=0.70 min_key=newsletter fallback_provider=gemini agreed=false urgency_agreed=false jev_urgency=93 fallback_urgency=60 goal_agreed=true jev_goal=0 fallback_goal=5 newsletter.conf=0.70 newsletter.p_yes=0.15 urgencyScore.conf=0.73 urgencyScore.points=93 urgencyScore.sd=11.10 urgencyScore.adj=1.00 outcome=below_threshold";

function priorityShadowInput(
  overrides: Partial<JevShadowInput> = {},
): JevShadowInput {
  const outcome = PRIORITY.compose(PRIORITY_INPUT, PRIORITY_ANSWERS);
  return {
    decision: JEV_DECISION_KINDS.PRIORITY_SCORES,
    shadow: PRIORITY.shadow as JevDecisionShadow,
    outcome: JEV_OUTCOMES.BELOW_THRESHOLD,
    confidence: 0.7,
    threshold: JEV_DECISIONS.STANDARD_MIN_CONFIDENCE,
    answers: PRIORITY_ANSWERS,
    usedKeys: outcome.usedKeys,
    jevOutput: outcome.output,
    isAuditSampled: false,
    ...overrides,
  };
}

describe("jev decision shadow logging", () => {
  const logger = { log: jest.fn(), warn: jest.fn() };
  beforeEach(() => jest.clearAllMocks());

  describe("startJevDecisionShadow", () => {
    it("logs answer metrics for every answer", () => {
      startJevDecisionShadow(logger, priorityShadowInput());
      expect(logger.log).toHaveBeenCalledWith(METRICS_LINE);
    });

    it("logs a trial answer after the used ones, never as the weakest, and never in the output", () => {
      const goalInput = { assignedCategoryName: "Investors", hasGoals: true };
      const answers: Record<string, JevAnswer> = {
        ...PRIORITY_ANSWERS,
        goalAlignmentScore: {
          type: "score",
          score: 1,
          confidence: 0.9,
          probabilities: { "0": 0.05, "1": 0.9, "2": 0.05, "3": 0, "4": 0 },
        },
        goalAlignmentTrial: {
          type: "score",
          score: 0.5,
          confidence: 0.5,
          probabilities: { "0": 0.5, "1": 0.5, "2": 0, "3": 0 },
        },
      };
      const outcome = PRIORITY.compose(goalInput, answers);
      startJevDecisionShadow(
        logger,
        priorityShadowInput({
          answers,
          usedKeys: outcome.usedKeys,
          jevOutput: outcome.output,
        }),
      );
      expect(outcome.usedKeys).not.toContain("goalAlignmentTrial");
      const [line] = logger.log.mock.calls[0] as [string];
      expect(line).toContain("min_key=newsletter ");
      expect(line).toMatch(
        / goalAlignmentScore\.adj=1\.00 goalAlignmentTrial\.conf=0\.50 goalAlignmentTrial\.points=28 goalAlignmentTrial\.sd=17\.50 goalAlignmentTrial\.adj=1\.00$/,
      );
    });

    it("logs Jev's composed scores next to the fallback's when Jev was below threshold", () => {
      const compare = startJevDecisionShadow(logger, priorityShadowInput());
      compare(
        '```json\n{"result":{"urgencyScore":60,"goalAlignmentScore":5}}\n```',
        "gemini",
      );
      expect(logger.log).toHaveBeenLastCalledWith(SHADOW_LINE);
    });

    it("compares a sampled accepted answer, marked outcome=accepted", () => {
      const compare = startJevDecisionShadow(
        logger,
        priorityShadowInput({
          outcome: JEV_OUTCOMES.ACCEPTED,
          confidence: 0.9,
          isAuditSampled: true,
        }),
      );
      compare(
        '{"result":{"urgencyScore":90,"goalAlignmentScore":0}}',
        "bedrock",
      );
      expect(logger.log).toHaveBeenLastCalledWith(
        expect.stringMatching(
          /^\[JEV-DECISION-SHADOW\] decision=prioritise-email-prompts confidence=0\.90 min_key=newsletter fallback_provider=bedrock agreed=true .* outcome=accepted$/,
        ),
      );
    });

    it("does not compare an accepted answer outside the audit sample", () => {
      const compare = startJevDecisionShadow(
        logger,
        priorityShadowInput({ outcome: JEV_OUTCOMES.ACCEPTED }),
      );
      compare('{"result":{"urgencyScore":60,"goalAlignmentScore":5}}', null);
      expect(logger.log).toHaveBeenCalledTimes(1);
      expect(logger.log).toHaveBeenCalledWith(
        expect.stringContaining("outcome=accepted"),
      );
    });

    it.each([
      ["is not JSON", "Sorry, I cannot help with that."],
      ["is truncated JSON", '{"result":{"urgencyScore":'],
      ["lacks the compared fields", '{"result":{"reasoning":"x"}}'],
    ])("logs nothing and never throws when the fallback %s", (_case, text) => {
      const compare = startJevDecisionShadow(logger, priorityShadowInput());
      expect(() => compare(text, "gemini")).not.toThrow();
      expect(logger.log).toHaveBeenCalledTimes(1);
      expect(logger.warn).not.toHaveBeenCalled();
    });

    it("swallows a failing comparison with a content-free warning", () => {
      const shadow: JevDecisionShadow = {
        scoreLevels: {},
        compare: () => {
          throw new Error("Please pay invoice 104");
        },
      };
      const compare = startJevDecisionShadow(
        logger,
        priorityShadowInput({ shadow }),
      );
      expect(() =>
        compare('{"result":{"urgencyScore":1}}', "gemini"),
      ).not.toThrow();
      expect(logger.warn).toHaveBeenCalledWith(
        expect.not.stringContaining("invoice"),
      );
    });

    it("swallows a failing metrics calculation and compares nothing", () => {
      const compare = startJevDecisionShadow(
        logger,
        priorityShadowInput({ usedKeys: ["missingAnswer"] }),
      );
      compare('{"result":{"urgencyScore":60,"goalAlignmentScore":5}}', null);
      expect(logger.log).not.toHaveBeenCalled();
      expect(logger.warn).toHaveBeenCalledTimes(1);
    });

    it("logs the incremental recalculation verdict and delta from both sides", () => {
      const outcome = INCREMENTAL.compose({}, INCREMENTAL_ANSWERS);
      const compare = startJevDecisionShadow(logger, {
        decision: JEV_DECISION_KINDS.INCREMENTAL_PRIORITY,
        shadow: INCREMENTAL.shadow as JevDecisionShadow,
        outcome: JEV_OUTCOMES.BELOW_THRESHOLD,
        confidence: 0.5,
        threshold: JEV_DECISIONS.INCREMENTAL_PRIORITY_MIN_CONFIDENCE,
        answers: INCREMENTAL_ANSWERS,
        usedKeys: outcome.usedKeys,
        jevOutput: outcome.output,
        isAuditSampled: false,
      });
      compare(
        '{"result":{"needsFullRecalc":true,"reason":"x","suggestedUrgencyDelta":0,"categoryMightChange":false}}',
        "bedrock",
      );
      expect(logger.log).toHaveBeenLastCalledWith(
        "[JEV-DECISION-SHADOW] decision=incremental-priority-check confidence=0.50 min_key=urgencyChange fallback_provider=bedrock agreed=false recalc_agreed=false jev_recalc=false fallback_recalc=true delta_agreed=true jev_delta=9 fallback_delta=0 needsFullRecalc.conf=0.80 needsFullRecalc.p_yes=0.10 urgencyChange.conf=0.60 urgencyChange.points=9 urgencyChange.sd=7.35 urgencyChange.adj=1.00 outcome=below_threshold",
      );
    });
  });

  describe("log line parse stability", () => {
    // The Logs Insights patterns documented on the log tags.
    const METRICS_HEAD =
      /decision=(?<decision>[a-z_-]+) outcome=(?<outcome>[a-z_]+) confidence=(?<confidence>[0-9.]+) threshold=(?<threshold>[0-9.]+) min_key=(?<minKey>[A-Za-z]+)/;
    const SHADOW_HEAD =
      /decision=(?<decision>[a-z_-]+) confidence=(?<confidence>[0-9.]+) min_key=(?<minKey>[A-Za-z]+) fallback_provider=(?<fallbackProvider>[a-z_-]+) agreed=(?<agreed>true|false)/;
    const SHADOW_BANDED =
      /decision=(?<decision>[a-z_-]+) confidence=(?<confidence>[0-9.]+) .* agreed=(?<agreed>true|false)/;
    const NEWSLETTER_P = /newsletter\.p_yes=(?<newsletterP>[0-9.]+)/;
    const URGENCY_ADJ = /urgencyScore\.adj=(?<urgencyAdj>[0-9.]+)/;
    const SHADOW_OUTCOME = /outcome=(?<outcome>accepted|below_threshold)/;

    it("keeps the metrics line parseable with the documented patterns", () => {
      const message = `${METRICS_LINE}${ANSI_RESET}`;
      expect(message.match(METRICS_HEAD)?.groups).toEqual({
        decision: "prioritise-email-prompts",
        outcome: "below_threshold",
        confidence: "0.70",
        threshold: "0.80",
        minKey: "newsletter",
      });
      expect(message.match(NEWSLETTER_P)?.groups?.newsletterP).toBe("0.15");
      expect(message.match(URGENCY_ADJ)?.groups?.urgencyAdj).toBe("1.00");
    });

    it("keeps the shadow line parseable with the documented patterns", () => {
      const message = `${SHADOW_LINE}${ANSI_RESET}`;
      expect(message.match(SHADOW_HEAD)?.groups).toEqual({
        decision: "prioritise-email-prompts",
        confidence: "0.70",
        minKey: "newsletter",
        fallbackProvider: "gemini",
        agreed: "false",
      });
      expect(message.match(SHADOW_BANDED)?.groups?.agreed).toBe("false");
      expect(message.match(SHADOW_OUTCOME)?.groups?.outcome).toBe(
        "below_threshold",
      );
    });

    it("writes 'none' when no answer was used or the provider is unknown", () => {
      expect(
        formatJevAnswerMetricsRecord({
          decision: "d",
          outcome: JEV_OUTCOMES.NEEDS_GENERATION,
          confidence: null,
          threshold: 0.8,
          answers: [],
          trialAnswers: [],
        }),
      ).toBe(
        "[JEV-ANSWER-METRICS] decision=d outcome=needs_generation confidence=none threshold=0.80 min_key=none",
      );
      expect(
        formatJevDecisionShadowRecord({
          decision: "d",
          outcome: JEV_OUTCOMES.BELOW_THRESHOLD,
          confidence: 0.5,
          answers: [],
          trialAnswers: [],
          fallbackProvider: null,
          comparison: { agreed: true, fields: { ratio: 0.333 } },
        }),
      ).toBe(
        "[JEV-DECISION-SHADOW] decision=d confidence=0.50 min_key=none fallback_provider=none agreed=true ratio=0.33 outcome=below_threshold",
      );
    });
  });

  describe("parseFallbackResult", () => {
    it.each([
      ['{"result":{"a":1}}', { a: 1 }],
      ['Here you go: {"a":1} thanks', { a: 1 }],
      ['{"result":"not an object","a":1}', { result: "not an object", a: 1 }],
    ])("reads %p", (text, expected) => {
      expect(parseFallbackResult(text)).toEqual(expected);
    });

    it.each(["", "no json", "{broken", "[1,2]"])(
      "returns null for %p",
      (text) => {
        expect(parseFallbackResult(text)).toBeNull();
      },
    );
  });
});
