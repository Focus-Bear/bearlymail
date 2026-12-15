/**
 * Shared types, constants, and pure helper functions for EmailInboxService.
 * Extracted to keep email-inbox.service.ts under the 800-line limit.
 */

import { INBOX_MODES } from "../constants/query-limits";
import type { Email } from "../database/entities/email.entity";
import { EncryptionHelper } from "../encryption/encryption.helper";
import type { SenderAuthResults } from "../utils/authentication-results.util";
import {
  appendInboxScopeFilters,
  InboxScopeFilters,
} from "./email-inbox-scope.helpers";

export const BLOCKED_MODE_THREAD_FILTER = `AND thread."isArchived" = true AND (thread."hasBlockedLabel" = true OR thread."archivedByWorkflow" = true)`;

/** Display name used for the null-category (uncategorized) bucket; inbox summary uses id: null. */
export const INBOX_OTHER_CATEGORY_NAME = "Other";

/** Key the client sends for the null-category (uncategorized) bucket. */
export const INBOX_UNCATEGORIZED_CATEGORY_KEY = "uncategorized";

/**
 * Summary id / category key for threads whose category the AI is still
 * deciding. Kept apart from "Other" so a brand-new inbox doesn't look like
 * everything was filed as Other before categorisation has run. Must match the
 * client's CATEGORY_KEY_PENDING.
 */
export const INBOX_PENDING_CATEGORY_KEY = "pending-categorisation";

/**
 * Display name for the pending bucket. The web client translates it by key;
 * the English name keeps older clients that render `name` verbatim readable.
 */
export const INBOX_PENDING_CATEGORY_NAME = "AI deciding category";

/** True for the request keys that address the null-category bucket ("Other"). */
export function isOtherCategoryKey(key: string): boolean {
  return (
    key === INBOX_OTHER_CATEGORY_NAME ||
    key === INBOX_UNCATEGORIZED_CATEGORY_KEY
  );
}

/** True for any bucket key that is not a real category UUID. */
export function isSentinelCategoryKey(key: string): boolean {
  return isOtherCategoryKey(key) || key === INBOX_PENDING_CATEGORY_KEY;
}

/**
 * A thread is "pending categorisation" when it has no resolved category yet and
 * the refine pipeline (rules → local model → LLM) is still running for it.
 * `isProcessingPriority` is set when the email is persisted for AI processing
 * (and when the onboarding sort re-queues a thread still in "Other") and
 * cleared once that pipeline writes the priority + category, so it is the
 * in-flight signal for categorisation too. A null category with the flag clear
 * is a settled "Other".
 */
export function isThreadCategoryPending(thread: {
  hasResolvedCategory: boolean;
  isProcessingPriority: boolean | null | undefined;
}): boolean {
  return !thread.hasResolvedCategory && thread.isProcessingPriority === true;
}

/**
 * Returns the SQL WHERE fragment for thread filtering based on inbox mode.
 */
export function buildThreadFilter(mode: string): string {
  if (mode === INBOX_MODES.TRIAGE)
    return 'AND thread."isArchived" = false AND thread."starCount" = 0';
  if (mode === INBOX_MODES.ACTION || mode === INBOX_MODES.FOLLOW_UP)
    return 'AND thread."isArchived" = false AND thread."starCount" > 0';
  if (mode === INBOX_MODES.BLOCKED) return BLOCKED_MODE_THREAD_FILTER;
  return 'AND thread."isArchived" = false';
}

