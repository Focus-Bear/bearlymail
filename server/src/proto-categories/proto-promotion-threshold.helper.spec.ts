import { ProtoCategory } from "../database/entities/proto-category.entity";
import {
  BOOTSTRAP_PROMOTION_THRESHOLD,
  LARGE_TAXONOMY_CATEGORY_COUNT,
  LARGE_TAXONOMY_PROMOTION_THRESHOLD,
  MAX_BOOTSTRAP_CATEGORIES,
} from "./proto-categories.constants";
import { resolvePromotionThreshold } from "./proto-promotion-threshold.helper";

describe("resolvePromotionThreshold", () => {
  it("promotes the first suggestion while bootstrapping", () => {
    expect(resolvePromotionThreshold(0)).toBe(BOOTSTRAP_PROMOTION_THRESHOLD);
    expect(resolvePromotionThreshold(MAX_BOOTSTRAP_CATEGORIES - 1)).toBe(
      BOOTSTRAP_PROMOTION_THRESHOLD,
    );
  });

  it("uses the standard threshold for a mid-sized taxonomy", () => {
    expect(resolvePromotionThreshold(MAX_BOOTSTRAP_CATEGORIES)).toBe(
      ProtoCategory.PROMOTION_THRESHOLD,
    );
    expect(resolvePromotionThreshold(LARGE_TAXONOMY_CATEGORY_COUNT - 1)).toBe(
      ProtoCategory.PROMOTION_THRESHOLD,
    );
  });

  it("raises the bar once the taxonomy is large", () => {
    expect(resolvePromotionThreshold(LARGE_TAXONOMY_CATEGORY_COUNT)).toBe(
      LARGE_TAXONOMY_PROMOTION_THRESHOLD,
    );
    expect(resolvePromotionThreshold(120)).toBe(
      LARGE_TAXONOMY_PROMOTION_THRESHOLD,
    );
  });
});
