/**
 * useInboxFilters
 *
 * Migrated /emails/connected-accounts fetch to useConnectedAccountsQuery
 * (TanStack Query). The local fetchConnectedAccounts + loadingAccounts state
 * have been replaced by the shared query cache (staleTime: 5 min).
 *
 * Part of: plan #1225 / PR #1236 — Wave 1 (static endpoints)
 */
import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { useConnectedAccountsQuery } from 'queries/useConnectedAccountsQuery';
import { InboxMode } from 'types/email';

import { API_URL } from 'config/api';
import { BREAKPOINT_TABLET } from 'constants/numbers';
import { PRIORITY_BUCKET_DEFS, PRIORITY_BUCKET_RANGES } from 'constants/priorityBuckets';
import { MODE_SCHEDULED, MODE_SENT, MODE_TRIAGE } from 'constants/strings';
import { CATEGORY_KEY_UNCATEGORIZED } from 'store/slices/inboxDataSlice';

/**
 * How the current priority filter came to be set, which decides the tabs it applies to.
 * Action and Follow Up show all their threads unless the user narrowed them there:
 *  - `guided`: auto-applied by the guided-triage flow (auto-advance, gate floor,
 *    peek/unlock). Triage only.
 *  - `manual` (MANUAL_TRIAGE): picked by hand on Triage. Triage only. The stored value
 *    stays `manual` so filters saved before this split keep loading, now Triage-scoped:
 *    a Triage filter used to leak into Action and hide its threads.
 *  - `manual_every_tab`: picked by hand on Action or Follow Up. Applies to every tab.
 * A `null`/absent source means no priority filter is active (or a legacy stored filter
 * that predates source tracking, treated as `manual`, see sanitizeStoredFilters).
 */
export const PRIORITY_FILTER_SOURCE = {
  GUIDED: 'guided',
  MANUAL_TRIAGE: 'manual',
  MANUAL_EVERY_TAB: 'manual_every_tab',
} as const;

export type PriorityFilterSource = (typeof PRIORITY_FILTER_SOURCE)[keyof typeof PRIORITY_FILTER_SOURCE];

const PRIORITY_FILTER_SOURCES: ReadonlySet<string> = new Set(Object.values(PRIORITY_FILTER_SOURCE));

export interface InboxFilter {
  accountIds: string[];
  categories: string[];
  minPriority: number | null;
  maxPriority: number | null;
  /** Provenance of the priority filter, see PRIORITY_FILTER_SOURCE. Absent = legacy, Triage only. */
  priorityFilterSource?: PriorityFilterSource | null;
}

/** The source for a priority filter the user picks by hand while on `mode`. */
export function manualPriorityFilterSourceFor(mode: InboxMode): PriorityFilterSource {
  return mode === MODE_TRIAGE ? PRIORITY_FILTER_SOURCE.MANUAL_TRIAGE : PRIORITY_FILTER_SOURCE.MANUAL_EVERY_TAB;
}

/**
 * Outside Triage only a filter picked by hand on Action / Follow Up narrows the list;
 * guided and Triage-picked filters have their min/max bounds dropped there.
 */
export function isPriorityFilterSuppressed(
  mode: InboxMode,
  filters?: Pick<InboxFilter, 'priorityFilterSource'> | null
): boolean {
  return !!filters && mode !== MODE_TRIAGE && filters.priorityFilterSource !== PRIORITY_FILTER_SOURCE.MANUAL_EVERY_TAB;
}

/**
 * Returns the filters that should actually drive the email-list fetch for `mode`:
 * identical to the input, except a Triage-scoped priority filter has its bounds dropped
 * for non-Triage modes (see isPriorityFilterSuppressed).
 */
export function resolveEffectiveFilters(mode: InboxMode, filters?: InboxFilter): InboxFilter | undefined {
  if (filters && isPriorityFilterSuppressed(mode, filters)) {
    return { ...filters, minPriority: null, maxPriority: null };
  }
  return filters;
}

/**
 * Whether a priority filter is actually applied for `mode` — i.e. a bound is set AND it is not
 * a Triage-scoped filter being suppressed outside Triage. Keeps the active-filter indicator honest.
 */
export function isPriorityFilterActiveForMode(mode: InboxMode, filters: InboxFilter): boolean {
  const hasBound = filters.minPriority !== null || filters.maxPriority !== null;
  return hasBound && !isPriorityFilterSuppressed(mode, filters);
}

/** Scheduled and sent emails are not inbox threads, so category and priority filters do not apply. */
const UNFILTERABLE_MODES: ReadonlySet<InboxMode> = new Set<InboxMode>([MODE_SCHEDULED, MODE_SENT]);

