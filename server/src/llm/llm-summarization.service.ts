import { Injectable, Logger } from "@nestjs/common";

import { JEV_DECISION_KINDS } from "../constants/jev.constants";
import { RATIOS } from "../constants/percentages";
import { PHISHING_THREAD_MESSAGE_PREFIX } from "../constants/phishing.constants";
import { QUERY_LIMITS } from "../constants/query-limits";
import { StructuralError } from "../errors/structural-error";
import { unwrapLinksInText } from "../summarization/link-unwrap";
import {
  PhishingCheckInput,
  PhishingLLMResult,
  PhishingSignals,
  validatePhishingConfidence,
} from "../summarization/phishing-detection.service";
import { convertLocalTimeInZoneToUtc } from "../utils/meeting-time.util";
import { cleanEmailContent } from "./email-content-cleaner";
import { LLMProvider, LLMRequest } from "./llm.types";
import { LLMCoreService } from "./llm-core.service";
import {
  LLM_OP_CHECK_PHISHING_ONLY,
  LLM_OP_CONFIRM_PHISHING,
  LLM_OP_SUMMARIZE_EMAIL,
  LLM_OP_SUMMARIZE_EMAIL_BATCH,
  LLM_OP_SUMMARIZE_EMAIL_WITH_PHISHING,
  type LLMOperation,
} from "./llm-operations";
import {
  coerceSummaryFromLlmField,
  extractPlainSummary,
  tryParseJsonObjectFromLlmResponse,
} from "./llm-summary-utils";
import {
  getPrompt,
  renderPrompt,
  SUMMARY_PROMPT_IDS,
  SUMMARY_TYPES,
  SummaryType,
} from "./prompts";

/** Tells the phishing check what a prepared thread body holds (and what it doesn't). */
const PHISHING_THREAD_CONTEXT_NOTE =
  "This is an email thread. Only the messages other people wrote are shown, newest first: the user's own messages and the text quoted from earlier messages have been removed.";

/** Fields the structured summary prompts return besides the phishing verdict. */
export interface StructuredSummary {
  summary: string;
  sentiment: { score: number; explanation: string } | null;
  actionItems: Array<{ description: string; confidence: number }> | null;
  meetingProposal: {
    hasProposal: boolean;
    proposedTime: string | null;
    proposedTimeText: string | null;
    topic: string | null;
    durationMinutes: number | null;
  } | null;
}

/** Structured summary plus the verdict from the dedicated phishing check. */
export type SummaryWithPhishing = StructuredSummary & {
  /** null: no signs of phishing. undefined: the check failed, so no verdict. */
  phishing: PhishingLLMResult | null | undefined;
};

/**
 * Domain service for LLM-powered email summarization (single + thread + phishing).
 * Extracted from LLMService (Phase 7a, issue #939).
 */
@Injectable()
export class LLMSummarizationService {
  private readonly logger = new Logger(LLMSummarizationService.name);

  constructor(private readonly llmCoreService: LLMCoreService) {}

  private async generateText(
    request: Omit<LLMRequest, "operation">,
    provider?: LLMProvider,
    userId?: string,
    operation?: LLMOperation,
  ): Promise<string> {
    const effectiveRequest = operation ? { ...request, operation } : request;
    // Summarisation runs on the cheapest model by default — AWS Bedrock (Amazon
    // Nova Micro). Bedrock failures fall back to Gemini inside the core service.
    // Callers can still pass an explicit provider to override.
    return this.llmCoreService.generateText(
      effectiveRequest,
      provider ?? LLMProvider.BEDROCK,
      userId,
    );
  }

