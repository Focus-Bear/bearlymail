import {
  NEWSLETTER_DISCOUNT,
  PRIORITY_SCORES,
  SENTIMENT_THRESHOLDS,
} from "../constants/priority-constants";
import type { Email } from "../database/entities/email.entity";
import { detectExplicitUrgency } from "./explicit-urgency.helper";

export const SCORE_CONTRIBUTION_WEIGHTS = {
  SENTIMENT_MULTIPLIER: 30,
  URGENCY_NEUTRAL: 50,
  // Urgency contributes (urgencyScore − URGENCY_NEUTRAL) × URGENCY_WEIGHT,
  // i.e. −40…+40 — symmetric with goal alignment's 0…+40 range.
  URGENCY_WEIGHT: 0.8,
  GOAL_ALIGNMENT_WEIGHT: 0.4,
} as const;

/**
 * Convert the LLM's raw 0–100 dimension scores into the point contributions
 * that sum to the composite priority score. Newsletters have urgency and goal
 * alignment heavily discounted.
 */
export function calculateScoreContributions(llmResult: {
  urgencyScore: number;
  goalAlignmentScore: number;
  sentimentScore?: number;
  category?: string;
}): {
  urgencyScore: number;
  goalAlignmentScore: number;
  sentimentScore: number;
  urgencyContribution: number;
  goalAlignmentContribution: number;
  sentimentContribution: number;
} {
  const goalAlignmentScore = llmResult.goalAlignmentScore || 0;
  const sentimentScore = llmResult.sentimentScore ?? 0;
  const urgencyScore = llmResult.urgencyScore || 0;

  const isNewsletterCategory = NEWSLETTER_DISCOUNT.CATEGORY_PATTERNS.some(
    (pattern) => (llmResult.category || "").toLowerCase().includes(pattern),
  );

  let sentimentContribution = 0;
  if (sentimentScore < SENTIMENT_THRESHOLDS.NEGATIVE) {
    sentimentContribution = Math.round(
      -sentimentScore * SCORE_CONTRIBUTION_WEIGHTS.SENTIMENT_MULTIPLIER,
    );
  }

  let urgencyContribution = Math.round(
    (urgencyScore - SCORE_CONTRIBUTION_WEIGHTS.URGENCY_NEUTRAL) *
      SCORE_CONTRIBUTION_WEIGHTS.URGENCY_WEIGHT,
  );

  let goalAlignmentContribution = Math.round(
    goalAlignmentScore * SCORE_CONTRIBUTION_WEIGHTS.GOAL_ALIGNMENT_WEIGHT,
  );

  if (isNewsletterCategory) {
    urgencyContribution = Math.round(
      urgencyContribution * NEWSLETTER_DISCOUNT.URGENCY_MULTIPLIER,
    );
    goalAlignmentContribution = Math.round(
      goalAlignmentContribution * NEWSLETTER_DISCOUNT.GOAL_ALIGNMENT_MULTIPLIER,
    );
  }

  return {
    urgencyScore,
    goalAlignmentScore,
    sentimentScore,
    urgencyContribution,
    goalAlignmentContribution,
    sentimentContribution,
  };
}

/**
 * Points that lift a critically urgent email (urgency dimension at or above
 * `CRITICAL_URGENCY_THRESHOLD`) to the HIGH band. The composite is a sum with
 * no base, so urgency 100 with no goal match totals only 40 and read "Low"
 * while the same urgency already skips the batch (#577). Zero otherwise.
 */
export function criticalUrgencyFloorBoost(
  urgencyScore: number,
  scoreSoFar: number,
): number {
  if (urgencyScore < PRIORITY_SCORES.CRITICAL_URGENCY_THRESHOLD) return 0;
  return Math.max(0, PRIORITY_SCORES.HIGH_THRESHOLD - scoreSoFar);
}

/** The breakdown row that applies `criticalUrgencyFloorBoost`, or null. */
export function criticalUrgencyFloorItem(
  urgencyScore: number,
  breakdown: Array<{ value?: number }>,
): { factor: string; value: number; description: string } | null {
  const value = criticalUrgencyFloorBoost(
    urgencyScore,
    breakdown.reduce((sum, item) => sum + (item.value || 0), 0),
  );
  return value > 0
    ? {
        factor: "🚨 Critical urgency",
        value,
        description: "Critically urgent emails are never rated below High",
      }
    : null;
}

/**
 * A report that something is broken ("server down") is critical whatever the
 * model said. Only outage patterns count, never bare words like "URGENT",
 * which scams use too (#577).
 */
export function raiseUrgencyForOutageReport<
  T extends { urgencyScore: number; urgencyExplanation?: string },
>(
  email: Pick<Email, "subject" | "body" | "htmlBody" | "unsubscribeOptions">,
  result: T,
): T {
  const urgency = detectExplicitUrgency(email);
  const critical = PRIORITY_SCORES.CRITICAL_URGENCY_THRESHOLD;
  if (!urgency?.strong || (result.urgencyScore || 0) >= critical) return result;
  return {
    ...result,
    urgencyScore: critical,
    urgencyExplanation: `The email reports "${urgency.phrase}"`,
  };
}
