/**
 * Phishing detection service.
 *
 * Analyses an email for common phishing indicators:
 *  1. Domain mismatch – the sender's domain does not match domains linked in the body
 *  2. Suspicious body content – urgent language, credential harvesting phrases, etc.
 *
 * Primary API:
 *  - extractPhishingSignals(): structured signal extraction for LLM context injection,
 *    plus the deterministic pre-check verdict from phishing-red-flags.ts
 *
 * Deprecated (signals only, NOT verdicts):
 *  - detectPhishingSignal(): keyword-only heuristic — kept for reference/testing only.
 *    This function is NO LONGER used as a fallback verdict path. If the LLM fails,
 *    the phishing result is null (fail-safe). Keyword signals feed the LLM prompt only.
 */

import { PHISHING_CONFIDENCE } from "../constants/domain-types";
import {
  MULTI_PART_SUFFIX_LABELS,
  PhishingRedFlag,
} from "../constants/phishing.constants";
import {
  formatSenderAuthResults,
  SenderAuthResults,
} from "../utils/authentication-results.util";
import {
  destinationHostOf,
  findLinkWrapperServices,
  URL_IN_TEXT_PATTERN,
} from "./link-unwrap";
import {
  assessPhishingRedFlags,
  formatLinkTextMismatch,
} from "./phishing-red-flags";

export type PhishingConfidence = "low" | "medium" | "high";

export interface PhishingSignal {
  /** How confident we are that this is a phishing attempt */
  confidence: PhishingConfidence;
  /** Human-readable reason shown in the UI */
  reason: string;
}

/**
 * Structured keyword/domain signals extracted from an email.
 * These are passed as context to the LLM summarisation prompt so the LLM
 * can make a more informed phishing verdict. The LLM always decides — these
 * signals do NOT gate whether LLM analysis runs.
 */
export interface PhishingSignals {
  /** True when the sender domain doesn't match any linked domain in the body */
  hasDomainMismatch: boolean;
  /** The domain extracted from the sender's "from" address, or null if unparseable */
  senderDomain: string | null;
  /** All unique hostnames body URLs open, after unwrapping link wrappers */
  linkedDomains: string[];
  /** Mail-security gateways and redirectors the links were wrapped by */
  linkWrappers: string[];
  /** Which suspicious keyword patterns were matched (human-readable labels) */
  suspiciousKeywords: string[];
  /** Raw numeric score (for logging/debugging only — NOT used as a gate) */
  rawScore: number;
  /** Sender display name ("" when absent) — compared against the sender domain */
  senderDisplayName: string;
  /** Domain of the Reply-To address ("" when absent or the same as the sender's) */
  replyToDomain: string;
  /** "spf=pass, dkim=pass, dmarc=fail" from the receiving server ("" when unknown) */
  senderAuthSummary: string;
  /** Links whose visible text shows a different domain than they open */
  linkTextMismatches: string[];
  /** Account-threat phrases ("act to restore access", …) */
  accountThreats: string[];
  /** Account-security pretexts ("if this was not you", "two-factor settings", …) */
  securityLures: string[];
  /** Link domains unrelated to the brand an impersonating display name claims */
  offBrandLinkDomains: string[];
  /** Deterministic red flags; any of them stops Jev from clearing the email */
  redFlags: PhishingRedFlag[];
  /**
   * Verdict from the deterministic pre-checks, when red flags combine into
   * one. It stands on its own: the LLM check is skipped and cannot clear it.
   */
  deterministicVerdict: PhishingSignal | null;
  /** Messages the user (mailbox owner) sent in this thread */
  userMessageCount: number;
  /** Hosts of links the user shared in their own messages in this thread */
  userSharedLinkDomains: string[];
}

/**
 * What the phishing check judges for a thread: the text other people wrote
 * (never the user's own messages or quoted text) and the signals from it.
 * `emailBody` is null when nobody but the user wrote in the thread, so there
 * is nothing to judge.
 */
export interface PhishingCheckInput {
  emailBody: string | null;
  phishingSignals: PhishingSignals;
}

