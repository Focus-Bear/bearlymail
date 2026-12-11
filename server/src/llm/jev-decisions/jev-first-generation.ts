import type { LoggerPort } from "../../shared/email-intelligence/ports";
import type { LLMRequest } from "../llm.types";
import { LLM_OP_JEV_DECISION_AUDIT } from "../llm-operations";
import { trackResolvedProvider } from "../provider-report.util";
import type { JevDecisionAttempt } from "./jev-decision-client";

/** Generates the fallback answer for a request, without Jev. */
export type JevFallbackGenerator = (request: LLMRequest) => Promise<string>;

export interface JevFirstOptions {
  /**
   * False for a user on their own AI account: BearlyMail's accuracy audit
   * must never spend their key.
   */
  isAuditAllowed: boolean;
}

/**
 * For a sampled accepted Jev decision, runs the fallback Jev's declined
 * answers get and shadow-logs whether it agreed. Fire-and-forget: the caller
 * already has Jev's answer, so the audit reports no provider to it, and a
 * failure is only logged, content-free (provider errors may hold email data).
 */
function auditAcceptedAnswer(
  logger: Pick<LoggerPort, "warn">,
  attempt: JevDecisionAttempt,
  request: LLMRequest,
  generateFallback: JevFallbackGenerator,
): void {
  const tracked = trackResolvedProvider({
    ...request,
    operation: LLM_OP_JEV_DECISION_AUDIT,
    jevDecision: undefined,
    onProviderResolved: undefined,
  });
  generateFallback(tracked.request)
    .then((fallbackText) =>
      attempt.compareWithFallback(fallbackText, tracked.resolvedProvider()),
    )
    .catch(() => {
      logger.warn("Jev accepted-decision audit failed; Jev's answer stands");
    });
}

/**
 * Jev's answer when it was accepted (auditing a sample in the background),
 * otherwise the fallback's, shadow-logged against Jev's below-threshold one.
 */
export async function generateJevFirst(
  logger: Pick<LoggerPort, "warn">,
  attempt: JevDecisionAttempt,
  request: LLMRequest,
  generateFallback: JevFallbackGenerator,
  { isAuditAllowed }: JevFirstOptions,
): Promise<string> {
  if (attempt.output !== null) {
    if (attempt.isAuditSampled && isAuditAllowed)
      auditAcceptedAnswer(logger, attempt, request, generateFallback);
    return attempt.output;
  }
  const tracked = trackResolvedProvider(request);
  const fallbackText = await generateFallback(tracked.request);
  attempt.compareWithFallback(fallbackText, tracked.resolvedProvider());
  return fallbackText;
}
