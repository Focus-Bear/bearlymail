import { Logger } from "@nestjs/common";
import { Repository } from "typeorm";

import { Email } from "../database/entities/email.entity";
import { WORK_ITEM_GROUPING, WorkItemEvent } from "./work-item.constants";
import type { WorkItemSummary } from "./work-item.types";
import { buildWorkItemSummary, toWorkItemEvent } from "./work-item-summary";

const logger = new Logger("WorkItemSummary");

/** An inbox row that can carry its item's summary. */
export interface WorkItemSummaryTarget {
  workItemKey?: string | null;
  workItemSummary?: WorkItemSummary | null;
}

interface WorkItemEventRow {
  workItemKey: string;
  workItemEvent: string | null;
}

/**
 * Every notification of the given items, oldest first — across all their
 * threads, archived ones included, so the summary tells the item's whole
 * story ("opened → PR → 2 comments → merged") however it was threaded.
 */
async function loadItemEvents(
  emailRepository: Repository<Email>,
  userId: string,
  workItemKeys: string[],
): Promise<WorkItemEventRow[]> {
  return emailRepository.query(
    `SELECT thread."workItemKey" AS "workItemKey", email."workItemEvent" AS "workItemEvent"
       FROM emails email
       JOIN email_threads thread ON thread.id = email."emailThreadId"
      WHERE thread."userId" = $1
        AND email."userId" = $1
        AND thread."workItemKey" = ANY($2)
      ORDER BY email."receivedAt" ASC, email.id ASC`,
    [userId, workItemKeys],
  );
}

/** One summary per item, shared by every inbox row of that item. */
function summariseByItem(
  events: readonly WorkItemEventRow[],
): Map<string, WorkItemSummary> {
  const eventsByItem = new Map<string, WorkItemEvent[]>();
  for (const row of events) {
    const itemEvents = eventsByItem.get(row.workItemKey) ?? [];
    itemEvents.push(toWorkItemEvent(row.workItemEvent));
    eventsByItem.set(row.workItemKey, itemEvents);
  }
  const summaries = new Map<string, WorkItemSummary>();
  for (const [workItemKey, itemEvents] of eventsByItem) {
    summaries.set(workItemKey, buildWorkItemSummary(itemEvents));
  }
  return summaries;
}

/**
 * Attaches each work item's rolling summary to the inbox rows that belong to
 * it. The summary is a convenience on top of the list, so any failure is
 * logged and the rows go out without one.
 */
export async function attachWorkItemSummaries(
  emailRepository: Repository<Email>,
  userId: string,
  rows: WorkItemSummaryTarget[],
): Promise<void> {
  if (!WORK_ITEM_GROUPING.enabled()) {
    return;
  }
  const workItemKeys = [
    ...new Set(
      rows
        .map((row) => row.workItemKey)
        .filter((key): key is string => Boolean(key)),
    ),
  ];
  if (workItemKeys.length === 0) {
    return;
  }
  try {
    const events = await loadItemEvents(emailRepository, userId, workItemKeys);
    const summaries = summariseByItem(events);
    for (const row of rows) {
      if (row.workItemKey) {
        row.workItemSummary = summaries.get(row.workItemKey) ?? null;
      }
    }
  } catch (error) {
    logger.warn(
      `Work-item summaries skipped for user ${userId}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}
