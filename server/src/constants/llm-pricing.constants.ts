import { JEV } from "./jev.constants";

/**
 * USD prices per million tokens for the LLM models we call, used to turn raw
 * token counts into cost estimates on the admin Token Usage dashboard and in
 * the daily `ai_cost_snapshot` PostHog event.
 *
 * Lookup normalises the logged model id first (normaliseModelId: Bedrock
 * inference-profile/ARN, `models/` and vendor prefixes; dated or `-latest`
 * suffixes), then matches by provider + longest model-name prefix that ends on
 * a separator, so "gemini-3.1-flash" never swallows "gemini-3.1-flash-lite" and
 * "gpt-5" never prices an unlisted "gpt-5.5". Order within a provider does not
 * matter.
 *
 * Prices are list on-demand rates (no caching/batch discounts), so estimates
 * are an upper bound. Update when providers reprice; unknown models return
 * null rather than a wrong number and are reported by name (TokenUsageService
 * warns once per model; the daily snapshot lists them).
 *
 * Sources, checked 2026-12-11:
 * - Gemini: aistudio.google.com/docs/pricing (ai.google.dev/gemini-api/docs/pricing redirects there)
 * - OpenAI: developers.openai.com/api/docs/pricing
 * - Anthropic: platform.claude.com/docs/en/about-claude/pricing
 * - Bedrock Nova: AWS Price List API, AmazonBedrock offer for ap-southeast-2
 *   (aws.amazon.com/bedrock/pricing renders the same figures client-side)
 * - TypeSafe Jev: docs.typesafe.ai/models (checked October 2026)
 */
export interface ModelPricing {
  /** USD per 1M prompt (input) tokens. */
  inputPerMillion: number;
  /** USD per 1M completion (output) tokens; thinking tokens bill as output. */
  outputPerMillion: number;
}

const TOKENS_PER_MILLION = 1_000_000;

/** provider (lowercase) → lowercase model-name prefix → price. */
export const LLM_MODEL_PRICING: Record<string, Record<string, ModelPricing>> = {
  gemini: {
    "gemini-3.1-flash-lite": { inputPerMillion: 0.25, outputPerMillion: 1.5 },
    "gemini-3.1-flash": { inputPerMillion: 0.5, outputPerMillion: 3.0 },
    "gemini-3-flash": { inputPerMillion: 0.5, outputPerMillion: 3.0 },
    // No longer on the pricing page; last published rate.
    "gemini-3.5-flash": { inputPerMillion: 1.5, outputPerMillion: 9.0 },
    // Needs its own entry: without it, longest-prefix matching would price it
    // as gemini-3.5-flash (5x too high). Successor to 3.1-flash-lite, which
    // Google shuts down on 2027-05-07.
    "gemini-3.5-flash-lite": { inputPerMillion: 0.3, outputPerMillion: 2.5 },
    // Launch pricing through 2026-12-31; Google doubles both to $1.50 / $7.50
    // from 2027-01-01.
    "gemini-3.6-flash": { inputPerMillion: 0.75, outputPerMillion: 3.75 },
    "gemini-3.8-flash": { inputPerMillion: 0.75, outputPerMillion: 3.75 },
    // Self-host defaults (.env.selfhost.example). 2.5-flash and 2.0-flash are
    // no longer on the pricing page; last published rates.
    "gemini-2.5-flash": { inputPerMillion: 0.3, outputPerMillion: 2.5 },
    "gemini-2.5-flash-lite": { inputPerMillion: 0.1, outputPerMillion: 0.4 },
    "gemini-2.0-flash": { inputPerMillion: 0.1, outputPerMillion: 0.4 },
  },
  openai: {
    "gpt-5.4-nano": { inputPerMillion: 0.2, outputPerMillion: 1.25 },
    "gpt-5.4-mini": { inputPerMillion: 0.75, outputPerMillion: 4.5 },
    "gpt-5.4": { inputPerMillion: 2.5, outputPerMillion: 15.0 },
    "gpt-5-nano": { inputPerMillion: 0.05, outputPerMillion: 0.4 },
    "gpt-5-mini": { inputPerMillion: 0.25, outputPerMillion: 2.0 },
    "gpt-5": { inputPerMillion: 1.25, outputPerMillion: 10.0 },
    "gpt-4.1-mini": { inputPerMillion: 0.4, outputPerMillion: 1.6 },
    "gpt-4.1": { inputPerMillion: 2.0, outputPerMillion: 8.0 },
    "gpt-4o-mini": { inputPerMillion: 0.15, outputPerMillion: 0.6 },
    "gpt-4o": { inputPerMillion: 2.5, outputPerMillion: 10.0 },
    o3: { inputPerMillion: 2.0, outputPerMillion: 8.0 },
    // No longer on the pricing page; last published rate.
    o1: { inputPerMillion: 15.0, outputPerMillion: 60.0 },
    // Embeddings (EmbeddingService) have no output tokens.
    "text-embedding-3-small": { inputPerMillion: 0.02, outputPerMillion: 0 },
    "text-embedding-3-large": { inputPerMillion: 0.13, outputPerMillion: 0 },
    "text-embedding-ada-002": { inputPerMillion: 0.1, outputPerMillion: 0 },
  },
  // Sydney (ap-southeast-2) rates: production calls Nova from Sydney through
  // the APAC cross-region inference profile, billed at the source region's
  // price.
  bedrock: {
    "amazon.nova-micro": { inputPerMillion: 0.037, outputPerMillion: 0.148 },
    "amazon.nova-lite": { inputPerMillion: 0.063, outputPerMillion: 0.252 },
    "amazon.nova-pro": { inputPerMillion: 0.84, outputPerMillion: 3.36 },
  },
  anthropic: {
    // Sonnet 4, 4.5 and 4.6 share a price.
    "claude-sonnet-4": { inputPerMillion: 3.0, outputPerMillion: 15.0 },
    "claude-sonnet-5": { inputPerMillion: 2.0, outputPerMillion: 10.0 },
    "claude-haiku-4": { inputPerMillion: 1.0, outputPerMillion: 5.0 },
    // Prompts up to 100K tokens; longer prompts cost 5x.
    "claude-haiku-5-5": { inputPerMillion: 0.1, outputPerMillion: 0.5 },
    // Retired; last published rate. Only used to validate a user's own key.
    "claude-haiku-3-5": { inputPerMillion: 0.8, outputPerMillion: 4.0 },
    // Opus 4 and 4.1 cost 3x Opus 4.5 and later.
    "claude-opus-4": { inputPerMillion: 15.0, outputPerMillion: 75.0 },
    "claude-opus-4-5": { inputPerMillion: 5.0, outputPerMillion: 25.0 },
    "claude-opus-4-6": { inputPerMillion: 5.0, outputPerMillion: 25.0 },
    "claude-opus-4-7": { inputPerMillion: 5.0, outputPerMillion: 25.0 },
    "claude-opus-4-8": { inputPerMillion: 5.0, outputPerMillion: 25.0 },
    "claude-opus-5": { inputPerMillion: 5.0, outputPerMillion: 25.0 },
    "claude-opus-5-5": { inputPerMillion: 4.0, outputPerMillion: 20.0 },
  },
  // TypeSafe AI's Jev bills input tokens only; output tokens are free. Same
  // standard price for jev-1.13.0, jev-1.14.0 and jev-1.16.0 (1.16's
  // half-price launch rate ends 2026-12-31).
  [JEV.PROVIDER]: {
    "jev-": { inputPerMillion: 0.042, outputPerMillion: 0 },
  },
  // The locally installed Claude Code CLI has no per-token API charge.
  "claude-cli": {
    "": { inputPerMillion: 0, outputPerMillion: 0 },
  },
};