/** Header and HTML facts about an email beyond its sender address and text body. */
export interface PhishingEmailContext {
  fromName?: string | null;
  replyTo?: string | null;
  subject?: string | null;
  htmlBody?: string | null;
  senderAuthResults?: SenderAuthResults | null;
  /**
   * Link hosts the user shared themselves in this thread. A reply that links
   * to them again is not linking somewhere the user never chose to go, so they
   * are left out of the domain-mismatch check. Exact hosts only: trusting a
   * whole registered domain would trust every tenant of `workers.dev`.
   */
  trustedLinkDomains?: ReadonlySet<string>;
}

/** The phishing columns stored on an email. */
export interface StoredPhishingVerdict {
  phishingConfidence: PhishingConfidence | null;
  phishingReason: string | null;
  phishingCheckedAt: Date;
}

/**
 * The stored columns for a full analysis's verdict. No verdict clears them: a
 * full analysis supersedes whatever an earlier one stored. `phishingCheckedAt`
 * marks the email as checked, so "no warning" reads as safe, not unchecked.
 */
export function toStoredPhishingVerdict(
  signal: PhishingSignal | null | undefined,
): StoredPhishingVerdict {
  return {
    phishingConfidence: signal?.confidence ?? null,
    phishingReason: signal?.reason ?? null,
    phishingCheckedAt: new Date(),
  };
}

/**
 * The columns to store for an analysis result, or none when it gave no
 * verdict at all (the model left the phishing answer out, or failed and the
 * rules found nothing): an earlier warning must not be cleared by silence.
 */
export function phishingColumnsFor(result: {
  phishingSignal?: PhishingSignal | null;
  phishingVerdictMissing?: boolean;
}): StoredPhishingVerdict | Record<string, never> {
  return result.phishingVerdictMissing
    ? {}
    : toStoredPhishingVerdict(result.phishingSignal);
}

/**
 * The phishing verdict returned by the LLM as part of the summarisation response.
 */
export interface PhishingLLMResult {
  is_phishing: boolean;
  confidence: PhishingConfidence;
  reason: string;
}

const REGISTERED_DOMAIN_PARTS = -2;
const HIGH_CONFIDENCE_THRESHOLD = 6;

/**
 * Well-known domains that are commonly linked in legitimate emails.
 * These are excluded from domain-mismatch checks because nearly every
 * business email links to at least one of these services.
 */
const TRUSTED_LINK_DOMAINS = new Set([
  "google.com",
  "youtube.com",
  "github.com",
  "gitlab.com",
  "bitbucket.org",
  "linkedin.com",
  "twitter.com",
  "x.com",
  "facebook.com",
  "instagram.com",
  "microsoft.com",
  "office.com",
  "outlook.com",
  "apple.com",
  "amazon.com",
  "zoom.us",
  "slack.com",
  "notion.so",
  "figma.com",
  "dropbox.com",
  "atlassian.com",
  "jira.com",
  "confluence.com",
  "trello.com",
  "hubspot.com",
  "mailchimp.com",
  "sendgrid.net",
  "stripe.com",
  "intercom.io",
  "calendly.com",
  "loom.com",
  "miro.com",
  "canva.com",
  "airtable.com",
  "typeform.com",
  "surveymonkey.com",
  "docusign.com",
  "cloudflare.com",
  "amazonaws.com",
  "googleapis.com",
  "gstatic.com",
  "googleusercontent.com",
  "github.io",
  "githubusercontent.com",
  "wp.com",
  "wordpress.com",
  "medium.com",
  "substack.com",
]);

const CONFIDENCE_LEVELS: Record<PhishingConfidence, number> = {
  low: 1,
  medium: 2,
  high: 3,
};

/**
 * Safe fallback: if parsing or detection throws, return null (no signal).
 */
export function validatePhishingConfidence(
  value: unknown,
): PhishingConfidence | null {
  if (
    value === PHISHING_CONFIDENCE.LOW ||
    value === PHISHING_CONFIDENCE.MEDIUM ||
    value === PHISHING_CONFIDENCE.HIGH
  ) {
    return value;
  }
  return null;
}

/**
 * Extract the domain portion from an email address or "Name <email>" string.
 */
