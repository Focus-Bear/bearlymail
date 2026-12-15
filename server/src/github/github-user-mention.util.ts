/**
 * Detects a GitHub notification that mentions the user's own GitHub account
 * (the one connected to BearlyMail) — a teammate asking them something
 * directly, which outranks everything else GitHub sends.
 *
 * A mention is recognised only from `@<login>` in THIS message's own comment
 * text — not in quoted reply text (`> …` lines, `<blockquote>`).
 *
 * GitHub's reason metadata (the `X-GitHub-Reason` header, the
 * `mention@noreply.github.com` Cc that mirrors it, and the "you were
 * mentioned" footer) does NOT count: GitHub accumulates reasons per thread, so
 * once anyone mentions the user on an issue, every later comment on it carries
 * "mention" — a QA report that names nobody arrived as "Mentioned on GitHub"
 * and was delivered early as Urgent.
 *
 * It is NOT a mention when the comment is the user's own work coming back:
 * written by the user's account, by a bot or AI agent (claude[bot],
 * gemini-code-assist, github-actions …), or carrying Claude's authorship
 * markers ("Generated with Claude Code", "Co-Authored-By: Claude"), since
 * Claude Code posts under the user's own login.
 */
import {
  AI_AGENT_AUTHORED_BODY_PATTERNS,
  AI_AGENT_GITHUB_LOGINS,
  GITHUB_NOREPLY_DOMAIN,
} from "../constants/github-notification.constants";
import { isGitHubNotificationEmail } from "./github.service";
import {
  buildGithubNotificationScanText,
  isGithubBotLogin,
} from "./github-notification-facts.util";

export interface GithubMentionEmailInput {
  from: string;
  fromName?: string | null;
  cc?: string | null;
  body?: string | null;
  htmlBody?: string | null;
}

export interface GithubUserMention {
  /** The user's GitHub login when known (connected account, else the Cc recipient). */
  mentionedLogin: string | null;
  /** Who wrote the comment, when the opener names them. */
  actorLogin: string | null;
}

/**
 * Wider than the facts scanner's window: Claude's authorship footer ends long
 * PR descriptions, and missing it would let Claude's own write-up ping the user.
 */
const MENTION_SCAN_CHARS = 200_000;
const GITHUB_LOGIN_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/;
/** A `> quoted` line of the plain-text part (markdown or email-reply quote). */
const QUOTED_LINE_PATTERN = /^[ \t]*>.*$/gm;
/** An innermost `<blockquote>` of the HTML part; removed until none remain. */
const INNERMOST_BLOCKQUOTE_PATTERN =
  /<blockquote\b[^>]*>(?:(?!<blockquote\b)[\s\S])*?<\/blockquote>/gi;
/** `<script>` / `<style>` blocks, whose JSON-LD (`"@context"`) is not comment text. */
const HTML_NON_TEXT_BLOCK_PATTERN =
  /<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const HTML_TAG_PATTERN = /<[^>]+>/g;
/** Any `@handle` — what a comment must contain before it can mention the user. */
const ANY_HANDLE_MENTION_PATTERN =
  /(?:^|[^A-Za-z0-9_.-])@[A-Za-z0-9][A-Za-z0-9-]*(?![A-Za-z0-9-])/;
