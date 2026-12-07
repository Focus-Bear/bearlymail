/**
 * Maximum number of real (EMAIL_CATEGORY) categories a user may accumulate via
 * bootstrap auto-promotion. While a user has fewer than this many real
 * categories, a genuinely-new (deduped) proto-category suggestion is promoted
 * to a real category immediately — effective promotion threshold of 1 — so a
 * brand-new signup with an empty taxonomy gets a working set of categories
 * right away instead of everything landing in "Other". Once the user reaches
 * this many real categories, bootstrap stops and the normal
 * {@link ProtoCategory.PROMOTION_THRESHOLD}-email threshold applies.
 */
export const MAX_BOOTSTRAP_CATEGORIES = 30;

/**
 * Real-category count at which a user's taxonomy counts as large. Past this,
 * near-duplicate siblings are the main reason categorisation is unsure, so a
 * new category has to earn its place with far more emails first.
 */
export const LARGE_TAXONOMY_CATEGORY_COUNT = 50;

/** Emails a proto category needs before auto-promotion once the taxonomy is large. */
export const LARGE_TAXONOMY_PROMOTION_THRESHOLD = 20;

/** Effective promotion threshold while bootstrapping: the first suggestion promotes. */
export const BOOTSTRAP_PROMOTION_THRESHOLD = 1;
