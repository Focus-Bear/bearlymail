/**
 * Re-sends the daily AI cost snapshots to PostHog, re-priced with today's
 * LLM_MODEL_PRICING. Opt-in: a dry run (the default) only prints what would
 * be sent.
 *
 * Why: from September to December 2026 production logged Nova Micro calls as
 * "apac.amazon.nova-micro-v1:0" (the APAC inference profile), which had no
 * price, so about a quarter of AI calls added $0 to every `ai_cost_snapshot`.
 *
 * Limits:
 * - Only days still fully inside token_usage retention (TOKEN_USAGE_RETENTION_DAYS)
 *   can be rebuilt; older days stay under-counted. The script refuses them.
 * - PostHog events can't be edited, so each day gets a NEW `ai_cost_snapshot`,
 *   timestamped a few hours after the day ends and flagged `backfilled: true`.
 *   The BearlyMail report keeps the latest event per cost_date, so it replaces
 *   the original there. `ai_model_cost_snapshot` rows are sent too; days sent
 *   by a server that already emitted them will then have two per model.
 * - The report only reads `environment = 'production'` events, and the
 *   environment property comes from NODE_ENV. Run it against the production
 *   database with NODE_ENV=production and POSTHOG_API_KEY set.
 *
 * Usage:
 *   npm run backfill:ai-cost-snapshots -- [--from YYYY-MM-DD] [--to YYYY-MM-DD] [--apply]
 * Defaults: from the oldest fully retained day to yesterday (UTC), dry run.
 */

import "reflect-metadata";

import * as dotenv from "dotenv";

dotenv.config();

import { DataSource, DataSourceOptions } from "typeorm";

import {
  AiCostSnapshotService,
  captureAiCostSnapshot,
} from "../business-metrics/ai-cost-snapshot.service";
import { utcDateOf } from "../business-metrics/business-metrics.constants";
import { previousUtcDayStart } from "../business-metrics/business-metrics.processor";
import { MILLISECONDS, SECONDS } from "../constants/time-constants";
import { ALL_ENTITIES } from "../database/entities/all-entities";
import { DebugConfig } from "../database/entities/debug-config.entity";
import { DebugData } from "../database/entities/debug-data.entity";
import { PromptExampleEntity } from "../database/entities/prompt-example.entity";
import { TokenUsage } from "../database/entities/token-usage.entity";
import { User } from "../database/entities/user.entity";
import { createTypeOrmConfig } from "../database/typeorm-config.factory";
import { DebugService } from "../debug/debug.service";
import { ErrorTrackingService } from "../error-tracking/error-tracking.service";
import { TokenUsageService } from "../llm/token-usage.service";
import { TOKEN_USAGE_RETENTION_DAYS } from "../maintenance/data-retention.service";

const FLAGS = {
  FROM: "--from",
  TO: "--to",
  APPLY: "--apply",
} as const;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
/** After the daily cron (00:20 UTC) and within the report's 2-day read lag. */
const BACKFILL_SEND_DELAY_MS = SECONDS.SIX_HOURS * MILLISECONDS.SECOND;

function flagValue(args: string[], flag: string): string | undefined {
  const index = args.indexOf(flag);
  return index === -1 ? undefined : args[index + 1];
}

function parseUtcDay(value: string, flag: string): Date {
  const day = new Date(`${value}T00:00:00Z`);
  if (!ISO_DATE.test(value) || utcDateOf(day) !== value) {
    throw new Error(`${flag} must be a valid YYYY-MM-DD date`);
  }
  return day;
}

/** UTC day starts from `from` to `to` inclusive, refusing partly deleted days. */
function daysToBackfill(args: string[], now: Date): Date[] {
  const yesterday = previousUtcDayStart(now);
  // The day that began RETENTION - 1 days ago is the oldest one not yet
  // partly swept by the retention job.
  const oldestComplete = new Date(
    yesterday.getTime() - (TOKEN_USAGE_RETENTION_DAYS - 2) * MILLISECONDS.DAY,
  );
  const fromValue = flagValue(args, FLAGS.FROM);
  const toValue = flagValue(args, FLAGS.TO);
  const from = fromValue ? parseUtcDay(fromValue, FLAGS.FROM) : oldestComplete;
  const to = toValue ? parseUtcDay(toValue, FLAGS.TO) : yesterday;
  if (from < oldestComplete) {
    throw new Error(
      `token_usage keeps ${TOKEN_USAGE_RETENTION_DAYS} days; the oldest complete day is ${utcDateOf(oldestComplete)}`,
    );
  }
  if (to > yesterday || to < from) {
    throw new Error(
      `${FLAGS.TO} must be on or after ${FLAGS.FROM} and no later than ${utcDateOf(yesterday)}`,
    );
  }
  const days: Date[] = [];
  for (
    let day = from;
    day <= to;
    day = new Date(day.getTime() + MILLISECONDS.DAY)
  ) {
    days.push(day);
  }
  return days;
}

function buildSnapshotService(dataSource: DataSource): AiCostSnapshotService {
  const tokenUsageService = new TokenUsageService(
    dataSource.getRepository(TokenUsage),
    dataSource.getRepository(PromptExampleEntity),
    dataSource.getRepository(User),
    new DebugService(
      dataSource.getRepository(DebugData),
      dataSource.getRepository(DebugConfig),
    ),
  );
  return new AiCostSnapshotService(tokenUsageService);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const apply = args.includes(FLAGS.APPLY);
  const days = daysToBackfill(args, new Date());
  if (apply && !process.env.POSTHOG_API_KEY) {
    throw new Error("POSTHOG_API_KEY is not set; nothing would be sent");
  }

  const dataSource = new DataSource(
    createTypeOrmConfig({ get: (key: string) => process.env[key] } as never, {
      entities: ALL_ENTITIES,
    }) as unknown as DataSourceOptions,
  );
  await dataSource.initialize();
  const errorTracking = new ErrorTrackingService();
  try {
    const snapshots = buildSnapshotService(dataSource);
    console.log(
      `${apply ? "Sending" : "[DRY RUN] Would send"} ${days.length} day(s), environment=${process.env.NODE_ENV}`,
    );
    for (const dayStart of days) {
      const snapshot = await snapshots.buildSnapshot(dayStart);
      snapshot.daily.backfilled = true;
      snapshot.perModel.forEach((row) => (row.backfilled = true));
      console.log(
        JSON.stringify({
          cost_date: snapshot.daily.cost_date,
          ai_cost_usd: snapshot.daily.ai_cost_usd,
          ai_call_count: snapshot.daily.ai_call_count,
          ai_unpriced_call_count: snapshot.daily.ai_unpriced_call_count,
          ai_unpriced_models: snapshot.daily.ai_unpriced_models,
        }),
      );
      if (apply) {
        const sentAt = new Date(
          dayStart.getTime() + MILLISECONDS.DAY + BACKFILL_SEND_DELAY_MS,
        );
        captureAiCostSnapshot(errorTracking, snapshot, sentAt);
      }
    }
  } finally {
    await errorTracking.shutdown();
    await dataSource.destroy();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
