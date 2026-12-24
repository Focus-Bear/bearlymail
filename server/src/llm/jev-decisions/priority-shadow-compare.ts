import type {
  JevContractResult,
  JevShadowComparison,
} from "./jev-decision.types";

/**
 * Scores (0-100) and urgency deltas this close count as the same outcome: one
 * Jev level on the urgency scale, one step on the -30..+30 delta scale. Raw
 * values are logged too, so a different tolerance can be applied later.
 */
export const SCORE_AGREEMENT_TOLERANCE_POINTS = 15;

const BOOLEAN_STRINGS: Record<string, boolean> = { true: true, false: false };

function readInteger(result: JevContractResult, field: string): number | null {
  const value = result[field];
  const numeric = typeof value === "string" ? Number(value) : value;
  return typeof numeric === "number" && Number.isFinite(numeric)
    ? Math.round(numeric)
    : null;
}

function readBoolean(result: JevContractResult, field: string): boolean | null {
  const value = result[field];
  if (typeof value === "boolean") return value;
  return typeof value === "string" ? (BOOLEAN_STRINGS[value] ?? null) : null;
}

function isWithinTolerance(jevValue: number, fallbackValue: number): boolean {
  return Math.abs(jevValue - fallbackValue) <= SCORE_AGREEMENT_TOLERANCE_POINTS;
}

/** Both sides of one numeric field; null when either side lacks it. */
function compareScore(
  jev: JevContractResult,
  fallback: JevContractResult,
  field: string,
): { jev: number; fallback: number; agreed: boolean } | null {
  const jevValue = readInteger(jev, field);
  const fallbackValue = readInteger(fallback, field);
  if (jevValue === null || fallbackValue === null) return null;
  return {
    jev: jevValue,
    fallback: fallbackValue,
    agreed: isWithinTolerance(jevValue, fallbackValue),
  };
}

/**
 * `prioritise-email-prompts`: urgency and goal alignment. The fallback prompt
 * has no newsletter field; Jev's verdict is `newsletter.p_yes` on the line.
 */
export function comparePriorityScores(
  jev: JevContractResult,
  fallback: JevContractResult,
): JevShadowComparison | null {
  const urgency = compareScore(jev, fallback, "urgencyScore");
  const goal = compareScore(jev, fallback, "goalAlignmentScore");
  if (!urgency || !goal) return null;
  return {
    agreed: urgency.agreed && goal.agreed,
    fields: {
      urgency_agreed: urgency.agreed,
      jev_urgency: urgency.jev,
      fallback_urgency: urgency.fallback,
      goal_agreed: goal.agreed,
      jev_goal: goal.jev,
      fallback_goal: goal.fallback,
    },
  };
}

/**
 * `incremental-priority-check`: the recalculation verdict, and the urgency
 * delta, which only matters when Jev would skip the recalculation.
 */
export function compareIncrementalPriority(
  jev: JevContractResult,
  fallback: JevContractResult,
): JevShadowComparison | null {
  const jevRecalc = readBoolean(jev, "needsFullRecalc");
  const fallbackRecalc = readBoolean(fallback, "needsFullRecalc");
  const delta = compareScore(jev, fallback, "suggestedUrgencyDelta");
  if (jevRecalc === null || fallbackRecalc === null || !delta) return null;
  const recalcAgreed = jevRecalc === fallbackRecalc;
  return {
    agreed: recalcAgreed && (jevRecalc || delta.agreed),
    fields: {
      recalc_agreed: recalcAgreed,
      jev_recalc: jevRecalc,
      fallback_recalc: fallbackRecalc,
      delta_agreed: delta.agreed,
      jev_delta: delta.jev,
      fallback_delta: delta.fallback,
    },
  };
}
