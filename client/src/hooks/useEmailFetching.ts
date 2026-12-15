import React, { useCallback, useEffect, useRef } from 'react';
import { unstable_batchedUpdates } from 'react-dom';
import { useDispatch, useSelector, useStore } from 'react-redux';
import axios from 'axios';
import { Email, InboxMode } from 'types/email';
import { devLog } from 'utils/dev-logger';
import {
  clearCacheForMode,
  filterHash,
  getCachedCategoryEmails,
  getCachedSummary,
  setCachedCategoryEmails,
  setCachedSummary,
} from 'utils/emailCache';
import { getAxiosErrorMessage } from 'utils/errors';
import { isNoMailboxError } from 'utils/mailboxConnection';

import { API_URL } from 'config/api';
import {
  BACKOFF_RETRY_BUFFER_MS,
  CATEGORY_PAGE_SIZE,
  HTTP_TOO_MANY_REQUESTS,
  HTTP_UNAUTHORIZED,
  INBOX_BATCH_MAX_CATEGORIES,
  INBOX_FETCH_LIMIT,
  MAX_CATEGORY_FETCH_RETRIES,
  MS_PER_SECOND,
} from 'constants/numbers';
import {
  CATEGORY_OTHER,
  ERROR_CODE_ERR_NETWORK,
  ERROR_CODE_GMAIL_REQUIRED,
  ERROR_GMAIL,
  ERROR_GMAIL_REQUIRED,
  ERROR_NETWORK,
  MODE_AUTORESPONDED,
  MODE_SCHEDULED,
  MODE_SENT,
  PARAM_CATEGORY_IDS,
} from 'constants/strings';
import { chunkKeys, planCategoryRefresh, refreshLimitFor } from 'hooks/categoryRefresh';
import { InboxFilter, resolveEffectiveFilters } from 'hooks/useInboxFilters';
import { BackoffContext, usePollingWithBackoff } from 'hooks/usePollingWithBackoff';
import { useRefreshAfterRetriedGoogleAction } from 'hooks/useRefreshAfterRetriedGoogleAction';
import {
  selectCategorySummary,
  selectLoadedCategoryNames,
  selectLoadingCategoryNames,
} from 'store/selectors/emailSelectors';
import {
  CategorySummaryItem,
  clearCategoryState,
  clearCategorySummaryCount,
  markCategoryFetchExhausted,
  markCategoryLoaded,
  markCategoryLoadFailed,
  markCategoryLoading,
  pruneStaleOptimisticRemovals,
  reconcileCategorySummaryCount,
  setCategorySummary,
  setCurrentOffset,
  setDecrypting,
  setEmails,
  setFetchError,
  setHasMore,
  setLastFetchedAt,
  setLoading,
  setLoadingModeSwitch,
  setRefreshing,
  setSummaryLoading,
  setTotalCount,
  updateCategoryEmails,
} from 'store/slices/emailSlice';
import {
  CategoryPage,
  markCategoriesStale,
  setCategoryPagination,
} from 'store/slices/inboxDataSlice';
import { AppDispatch, RootState } from 'store/store';

const ABORT_ERROR_NAME = 'AbortError';

/** How long (ms) the inbox cache is considered fresh before a full re-fetch is needed. */
export const INBOX_CACHE_TTL_MS = 60_000;

/** Offset + limit of one category row request. */
export interface CategoryPageRequest {
  offset: number;
  limit: number;
}

const FIRST_CATEGORY_PAGE: CategoryPageRequest = { offset: 0, limit: CATEGORY_PAGE_SIZE };

/** Response shape of GET /emails/inbox for a single category. */
export interface CategoryInboxResponse {
  emails: Email[];
  total?: number;
  hasMore?: boolean;
  /** True when the server's per-mode row limit cut the list short: `total` is then a minimum. */
  isTruncated?: boolean;
}

/** One category's rows as returned by GET /emails/inbox-batch. */
interface CategoryBatchPage {
  key: string;
  emails: Email[];
  total?: number;
  hasMore?: boolean;
}

/** Paging state from a category response, tolerating servers/mocks that omit total/hasMore. */
export function toCategoryPage(response: { emails?: Email[]; total?: number; hasMore?: boolean }): CategoryPage {
  const rowCount = response.emails?.length ?? 0;
  return { total: response.total ?? rowCount, hasMore: response.hasMore ?? false };
}

/** Record the paging state of a category's freshly loaded first page. */
function recordCategoryPage(dispatch: AppDispatch, categoryKey: string, response: CategoryInboxResponse): void {
  dispatch(setCategoryPagination({ categoryKey, ...toCategoryPage(response) }));
}

/** Count loaded rows per category key, using the same keying the accordion groups by. */
function countRowsByCategory(emails: Email[]): Map<string, number> {
  const counts = new Map<string, number>();
  emails.forEach(email => {
    const key = getCategoryKey(email.category_id, email.category ?? CATEGORY_OTHER);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  });
  return counts;
}

/** Fetch several categories' rows in one /emails/inbox-batch round-trip. */
async function fetchCategoryBatch({
  mode,
  filters,
  keys,
  limit,
  signal,
}: {
  mode: InboxMode;
  filters: InboxFilter | undefined;
  keys: string[];
  limit: number;
  signal?: AbortSignal;
}): Promise<CategoryBatchPage[]> {
  const params = buildBatchParamsImpl(mode, filters, keys, limit);
  const response = await axios.get<{ categories?: CategoryBatchPage[] }>(
    `${API_URL}/emails/inbox-batch?${params.toString()}`,
    { signal }
  );
  const pagesByKey = new Map((response.data?.categories ?? []).map(page => [page.key, page]));
  // A key the server didn't return (e.g. dropped past its cap) comes back as an empty page.
  return keys.map(key => pagesByKey.get(key) ?? { key, emails: [] });
}

interface UseEmailFetchingProps {
  mode: InboxMode;
  filters?: InboxFilter;
}

/**
 * Compute the stable category key used as the canonical identifier throughout the client.
 *
 * Returns the UUID when present, otherwise the constant "uncategorized" string —
 * EXCEPT when the resolved display name is the reserved "Other" sentinel
 * (`CATEGORY_OTHER`). The server collapses every category named "Other" into the
 * null/uncategorized bucket (the summary serializes it with `id: null`, see
 * email-inbox.service.ts), even when a real user category happens to be named
 * "Other" and carries a non-null `category_id`. If we keyed those emails by their
 * UUID, they would never match the summary's id-null "Other" accordion — the
 * category would show a count but load zero emails (issue #2062). Mirroring the
 * server's name-based collapse keeps producer (email rows) and consumer (summary
 * accordions) keys in sync.
 */
export function getCategoryKey(id: string | null | undefined, name?: string): string {
  if (name === CATEGORY_OTHER) {
    return 'uncategorized';
  }
  return id ?? 'uncategorized';
}

