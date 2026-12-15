import { Injectable, Logger, Optional } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";

import { CloudWatchService } from "../aws/cloudwatch.service";
import { BlockedSendersService } from "../blocked-senders/blocked-senders.service";
import { RATIOS } from "../constants/percentages";
import { PERFORMANCE_BUDGETS } from "../constants/performance-budgets";
import { INBOX_MODES, QUERY_LIMITS } from "../constants/query-limits";
import { Email } from "../database/entities/email.entity";
import { EmailThread } from "../database/entities/email-thread.entity";
import {
  ContextKey,
  UserContext,
} from "../database/entities/user-context.entity";
import { decryptUserContextEntityForApi } from "../encryption/entity-api-decrypt.util";
import { parseCategoryName } from "../utils/category-name.util";
import { computeEmailHmac } from "../utils/hmac-email";
import { attachWorkItemSummaries } from "../work-items/work-item-summary.loader";
import { EmailFollowUpService } from "./email-follow-up.service";
import {
  buildSummaryFiltersAndParams,
  buildThreadFilter,
  INBOX_PENDING_CATEGORY_KEY,
  INBOX_PENDING_CATEGORY_NAME,
  InboxPage,
  isOtherCategoryKey,
  isSentinelCategoryKey,
  lookupCategoryIdByName,
  RawEmailRow,
  threadHasBlockedLabel,
} from "./email-inbox.types";
import {
  EmailInboxCategoryService,
  INBOX_OTHER_CATEGORY_NAME,
} from "./email-inbox-category.service";
import { EmailInboxDecryptService } from "./email-inbox-decrypt.service";
import { runInboxQuery } from "./email-inbox-query.helpers";
import {
  buildUserCategoryJoinSql,
  INBOX_SCOPE_ORDER_BY_SQL,
  INBOX_SCOPE_VISIBILITY_SQL,
  inboxRowLimit,
  inboxWorkItemNewestThreadSql,
} from "./email-inbox-scope.helpers";
import { InboxEmail } from "./interfaces/inbox-email.interface";
import { PerformanceTracker } from "./performance-tracker";

export { BLOCKED_MODE_THREAD_FILTER, RawEmailRow } from "./email-inbox.types";

/** Filters for one inbox fetch plus the category names resolved for them. */
interface InboxCategoryScope {
  filters?: {
    accountIds?: string[];
    categoryIds?: string[];
    minPriority?: number;
    maxPriority?: number;
    /** Filter by assignee userId, or "unassigned" for threads with no assignee. */
    assigneeId?: string;
  };
  /** Context id → decrypted category name; loaded once per category-scoped fetch. */
  categoryIdToName?: Map<string, string>;
}

/**
 * Handles inbox queries, filtering, summary, and decryption of raw query results.
 * Extracted from EmailsService (Phase 1 — lowest risk, read-only methods).
 *
 * Follow-up / action-mode filtering is delegated to EmailFollowUpService.
 * Category counting/filtering is delegated to EmailInboxCategoryService.
 * Decryption/label conversion is delegated to EmailInboxDecryptService.
 */
@Injectable()
export class EmailInboxService {
  private readonly logger = new Logger(EmailInboxService.name);

  constructor(
    @InjectRepository(Email)
    private emailRepository: Repository<Email>,
    @InjectRepository(EmailThread)
    private emailThreadRepository: Repository<EmailThread>,
    @InjectRepository(UserContext)
    private userContextRepository: Repository<UserContext>,
    private blockedSendersService: BlockedSendersService,
    private emailFollowUpService: EmailFollowUpService,
    private emailInboxCategoryService: EmailInboxCategoryService,
    private emailInboxDecryptService: EmailInboxDecryptService,
    @Optional() private cloudWatchService?: CloudWatchService,
  ) {}

