import {
  compareIncrementalPriority,
  comparePriorityScores,
  SCORE_AGREEMENT_TOLERANCE_POINTS,
} from "./priority-shadow-compare";

describe("priority shadow comparisons", () => {
  describe("comparePriorityScores", () => {
    const jev = { urgencyScore: 93, goalAlignmentScore: 50 };

    it("agrees when both scores are within the tolerance", () => {
      expect(
        comparePriorityScores(jev, {
          urgencyScore: 93 - SCORE_AGREEMENT_TOLERANCE_POINTS,
          goalAlignmentScore: 60,
        }),
      ).toEqual({
        agreed: true,
        fields: {
          urgency_agreed: true,
          jev_urgency: 93,
          fallback_urgency: 78,
          goal_agreed: true,
          jev_goal: 50,
          fallback_goal: 60,
        },
      });
    });

    it("disagrees when either score is further apart than the tolerance", () => {
      const comparison = comparePriorityScores(jev, {
        urgencyScore: 40,
        goalAlignmentScore: 50,
      });
      expect(comparison?.agreed).toBe(false);
      expect(comparison?.fields).toMatchObject({
        urgency_agreed: false,
        goal_agreed: true,
      });
    });

    it("rounds fractional and numeric-string scores from the fallback", () => {
      expect(
        comparePriorityScores(jev, {
          urgencyScore: "92.6",
          goalAlignmentScore: 49.5,
        })?.fields,
      ).toMatchObject({ fallback_urgency: 93, fallback_goal: 50 });
    });

    it.each([
      ["has no urgency", { goalAlignmentScore: 10 }],
      ["has no goal alignment", { urgencyScore: 10 }],
      [
        "has a non-numeric score",
        { urgencyScore: "high", goalAlignmentScore: 1 },
      ],
    ])("returns null when the fallback %s", (_case, fallback) => {
      expect(comparePriorityScores(jev, fallback)).toBeNull();
    });
  });

  describe("compareIncrementalPriority", () => {
    const result = (
      needsFullRecalc: unknown,
      suggestedUrgencyDelta: unknown,
    ) => ({
      needsFullRecalc,
      suggestedUrgencyDelta,
    });

    it("agrees when both skip the recalculation with close deltas", () => {
      expect(
        compareIncrementalPriority(result(false, 15), result(false, 0)),
      ).toEqual({
        agreed: true,
        fields: {
          recalc_agreed: true,
          jev_recalc: false,
          fallback_recalc: false,
          delta_agreed: true,
          jev_delta: 15,
          fallback_delta: 0,
        },
      });
    });

    it("ignores the delta when both recalculate", () => {
      const comparison = compareIncrementalPriority(
        result(true, -30),
        result(true, 30),
      );
      expect(comparison?.agreed).toBe(true);
      expect(comparison?.fields.delta_agreed).toBe(false);
    });

    it("disagrees when the recalculation verdicts differ", () => {
      expect(
        compareIncrementalPriority(result(true, 0), result(false, 0))?.agreed,
      ).toBe(false);
    });

    it("disagrees when both skip but the deltas are far apart", () => {
      expect(
        compareIncrementalPriority(result(false, 30), result(false, -15))
          ?.agreed,
      ).toBe(false);
    });

    it("accepts boolean strings from the fallback", () => {
      expect(
        compareIncrementalPriority(result(false, 0), result("false", 0))?.fields
          .fallback_recalc,
      ).toBe(false);
    });

    it.each([
      ["has no recalculation verdict", { suggestedUrgencyDelta: 0 }],
      ["has no delta", { needsFullRecalc: true }],
      ["has a malformed verdict", result("maybe", 0)],
    ])("returns null when the fallback %s", (_case, fallback) => {
      expect(compareIncrementalPriority(result(false, 0), fallback)).toBeNull();
    });
  });
});