const CC_ENTRY_SEPARATOR = /,(?=(?:[^"]*"[^"]*")*[^"]*$)/;
const CC_ENTRY_PATTERN = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/;
/**
 * The comment author in the body opener: "octocat left a comment (…)",
 * "@octocat commented on this pull request", "@octocat approved …". The
 * stored body often starts with the subject glued on ("(PR #12)octocat left a
 * comment"), so the login only needs a non-login character before it.
 */
const COMMENT_AUTHOR_PATTERN =
  /(?:^|[^A-Za-z0-9-])@?([A-Za-z0-9][A-Za-z0-9-]*(?:\[bot\])?)\s+(?:left a comment|commented on|approved this|requested changes|requested your review|pushed \d+ commits?|mentioned you)\b/i;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * The GitHub login GitHub addressed the notification to: the display name of
 * the one Cc entry that is not a `noreply.github.com` reason/repo address
 * (`jeznag <jeremy@example.com>`). Null when absent or not login-shaped.
 */
export function parseGithubRecipientLogin(cc?: string | null): string | null {
  for (const entry of (cc ?? "").split(CC_ENTRY_SEPARATOR)) {
    const match = entry.match(CC_ENTRY_PATTERN);
    if (!match || match[2].toLowerCase().endsWith(GITHUB_NOREPLY_DOMAIN)) {
      continue;
    }
    const name = match[1].trim();
    return GITHUB_LOGIN_PATTERN.test(name) ? name : null;
  }
  return null;
}

function bodyMentionsLogin(text: string, login: string): boolean {
  return new RegExp(
    `(?:^|[^A-Za-z0-9_.-])@${escapeRegExp(login)}(?![A-Za-z0-9-])`,
    "i",
  ).test(text);
}

function stripBlockquotes(html: string): string {
  let previous: string;
  let current = html;
  do {
    previous = current;
    current = current.replace(INNERMOST_BLOCKQUOTE_PATTERN, " ");
  } while (current !== previous);
  return current;
}

/**
 * The text this message itself adds: the plain-text and HTML parts with quoted
 * reply text removed, since quoting an old `@login` does not notify anyone.
 */
export function buildOwnCommentText(
  email: Pick<GithubMentionEmailInput, "body" | "htmlBody">,
): string {
  const plain = (email.body ?? "")
    .slice(0, MENTION_SCAN_CHARS)
    .replace(QUOTED_LINE_PATTERN, " ");
  const html = stripBlockquotes(
    (email.htmlBody ?? "")
      .slice(0, MENTION_SCAN_CHARS)
      .replace(HTML_NON_TEXT_BLOCK_PATTERN, " "),
  ).replace(HTML_TAG_PATTERN, " ");
  return `${plain} ${html}`;
}

function isAiAgentLogin(login: string): boolean {
  const normalised = login.trim().toLowerCase();
  return (
    isGithubBotLogin(normalised) || AI_AGENT_GITHUB_LOGINS.includes(normalised)
  );
}

/**
 * True when the comment is the user's own work: written by one of the user's
 * logins, by a bot/AI agent, or carrying Claude's authorship markers.
 */
export function isSelfOrAgentAuthored(
  authors: ReadonlyArray<string | null | undefined>,
  text: string,
  selfLogins: ReadonlyArray<string | null | undefined>,
): boolean {
  const ownLogins = selfLogins
    .filter((login): login is string => !!login)
    .map((login) => login.trim().toLowerCase());
  const known = authors.filter((author): author is string => !!author?.trim());
  return (
    known.some(
      (author) =>
        ownLogins.includes(author.trim().toLowerCase()) ||
        isAiAgentLogin(author),
    ) || AI_AGENT_AUTHORED_BODY_PATTERNS.some((pattern) => pattern.test(text))
  );
}

/**
 * The mention of the user's GitHub account this notification carries, or null
 * when it is not a GitHub notification, its own comment text does not
 * `@`-mention the user, or the comment is the user's own / an AI agent's.
 *
 * `connectedLogin` is the GitHub account connected to BearlyMail; without it
 * the Cc recipient stands in when GitHub addressed it by login. With neither
 * there is no login to look for, so nothing counts as a mention.
 */
export function detectGithubUserMention(
  email: GithubMentionEmailInput,
  connectedLogin: string | null,
): GithubUserMention | null {
  if (!isGitHubNotificationEmail(email.from)) {
    return null;
  }
  const recipientLogin = parseGithubRecipientLogin(email.cc);
  const mentionedLogin = connectedLogin?.trim() || recipientLogin;
  if (
    !mentionedLogin ||
    !bodyMentionsLogin(buildOwnCommentText(email), mentionedLogin)
  ) {
    return null;
  }
  const text = buildGithubNotificationScanText(
    email.body,
    email.htmlBody,
    MENTION_SCAN_CHARS,
  );
  const actorLogin = text.match(COMMENT_AUTHOR_PATTERN)?.[1] ?? null;
  if (
    isSelfOrAgentAuthored([actorLogin, email.fromName], text, [
      connectedLogin,
      recipientLogin,
    ])
  ) {
    return null;
  }
  return { mentionedLogin, actorLogin };
}

/**
 * True when a GitHub notification's own comment text `@`-mentions anyone, so
 * it might mention the user. For the routing gates that run before the user's
 * connected login is loaded: a match only sends the email to the full priority
 * path, where {@link detectGithubUserMention} decides with the login.
 */
export function mayMentionGithubUser(email: GithubMentionEmailInput): boolean {
  return (
    isGitHubNotificationEmail(email.from) &&
    ANY_HANDLE_MENTION_PATTERN.test(buildOwnCommentText(email))
  );
}