async function fetchAutoRespondedEmails(
  dispatch: AppDispatch,
  buildAutoRespondedParams: () => URLSearchParams,
  buildAutoRespondedSummary: (emails: Email[]) => Array<{ id: null; name: string; count: number }>,
  signal?: AbortSignal
): Promise<void> {
  const params = buildAutoRespondedParams();
  const response = await axios.get(`${API_URL}/auto-responder/threads?${params.toString()}`, { signal });
  const { emails = [], total = 0, hasMore = false } = response.data;

  const normalizedEmails: Email[] = emails.map((email: Email) => ({
    ...email,
    category: email.category || CATEGORY_OTHER,
  }));
  const categorySummary = buildAutoRespondedSummary(normalizedEmails);

  dispatch(setEmails(normalizedEmails));
  dispatch(setCategorySummary(categorySummary));
  dispatch(setSummaryLoading(false));
  dispatch(setTotalCount(total));
  dispatch(setHasMore(hasMore));
  dispatch(setCurrentOffset(normalizedEmails.length));
  // Auto-responded categories have no UUID — key = name
  categorySummary.forEach(category => {
    dispatch(markCategoryLoaded(getCategoryKey(category.id, category.name)));
  });
}

/** Views that load their own list (not inbox threads), so the inbox summary fetch is skipped. */
const MODES_WITH_OWN_LIST: ReadonlySet<InboxMode> = new Set<InboxMode>([MODE_SCHEDULED, MODE_SENT]);

/** Says whether a fetch's answer is still wanted, i.e. no newer summary fetch has started since. */
type IsCurrent = () => boolean;

const ALWAYS_CURRENT: IsCurrent = () => true;

/**
 * Captures the fetch session now; the returned check turns false once fetchEmails starts a
 * newer one (e.g. the user ticked another priority box while this request was in flight).
 */
function isSessionCurrent(fetchSessionRef: React.MutableRefObject<number>): IsCurrent {
  const sessionId = fetchSessionRef.current;
  return () => fetchSessionRef.current === sessionId;
}

/**
 * Fetch the summary and show it. A stale answer (see IsCurrent) is still returned so the
 * caller can cache it under its own filter hash, but it is not shown.
 */
async function fetchInboxSummary(
  dispatch: AppDispatch,
  buildSummaryParams: () => URLSearchParams,
  signal?: AbortSignal,
  isCurrent: IsCurrent = ALWAYS_CURRENT
): Promise<CategorySummaryItem[] | null> {
  const params = buildSummaryParams();
  dispatch(pruneStaleOptimisticRemovals());
  const response = await axios.get(`${API_URL}/emails/inbox-summary?${params.toString()}`, { signal });
  const { total, categories } = response.data;
  if (!isCurrent()) {
    return categories ?? null;
  }
  dispatch(setCategorySummary(categories));
  dispatch(setSummaryLoading(false));
  dispatch(setTotalCount(total));
  return categories ?? null;
}

