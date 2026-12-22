/**
 * How a workflow's sender-name patterns compare with the sender's display
 * name. Mirrors the server's SENDER_NAME_MATCH. EXACT is what a rule made from
 * one sender uses; CONTAINS (the default) is the ordinary pattern syntax.
 */
export const SENDER_NAME_MATCH = {
  EXACT: 'exact',
  CONTAINS: 'contains',
} as const;

export type SenderNameMatch = (typeof SENDER_NAME_MATCH)[keyof typeof SENDER_NAME_MATCH];