  // eslint-disable-next-line better-max-params/better-max-params
  async summarizeEmail(
    emailBody: string,
    emailSubject: string,
    summaryType: SummaryType,
    provider?: LLMProvider,
    userId?: string,
    userName: string = "",
  ): Promise<string> {
    const isThread =
      emailBody.includes("[Message") && emailBody.includes("---");

    let promptId: string;
    if (
      summaryType === SUMMARY_TYPES.TLDR ||
      summaryType === SUMMARY_TYPES.SENDER_REQUEST
    ) {
      promptId = SUMMARY_PROMPT_IDS.TLDR;
    } else if (summaryType === SUMMARY_TYPES.BULLET_POINTS) {
      promptId = SUMMARY_PROMPT_IDS.BULLETS;
    } else if (summaryType === SUMMARY_TYPES.ACTION_ITEMS) {
      promptId = SUMMARY_PROMPT_IDS.ACTIONS;
    } else {
      throw new StructuralError(
        `summarizeEmail called with summaryType="custom" — custom emails must use the customPrompt path, not a prompt ID`,
      );
    }

    const promptConfig = getPrompt(promptId);
    if (!promptConfig) {
      const expectedFileName = `${promptId.replace(/_/g, "-")}.md`;
      throw new StructuralError(
        `Prompt template not found: ${promptId}. Expected file: ${expectedFileName} in server/promptfoo/prompts/ directory. Please ensure the prompt template file exists.`,
      );
    }

    const cleanedBody = cleanEmailContent(
      emailBody,
      null,
      QUERY_LIMITS.LLM_BODY_PREVIEW_LENGTH,
    );

    const prompt = renderPrompt(promptConfig.prompt || "", {
      isThread,
      subject: emailSubject,
      body: cleanedBody,
      userName,
    });

    return await this.generateText(
      {
        prompt,
        systemPrompt: promptConfig.systemPrompt || "",
        temperature: RATIOS.HALF,
        maxTokens: QUERY_LIMITS.LLM_MAX_TOKENS_SMALL,
        cacheStaticPrefix: true,
        userId,
      },
      provider,
      userId,
      LLM_OP_SUMMARIZE_EMAIL,
    );
  }

  /**
   * Structured summary (summary, sentiment, action items, meeting proposal)
   * plus a phishing verdict. The verdict comes from the dedicated
   * check-phishing-only prompt, run in parallel — the summary prompt itself no
   * longer carries phishing instructions (PR #2638 split them for quality).
   */
  // eslint-disable-next-line better-max-params/better-max-params
  async summarizeEmailWithPhishingCheck(
    emailBody: string,
    emailSubject: string,
    summaryType: SummaryType,
    phishingInput: PhishingCheckInput,
    provider?: LLMProvider,
    userId?: string,
    isUserSender: boolean = false,
    from: string = "",
    fromName: string = "",
    existingActions: string[] = [],
    userTimezone: string = "UTC",
    userName: string = "",
  ): Promise<SummaryWithPhishing> {
    const isThread =
      emailBody.includes("[Message") && emailBody.includes("---");

    const promptConfig = this.resolveStructuredSummaryPromptConfig(summaryType);

    const cleanedBody = cleanEmailContent(
      emailBody,
      null,
      QUERY_LIMITS.LLM_BODY_PREVIEW_LENGTH,
    );

    const cappedExistingActions = existingActions.slice(
      0,
      QUERY_LIMITS.LLM_EXISTING_ACTIONS_CAP,
    );

    const prompt = renderPrompt(promptConfig.prompt || "", {
      isThread,
      subject: emailSubject,
      body: cleanedBody,
      isUserSender,
      from,
      fromName,
      userName,
      hasExistingActions: cappedExistingActions.length > 0,
      existingActions:
        cappedExistingActions.length > 0
          ? cappedExistingActions.join("\n")
          : "",
      currentDatetime: new Date().toISOString(),
      userTimezone,
    });

    const STRUCTURED_JSON_TOKEN_OVERHEAD = 150;
    // Run the summary and the dedicated phishing check as separate focused
    // prompts (see checkPhishingOnly); the summary's static system block is
    // identical for every call, so it is cached provider-side.
    const [response, phishing] = await Promise.all([
      this.generateText(
        {
          prompt,
          systemPrompt: promptConfig.systemPrompt || "",
          temperature: RATIOS.HALF,
          maxTokens:
            QUERY_LIMITS.LLM_MAX_TOKENS_SMALL + STRUCTURED_JSON_TOKEN_OVERHEAD,
          jsonMode: true,
          cacheStaticPrefix: true,
          userId,
        },
        provider,
        userId,
        LLM_OP_SUMMARIZE_EMAIL_WITH_PHISHING,
      ),
      this.checkAndConfirmPhishing({
        phishingInput,
        emailSubject,
        provider,
        userId,
      }),
    ]);

    return { ...this.parseStructuredSummary(response), phishing };
  }

