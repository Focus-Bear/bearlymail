import { theme } from 'theme/theme';

export const PRIORITY_SCORE_MAX = 100;
/**
 * Points a single factor bar spans. Real contributions are far smaller than the
 * total (urgency ±40, goal alignment 0–40, sentiment 0–30), so scaling each bar
 * to the full 100 would leave them all nearly empty.
 */
export const FACTOR_BAR_MAX_POINTS = 50;

export interface ScoreFactor {
  factor: string;
  value: number;
  description: string;
}

export interface ScoreBarSegment {
  key: string;
  color: string;
  /** Width as a percentage of the whole track. */
  widthPercent: number;
}

const clampPercent = (percent: number): number => Math.min(Math.max(percent, 0), PRIORITY_SCORE_MAX);

/** The colour a factor gets everywhere in the popup, by its position in the breakdown. */
export function factorColor(index: number, value: number): string {
  if (value < 0) {
    return theme.colors.error.main;
  }
  const palette = theme.colors.priorityPopup.factorPalette;
  return palette[index % palette.length];
}

/**
 * Splits the total score into one coloured segment per positive factor.
 * Negative factors (e.g. "already read") pull the total below the sum of the
 * positives, so the positives share the score proportionally — the bar always
 * ends at the score itself.
 */
export function scoreBarSegments(breakdown: ScoreFactor[], score: number): ScoreBarSegment[] {
  const filledPercent = clampPercent(score);
  const positiveTotal = breakdown.reduce((sum, item) => sum + Math.max(item.value, 0), 0);
  if (filledPercent === 0 || positiveTotal === 0) {
    return [];
  }
  return breakdown
    .map((item, index) => ({
      key: `${index}-${item.factor}`,
      color: factorColor(index, item.value),
      widthPercent: (Math.max(item.value, 0) / positiveTotal) * filledPercent,
    }))
    .filter(segment => segment.widthPercent > 0);
}

/** How full a single factor's bar is, as a percentage. */
export function factorBarPercent(value: number): number {
  return clampPercent((Math.abs(value) / FACTOR_BAR_MAX_POINTS) * PRIORITY_SCORE_MAX);
}
