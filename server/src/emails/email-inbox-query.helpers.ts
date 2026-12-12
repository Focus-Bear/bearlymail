/* istanbul ignore file */
import { Repository } from "typeorm";

import { REPLY_DRAFT_SOURCES } from "../constants/domain-types";
import { Email } from "../database/entities/email.entity";
import {
  buildThreadFilter,
  INBOX_PENDING_CATEGORY_KEY,
  isSentinelCategoryKey,
  RawEmailRow,
} from "./email-inbox.types";
import {
  appendInboxScopeFilters,
  buildUserCategoryJoinSql,
  INBOX_SCOPE_ORDER_BY_SQL,
  INBOX_SCOPE_VISIBILITY_SQL,
  inboxRowLimit,
  InboxScopeFilters,
  inboxWorkItemNewestThreadSql,
} from "./email-inbox-scope.helpers";

const PREPARED_DRAFT_SOURCES_SQL = [
  REPLY_DRAFT_SOURCES.AUTO_RESPONDER,
  REPLY_DRAFT_SOURCES.ASSISTANT,
  REPLY_DRAFT_SOURCES.FAQ,
]
  .map((source) => `'${source}'`)
  .join(", ");

/**
 * True when the auto-responder, an AI assistant or a Q&A match saved a reply
 * draft on the thread that the user hasn't touched yet. The draft must be
 * newer than the thread's latest email, so the flag clears once the user
 * replies (even from another mail app) or a new message arrives. Sending,
 * discarding or editing the draft clears it too. Uses the unique
 * (userId, emailThreadId) index on reply_drafts.
 */
const HAS_AUTO_RESPONSE_DRAFT_SQL = `EXISTS (
        SELECT 1 FROM reply_drafts rd
        WHERE rd."userId" = thread."userId"
          AND rd."emailThreadId" = thread."threadId"
          AND rd.source IN (${PREPARED_DRAFT_SOURCES_SQL})
          AND rd."createdAt" >= e."receivedAt"
      ) AS "hasAutoResponseDraft"`;

/**
 * Why BearlyMail prepared that draft (encrypted JSON, see ReplyDraftReason), or
 * NULL. Only Q&A drafts carry one today. Same conditions as the flag above.
 */
const AUTO_DRAFT_REASON_SQL = `(
        SELECT rd.reason FROM reply_drafts rd
        WHERE rd."userId" = thread."userId"
          AND rd."emailThreadId" = thread."threadId"
          AND rd.source IN (${PREPARED_DRAFT_SOURCES_SQL})
          AND rd."createdAt" >= e."receivedAt"
      ) AS "autoDraftReason"`;

type InboxQueryFilters = InboxScopeFilters & {
  /**
   * Category keys (UUIDs) to narrow the query to. When present and containing
   * ONLY real UUIDs, the narrowing is pushed into SQL so a single-category fetch
   * only queries/decrypts that category's threads instead of the whole inbox.
   * The "Other"/uncategorized bucket is intentionally NOT narrowed here — its
   * membership depends on encrypted category-name resolution and orphaned-UUID
   * handling that only applyPostQueryFilters can resolve correctly.
   */
  categoryIds?: string[];
};

/**
 * Returns the requested category UUIDs only when the request targets real
 * categories exclusively (no "Other"/uncategorized sentinel). Returns null when
 * the request includes the Other bucket or resolves to no real UUIDs, signalling
 * that SQL narrowing must be skipped and the post-query filter left to decide.
 */
function realCategoryUuidsForNarrowing(
  categoryIds: string[] | undefined,
): string[] | null {
  if (!categoryIds || categoryIds.length === 0) {
    return null;
  }
  if (categoryIds.some(isSentinelCategoryKey)) {
    return null;
  }
  return categoryIds;
}