  /**
   * Parse a `{ summary, sentiment, actionItems, meetingProposal }` JSON response from the LLM.
   */
  parseStructuredSummary(response: string): StructuredSummary {
    try {
      const parsed = tryParseJsonObjectFromLlmResponse(response);
      if (parsed) {
        const summaryText = coerceSummaryFromLlmField(parsed.summary);
        if (summaryText !== null) {
          const sentiment = this.validateSentimentResult(parsed.sentiment);
          const actionItems = this.validateActionItems(parsed.actionItems);
          const meetingProposal = this.validateMeetingProposal(
            parsed.meetingProposal,
          );
          return {
            summary: summaryText,
            sentiment,
            actionItems,
            meetingProposal,
          };
        }
      }
    } catch {
      // fall through to plain-text fallback
    }
    return {
      summary: extractPlainSummary(response),
      sentiment: null,
      actionItems: null,
      meetingProposal: null,
    };
  }

  validateMeetingProposal(value: unknown): {
    hasProposal: boolean;
    proposedTime: string | null;
    proposedTimeText: string | null;
    topic: string | null;
    durationMinutes: number | null;
  } | null {
    if (!value || typeof value !== "object") return null;
    const raw = value as Record<string, unknown>;
    if (typeof raw.hasProposal !== "boolean") return null;

    // Prompts now return `proposedLocalTime` (naive wall-clock, no offset) +
    // `proposedTimezone`. We convert to UTC deterministically here rather than
    // trusting the LLM's timezone math. We also tolerate the legacy
    // `proposedTime` field so any in-flight responses from older deploys still
    // produce a usable result.
    const proposedLocalTime =
      typeof raw.proposedLocalTime === "string" ? raw.proposedLocalTime : null;
    const proposedTimezone =
      typeof raw.proposedTimezone === "string" ? raw.proposedTimezone : null;
    const legacyProposedTime =
      typeof raw.proposedTime === "string" ? raw.proposedTime : null;
    const proposedTime =
      convertLocalTimeInZoneToUtc(proposedLocalTime, proposedTimezone) ??
      legacyProposedTime;

    return {
      hasProposal: raw.hasProposal && proposedTime !== null,
      proposedTime,
      proposedTimeText:
        typeof raw.proposedTimeText === "string" ? raw.proposedTimeText : null,
      topic: typeof raw.topic === "string" ? raw.topic : null,
      durationMinutes:
        typeof raw.durationMinutes === "number" ? raw.durationMinutes : null,
    };
  }

  validateActionItems(
    value: unknown,
  ): Array<{ description: string; confidence: number }> | null {
    if (!Array.isArray(value)) return null;
    const items: Array<{ description: string; confidence: number }> = [];
    for (const item of value) {
      if (
        item &&
        typeof item === "object" &&
        typeof (item as Record<string, unknown>).description === "string" &&
        typeof (item as Record<string, unknown>).confidence === "number"
      ) {
        items.push({
          description: (item as { description: string }).description,
          confidence: Math.max(
            0,
            Math.min(1, (item as { confidence: number }).confidence),
          ),
        });
      }
    }
    return items.length > 0 ? items : [];
  }

  validateSentimentResult(
    value: unknown,
  ): { score: number; explanation: string } | null {
    if (!value || typeof value !== "object") return null;
    const raw = value as Record<string, unknown>;
    if (typeof raw.score !== "number" || typeof raw.explanation !== "string")
      return null;
    const score = Math.max(-1, Math.min(1, raw.score));
    return { score, explanation: raw.explanation };
  }

