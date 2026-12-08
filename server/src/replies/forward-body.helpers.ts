import { Email } from "../database/entities/email.entity";
import {
  receivedEmailText,
  toPlainTextBody,
} from "../utils/plain-text-body.util";

/** The blank line between the note, the forward header and the original. */
const PLAIN_PARAGRAPH_BREAK = "\n\n";
const HTML_PARAGRAPH_BREAK = "<br><br>";

/**
 * The user's note followed by the separator, or nothing when there is no note,
 * so a forward sent without one starts at the "Forwarded message" header
 * instead of with blank lines.
 */
const leadingNote = (note: string, separator: string): string =>
  note.trim() ? `${note}${separator}` : "";

/** Escape the HTML-significant characters so text renders literally. */
const escapeHtml = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Build the plain-text body for a forwarded email, prepending the conventional
 * "---------- Forwarded message ---------" header block with the original
 * email's metadata and content.
 */
export function buildForwardBody(
  userText: string | null,
  originalEmail: Email,
): string {
  const fromDisplay = originalEmail.fromName
    ? `${originalEmail.fromName} <${originalEmail.from}>`
    : originalEmail.from;

  const header = [
    "---------- Forwarded message ---------",
    `From: ${fromDisplay}`,
    `Date: ${originalEmail.receivedAt.toUTCString()}`,
    `Subject: ${originalEmail.subject}`,
    `To: ${originalEmail.to ?? ""}`,
  ].join("\n");

  // This is the text part, so no tags (#514); the rich content is carried by
  // buildForwardHtmlBody.
  const originalBody = receivedEmailText(originalEmail);

  const note = leadingNote(
    toPlainTextBody(userText ?? ""),
    PLAIN_PARAGRAPH_BREAK,
  );
  return `${note}${header}${PLAIN_PARAGRAPH_BREAK}${originalBody}`;
}

/**
 * Build the HTML body for a forwarded email. Mirrors {@link buildForwardBody}
 * but joins the "Forwarded message" header with <br> instead of \n, so the
 * header (and the user's signature appended after it) keep their line breaks
 * when the message is rendered as HTML — plain \n collapses in HTML clients.
 */
export function buildForwardHtmlBody(
  userHtml: string | null,
  originalEmail: Email,
): string {
  const fromDisplay = originalEmail.fromName
    ? `${escapeHtml(originalEmail.fromName)} &lt;${escapeHtml(originalEmail.from)}&gt;`
    : escapeHtml(originalEmail.from);

  const header = [
    "---------- Forwarded message ---------",
    `From: ${fromDisplay}`,
    `Date: ${escapeHtml(originalEmail.receivedAt.toUTCString())}`,
    `Subject: ${escapeHtml(originalEmail.subject ?? "")}`,
    `To: ${escapeHtml(originalEmail.to ?? "")}`,
  ].join("<br>");

  // Prefer the original HTML so rich content survives; the plain-text fallback
  // is escaped so it renders literally rather than as stray markup.
  const originalBody =
    originalEmail.htmlBody || escapeHtml(originalEmail.body || "");

  const note = leadingNote(userHtml ?? "", HTML_PARAGRAPH_BREAK);
  return `${note}${header}${HTML_PARAGRAPH_BREAK}${originalBody}`;
}