  async getInboxSummary(
    userId: string,
    mode: "triage" | "action" | "follow-up" | "blocked" = "triage",
    filters?: {
      categoryIds?: string[];
      minPriority?: number;
      maxPriority?: number;
      includeThreadIds?: boolean;
      accountIds?: string[];
      /** Filter by assignee userId, or "unassigned" for threads with no assignee. */
      assigneeId?: string;
    },
  ): Promise<{
    total: number;
    categories: {
      id: string | null;
      name: string;
      count: number;
      threadIds?: string[];
    }[];
  }> {
    const threadFilter = buildThreadFilter(mode);
    const summaryFilters = buildSummaryFiltersAndParams(userId, filters);
    const needsUserSentLastFilter =
      mode === INBOX_MODES.ACTION || mode === INBOX_MODES.FOLLOW_UP;

    const rows = await this.querySummaryRows({
      userId,
      mode,
      threadFilter,
      ...summaryFilters,
    });

    const userEmailLower =
      await this.emailInboxCategoryService.resolveUserEmailLower(
        userId,
        needsUserSentLastFilter,
      );
    const categoryNameToId = await this.getCategoryNameToIdMap(userId, true);
    await this.blockedSendersService.getBlockedEmailHashes(userId);

    // Follow-up membership is decided by the same follow-up evaluation the list
    // uses (pending follow-up records, reply state), not by a sender heuristic.
    const followUpThreadIds =
      mode === INBOX_MODES.FOLLOW_UP
        ? await this.emailFollowUpService.selectFollowUpThreadIds(userId, rows)
        : undefined;

    const {
      categoryOrder,
      categoryCounts,
      categoryThreadIds,
      categoryUuidByName,
    } = await this.emailInboxCategoryService.countRowsByCategory({
      userId,
      mode,
      rows,
      includeThreadIds: filters?.includeThreadIds ?? false,
      needsUserSentLastFilter,
      userEmailLower,
      followUpThreadIds,
    });

    const visibleCategories =
      this.emailInboxCategoryService.filterVisibleCategoriesByIds(
        userId,
        categoryOrder,
        categoryUuidByName,
        categoryNameToId,
        filters?.categoryIds,
      );

    if (visibleCategories === null) return { total: 0, categories: [] };

    const categories = visibleCategories.map((name) => ({
      id: this.resolveSummaryCategoryId(
        name,
        categoryUuidByName,
        categoryNameToId,
      ),
      name,
      count: categoryCounts[name] || 0,
      ...(filters?.includeThreadIds
        ? { threadIds: categoryThreadIds[name] || [] }
        : {}),
    }));
    const total = categories.reduce((sum, cat) => sum + cat.count, 0);
    return { total, categories };
  }

  /**
   * Summary id for a bucket: null for "Other", the sentinel key for the
   * pending bucket, else the category UUID.
   */
  private resolveSummaryCategoryId(
    name: string,
    categoryUuidByName: Map<string, string>,
    categoryNameToId: Map<string, string>,
  ): string | null {
    if (name === INBOX_OTHER_CATEGORY_NAME) return null;
    if (name === INBOX_PENDING_CATEGORY_NAME) return INBOX_PENDING_CATEGORY_KEY;
    return (
      categoryUuidByName.get(name) ??
      lookupCategoryIdByName(name, categoryNameToId)
    );
  }