  /**
   * Summarize an email using a custom user prompt (structured JSON footer);
   * the phishing verdict comes from the dedicated check run alongside it.
   */
  // eslint-disable-next-line better-max-params/better-max-params
  async summarizeCustomPromptWithPhishing(
    emailBody: string,
    emailSubject: string,
    customPrompt: string,
    phishingInput: PhishingCheckInput,
    isThread: boolean,
    totalMessageCount: number,
    provider?: LLMProvider,
    userId?: string,
  ): Promise<SummaryWithPhishing> {
    const STRUCTURED_JSON_TOKEN_OVERHEAD = 300;

    const bodyPreamble = isThread
      ? `Email Thread Subject: ${emailSubject}\n\nThis thread contains ${totalMessageCount} messages. Here are the key messages (first + last few):\n\n${emailBody}\n\n`
      : `Email Subject: ${emailSubject}\n\nEmail Body:\n"""\n${emailBody}\n"""\n\n`;

    const structuredFooter = `---

Return a JSON object (no markdown fences) with exactly these fields:
{
  "summary": "<your answer here>",
  "sentiment": { "score": <number from -1.0 (very negative) to 1.0 (very positive), 0 = neutral>, "explanation": "<one sentence describing the tone>" },
  "actionItems": [{ "description": "<task the recipient needs to do>", "confidence": <0.0-1.0> }]
}

SENTIMENT: Score from -1.0 (very negative/threatening) to 0 (neutral) to 1.0 (very positive/excited).`;

    const fullPrompt = `${bodyPreamble}${customPrompt}\n\n${structuredFooter}`;

    // Dedicated phishing check runs alongside the custom summary — this is the
    // path where a combined prompt over-flagged legitimate newsletters, so the
    // focused check-phishing-only prompt is the only phishing judge.
    const [response, phishing] = await Promise.all([
      this.generateText(
        {
          prompt: fullPrompt,
          systemPrompt:
            "You are a helpful assistant that summarizes email threads according to user instructions.",
          temperature: RATIOS.HALF,
          maxTokens:
            QUERY_LIMITS.LLM_MAX_TOKENS_SMALL + STRUCTURED_JSON_TOKEN_OVERHEAD,
          jsonMode: true,
          userId,
        },
        provider,
        userId,
        LLM_OP_SUMMARIZE_EMAIL_WITH_PHISHING,
      ),
      this.checkAndConfirmPhishing({
        phishingInput,
        emailSubject,
        provider,
        userId,
      }),
    ]);

    return { ...this.parseStructuredSummary(response), phishing };
  }

  /** Resolve the structured summary prompt for a summary type (custom is rejected). */
  private resolveStructuredSummaryPromptConfig(summaryType: SummaryType) {
    let promptId: string;
    if (summaryType === SUMMARY_TYPES.BULLET_POINTS) {
      promptId = SUMMARY_PROMPT_IDS.BULLETS;
    } else if (summaryType === SUMMARY_TYPES.ACTION_ITEMS) {
      promptId = SUMMARY_PROMPT_IDS.ACTIONS;
    } else if (summaryType === SUMMARY_TYPES.CUSTOM) {
      throw new StructuralError(
        `summarizeEmailWithPhishingCheck called with summaryType="${SUMMARY_TYPES.CUSTOM}" — custom prompts must use summarizeCustomPromptWithPhishing()`,
      );
    } else {
      promptId = SUMMARY_PROMPT_IDS.TLDR;
    }
    const promptConfig = getPrompt(promptId);
    if (!promptConfig) {
      const expectedFileName = `${promptId.replace(/_/g, "-")}.md`;
      throw new StructuralError(
        `Prompt template not found: ${promptId}. Expected file: ${expectedFileName} in server/promptfoo/prompts/ directory.`,
      );
    }
    return promptConfig;
  }

  /**
   * Dedicated phishing verdict via a single-job prompt (check-phishing-only.md).
   * Run alongside the summary call so summarisation and phishing detection each
   * get a focused prompt — small models (Nova Micro) follow one-job prompts more
   * reliably than the combined summary+phishing prompt, and this avoids the
   * combined-prompt false positives. Returns null when the model judged the
   * email legitimate, and undefined when the check failed or couldn't be
   * parsed: "no verdict", so a verdict stored earlier is kept, not cleared.
   */
  /**
   * The dedicated phishing check and its confirmation, run alongside a full
   * summary or on their own for mail that doesn't get one (incremental
   * updates, or a check run on demand): null is legitimate, undefined is no
   * verdict. A thread nobody but the user wrote in has nothing to judge.
   */
  async checkAndConfirmPhishing(options: {
    phishingInput: PhishingCheckInput;
    emailSubject: string;
    provider?: LLMProvider;
    userId?: string;
  }): Promise<PhishingLLMResult | null | undefined> {
    const { phishingInput, emailSubject, provider, userId } = options;
    const { emailBody, phishingSignals } = phishingInput;
    if (emailBody === null) return null;
    const verdict = await this.checkPhishingOnly(
      emailBody,
      emailSubject,
      phishingSignals,
      provider,
      userId,
    );
    return this.confirmPhishingVerdict({
      verdict,
      emailBody,
      emailSubject,
      phishingSignals,
      primaryProvider: provider,
      userId,
    });
  }

