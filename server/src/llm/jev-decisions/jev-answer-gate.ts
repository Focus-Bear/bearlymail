import { JEV_QUESTION_TYPES } from "../../constants/jev.constants";
import type { JevAnswer } from "../jev-system-one";
import { jevAnswerConfidence } from "./jev-answer.helpers";
import { scoreSpread } from "./jev-answer-metrics";
import type { JevDecisionDefinition } from "./jev-decision.types";

type GateSettings = Pick<
  JevDecisionDefinition<unknown>,
  "minConfidence" | "scoreSpreadGate"
>;

/**
 * Whether one answer is certain enough to use without the LLM fallback: a
 * spread-gated Score answer on its standard deviation in points, every other
 * answer on Jev's documented confidence.
 */
export function isAnswerTrusted(
  key: string,
  answer: JevAnswer,
  { minConfidence, scoreSpreadGate }: GateSettings,
): boolean {
  const levels = scoreSpreadGate?.levels[key];
  if (levels && answer.type === JEV_QUESTION_TYPES.SCORE)
    return (
      scoreSpread(answer.probabilities, levels) <=
      scoreSpreadGate.maxSpreadPoints
    );
  return jevAnswerConfidence(answer) >= minConfidence;
}
