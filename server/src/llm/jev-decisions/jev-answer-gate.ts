import { JEV_QUESTION_TYPES } from "../../constants/jev.constants";
import type { JevAnswer } from "../jev-system-one";
import { isYes, jevAnswerConfidence } from "./jev-answer.helpers";
import { scoreSpread } from "./jev-answer-metrics";
import type { JevDecisionDefinition } from "./jev-decision.types";

type GateSettings = Pick<
  JevDecisionDefinition<unknown>,
  "minConfidence" | "scoreSpreadGate" | "noAnswerMinConfidence"
>;

/** Without probability on any level the spread is 0 too, but Jev said nothing. */
function hasProbability(probabilities: Record<string, number>): boolean {
  return Object.values(probabilities).some((probability) => probability > 0);
}

/**
 * Whether one answer is certain enough to use without the LLM fallback: a
 * spread-gated Score answer on its standard deviation in points, a yes/no
 * answer saying "no" on its own bar when the decision sets one, every other
 * answer on Jev's documented confidence.
 */
export function isAnswerTrusted(
  key: string,
  answer: JevAnswer,
  { minConfidence, scoreSpreadGate, noAnswerMinConfidence }: GateSettings,
): boolean {
  const levels = scoreSpreadGate?.levels[key];
  if (levels && answer.type === JEV_QUESTION_TYPES.SCORE)
    return (
      hasProbability(answer.probabilities) &&
      scoreSpread(answer.probabilities, levels) <=
        scoreSpreadGate.maxSpreadPoints
    );
  const noBar = noAnswerMinConfidence?.[key];
  const isNo = answer.type === JEV_QUESTION_TYPES.NOUL && !isYes(answer);
  if (noBar !== undefined && isNo) return jevAnswerConfidence(answer) >= noBar;
  return jevAnswerConfidence(answer) >= minConfidence;
}
