import { JEV_QUESTION_TYPES } from "../../constants/jev.constants";
import type { JevAnswer } from "../jev-system-one";
import { jevAnswerConfidence } from "./jev-answer.helpers";

/** Levels either side of the most probable one that still count as "near" it. */
const ADJACENT_LEVEL_DISTANCE = 1;

/**
 * Alternative confidence measures for one Jev answer, so acceptance rules
 * other than "minimum documented confidence" can be evaluated from logs.
 */
export interface JevAnswerMetrics {
  key: string;
  /** Jev's documented confidence, which acceptance gates on unless the decision sets another rule. */
  confidence: number;
  /** Yes/no answers: the raw P(yes). */
  probabilityYes?: number;
  /** Score answers with known level values: the interpolated score, rounded. */
  points?: number;
  /** Score answers with known level values: standard deviation of the score in points. */
  pointsSpread?: number;
  /** Score answers: probability within one level of the most probable level. */
  adjacentMass?: number;
}

/**
 * Value at a fractional level position (Jev's Score is an expected level
 * index), linearly interpolated between the neighbouring levels.
 */
export function interpolateLevel(
  position: number,
  values: readonly number[],
): number {
  const lower = values[Math.floor(position)];
  const upper = values[Math.ceil(position)];
  const fraction = position - Math.floor(position);
  return lower + (upper - lower) * fraction;
}

/** [level index, probability] pairs; Score probabilities are keyed by level index. */
function levelProbabilities(
  probabilities: Record<string, number>,
): [number, number][] {
  return Object.entries(probabilities).map(([level, probability]) => [
    Number(level),
    probability,
  ]);
}

function totalProbability(levels: [number, number][]): number {
  return levels.reduce((sum, [, probability]) => sum + probability, 0);
}

/** Standard deviation of a Score answer in points; 0 when it has no probability mass. */
export function scoreSpread(
  probabilities: Record<string, number>,
  values: readonly number[],
): number {
  const levels = levelProbabilities(probabilities);
  const total = totalProbability(levels);
  if (total <= 0) return 0;
  const weightedSum = (term: (value: number) => number) =>
    levels.reduce(
      (sum, [level, probability]) => sum + probability * term(values[level]),
      0,
    ) / total;
  const mean = weightedSum((value) => value);
  const variance = weightedSum((value) => (value - mean) ** 2);
  return Math.sqrt(variance);
}

function mostProbableLevel(levels: [number, number][]): number {
  return levels.reduce((best, current) =>
    current[1] > best[1] ? current : best,
  )[0];
}

/**
 * Share of a Score answer's probability within one level of its most probable
 * level: a 73%/27% split between adjacent levels reads as 1.0 here.
 */
export function adjacentLevelMass(
  probabilities: Record<string, number>,
): number {
  const levels = levelProbabilities(probabilities);
  const total = totalProbability(levels);
  if (!levels.length || total <= 0) return 0;
  const top = mostProbableLevel(levels);
  const near = levels
    .filter(([level]) => Math.abs(level - top) <= ADJACENT_LEVEL_DISTANCE)
    .reduce((sum, [, probability]) => sum + probability, 0);
  return near / total;
}

/** `levels`: point value of each Score level, when the decision defines them. */
export function measureAnswer(
  key: string,
  answer: JevAnswer,
  levels?: readonly number[],
): JevAnswerMetrics {
  const metrics: JevAnswerMetrics = {
    key,
    confidence: jevAnswerConfidence(answer),
  };
  if (answer.type === JEV_QUESTION_TYPES.NOUL)
    return { ...metrics, probabilityYes: answer.noul };
  if (answer.type !== JEV_QUESTION_TYPES.SCORE) return metrics;
  const adjacentMass = adjacentLevelMass(answer.probabilities);
  if (!levels) return { ...metrics, adjacentMass };
  return {
    ...metrics,
    points: Math.round(interpolateLevel(answer.score, levels)),
    pointsSpread: scoreSpread(answer.probabilities, levels),
    adjacentMass,
  };
}

/** The answer that set the decision's (minimum) confidence; null when none were used. */
export function weakestAnswerKey(metrics: JevAnswerMetrics[]): string | null {
  if (!metrics.length) return null;
  return metrics.reduce((weakest, current) =>
    current.confidence < weakest.confidence ? current : weakest,
  ).key;
}
