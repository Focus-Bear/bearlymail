/**
 * Detects a GitHub notification that mentions the user's own GitHub account
 * (the one connected to BearlyMail) — a teammate asking them something
 * directly, which outranks everything else GitHub sends.
 *
 * A mention is recognised from any of:
 *   - the Cc reason address `mention@noreply.github.com` (GitHub's copy of
 *     the `X-GitHub-Reason: mention` header);
 *   - the "You are receiving this (email) because you were mentioned" footer;
 *   - `@<login>` in the comment text.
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
  GITHUB_MENTION_REASON_ADDRESS,
  GITHUB_MENTION_SIGNALS,
  GITHUB_NOREPLY_DOMAIN,
  GITHUB_NOTIFICATION_REASONS,
  GithubMentionSignal,
} from "../constants/github-notification.constants";
import { isGitHubNotificationEmail } from "./github.service";
import {
  buildGithubNotificationScanText,
  detectGithubNotificationReason,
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
  signals: GithubMentionSignal[];
}

/**
 * Wider than the facts scanner's window: Claude's authorship footer ends long
 * PR descriptions, and missing it would let Claude's own write-up ping the user.
 */
const MENTION_SCAN_CHARS = 200_000;
const GITHUB_LOGIN_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/;
const MENTION_REASON_CC_PATTERN = new RegExp(
  `(?:^|[<\\s,"])${escapeRegExp(GITHUB_MENTION_REASON_ADDRESS)}`,
  "i",
);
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

function detectMentionSignals(
  email: GithubMentionEmailInput,
  text: string,
  login: string | null,
): GithubMentionSignal[] {
  const signals: GithubMentionSignal[] = [];
  if (MENTION_REASON_CC_PATTERN.test(email.cc ?? "")) {
    signals.push(GITHUB_MENTION_SIGNALS.REASON_HEADER);
  }
  if (
    detectGithubNotificationReason(text) === GITHUB_NOTIFICATION_REASONS.MENTION
  ) {
    signals.push(GITHUB_MENTION_SIGNALS.REASON_FOOTER);
  }
  if (login && bodyMentionsLogin(text, login)) {
    signals.push(GITHUB_MENTION_SIGNALS.BODY_MENTION);
  }
  return signals;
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
 * when it is not a GitHub notification, nothing mentions the user, or the
 * comment is the user's own / an AI agent's.
 *
 * `connectedLogin` is the GitHub account connected to BearlyMail; without it
 * the Cc recipient login stands in, so the reason signals still work.
 */
export function detectGithubUserMention(
  email: GithubMentionEmailInput,
  connectedLogin: string | null,
): GithubUserMention | null {
  if (!isGitHubNotificationEmail(email.from)) {
    return null;
  }
  const text = buildGithubNotificationScanText(
    email.body,
    email.htmlBody,
    MENTION_SCAN_CHARS,
  );
  const recipientLogin = parseGithubRecipientLogin(email.cc);
  const mentionedLogin = connectedLogin?.trim() || recipientLogin;
  const signals = detectMentionSignals(email, text, mentionedLogin);
  if (signals.length === 0) {
    return null;
  }
  const actorLogin = text.match(COMMENT_AUTHOR_PATTERN)?.[1] ?? null;
  if (
    isSelfOrAgentAuthored([actorLogin, email.fromName], text, [
      connectedLogin,
      recipientLogin,
    ])
  ) {
    return null;
  }
  return { mentionedLogin, actorLogin, signals };
}