export function useEmailFetching({ mode, filters }: UseEmailFetchingProps) {
  const dispatch = useDispatch<AppDispatch>();
  // Subscribe to both loaded and loading state for internal guards in fetchCategoryEmails.
  // We use refs so that fetchCategoryEmails doesn't need these as useCallback deps —
  // keeping fetchCategoryEmails stable prevents cascading re-runs of the re-fetch effect
  // in useInboxState every time a category finishes loading.
  const loadedCategoryNames = useSelector(selectLoadedCategoryNames);
  const loadingCategoryNames = useSelector(selectLoadingCategoryNames);
  const categorySummary = useSelector(selectCategorySummary);
  const loadedCategoryNamesRef = useRef<string[]>(loadedCategoryNames);
  loadedCategoryNamesRef.current = loadedCategoryNames;
  const loadingCategoryNamesRef = useRef<string[]>(loadingCategoryNames);
  loadingCategoryNamesRef.current = loadingCategoryNames;
  const categorySummaryRef = useRef<CategorySummaryItem[] | null>(categorySummary);
  categorySummaryRef.current = categorySummary;
  // Incremented each time fetchEmails() is called. fetchCategoryEmails captures the current
  // session ID and abandons its results if the session changed while the API call was in flight.
  // This prevents a stale fetchCategoryEmails from marking a category as "loaded" after
  // fetchEmails() cleared the state, which would block a subsequent re-fetch via the guard.
  // The summary fetches use it the same way, so an older filter's late answer never
  // overwrites the category counts of a newer one (#453).
  const fetchSessionRef = useRef(0);
  // Backoff circuit breaker for category fetches. Stored in refs (not useState) so that
  // backoff tracking never triggers a re-render, which would re-fire Effect 2.
  const categoryBackoff = usePollingWithBackoff({ maxRetries: MAX_CATEGORY_FETCH_RETRIES });
  // Timers used to schedule retry renders after the backoff window elapses
  const pendingRetryTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  // Category keys that already triggered a live-summary reconciliation after an empty fetch.
  // Bounded to one reconciliation per key per fetch session — see reconcileEmptyCategoryWithSummary.
  const summaryReconcileAttemptedRef = useRef<Set<string>>(new Set());
  // Read lazily inside the background refresh so it sees the latest expanded/loaded state
  // without subscribing this hook to every store change.
  const store = useStore<RootState>();
  const refreshInFlightRef = useRef<{ requestKey: string; promise: Promise<void> } | null>(null);

  const buildSummaryParams = useCallback(
    (overrideFilters?: Partial<InboxFilter>) =>
      buildSummaryParamsImpl(mode, overrideFilters ? ({ ...filters, ...overrideFilters } as InboxFilter) : filters),
    [mode, filters]
  );
  const buildCategoryParams = useCallback(
    (categoryKey: string) => buildCategoryParamsImpl(mode, filters, categoryKey),
    [mode, filters]
  );
  const buildAutoRespondedParams = useCallback(
    (overrideFilters?: Partial<InboxFilter>) =>
      buildAutoRespondedParamsImpl(overrideFilters ? ({ ...filters, ...overrideFilters } as InboxFilter) : filters),
    [filters]
  );
  const buildAutoRespondedSummary = useCallback((emails: Email[]) => buildAutoRespondedSummaryImpl(emails), []);

  /**
   * Fetch the inbox summary: category names and counts.
   * This replaces the old fetchEmails behaviour — accordions are rendered from the
   * summary immediately, then each category's emails are loaded lazily on expand.
   *
   * @param overrideFilters - Optional filter overrides to apply immediately, bypassing the
   *   stale-closure problem where React state updates are async but fetchEmails fires
   *   synchronously in the same tick as setPriorityFilter/setAccountFilter/setCategoryFilter.
   *   Pass the new filter values directly so the API call uses them without waiting for
   *   the next render cycle. Fixes: #1165 (stale closure sends wrong minPriority).
   */
  const fetchEmails = useCallback(
    async (signalOrOverride?: AbortSignal | Partial<InboxFilter>, overrideFilters?: Partial<InboxFilter>) => {
      // Support two call signatures:
      //   fetchEmails(signal?)                      — called by useInboxInitialization with an AbortSignal
      //   fetchEmails(overrideFilters?)             — called internally with filter overrides
      const signal = signalOrOverride instanceof AbortSignal ? signalOrOverride : undefined;
      const effectiveOverride = signalOrOverride instanceof AbortSignal ? overrideFilters : signalOrOverride;

      fetchSessionRef.current += 1;
      const isCurrent = isSessionCurrent(fetchSessionRef);
      summaryReconcileAttemptedRef.current = new Set();
      // Fix #846: when filters change, the cached summary and per-category emails are stale
      // by definition (they were fetched with different filter params). Invalidate all cached
      // data for this mode so fetchEmailsImpl always hits the network with the new filter
      // values instead of serving wrong data from the stale-while-revalidate cache.
      if (effectiveOverride) {
        clearCacheForMode(mode);
      }
      const effectiveFilters = effectiveOverride ? ({ ...filters, ...effectiveOverride } as InboxFilter) : filters;
      const buildSummaryParamsWithOverride = () => buildSummaryParamsImpl(mode, effectiveFilters);
      const buildAutoRespondedParamsWithOverride = () => buildAutoRespondedParamsImpl(effectiveFilters);
      await fetchEmailsImpl({
        mode,
        dispatch,
        filters: effectiveFilters,
        buildSummaryParams: buildSummaryParamsWithOverride,
        buildAutoRespondedParams: buildAutoRespondedParamsWithOverride,
        buildAutoRespondedSummary,
        // Fix #1571 Bug 1: pass effective filters so the cache key is scoped to the filter hash.
        activeFilters: effectiveFilters,
        signal,
        isCurrent,
      });
    },
    [mode, dispatch, filters, buildAutoRespondedSummary]
  );

  /**
   * Fetch emails for a single category on accordion expand.
   * @param categoryName - Human-readable name (for display/logging only).
   * @param categoryId   - UUID from the summary API; used as the stable category key
   *                       when available, so name encoding issues don't affect lookups.
   */
  const fetchCategoryEmails = useCallback(
    async (categoryName: string, categoryId?: string | null) => {
      await fetchCategoryEmailsImpl({
        categoryName,
        categoryId,
        mode,
        dispatch,
        buildCategoryParams,
        buildSummaryParams,
        loadedCategoryNamesRef,
        loadingCategoryNamesRef,
        fetchSessionRef,
        categoryBackoff,
        pendingRetryTimersRef,
        categorySummaryRef,
        summaryReconcileAttemptedRef,
      });
      // NOTE: loadedCategoryNames and loadingCategoryNames are read via refs, not deps.
    },
    // categoryBackoff functions are stable (useCallback with []); including them satisfies the rule without causing re-renders.
    [mode, dispatch, buildCategoryParams, buildSummaryParams, categoryBackoff]
  );

  /**
   * Preload emails for several categories in one round-trip (issue #145). Used
   * for the initial top-of-inbox accordions instead of firing one request per
   * category. Marks each category loading, calls /emails/inbox-batch, then writes
   * each returned category's emails to the store + cache and marks it loaded.
   * Returns which keys loaded vs failed so the caller can update category status.
   * A whole-request failure marks every key failed so the lazy per-category fetch
   * can recover on expand.
   */
  const fetchCategoryEmailsBatch = useCallback(
    async (
      items: Array<{ name: string; id?: string | null }>
    ): Promise<{ loadedKeys: string[]; failedKeys: string[] }> => {
      const keys = items.map(item => getCategoryKey(item.id, item.name));
      if (keys.length === 0) {
        return { loadedKeys: [], failedKeys: [] };
      }
      keys.forEach(key => dispatch(markCategoryLoading(key)));
      try {
        dispatch(pruneStaleOptimisticRemovals());
        const pages = await fetchCategoryBatch({ mode, filters, keys, limit: CATEGORY_PAGE_SIZE });
        // Single batched render for all N categories instead of N (see refreshInPlace note).
        unstable_batchedUpdates(() => {
          pages.forEach(page => {
            const emails = page.emails ?? [];
            const categoryPage = toCategoryPage(page);
            dispatch(updateCategoryEmails({ categoryKey: page.key, emails }));
            setCachedCategoryEmails(mode, page.key, emails);
            dispatch(setCategoryPagination({ categoryKey: page.key, ...categoryPage }));
            dispatch(markCategoryLoaded(page.key));
            // Issue #2062: the row query is the truth once loaded. A summary count that
            // disagrees with it came from an older state; a category with no rows must not
            // render. `total` is that query's full row count (= rows returned when the
            // category fits on one page), so paging never under-reports the category.
            dispatch(reconcileCategorySummaryCount({ categoryKey: page.key, loadedCount: categoryPage.total }));
          });
        });
        return { loadedKeys: keys, failedKeys: [] };
      } catch (err) {
        console.warn('[Accordion] Batch category preload failed — falling back to lazy fetch:', err); // nosemgrep
        keys.forEach(key => dispatch(markCategoryLoadFailed(key)));
        return { loadedKeys: [], failedKeys: keys };
      }
    },
    [mode, dispatch, filters]
  );

  // Cleanup: cancel all pending retry timers on unmount
  useEffect(() => {
    const pendingTimers = pendingRetryTimersRef.current;
    return () => {
      pendingTimers.forEach(clearTimeout);
      pendingTimers.clear();
      categoryBackoff.cancelAll();
    };
  }, [categoryBackoff]); // categoryBackoff.cancelAll is stable (useCallback with []); including it satisfies the rule

  /**
   * Silent background refresh (processing poll, cache revalidation). While one is in flight
   * for the same mode + filters, further calls join it instead of stacking another round of
   * requests on a server that is already slow to answer.
   */
  const refreshInPlace = useCallback(
    (signal?: AbortSignal): Promise<void> => {
      const requestKey = `${mode}:${JSON.stringify(filters ?? null)}`;
      const inFlight = refreshInFlightRef.current;
      if (inFlight && inFlight.requestKey === requestKey) {
        return inFlight.promise;
      }
      const promise = refreshInPlaceImpl({
        mode,
        dispatch,
        filters,
        buildSummaryParams,
        buildAutoRespondedParams,
        buildAutoRespondedSummary,
        getState: store.getState,
        // Fix #1571 Bug 1: pass current filters so cache write-back is scoped to filter hash.
        activeFilters: filters,
        signal,
        isCurrent: isSessionCurrent(fetchSessionRef),
      }).finally(() => {
        if (refreshInFlightRef.current?.promise === promise) {
          refreshInFlightRef.current = null;
        }
      });
      refreshInFlightRef.current = { requestKey, promise };
      return promise;
    },
    [mode, dispatch, filters, store, buildSummaryParams, buildAutoRespondedParams, buildAutoRespondedSummary]
  );

  useRefreshAfterRetriedGoogleAction(refreshInPlace);

  return { fetchEmails, fetchCategoryEmails, fetchCategoryEmailsBatch, refreshInPlace };
}