  /**
   * Executes the raw SQL for getInboxSummary.
   *
   * Extracted to keep getInboxSummary under the max-lines-per-function limit.
   *
   * `thread."threadId"` is ALWAYS selected, regardless of the caller's
   * `includeThreadIds`: follow-up membership is keyed on it (a row without one
   * is dropped by the shared follow-up rule), so omitting it silently zeroed the
   * Follow-Up tab count. `includeThreadIds` decides only whether the ids are
   * RETURNED to the caller.
   *
   * fix(#1554): both lateral subqueries use CROSS JOIN LATERAL with
   * em."userId" = $1 so that only the current user's emails are considered —
   * matching the behaviour of runInboxQuery() and preventing tab-count inflation
   * in action mode when threads contain emails from multiple users.
   */
  private async querySummaryRows(opts: {
    userId: string;
    mode: string;
    threadFilter: string;
    additionalFilters: string;
    siblingFilters: string;
    queryParams: (string | number)[];
  }): Promise<
    {
      categoryName: string | null;
      categoryId: string | null;
      threadId?: string;
      latestFrom?: string;
      allLabels?: string[] | null;
      priorityScore?: number | null;
      isProcessingPriority?: boolean | null;
      sentByAutoResponder?: boolean | null;
      keepInAction?: boolean | null;
      isSnoozed?: boolean | null;
      snoozeUntil?: Date | null;
    }[]
  > {
    const { mode, threadFilter, additionalFilters, siblingFilters } = opts;
    return this.emailThreadRepository.query(
      `SELECT thread."categoryId", uc."contextValue" AS "categoryName",
              latest_email."latestFrom",
              latest_email."sentByAutoResponder",
              latest_email."isSnoozed", latest_email."snoozeUntil",
              thread."keepInAction",
              thread_labels."allLabels",
              thread."priorityScore", thread."isProcessingPriority",
              thread."threadId"
       FROM email_threads thread
       ${buildUserCategoryJoinSql("$1")}
       CROSS JOIN LATERAL (
         SELECT em."from" AS "latestFrom",
                em."sentByAutoResponder", em."isSnoozed", em."snoozeUntil",
                em."googleAccountId", em."office365AccountId", em."zohoAccountId"
         FROM emails em
         WHERE em."emailThreadId" = thread.id AND em."userId" = $1
         ORDER BY em."receivedAt" DESC, em.id DESC LIMIT 1
       ) latest_email
       LEFT JOIN LATERAL (
         SELECT array_agg(em.labels) AS "allLabels" FROM emails em
         WHERE em."emailThreadId" = thread.id AND em."userId" = $1 AND em.labels IS NOT NULL
       ) thread_labels ON true
       WHERE thread."userId" = $1 ${threadFilter} ${additionalFilters}
         ${INBOX_SCOPE_VISIBILITY_SQL}
         ${inboxWorkItemNewestThreadSql(siblingFilters)}
       ${INBOX_SCOPE_ORDER_BY_SQL}
       LIMIT ${inboxRowLimit(mode)}`,
      opts.queryParams,
    ) as Promise<
      {
        categoryName: string | null;
        categoryId: string | null;
        threadId?: string;
        latestFrom?: string;
        allLabels?: string[] | null;
        priorityScore?: number | null;
        isProcessingPriority?: boolean | null;
      }[]
    >;
  }

  async getInbox(options: {
    userId: string;
    includeBatched?: boolean;
    mode?: "triage" | "action" | "follow-up" | "blocked";
    filters?: {
      accountIds?: string[];
      categoryIds?: string[];
      minPriority?: number;
      maxPriority?: number;
      /** Filter by assignee userId, or "unassigned" for threads with no assignee. */
      assigneeId?: string;
    };
    pagination?: { offset?: number; limit?: number };
    fixStuckCalculatingThreads?: (userId: string) => Promise<unknown>;
  }): Promise<InboxPage> {
    const {
      userId,
      mode = "triage",
      filters,
      pagination,
      fixStuckCalculatingThreads,
    } = options;
    const perf = this.createInboxTracker(mode, filters);

    await this.prepareInboxFetch(userId, fixStuckCalculatingThreads);

    const categoryScope = await this.resolveCategoryScope(
      userId,
      filters,
      perf,
    );
    const scopedFilters = categoryScope.filters;

    const budgetBase =
      mode === INBOX_MODES.ACTION
        ? PERFORMANCE_BUDGETS.THREAD_QUERY_PROCESS
        : PERFORMANCE_BUDGETS.THREAD_QUERY;
    const endCombined = perf.startSpan(
      "combined_query",
      budgetBase + PERFORMANCE_BUDGETS.EMAIL_QUERY,
    );
    const rawEmails = await this.runInboxQuery(userId, mode, scopedFilters);
    endCombined();

    if (rawEmails.length === 0) {
      perf.finish(mode);
      return { emails: [], total: 0, hasMore: false, isTruncated: false };
    }
    this.logger.debug(`Found ${rawEmails.length} threads for mode=${mode}`);

    // Filter blocked-mode threads using raw (encrypted) label data before decryption.
    // This keeps encrypted ciphertext strictly server-side — it is never copied into
    // the InboxEmail response type.
    const filteredRawEmails =
      mode === INBOX_MODES.BLOCKED
        ? rawEmails.filter((row) => threadHasBlockedLabel(row.allThreadLabels))
        : rawEmails;

    const endDecrypt = perf.startSpan(
      "decryption",
      PERFORMANCE_BUDGETS.DECRYPTION,
    );
    const threadRepresentatives: InboxEmail[] = filteredRawEmails.map(
      (row: RawEmailRow) =>
        this.emailInboxDecryptService.decryptRawEmailRow(row),
    );
    endDecrypt();

    const maxResults =
      mode === INBOX_MODES.ACTION
        ? QUERY_LIMITS.INBOX_PROCESS_TOTAL
        : QUERY_LIMITS.INBOX_TOTAL;
    const { emails: filteredEmails, blockedCount } =
      await this.applyPostQueryFilters(
        userId,
        mode,
        threadRepresentatives,
        perf,
        categoryScope,
      );

    this.emailInboxDecryptService
      .convertEmailLabels(userId, filteredEmails)
      .catch((err) => this.logger.error("Error converting labels:", err));

    const allFiltered = filteredEmails.slice(0, maxResults);
    const total = allFiltered.length;
    const qOffset = pagination?.offset ?? 0;
    const qLimit = pagination?.limit ?? total;
    const finalEmails = allFiltered.slice(qOffset, qOffset + qLimit);
    const hasMore = qOffset + finalEmails.length < total;

    await this.decorateInboxPage(userId, finalEmails);

    this.logger.log(
      `getInbox(${mode}): Returning ${finalEmails.length}/${total} threads (from ${rawEmails.length} matching, ${blockedCount} blocked)`,
    );
    perf.finish(mode);
    return {
      emails: finalEmails,
      total,
      hasMore,
      isTruncated: rawEmails.length >= inboxRowLimit(mode),
    };
  }

