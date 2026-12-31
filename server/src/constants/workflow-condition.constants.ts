/**
 * How a workflow condition's sender-name patterns are compared with the
 * sender's display name. EXACT is what a rule made from one email uses (so
 * "Men's ADHD Support Group" does not also catch "Men's ADHD Support Group
 * Melbourne" sent from the same shared address); CONTAINS is the ordinary
 * pattern syntax (substring, `*` glob, `/regex/flags`).
 */
export const SENDER_NAME_MATCH = {
  EXACT: "exact",
  CONTAINS: "contains",
} as const;

export type SenderNameMatch =
  (typeof SENDER_NAME_MATCH)[keyof typeof SENDER_NAME_MATCH];

/** Longest sender-name pattern a rule may store. */
export const MAX_SENDER_NAME_PATTERN_CHARS = 200;