/**
 * Reconcile an ambiguous empty category fetch against the live server summary.
 *
 * A category fetch that returns 0 emails while the summary still shows count > 0 is
 * ambiguous: either the summary is stale and the category is genuinely empty (the #2062
 * "ghost accordion" case), or the FETCH is the wrong side — a stale UUID after server-side
 * category recreation (see fix #1114), a filter mismatch, or a transient error. The old
 * behaviour zeroed the count locally in both cases, which made a real category vanish the
 * moment the user expanded it and kept it hidden for the rest of the session (the
 * setCategorySummary reducer clamp then suppressed any fresh count for it).
 *
 * Instead, refetch the live summary once and let the server decide: a genuinely empty
 * category disappears from the fresh summary, while a mis-keyed one comes back with its
 * current UUID/count. If a second empty fetch happens for the same key in this session
 * (the server persistently reports a count for a category whose fetch is empty), fall back
 * to hiding it locally via clearCategorySummaryCount so the cycle can never loop.
 */
async function reconcileEmptyCategoryWithSummary({
  catKey,
  staleSummaryItem,
  dispatch,
  buildSummaryParams,
  summaryReconcileAttemptedRef,
}: {
  catKey: string;
  staleSummaryItem: CategorySummaryItem | undefined;
  dispatch: AppDispatch;
  buildSummaryParams: () => URLSearchParams;
  summaryReconcileAttemptedRef: React.MutableRefObject<Set<string>>;
}): Promise<void> {
  if (!staleSummaryItem || !(staleSummaryItem.count > 0)) {
    return;
  }
  if (summaryReconcileAttemptedRef.current.has(catKey)) {
    dispatch(clearCategorySummaryCount({ categoryKey: catKey }));
    return;
  }
  summaryReconcileAttemptedRef.current.add(catKey);
  try {
    await fetchInboxSummary(dispatch, buildSummaryParams);
  } catch (err) {
    console.warn('[Accordion] Summary reconciliation after empty category fetch failed:', err);
  }
}

/** Populate Redux from the localStorage cache and kick off a silent background refresh. */
function serveCategoryFromCacheAndRefresh({
  cachedEmails,
  catKey,
  categoryName,
  mode,
  dispatch,
  buildCategoryParams,
  buildSummaryParams,
  fetchSessionRef,
  loadingCategoryNamesRef,
  categorySummaryRef,
  summaryReconcileAttemptedRef,
}: {
  cachedEmails: Email[];
  catKey: string;
  categoryName: string;
  mode: InboxMode;
  dispatch: AppDispatch;
  buildCategoryParams: (categoryKey: string) => URLSearchParams;
  buildSummaryParams: () => URLSearchParams;
  fetchSessionRef: React.MutableRefObject<number>;
  /** Ref to current loading category keys — used to skip background fetch when one is already in-flight. Fix #1665. */
  loadingCategoryNamesRef: React.MutableRefObject<string[]>;
  /** Ref to the latest categorySummary — used to resolve the spinner for genuinely empty categories. Fix #1689. */
  categorySummaryRef: React.MutableRefObject<CategorySummaryItem[] | null>;
  /** Tracks category keys that already triggered a summary reconciliation this session. */
  summaryReconcileAttemptedRef: React.MutableRefObject<Set<string>>;
}): void {
  dispatch(updateCategoryEmails({ categoryKey: catKey, emails: cachedEmails }));
  if (cachedEmails.length > 0) {
    dispatch(markCategoryLoaded(catKey));
  } else {
    // Fix #1689: Cache is empty. Check if the summary also confirms 0 emails.
    // If summary agrees, the category is genuinely empty — mark loaded so the UI
    // shows the empty state instead of an infinite spinner.
    // If summary shows > 0, this is a stale-summary vs empty-cache race — fall
    // through to the background refresh which will reconcile the two.
    const summaryItem = categorySummaryRef.current?.find(
      item => getCategoryKey(item.id, item.name) === catKey
    );
    // Fix: distinguish "summary not yet loaded" (undefined) from "summary confirms 0 emails".
    // summaryItem?.count ?? 0 incorrectly treats undefined-summary as confirmed-0, causing
    // markCategoryLoaded to fire before the summary has been fetched. Only mark loaded when
    // the summaryItem is present AND its count is 0.
    if (summaryItem !== undefined && summaryItem !== null && (summaryItem.count ?? 0) === 0) {
      dispatch(markCategoryLoaded(catKey));
      devLog('[Accordion] Cached category is empty and summary confirms 0 — marking loaded:', categoryName, '(key:', catKey, ')');
      return; // no need for background refresh
    }
    // summaryItem undefined (not yet loaded) or count > 0 — fall through to background refresh
  }

  // Guard: skip background refresh if a fetch is already in-flight for this category
  // (e.g. refreshInPlace is fetching the same category concurrently). Fix #1665.
  if (loadingCategoryNamesRef.current.includes(catKey)) {
    devLog('[Accordion] Skipping background refresh for category (already in-flight):', categoryName, '(key:', catKey, ')');
    return;
  }

  const sessionId = fetchSessionRef.current;
  const params = buildCategoryParams(catKey);
  dispatch(pruneStaleOptimisticRemovals());
  axios
    .get<CategoryInboxResponse>(`${API_URL}/emails/inbox?${params.toString()}`)
    .then(response => {
      if (fetchSessionRef.current !== sessionId) {
        dispatch(markCategoryLoadFailed(catKey)); // allows Effect 2 to schedule a retry
        return;
      }
      const freshEmails: Email[] = response.data.emails;
      dispatch(updateCategoryEmails({ categoryKey: catKey, emails: freshEmails }));
      recordCategoryPage(dispatch, catKey, response.data);
      setCachedCategoryEmails(mode, catKey, freshEmails);
      // Fix #1769: always mark loaded when the background refresh completes, regardless of
      // whether the summary agrees. If the summary is stale (shows count > 0 but API returned 0),
      // the summary reconciliation below will correct the count. Previously dispatching
      // markCategoryLoadFailed left isLoaded=false, causing an infinite spinner.
      dispatch(markCategoryLoaded(catKey));
      if (freshEmails.length === 0) {
        const staleSummaryItem = categorySummaryRef.current?.find(
          item => getCategoryKey(item.id, item.name) === catKey
        );
        devLog('[Accordion] Background refresh returned 0 emails — reconciling with live summary:', categoryName, '(key:', catKey, ')');
        void reconcileEmptyCategoryWithSummary({
          catKey,
          staleSummaryItem,
          dispatch,
          buildSummaryParams,
          summaryReconcileAttemptedRef,
        });
      }
    })
    .catch(err => console.warn('[Accordion] Background refresh failed for category:', categoryName, err));
}