/** Whether the inbox filter toggle and filter bar apply to `mode`. */
export function isFilterableMode(mode: InboxMode): boolean {
  return !UNFILTERABLE_MODES.has(mode);
}

export interface ConnectedAccount {
  id: string;
  email: string;
  provider: 'gmail' | 'office365' | 'zoho' | 'apple-mail' | 'imap';
  isPrimary: boolean;
  isActive: boolean;
}

const STORAGE_KEY = 'inbox_filters';
const FIRST_LOAD_KEY = 'inbox_first_load_seen';
/** Remembers whether the user collapsed (or re-opened) the filter panel. Absent = first visit. */
export const FILTER_BAR_VISIBLE_KEY = 'inbox_filter_bar_visible';
const STORED_TRUE = 'true';
const STORED_FALSE = 'false';
const PRIORITY_DEFAULT_FIX_KEY = 'inbox_priority_migration_v2_done';
/**
 * v3 migration key: resets users who stored old visual bucket values (80/null for VH, etc.)
 * from PR #1417 back to the correct score-based VH threshold (50/null).
 * Fix #1452: PR #1417 introduced visual 0-100 buckets that didn't match server score ranges.
 * Those bucket values (80/null, 60/80, etc.) are now invalid after this fix.
 * sanitizeStoredFilters resets them to null/null; this migration then re-applies VH.
 */
const PRIORITY_SCORE_RANGE_FIX_KEY = 'inbox_priority_migration_v3_score_ranges_done';

/** Threshold for the very high-priority tier. Shared with EmailListStates. */
export const VERY_HIGH_PRIORITY_THRESHOLD = 50;
/** Threshold for the high-priority tier. Shared with EmailListStates. */
export const HIGH_PRIORITY_THRESHOLD = 30;
/** Threshold for the medium-priority tier. Shared with EmailListStates. */
export const MEDIUM_PRIORITY_THRESHOLD = 15;
/** Threshold for the low-priority tier. Shared with EmailListStates. */
export const LOW_PRIORITY_THRESHOLD = 1;

/**
 * The single-bucket priority ranges (plus "All"); null means no bound.
 *
 * Single source of truth: derived from PRIORITY_BUCKET_DEFS in constants/priorityBuckets.ts.
 * Do not hardcode bucket boundaries here — update priorityBuckets.ts instead.
 */
export const PRIORITY_RANGES = PRIORITY_BUCKET_DEFS;

/**
 * Sanitize filters loaded from localStorage.
 *
 * Validates the stored `(minPriority, maxPriority)` pair is a span of adjacent priority buckets.
 * This handles users who stored filters before `maxPriority` was introduced (PR #1103):
 * their localStorage has `{ minPriority: 50 }` with no `maxPriority` key, which results
 * in `maxPriority: undefined` after JSON.parse. `undefined !== null` causes:
 *   - The dropdown to show "All" (no PRIORITY_RANGES entry matches min=50, max=undefined)
 *   - The badge to show "1 active filter" (minPriority !== null → counts as active)
 *
 * Fix: any unrecognised (minPriority, maxPriority) pair is reset to null/null.
 * Also normalises `undefined` → `null` for both fields.
 *
 * Fixes: #1164 (ghost active-filter badge count)
 */
const BUCKET_LOWER_BOUNDS = new Set(PRIORITY_BUCKET_RANGES.map(bucket => bucket.min));
const BUCKET_UPPER_BOUNDS = new Set(PRIORITY_BUCKET_RANGES.map(bucket => bucket.max));

/**
 * Whether (min, max) spans one or more ADJACENT priority buckets — every filter the priority
 * checkboxes can produce (e.g. Medium → Very High = 15/null, the guided High-and-above = 30/null).
 * Anything else (old visual-slider values, garbage) is not a filter the UI can show.
 */
export function isContiguousBucketSpan(minPriority: number | null, maxPriority: number | null): boolean {
  if (!BUCKET_LOWER_BOUNDS.has(minPriority) || !BUCKET_UPPER_BOUNDS.has(maxPriority)) {
    return false;
  }
  return minPriority === null || maxPriority === null || minPriority < maxPriority;
}

function sanitizeStoredFilters(filters: InboxFilter): InboxFilter {
  const minPriority = filters.minPriority ?? null;
  const maxPriority = filters.maxPriority ?? null;

  if (minPriority === null && maxPriority === null) {
    return { ...filters, minPriority: null, maxPriority: null, priorityFilterSource: null };
  }

  if (!isContiguousBucketSpan(minPriority, maxPriority)) {
    return { ...filters, minPriority: null, maxPriority: null, priorityFilterSource: null };
  }

  // Preserve a known stored source; a stored priority filter without one predates source
  // tracking and is treated as picked on Triage (Triage only). The guided-triage flow
  // re-tags it to `guided` on the next Triage entry if it is really the guided default.
  const priorityFilterSource =
    filters.priorityFilterSource && PRIORITY_FILTER_SOURCES.has(filters.priorityFilterSource)
      ? filters.priorityFilterSource
      : PRIORITY_FILTER_SOURCE.MANUAL_TRIAGE;

  return { ...filters, minPriority, maxPriority, priorityFilterSource };
}