/**
 * True when the inbox row has no stored summary and none is being generated —
 * the only case where EmailInboxDecryptService.deriveInboxSummary needs the
 * body to build a deterministic preview. Mirrors that method's condition
 * (an empty summary is stored as NULL because encrypting "" yields NULL).
 */
const NEEDS_BODY_PREVIEW_SQL = `(em.summary IS NULL OR em.summary = '') AND em."isProcessingSummary" IS NOT TRUE`;

/**
 * body / htmlBody are only projected for rows that need the preview fallback.
 * They are by far the widest columns (hex-encoded ciphertext, TOASTed, often
 * tens to hundreds of KB for newsletters), so selecting them for every row made
 * a 500-thread category fetch ship ~23MB from Postgres and detoast ~7x more
 * pages, while the response never includes them. NULL here costs nothing: a
 * CASE branch that isn't taken never detoasts the value.
 */
export const INBOX_PREVIEW_BODY_COLUMNS_SQL = `CASE WHEN ${NEEDS_BODY_PREVIEW_SQL} THEN em.body END AS body,
        CASE WHEN ${NEEDS_BODY_PREVIEW_SQL} THEN em."htmlBody" END AS "htmlBody"`;

/**
 * A fetch for ONLY the "AI deciding category" bucket can be narrowed to threads
 * still being processed (indexed flag); applyPostQueryFilters then drops the
 * ones that already have a category.
 */
function isPendingOnlyRequest(categoryIds: string[] | undefined): boolean {
  return (
    categoryIds !== undefined &&
    categoryIds.length > 0 &&
    categoryIds.every((id) => id === INBOX_PENDING_CATEGORY_KEY)
  );
}

function appendInboxAdditionalFilters(
  filters: InboxQueryFilters | undefined,
  paramIndex: number,
  queryParams: (string | number)[],
): { additionalFilters: string; siblingFilters: string; paramIndex: number } {
  // Shared scope first (same order as the summary) so bound params line up.
  const scoped = appendInboxScopeFilters(filters, paramIndex, queryParams, "e");
  let { additionalFilters } = scoped;
  let idx = scoped.paramIndex;

  const narrowingUuids = realCategoryUuidsForNarrowing(filters?.categoryIds);
  if (narrowingUuids) {
    const placeholders = narrowingUuids.map(() => `$${idx++}`).join(", ");
    additionalFilters += ` AND thread."categoryId" IN (${placeholders})`;
    queryParams.push(...narrowingUuids);
  } else if (isPendingOnlyRequest(filters?.categoryIds)) {
    additionalFilters += ` AND thread."isProcessingPriority" = true`;
  }

  // The category narrowing is left out of siblingFilters on purpose: an item is
  // listed only in its newest thread's category, whichever one is being loaded.
  return {
    additionalFilters,
    siblingFilters: scoped.siblingFilters,
    paramIndex: idx,
  };
}

/**
 * Builds and executes the raw SQL inbox query, returning one representative
 * email row per thread ordered by priority descending.
 *
 * Extracted from EmailInboxService to keep that file under the 800-line limit.
 */
