/**
 * A learned Q&A is stored as one encrypted context value, "Q: … | A: …". These
 * helpers are the single place that format is written and read.
 */

export interface QaValue {
  question: string;
  answer: string;
}

const QA_VALUE_PATTERN = /^Q:\s*(.+?)\s*\|\s*A:\s*(.+)$/s;

export function formatQaValue({ question, answer }: QaValue): string {
  return `Q: ${question} | A: ${answer}`;
}

/** The question and answer of a stored Q&A, or null for any other text. */
export function parseQaValue(value: string): QaValue | null {
  const match = value.match(QA_VALUE_PATTERN);
  if (!match) return null;
  return { question: match[1].trim(), answer: match[2].trim() };
}

function isQaValue(value: unknown): value is QaValue {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.question === "string" &&
    typeof candidate.answer === "string" &&
    candidate.question.trim().length > 0 &&
    candidate.answer.trim().length > 0
  );
}

/**
 * A stored Q&A in either format ever written: the current "Q: … | A: …" text
 * or the older JSON `{question, answer}`. Null for anything else.
 */
export function parseStoredQa(value: string): QaValue | null {
  const fromText = parseQaValue(value);
  if (fromText) return fromText;
  try {
    const parsed: unknown = JSON.parse(value);
    return isQaValue(parsed)
      ? { question: parsed.question.trim(), answer: parsed.answer.trim() }
      : null;
  } catch {
    return null;
  }
}
