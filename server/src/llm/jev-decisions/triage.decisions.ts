import {
  JEV_DECISION_KINDS,
  JEV_DECISIONS,
} from "../../constants/jev.constants";
import type { JevAnswer } from "../jev-system-one";
import { isYes, jevAnswerConfidence, noulQuestion } from "./jev-answer.helpers";
import type { JevDecisionRegistry } from "./jev-decision.types";

const MIN_CONFIDENCE = JEV_DECISIONS.STANDARD_MIN_CONFIDENCE;

function questionKey(index: number): string {
  return `email_${index}`;
}

/**
 * Skipping re-analysis is the only outcome that can leave a stale score, so
 * only a confident "no" skips; a yes, an unsure answer or a missing one sends
 * the email to full analysis (itself Jev-first).
 */
function isConfidentSkip(answer: JevAnswer | undefined): boolean {
  return (
    answer !== undefined &&
    !isYes(answer) &&
    jevAnswerConfidence(answer) >= MIN_CONFIDENCE
  );
}

type TriageKinds = typeof JEV_DECISION_KINDS.BATCH_PRIORITY_TRIAGE;

/**
 * `batch-priority-triage.md`: one yes/no per email ("does it need a full
 * re-analysis?"), in the `{ results: [{ key, needsReanalysis }] }` contract
 * the priority analyzer parses. Uncertain emails are re-analysed rather than
 * handed to the LLM, so the triage prompt only runs when Jev is unavailable.
 */
export const TRIAGE_DECISIONS: Pick<JevDecisionRegistry, TriageKinds> = {
  [JEV_DECISION_KINDS.BATCH_PRIORITY_TRIAGE]: {
    minConfidence: MIN_CONFIDENCE,
    questions: ({ emailKeys }) =>
      Object.fromEntries(
        emailKeys.map((key, index) => [
          questionKey(index),
          noulQuestion(
            `Does the email with key "${key}" need a full priority and category re-analysis under the supplied policy?`,
          ),
        ]),
      ),
    compose: ({ emailKeys }, answers) => {
      const skipKeys = emailKeys
        .map((_key, index) => questionKey(index))
        .filter((key) => isConfidentSkip(answers[key]));
      const skipped = new Set(skipKeys);
      return {
        output: {
          results: emailKeys.map((key, index) => ({
            key,
            needsReanalysis: !skipped.has(questionKey(index)),
            reason: "Jev decision (no generated explanation)",
          })),
        },
        generationRequired: false,
        usedKeys: skipKeys,
      };
    },
  },
};