/** Arguments shared between fetchCategoryEmailsImpl and handleCategoryFetchError. */
interface CategoryFetchArgs {
  categoryName: string;
  categoryId?: string | null;
  mode: InboxMode;
  dispatch: AppDispatch;
  buildCategoryParams: (categoryKey: string) => URLSearchParams;
  buildSummaryParams: () => URLSearchParams;
  loadedCategoryNamesRef: React.MutableRefObject<string[]>;
  loadingCategoryNamesRef: React.MutableRefObject<string[]>;
  fetchSessionRef: React.MutableRefObject<number>;
  categoryBackoff: BackoffContext;
  pendingRetryTimersRef: React.MutableRefObject<Set<ReturnType<typeof setTimeout>>>;
  /** Ref to the latest categorySummary from Redux — used to guard stale-UUID cache busts. */
  categorySummaryRef: React.MutableRefObject<CategorySummaryItem[] | null>;
  /** Tracks category keys that already triggered a summary reconciliation this session. */
  summaryReconcileAttemptedRef: React.MutableRefObject<Set<string>>;
}

/** Handles a failed category fetch: applies backoff state and schedules a retry timer. */
function handleCategoryFetchError(
  args: CategoryFetchArgs,
  catKey: string,
  error: unknown,
  sessionId: number
) {
  const { categoryName, dispatch, fetchSessionRef, categoryBackoff, pendingRetryTimersRef } = args;

  // AbortError is an expected, non-actionable signal (e.g. component unmounted or fetch cancelled).
  // Skip backoff/retry logic and swallow silently — logging it as an error would be misleading.
  if (error instanceof DOMException && error.name === ABORT_ERROR_NAME) {
    dispatch(markCategoryLoadFailed(catKey));
    return;
  }
  console.error('[Accordion] Failed to load category:', categoryName, '(key:', catKey, ')', error);
  if (fetchSessionRef.current !== sessionId) {
    return;
  }

  const backoffState = categoryBackoff.onError(catKey, error);
  if (backoffState.exhausted) {
    dispatch(markCategoryFetchExhausted(catKey));
    console.error('[Accordion] Category fetch exhausted after', backoffState.retryCount, 'retries:', categoryName);
    return;
  }

  const is429 = axios.isAxiosError(error) && error.response?.status === HTTP_TOO_MANY_REQUESTS;
  const delayMs = Math.max(0, backoffState.nextAllowedAt - Date.now());
  console.warn( // nosemgrep
    `[Accordion] Category load failed (${is429 ? '429' : 'error'}), retry ${backoffState.retryCount}/${MAX_CATEGORY_FETCH_RETRIES} in ${Math.round(delayMs / MS_PER_SECOND)}s:`,
    categoryName
  );
  dispatch(markCategoryLoadFailed(catKey));

  const retryTimer = setTimeout(() => {
    pendingRetryTimersRef.current.delete(retryTimer);
    fetchCategoryEmailsImpl(args).catch(err => console.error('[limbo-recovery] Backoff retry failed:', err));
  }, delayMs + BACKOFF_RETRY_BUFFER_MS);
  pendingRetryTimersRef.current.add(retryTimer);
}

/** Returns true if a category fetch should be skipped (already loaded, loading, wrong mode, or in backoff). */
function shouldSkipCategoryFetch(args: CategoryFetchArgs, catKey: string): boolean {
  const { mode, loadedCategoryNamesRef, loadingCategoryNamesRef, categoryBackoff } = args;
  return (
    loadedCategoryNamesRef.current.includes(catKey) ||
    loadingCategoryNamesRef.current.includes(catKey) ||
    mode === MODE_AUTORESPONDED ||
    categoryBackoff.shouldSkip(catKey)
  );
}

// eslint-disable-next-line max-statements -- pre-existing: complex async function with many conditional branches
async function fetchCategoryEmailsImpl(args: CategoryFetchArgs) {
const { categoryName, categoryId, mode, dispatch, buildCategoryParams, buildSummaryParams, fetchSessionRef, categoryBackoff, loadingCategoryNamesRef, categorySummaryRef, summaryReconcileAttemptedRef } = args;
  // Compute the stable key: UUID when available, name as fallback
  const catKey = getCategoryKey(categoryId, categoryName);

  // Early-exit: already loaded/loading, wrong mode, or in backoff/circuit-open state.
  if (shouldSkipCategoryFetch(args, catKey)) {
    return;
  }

  // Stale-while-revalidate for categories: show cached emails instantly, refresh in background.
  // Fix #1769: enforce the same TTL as the summary cache so category entries older than
  // INBOX_CACHE_TTL_MS are treated as a cache miss and re-fetched with a loading indicator.
  const cachedEmails = getCachedCategoryEmails(mode, catKey, INBOX_CACHE_TTL_MS);
  if (cachedEmails !== null) {
serveCategoryFromCacheAndRefresh({ cachedEmails, catKey, categoryName, mode, dispatch, buildCategoryParams, buildSummaryParams, fetchSessionRef, loadingCategoryNamesRef, categorySummaryRef, summaryReconcileAttemptedRef });
    return;
  }

  const sessionId = fetchSessionRef.current;
  categoryBackoff.markInFlight(catKey);
  dispatch(markCategoryLoading(catKey));
  devLog('[Accordion] Fetching category:', categoryName, '(key:', catKey, ')');

  try {
    const params = buildCategoryParams(catKey);
    dispatch(pruneStaleOptimisticRemovals());
    const response = await axios.get<CategoryInboxResponse>(`${API_URL}/emails/inbox?${params.toString()}`);
    // Emails now include category_id (UUID) from the server, so groupEmailsByCategory
    // keys by UUID directly. No normalization needed.
    const emails: Email[] = response.data.emails;

    if (fetchSessionRef.current !== sessionId) {
      devLog('[Accordion] Stale fetch discarded for category:', categoryName, '(session changed)');
      return;
    }

    // Look up the cached summary entry once for both stale-UUID detection (Fix #1114) and
    // empty-category clearing (Fix #2062). The id-OR-name predicate also catches stale-UUID
    // entries where the summary still has the old id but the name matches.
    const summaryItem = emails.length === 0
      ? categorySummaryRef.current?.find(
          item => item.id === categoryId || item.name === categoryName
        )
      : undefined;

    // Fix #1114 — stale UUID self-healing:
    // Only bust the cache when the category summary said count > 0 but the fetch returned 0,
    // which suggests a stale UUID (category re-created server-side after a schema change).
    // Skip the bust for legitimately empty categories (summary count === 0) to avoid
    // unnecessary cache invalidation on every expand of an empty category.
    if (emails.length === 0 && categoryId) {
      const summaryCount = summaryItem?.count ?? 0;
      if (summaryCount > 0) {
        console.warn(
          '[Accordion] Category returned 0 emails but summary says',
          summaryCount,
          '— possible stale UUID, busting summary cache for mode:',
          mode,
          '| category:',
          categoryName,
          '(key:',
          catKey,
          ')'
        );
        // Clear the summary cache so the next inbox load re-fetches fresh UUIDs.
        // The category cache entry will be naturally evicted (we just wrote [] below).
        clearCacheForMode(mode);
      } else {
        devLog(
          '[Accordion] Category returned 0 emails and summary also shows 0 — skipping cache bust for mode:',
          mode,
          '| category:',
          categoryName,
          '(key:',
          catKey,
          ')'
        );
      }
    }

    categoryBackoff.onSuccess(catKey);
    dispatch(updateCategoryEmails({ categoryKey: catKey, emails }));
    recordCategoryPage(dispatch, catKey, response.data);
    setCachedCategoryEmails(mode, catKey, emails);

    // Fix #1769: Always mark loaded after a successful API call, regardless of what the
    // summary says. When the API returns 0 emails but the summary shows > 0, the summary
    // reconciliation below resolves the disagreement. Trusting the API result here stops
    // the infinite spinner that previously occurred when markCategoryLoadFailed left
    // isLoaded=false while the stale summary prevented the fast-path from firing.
    dispatch(markCategoryLoaded(catKey));
    if (emails.length > 0) {
      devLog('[Accordion] Loaded category:', categoryName, '(key:', catKey, ')', emails.length, 'emails');
    } else {
      devLog('[Accordion] Category returned 0 emails — reconciling with live summary:', categoryName, '(key:', catKey, ')');
      await reconcileEmptyCategoryWithSummary({
        catKey,
        staleSummaryItem: summaryItem,
        dispatch,
        buildSummaryParams,
        summaryReconcileAttemptedRef,
      });
    }
  } catch (error: unknown) {
    handleCategoryFetchError(args, catKey, error, sessionId);
  } finally {
    categoryBackoff.clearInFlight(catKey);
  }
}