export interface RawEmailRow {
  id: string;
  userId: string;
  threadId: string;
  emailThreadId: string;
  messageId: string;
  googleAccountId: string | null;
  office365AccountId: string | null;
  zohoAccountId: string | null;
  from: string | null;
  fromName: string | null;
  senderJobTitle: string | null;
  subject: string | null;
  summary: string | null;
  /** NULL when the shown summary is only a preview derived from the body. */
  summarySource: "llm" | "deterministic" | null;
  // Only populated for blank-summary rows (see INBOX_PREVIEW_BODY_COLUMNS_SQL) so
  // the inbox can derive a deterministic preview; NULL for every other row.
  body: string | null;
  htmlBody: string | null;
  labels?: string;
  priorityExplanation?: string;
  githubMetadata?: string;
  isSnoozed: boolean;
  snoozeUntil: Date | null;
  isBatched: boolean;
  batchReleaseAt: Date | null;
  wasDeliveredEarly: boolean;
  batchDecisionReason: string | null;
  isRead: boolean;
  isProcessingPriority: boolean;
  keepInAction: boolean;
  workItemKey?: string | null;
  githubMentionedAt?: Date | null;
  isProcessingSummary: boolean;
  receivedAt: Date;
  starCount: number;
  isArchived: boolean;
  urgencyScore: number | null;
  threadUpdatedAt: Date;
  // resolved from user_contexts JOIN — not stored on thread
  categoryName: string | null;
  categoryExplanation: string | null;
  categoryId: string | null;
  /** Stored provenance bucket for the thread's category (user/rule/local/priority/summary). */
  categorySource: string | null;
  /** Stored AI engine for an AI-decided category (see decision-provider.helper.ts). */
  categoryDecisionProvider: string | null;
  /** Stored provenance of priorityScore (llm/rule/local). */
  prioritySource: string | null;
  /** Stored AI engine for an LLM-scored priority. */
  priorityDecisionProvider: string | null;
  protoCategoryId: string | null;
  protoCategoryName: string | null;
  protoCategoryDescription: string | null;
  correspondentEmail: string | null;
  correspondentName: string | null;
  phishingConfidence: "low" | "medium" | "high" | null;
  phishingReason: string | null;
  /** When a full analysis last gave a verdict; NULL = never checked. */
  phishingCheckedAt: Date | null;
  /** Shown with the phishing verdict in the priority popover. */
  senderAuthResults: SenderAuthResults | null;
  /** Encrypted JSON; only the derived method is sent to the client. */
  unsubscribeOptions?: string | null;
  priorityScore: number | null;
  to: string | null;
  cc: string | null;
  latestFrom?: string | null;
  sentByAutoResponder?: boolean;
  /** See HAS_AUTO_RESPONSE_DRAFT_SQL in email-inbox-query.helpers.ts. */
  hasAutoResponseDraft?: boolean;
  /** Encrypted JSON ReplyDraftReason; see AUTO_DRAFT_REASON_SQL. */
  autoDraftReason?: string | null;
  /** Aggregated encrypted labels from all emails in the thread (used for blocked-mode app-level filter). */
  allThreadLabels?: string[] | null;
}

// System labels shared across providers (Gmail, O365, Zoho)
export const SYSTEM_LABELS = new Set([
  "INBOX",
  "SENT",
  "TRASH",
  "SPAM",
  "DRAFT",
  "UNREAD",
  "STARRED",
  "IMPORTANT",
  "CATEGORY_PERSONAL",
  "CATEGORY_SOCIAL",
  "CATEGORY_PROMOTIONS",
  "CATEGORY_UPDATES",
  "CATEGORY_FORUMS",
  "GREEN_CIRCLE",
  "BLUE_STAR",
  "YELLOW_STAR",
  "RED_BANG",
  "YELLOW_BANG",
  "PURPLE_QUESTION",
  "ORANGE_GUILLEMET",
  "BLUE_INFO",
  "RED_MINUS",
  "YELLOW_MINUS",
  "GREEN_CHECK",
  "BLUE_CHECK",
  "RED_CHECK",
  "ORANGE_CHECK",
]);

/**
 * Fuzzy lookup of a category name in the name→UUID map.
 * Tries exact match first, then strips parentheticals, then prefix-matches.
 */
export function lookupCategoryIdByName(
  name: string,
  categoryNameToId: Map<string, string>,
): string | null {
  const exact = categoryNameToId.get(name);
  if (exact) return exact;
  const nl = name.toLowerCase().trim();
  const np = nl.replace(/\s*\(.*\)\s*$/, "").trim();
  for (const [key, id] of categoryNameToId.entries()) {
    const kl = key.toLowerCase().trim();
    if (kl === np || nl.startsWith(kl) || kl.startsWith(nl)) return id;
  }
  return null;
}

/**
 * Returns true if any of the aggregated encrypted label values in a thread
 * contain the "BearlyMail-Blocked" label after decryption.
 */
export function threadHasBlockedLabel(
  allThreadLabels: string[] | null | undefined,
): boolean {
  if (!allThreadLabels || allThreadLabels.length === 0) return false;
  return allThreadLabels.some((encryptedLabels) => {
    try {
      const decrypted = EncryptionHelper.tryDecrypt(encryptedLabels) || "[]";
      const parsed: unknown = JSON.parse(decrypted);
      return Array.isArray(parsed) && parsed.includes("BearlyMail-Blocked");
    } catch {
      return false;
    }
  });
}

/** One page of the inbox list. */
export interface InboxPage {
  emails: Email[];
  total: number;
  hasMore: boolean;
  /** The query hit its per-mode row limit, so more threads may exist than `total`. */
  isTruncated: boolean;
}

/**
 * Builds the SQL WHERE fragments and query parameters for inbox summary queries.
 * Delegates to the scope shared with runInboxQuery (issue #2062) so the summary
 * count and the thread list apply identical account / priority / assignee
 * filters; the account filter tests `latest_email`, the same representative row
 * the list filters on.
 */
export function buildSummaryFiltersAndParams(
  userId: string,
  filters?: InboxScopeFilters,
): {
  additionalFilters: string;
  siblingFilters: string;
  queryParams: (string | number)[];
} {
  const queryParams: (string | number)[] = [userId];
  const { additionalFilters, siblingFilters } = appendInboxScopeFilters(
    filters,
    2,
    queryParams,
    "latest_email",
  );
  return { additionalFilters, siblingFilters, queryParams };
}
