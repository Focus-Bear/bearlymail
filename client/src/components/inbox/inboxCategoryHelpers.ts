/**
 * Pure computation helpers for inbox category data.
 * These are extracted from useInboxContentState to keep the hook within the
 * max-lines-per-function limit. All functions are pure (no hooks or side effects).
 */
import { Email, InboxMode } from 'types/email';

import { CategoryGroup, getEmailGroupKey, groupEmailsByCategory } from 'components/inbox/CategoryAccordion';
import { CATEGORY_DANGEROUS_PHISHING, CATEGORY_KEY_PENDING, CATEGORY_OTHER } from 'constants/strings';
import { getCategoryKey } from 'hooks/useEmailFetching';
import { CategorySummaryItem } from 'store/slices/emailSlice';
import { CATEGORY_KEY_UNCATEGORIZED } from 'store/slices/inboxDataSlice';

/**
 * Returns emails in the same display order as the UI renders them:
 * groups are sorted by max priority descending, and emails within each group
 * are sorted by priority descending (matching `groupEmailsByCategory`).
 *
 * Use this instead of the flat server list whenever you need to know which
 * email appears "below" another in the visible inbox.
 */
export function getDisplayOrderedEmails(emails: Email[], mode: InboxMode): Email[] {
  return groupEmailsByCategory(emails, mode).flatMap(group => group.emails);
}

type SplitViewHandle = { openEmail: (id: string) => void; closeEmail: () => void };

/**
 * After an email is removed from the split-view panel (archive, snooze, priority change),
 * navigate to the email that visually replaces it and update the left-panel highlight.
 *
 * Navigation priority:
 * 1. Stay within the same drawer — pick the next email at the same position within
 *    the removed email's category. This avoids jumping to a different drawer when
 *    the user is working through a category one email at a time.
 * 2. If the drawer is now empty, fall back to the next email in the flat display
 *    order across all visible categories.
 *
 * Only considers emails in expanded (visible) categories — collapsed drawers are
 * invisible and should never receive auto-navigation focus.
 */
export function navigateAfterSplitViewAction(
  removedEmailId: string,
  emails: Email[],
  mode: InboxMode,
  splitView: SplitViewHandle,
  setSelectedEmailIndex: (index: number) => void,
  expandedCategories?: Set<string>
): void {
  const picked = pickNextEmailAfterRemoval(removedEmailId, emails, mode, expandedCategories);
  if (!picked) {
    splitView.closeEmail();
    return;
  }
  splitView.openEmail(picked.nextEmailId);
  setSelectedEmailIndex(picked.nextIndexInRemaining);
}

/**
 * Which email visually replaces the removed one, in display order (same
 * drawer-first rules as {@link navigateAfterSplitViewAction}). Returns null
 * when no email remains in any expanded category.
 */
export function pickNextEmailAfterRemoval(
  removedEmailId: string,
  emails: Email[],
  mode: InboxMode,
  expandedCategories?: Set<string>
): { nextEmailId: string; nextIndexInRemaining: number } | null {
  // Include the removed email so we can determine its position before it disappears.
  const activeWithRemoved = emails.filter(email => !email.isArchived || email.id === removedEmailId);

  const groupedEmails = groupEmailsByCategory(activeWithRemoved, mode);
  const visibleGroups = expandedCategories
    ? groupedEmails.filter(group => expandedCategories.has(group.category))
    : groupedEmails;

  const displayOrdered = visibleGroups.flatMap(group => group.emails);
  const remaining = displayOrdered.filter(email => email.id !== removedEmailId);

  if (remaining.length === 0) {
    return null;
  }

  // Find the drawer (category group) that owns the removed email.
  const removedGroup = visibleGroups.find(group =>
    group.emails.some(email => email.id === removedEmailId)
  );
  const siblingsInSameDrawer = removedGroup
    ? removedGroup.emails.filter(email => email.id !== removedEmailId)
    : [];

  let nextEmailId: string;

  if (siblingsInSameDrawer.length > 0) {
    // Stay in the same drawer: use the same position, clamped to the new last index.
    const positionInDrawer = removedGroup!.emails.findIndex(email => email.id === removedEmailId);
    nextEmailId = siblingsInSameDrawer[Math.min(positionInDrawer, siblingsInSameDrawer.length - 1)].id;
  } else {
    // Drawer is now empty — fall back to the next email in the overall display order.
    const removedDisplayIndex = displayOrdered.findIndex(email => email.id === removedEmailId);
    const fallbackIndex = Math.min(
      removedDisplayIndex >= 0 ? removedDisplayIndex : 0,
      remaining.length - 1
    );
    nextEmailId = remaining[fallbackIndex].id;
  }

  const nextIndexInRemaining = remaining.findIndex(email => email.id === nextEmailId);
  return { nextEmailId, nextIndexInRemaining };
}

/**
 * Groups filtered emails by category and returns them as a keyed map.
 * Emails are stamped with `category_id` by the reducer before reaching here,
 * so no name→UUID rekeying is needed — the category field is already a UUID.
 */