function loadInitialFilters(): InboxFilter {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      // User has previously stored preferences — sanitize then return
      if (!localStorage.getItem(FIRST_LOAD_KEY)) {
        localStorage.setItem(FIRST_LOAD_KEY, '1');
      }
      const parsed = sanitizeStoredFilters(JSON.parse(stored));

      // One-time migration: users who got the broken null/null default from PR #1121
      // (fix #1119) should be reset to the guided High-and-above default. The #1119
      // workaround is no longer needed because PR #1159 (fix #1155) properly fixed
      // priorityModeActive. Only resets users whose filters are still all-default
      // (never manually changed).
      //
      // Trade-off: this condition cannot distinguish between:
      //   a) a user who got the broken null/null default and never touched their filters
      //      (the intended migration target), and
      //   b) a user who *deliberately* cleared all filters to see their full inbox.
      // Both groups are treated identically — their filters are reset to the guided
      // High-and-above default on next visit. This is an intentional one-time
      // disruption: group (b) will see fewer emails until they manually clear the
      // filter again. The PRIORITY_DEFAULT_FIX_KEY flag prevents this from ever
      // recurring. Future devs: do not change this condition without considering
      // group (b) — a more granular migration would require per-user server-side
      // state that we don't have.
      if (!localStorage.getItem(PRIORITY_DEFAULT_FIX_KEY)) {
        localStorage.setItem(PRIORITY_DEFAULT_FIX_KEY, '1');
        if (
          parsed.minPriority === null &&
          parsed.maxPriority === null &&
          parsed.accountIds.length === 0 &&
          parsed.categories.length === 0
        ) {
          return {
            ...parsed,
            minPriority: HIGH_PRIORITY_THRESHOLD,
            maxPriority: null,
            priorityFilterSource: PRIORITY_FILTER_SOURCE.GUIDED,
          };
        }
      }

      // v3 migration: PR #1417 stored visual bucket values (e.g. minPriority: 80 for "Very High")
      // which don't match actual server score ranges. sanitizeStoredFilters above already reset
      // these invalid pairs to null/null; this migration converts null/null back to the guided
      // High-and-above default. The migration key ensures this only fires once per user.
      if (!localStorage.getItem(PRIORITY_SCORE_RANGE_FIX_KEY)) {
        localStorage.setItem(PRIORITY_SCORE_RANGE_FIX_KEY, '1');
        if (
          parsed.minPriority === null &&
          parsed.maxPriority === null &&
          parsed.accountIds.length === 0 &&
          parsed.categories.length === 0
        ) {
          return {
            ...parsed,
            minPriority: HIGH_PRIORITY_THRESHOLD,
            maxPriority: null,
            priorityFilterSource: PRIORITY_FILTER_SOURCE.GUIDED,
          };
        }
      }

      return parsed;
    }
  } catch (error) {
    console.error('Failed to load filters from localStorage:', error);
  }
  // First visit (no stored filters) — default to the guided High-and-above view.
  // Fix #1452 (bug 2): revert the PR #1435 change that defaulted new users to null/null ("All").
  // The inbox prioritisation gate (usePrioritisationGate) handles the initial analysis phase
  // separately — while analysis is running and fewer than 20 emails are prioritised, the gate
  // interstitial is shown regardless of the filter value. Once the gate lifts, the guided flow
  // shows High + Very High together. Starting on null/null ("All") would swamp the user.
  localStorage.setItem(FIRST_LOAD_KEY, '1');
  return {
    accountIds: [],
    categories: [],
    minPriority: HIGH_PRIORITY_THRESHOLD,
    maxPriority: null,
    priorityFilterSource: PRIORITY_FILTER_SOURCE.GUIDED,
  };
}

/**
 * On a phone the open panel fills about half the first screen and pushes the
 * emails below the fold, so it only starts open on wider screens.
 */
function isPhoneWidth(): boolean {
  return typeof window !== 'undefined' && window.innerWidth < BREAKPOINT_TABLET;
}

/**
 * The filter panel starts open on a first visit (closed on a phone); afterwards
 * it remembers the user's choice.
 */