  /** Per-row extras for the page being returned: category ids, work-item summaries. */
  private async decorateInboxPage(
    userId: string,
    emails: InboxEmail[],
  ): Promise<void> {
    this.emailInboxDecryptService.assignCategoryIds(emails);
    await attachWorkItemSummaries(this.emailRepository, userId, emails);
  }

  /**
   * Category accordion loads are tracked under their own operation name and
   * budget so they can be told apart from full inbox loads in CloudWatch and
   * the "PERF ISSUE" logs.
   */
  private createInboxTracker(
    mode: "triage" | "action" | "follow-up" | "blocked",
    filters: InboxCategoryScope["filters"],
  ): PerformanceTracker {
    if (!filters?.categoryIds?.length) {
      return new PerformanceTracker(
        `getInbox(${mode})`,
        this.cloudWatchService,
      );
    }
    const budget =
      mode === INBOX_MODES.ACTION
        ? PERFORMANCE_BUDGETS.INBOX_CATEGORY_FETCH_PROCESS
        : PERFORMANCE_BUDGETS.INBOX_CATEGORY_FETCH;
    return new PerformanceTracker(
      `getInboxCategory(${mode})`,
      this.cloudWatchService,
      budget,
    );
  }

  /**
   * For a category-scoped fetch, loads the user's category names once and uses
   * them for both the SQL scope (name-sibling expansion) and the post-query
   * category filter, instead of loading and decrypting them twice.
   */
  private async resolveCategoryScope(
    userId: string,
    filters: InboxCategoryScope["filters"],
    perf: PerformanceTracker,
  ): Promise<InboxCategoryScope> {
    if (!filters?.categoryIds?.length) return { filters };
    const endScope = perf.startSpan(
      "category_scope",
      PERFORMANCE_BUDGETS.CATEGORY_SCOPE_RESOLVE,
    );
    const categoryIdToName = await this.loadCategoryIdToName(userId);
    endScope();
    return {
      filters: this.expandCategoryFilterToNameSiblings(
        filters,
        categoryIdToName,
      ),
      categoryIdToName,
    };
  }

