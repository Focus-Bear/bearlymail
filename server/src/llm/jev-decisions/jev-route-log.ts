import type { LoggerPort } from "../../shared/email-intelligence/ports";
import { JEV_OUTCOMES, type JevOutcome } from "../jev-confidence-log";

/**
 * Prefix of the one-line, content-free record written for every LLM request
 * that carries a Jev decision, whichever engine answered. It is what a
 * per-task rollout is judged on: who answered, and how long and how much each
 * engine took. Query with CloudWatch Logs Insights, e.g.
 *   filter @message like "[JEV-ROUTE]"
 *   | parse @message /decision=(?<decision>\S+) operation=(?<operation>\S+) answered_by=(?<answeredBy>\S+) jev=(?<jev>\S+) jev_ms=(?<jevMs>\S+) jev_cost_usd=(?<jevCost>\S+) fallback_ms=(?<fallbackMs>\S+)/
 *   | stats count(*), pct(jevMs, 50), pct(fallbackMs, 50) by decision, jev, answeredBy
 * The fallback's cost is on its token_usage row (same operation, its own
 * provider/model), so the admin Token Usage dashboard splits each task's spend
 * by engine.
 */
export const JEV_ROUTE_LOG_TAG = "[JEV-ROUTE]";

/** Why Jev did or did not answer, beyond the confidence outcomes. */
export const JEV_ROUTE_OUTCOMES = {
  ...JEV_OUTCOMES,
  /** Jev errored or timed out; the current model answered. */
  ERROR: "error",
  /** Jev was not asked: not configured, or switched off globally or for this kind. */
  SKIPPED: "skipped",
  /** Jev was below threshold; the decision's unsure default answered instead of the fallback. */
  UNSURE_DEFAULT: "unsure_default",
} as const;

export type JevRouteOutcome =
  | JevOutcome
  | typeof JEV_ROUTE_OUTCOMES.ERROR
  | typeof JEV_ROUTE_OUTCOMES.SKIPPED
  | typeof JEV_ROUTE_OUTCOMES.UNSURE_DEFAULT;

/** What the Jev attempt cost, measured inside the decision client. */
export interface JevAttemptTelemetry {
  outcome: JevRouteOutcome;
  /** Null when Jev was not asked. */
  latencyMs: number | null;
  /** Null when Jev was not asked or answered without usage. */
  costUsd: number | null;
}

export const JEV_NOT_ASKED: JevAttemptTelemetry = {
  outcome: JEV_ROUTE_OUTCOMES.SKIPPED,
  latencyMs: null,
  costUsd: null,
};

/** `answered_by` when the fallback threw, so no engine answered. */
export const JEV_ROUTE_NO_ANSWER = "none";

export interface JevRouteRecord {
  decision: string;
  operation: string;
  /** Engine whose answer the caller received; "none" when the fallback threw. */
  answeredBy: string;
  jev: JevAttemptTelemetry;
  /** Null when the fallback did not run. */
  fallbackMs: number | null;
}

const COST_DECIMAL_PLACES = 6;

function formatMs(value: number | null): string {
  return value === null ? JEV_ROUTE_NO_ANSWER : String(Math.round(value));
}

function formatCost(value: number | null): string {
  return value === null
    ? JEV_ROUTE_NO_ANSWER
    : value.toFixed(COST_DECIMAL_PLACES);
}

/** Space-separated key=value pairs in a fixed order, so Logs Insights patterns stay stable. */
export function formatJevRouteRecord(record: JevRouteRecord): string {
  return [
    JEV_ROUTE_LOG_TAG,
    `decision=${record.decision}`,
    `operation=${record.operation}`,
    `answered_by=${record.answeredBy}`,
    `jev=${record.jev.outcome}`,
    `jev_ms=${formatMs(record.jev.latencyMs)}`,
    `jev_cost_usd=${formatCost(record.jev.costUsd)}`,
    `fallback_ms=${formatMs(record.fallbackMs)}`,
  ].join(" ");
}

export function logJevRoute(
  logger: Pick<LoggerPort, "log">,
  record: JevRouteRecord,
): void {
  logger.log(formatJevRouteRecord(record));
}