function extractSenderDomain(from: string | undefined): string | null {
  if (!from) return null;
  const emailMatch = from.match(/<([^>]+)>/) ?? from.match(/([^\s]+)/);
  const email = emailMatch ? emailMatch[1] : null;
  if (!email) return null;
  const parts = email.toLowerCase().split("@");
  return parts.length === 2 ? parts[1].trim() : null;
}

/**
 * Extract the unique hostnames that URLs inside the email body open: a link
 * wrapped by a mail-security gateway counts as its destination.
 */
function extractBodyDomains(body: string): Set<string> {
  const hosts = (body.match(URL_IN_TEXT_PATTERN) ?? [])
    .map(destinationHostOf)
    .filter((host): host is string => Boolean(host));
  return new Set(hosts);
}

/**
 * Returns true when none of the body domains share a registered domain with the sender.
 * We compare the last two parts of the hostname (e.g. "paypal.com" from "secure.paypal.com").
 *
 * Trusted well-known domains (e.g. google.com, github.com) are excluded from the check
 * because nearly every legitimate business email links to at least one of these services.
 */
function hasDomainMismatch(
  senderDomain: string,
  bodyDomains: Set<string>,
): boolean {
  if (bodyDomains.size === 0) return false;

  const registeredDomain = (host: string) =>
    host.split(".").slice(REGISTERED_DOMAIN_PARTS).join(".");

  const senderRegistered = registeredDomain(senderDomain);

  // Filter out trusted/well-known domains before checking for mismatches
  const untrustedDomains = [...bodyDomains].filter(
    (domain) => !TRUSTED_LINK_DOMAINS.has(registeredDomain(domain)),
  );

  // If all linked domains are trusted, there's no mismatch to report
  if (untrustedDomains.length === 0) return false;

  for (const domain of untrustedDomains) {
    if (registeredDomain(domain) === senderRegistered) {
      // At least one untrusted domain matches the sender — not a mismatch
      return false;
    }
  }
  return true;
}

/** Suspicious phrases commonly found in phishing emails */
const SUSPICIOUS_PATTERNS: Array<{ pattern: RegExp; weight: number }> = [
  { pattern: /verify\s+your\s+(account|identity|email|password)/i, weight: 2 },
  { pattern: /confirm\s+your\s+(account|identity|email|password)/i, weight: 2 },
  {
    pattern: /update\s+your\s+(payment|billing|credit\s+card|bank)/i,
    weight: 2,
  },
  {
    pattern:
      /your\s+account\s+(has\s+been|will\s+be)\s+(suspended|locked|disabled|closed)/i,
    weight: 3,
  },
  {
    pattern: /click\s+(here|below)\s+(to\s+)?(verify|confirm|update|restore)/i,
    weight: 2,
  },
  { pattern: /unusual\s+(activity|sign-?in|access)/i, weight: 2 },
  { pattern: /immediately|urgent(ly)?|act\s+now/i, weight: 1 },
  { pattern: /prize|you\s+(have\s+)?won|lottery|winner/i, weight: 2 },
  {
    pattern: /enter\s+your\s+(password|pin|ssn|social\s+security)/i,
    weight: 3,
  },
  { pattern: /limited\s+time\s+offer/i, weight: 1 },
];

/**
 * Compute a suspicion score from the email body based on known phishing phrases.
 */
function computeSuspicionScore(body: string): number {
  return SUSPICIOUS_PATTERNS.reduce(
    (score, { pattern, weight }) =>
      pattern.test(body) ? score + weight : score,
    0,
  );
}

/**
 * Extract which suspicious keyword labels were matched in the body.
 * Returns human-readable labels rather than raw regex patterns.
 */
