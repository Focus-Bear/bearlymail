import { Email } from 'types/email';

/** A work item needs at least two loaded threads before it is worth calling out. */
const MIN_UPDATES_TO_GROUP = 2;

/**
 * For each loaded email whose work item (PR, issue, task) also has other
 * threads in the list, the ids of every thread of that item — so the card can
 * say "3 updates on this item" and archive them together. Emails that are the
 * only update on their item are left out.
 */
export function buildWorkItemUpdateIds(emails: readonly Email[]): Map<string, string[]> {
  const idsByItem = new Map<string, string[]>();
  for (const email of emails) {
    if (!email.workItemKey) {
      continue;
    }
    const ids = idsByItem.get(email.workItemKey) ?? [];
    ids.push(email.id);
    idsByItem.set(email.workItemKey, ids);
  }

  const updateIdsByEmail = new Map<string, string[]>();
  for (const ids of idsByItem.values()) {
    if (ids.length < MIN_UPDATES_TO_GROUP) {
      continue;
    }
    for (const id of ids) {
      updateIdsByEmail.set(id, ids);
    }
  }
  return updateIdsByEmail;
}
