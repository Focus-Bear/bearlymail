import {
  WORK_ITEM_EVENTS,
  WORK_ITEM_MAX_SCAN_CHARS,
  WorkItemEvent,
} from "../work-item.constants";
import type { WorkItemEmail } from "../work-item.types";

const HTML_TAG_PATTERN = /<[^>]+>/g;
/** Style and head blocks carry no words, but can push the opener out of reach. */
const HTML_NON_TEXT_BLOCK_PATTERN = /<(style|head|script)\b[^]*?<\/\1>/gi;
/** Display names automation accounts send under (`Automation for Jira`, `ci[bot]`). */
const AUTOMATION_SENDER_NAME_PATTERN = /\bautomation\b|\[bot\]|\bbot\b/i;
const WHITESPACE_PATTERN = /\s+/g;
const SENDER_ADDRESS_PATTERN = /<([^>]+)>/;

/**
 * Phrases every tracker we know uses when a notification is addressed to the
 * user personally rather than broadcast to watchers. Kept deliberately narrow:
 * a false "needs you" pins an item in place, a missed one only lets it follow
 * the newest update.
 */
const NEEDS_YOU_PATTERN =
  /\brequested your review\b|\bassigned (?:this |it |the )?(?:(?:issue|task|ticket|work item) )?to you\b|\bassigned you\b|\bmentioned you\b|\byour review (?:is|was) requested\b/i;

/**
 * Plain text to scan: the plain body plus the HTML part with tags stripped.
 * Tags are kept in the raw HTML copy so `href` URLs stay findable.
 */
export function notificationScanText(email: WorkItemEmail): string {
  const html = email.htmlBody ?? "";
  const htmlText = html
    .replace(HTML_NON_TEXT_BLOCK_PATTERN, " ")
    .replace(HTML_TAG_PATTERN, " ");
  return `${email.body ?? ""}\n${htmlText}\n${html}`
    .slice(0, WORK_ITEM_MAX_SCAN_CHARS * 2)
    .replace(WHITESPACE_PATTERN, " ");
}

/** The bare, lower-cased sender address from a `Name <addr>` From value. */
export function senderAddress(from: string): string {
  const match = SENDER_ADDRESS_PATTERN.exec(from);
  return (match ? match[1] : from).trim().toLowerCase();
}

/** The sender address's domain, lower-cased; empty when there is none. */
export function senderDomain(from: string): string {
  const address = senderAddress(from);
  const at = address.lastIndexOf("@");
  return at >= 0 ? address.slice(at + 1) : "";
}

/** The display-name part of a `Name <addr>` From value, unquoted. */
export function senderDisplayName(from: string): string {
  const at = from.indexOf("<");
  return (at >= 0 ? from.slice(0, at) : "").replace(/"/g, "").trim();
}

/** The notification was sent on behalf of an automation, not a person. */
export function isAutomationSender(from: string): boolean {
  return AUTOMATION_SENDER_NAME_PATTERN.test(senderDisplayName(from));
}

/**
 * Events that change an item's life (opened, merged, closed, CI result) keep
 * their meaning whoever triggers them; anything else an automation does —
 * comments, approvals, pushes, field edits — is bot chatter.
 */
const EVENTS_KEPT_FOR_AUTOMATION: ReadonlySet<WorkItemEvent> = new Set([
  WORK_ITEM_EVENTS.OPENED,
  WORK_ITEM_EVENTS.MERGED,
  WORK_ITEM_EVENTS.CLOSED,
  WORK_ITEM_EVENTS.REOPENED,
  WORK_ITEM_EVENTS.CI_FAILED,
  WORK_ITEM_EVENTS.CI_PASSED,
]);

export function eventForActor(
  event: WorkItemEvent,
  isAutomation: boolean,
): WorkItemEvent {
  return isAutomation && !EVENTS_KEPT_FOR_AUTOMATION.has(event)
    ? WORK_ITEM_EVENTS.BOT_ACTIVITY
    : event;
}

export function isAddressedToUser(text: string): boolean {
  return NEEDS_YOU_PATTERN.test(text);
}

/**
 * The phrases trackers open an event email with. Jira, Linear and ClickUp word
 * these alike, so they share one table; a tool with its own wording passes its
 * own. The earliest phrase in the email wins (the opener comes before any
 * quoted description); on a tie, the earlier row wins.
 */
export const TRACKER_EVENT_PHRASES: ReadonlyArray<{
  event: WorkItemEvent;
  pattern: RegExp;
}> = [
  { event: WORK_ITEM_EVENTS.MENTIONED, pattern: /\bmentioned you\b/i },
  {
    event: WORK_ITEM_EVENTS.ASSIGNED,
    pattern: /\bassigned [\w\s-]{0,40}?to you\b|\bassigned you\b/i,
  },
  {
    event: WORK_ITEM_EVENTS.STATUS_CHANGED,
    pattern:
      /\bchanged (?:the )?status\b|\btransitioned\b|\bmoved (?:this |it )?from\b/i,
  },
  {
    event: WORK_ITEM_EVENTS.CLOSED,
    pattern: /\b(?:resolved|closed) (?:this|the)\b/i,
  },
  {
    event: WORK_ITEM_EVENTS.COMMENTED,
    pattern: /\b(?:commented|left a comment|replied)\b/i,
  },
  {
    event: WORK_ITEM_EVENTS.OPENED,
    pattern: /\bcreated (?:this|an?|the) (?:work item|issue|task|ticket)\b/i,
  },
  {
    event: WORK_ITEM_EVENTS.UPDATED,
    pattern:
      /\bmade (?:an?|\d+) updates?\b|\bchanged (?:the )?(?:due date|priority|name|description)\b/i,
  },
];

/** How far into a notification the event opener can sit (headers, logos). */
const EVENT_OPENER_SCAN_CHARS = 3000;

/**
 * The event a tracker notification reports, from its opening phrase; OTHER
 * when none matches (a template we do not know yet is quiet, not guessed).
 */
export function detectEventFromPhrases(
  text: string,
  phrases: ReadonlyArray<{
    event: WorkItemEvent;
    pattern: RegExp;
  }> = TRACKER_EVENT_PHRASES,
): WorkItemEvent {
  const opener = text.slice(0, EVENT_OPENER_SCAN_CHARS);
  let earliest: { event: WorkItemEvent; index: number } | null = null;
  for (const { event, pattern } of phrases) {
    const index = opener.search(pattern);
    if (index >= 0 && (!earliest || index < earliest.index)) {
      earliest = { event, index };
    }
  }
  return earliest?.event ?? WORK_ITEM_EVENTS.OTHER;
}
