/**
 * Verdicts of the category-rule sanity review. Kept free of imports so Jev
 * decision definitions (bundled into the prioritisation Lambda) can use them.
 */
export const RULE_SANITY_VERDICTS = {
  ACCEPT: "accept",
  REJECT: "reject",
  REVISE: "revise",
} as const;

export type RuleSanityVerdict =
  (typeof RULE_SANITY_VERDICTS)[keyof typeof RULE_SANITY_VERDICTS];