function extractSuspiciousKeywordLabels(body: string): string[] {
  const PATTERN_LABELS: Array<{ pattern: RegExp; label: string }> = [
    {
      pattern: /verify\s+your\s+(account|identity|email|password)/i,
      label: "verify account/identity",
    },
    {
      pattern: /confirm\s+your\s+(account|identity|email|password)/i,
      label: "confirm account/identity",
    },
    {
      pattern: /update\s+your\s+(payment|billing|credit\s+card|bank)/i,
      label: "update payment/billing",
    },
    {
      pattern:
        /your\s+account\s+(has\s+been|will\s+be)\s+(suspended|locked|disabled|closed)/i,
      label: "account suspended/locked",
    },
    {
      pattern:
        /click\s+(here|below)\s+(to\s+)?(verify|confirm|update|restore)/i,
      label: "click to verify/update",
    },
    {
      pattern: /unusual\s+(activity|sign-?in|access)/i,
      label: "unusual activity",
    },
    {
      pattern: /immediately|urgent(ly)?|act\s+now/i,
      label: "urgency language",
    },
    {
      pattern: /prize|you\s+(have\s+)?won|lottery|winner/i,
      label: "prize/lottery",
    },
    {
      pattern: /enter\s+your\s+(password|pin|ssn|social\s+security)/i,
      label: "credential request",
    },
    { pattern: /limited\s+time\s+offer/i, label: "limited time offer" },
  ];
  return PATTERN_LABELS.filter(({ pattern }) => pattern.test(body)).map(
    ({ label }) => label,
  );
}

/** Signals with nothing found — the starting point for merging a thread. */
export const EMPTY_PHISHING_SIGNALS: PhishingSignals = {
  hasDomainMismatch: false,
  senderDomain: null,
  linkedDomains: [],
  linkWrappers: [],
  suspiciousKeywords: [],
  rawScore: 0,
  senderDisplayName: "",
  replyToDomain: "",
  senderAuthSummary: "",
  linkTextMismatches: [],
  accountThreats: [],
  securityLures: [],
  offBrandLinkDomains: [],
  redFlags: [],
  deterministicVerdict: null,
  userMessageCount: 0,
  userSharedLinkDomains: [],
};

/** Hostnames of every http(s) link in the HTML body's anchors. */
function extractHtmlLinkDomains(htmlBody: string | null | undefined): string[] {
  if (!htmlBody) return [];
  return [...extractBodyDomains(htmlBody)];
}

/** Hosts the links in a message open, from its text and HTML bodies. */
export function extractMessageLinkHosts(
  body: string,
  htmlBody?: string | null,
): string[] {
  return [
    ...new Set([
      ...extractBodyDomains(body),
      ...extractHtmlLinkDomains(htmlBody),
    ]),
  ];
}

function replyToDomainDiffering(
  replyTo: string | null | undefined,
  senderDomain: string | null,
): string {
  const replyToDomain = extractSenderDomain(replyTo ?? undefined);
  return replyToDomain && replyToDomain !== senderDomain ? replyToDomain : "";
}

/**
 * Extract structured phishing signals from an email for use as LLM context.
 * These signals help the LLM reason about whether the email is phishing.
 * The deterministic pre-checks may also produce a verdict of their own
 * (`deterministicVerdict`) when red flags combine.
 */
export function extractPhishingSignals(
  from: string | undefined,
  body: string,
  context: PhishingEmailContext = {},
): PhishingSignals {
  const senderDomain = extractSenderDomain(from);
  const trustedLinkDomains = context.trustedLinkDomains ?? new Set<string>();
  const bodyDomainsSet = new Set(
    extractMessageLinkHosts(body, context.htmlBody).filter(
      (host) => !trustedLinkDomains.has(host),
    ),
  );
  const linkedDomains = [...bodyDomainsSet];
  const suspiciousKeywords = extractSuspiciousKeywordLabels(body);
  const mismatch = senderDomain
    ? hasDomainMismatch(senderDomain, bodyDomainsSet)
    : false;
  const domainWeight = mismatch ? 3 : 0;
  const keywordWeight = computeSuspicionScore(body);
  const assessment = assessPhishingRedFlags({
    senderDomain,
    fromName: context.fromName,
    subject: context.subject,
    body,
    htmlBody: context.htmlBody,
    senderAuthResults: context.senderAuthResults,
  });

  return {
    hasDomainMismatch: mismatch,
    senderDomain,
    linkedDomains,
    linkWrappers: findLinkWrapperServices([body, context.htmlBody]),
    suspiciousKeywords,
    rawScore: domainWeight + keywordWeight,
    senderDisplayName: context.fromName?.trim() ?? "",
    replyToDomain: replyToDomainDiffering(context.replyTo, senderDomain),
    senderAuthSummary: formatSenderAuthResults(context.senderAuthResults),
    linkTextMismatches: assessment.linkTextMismatches.map(
      formatLinkTextMismatch,
    ),
    accountThreats: assessment.accountThreats,
    securityLures: assessment.securityLures,
    offBrandLinkDomains: assessment.offBrandLinkDomains,
    redFlags: assessment.redFlags,
    deterministicVerdict: assessment.verdict,
    userMessageCount: 0,
    userSharedLinkDomains: [],
  };
}