/** Re-fetch the inbox summary in place. Returns false when it failed (the refresh then stops). */
async function refreshSummaryInPlace({
  mode,
  dispatch,
  buildSummaryParams,
  activeFilters,
  signal,
  isCurrent,
}: {
  mode: InboxMode;
  dispatch: AppDispatch;
  buildSummaryParams: () => URLSearchParams;
  activeFilters?: { minPriority?: number | null; maxPriority?: number | null };
  signal?: AbortSignal;
  isCurrent: IsCurrent;
}): Promise<boolean> {
  // Fix #1571 Bug 1: scope the cache write-back to the active filter hash.
  const hash = activeFilters ? filterHash(activeFilters) : undefined;
  try {
    const summaryParams = buildSummaryParams();
    dispatch(pruneStaleOptimisticRemovals());
    const summaryResponse = await axios.get(`${API_URL}/emails/inbox-summary?${summaryParams.toString()}`, { signal });
    const freshCategories = summaryResponse.data.categories;
    setCachedSummary(mode, freshCategories, hash);
    // The filter changed mid-refresh: fetchEmails is already loading the new filter's data.
    if (!isCurrent()) {
      return false;
    }
    dispatch(setCategorySummary(freshCategories));
    dispatch(setSummaryLoading(false));
    dispatch(setTotalCount(summaryResponse.data.total));
    return true;
  } catch (err) {
    console.warn('[refreshInPlace] Summary fetch failed:', err);
    return false;
  }
}

/** One batch request's outcome during a refresh: the row limit it asked for and the pages it got. */
interface RefreshBatchResult {
  limit: number;
  pages: CategoryBatchPage[];
}

/**
 * Refresh the rows of the categories the user can see. Open accordions are refetched through
 * /emails/inbox-batch (one request per INBOX_BATCH_MAX_CATEGORIES categories rather than one
 * per category); collapsed ones are only marked stale so they refetch when next opened.
 */
async function refreshVisibleCategories({
  mode,
  dispatch,
  filters,
  getState,
  signal,
}: {
  mode: InboxMode;
  dispatch: AppDispatch;
  filters?: InboxFilter;
  getState: () => RootState;
  signal?: AbortSignal;
}): Promise<void> {
  const state = getState();
  const plan = planCategoryRefresh({
    loadedKeys: state.inboxData.loadedCategoryNames,
    loadingKeys: state.inboxData.loadingCategoryNames,
    expandedKeys: state.category.expandedKeys,
  });
  if (plan.staleKeys.length > 0) {
    dispatch(markCategoriesStale(plan.staleKeys));
  }
  if (plan.refreshKeys.length === 0) {
    return;
  }

  const rowCounts = countRowsByCategory(state.inboxData.emails);
  const results = await Promise.all(
    chunkKeys(plan.refreshKeys, INBOX_BATCH_MAX_CATEGORIES).map(async (keys): Promise<RefreshBatchResult | null> => {
      const limit = refreshLimitFor(keys, rowCounts);
      try {
        return { limit, pages: await fetchCategoryBatch({ mode, filters, keys, limit, signal }) };
      } catch (err) {
        console.warn('[refreshInPlace] Batch category refresh failed:', err);
        return null;
      }
    })
  );
  applyRefreshedPages(mode, dispatch, getState, results);
}

/**
 * Write refreshed category pages to the store in one render. A category that grew past the
 * requested limit while the refresh was in flight (a "Show more" landed) is skipped: applying
 * the shorter page would drop rows the user just loaded. The next tick covers it.
 */
function applyRefreshedPages(
  mode: InboxMode,
  dispatch: AppDispatch,
  getState: () => RootState,
  results: Array<RefreshBatchResult | null>
): void {
  const latestRowCounts = countRowsByCategory(getState().inboxData.emails);
  const freshPages = results.flatMap(result =>
    result ? result.pages.filter(page => (latestRowCounts.get(page.key) ?? 0) <= result.limit) : []
  );
  devLog('[refreshInPlace] batching', freshPages.length, 'updateCategoryEmails dispatches');
  // Collapses N re-renders into 1: React 18 auto-batching only covers synchronous
  // dispatches, not ones issued after a resolved Promise.
  unstable_batchedUpdates(() => {
    freshPages.forEach(page => {
      const emails = page.emails ?? [];
      dispatch(updateCategoryEmails({ categoryKey: page.key, emails }));
      // Written without a filter hash so fetchCategoryEmailsImpl (which reads without one)
      // can serve it; category keys are already per-category.
      setCachedCategoryEmails(mode, page.key, emails);
      dispatch(setCategoryPagination({ categoryKey: page.key, ...toCategoryPage(page) }));
    });
  });
}