  async checkPhishingOnly(
    emailBody: string,
    emailSubject: string,
    phishingSignals: PhishingSignals,
    provider?: LLMProvider,
    userId?: string,
  ): Promise<PhishingLLMResult | null | undefined> {
    const deterministic = phishingSignals.deterministicVerdict;
    if (deterministic) {
      // Red flags combined into a verdict the model may not overrule; asking it
      // anyway only risks a clearance (see phishing-red-flags.ts).
      return { is_phishing: true, ...deterministic };
    }
    const outcome = await this.runPhishingOnlyCheck({
      emailBody,
      emailSubject,
      phishingSignals,
      provider,
      userId,
      operation: LLM_OP_CHECK_PHISHING_ONLY,
    });
    return outcome.ok ? outcome.verdict : undefined;
  }

  /**
   * Run the check-phishing-only prompt once on the given provider.
   * `ok: false` means the call itself failed (parse error, network, rate limit)
   * — distinct from `ok: true, verdict: null`, which means the model judged the
   * email clearly legitimate. Confirmation logic needs that distinction: an
   * errored confirmation keeps the primary verdict; a legitimate verdict clears it.
   */
  private async runPhishingOnlyCheck(options: {
    emailBody: string;
    emailSubject: string;
    phishingSignals: PhishingSignals;
    provider: LLMProvider | undefined;
    userId: string | undefined;
    operation:
      typeof LLM_OP_CHECK_PHISHING_ONLY | typeof LLM_OP_CONFIRM_PHISHING;
  }): Promise<{ ok: boolean; verdict: PhishingLLMResult | null }> {
    const {
      emailBody,
      emailSubject,
      phishingSignals,
      provider,
      userId,
      operation,
    } = options;
    const promptConfig = getPrompt(SUMMARY_PROMPT_IDS.CHECK_PHISHING_ONLY);
    if (!promptConfig) {
      this.logger.warn(
        "check-phishing-only prompt missing; skipping dedicated phishing check",
      );
      return { ok: false, verdict: null };
    }

    // A prepared thread is already cleaned message by message; cleaning it
    // again as one email would cut it at the first sign-off ("Thanks,") or
    // separator line, leaving the model only the oldest message.
    const isThread = emailBody.startsWith(PHISHING_THREAD_MESSAGE_PREFIX);
    const unwrappedBody = unwrapLinksInText(emailBody);
    const cleanedBody = isThread
      ? unwrappedBody.slice(0, QUERY_LIMITS.LLM_BODY_PREVIEW_LENGTH)
      : cleanEmailContent(
          unwrappedBody,
          null,
          QUERY_LIMITS.LLM_BODY_PREVIEW_LENGTH,
        );

    const prompt = renderPrompt(promptConfig.prompt || "", {
      subject: emailSubject,
      contextNote: isThread ? PHISHING_THREAD_CONTEXT_NOTE : "",
      body: cleanedBody,
      phishingSignals,
    });

    const PHISHING_ONLY_MAX_TOKENS = 200;
    // Fail-safe: a transient error here (rate limit, network) must NOT fail the
    // whole summary — the caller treats ok: false as "no verdict".
    try {
      const response = await this.generateText(
        {
          prompt,
          systemPrompt: promptConfig.systemPrompt || "",
          temperature: RATIOS.HALF,
          maxTokens: PHISHING_ONLY_MAX_TOKENS,
          jsonMode: true,
          cacheStaticPrefix: true,
          userId,
          // Jev may only clear mail on the primary check; the confirmation
          // stays an independent second opinion from Gemini. Mail with any
          // deterministic red flag is never Jev's to clear.
          ...(operation === LLM_OP_CHECK_PHISHING_ONLY &&
            phishingSignals.redFlags.length === 0 && {
              jevDecision: {
                kind: JEV_DECISION_KINDS.PHISHING_CLEARANCE,
                input: {},
              },
            }),
        },
        provider,
        userId,
        operation,
      );
      const parsed = tryParseJsonObjectFromLlmResponse(response);
      if (!parsed) return { ok: false, verdict: null };
      return {
        ok: true,
        verdict: this.validatePhishingLLMResult(parsed.phishing),
      };
    } catch (error) {
      this.logger.warn(
        `Dedicated phishing check failed; no phishing verdict for this email: ${(error as Error).message}`,
      );
      return { ok: false, verdict: null };
    }
  }

