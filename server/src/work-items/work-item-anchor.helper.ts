import { USER_CATEGORY_SOURCE } from "../emails/category-precedence.helper";

/** What the anchor choice needs to know about each open thread of an item. */
export interface WorkItemThreadState {
  id: string;
  categoryId: string | null;
  categorySource: string | null;
  workItemNeedsYouAt: Date | null;
  firstReceivedAt: Date;
  lastReceivedAt: Date;
}

function earliestBy(
  threads: readonly WorkItemThreadState[],
  timeOf: (thread: WorkItemThreadState) => Date,
): WorkItemThreadState | null {
  let earliest: WorkItemThreadState | null = null;
  for (const thread of threads) {
    if (!earliest || timeOf(thread).getTime() < timeOf(earliest).getTime()) {
      earliest = thread;
    }
  }
  return earliest;
}

function newestBy(
  threads: readonly WorkItemThreadState[],
  timeOf: (thread: WorkItemThreadState) => Date | null,
): WorkItemThreadState | null {
  let newest: WorkItemThreadState | null = null;
  for (const thread of threads) {
    const time = timeOf(thread);
    if (!time) {
      continue;
    }
    const newestTime = newest ? timeOf(newest) : null;
    if (!newestTime || time.getTime() > newestTime.getTime()) {
      newest = thread;
    }
  }
  return newest;
}

/**
 * The thread whose category the whole work item takes. Only threads with a
 * real category compete — an item is never dragged into "Other" or into a
 * still-pending decision. In order:
 *   1. a category the user chose by hand for any notification of the item;
 *   2. the newest notification addressed to the user (review request,
 *      assignment, mention), so a later bot comment cannot carry the item away
 *      from where the request was filed;
 *   3. without `sticky`, the newest notification — the item follows its latest
 *      update; with `sticky`, the item's first notification — the item stays
 *      where it started, so a "Merged" or CI email cannot refile it.
 */
export function chooseWorkItemAnchor(
  threads: readonly WorkItemThreadState[],
  options: { sticky?: boolean } = {},
): WorkItemThreadState | null {
  const categorised = threads.filter((thread) => thread.categoryId);
  const userChosen = categorised.filter(
    (thread) => thread.categorySource === USER_CATEGORY_SOURCE,
  );
  return (
    newestBy(userChosen, (thread) => thread.lastReceivedAt) ??
    newestBy(categorised, (thread) => thread.workItemNeedsYouAt) ??
    (options.sticky
      ? earliestBy(categorised, (thread) => thread.firstReceivedAt)
      : newestBy(categorised, (thread) => thread.lastReceivedAt))
  );
}