  /** Maps each of the user's EMAIL_CATEGORY context ids to its decrypted category name. */
  private async loadCategoryIdToName(
    userId: string,
  ): Promise<Map<string, string>> {
    const ctxs = await this.userContextRepository.find({
      where: { userId, contextKey: ContextKey.EMAIL_CATEGORY },
      select: { contextId: true, contextValue: true },
    });
    for (const ctx of ctxs) decryptUserContextEntityForApi(ctx);
    return new Map(
      ctxs.map((ctx) => [ctx.contextId, parseCategoryName(ctx.contextValue)]),
    );
  }

  /** Warms the blocked-sender cache and occasionally repairs stuck priority flags. */
  private async prepareInboxFetch(
    userId: string,
    fixStuckCalculatingThreads?: (userId: string) => Promise<unknown>,
  ): Promise<void> {
    await this.blockedSendersService.getBlockedEmailHashes(userId);
    if (Math.random() < RATIOS.SMALL && fixStuckCalculatingThreads) {
      fixStuckCalculatingThreads(userId).catch((err) =>
        this.logger.error("Error auto-fixing stuck calculating threads:", err),
      );
    }
  }

  /**
   * The summary buckets threads by category NAME, so when two contexts share a
   * name (a re-created or duplicated category) one summary entry covers threads
   * carrying either UUID. A per-category fetch for that entry's UUID must
   * therefore include every UUID with the same name, or it returns fewer rows
   * than the header count (issue #2062).
   */
  private expandCategoryFilterToNameSiblings(
    filters: InboxCategoryScope["filters"],
    idToName: Map<string, string>,
  ): InboxCategoryScope["filters"] {
    const requested = filters?.categoryIds ?? [];
    const realIds = requested.filter((id) => !isSentinelCategoryKey(id));
    if (realIds.length === 0) return filters;

    const requestedNames = new Set(
      realIds
        .map((id) => idToName.get(id))
        .filter((name): name is string => name !== undefined),
    );
    const siblings = Array.from(idToName)
      .filter(([, name]) => requestedNames.has(name))
      .map(([contextId]) => contextId);
    const expanded = Array.from(new Set([...requested, ...siblings]));
    return { ...filters, categoryIds: expanded };
  }

  async getCategoryNameToIdMap(
    userId: string,
    deduplicateWithWarning = false,
  ): Promise<Map<string, string>> {
    const ctxs = await this.userContextRepository.find({
      where: { userId, contextKey: ContextKey.EMAIL_CATEGORY },
      select: {
        contextId: true,
        contextValue: true,
        createdAt: true,
      },
    });
    for (const ctx of ctxs) {
      decryptUserContextEntityForApi(ctx);
    }
    if (!deduplicateWithWarning) {
      const map = new Map<string, string>();
      for (const ctx of ctxs)
        map.set(parseCategoryName(ctx.contextValue), ctx.contextId);
      return map;
    }
    // Fix #1258: deduplicate — keep oldest UUID as canonical.
    const byName = new Map<string, UserContext[]>();
    for (const ctx of ctxs) {
      const categoryName = parseCategoryName(ctx.contextValue);
      const existing = byName.get(categoryName) ?? [];
      existing.push(ctx);
      byName.set(categoryName, existing);
    }
    const result = new Map<string, string>();
    for (const [name, contexts] of byName.entries()) {
      if (contexts.length > 1) {
        contexts.sort(
          (ctxA, ctxB) => ctxA.createdAt.getTime() - ctxB.createdAt.getTime(),
        );
        this.logger.warn(
          `Duplicate category "${name}" for user ${userId}: ` +
            `${contexts.length} entries. Using oldest UUID.`,
        );
      }
      result.set(name, contexts[0].contextId);
    }
    return result;
  }

  async runInboxQuery(
    userId: string,
    mode: string,
    filters?: {
      accountIds?: string[];
      categoryIds?: string[];
      minPriority?: number;
      maxPriority?: number;
      /** Filter by assignee userId, or "unassigned" for threads with no assignee. */
      assigneeId?: string;
    },
  ): Promise<RawEmailRow[]> {
    const userEmailLower =
      await this.emailInboxCategoryService.resolveUserEmailLower(userId, true);
    const userEmailHmac = userEmailLower
      ? computeEmailHmac(userEmailLower)
      : undefined;
    return runInboxQuery(
      this.emailRepository,
      userId,
      mode,
      filters,
      userEmailHmac,
    );
  }

