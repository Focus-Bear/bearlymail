import { MILLISECONDS } from "../constants/time-constants";
import { Email } from "../database/entities/email.entity";
import type { LLMService } from "../llm/llm.service";
import { logError } from "../utils/logger";
import {
  PhishingLLMResult,
  PhishingSignal,
  StoredPhishingVerdict,
  toStoredPhishingVerdict,
} from "./phishing-detection.service";
import { buildPhishingCheckInput } from "./phishing-thread-input";
import { buildPhishingCacheKey } from "./summarization.helpers";
import type { PhishingCheckResult } from "./summarization.types";

/** Recent verdicts by sender + subject, shared with the full summary path. */
export type PhishingVerdictCache = Map<
  string,
  { signal: PhishingSignal | null; expiresAt: number }
>;

/** A model verdict as the signal the app stores; null when the model cleared the email. */
export function toPhishingSignal(
  llmPhishing: PhishingLLMResult | null | undefined,
): PhishingSignal | null {
  if (!llmPhishing || !llmPhishing.is_phishing) return null;
  return { confidence: llmPhishing.confidence, reason: llmPhishing.reason };
}

/** The result fields a summary job stores for a phishing-only check. */
export function toPhishingResultFields(
  result: PhishingCheckResult,
): StoredPhishingVerdict & { phishingVerdictMissing: boolean } {
  return {
    ...toStoredPhishingVerdict(result.phishingSignal),
    phishingVerdictMissing: result.phishingVerdictMissing,
  };
}

/**
 * The phishing check alone for one email, for mail that doesn't get a full
 * summary: the incremental summary path, and emails summarised before the
 * verdict was stored. Uses the same thread input, cache and confirmation as
 * the full path, so it judges what others wrote in the thread — never the
 * user's own new message. A failed check is no verdict, never "safe".
 */
export async function runPhishingOnlyCheck(
  llmService: Pick<LLMService, "checkAndConfirmPhishing">,
  cache: PhishingVerdictCache,
  options: {
    userId: string;
    userEmail: string;
    email: Email;
    loadThreadEmails: () => Promise<Email[]>;
  },
): Promise<PhishingCheckResult> {
  const { userId, userEmail, email, loadThreadEmails } = options;
  const cacheKey = buildPhishingCacheKey(email.from, email.subject);
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { phishingSignal: cached.signal, phishingVerdictMissing: false };
  }
  try {
    const verdict = await llmService.checkAndConfirmPhishing({
      phishingInput: buildPhishingCheckInput(
        await loadThreadEmails(),
        userEmail,
      ),
      emailSubject: email.subject || "",
      userId,
    });
    if (verdict === undefined) {
      return { phishingSignal: null, phishingVerdictMissing: true };
    }
    const phishingSignal = toPhishingSignal(verdict);
    cache.set(cacheKey, {
      signal: phishingSignal,
      expiresAt: Date.now() + MILLISECONDS.HOUR,
    });
    return { phishingSignal, phishingVerdictMissing: false };
  } catch (error) {
    logError(
      "Phishing-only check failed",
      error instanceof Error ? error : new Error(String(error)),
    );
    return { phishingSignal: null, phishingVerdictMissing: true };
  }
}
