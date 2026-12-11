/**
 * The single definition of "which threads are in the inbox for this mode and
 * these filters", shared by the category summary (header counts / tab counts)
 * and the thread list query (rows). Issue #2062: when the two were built
 * separately they drifted — the summary counted threads the list never
 * returned, producing sections with a count badge but no rows. Every scope
 * decision (visibility, filters, ordering, row cap, category join, action-mode
 * rule) lives here so the two queries cannot describe different sets.
 */
import { INBOX_FILTER_VALUES } from "../constants/domain-types";
import { INBOX_MODES, QUERY_LIMITS } from "../constants/query-limits";
import { ContextKey } from "../database/entities/user-context.entity";
import { WORK_ITEM_GROUPING } from "../work-items/work-item.constants";
import { newestEmailAtSql } from "../work-items/work-item-siblings.helper";

export interface InboxScopeFilters {
  accountIds?: string[];
  minPriority?: number;
  maxPriority?: number;
  /** Filter by assignee userId, or "unassigned" for threads with no assignee. */
  assigneeId?: string;
}

/**
 * Threads currently visible in any mode: batched-and-held or snoozed threads
 * are hidden until their release time passes.
 */
export const INBOX_SCOPE_VISIBILITY_SQL = `AND (thread."isBatched" = false OR thread."batchReleaseAt" IS NULL OR thread."batchReleaseAt" <= NOW())
      AND (thread."isSnoozed" = false OR thread."snoozeUntil" IS NULL OR thread."snoozeUntil" <= NOW())`;

const THREAD_ALIAS_COLUMN_PREFIX = 'thread."';
const SIBLING_ALIAS_COLUMN_PREFIX = 'sibling."';

/** Lateral holding the newest email of a sibling thread, for the account filter. */
const SIBLING_EMAIL_ALIAS = "sibling_email";

/**
 * One row per work item (see server/src/work-items): a thread of a PR, issue
 * or ticket is listed only while no other open, visible thread of the same
 * item has a newer email. The item therefore shows once, as its newest
 * thread, in that thread's category — whichever category or accordion is
 * being loaded. Shared by the list and the summary counts so both count
 * items, not threads. Empty when work-item grouping is switched off.
 *
 * Two kinds of newer thread do not hide an older one, because the item would
 * then be missing from the list the user is looking at:
 * - an unstarred one never hides a starred one, so an item the user put in
 *   Action stays there when a newer notification lands in Triage;
 * - one the current filters leave out (`siblingFilters`, from
 *   appendInboxScopeFilters) hides nothing in its own tab, so a low-priority
 *   update cannot take an important one out of a filtered list. A starred one
 *   still hides older unstarred ones: the item is in Action.
 */
export function inboxWorkItemNewestThreadSql(siblingFilters = ""): string {
  if (!WORK_ITEM_GROUPING.enabled()) {
    return "";
  }
  const siblingVisibility = INBOX_SCOPE_VISIBILITY_SQL.split(
    THREAD_ALIAS_COLUMN_PREFIX,
  ).join(SIBLING_ALIAS_COLUMN_PREFIX);
  return `AND (thread."workItemKey" IS NULL OR NOT EXISTS (
        SELECT 1 FROM email_threads sibling
        CROSS JOIN LATERAL (
          SELECT em."googleAccountId", em."office365AccountId", em."zohoAccountId"
          FROM emails em
          WHERE em."emailThreadId" = sibling.id AND em."userId" = sibling."userId"
          ORDER BY em."receivedAt" DESC, em.id DESC LIMIT 1
        ) ${SIBLING_EMAIL_ALIAS}
        WHERE sibling."userId" = thread."userId"
          AND sibling."workItemKey" = thread."workItemKey"
          AND sibling.id <> thread.id
          AND sibling."isArchived" = false
          ${siblingVisibility}
          AND (
            (thread."starCount" = 0 AND sibling."starCount" > 0)
            OR ((thread."starCount" > 0) = (sibling."starCount" > 0)${siblingFilters})
          )
          AND (${newestEmailAtSql("sibling")}, sibling.id) > (${newestEmailAtSql("thread")}, thread.id)
      ))`;
}

/** Deterministic order shared by both queries so the row cap cuts the same threads. */
export const INBOX_SCOPE_ORDER_BY_SQL = `ORDER BY COALESCE(thread."priorityScore", 0) DESC, thread."updatedAt" DESC, thread."threadId" ASC`;

/**
 * Category join restricted to the user's own EMAIL_CATEGORY contexts. Without
 * the restriction a thread whose categoryId points at another user's context,
 * or at a context of a different key, resolves to a name in the summary but
 * is rejected by the list's category filter.
 */
