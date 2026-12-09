import { MILLISECONDS } from "../constants/time-constants";
import { isMachineMail } from "../context/qa-candidates.helpers";
import { extractEmailAddress } from "../utils/email-address.utils";
import {
  FAQ_DRAFT,
  FAQ_DRAFT_SKIP_REASONS,
  type FaqDraftSkipReason,
} from "./faq-draft.constants";

// A name ending in "[bot]" (GitHub-style app accounts such as
// "dependabot[bot]") or in the word "bot" ("Release Bot").
const BOT_SENDER_NAME = /(\[bot\]|\bbot)$/i;
const DRAFT_BLOCKING_PHISHING_LEVELS: ReadonlySet<string> = new Set([
  "medium",
  "high",
]);

/** The newest message in the thread: the one a draft would answer. */
export interface FaqDraftEmail {
  from: string;
  fromName: string | null;
  replyTo: string | null;
  subject: string;
  /** Set when the message offers a List-Unsubscribe header or unsubscribe link. */
  unsubscribeOptions: unknown;
  sentByAutoResponder: boolean;
  phishingConfidence: string | null;
  receivedAt: Date;
}

export interface FaqDraftThreadState {
  latestEmail: FaqDraftEmail;
  userAddresses: ReadonlySet<string>;
  hasUserReplied: boolean;
  hasAutoResponse: boolean;
  hasDraft: boolean;
  now: Date;
}

/**
 * True for mail no person is waiting on a reply to: no-reply and notification
 * senders, newsletters, receipts and invites (see isMachineMail), self-declared
 * bots, and mail whose replies go to a no-reply address.
 */
export function isAutomatedSender(email: FaqDraftEmail): boolean {
  if (isMachineMail(email.from, email.subject)) return true;
  if (BOT_SENDER_NAME.test(email.fromName ?? "")) return true;
  return Boolean(email.replyTo) && isMachineMail(email.replyTo ?? "", "");
}

/**
 * Mass mail: anything that offers a way to unsubscribe (a List-Unsubscribe
 * header, or an unsubscribe link in the body) was sent to a list. A pitch
 * agency writing one-to-one on behalf of a guest offers none, so it is treated
 * like any other person.
 */
export function isBulkMail(email: FaqDraftEmail): boolean {
  return Boolean(email.unsubscribeOptions);
}

function isTooOld(receivedAt: Date, now: Date): boolean {
  const ageMs = now.getTime() - new Date(receivedAt).getTime();
  return ageMs > FAQ_DRAFT.MAX_EMAIL_AGE_HOURS * MILLISECONDS.HOUR;
}

/**
 * Why this thread must not get a Q&A draft, or null when a person wrote in and
 * is waiting on the user's first reply. Checked before any model call.
 */
export function findFaqDraftBlocker(
  state: FaqDraftThreadState,
): FaqDraftSkipReason | null {
  const { latestEmail } = state;
  if (state.userAddresses.has(extractEmailAddress(latestEmail.from))) {
    return FAQ_DRAFT_SKIP_REASONS.FROM_USER;
  }
  if (state.hasUserReplied) return FAQ_DRAFT_SKIP_REASONS.USER_ALREADY_REPLIED;
  if (latestEmail.sentByAutoResponder || state.hasAutoResponse) {
    return FAQ_DRAFT_SKIP_REASONS.AUTO_RESPONDED;
  }
  if (state.hasDraft) return FAQ_DRAFT_SKIP_REASONS.HAS_DRAFT;
  if (isAutomatedSender(latestEmail)) {
    return FAQ_DRAFT_SKIP_REASONS.AUTOMATED_SENDER;
  }
  if (isBulkMail(latestEmail)) return FAQ_DRAFT_SKIP_REASONS.BULK_MAIL;
  if (
    DRAFT_BLOCKING_PHISHING_LEVELS.has(latestEmail.phishingConfidence ?? "")
  ) {
    return FAQ_DRAFT_SKIP_REASONS.SUSPECTED_PHISHING;
  }
  if (isTooOld(latestEmail.receivedAt, state.now)) {
    return FAQ_DRAFT_SKIP_REASONS.TOO_OLD;
  }
  return null;
}
