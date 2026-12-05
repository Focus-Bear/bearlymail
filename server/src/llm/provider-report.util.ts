import type { AiDecisionProvider } from "../constants/ai-decision-provider.constants";
import type { LLMRequest } from "./llm.types";

/**
 * Tells the caller which engine answered (see `LLMRequest.onProviderResolved`)
 * and passes the answer through. Each generator reports itself, so internal
 * hops — the Gemini billing circuit routing to OpenAI, the outer provider
 * fallback — name the engine that actually produced the text, not the one that
 * was requested.
 */
export function reportProvider(
  request: LLMRequest,
  provider: AiDecisionProvider,
  answer: string,
): string {
  request.onProviderResolved?.(provider);
  return answer;
}

/**
 * A copy of `request` that also remembers which engine answered it, for
 * callers that need the provider after the call (still reported to the
 * original `onProviderResolved`).
 */
export function trackResolvedProvider(request: LLMRequest): {
  request: LLMRequest;
  resolvedProvider: () => AiDecisionProvider | null;
} {
  let resolved: AiDecisionProvider | null = null;
  return {
    request: {
      ...request,
      onProviderResolved: (provider) => {
        resolved = provider;
        request.onProviderResolved?.(provider);
      },
    },
    resolvedProvider: () => resolved,
  };
}
