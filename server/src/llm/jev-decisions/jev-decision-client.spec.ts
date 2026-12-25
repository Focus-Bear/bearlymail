import {
  JEV,
  JEV_DECISION_KINDS,
  JEV_DECISIONS,
  JEV_DISABLED_DECISION_KINDS,
} from "../../constants/jev.constants";
import { ENV_BOOLEAN_STRING } from "../../constants/service-constants";
import { LLMProvider, type LLMRequest } from "../llm.types";
import {
  LLM_OP_EVALUATE_WORKFLOW_CONDITION,
  LLM_OP_INCREMENTAL_PRIORITY_CHECK,
  LLM_OP_JEV_DECISION_AUDIT,
} from "../llm-operations";
import { isJevDecisionEnabled, JevDecisionClient } from "./jev-decision-client";

const API_KEY = "test-only";
const REQUEST: LLMRequest = {
  prompt: "CONDITION: asks us to pay an invoice\nBODY: Please pay invoice 104.",
  systemPrompt: "You are an email classifier.",
  operation: LLM_OP_EVALUATE_WORKFLOW_CONDITION,
  jevDecision: { kind: JEV_DECISION_KINDS.WORKFLOW_CONDITION, input: {} },
};
const jevResponse = (noul: number) => ({
  model: JEV.DEFAULT_MODEL,
  answers: { matches: { type: "noul", noul } },
  usage: { input_tokens: 200, output_tokens: 5 },
});

