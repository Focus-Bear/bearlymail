import { Logger } from "@nestjs/common";
import { Repository } from "typeorm";

import { Email } from "../database/entities/email.entity";
import { WORK_ITEM_GROUPING, WorkItemEvent } from "./work-item.constants";
import type { WorkItemSummary } from "./work-item.types";
import { buildWorkItemSummary, toWorkItemEvent } from "./work-item-summary";

const logger = new Logger("WorkItemSummary");

/**
 * An inbox row that stands for its whole work item: it carries the item's
 * summary, and reads as unread while any open thread of the item is unread.
 */
export interface WorkItemSummaryTarget {
  workItemKey?: string | null;
  workItemSummary?: WorkItemSummary | null;
  isRead?: boolean;
}

interface WorkItemEventRow {
  workItemKey: string;
  workItemEvent: string | null;
  isRead: boolean;
  isArchived: boolean;
}

interface WorkItemDigest {
  summary: WorkItemSummary;
  hasUnreadOpenEmail: boolean;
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
    `SELECT thread."workItemKey" AS "workItemKey", email."workItemEvent" AS "workItemEvent",
            email."isRead" AS "isRead", thread."isArchived" AS "isArchived"
       FROM emails email
       JOIN email_threads thread ON thread.id = email."emailThreadId"
      WHERE thread."userId" = $1
        AND email."userId" = $1
        AND thread."workItemKey" = ANY($2)
      ORDER BY email."receivedAt" ASC, email.id ASC`,
    [userId, workItemKeys],
  );
}

/** One digest per item, shared by every row of that item. */
function digestByItem(
  rows: readonly WorkItemEventRow[],
): Map<string, WorkItemDigest> {
  const eventsByItem = new Map<string, WorkItemEvent[]>();
  const unreadItems = new Set<string>();
  for (const row of rows) {
    const itemEvents = eventsByItem.get(row.workItemKey) ?? [];
    itemEvents.push(toWorkItemEvent(row.workItemEvent));
    eventsByItem.set(row.workItemKey, itemEvents);
    if (!row.isRead && !row.isArchived) {
      unreadItems.add(row.workItemKey);
    }
  }
  const digests = new Map<string, WorkItemDigest>();
  for (const [workItemKey, itemEvents] of eventsByItem) {
    digests.set(workItemKey, {
      summary: buildWorkItemSummary(itemEvents),
      hasUnreadOpenEmail: unreadItems.has(workItemKey),
    });
  }
  return digests;
}

function distinctKeys(rows: readonly WorkItemSummaryTarget[]): string[] {
  return [
    ...new Set(
      rows
        .map((row) => row.workItemKey)
        .filter((key): key is string => Boolean(key)),
    ),
  ];
}

/**
 * Completes the rows that stand for work items (the inbox shows one row per
 * item, see `inboxWorkItemNewestThreadSql`): each gets its item's rolling
 * summary, and is unread while any open thread of the item has an unread
 * email. A convenience on top of the list, so any failure is logged and the
 * rows go out as they were.
 */
export async function attachWorkItemSummaries(
  emailRepository: Repository<Email>,
  userId: string,
  rows: WorkItemSummaryTarget[],
): Promise<void> {
  if (!WORK_ITEM_GROUPING.enabled()) {
    return;
  }
  const workItemKeys = distinctKeys(rows);
  if (workItemKeys.length === 0) {
    return;
  }
  try {
    const digests = digestByItem(
      await loadItemEvents(emailRepository, userId, workItemKeys),
    );
    for (const row of rows) {
      if (!row.workItemKey) {
        continue;
      }
      const digest = digests.get(row.workItemKey);
      row.workItemSummary = digest?.summary ?? null;
      if (digest?.hasUnreadOpenEmail) {
        row.isRead = false;
      }
    }
  } catch (error) {
    logger.warn(
      `Work-item summaries skipped for user ${userId}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}
