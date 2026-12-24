import { REPLY_MODE_FORWARD } from 'constants/strings';

type ReplyMode = 'reply' | 'replyAll' | 'forward';

/**
 * Whether the composer has something to send. A forward needs no note of its
 * own: the quoted original (and its attachments) is the message.
 */
export function canSendReplyDraft(draft: string | null | undefined, mode: ReplyMode | undefined): boolean {
  return Boolean(draft) || mode === REPLY_MODE_FORWARD;
}
