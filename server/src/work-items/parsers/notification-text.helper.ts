import { WORK_ITEM_MAX_SCAN_CHARS } from "../work-item.constants";
import type { WorkItemEmail } from "../work-item.types";

const HTML_TAG_PATTERN = /<[^>]+>/g;
const WHITESPACE_PATTERN = /\s+/g;
const SENDER_ADDRESS_PATTERN = /<([^>]+)>/;

/**
 * Phrases every tracker we know uses when a notification is addressed to the
 * user personally rather than broadcast to watchers. Kept deliberately narrow:
 * a false "needs you" pins an item in place, a missed one only lets it follow
 * the newest update.
 */
const NEEDS_YOU_PATTERN =
  /\brequested your review\b|\bassigned (?:this |it |the (?:issue|task|ticket) )?to you\b|\bassigned you\b|\bmentioned you\b|\byour review (?:is|was) requested\b/i;

/**
 * Plain text to scan: the plain body plus the HTML part with tags stripped.
 * Tags are kept in the raw HTML copy so `href` URLs stay findable.
 */
export function notificationScanText(email: WorkItemEmail): string {
  const html = email.htmlBody ?? "";
  const htmlText = html.replace(HTML_TAG_PATTERN, " ");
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

export function isAddressedToUser(text: string): boolean {
  return NEEDS_YOU_PATTERN.test(text);
}
