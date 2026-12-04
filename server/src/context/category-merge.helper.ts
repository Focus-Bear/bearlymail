/** A category as a merge sees it: its id and display name. */
export interface CategoryMergeTarget {
  contextId: string;
  name: string;
}

/** A category's name together with the alternate names it already answers to. */
export interface CategoryNames {
  name: string;
  alternateNames: readonly string[] | null | undefined;
}

/** What one loser → survivor merge re-pointed. */
export interface CategoryMergeCounts {
  threadsMoved: number;
  rulesMoved: number;
  tombstonesMoved: number;
  workflowRulesRepointed: number;
}

export const EMPTY_CATEGORY_MERGE_COUNTS: CategoryMergeCounts = {
  threadsMoved: 0,
  rulesMoved: 0,
  tombstonesMoved: 0,
  workflowRulesRepointed: 0,
};

export function addCategoryMergeCounts(
  left: CategoryMergeCounts,
  right: CategoryMergeCounts,
): CategoryMergeCounts {
  return {
    threadsMoved: left.threadsMoved + right.threadsMoved,
    rulesMoved: left.rulesMoved + right.rulesMoved,
    tombstonesMoved: left.tombstonesMoved + right.tombstonesMoved,
    workflowRulesRepointed:
      left.workflowRulesRepointed + right.workflowRulesRepointed,
  };
}

function alternateNameKey(name: string): string {
  return name.trim().toLowerCase();
}

/**
 * The survivor's alternate names after absorbing the losers: its own list, then
 * each loser's name and that loser's alternate names, de-duplicated
 * case-insensitively (first spelling wins) and never repeating the survivor's
 * own name. Keeping the losers' names lets LLM output, the local model and old
 * overrides that still say a loser's name resolve to the survivor.
 */
export function mergeAlternateNames(
  survivor: CategoryNames,
  losers: readonly CategoryNames[],
): string[] {
  const seen = new Set([alternateNameKey(survivor.name)]);
  const merged: string[] = [];
  const candidates = [
    ...(survivor.alternateNames ?? []),
    ...losers.flatMap((loser) => [loser.name, ...(loser.alternateNames ?? [])]),
  ];
  for (const candidate of candidates) {
    const trimmed = candidate.trim();
    const key = alternateNameKey(trimmed);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(trimmed);
  }
  return merged;
}

/**
 * A workflow condition's category list with the loser swapped for the survivor
 * (once, even if the survivor was already listed). Workflow conditions match on
 * category id, so without this they'd stop firing once the loser is deleted.
 */
export function repointCategoryList(
  categoryIds: readonly string[],
  loserId: string,
  survivorId: string,
): string[] {
  return [
    ...new Set(
      categoryIds.map((categoryId) =>
        categoryId === loserId ? survivorId : categoryId,
      ),
    ),
  ];
}
