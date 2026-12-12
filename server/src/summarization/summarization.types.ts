/**
 * Shared types for SummarizationService.
 * Extracted to keep summarization.service.ts under the 800-line limit.
 */

import { SummarizationRule as SummarizationRuleEntity } from "../database/entities/summarization-rule.entity";
import { LLMProvider } from "../llm/llm.service";
import { SummaryType } from "../llm/prompts";
import { PhishingSignal } from "./phishing-detection.service";

export interface ThreadData {
  emailId: string;
  email: {
    body: string;
    subject?: string;
    from?: string;
    fromName?: string;
    threadId: string;
    receivedAt: Date | string;
  };
  threadText: string;
  isThread: boolean;
  messageCount: number;
  matchedRule: SummarizationRuleEntity | null;
}

export interface SummarizationRule {
  type: SummaryType;
  customPrompt?: string;
  provider?: LLMProvider;
  /**
   * For custom-rule summaries, the rule's id — used only to persist the
   * selector value (`custom-<ruleId>`) so the detail view can re-select the
   * same custom rule on reload. Not needed for built-in types.
   */
  ruleId?: string;
}

export interface EmailWithHtmlBody {
  body: string;
  htmlBody?: string;
  subject?: string;
  from?: string;
  fromName?: string;
  threadId?: string;
  receivedAt?: Date | string;
}

/** A phishing check run on its own, without a summary. */
export interface PhishingCheckResult {
  phishingSignal: PhishingSignal | null;
  /** True when the check gave no verdict: nothing should be stored. */
  phishingVerdictMissing: boolean;
}

/** Shared return type for summarize-with-phishing operations. */
export interface SummarizeWithPhishingResult {
  summary: string;
  phishingSignal: PhishingSignal | null;
  /**
   * True when this analysis gave no phishing verdict at all (the model left the
   * answer out, or failed and the rules found nothing). Then `phishingSignal`
   * is null but means "no opinion", and any stored verdict is kept.
   */
  phishingVerdictMissing?: boolean;
  sentimentScore: number | null;
  sentimentExplanation: string | null;
  actionItems: Array<{ description: string; confidence: number }> | null;
  meetingProposal: {
    hasProposal: boolean;
    proposedTime: string | null;
    proposedTimeText: string | null;
    topic: string | null;
    durationMinutes: number | null;
  } | null;
}

/**
 * Admin-only debug info describing exactly which emails were fed to the LLM
 * for a summary. Surfaced beneath the summary card so we can see whether the
 * most-recent thread messages were actually included.
 */
export interface SummaryDebugInfo {
  /** Provider thread ID the summary was built from. */
  threadId: string;
  /** Total emails in the thread (before any first+last-N trimming). */
  totalThreadEmails: number;
  /** IDs of the emails actually included in the LLM prompt, in order. */
  usedEmailIds: string[];
  /** Per-message detail for the included emails (sender + receivedAt for context). */
  usedMessages: Array<{ id: string; from: string; receivedAt: string }>;
}

/**
 * Extended result returned by `summarizeEmailWithPhishing` (the public entry
 * point). Includes the provider thread ID and DB thread FK so callers can
 * invoke `persistSummaryForThread` without an extra round-trip to the DB.
 */
export interface SummarizeWithPhishingResultFull extends SummarizeWithPhishingResult {
  /** Provider thread ID (e.g. Gmail thread ID). */
  threadId: string;
  /** FK to email_threads table. Null when the thread record has not yet been created. */
  emailThreadId: string | null;
  /** Which emails were used to build this summary (admin debug). */
  summaryDebug: SummaryDebugInfo;
}