/** Extracted: refresh inbox in-place without clearing state. */
async function refreshInPlaceImpl({
  mode,
  dispatch,
  filters,
  buildSummaryParams,
  buildAutoRespondedParams,
  buildAutoRespondedSummary,
  getState,
  activeFilters,
  signal,
  isCurrent,
}: {
  mode: InboxMode;
  dispatch: AppDispatch;
  filters?: InboxFilter;
  buildSummaryParams: () => URLSearchParams;
  buildAutoRespondedParams: () => URLSearchParams;
  buildAutoRespondedSummary: (emails: Email[]) => Array<{ id: null; name: string; count: number }>;
  getState: () => RootState;
  /** Fix #1571 Bug 1: filters used to scope the cache write-back to the filter hash. */
  activeFilters?: { minPriority?: number | null; maxPriority?: number | null };
  signal?: AbortSignal;
  isCurrent: IsCurrent;
}) {
  if (MODES_WITH_OWN_LIST.has(mode)) {
    return;
  }
  if (mode === MODE_AUTORESPONDED) {
    try {
      await fetchAutoRespondedEmails(dispatch, buildAutoRespondedParams, buildAutoRespondedSummary, signal);
    } catch (err) {
      console.warn('[refreshInPlace] Autoresponded refresh failed:', err);
    }
    return;
  }

  const isSummaryFresh = await refreshSummaryInPlace({
    mode,
    dispatch,
    buildSummaryParams,
    activeFilters,
    signal,
    isCurrent,
  });
  if (!isSummaryFresh) {
    return;
  }
  await refreshVisibleCategories({ mode, dispatch, filters, getState, signal });
}

export function appendFilterParams(params: URLSearchParams, filters: InboxFilter | undefined): void {
  if (!filters) {
    return;
  }
  if (filters.categories?.length) {
    // Only send categoryIds= (UUID). Categories without a UUID are a server-side data bug.
    params.append(PARAM_CATEGORY_IDS, filters.categories.join(','));
  }
  if (filters.minPriority !== null && filters.minPriority !== undefined) {
    params.append('minPriority', filters.minPriority.toString());
  }
  if (filters.maxPriority !== null && filters.maxPriority !== undefined) {
    params.append('maxPriority', filters.maxPriority.toString());
  }
  if (filters.accountIds?.length) {
    params.append('accounts', filters.accountIds.join(','));
  }
}

export function buildSummaryParamsImpl(mode: InboxMode, filters?: InboxFilter): URLSearchParams {
  const params = new URLSearchParams();
  params.append('mode', mode);
  params.append('includeThreadIds', 'true');
  // Drop a guided (auto-applied) priority filter for non-Triage modes so Action/Follow-Up
  // list fetches show all their threads. Manual/absent filters are unchanged.
  appendFilterParams(params, resolveEffectiveFilters(mode, filters));
  return params;
}

/**
 * Build query params for a category email fetch.
 * Always uses `categoryIds=` (UUID). A missing UUID is a server-side data bug.
 */
export function buildCategoryParamsImpl(
  mode: InboxMode,
  filters: InboxFilter | undefined,
  categoryKey: string,
  page: CategoryPageRequest = FIRST_CATEGORY_PAGE
): URLSearchParams {
  const params = new URLSearchParams();
  params.append('mode', mode);
  params.append(PARAM_CATEGORY_IDS, categoryKey);
  params.append('limit', page.limit.toString());
  params.append('offset', page.offset.toString());
  // Guided priority filter is Triage-only; drop its bounds for other modes (keep account filter).
  const effectiveFilters = resolveEffectiveFilters(mode, filters);
  if (effectiveFilters) {
    if (effectiveFilters.accountIds?.length) {
      params.append('accounts', effectiveFilters.accountIds.join(','));
    }
    if (effectiveFilters.minPriority !== null && effectiveFilters.minPriority !== undefined) {
      params.append('minPriority', effectiveFilters.minPriority.toString());
    }
    if (effectiveFilters.maxPriority !== null && effectiveFilters.maxPriority !== undefined) {
      params.append('maxPriority', effectiveFilters.maxPriority.toString());
    }
  }
  return params;
}

/**
 * Build query params for the batch category preload (issue #145): the same shape
 * as a single-category fetch, but with several category keys joined into one
 * `categoryIds=` list so the server can return them all in one round-trip.
 */
export function buildBatchParamsImpl(
  mode: InboxMode,
  filters: InboxFilter | undefined,
  categoryKeys: string[],
  limit: number = CATEGORY_PAGE_SIZE
): URLSearchParams {
  const params = new URLSearchParams();
  params.append('mode', mode);
  params.append(PARAM_CATEGORY_IDS, categoryKeys.join(','));
  // Rows per category; the server clamps it to its own maximum.
  params.append('limit', limit.toString());
  const effectiveFilters = resolveEffectiveFilters(mode, filters);
  if (effectiveFilters) {
    if (effectiveFilters.accountIds?.length) {
      params.append('accounts', effectiveFilters.accountIds.join(','));
    }
    if (effectiveFilters.minPriority !== null && effectiveFilters.minPriority !== undefined) {
      params.append('minPriority', effectiveFilters.minPriority.toString());
    }
    if (effectiveFilters.maxPriority !== null && effectiveFilters.maxPriority !== undefined) {
      params.append('maxPriority', effectiveFilters.maxPriority.toString());
    }
  }
  return params;
}

function buildAutoRespondedParamsImpl(filters?: InboxFilter): URLSearchParams {
  const params = new URLSearchParams();
  params.append('offset', '0');
  params.append('limit', INBOX_FETCH_LIMIT.toString());
  // Auto-responded is not Triage, so a guided priority filter is dropped here too.
  appendFilterParams(params, resolveEffectiveFilters(MODE_AUTORESPONDED, filters));
  return params;
}

function buildAutoRespondedSummaryImpl(emails: Email[]): Array<{ id: null; name: string; count: number }> {
  const categoryCounts = new Map<string, number>();
  emails.forEach(email => {
    const name = email.category || CATEGORY_OTHER;
    categoryCounts.set(name, (categoryCounts.get(name) || 0) + 1);
  });
  return Array.from(categoryCounts.entries()).map(([name, count]) => ({ id: null, name, count }));
}

