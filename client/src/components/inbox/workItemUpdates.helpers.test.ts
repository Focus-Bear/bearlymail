import { Email } from 'types/email';

import { buildWorkItemUpdateIds } from './workItemUpdates.helpers';

function email(id: string, workItemKey: string | null): Email {
  return { id, workItemKey } as Email;
}

describe('buildWorkItemUpdateIds', () => {
  it('lists every loaded update of an item that has several', () => {
    const updates = buildWorkItemUpdateIds([
      email('issue-opened', 'item-a'),
      email('newsletter', null),
      email('pr-opened', 'item-a'),
      email('ci-failed', 'item-a'),
    ]);

    expect(updates.get('pr-opened')).toEqual(['issue-opened', 'pr-opened', 'ci-failed']);
    expect(updates.get('issue-opened')).toBe(updates.get('pr-opened'));
    expect(updates.has('newsletter')).toBe(false);
  });

  it('leaves out items with a single loaded update', () => {
    const updates = buildWorkItemUpdateIds([email('only', 'item-a'), email('other', 'item-b')]);

    expect(updates.size).toBe(0);
  });
});
