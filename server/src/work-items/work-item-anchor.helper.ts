import { USER_CATEGORY_SOURCE } from "../emails/category-precedence.helper";

/** What the anchor choice needs to know about each open thread of an item. */
export interface WorkItemThreadState {
  id: string;
  categoryId: string | null;
  categorySource: string | null;
  lastReceivedAt: Date;
}

function newestOf(
  threads: readonly WorkItemThreadState[],
): WorkItemThreadState | null {
  let newest: WorkItemThreadState | null = null;
  for (const thread of threads) {
    if (
      !newest ||
      thread.lastReceivedAt.getTime() > newest.lastReceivedAt.getTime()
    ) {
      newest = thread;
    }
  }
  return newest;
}

/**
 * The thread whose category the whole work item takes: the item lives where
 * its newest notification was filed, so it follows each new event. A category
 * the user set by hand wins until the item's next notification arrives (the
 * thread helper releases the pin then). Only threads with a real category
 * compete — an item is never dragged into "Other" or into a still-pending
 * decision.
 */
export function chooseWorkItemAnchor(
  threads: readonly WorkItemThreadState[],
): WorkItemThreadState | null {
  const categorised = threads.filter((thread) => thread.categoryId);
  return (
    newestOf(
      categorised.filter(
        (thread) => thread.categorySource === USER_CATEGORY_SOURCE,
      ),
    ) ?? newestOf(categorised)
  );
}