export function buildEmailCategoryMap(
  filteredEmails: Email[],
  mode: InboxMode,
  _categorySummary: CategorySummaryItem[] | null | undefined
): Map<string, CategoryGroup> {
  const emailCategoryMap = new Map<string, CategoryGroup>();
  groupEmailsByCategory(filteredEmails, mode).forEach(group => {
    emailCategoryMap.set(group.category, group);
  });
  return emailCategoryMap;
}

/**
 * A "Other"-bucket proto-category group: the emails plus the proto's display
 * name and its ID. Carrying `id` lets the inbox promote / delete the proto by
 * ID directly, instead of re-deriving it from the (drift-prone) display name.
 */
export interface OtherProtoGroup {
  /** Proto-category ID, taken from the grouped emails. Null if none carry one. */
  id: string | null;
  name: string;
  emails: Email[];
}

export function buildOtherProtoGroups(emailCategoryMap: Map<string, CategoryGroup>): OtherProtoGroup[] {
  // After fix #1294: groupEmailsByCategory() now uses getCategoryKey(), so
  // emails with no category_id are keyed as CATEGORY_KEY_UNCATEGORIZED ("uncategorized")
  // instead of CATEGORY_OTHER ("Other"). Use the constant to keep keys in sync.
  const otherEmails = emailCategoryMap.get(CATEGORY_KEY_UNCATEGORIZED)?.emails ?? [];
  const groups = new Map<string, Email[]>();
  otherEmails.forEach(email => {
    const protoName = email.protoCategoryName;
    if (protoName) {
      if (!groups.has(protoName)) {
        groups.set(protoName, []);
      }
      groups.get(protoName)!.push(email);
    }
  });
  return Array.from(groups.entries()).map(([name, groupEmails]) => ({
    // Every email in the group shares the same proto; take the first non-empty ID.
    id: groupEmails.find(email => email.protoCategoryId)?.protoCategoryId ?? null,
    name,
    emails: groupEmails,
  }));
}

/**
 * Whether the "Other" accordion is currently expanded, in which case the inbox
 * should fetch the user's proto categories (needed to wire the per-group
 * "Convert to category" / delete actions to a real proto-category id).
 *
 * The "Other" category is keyed by `getCategoryKey`, which collapses the
 * name-"Other" sentinel to `CATEGORY_KEY_UNCATEGORIZED` ("uncategorized"), NOT
 * the literal "Other" string. `expandedCategories` holds those keys, so we must
 * look it up by the resolved key — checking for the raw "Other" name never
 * matches, which previously left proto categories unfetched and made the
 * "Convert to category" button a silent no-op (id resolved to '').
 */
export function shouldFetchProtoCategories(
  displayCategories: Array<{ id: string | null; name: string }>,
  expandedCategories: Set<string>
): boolean {
  const otherCategory = displayCategories.find(category => category.name === CATEGORY_OTHER);
  if (!otherCategory) {
    return false;
  }
  return expandedCategories.has(getCategoryKey(otherCategory.id, otherCategory.name));
}

type DisplayCategory = { id: string | null; name: string; count: number };

/**
 * Sections the client builds from rows it already holds, with no server summary entry
 * behind them: never fetched, never configured, and always loaded.
 */
export function isClientDerivedCategory(category: { id?: string | null }): boolean {
  return category.id === CATEGORY_DANGEROUS_PHISHING;
}

/** The summary bucket that counted this row: its pending bucket, else its category. */
function summaryBucketKeyOf(email: Email): string {
  if (email.isCategoryPending) {
    return CATEGORY_KEY_PENDING;
  }
  return getCategoryKey(email.category_id, email.category ?? CATEGORY_OTHER);
}

/**
 * Loaded rows that render in the Dangerous / Phishing section, counted by the summary
 * bucket that still counts them. The server summary has no phishing bucket, so without
 * this the source category kept the thread in its count while its section had no row
 * for it — a header with a count and nothing under it (report 2026-12-01).
 */
export function countPhishingRowsBySummaryBucket(filteredEmails: Email[]): Map<string, number> {
  const counts = new Map<string, number>();
  filteredEmails.forEach(email => {
    if (getEmailGroupKey(email) !== CATEGORY_DANGEROUS_PHISHING) {
      return;
    }
    const bucketKey = summaryBucketKeyOf(email);
    counts.set(bucketKey, (counts.get(bucketKey) ?? 0) + 1);
  });
  return counts;
}

/** Where the store's rows for one summary bucket went, for the admin empty-category panel. */
export interface CategoryRowPlacement {
  /** Rows the summary bucket counts (by category_id / pending flag). */
  stored: number;
  /** Of those, rows hidden because the local copy says archived. */
  archivedLocally: number;
  /** Of those, rows rendered under a different section (e.g. Dangerous / Phishing). */
  renderedElsewhere: number;
}

export function describeCategoryRowPlacement(emails: Email[], categoryKey: string): CategoryRowPlacement {
  const stored = emails.filter(email => summaryBucketKeyOf(email) === categoryKey);
  const visible = stored.filter(email => !email.isArchived);
  return {
    stored: stored.length,
    archivedLocally: stored.length - visible.length,
    renderedElsewhere: visible.filter(email => getEmailGroupKey(email) !== categoryKey).length,
  };
}