  /**
   * Second-opinion gate for banner-worthy verdicts. The primary phishing check
   * runs on the cheap prod model (Nova Micro), which over-flags legitimate
   * transactional email. Before a medium/high verdict is allowed to show the
   * phishing banner, re-run the same check on Gemini; a Nova false positive is
   * acceptable because Gemini clears it here. Fail-open: if Gemini is not
   * configured (or the confirmation call fails), the primary verdict stands.
   */
  async confirmPhishingVerdict(options: {
    verdict: PhishingLLMResult | null | undefined;
    emailBody: string;
    emailSubject: string;
    phishingSignals: PhishingSignals;
    primaryProvider: LLMProvider | undefined;
    userId?: string;
  }): Promise<PhishingLLMResult | null | undefined> {
    const {
      verdict,
      emailBody,
      emailSubject,
      phishingSignals,
      primaryProvider,
      userId,
    } = options;
    if (!verdict?.is_phishing || verdict.confidence === "low") {
      return verdict;
    }
    if (phishingSignals.deterministicVerdict) {
      // Not a model verdict, so there is no model false positive to undo.
      return verdict;
    }
    if (primaryProvider === LLMProvider.GEMINI) {
      // The primary check already ran on the confirmation model.
      return verdict;
    }
    if (
      !this.llmCoreService.getAvailableProviders().includes(LLMProvider.GEMINI)
    ) {
      return verdict;
    }

    const confirmation = await this.runPhishingOnlyCheck({
      emailBody,
      emailSubject,
      phishingSignals,
      provider: LLMProvider.GEMINI,
      userId,
      operation: LLM_OP_CONFIRM_PHISHING,
    });
    if (!confirmation.ok) {
      return verdict;
    }
    if (!confirmation.verdict?.is_phishing) {
      this.logger.log(
        `Phishing verdict cleared by confirmation model (primary said ${verdict.confidence}: ${verdict.reason})`,
      );
    }
    return confirmation.verdict;
  }

  validatePhishingLLMResult(value: unknown): PhishingLLMResult | null {
    if (!value || typeof value !== "object") return null;
    const raw = value as Record<string, unknown>;
    const confidence = validatePhishingConfidence(raw.confidence);
    if (
      typeof raw.is_phishing !== "boolean" ||
      !confidence ||
      typeof raw.reason !== "string"
    ) {
      return null;
    }
    return { is_phishing: raw.is_phishing, confidence, reason: raw.reason };
  }

  // ─── Thread summarization ────────────────────────────────────────────────

  private async summarizeSingleThread(
    thread: { index: number; subject: string; body: string },
    provider: LLMProvider | undefined,
    userId: string | undefined,
    customInstructions: string | undefined,
  ): Promise<Map<number, string>> {
    try {
      let summary: string;
      if (customInstructions) {
        const cleanedBody = cleanEmailContent(
          thread.body,
          null,
          QUERY_LIMITS.LLM_BODY_PREVIEW_LENGTH,
        );
        const prompt = `Thread Subject: ${thread.subject}\n\nThread Content:\n${cleanedBody}\n\n${customInstructions}`;
        summary = extractPlainSummary(
          await this.generateText(
            {
              prompt,
              systemPrompt:
                "You are a helpful assistant that summarizes email threads according to user instructions.",
              temperature: RATIOS.HALF,
              maxTokens: QUERY_LIMITS.LLM_MAX_TOKENS_SMALL,
              userId,
            },
            provider,
            userId,
            LLM_OP_SUMMARIZE_EMAIL,
          ),
        );
      } else {
        summary = await this.summarizeEmail(
          thread.body,
          thread.subject,
          SUMMARY_TYPES.TLDR,
          provider,
          userId,
        );
      }
      const result = new Map<number, string>();
      result.set(thread.index, summary);
      return result;
    } catch (error) {
      this.logger.error(`Failed to summarize single thread: ${error}`);
      return new Map();
    }
  }