function loadInitialFilterBarVisible(): boolean {
  try {
    const stored = localStorage.getItem(FILTER_BAR_VISIBLE_KEY);
    if (stored === null) {
      return !isPhoneWidth();
    }
    return stored !== STORED_FALSE;
  } catch {
    return !isPhoneWidth();
  }
}

function persistFilterBarVisible(isVisible: boolean): void {
  try {
    localStorage.setItem(FILTER_BAR_VISIBLE_KEY, isVisible ? STORED_TRUE : STORED_FALSE);
  } catch {
    // Storage unavailable — the choice still holds for this session
  }
}

export function useInboxFilters() {
  const [isFilterBarVisible, setIsFilterBarVisible] = useState(loadInitialFilterBarVisible);
  const [filters, setFilters] = useState<InboxFilter>(loadInitialFilters);

  const [availableCategories, setAvailableCategories] = useState<Array<{ id: string; label: string }>>([]);
  const [loadingCategories, setLoadingCategories] = useState(false);

  // Connected accounts served from the shared TanStack Query cache (staleTime: 5 min)
  const { data: connectedAccounts = [], isFetching: loadingAccounts } = useConnectedAccountsQuery();

  // Persist filters to localStorage whenever they change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(filters));
    } catch (error) {
      console.error('Failed to save filters to localStorage:', error);
    }
  }, [filters]);

  // Fetch available categories from inbox-summary (contains id+name with stable UUIDs).
  const fetchCategories = useCallback(async () => {
    setLoadingCategories(true);
    try {
      const summaryResp = await axios.get(`${API_URL}/emails/inbox-summary?mode=triage&includeThreadIds=false`);
      const cats = summaryResp.data?.categories ?? [];
      // Each category must have a UUID id — if id is missing, that's a server-side data bug.
      // UUID-only: use category id as the filter key; "uncategorized" for items with no UUID.
      // Never use name as a key — name strings are for display only.
      setAvailableCategories(
        cats.map((cat: { id?: string; name?: string }) => ({
          id: cat.id ?? CATEGORY_KEY_UNCATEGORIZED,
          label: cat.name ?? cat.id ?? 'Uncategorized',
        }))
      );
    } catch (error) {
      console.error('Failed to fetch categories from inbox-summary:', error);
      // Do not fall back to the deprecated /emails/categories endpoint.
    } finally {
      setLoadingCategories(false);
    }
  }, []);

  // Load categories when filter bar becomes visible (accounts load automatically via query)
  useEffect(() => {
    if (isFilterBarVisible) {
      fetchCategories();
    }
  }, [isFilterBarVisible, fetchCategories]);

  useEffect(() => {
    persistFilterBarVisible(isFilterBarVisible);
  }, [isFilterBarVisible]);

  const toggleFilterBar = useCallback(() => {
    setIsFilterBarVisible(prev => !prev);
  }, []);

  const collapseFilterBar = useCallback(() => {
    setIsFilterBarVisible(false);
  }, []);

  const setAccountFilter = useCallback((accountIds: string[]) => {
    setFilters(prev => ({ ...prev, accountIds }));
  }, []);

  const setCategoryFilter = useCallback((categories: string[]) => {
    setFilters(prev => ({ ...prev, categories }));
  }, []);

  const setPriorityFilter = useCallback(
    (
      minPriority: number | null,
      maxPriority: number | null = null,
      source: PriorityFilterSource = PRIORITY_FILTER_SOURCE.MANUAL_TRIAGE
    ) => {
      // Clearing the priority filter clears its provenance too.
      const priorityFilterSource = minPriority === null && maxPriority === null ? null : source;
      setFilters(prev => ({ ...prev, minPriority, maxPriority, priorityFilterSource }));
    },
    []
  );

  const clearFilters = useCallback(() => {
    setFilters({ accountIds: [], categories: [], minPriority: null, maxPriority: null, priorityFilterSource: null });
  }, []);

  const resetToHighPriority = useCallback(() => {
    setFilters(prev => ({
      ...prev,
      minPriority: HIGH_PRIORITY_THRESHOLD,
      maxPriority: null,
      priorityFilterSource: PRIORITY_FILTER_SOURCE.GUIDED,
    }));
  }, []);

  const hasActiveFilters =
    filters.accountIds.length > 0 ||
    filters.categories.length > 0 ||
    filters.minPriority !== null ||
    filters.maxPriority !== null;

  return {
    isFilterBarVisible,
    filters,
    connectedAccounts,
    availableCategories,
    loadingAccounts,
    loadingCategories,
    hasActiveFilters,
    toggleFilterBar,
    collapseFilterBar,
    setAccountFilter,
    setCategoryFilter,
    setPriorityFilter,
    clearFilters,
    resetToHighPriority,
  };
}