/**
 * Everything up to the last "/": Gemini's `models/x`, Vertex's
 * `publishers/google/models/x`, vendor-qualified `openai/x`, and Bedrock ARNs
 * (`arn:aws:bedrock:<region>:<account>:inference-profile/<id>`).
 */
const PATH_PREFIX = /^.*\//;
/**
 * Bedrock cross-region inference profiles prefix the model id with a
 * geography ("apac.amazon.nova-micro-v1:0"). Only stripped when a
 * `vendor.model` id follows it.
 */
const BEDROCK_GEO_PREFIX =
  /^(?:global|us-gov|us|eu|apac|au|jp|ca)\.(?=[a-z0-9-]+\.)/;
/**
 * Release-date and alias suffixes that never change the price:
 * "-2025-04-14", "-20250514", "@20250514", "-latest".
 */
const DATE_OR_ALIAS_SUFFIX = /(?:[-@]\d{4}-?\d{2}-?\d{2}|-latest)$/;
/** Characters that may follow a pricing key inside a longer model id. */
const MODEL_ID_SEPARATOR = /[-:@_]/;

/**
 * Canonical form of a logged model id for price lookup: lowercase, with
 * path/ARN/inference-profile prefixes and date/alias suffixes removed.
 */
export function normaliseModelId(model: string | null | undefined): string {
  return (model ?? "")
    .trim()
    .toLowerCase()
    .replace(PATH_PREFIX, "")
    .replace(BEDROCK_GEO_PREFIX, "")
    .replace(DATE_OR_ALIAS_SUFFIX, "");
}

/**
 * True when `key` is a whole-word prefix of `modelId`: the id ends there or
 * continues with a separator. "." is not a separator, so "gpt-5" can't price
 * an unlisted "gpt-5.5". Keys that end in a separator (or are empty) are
 * already bounded.
 */
function isBoundedPrefix(modelId: string, key: string): boolean {
  if (!modelId.startsWith(key)) return false;
  if (key === "" || MODEL_ID_SEPARATOR.test(key.slice(-1))) return true;
  const next = modelId.charAt(key.length);
  return next === "" || MODEL_ID_SEPARATOR.test(next);
}

/** The price entry for a provider/model, or null when it has none. */
export function resolveModelPricing(
  provider: string,
  model: string,
): ModelPricing | null {
  const providerPricing = LLM_MODEL_PRICING[provider?.toLowerCase() ?? ""];
  if (!providerPricing) {
    return null;
  }
  const modelId = normaliseModelId(model);
  const longestKey = Object.keys(providerPricing)
    .filter((key) => isBoundedPrefix(modelId, key))
    .sort((first, second) => second.length - first.length)[0];
  return longestKey === undefined ? null : providerPricing[longestKey];
}

/** Whether a provider/model has a price, i.e. its calls count towards cost. */
export function isModelPriced(provider: string, model: string): boolean {
  return resolveModelPricing(provider, model) !== null;
}

/**
 * Estimated USD cost of a call (or an aggregate of calls) for a given
 * provider/model. Returns null when the model has no pricing entry, so the UI
 * can show "unknown" instead of silently under-counting.
 */
export function estimateCostUsd(
  provider: string,
  model: string,
  promptTokens: number,
  completionTokens: number,
): number | null {
  const pricing = resolveModelPricing(provider, model);
  if (!pricing) {
    return null;
  }
  return (
    (promptTokens * pricing.inputPerMillion) / TOKENS_PER_MILLION +
    (completionTokens * pricing.outputPerMillion) / TOKENS_PER_MILLION
  );
}