/**
 * Merge two PhishingSignals objects from different emails in a thread.
 * Takes the union of keywords/domains and flags mismatch if either email has one.
 */
export function mergePhishingSignalSets(
  signalA: PhishingSignals,
  signalB: PhishingSignals,
): PhishingSignals {
  const mergedDomains = [
    ...new Set([...signalA.linkedDomains, ...signalB.linkedDomains]),
  ];
  const mergedKeywords = [
    ...new Set([...signalA.suspiciousKeywords, ...signalB.suspiciousKeywords]),
  ];
  const union = <T>(listA: T[], listB: T[]): T[] => [
    ...new Set([...listA, ...listB]),
  ];
  return {
    hasDomainMismatch: signalA.hasDomainMismatch || signalB.hasDomainMismatch,
    senderDomain: signalA.senderDomain ?? signalB.senderDomain,
    linkedDomains: mergedDomains,
    linkWrappers: union(signalA.linkWrappers, signalB.linkWrappers),
    suspiciousKeywords: mergedKeywords,
    rawScore: Math.max(signalA.rawScore, signalB.rawScore),
    senderDisplayName: signalA.senderDisplayName || signalB.senderDisplayName,
    replyToDomain: signalA.replyToDomain || signalB.replyToDomain,
    senderAuthSummary: signalA.senderAuthSummary || signalB.senderAuthSummary,
    linkTextMismatches: union(
      signalA.linkTextMismatches,
      signalB.linkTextMismatches,
    ),
    accountThreats: union(signalA.accountThreats, signalB.accountThreats),
    securityLures: union(signalA.securityLures, signalB.securityLures),
    offBrandLinkDomains: union(
      signalA.offBrandLinkDomains,
      signalB.offBrandLinkDomains,
    ),
    redFlags: union(signalA.redFlags, signalB.redFlags),
    deterministicVerdict: mergePhishingSignals(
      signalA.deterministicVerdict,
      signalB.deterministicVerdict,
    ),
    userMessageCount: Math.max(
      signalA.userMessageCount,
      signalB.userMessageCount,
    ),
    userSharedLinkDomains: union(
      signalA.userSharedLinkDomains,
      signalB.userSharedLinkDomains,
    ),
  };
}

/**
 * @deprecated No longer used as a phishing verdict path.
 * Keyword/heuristic signals are fed to the LLM as context only — they never produce
 * standalone phishing alerts. If the LLM fails, the result is null (fail-safe).
 * Kept here for reference and unit tests. Do NOT call this in production verdict paths.
 *
 * Analyse an email and return a PhishingSignal if suspicious,
 * or null if the email looks clean.
 */
export function detectPhishingSignal(
  from: string | undefined,
  body: string,
): PhishingSignal | null {
  const reasons: string[] = [];
  let totalWeight = 0;

  const senderDomain = extractSenderDomain(from);
  const bodyDomains = extractBodyDomains(body);

  // --- Check 1: domain mismatch ---
  if (senderDomain && hasDomainMismatch(senderDomain, bodyDomains)) {
    reasons.push(
      `Sender domain (${senderDomain}) does not match link domains in body (${[...bodyDomains].slice(0, 3).join(", ")})`,
    );
    totalWeight += 3;
  }

  // --- Check 2: suspicious body content ---
  const suspicionScore = computeSuspicionScore(body);
  if (suspicionScore >= 1) {
    reasons.push("Email body contains common phishing language");
    totalWeight += suspicionScore;
  }

  if (totalWeight === 0) return null;

  let confidence: PhishingConfidence;
  if (totalWeight >= HIGH_CONFIDENCE_THRESHOLD) {
    confidence = "high";
  } else if (totalWeight >= 3) {
    confidence = "medium";
  } else {
    confidence = "low";
  }

  // Suppress very low-confidence signals that only triggered one minor phrase
  if (
    confidence === PHISHING_CONFIDENCE.LOW &&
    reasons.length === 1 &&
    suspicionScore <= 1
  ) {
    return null;
  }

  return {
    confidence,
    reason: reasons.join("; "),
  };
}