  private async summarizeThreadsFallback(
    threads: Array<{ index: number; subject: string; body: string }>,
    provider: LLMProvider | undefined,
    userId: string | undefined,
  ): Promise<Map<number, string>> {
    const result = new Map<number, string>();
    for (const thread of threads) {
      try {
        const summary = await this.summarizeEmail(
          thread.body,
          thread.subject,
          SUMMARY_TYPES.TLDR,
          provider,
          userId,
        );
        result.set(thread.index, summary);
      } catch (error) {
        this.logger.warn(
          `Failed to summarize thread ${thread.index}: ${error}`,
        );
      }
    }
    return result;
  }

  private parseBatchSummaryResponse(
    response: string,
    threadsForPrompt: Array<{ index: number }>,
  ): Map<number, string> | null {
    let jsonStr: string | null = null;
    const directMatch = response.match(/\{[\s\S]*\}/);
    if (directMatch) jsonStr = directMatch[0];
    if (!jsonStr) {
      const codeBlockMatch = response.match(
        /```(?:json)?\s*(\{[\s\S]*?\})\s*```/,
      );
      if (codeBlockMatch?.[1]) jsonStr = codeBlockMatch[1];
    }
    if (!jsonStr) {
      this.logger.error("Failed to find JSON in batch summarization response");
      return null;
    }
    try {
      const summaries = JSON.parse(jsonStr);
      if (typeof summaries !== "object" || Array.isArray(summaries))
        throw new Error("Response is not a JSON object");
      const result = new Map<number, string>();
      threadsForPrompt.forEach((thread) => {
        const summary =
          summaries[thread.index] || summaries[String(thread.index)];
        if (
          summary &&
          typeof summary === "string" &&
          summary.trim().length > 0
        ) {
          result.set(thread.index, summary.trim());
        } else {
          this.logger.warn(
            `Missing summary for thread index ${thread.index} in batch response`,
          );
        }
      });
      return result;
    } catch (parseError) {
      this.logger.error(
        "Failed to parse JSON from batch summarization response:",
        parseError,
      );
      return null;
    }
  }

  async summarizeThreads(
    threads: Array<{
      index: number;
      subject: string;
      body: string;
      isThread: boolean;
      messageCount?: number;
    }>,
    provider?: LLMProvider,
    userId?: string,
    customInstructions?: string,
    emailIds?: string[],
  ): Promise<Map<number, string>> {
    if (threads.length === 0) return new Map();
    if (threads.length === 1) {
      return this.summarizeSingleThread(
        threads[0],
        provider,
        userId,
        customInstructions,
      );
    }

    const promptConfig = getPrompt(SUMMARY_PROMPT_IDS.BATCH);
    if (!promptConfig) {
      this.logger.error(
        "summarize_email_batch prompt not found - falling back to individual calls",
      );
      return this.summarizeThreadsFallback(threads, provider, userId);
    }

    const threadsForPrompt = threads.map((thread) => ({
      index: thread.index,
      subject: thread.subject,
      body: cleanEmailContent(
        thread.body,
        null,
        QUERY_LIMITS.LLM_MAX_TOKENS_LARGE,
      ),
      isThread: thread.isThread,
      messageCount: thread.messageCount || 1,
    }));

    const prompt = renderPrompt(promptConfig.prompt || "", {
      emails: threadsForPrompt,
      customInstructions: customInstructions || null,
    });

    try {
      const response = await this.generateText(
        {
          prompt,
          systemPrompt: promptConfig.systemPrompt || "",
          temperature: RATIOS.HALF,
          maxTokens: Math.min(
            QUERY_LIMITS.LLM_BODY_PREVIEW_LENGTH * 2,
            threads.length * QUERY_LIMITS.LLM_MAX_TOKENS_VERY_SMALL +
              QUERY_LIMITS.LLM_MAX_TOKENS_EXPLANATION,
          ),
          jsonMode: true,
          userId,
          metadata: emailIds?.length ? { emailIds } : undefined,
        },
        provider,
        userId,
        LLM_OP_SUMMARIZE_EMAIL_BATCH,
      );

      const result = this.parseBatchSummaryResponse(response, threadsForPrompt);
      if (result) {
        this.logger.log(
          `Thread summarization complete: ${result.size}/${threads.length} summaries generated`,
        );
        return result;
      }
    } catch (error) {
      this.logger.error("Batch summarization failed", error);
    }
    return new Map();
  }
}
