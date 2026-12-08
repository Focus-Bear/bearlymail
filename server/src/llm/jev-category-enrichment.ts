import { RATIOS } from "../constants/percentages";
import { QUERY_LIMITS } from "../constants/query-limits";
import type { LoggerPort } from "../shared/email-intelligence/ports";
import { rewriteCategoryNumberReferences } from "../utils/category-number.util";
import { LLMProvider } from "./llm.types";
import type {
  CategoriseFromSummaryParams,
  CategoryModelClient,
  ProtoCategorySuggestion,
} from "./llm-categorise-summary";
import { LLM_OP_SUGGEST_PROTO_CATEGORY } from "./llm-operations";
import { getPrompt, renderPrompt, UTILITY_PROMPT_IDS } from "./prompts";

export const OTHER_REVIEW_OUTCOMES = {
  EXISTING_CATEGORY: "existing_category",
  NEW_CATEGORY: "new_category",
  STAYS_OTHER: "stays_other",
} as const;

/** What the second look at an "Other" verdict decided. */
export type OtherVerdictReview =
  | {
      outcome: typeof OTHER_REVIEW_OUTCOMES.EXISTING_CATEGORY;
      categoryNumber: number;
      categoryName: string;
      reasoning: string;
    }
  | {
      outcome: typeof OTHER_REVIEW_OUTCOMES.NEW_CATEGORY;
      suggestion: ProtoCategorySuggestion;
    }
  | { outcome: typeof OTHER_REVIEW_OUTCOMES.STAYS_OTHER };

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function parseJsonResult(response: string): Record<string, unknown> | null {
  const parsed: unknown = JSON.parse(
    response
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, ""),
  );
  if (!isRecord(parsed)) return null;
  return isRecord(parsed.result) ? parsed.result : parsed;
}

function withCategoryNames(
  text: string,
  params: CategoriseFromSummaryParams,
): string {
  return rewriteCategoryNumberReferences(
    text,
    params.categories.map((category) => category.name),
  );
}

function toExistingCategory(
  result: Record<string, unknown>,
  params: CategoriseFromSummaryParams,
): OtherVerdictReview | null {
  const categoryNumber = Number(result.existingCategoryNumber);
  const category = Number.isInteger(categoryNumber)
    ? params.categories[categoryNumber - 1]
    : undefined;
  if (!category) return null;
  const reasoning = isNonEmptyString(result.reasoning)
    ? withCategoryNames(result.reasoning, params)
    : `On a second look, "${category.name}" covers this email.`;
  return {
    outcome: OTHER_REVIEW_OUTCOMES.EXISTING_CATEGORY,
    categoryNumber,
    categoryName: category.name,
    reasoning,
  };
}

function toNewCategory(
  result: Record<string, unknown>,
  params: CategoriseFromSummaryParams,
): OtherVerdictReview | null {
  const suggestion = result.protoCategorySuggestion;
  if (
    !isRecord(suggestion) ||
    !isNonEmptyString(suggestion.name) ||
    !isNonEmptyString(suggestion.description) ||
    !isNonEmptyString(suggestion.reasoning)
  )
    return null;
  return {
    outcome: OTHER_REVIEW_OUTCOMES.NEW_CATEGORY,
    suggestion: {
      name: suggestion.name,
      description: suggestion.description,
      reasoning: withCategoryNames(suggestion.reasoning, params),
    },
  };
}

/** Only an explicit null suggestion means "leave it in Other"; anything else is unreadable. */
function toStaysOther(
  result: Record<string, unknown>,
): OtherVerdictReview | null {
  return result.protoCategorySuggestion === null
    ? { outcome: OTHER_REVIEW_OUTCOMES.STAYS_OTHER }
    : null;
}

/**
 * Second look at an "Other" verdict before a new category is proposed: the
 * model may instead point at an existing category that covers the email, or
 * leave a one-off (a test message, an empty note) in Other. Only recurring
 * mail that nothing covers gets a new-category suggestion. Returns null when
 * the review is unavailable or unreadable, so the caller keeps its verdict.
 */
export async function reviewOtherVerdict(
  client: CategoryModelClient,
  logger: Pick<LoggerPort, "warn">,
  params: CategoriseFromSummaryParams,
): Promise<OtherVerdictReview | null> {
  const config = getPrompt(UTILITY_PROMPT_IDS.SUGGEST_PROTO_CATEGORY);
  if (!config) return null;
  try {
    const response = await client.generateText(
      {
        prompt: renderPrompt(config.prompt, {
          ...params,
          categoryCount: params.categories.length,
          categories: params.categories
            .map(
              (category, index) =>
                `${index + 1}. ${category.name}${category.description ? ` — ${category.description}` : ""}`,
            )
            .join("\n"),
        }),
        systemPrompt: config.systemPrompt,
        temperature: RATIOS.THIRTY_PERCENT,
        maxTokens: QUERY_LIMITS.LLM_MAX_TOKENS_MEDIUM,
        jsonMode: true,
        userId: params.userId,
        operation: LLM_OP_SUGGEST_PROTO_CATEGORY,
      },
      LLMProvider.GEMINI,
      params.userId,
    );
    const result = parseJsonResult(response);
    if (!result) return null;
    return (
      toExistingCategory(result, params) ??
      toNewCategory(result, params) ??
      toStaysOther(result)
    );
  } catch {
    logger.warn("Second look at Other unavailable; preserving Other verdict");
    return null;
  }
}