export async function runInboxQuery(
  emailRepository: Repository<Email>,
  userId: string,
  mode: string,
  filters?: InboxQueryFilters,
  userEmailHmac?: string,
): Promise<RawEmailRow[]> {
  const threadFilter = buildThreadFilter(mode);
  const queryParams: (string | number)[] = [userId];
  const {
    additionalFilters,
    siblingFilters,
    paramIndex: nextIdx,
  } = appendInboxAdditionalFilters(filters, 2, queryParams);
  let paramIndex = nextIdx;

  let correspondentFilter: string;
  if (userEmailHmac) {
    const hmacParam = `$${paramIndex++}`;
    queryParams.push(userEmailHmac);
    correspondentFilter = `AND cor."senderEmailHmac" IS DISTINCT FROM ${hmacParam}`;
  } else {
    correspondentFilter = "";
  }

  return emailRepository.query(
    `SELECT
          thread."starCount", thread."isArchived", thread."urgencyScore",
          thread."priorityExplanation", thread."priorityScore", thread."isProcessingPriority",
          thread."keepInAction", thread."workItemKey", thread."githubMentionedAt",
          thread."githubMetadata", thread."categoryExplanation",
          thread."protoCategoryId", thread."categoryId", thread."categorySource",
          thread."categoryDecisionProvider", thread."prioritySource", thread."priorityDecisionProvider",
          uc."contextValue" AS "categoryName",
          thread."updatedAt" as "threadUpdatedAt",
          thread."isBatched", thread."batchReleaseAt", thread."wasDeliveredEarly",
          thread."batchDecisionReason",
          pc."name" as "protoCategoryName", pc."description" as "protoCategoryDescription",
      e.id, e."userId", e."threadId", e."emailThreadId", e."messageId",
      e."googleAccountId", e."office365AccountId", e."zohoAccountId",
      e."from", e."fromName", e."senderJobTitle", e.subject,
      e."isSnoozed", e."snoozeUntil", e."isRead", e.summary, e."isProcessingSummary",
      e."summarySource",
      e.body, e."htmlBody",
      e."phishingConfidence", e."phishingReason", e."phishingCheckedAt",
      e."senderAuthResults",
      e."unsubscribeOptions",
      e."receivedAt", e.labels, e."to", e."cc", e."senderContactId",
      e."sentByAutoResponder",
      ${HAS_AUTO_RESPONSE_DRAFT_SQL},
      ${AUTO_DRAFT_REASON_SQL},
      correspondent."from" as "correspondentEmail",
      correspondent."fromName" as "correspondentName",
      thread_labels."allThreadLabels"
    FROM email_threads thread
    CROSS JOIN LATERAL (
      SELECT em.id, em."userId", em."threadId", em."emailThreadId", em."messageId",
        em."from", em."fromName", em."senderJobTitle", em.subject,
        em."googleAccountId", em."office365AccountId", em."zohoAccountId",
        em."isSnoozed", em."snoozeUntil", em."isRead", em.summary, em."isProcessingSummary",
        em."summarySource",
        ${INBOX_PREVIEW_BODY_COLUMNS_SQL},
        em."phishingConfidence", em."phishingReason", em."phishingCheckedAt",
        em."senderAuthResults",
        em."unsubscribeOptions",
        em."receivedAt", em.labels, em."to", em."cc", em."senderContactId",
        em."sentByAutoResponder"
      FROM emails em
      WHERE em."emailThreadId" = thread.id AND em."userId" = $1
      ORDER BY em."receivedAt" DESC, em.id DESC LIMIT 1
    ) e
    -- correspondent: the most recent sender in the thread who isn't the user,
    -- so the list shows who last wrote (and the other party when the user replied last)
    LEFT JOIN LATERAL (
      SELECT cor."from", cor."fromName"
      FROM emails cor
      WHERE cor."emailThreadId" = thread.id AND cor."userId" = $1
        ${correspondentFilter}
      ORDER BY cor."receivedAt" DESC, cor.id DESC LIMIT 1
    ) correspondent ON true
    LEFT JOIN LATERAL (
      SELECT array_agg(em.labels) AS "allThreadLabels" FROM emails em
      WHERE em."emailThreadId" = thread.id AND em.labels IS NOT NULL
    ) thread_labels ON true
    LEFT JOIN proto_categories pc ON pc.id = thread."protoCategoryId"
    ${buildUserCategoryJoinSql("$1")}
    WHERE thread."userId" = $1 ${threadFilter} ${additionalFilters}
      ${INBOX_SCOPE_VISIBILITY_SQL}
      ${inboxWorkItemNewestThreadSql(siblingFilters)}
    ${INBOX_SCOPE_ORDER_BY_SQL}
    LIMIT ${inboxRowLimit(mode)}`,
    queryParams,
  ) as Promise<RawEmailRow[]>;
}
