import { Injectable } from "@nestjs/common";

import {
  BUSINESS_ANALYTICS_EVENTS,
  SYSTEM_DISTINCT_IDS,
} from "../constants/analytics-events";
import { MILLISECONDS } from "../constants/time-constants";
import type { ErrorTrackingService } from "../error-tracking/error-tracking.service";
import { ModelCost, TokenUsageService } from "../llm/token-usage.service";
import { utcDateOf } from "./business-metrics.constants";

/** Sub-cent precision: a quiet day's AI spend can be fractions of a cent. */
const COST_DECIMAL_PLACES = 4;

/** PostHog properties for the day's total and for each model's share of it. */
export interface AiCostSnapshot {
  /** `ai_cost_snapshot`: the day's total. */
  daily: Record<string, unknown>;
  /** `ai_model_cost_snapshot`: one per provider/model called that day. */
  perModel: Record<string, unknown>[];
}

function roundCost(costUsd: number): number {
  return Number(costUsd.toFixed(COST_DECIMAL_PLACES));
}

/** "provider/model", the form unpriced models are listed in. */
function modelLabel(modelCost: ModelCost): string {
  return `${modelCost.provider}/${modelCost.model}`;
}

/**
 * Sends a snapshot to PostHog: the daily total, then one event per model.
 * `timestamp` backdates a backfilled snapshot to just after its day.
 */
export function captureAiCostSnapshot(
  errorTracking: ErrorTrackingService,
  snapshot: AiCostSnapshot,
  timestamp?: Date,
): void {
  errorTracking.captureSystemEvent(
    BUSINESS_ANALYTICS_EVENTS.AI_COST_SNAPSHOT,
    SYSTEM_DISTINCT_IDS.AI_COSTS,
    snapshot.daily,
    timestamp,
  );
  for (const modelProperties of snapshot.perModel) {
    errorTracking.captureSystemEvent(
      BUSINESS_ANALYTICS_EVENTS.AI_MODEL_COST_SNAPSHOT,
      SYSTEM_DISTINCT_IDS.AI_COSTS,
      modelProperties,
      timestamp,
    );
  }
}

/**
 * Builds the daily AI (LLM) cost snapshot for one UTC day from token_usage,
 * priced by LLM_MODEL_PRICING: the day's total plus one row per model, so an
 * unpriced model shows up in PostHog by name instead of only as a count.
 */
@Injectable()
export class AiCostSnapshotService {
  constructor(private readonly tokenUsageService: TokenUsageService) {}

  /** AI costs for the UTC day starting at `dayStart`. */
  async buildSnapshot(dayStart: Date): Promise<AiCostSnapshot> {
    const range = {
      startDate: dayStart,
      // The token-usage ranges are inclusive at both ends.
      endDate: new Date(dayStart.getTime() + MILLISECONDS.DAY - 1),
    };
    const [usage, modelCosts] = await Promise.all([
      this.tokenUsageService.getUsageSummary(range),
      this.tokenUsageService.getCostByModel(range),
    ]);
    const costDate = utcDateOf(dayStart);
    const unpricedModels = modelCosts
      .filter((modelCost) => modelCost.estimatedCostUsd == null)
      .map(modelLabel);
    return {
      daily: {
        cost_date: costDate,
        ai_cost_usd: roundCost(usage.totalEstimatedCostUsd),
        ai_unpriced_call_count: usage.unpricedCallCount,
        ai_unpriced_models: unpricedModels,
        priced: unpricedModels.length === 0,
        ai_call_count: usage.totalCalls,
        ai_total_tokens: usage.totalTokens,
      },
      perModel: modelCosts.map((modelCost) => ({
        cost_date: costDate,
        provider: modelCost.provider,
        model: modelCost.model,
        priced: modelCost.estimatedCostUsd != null,
        ai_cost_usd:
          modelCost.estimatedCostUsd == null
            ? null
            : roundCost(modelCost.estimatedCostUsd),
        ai_call_count: modelCost.callCount,
        ai_prompt_tokens: modelCost.promptTokens,
        ai_completion_tokens: modelCost.completionTokens,
      })),
    };
  }
}
