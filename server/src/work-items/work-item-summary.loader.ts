import { Logger } from "@nestjs/common";
import { Repository } from "typeorm";

import { Email } from "../database/entities/email.entity";
import { WORK_ITEM_GROUPING, WorkItemEvent } from "./work-item.constants";
import type { WorkItemSummary } from "./work-item.types";
import { buildWorkItemSummary, toWorkItemEvent } from "./work-item-summary";

const logger = new Logger("WorkItemSummary");

/**
 * An inbox row that stands for its whole work item: it carries the item's
 * summary, reads as unread while any open thread of the item is unread, and
 * is flagged as a GitHub mention while any open thread of the item is.
 */
export interface WorkItemSummaryTarget {
  workItemKey?: string | null;
  workItemSummary?: WorkItemSummary | null;
  isRead?: boolean;
  githubMentionedAt?: Date | null;
}

interface WorkItemEventRow {
  workItemKey: string;
  workItemEvent: string | null;
  isRead: boolean;
  isArchived: boolean;
  githubMentionedAt: Date | null;
}

interface WorkItemDigest {
  summary: WorkItemSummary;
  hasUnreadOpenEmail: boolean;
  /** Newest mention on an open thread of the item; archiving clears it. */
  githubMentionedAt: Date | null;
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
            email."isRead" AS "isRead", thread."isArchived" AS "isArchived",
            thread."githubMentionedAt" AS "githubMentionedAt"
       FROM emails email
       JOIN email_threads thread ON thread.id = email."emailThreadId"
      WHERE thread."userId" = $1
        AND email."userId" = $1
        AND thread."workItemKey" = ANY($2)
      ORDER BY email."receivedAt" ASC, email.id ASC`,
    [userId, workItemKeys],
  );
}

function newerDate(current: Date | undefined, candidate: Date): Date {
  return current && current >= candidate ? current : candidate;
}

/** One digest per item, shared by every row of that item. */
function digestByItem(
  rows: readonly WorkItemEventRow[],
): Map<string, WorkItemDigest> {
  const eventsByItem = new Map<string, WorkItemEvent[]>();
  const unreadItems = new Set<string>();
  const mentionByItem = new Map<string, Date>();
  for (const row of rows) {
    const itemEvents = eventsByItem.get(row.workItemKey) ?? [];
    itemEvents.push(toWorkItemEvent(row.workItemEvent));
    eventsByItem.set(row.workItemKey, itemEvents);
    if (row.isArchived) {
      continue;
    }
    if (!row.isRead) {
      unreadItems.add(row.workItemKey);
    }
    if (row.githubMentionedAt) {
      mentionByItem.set(
        row.workItemKey,
        newerDate(
          mentionByItem.get(row.workItemKey),
          new Date(row.githubMentionedAt),
        ),
      );
    }
  }
  const digests = new Map<string, WorkItemDigest>();
  for (const [workItemKey, itemEvents] of eventsByItem) {
    digests.set(workItemKey, {
      summary: buildWorkItemSummary(itemEvents),
      hasUnreadOpenEmail: unreadItems.has(workItemKey),
      githubMentionedAt: mentionByItem.get(workItemKey) ?? null,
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
 * summary, is unread while any open thread of the item has an unread email,
 * and carries the item's GitHub mention while any open thread has one. A convenience on top of the list, so any failure is logged and the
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
      // The row may be a newer thread than the one the mention arrived on
      // (a CI run after the comment); the item is still waiting on the user.
      if (!row.githubMentionedAt && digest?.githubMentionedAt) {
        row.githubMentionedAt = digest.githubMentionedAt;
      }
    }
  } catch (error) {
    logger.warn(
      `Work-item summaries skipped for user ${userId}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}
