import {
  JEV_DECISION_KINDS,
  JEV_DECISIONS,
  JEV_QUESTION_TYPES,
  JEV_ROLLOUT,
} from "../../constants/jev.constants";
import { RULE_SANITY_VERDICTS } from "../../constants/rule-sanity.constants";
import {
  chosen,
  formatConfidence,
  isYes,
  jevAnswerConfidence,
  noulQuestion,
  trackAnswers,
} from "./jev-answer.helpers";
import type { JevDecisionRegistry } from "./jev-decision.types";

type ExtractionGateKinds =
  | typeof JEV_DECISION_KINDS.MEETING_PROPOSAL_GATE
  | typeof JEV_DECISION_KINDS.RULE_SANITY_ACCEPT;

/** detect-meeting-proposal.md's "no proposal" answer, field for field. */
const NO_MEETING_PROPOSAL = {
  hasProposal: false,
  bookingInvited: false,
  proposedLocalTime: null,
  proposedLocalTimeEnd: null,
  proposedLocalDate: null,
  proposedTimezone: null,
  proposedTimeText: null,
  topic: null,
  durationMinutes: null,
} as const;

/**
 * Gates in front of prompts that write something: Jev answers the common case
 * that needs no writing ("nothing to extract", "rule is fine as written"), and
 * anything else (or anything it is unsure about) goes to the prompt.
 */
export const EXTRACTION_GATE_DECISIONS: Pick<
  JevDecisionRegistry,
  ExtractionGateKinds
> = {
  // Most viewed emails propose no meeting. When there is one, the prompt
  // still extracts the time, timezone and booking flag; Jev never does.
  [JEV_DECISION_KINDS.MEETING_PROPOSAL_GATE]: {
    minConfidence: JEV_DECISIONS.STANDARD_MIN_CONFIDENCE,
    rollout: JEV_ROLLOUT.OPT_IN,
    questions: () => ({
      hasProposal: noulQuestion(
        "Does the latest email propose, accept or confirm a live meeting or call with a concrete date, day, time or window (a named day without a time counts; a confirmation can inherit the day from the earlier thread)? A vague 'sometime next week', a bare time with no day anywhere, and dates in quote-attribution headers do not count.",
      ),
    }),
    compose: (_input, answers) => {
      const tracked = trackAnswers(answers);
      const hasProposal = isYes(tracked.read("hasProposal"));
      return {
        // bookingInvited needs no question: the caller only honours it
        // alongside a proposal.
        output: NO_MEETING_PROPOSAL,
        generationRequired: hasProposal,
        usedKeys: tracked.usedKeys(),
      };
    },
  },
  // A rejection must name the better category and a revision must write the
  // corrected rule, so Jev only signs off rules that are sound as written.
  [JEV_DECISION_KINDS.RULE_SANITY_ACCEPT]: {
    minConfidence: JEV_DECISIONS.STANDARD_MIN_CONFIDENCE,
    rollout: JEV_ROLLOUT.OPT_IN,
    questions: () => ({
      verdict: {
        type: JEV_QUESTION_TYPES.CHOICE,
        instructions:
          "Judge whether the draft category rule should be persisted under the supplied policy, weighing the sample emails and any sub-stream or GitHub-fact true/false-positive breakdown.",
        criteria: {
          [RULE_SANITY_VERDICTS.ACCEPT]: "Rule is sound as written",
          [RULE_SANITY_VERDICTS.REJECT]:
            "Rule is fundamentally wrong for this category",
          [RULE_SANITY_VERDICTS.REVISE]:
            "Rule needs a concrete change before acceptance",
        },
      },
    }),
    compose: (_input, answers) => {
      const tracked = trackAnswers(answers);
      const answer = tracked.read("verdict");
      return {
        output: {
          verdict: RULE_SANITY_VERDICTS.ACCEPT,
          confidence: jevAnswerConfidence(answer),
          reason: `Jev judged the rule sound as written (confidence ${formatConfidence(answer)}).`,
          betterCategoryName: null,
          suggestedRevision: null,
        },
        generationRequired: chosen(answer) !== RULE_SANITY_VERDICTS.ACCEPT,
        usedKeys: tracked.usedKeys(),
      };
    },
  },
};
