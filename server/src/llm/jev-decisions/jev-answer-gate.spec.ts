import type { JevAnswer } from "../jev-system-one";
import { isAnswerTrusted } from "./jev-answer-gate";

const LEVELS = [0, 25, 50, 75, 100];
const SETTINGS = {
  minConfidence: 0.8,
  scoreSpreadGate: { levels: { urgency: LEVELS }, maxSpreadPoints: 20 },
};

const scoreAnswer = (probabilities: Record<string, number>): JevAnswer => ({
  type: "score",
  score: 0,
  confidence: Math.max(...Object.values(probabilities)),
  probabilities,
});

describe("isAnswerTrusted", () => {
  it("trusts a gated Score split between neighbouring levels", () => {
    // 12.5-point spread, though no level reaches 0.8.
    const answer = scoreAnswer({ "0": 0, "1": 0, "2": 0.5, "3": 0.5, "4": 0 });
    expect(isAnswerTrusted("urgency", answer, SETTINGS)).toBe(true);
  });

  it("distrusts a gated Score spread across distant levels", () => {
    const answer = scoreAnswer({ "0": 0.3, "1": 0, "2": 0, "3": 0.7, "4": 0 });
    expect(isAnswerTrusted("urgency", answer, SETTINGS)).toBe(false);
  });

  it("distrusts a gated Score without probability on any level", () => {
    const answer = scoreAnswer({ "0": 0, "1": 0, "2": 0, "3": 0, "4": 0 });
    expect(isAnswerTrusted("urgency", answer, SETTINGS)).toBe(false);
  });

  it("judges an ungated Score on documented confidence", () => {
    const answer = scoreAnswer({ "0": 0, "1": 0, "2": 0.5, "3": 0.5, "4": 0 });
    expect(isAnswerTrusted("goal", answer, SETTINGS)).toBe(false);
  });

  it("judges yes/no answers on documented confidence", () => {
    expect(
      isAnswerTrusted("urgency", { type: "noul", noul: 0.95 }, SETTINGS),
    ).toBe(true);
    expect(
      isAnswerTrusted("urgency", { type: "noul", noul: 0.7 }, SETTINGS),
    ).toBe(false);
  });

  describe("with a lower bar for 'no'", () => {
    const settings = {
      ...SETTINGS,
      noAnswerMinConfidence: { newsletter: 0.6 },
    };

    it("trusts a 'no' that clears the lower bar", () => {
      // Confidence 0.6: below the 0.8 standard bar.
      const answer: JevAnswer = { type: "noul", noul: 0.2 };
      expect(isAnswerTrusted("newsletter", answer, settings)).toBe(true);
    });

    it("distrusts a 'no' below the lower bar", () => {
      const answer: JevAnswer = { type: "noul", noul: 0.3 };
      expect(isAnswerTrusted("newsletter", answer, settings)).toBe(false);
    });

    it("keeps the standard bar for 'yes'", () => {
      const answer: JevAnswer = { type: "noul", noul: 0.85 };
      expect(isAnswerTrusted("newsletter", answer, settings)).toBe(false);
    });

    it("leaves other questions on the standard bar", () => {
      const answer: JevAnswer = { type: "noul", noul: 0.2 };
      expect(isAnswerTrusted("urgency", answer, settings)).toBe(false);
    });
  });

  it("uses documented confidence when the decision has no spread gate", () => {
    const answer = scoreAnswer({ "0": 0, "1": 0, "2": 0.5, "3": 0.5, "4": 0 });
    expect(isAnswerTrusted("urgency", answer, { minConfidence: 0.8 })).toBe(
      false,
    );
  });
});
