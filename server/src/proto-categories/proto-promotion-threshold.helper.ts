import { ProtoCategory } from "../database/entities/proto-category.entity";
import {
  BOOTSTRAP_PROMOTION_THRESHOLD,
  LARGE_TAXONOMY_CATEGORY_COUNT,
  LARGE_TAXONOMY_PROMOTION_THRESHOLD,
  MAX_BOOTSTRAP_CATEGORIES,
} from "./proto-categories.constants";

/**
 * How many emails a proto category needs before it is auto-promoted, given how
 * many real categories the user already has. The bar rises with the taxonomy:
 * a new user needs categories fast, while a user with dozens of them is better
 * served by reusing a broader existing category than by another sibling.
 */
export function resolvePromotionThreshold(realCategoryCount: number): number {
  if (realCategoryCount < MAX_BOOTSTRAP_CATEGORIES) {
    return BOOTSTRAP_PROMOTION_THRESHOLD;
  }
  if (realCategoryCount < LARGE_TAXONOMY_CATEGORY_COUNT) {
    return ProtoCategory.PROMOTION_THRESHOLD;
  }
  return LARGE_TAXONOMY_PROMOTION_THRESHOLD;
}
