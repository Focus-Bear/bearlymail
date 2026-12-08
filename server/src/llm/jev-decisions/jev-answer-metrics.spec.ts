import { JEV_PRIORITY_LEVELS } from "../../constants/jev.constants";
import type { JevAnswer } from "../jev-system-one";
import {
  adjacentLevelMass,
  interpolateLevel,
  measureAnswer,
  scoreSpread,
  weakestAnswerKey,
} from "./jev-answer-metrics";

const URGENCY_POINTS = JEV_PRIORITY_LEVELS.URGENCY.map((level) => level.score);
/** The doc's example: 73% critical / 27% high reads as 0.73 confidence. */
const CRITICAL_HIGH_SPLIT = { "0": 0, "1": 0, "2": 0, "3": 0.27, "4": 0.73 };
const BIMODAL = { "0": 0.5, "1": 0, "2": 0, "3": 0, "4": 0.5 };

const scoreAnswer = (
  score: number,
  probabilities: Record<string, number>,
): JevAnswer => ({
  type: "score",
  score,
  confidence: Math.max(...Object.values(probabilities)),
  probabilities,
});

describe("jev answer metrics", () => {
  describe("interpolateLevel", () => {
    it.each([
      [0, 0],
      [3.73, 93.25],
      [4, 100],
      [1.5, 37.5],
    ])("maps level position %p to %p points", (position, points) => {
      expect(interpolateLevel(position, URGENCY_POINTS)).toBeCloseTo(points);
    });
  });

  describe("scoreSpread", () => {
    it("is small for a split between adjacent levels", () => {
      expect(scoreSpread(CRITICAL_HIGH_SPLIT, URGENCY_POINTS)).toBeCloseTo(
        11.1,
        1,
      );
    });

    it("is large when the probability sits at opposite ends", () => {
      expect(scoreSpread(BIMODAL, URGENCY_POINTS)).toBeCloseTo(50);
    });

    it("is zero for a certain answer or no probability mass", () => {
      expect(scoreSpread({ "2": 1 }, URGENCY_POINTS)).toBe(0);
      expect(scoreSpread({ "0": 0, "1": 0 }, URGENCY_POINTS)).toBe(0);
    });

    it("normalises probabilities that do not sum to one", () => {
      expect(scoreSpread({ "3": 0.54, "4": 1.46 }, URGENCY_POINTS)).toBeCloseTo(
        scoreSpread(CRITICAL_HIGH_SPLIT, URGENCY_POINTS),
      );
    });
  });

  describe("adjacentLevelMass", () => {
    it("counts an adjacent-level split as fully concentrated", () => {
      expect(adjacentLevelMass(CRITICAL_HIGH_SPLIT)).toBeCloseTo(1);
    });

    it("includes both neighbours of a middle level", () => {
      expect(
        adjacentLevelMass({ "0": 0.1, "1": 0.2, "2": 0.4, "3": 0.2, "4": 0.1 }),
      ).toBeCloseTo(0.8);
    });

    it("keeps only one side of a bimodal answer", () => {
      expect(adjacentLevelMass(BIMODAL)).toBeCloseTo(0.5);
    });

    it("is zero without probabilities", () => {
      expect(adjacentLevelMass({})).toBe(0);
    });
  });

  describe("measureAnswer", () => {
    it("reports the raw P(yes) of a yes/no answer beside its documented confidence", () => {
      expect(measureAnswer("newsletter", { type: "noul", noul: 0.85 })).toEqual(
        {
          key: "newsletter",
          confidence: expect.closeTo(0.7),
          probabilityYes: 0.85,
        },
      );
    });

    it("reports points, spread and adjacent mass for a score with levels", () => {
      expect(
        measureAnswer(
          "urgencyScore",
          scoreAnswer(3.73, CRITICAL_HIGH_SPLIT),
          URGENCY_POINTS,
        ),
      ).toEqual({
        key: "urgencyScore",
        confidence: 0.73,
        points: 93,
        pointsSpread: expect.closeTo(11.1, 1),
        adjacentMass: expect.closeTo(1),
      });
    });

    it("reports only adjacent mass for a score without level values", () => {
      expect(
        measureAnswer("anyScore", scoreAnswer(3.73, CRITICAL_HIGH_SPLIT)),
      ).toEqual({
        key: "anyScore",
        confidence: 0.73,
        adjacentMass: expect.closeTo(1),
      });
    });

    it("reports only the documented confidence of a choice", () => {
      expect(
        measureAnswer("tool", {
          type: "choice",
          choice: "1",
          confidence: 0.6,
          probabilities: { "0": 0.4, "1": 0.6 },
        }),
      ).toEqual({ key: "tool", confidence: 0.6 });
    });
  });

  describe("weakestAnswerKey", () => {
    it("names the answer with the lowest confidence", () => {
      expect(
        weakestAnswerKey([
          { key: "newsletter", confidence: 0.98 },
          { key: "urgencyScore", confidence: 0.55 },
          { key: "goalAlignmentScore", confidence: 0.7 },
        ]),
      ).toBe("urgencyScore");
    });

    it("is null when no answers were used", () => {
      expect(weakestAnswerKey([])).toBeNull();
    });
  });
});