describe("JevDecisionClient", () => {
  const usage = { logUsage: jest.fn().mockResolvedValue(undefined) };
  const logger = { warn: jest.fn(), log: jest.fn() };
  let config: Record<string, string | undefined>;
  const NEVER_SAMPLED = () => 1;
  const ALWAYS_SAMPLED = () => 0;
  const client = new JevDecisionClient(
    (key) => config[key],
    logger,
    usage,
    NEVER_SAMPLED,
  );
  const decideOutput = async (
    ...args: Parameters<JevDecisionClient["decide"]>
  ) => (await client.decide(...args)).output;
  let fetchMock: jest.SpyInstance;
  const respondWith = (body: unknown) =>
    fetchMock.mockResolvedValue(new Response(JSON.stringify(body)));

  const CREDENTIALS = { apiKey: API_KEY };

  beforeEach(() => {
    jest.clearAllMocks();
    config = {};
    fetchMock = jest.spyOn(global, "fetch");
  });
  afterEach(() => jest.restoreAllMocks());

  it("returns the caller's JSON contract when Jev is confident", async () => {
    respondWith(jevResponse(0.99));
    expect(await decideOutput(REQUEST, "user-1", CREDENTIALS)).toBe(
      '{"matches":true}',
    );
    expect(usage.logUsage).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user-1",
        operation: LLM_OP_EVALUATE_WORKFLOW_CONDITION,
        provider: JEV.PROVIDER,
        totalTokens: 205,
      }),
    );
    expect(logger.log).toHaveBeenCalledWith(
      "[JEV-CONFIDENCE] decision=evaluate-workflow-condition outcome=accepted confidence=0.98 threshold=0.80",
    );
  });

  it("sends the policy once in state rather than in every question", async () => {
    respondWith(jevResponse(0.01));
    await client.decide(REQUEST, undefined, CREDENTIALS);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(body.state.policyAndInput).toBe(
      `${REQUEST.systemPrompt}\n\n${REQUEST.prompt}`,
    );
    expect(body.questions.matches.instructions).not.toContain(REQUEST.prompt);
    expect(body.questions.matches.instructions).toContain(
      JEV_DECISIONS.POLICY_REFERENCE,
    );
  });

  it("falls back when an answer is below the confidence threshold", async () => {
    respondWith(jevResponse(0.6));
    expect(await decideOutput(REQUEST, undefined, CREDENTIALS)).toBeNull();
    expect(logger.log).toHaveBeenCalledWith(
      "[JEV-CONFIDENCE] decision=evaluate-workflow-condition outcome=below_threshold confidence=0.20 threshold=0.80",
    );
  });

  it("falls back when the contract needs generated text", async () => {
    respondWith({
      model: JEV.DEFAULT_MODEL,
      answers: {
        risk: {
          type: "choice",
          choice: "phishing",
          confidence: 1,
          probabilities: { legitimate: 0, phishing: 1, uncertain: 0 },
        },
      },
      usage: { input_tokens: 1, output_tokens: 1 },
    });
    expect(
      await decideOutput(
        {
          ...REQUEST,
          jevDecision: {
            kind: JEV_DECISION_KINDS.PHISHING_CLEARANCE,
            input: {},
          },
        },
        undefined,
        CREDENTIALS,
      ),
    ).toBeNull();
    expect(logger.log).toHaveBeenCalledWith(
      expect.stringContaining(
        "decision=check-phishing-only outcome=needs_generation",
      ),
    );
  });

  it.each([
    [
      "the request has no decision",
      { ...REQUEST, jevDecision: undefined },
      {},
      CREDENTIALS,
    ],
    ["no credentials may be used", REQUEST, {}, null],
    [
      "decisions are disabled",
      REQUEST,
      { [JEV_DECISIONS.ENABLED_ENV]: ENV_BOOLEAN_STRING.FALSE },
      CREDENTIALS,
    ],
  ])(
    "makes no request when %s",
    async (_case, request, overrides, credentials) => {
      config = { ...config, ...overrides };
      expect(await decideOutput(request, undefined, credentials)).toBeNull();
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("reports a refused key and falls back", async () => {
    fetchMock.mockResolvedValue(new Response("", { status: 403 }));
    const onRejected = jest.fn();
    expect(
      await decideOutput(REQUEST, "user-1", {
        apiKey: "user-jev-key",
        onRejected,
      }),
    ).toBeNull();
    expect(onRejected).toHaveBeenCalledTimes(1);
  });

  describe("priority shadow", () => {
    const PRIORITY_REQUEST: LLMRequest = {
      prompt: "Score this email.",
      jevDecision: {
        kind: JEV_DECISION_KINDS.PRIORITY_SCORES,
        input: { assignedCategoryName: "Investors", hasGoals: false },
      },
    };
    const respondWithUrgency = (confidence: number) =>
      respondWith({
        model: JEV.DEFAULT_MODEL,
        answers: {
          newsletter: { type: "noul", noul: 0.01 },
          urgencyScore: {
            type: "score",
            score: 3,
            confidence,
            probabilities: {
              "0": 0,
              "1": 0,
              "2": 1 - confidence,
              "3": confidence,
              "4": 0,
            },
          },
        },
        usage: { input_tokens: 1, output_tokens: 1 },
      });
    const shadowLines = () =>
      logger.log.mock.calls
        .map(([line]) => line as string)
        .filter((line) => line.startsWith("[JEV-DECISION-SHADOW]"));

    it("logs answer metrics beside the confidence line, accepted or not", async () => {
      respondWithUrgency(0.95);
      await client.decide(PRIORITY_REQUEST, undefined, CREDENTIALS);
      expect(logger.log).toHaveBeenCalledWith(
        expect.stringMatching(
          /^\[JEV-ANSWER-METRICS\] decision=prioritise-email-prompts outcome=accepted .* urgencyScore\.points=75 /,
        ),
      );
    });

    it("audits a sampled accepted answer against the fallback's", async () => {
      respondWithUrgency(0.95);
      const sampledClient = new JevDecisionClient(
        (key) => config[key],
        logger,
        usage,
        ALWAYS_SAMPLED,
      );
      const attempt = await sampledClient.decide(
        PRIORITY_REQUEST,
        undefined,
        CREDENTIALS,
      );
      expect(JSON.parse(attempt.output ?? "").result.urgencyScore).toBe(75);
      const generate = jest.fn((request: LLMRequest) => {
        request.onProviderResolved?.(LLMProvider.BEDROCK);
        return Promise.resolve(
          '{"result":{"urgencyScore":20,"goalAlignmentScore":0}}',
        );
      });
      attempt.auditAccepted(generate);
      await new Promise(setImmediate);
      expect(generate).toHaveBeenCalledWith(
        expect.objectContaining({
          operation: LLM_OP_JEV_DECISION_AUDIT,
          jevDecision: undefined,
        }),
      );
      expect(shadowLines()).toEqual([
        expect.stringMatching(
          /fallback_provider=bedrock agreed=false urgency_agreed=false jev_urgency=75 fallback_urgency=20 .* outcome=accepted$/,
        ),
      ]);
    });

    it("never audits a below-threshold answer or a decision without shadow", async () => {
      const sampledClient = new JevDecisionClient(
        (key) => config[key],
        logger,
        usage,
        ALWAYS_SAMPLED,
      );
      respondWithUrgency(0.6);
      const declined = await sampledClient.decide(
        PRIORITY_REQUEST,
        undefined,
        CREDENTIALS,
      );
      respondWith(jevResponse(0.99));
      const unshadowed = await sampledClient.decide(
        REQUEST,
        undefined,
        CREDENTIALS,
      );
      const generate = jest.fn().mockResolvedValue("{}");
      declined.auditAccepted(generate);
      unshadowed.auditAccepted(generate);
      expect(unshadowed.output).not.toBeNull();
      expect(generate).not.toHaveBeenCalled();
    });

    it("returns the accepted output unchanged and never compares it outside the sample", async () => {
      respondWithUrgency(0.95);
      const attempt = await client.decide(
        PRIORITY_REQUEST,
        undefined,
        CREDENTIALS,
      );
      expect(JSON.parse(attempt.output ?? "").result.urgencyScore).toBe(75);
      attempt.compareWithFallback(
        '{"result":{"urgencyScore":0,"goalAlignmentScore":0}}',
        "gemini",
      );
      expect(shadowLines()).toEqual([]);
    });

    it("compares a below-threshold answer with the fallback's", async () => {
      respondWithUrgency(0.6);
      const attempt = await client.decide(
        PRIORITY_REQUEST,
        undefined,
        CREDENTIALS,
      );
      expect(attempt.output).toBeNull();
      attempt.compareWithFallback(
        '{"result":{"urgencyScore":80,"goalAlignmentScore":0}}',
        "gemini",
      );
      expect(shadowLines()).toEqual([
        expect.stringContaining(
          "fallback_provider=gemini agreed=true urgency_agreed=true jev_urgency=75 fallback_urgency=80",
        ),
      ]);
    });

    it("does not shadow decisions that have not opted in", async () => {
      respondWith(jevResponse(0.6));
      const attempt = await client.decide(REQUEST, undefined, CREDENTIALS);
      attempt.compareWithFallback('{"matches":true}', "gemini");
      expect(logger.log).toHaveBeenCalledTimes(1);
    });
  });

  describe("incremental check unsure default", () => {
    const INCREMENTAL_REQUEST: LLMRequest = {
      prompt: "A new message arrived in this thread.",
      operation: LLM_OP_INCREMENTAL_PRIORITY_CHECK,
      jevDecision: { kind: JEV_DECISION_KINDS.INCREMENTAL_PRIORITY, input: {} },
    };
    const respondWithRecalc = (noul: number) =>
      respondWith({
        model: JEV.DEFAULT_MODEL,
        answers: {
          needsFullRecalc: { type: "noul", noul },
          categoryMightChange: { type: "noul", noul: 0.01 },
          urgencyChange: {
            type: "score",
            score: 2,
            confidence: 0.95,
            probabilities: {
              "0": 0,
              "1": 0.025,
              "2": 0.95,
              "3": 0.025,
              "4": 0,
            },
          },
        },
        usage: { input_tokens: 1, output_tokens: 1 },
      });
    const routeLines = () =>
      logger.log.mock.calls
        .map(([line]) => line as string)
        .filter((line) => line.startsWith("[JEV-ROUTE]"));

    it("recalculates instead of asking the fallback when Jev is unsure", async () => {
      respondWithRecalc(0.4);
      const attempt = await client.decide(
        INCREMENTAL_REQUEST,
        undefined,
        CREDENTIALS,
      );
      expect(JSON.parse(attempt.output ?? "").result).toEqual(
        expect.objectContaining({
          needsFullRecalc: true,
          suggestedUrgencyDelta: 0,
          categoryMightChange: false,
        }),
      );
      expect(attempt.jev.outcome).toBe("unsure_default");
      expect(routeLines()).toEqual([
        expect.stringMatching(
          /decision=incremental-priority-check .* answered_by=jev jev=unsure_default .* fallback_ms=none$/,
        ),
      ]);
      const generate = jest.fn().mockResolvedValue("{}");
      attempt.auditAccepted(generate);
      expect(generate).not.toHaveBeenCalled();
    });

    it("keeps Jev's own answer when it is confident", async () => {
      respondWithRecalc(0.01);
      const attempt = await client.decide(
        INCREMENTAL_REQUEST,
        undefined,
        CREDENTIALS,
      );
      expect(JSON.parse(attempt.output ?? "").result.needsFullRecalc).toBe(
        false,
      );
      expect(attempt.jev.outcome).toBe("accepted");
    });

    it("audits a sampled unsure default against the fallback as below threshold", async () => {
      respondWithRecalc(0.4);
      const sampledClient = new JevDecisionClient(
        (key) => config[key],
        logger,
        usage,
        ALWAYS_SAMPLED,
      );
      const attempt = await sampledClient.decide(
        INCREMENTAL_REQUEST,
        undefined,
        CREDENTIALS,
      );
      const generate = jest.fn((request: LLMRequest) => {
        request.onProviderResolved?.(LLMProvider.GEMINI);
        return Promise.resolve(
          '{"result":{"needsFullRecalc":true,"suggestedUrgencyDelta":0}}',
        );
      });
      attempt.auditAccepted(generate);
      await new Promise(setImmediate);
      expect(generate).toHaveBeenCalledWith(
        expect.objectContaining({ operation: LLM_OP_JEV_DECISION_AUDIT }),
      );
      expect(
        logger.log.mock.calls
          .map(([line]) => line as string)
          .filter((line) => line.startsWith("[JEV-DECISION-SHADOW]")),
      ).toEqual([
        expect.stringMatching(
          /decision=incremental-priority-check .* jev_recalc=false fallback_recalc=true .* outcome=below_threshold$/,
        ),
      ]);
    });

    it("still falls back when Jev errors", async () => {
      fetchMock.mockRejectedValue(new Error("timeout"));
      const attempt = await client.decide(
        INCREMENTAL_REQUEST,
        undefined,
        CREDENTIALS,
      );
      expect(attempt.output).toBeNull();
      expect(attempt.jev.outcome).toBe("error");
    });
  });

  it("falls back with a content-free warning when Jev fails", async () => {
    fetchMock.mockRejectedValue(new Error("Please pay invoice 104"));
    expect(await decideOutput(REQUEST, undefined, CREDENTIALS)).toBeNull();
    expect(logger.warn).toHaveBeenCalledWith(
      expect.not.stringContaining("invoice"),
    );
  });

  describe("route telemetry", () => {
    it("reports the outcome, latency and input-only cost of an answer", async () => {
      respondWith({
        ...jevResponse(0.99),
        usage: { input_tokens: 1_000_000, output_tokens: 7 },
      });
      const { jev } = await client.decide(REQUEST, undefined, CREDENTIALS);
      expect(jev.outcome).toBe("accepted");
      expect(jev.latencyMs).toEqual(expect.any(Number));
      // Jev bills input tokens only.
      expect(jev.costUsd).toBeCloseTo(0.042);
    });

    it("reports an error when Jev fails, and skipped when it is not asked", async () => {
      fetchMock.mockRejectedValue(new Error("timeout"));
      const failed = await client.decide(REQUEST, undefined, CREDENTIALS);
      expect(failed.jev).toEqual(
        expect.objectContaining({ outcome: "error", costUsd: null }),
      );
      const skipped = await client.decide(REQUEST, undefined, null);
      expect(skipped.jev).toEqual({
        outcome: "skipped",
        latencyMs: null,
        costUsd: null,
      });
    });
  });

  describe("per-task switches", () => {
    const enabled = (
      env: Record<string, string>,
      disabledKinds?: ReadonlySet<string>,
    ) =>
      isJevDecisionEnabled(
        (key) => env[key],
        JEV_DECISION_KINDS.WORKFLOW_CONDITION,
        disabledKinds,
      );

    it("runs every task unless the global kill switch is off", () => {
      expect(enabled({})).toBe(true);
      expect(
        enabled({ [JEV_DECISIONS.ENABLED_ENV]: ENV_BOOLEAN_STRING.FALSE }),
      ).toBe(false);
    });

    it("skips a task listed in the disabled kinds", () => {
      expect(
        enabled({}, new Set(["other", JEV_DECISION_KINDS.WORKFLOW_CONDITION])),
      ).toBe(false);
    });

    it("ships with every decision kind on", () => {
      expect(JEV_DISABLED_DECISION_KINDS.size).toBe(0);
    });

    it("never asks Jev when the kill switch is off", async () => {
      config = { [JEV_DECISIONS.ENABLED_ENV]: ENV_BOOLEAN_STRING.FALSE };
      expect(await decideOutput(REQUEST, undefined, CREDENTIALS)).toBeNull();
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });
});
