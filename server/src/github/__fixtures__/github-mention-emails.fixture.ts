/**
 * Synthetic GitHub notification emails shaped like what BearlyMail stores: the
 * From address is notifications@github.com, the display name is the actor's
 * GitHub profile name, the Cc carries the recipient's login plus GitHub's
 * reason address, and the body is the subject glued to the comment text.
 */
import type { GithubMentionEmailInput } from "../github-user-mention.util";

export const USER_LOGIN = "octouser";
export const TEAMMATE_LOGIN = "teammate42";
export const SUBJECT = "Re: [acme/widgets] feat: add sprockets (PR #12)";
const PR_URL = "https://github.com/acme/widgets/pull/12";

export const REASON_CC = {
  MENTION: `${USER_LOGIN} <user@example.com>, Mention <mention@noreply.github.com>`,
  TEAM_MENTION: `${USER_LOGIN} <user@example.com>, Team mention <team_mention@noreply.github.com>`,
  AUTHOR: `${USER_LOGIN} <user@example.com>, Author <author@noreply.github.com>`,
  SUBSCRIBED: `${USER_LOGIN} <user@example.com>, Subscribed <subscribed@noreply.github.com>`,
} as const;

export const FOOTERS = {
  MENTION_HTML: "You are receiving this email because you were mentioned.",
  MENTION_PLAIN: "You are receiving this because you were mentioned.",
  AUTHOR: "You are receiving this email because you authored the thread.",
  SUBSCRIBED:
    "You are receiving this email because you are subscribed to this thread.",
} as const;

export function githubCommentEmail(options: {
  author?: string;
  fromName?: string;
  comment: string;
  cc?: string;
  footer?: string;
}): GithubMentionEmailInput {
  const author = options.author ?? TEAMMATE_LOGIN;
  return {
    from: "notifications@github.com",
    fromName: options.fromName ?? "Terry Teammate",
    cc: options.cc ?? REASON_CC.SUBSCRIBED,
    body: `${SUBJECT}${author} left a comment (acme/widgets#12)\n${options.comment}\n&mdash;\nReply to this email directly, view it on GitHub or unsubscribe.\n${options.footer ?? FOOTERS.SUBSCRIBED}\n${PR_URL}`,
    htmlBody: null,
  };
}

export const CLAUDE_CODE_FOOTER =
  "🤖 Generated with [Claude Code](https://claude.com/claude-code)";
