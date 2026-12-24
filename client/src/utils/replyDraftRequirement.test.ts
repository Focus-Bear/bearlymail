import { canSendReplyDraft } from './replyDraftRequirement';

describe('canSendReplyDraft', () => {
  it('lets a forward go out with no note', () => {
    expect(canSendReplyDraft('', 'forward')).toBe(true);
    expect(canSendReplyDraft(null, 'forward')).toBe(true);
  });

  it('still requires text for a reply or reply-all', () => {
    expect(canSendReplyDraft('', 'reply')).toBe(false);
    expect(canSendReplyDraft(null, 'replyAll')).toBe(false);
    expect(canSendReplyDraft(undefined, undefined)).toBe(false);
  });

  it('accepts any reply that has text', () => {
    expect(canSendReplyDraft('<p>Thanks</p>', 'reply')).toBe(true);
    expect(canSendReplyDraft('FYI', 'forward')).toBe(true);
  });
});