  async applyPostQueryFilters(
    userId: string,
    mode: string,
    emails: InboxEmail[],
    perf: PerformanceTracker,
    scope?: InboxCategoryScope,
  ): Promise<{ emails: InboxEmail[]; blockedCount: number }> {
    const filters = scope?.filters;
    const endBlockedFilter = perf.startSpan(
      "blocked_filter",
      QUERY_LIMITS.MAX_RESULTS_DEFAULT,
    );
    // Blocked-mode thread filtering (by encrypted label) is applied upstream on raw
    // rows before decryption. Here we only need to filter by blocked senders for
    // non-blocked modes.
    const blockedEmailIds =
      mode === INBOX_MODES.BLOCKED
        ? []
        : await this.blockedSendersService.filterBlockedEmails(
            userId,
            emails.map((emailItem) => ({
              id: emailItem.id,
              from: emailItem.from,
            })),
          );
    const blockedSet = new Set(blockedEmailIds);
    let filteredEmails = emails.filter(
      (emailItem) => !blockedSet.has(emailItem.id),
    );
    endBlockedFilter();

    if (blockedEmailIds.length > 0)
      this.logger.debug(
        `Filtered ${blockedEmailIds.length} emails from blocked senders`,
      );

    if (filters?.categoryIds && filters.categoryIds.length > 0) {
      // Client sends "uncategorized" for the null-category bucket; treat as synonym for "Other".
      const requestedOther = filters.categoryIds.some(isOtherCategoryKey);
      const requestedPending = filters.categoryIds.includes(
        INBOX_PENDING_CATEGORY_KEY,
      );
      const realIds = filters.categoryIds.filter(
        (id) => !isSentinelCategoryKey(id),
      );
      const requestedUuids = new Set(realIds);
      const idToName =
        scope?.categoryIdToName ?? (await this.loadCategoryIdToName(userId));
      const requestedNames = new Set(
        realIds
          .map((id) => idToName.get(id))
          .filter((name): name is string => name !== undefined),
      );

      if (realIds.length > 0 && requestedNames.size === 0) {
        this.logger.warn(
          `Category filter: none of the requested UUIDs resolved to a known category (userId=${userId})`,
        );
        return { emails: [], blockedCount: 0 };
      }

      const before = filteredEmails.length;
      filteredEmails = filteredEmails.filter((emailEntry) => {
        // categoryId is the single source of truth (fixes #1293).
        // NULL categoryId → "Other" bucket.
        // Defense-in-depth for #1404: also catch orphaned-UUID threads where
        // decryptRawEmailRow already resolved category to INBOX_OTHER_CATEGORY_NAME.
        const isOtherThread =
          !emailEntry.categoryId ||
          emailEntry.category === INBOX_OTHER_CATEGORY_NAME;
        // Pending threads live in their own bucket, never in "Other".
        if (emailEntry.isCategoryPending) return requestedPending;
        if (requestedOther && isOtherThread) return true;
        if (emailEntry.categoryId && !isOtherThread)
          return requestedUuids.has(emailEntry.categoryId);
        return false;
      });
      const removed = before - filteredEmails.length;
      if (removed > 0)
        this.logger.debug(
          `Category filter: Removed ${removed} emails not matching category UUIDs: ${filters.categoryIds.join(", ")}`,
        );
    }

    if (mode === INBOX_MODES.ACTION)
      filteredEmails = await this.emailFollowUpService.filterActionModeEmails(
        userId,
        filteredEmails,
        perf,
      );
    if (mode === INBOX_MODES.FOLLOW_UP)
      filteredEmails = await this.emailFollowUpService.filterFollowUpModeEmails(
        userId,
        filteredEmails,
        perf,
      );

    return { emails: filteredEmails, blockedCount: blockedEmailIds.length };
  }

  /** Expose decrypt for consumers that receive raw query rows (e.g. email-debug). */
  decryptRawEmailRow(row: RawEmailRow): InboxEmail {
    return this.emailInboxDecryptService.decryptRawEmailRow(row);
  }
}
