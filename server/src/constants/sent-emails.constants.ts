/** Paging and preview limits for the Sent view (`GET /emails/sent`). */
export const SENT_EMAILS = {
  DEFAULT_PAGE_SIZE: 50,
  /** Caps a crafted `limit` so one request can't decrypt an unbounded number of rows. */
  MAX_PAGE_SIZE: 100,
  /** Characters of body text shown under the subject when the email has no summary. */
  SNIPPET_LENGTH: 160,
} as const;