/** Populate Redux from cached summary and kick off a silent background refresh. */
function serveSummaryFromCacheAndRefresh({
  cachedSummary,
  mode,
  dispatch,
  buildSummaryParams,
  hash,
  isCurrent,
}: {
  cachedSummary: CategorySummaryItem[];
  mode: InboxMode;
  dispatch: AppDispatch;
  buildSummaryParams: () => URLSearchParams;
  /** Fix #1571 Bug 1: filter hash to scope the write-back to the same key. */
  hash?: string;
  isCurrent: IsCurrent;
}): void {
  dispatch(setFetchError(null));
  dispatch(clearCategoryState());
  dispatch(setSummaryLoading(true));
  dispatch(setEmails([]));
  dispatch(setCurrentOffset(0));
  dispatch(setHasMore(false));
  dispatch(setTotalCount(cachedSummary.reduce((sum, cat) => sum + cat.count, 0)));
  dispatch(setCategorySummary(cachedSummary));
  dispatch(setSummaryLoading(false));
  dispatch(setLoading(false));
  dispatch(setDecrypting(false));
  dispatch(setLastFetchedAt(Date.now()));
  fetchInboxSummary(dispatch, buildSummaryParams, undefined, isCurrent)
    .then(freshSummary => {
      if (freshSummary) {
        setCachedSummary(mode, freshSummary, hash);
      }
    })
    .catch(err => console.warn('[fetchEmails] Background refresh failed:', err));
}

/**
 * Reset inbox state before a full (non-cache) fetch.
 *
 * Note: this only sets `decrypting`, NOT `loading`. `loading` drives the full-page
 * InboxLoadingState takeover, which is only appropriate for the initial mount (its Redux
 * initial value is true). Setting it here too made every filter change / tier switch blank
 * the whole inbox and look like a full page refresh. `decrypting` shows an inline loading
 * state within the email list while the sidebar and filters stay mounted.
 */
function dispatchFetchStart(dispatch: AppDispatch) {
  dispatch(setDecrypting(true));
  dispatch(setFetchError(null));
  dispatch(clearCategoryState());
  dispatch(setSummaryLoading(true));
  dispatch(setEmails([]));
  dispatch(setCurrentOffset(0));
  dispatch(setHasMore(false));
  dispatch(setTotalCount(0));
}

async function fetchEmailsImpl({
  mode,
  dispatch,
  filters,
  buildSummaryParams,
  buildAutoRespondedParams,
  buildAutoRespondedSummary,
  activeFilters,
  signal,
  isCurrent,
}: {
  mode: InboxMode;
  dispatch: AppDispatch;
  filters?: InboxFilter;
  buildSummaryParams: () => URLSearchParams;
  buildAutoRespondedParams: () => URLSearchParams;
  buildAutoRespondedSummary: (emails: Email[]) => Array<{ id: null; name: string; count: number }>;
  /** Fix #1571 Bug 1: filters used to compute the cache key hash. */
  activeFilters?: { minPriority?: number | null; maxPriority?: number | null };
  signal?: AbortSignal;
  /** False once a newer fetchEmails started; that fetch then owns the loading and error state. */
  isCurrent: IsCurrent;
}) {
  // Stale-while-revalidate: if we have cached summary data AND it is within the
  // TTL window, serve it immediately (no spinner) then refresh in the background.
  // Fix #1114: enforce INBOX_CACHE_TTL_MS so stale UUIDs do not persist past 60 s
  // and trigger the backend silent-skip bug.
  // Fix #1571 Bug 1: scope cache key to the active filter hash so stale-while-revalidate
  // never serves data from a different filter configuration.
  const hash = activeFilters ? filterHash(activeFilters) : undefined;
  const cachedSummary = mode !== MODE_AUTORESPONDED ? getCachedSummary(mode, INBOX_CACHE_TTL_MS, hash) : null;
  const hasCachedData = cachedSummary !== null && cachedSummary.length > 0;

  if (hasCachedData) {
    serveSummaryFromCacheAndRefresh({ cachedSummary, mode, dispatch, buildSummaryParams, hash, isCurrent });
    return;
  }

  // No cache — full fetch with loading indicator
  dispatchFetchStart(dispatch);
  try {
    if (mode === MODE_AUTORESPONDED) {
      await fetchAutoRespondedEmails(dispatch, buildAutoRespondedParams, buildAutoRespondedSummary, signal);
    } else if (MODES_WITH_OWN_LIST.has(mode)) {
      // Scheduled and sent emails are loaded by their own panels, not the inbox email slice.
      // Nothing to fetch here; clear loading state so the panel renders immediately.
      dispatch(setDecrypting(false));
      dispatch(setLoading(false));
      dispatch(setLoadingModeSwitch(false));
      return;
    } else {
      const freshSummary = await fetchInboxSummary(dispatch, buildSummaryParams, signal, isCurrent);
      if (freshSummary) {
        setCachedSummary(mode, freshSummary, hash);
      }
    }
    if (!isCurrent()) {
      return;
    }
    dispatch(setDecrypting(false));
    dispatch(setFetchError(null));
    dispatch(setLastFetchedAt(Date.now()));
  } catch (error: unknown) {
    if (!isCurrent()) {
      return;
    }
    dispatch(setDecrypting(false));
    dispatch(setSummaryLoading(false));
    handleFetchError(dispatch, error);
  } finally {
    // A newer fetch is still loading: leave its spinner and mode-switch state alone.
    if (isCurrent()) {
      dispatchFetchSettled(dispatch);
    }
  }
}

/** Clear the loading flags once the current fetch has finished, whether it succeeded or not. */
function dispatchFetchSettled(dispatch: AppDispatch) {
  dispatch(setLoading(false));
  dispatch(setRefreshing(false));
  dispatch(setLoadingModeSwitch(false));
}

/** Turns a failed inbox fetch into the fetchError the Inbox page renders (exported for tests). */
export function handleFetchError(dispatch: AppDispatch, error: unknown) {
  // No mailbox connected: the inbox shows the "connect your email" screen
  // instead of a list that can never load (#442).
  if (isNoMailboxError(error)) {
    dispatch(setFetchError(ERROR_CODE_GMAIL_REQUIRED));
    return;
  }
  if (axios.isAxiosError(error)) {
    if (error.code === ERROR_CODE_ERR_NETWORK || error.message?.includes(ERROR_NETWORK)) {
      dispatch(setFetchError('Unable to connect to the server. Please check if the server is running.'));
    } else if (error.response?.status === HTTP_UNAUTHORIZED) {
      const msg = (error.response?.data as { message?: string } | undefined)?.message ?? '';
      dispatch(
        setFetchError(
          msg.includes(ERROR_GMAIL_REQUIRED) || msg.includes(ERROR_GMAIL)
            ? 'GMAIL_REQUIRED'
            : 'Please log in again to view emails.'
        )
      );
    } else {
      dispatch(setFetchError(getAxiosErrorMessage(error, 'Failed to load emails. Please try again.')));
    }
  } else if (error instanceof Error && error.message.includes(ERROR_NETWORK)) {
    dispatch(setFetchError('Unable to connect to the server. Please check if the server is running.'));
  } else {
    dispatch(setFetchError('Failed to load emails. Please try again.'));
  }
}