/**
 * Moves the phishing rows' counts out of the summary buckets that hold them into a
 * client-derived Dangerous / Phishing section, so every header count matches the rows
 * rendered under it. A category left with no rows only because of that move is dropped
 * even for the admin debug view: its emptiness is explained, not a bug to inspect.
 */
function moveRowsToPhishingSection(
  categories: DisplayCategory[],
  filteredEmails: Email[],
  includeEmpty: boolean
): DisplayCategory[] {
  const movedByKey = countPhishingRowsBySummaryBucket(filteredEmails);
  if (movedByKey.size === 0) {
    return includeEmpty ? categories : categories.filter(cat => cat.count > 0);
  }
  const adjusted: DisplayCategory[] = [];
  categories.forEach(cat => {
    const moved = movedByKey.get(getCategoryKey(cat.id, cat.name)) ?? 0;
    const count = Math.max(0, cat.count - moved);
    const isEmptiedByMove = moved > 0 && count === 0;
    if (count > 0 || (includeEmpty && !isEmptiedByMove)) {
      adjusted.push({ ...cat, count });
    }
  });
  const phishingCount = Array.from(movedByKey.values()).reduce((sum, moved) => sum + moved, 0);
  return [
    ...adjusted,
    { id: CATEGORY_DANGEROUS_PHISHING, name: CATEGORY_DANGEROUS_PHISHING, count: phishingCount },
  ];
}

/**
 * Categories to render as sections. A category whose reconciled count is 0 has no
 * rows to show and is left out (issue #2062), except when `includeEmpty` is set so
 * an admin in debug mode can still open its diagnostic panel. Loaded phishing rows
 * get their own section (see moveRowsToPhishingSection).
 */
export function buildDisplayCategories(
  summaryCategories: CategorySummaryItem[] | null,
  filteredEmails: Email[],
  stableCategoryOrder: string[],
  mode: InboxMode,
  includeEmpty = false
): DisplayCategory[] {
  const source: DisplayCategory[] =
    summaryCategories ??
    groupEmailsByCategory(filteredEmails, mode).map(grp => ({
      id: null,
      name: grp.category,
      count: grp.emails.length,
    }));

  // Fix #1258: merge entries with duplicate display names (server-side dedup is
  // the primary fix; this is a defensive frontend layer that prevents duplicate
  // accordions if stale cached data slips through).
  const mergedByName = new Map<string, DisplayCategory>();
  for (const cat of source) {
    const existing = mergedByName.get(cat.name);
    if (existing) {
      // Combine counts; keep the first-seen UUID as canonical
      existing.count += cat.count;
    } else {
      mergedByName.set(cat.name, { ...cat });
    }
  }
  const mergedSource = Array.from(mergedByName.values());

  // Without a summary the sections are already grouped from the rows themselves.
  const nonEmptySource = summaryCategories
    ? moveRowsToPhishingSection(mergedSource, filteredEmails, includeEmpty)
    : mergedSource.filter(cat => includeEmpty || cat.count > 0);
  if (stableCategoryOrder.length === 0) {
    return pinLeadingCategories(nonEmptySource);
  }
  const orderMap = new Map(stableCategoryOrder.map((key, idx) => [key, idx]));
  const sorted = nonEmptySource.slice().sort((itemA, itemB) => {
    const keyA = getCategoryKey(itemA.id, itemA.name);
    const keyB = getCategoryKey(itemB.id, itemB.name);
    const orderA = orderMap.get(keyA) ?? Number.MAX_SAFE_INTEGER;
    const orderB = orderMap.get(keyB) ?? Number.MAX_SAFE_INTEGER;
    return orderA - orderB;
  });
  return pinLeadingCategories(sorted);
}

/** True for the "AI deciding category" summary entry (threads still being categorised). */
export function isPendingCategoryItem(category: { id?: string | null }): boolean {
  return category.id === CATEGORY_KEY_PENDING;
}

/** Whether the summary currently has threads waiting on categorisation. */
export function hasPendingCategorisation(categories: Array<{ id?: string | null; count: number }> | null | undefined): boolean {
  return (categories ?? []).some(category => isPendingCategoryItem(category) && category.count > 0);
}

/**
 * The pending bucket always renders first: it is where a new user's mail sits
 * until categorisation finishes, and its threads move out on their own. Pinning
 * it also keeps it from jumping around as the stable order is rebuilt. The
 * Dangerous / Phishing section follows it, so a likely phishing thread is seen
 * before anything that might act on it.
 */
function pinLeadingCategories<T extends { id: string | null }>(categories: T[]): T[] {
  const isLeading = (category: T) => isPendingCategoryItem(category) || isClientDerivedCategory(category);
  const pending = categories.filter(isPendingCategoryItem);
  const phishing = categories.filter(isClientDerivedCategory);
  return [...pending, ...phishing, ...categories.filter(category => !isLeading(category))];
}