/**
 * Extract the registered brand label from a hostname, handling common multi-part
 * public suffixes. For "amazon.co.uk" returns "amazon"; for "mail.esmsolutions.com"
 * returns "esmsolutions". Falls back to the original hostname when extraction fails.
 */
function extractDomainLabel(senderDomain: string): string {
  const parts = senderDomain.split(".");
  const isMultiPartTld =
    parts.length >= 3 && MULTI_PART_SUFFIX_LABELS.has(parts[parts.length - 2]);
  const labelIndex = isMultiPartTld ? parts.length - 3 : parts.length - 2;
  return parts[labelIndex] ?? senderDomain;
}

/**
 * Result of comparing a sender's display name against their actual email domain.
 * Used for debugging brand-impersonation phishing (e.g. display name "SendGrid"
 * sent from noreply@esmsolutions.com). This coarse check flags personal names
 * too, so it is surfaced in the admin phishing debug panel only; production uses
 * the brand registry in detectImpersonatedBrand (phishing-red-flags.ts).
 */
export interface DisplayNameDomainCheck {
  /** True when the display name doesn't appear to relate to the sender's domain */
  mismatch: boolean;
  displayName: string | null;
  senderDomain: string | null;
  /** Human-readable explanation of the verdict */
  detail: string;
}

/**
 * Detect when a sender's display name looks unrelated to their actual email domain
 * — a common brand-impersonation phishing pattern that the domain-link and keyword
 * checks miss entirely.
 *
 * Compares the registered domain label (e.g. "esmsolutions" from "mail.esmsolutions.com")
 * against the alphanumeric-normalised display name. If neither contains the other, the
 * names are considered unrelated. This is a coarse heuristic intended for debugging,
 * so it will flag legitimate personal-name senders too — it is a signal, not a verdict.
 */
export function detectDisplayNameDomainMismatch(
  fromName: string | null | undefined,
  senderDomain: string | null,
): DisplayNameDomainCheck {
  const displayName = fromName?.trim() || null;
  if (!displayName || !senderDomain) {
    return {
      mismatch: false,
      displayName,
      senderDomain,
      detail: "Insufficient data (missing display name or sender domain)",
    };
  }

  const domainLabel = extractDomainLabel(senderDomain);
  const normalizedName = displayName.toLowerCase().replace(/[^a-z0-9]/g, "");
  const normalizedDomain = domainLabel.toLowerCase().replace(/[^a-z0-9]/g, "");

  if (!normalizedName || !normalizedDomain) {
    return {
      mismatch: false,
      displayName,
      senderDomain,
      detail:
        "Insufficient data (display name or domain has no comparable text)",
    };
  }

  const related =
    normalizedDomain.includes(normalizedName) ||
    normalizedName.includes(normalizedDomain);

  return {
    mismatch: !related,
    displayName,
    senderDomain,
    detail: related
      ? `Display name "${displayName}" matches sender domain "${senderDomain}"`
      : `Display name "${displayName}" does not appear in sender domain "${senderDomain}" — possible brand impersonation`,
  };
}

/**
 * Pick the stronger of two PhishingSignals (useful when aggregating thread signals).
 */
export function mergePhishingSignals(
  itemA: PhishingSignal | null,
  itemB: PhishingSignal | null,
): PhishingSignal | null {
  if (!itemA) return itemB;
  if (!itemB) return itemA;
  return CONFIDENCE_LEVELS[itemA.confidence] >=
    CONFIDENCE_LEVELS[itemB.confidence]
    ? itemA
    : itemB;
}
