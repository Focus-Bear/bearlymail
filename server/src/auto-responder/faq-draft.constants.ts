/**
 * Reply drafts prepared from the user's approved Q&A (FaqDraftService). A draft
 * is never sent: it waits in the reply composer for the user to check and send.
 */
export const FAQ_DRAFT = {
  // How sure the match must be (model confidence, 0–1) before a draft is made.
  // A draft on the wrong email costs the user a read and a discard, so this
  // sits well above the auto-responder's answer bar.
  MIN_MATCH_CONFIDENCE: 0.85,
  // Saved Q&A entries shown to the model for one email, newest first.
  MAX_FAQS_PER_MATCH: 30,
  // Characters of the email body shown to the model.
  MAX_BODY_CHARS: 2000,
  // Mail older than this when it is processed (a backfill, a re-sync) gets no draft.
  MAX_EMAIL_AGE_HOURS: 48,
} as const;

/** Why no draft was made; logged so a missing draft can be explained. */
export const FAQ_DRAFT_SKIP_REASONS = {
  THREAD_NOT_FOUND: "thread_not_found",
  FROM_USER: "latest_message_from_user",
  USER_ALREADY_REPLIED: "user_already_replied",
  AUTOMATED_SENDER: "automated_sender",
  BULK_MAIL: "bulk_mail",
  SUSPECTED_PHISHING: "suspected_phishing",
  TOO_OLD: "too_old",
  AUTO_RESPONDED: "auto_responder_already_replied",
  HAS_DRAFT: "thread_already_has_draft",
  NO_APPROVED_FAQS: "no_approved_faqs",
  NO_CONFIDENT_MATCH: "no_confident_match",
} as const;

export type FaqDraftSkipReason =
  (typeof FAQ_DRAFT_SKIP_REASONS)[keyof typeof FAQ_DRAFT_SKIP_REASONS];
