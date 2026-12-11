import type { QaValue } from "../context/qa-value.helpers";
import { FAQ_DRAFT } from "./faq-draft.constants";

/** The model's verdict on which saved Q&A (1-based, 0 = none) answers an email. */
export interface FaqMatchVerdict {
  entryNumber: number;
  isRoutine: boolean;
  confidence: number;
}

export interface FaqMatch {
  faq: QaValue;
  confidence: number;
}

const NO_ENTRY = 0;
const JSON_OBJECT = /\{[\s\S]*\}/;

/**
 * Structured-output schema for the match-faq-for-draft prompt. The promptfoo
 * suite sends the same schema (checked by the spec).
 */
export const FAQ_MATCH_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    entryNumber: { type: "integer" },
    isRoutine: { type: "boolean" },
    confidence: { type: "number" },
  },
  required: ["entryNumber", "isRoutine", "confidence"],
  propertyOrdering: ["entryNumber", "isRoutine", "confidence"],
};

/** The numbered list of saved entries the prompt receives as `faqs`. */
export function formatFaqsForPrompt(faqs: QaValue[]): string {
  return faqs
    .map(
      (faq, index) => `${index + 1}. Q: ${faq.question}\n   A: ${faq.answer}`,
    )
    .join("\n");
}

function isVerdict(value: unknown): value is FaqMatchVerdict {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    Number.isInteger(candidate.entryNumber) &&
    typeof candidate.isRoutine === "boolean" &&
    typeof candidate.confidence === "number"
  );
}

/** The model's verdict, or null for anything that is not one. */
export function parseFaqMatchVerdict(response: string): FaqMatchVerdict | null {
  const objectText = response.match(JSON_OBJECT)?.[0];
  if (!objectText) return null;
  try {
    const parsed: unknown = JSON.parse(objectText);
    return isVerdict(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * The saved entry to draft from, or null. The model only picks an entry and
 * scores it; the draft is always that entry's saved answer, so nothing the
 * model (or the email) says can put other words in the user's mouth.
 */
export function selectConfidentMatch(
  verdict: FaqMatchVerdict | null,
  faqs: QaValue[],
): FaqMatch | null {
  if (!verdict || !verdict.isRoutine || verdict.entryNumber === NO_ENTRY) {
    return null;
  }
  if (verdict.confidence < FAQ_DRAFT.MIN_MATCH_CONFIDENCE) return null;
  const faq = faqs[verdict.entryNumber - 1];
  if (!faq) return null;
  return { faq, confidence: Math.min(1, verdict.confidence) };
}