export function buildUserCategoryJoinSql(userIdParam: string): string {
  return `LEFT JOIN user_contexts uc
      ON uc."contextId" = thread."categoryId"
     AND uc."userId" = ${userIdParam}
     AND uc."contextKey" = '${ContextKey.EMAIL_CATEGORY}'`;
}

/** Maximum threads either query considers for a mode; the list can never show more. */
export function inboxRowLimit(mode: string): number {
  return mode === INBOX_MODES.ACTION
    ? QUERY_LIMITS.INBOX_PROCESS_TOTAL
    : QUERY_LIMITS.INBOX_TOTAL;
}

/** The SQL aliases a scope condition is written against. */
interface InboxScopeAliases {
  thread: string;
  /** The thread's representative (latest) email. */
  email: string;
}

type InboxScopeCondition = (aliases: InboxScopeAliases) => string;

/**
 * Appends the account / priority / assignee WHERE fragments and binds their
 * params, starting at `paramIndex`. `latestEmailAlias` names the lateral that
 * holds the thread's representative (latest) email in the calling query, so the
 * account filter always tests the same row in both queries.
 *
 * `siblingFilters` is the same filters, bound to the same params, for the other
 * threads of a work item (see inboxWorkItemNewestThreadSql).
 */
export function appendInboxScopeFilters(
  filters: InboxScopeFilters | undefined,
  paramIndex: number,
  queryParams: (string | number)[],
  latestEmailAlias: string,
): { additionalFilters: string; siblingFilters: string; paramIndex: number } {
  const conditions: InboxScopeCondition[] = [];
  let idx = paramIndex;

  if (filters?.accountIds && filters.accountIds.length > 0) {
    const phGoogle = filters.accountIds.map(() => `$${idx++}`).join(", ");
    const phOffice = filters.accountIds.map(() => `$${idx++}`).join(", ");
    const phZoho = filters.accountIds.map(() => `$${idx++}`).join(", ");
    conditions.push(
      ({ email }) =>
        `(${email}."googleAccountId" IN (${phGoogle}) OR ${email}."office365AccountId" IN (${phOffice}) OR ${email}."zohoAccountId" IN (${phZoho}))`,
    );
    queryParams.push(
      ...filters.accountIds,
      ...filters.accountIds,
      ...filters.accountIds,
    );
  }
  if (filters?.minPriority !== undefined) {
    const param = `$${idx++}`;
    conditions.push(
      ({ thread }) => `COALESCE(${thread}."priorityScore", 0) >= ${param}`,
    );
    queryParams.push(filters.minPriority);
  }
  if (filters?.maxPriority !== undefined) {
    const param = `$${idx++}`;
    conditions.push(
      ({ thread }) => `COALESCE(${thread}."priorityScore", 0) < ${param}`,
    );
    queryParams.push(filters.maxPriority);
  }
  if (filters?.assigneeId === INBOX_FILTER_VALUES.UNASSIGNED) {
    conditions.push(({ thread }) => `${thread}."assigneeId" IS NULL`);
  } else if (filters?.assigneeId) {
    const param = `$${idx++}`;
    conditions.push(({ thread }) => `${thread}."assigneeId" = ${param}`);
    queryParams.push(filters.assigneeId);
  }

  const toSql = (aliases: InboxScopeAliases) =>
    conditions.map((condition) => ` AND ${condition(aliases)}`).join("");
  return {
    additionalFilters: toSql({ thread: "thread", email: latestEmailAlias }),
    siblingFilters: toSql({ thread: "sibling", email: SIBLING_EMAIL_ALIAS }),
    paramIndex: idx,
  };
}

/** The fields the action-mode rule needs, available on both summary rows and list emails. */
export interface ActionModeCandidate {
  from?: string | null;
  sentByAutoResponder?: boolean | null;
  keepInAction?: boolean | null;
}

/** True when the thread's latest message was sent by the user themselves. */
export function isUserSentLast(
  from: string | null | undefined,
  userEmailLower: string,
): boolean {
  return (from?.toLowerCase() ?? "") === userEmailLower;
}

/**
 * Action mode shows starred threads that still need the user's action: threads
 * where the user sent the last message drop out, unless that message was the
 * auto-responder's or the user pinned the thread with "I still need to take
 * action" (#2125). Used by the summary count and the list alike.
 */
export function shouldKeepInActionMode(
  candidate: ActionModeCandidate,
  userEmailLower: string,
): boolean {
  return (
    !isUserSentLast(candidate.from, userEmailLower) ||
    candidate.sentByAutoResponder === true ||
    candidate.keepInAction === true
  );
}
