import { readFileSync } from "fs";
import { join } from "path";

import { PITCH_FIXTURE_FAQ } from "../test/helpers/podcast-pitch.fixtures";
import { FAQ_DRAFT } from "./faq-draft.constants";
import {
  FAQ_MATCH_RESPONSE_SCHEMA,
  formatFaqsForPrompt,
  parseFaqMatchVerdict,
  selectConfidentMatch,
} from "./faq-draft-match";

const DISCOUNT_FAQ = {
  question: "Do you offer a student discount?",
  answer: "Yes, students get 50% off with a university email address.",
};
const FAQS = [PITCH_FIXTURE_FAQ, DISCOUNT_FAQ];

describe("formatFaqsForPrompt", () => {
  it("numbers each saved entry from 1", () => {
    const text = formatFaqsForPrompt(FAQS);

    expect(text).toContain(`1. Q: ${PITCH_FIXTURE_FAQ.question}`);
    expect(text).toContain(`2. Q: ${DISCOUNT_FAQ.question}`);
  });
});

describe("parseFaqMatchVerdict", () => {
  it("reads the model's JSON, even inside a code fence", () => {
    expect(
      parseFaqMatchVerdict(
        '```json\n{ "entryNumber": 1, "isRoutine": true, "confidence": 0.93 }\n```',
      ),
    ).toEqual({ entryNumber: 1, isRoutine: true, confidence: 0.93 });
  });

  it.each([
    "not json",
    '{ "entryNumber": "1", "isRoutine": true, "confidence": 0.9 }',
    '{ "entryNumber": 1, "confidence": 0.9 }',
  ])("rejects %p", (response) => {
    expect(parseFaqMatchVerdict(response)).toBeNull();
  });
});

describe("selectConfidentMatch", () => {
  it("drafts from the chosen entry's saved answer when the match is routine and confident", () => {
    expect(
      selectConfidentMatch(
        { entryNumber: 1, isRoutine: true, confidence: 0.93 },
        FAQS,
      ),
    ).toEqual({ faq: PITCH_FIXTURE_FAQ, confidence: 0.93 });
  });

  it("makes no draft below the confidence bar", () => {
    expect(
      selectConfidentMatch(
        {
          entryNumber: 1,
          isRoutine: true,
          confidence: FAQ_DRAFT.MIN_MATCH_CONFIDENCE - 0.01,
        },
        FAQS,
      ),
    ).toBeNull();
  });

  it("makes no draft for an email that needs more than the saved answer", () => {
    expect(
      selectConfidentMatch(
        { entryNumber: 1, isRoutine: false, confidence: 0.95 },
        FAQS,
      ),
    ).toBeNull();
  });

  it.each([0, 3, -1])("makes no draft for entry %i", (entryNumber) => {
    expect(
      selectConfidentMatch(
        { entryNumber, isRoutine: true, confidence: 0.95 },
        FAQS,
      ),
    ).toBeNull();
  });
});

describe("FAQ_MATCH_RESPONSE_SCHEMA", () => {
  it("matches the schema the promptfoo suite sends", () => {
    const suite = readFileSync(
      join(__dirname, "../../promptfoo/match-faq-for-draft.yaml"),
      "utf-8",
    );

    expect(suite).toContain("prompts/match-faq-for-draft.md");
    for (const field of FAQ_MATCH_RESPONSE_SCHEMA.required as string[]) {
      expect(suite).toContain(`${field}: {`);
    }
    expect(suite).toContain(
      `propertyOrdering: [${(FAQ_MATCH_RESPONSE_SCHEMA.propertyOrdering as string[]).join(", ")}]`,
    );
  });
});
