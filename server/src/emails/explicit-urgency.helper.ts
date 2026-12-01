import { PRIORITY_BAND_REPRESENTATIVE_SCORE } from "../constants/priority-band";
import { SENTIMENT_TYPES } from "../constants/priority-constants";
import { Email } from "../database/entities/email.entity";
import { EmailThread } from "../database/entities/email-thread.entity";
import { buildRuleMatchText } from "../llm/email-content-cleaner";

/**
 * Only the opening of the body is scanned: a person asking for help puts the
 * ask up front, while "urgent" deep in a long email is usually a signature
 * ("for urgent matters call…") or quoted boilerplate.
 */
const EXPLICIT_URGENCY_BODY_SCAN_LENGTH = 1000;

/** Score written when explicit urgency decides priority without the LLM. */
export const EXPLICIT_URGENCY_SCORE = PRIORITY_BAND_REPRESENTATIVE_SCORE.urgent;

export const EXPLICIT_URGENCY_FACTOR = "🚨 Explicit urgency";

const SYSTEM_NOUNS =
  "server|site|website|app|system|service|production|prod|database|network|api|email";

/**
 * Wording a sender only uses when they need the reader now. Deliberately
 * narrow: this signal bypasses the AI, so it must stay cheap to trust.
 */
const EXPLICIT_URGENCY_PATTERNS: readonly RegExp[] = [
  /\burgent(?:ly)?\b/i,
  /\bemergency\b/i,
  /\basap\b/i,
  /\burgente(?:mente)?\b/i,
  /\bemergencia\b/i,
  /\boutage\b/i,
  new RegExp(
    `\\b(?:${SYSTEM_NOUNS})s? (?:is|are|went|has gone|have gone|has been|have been) (?:down|offline)\\b`,
    "i",
  ),
];

/**
 * Phrases that mention urgency without claiming it ("not urgent", "if this is
 * urgent, call me", "for emergencies…"). Removed before matching so
 * signatures and auto-replies don't read as urgent.
 */
const URGENCY_DISCLAIMER_PATTERNS: readonly RegExp[] = [
  /\b(?:not|non|no|nothing|never)[- ](?:\w+ )?urgent(?:ly)?\b/gi,
  /\bif (?:this|it|that|anything|something|the matter|your (?:matter|request|issue|enquiry|inquiry))(?: is|'s|’s| was| becomes)? (?:\w+ )?(?:urgent|an emergency)\b/gi,
  /\bfor (?:urgent|emergency|emergencies)\b/gi,
  /\bin (?:case of )?(?:an )?emergenc(?:y|ies)\b/gi,
  /\bno (?:es )?(?:\w+ )?urgente\b/gi,
  /\bsi (?:es|fuera) (?:\w+ )?urgente\b/gi,
  /\b(?:en caso de|para) (?:emergencias?|urgencias)\b/gi,
];

function stripUrgencyDisclaimers(text: string): string {
  return URGENCY_DISCLAIMER_PATTERNS.reduce(
    (remaining, pattern) => remaining.replace(pattern, " "),
    text,
  );
}

/**
 * Returns the phrase that makes an email explicitly urgent ("URGENT", "server
 * is down", …), or null. Bulk mail (anything offering an unsubscribe) is never
 * explicitly urgent — "URGENT: sale ends tonight" is marketing, not a request.
 *
 * Used where priority is decided WITHOUT the LLM (over the plan's volume cap,
 * learned rules, the local model) so those cheap paths can never rate a
 * "the server is down, need help urgently" email Low (#560).
 */
export function detectExplicitUrgency(
  email: Pick<Email, "subject" | "body" | "htmlBody" | "unsubscribeOptions">,
): string | null {
  if (email.unsubscribeOptions) return null;
  const bodyOpening = buildRuleMatchText(
    email.body,
    email.htmlBody,
    EXPLICIT_URGENCY_BODY_SCAN_LENGTH,
  );
  const text = stripUrgencyDisclaimers(
    `${email.subject ?? ""}\n${bodyOpening}`,
  );
  for (const pattern of EXPLICIT_URGENCY_PATTERNS) {
    const match = pattern.exec(text);
    if (match) return match[0];
  }
  return null;
}

/**
 * Raises a thread to the urgent band for an explicitly urgent email whose AI
 * scoring was skipped (over the plan's volume cap). Never lowers a score, and
 * tags the thread `prioritySource = 'rule'` so the miner doesn't learn from it.
 */
export function applyExplicitUrgencyWithoutAi(
  thread: EmailThread,
  urgentPhrase: string,
): void {
  if ((thread.priorityScore ?? 0) >= EXPLICIT_URGENCY_SCORE) return;
  const reason = `The email says "${urgentPhrase}"`;
  thread.priorityScore = EXPLICIT_URGENCY_SCORE;
  thread.prioritySource = "rule";
  thread.priorityExplanation = {
    score: EXPLICIT_URGENCY_SCORE,
    breakdown: [
      {
        factor: EXPLICIT_URGENCY_FACTOR,
        value: EXPLICIT_URGENCY_SCORE,
        description: `${reason} — AI scoring was skipped (plan email limit reached)`,
      },
    ],
    dimensions: {
      urgency: { score: EXPLICIT_URGENCY_SCORE, reasons: [reason] },
      goalAlignment: { score: 0, reasons: [] },
      vipContact: { score: 0, reasons: [] },
      sentiment: { score: 0, type: SENTIMENT_TYPES.NEUTRAL, reasons: [] },
    },
    calculatedAt: new Date().toISOString(),
  };
}
