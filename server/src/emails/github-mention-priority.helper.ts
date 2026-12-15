import { PRIORITY_BAND_REPRESENTATIVE_SCORE } from "../constants/priority-band";
import { SENTIMENT_TYPES } from "../constants/priority-constants";
import type { Email } from "../database/entities/email.entity";
import type { EmailThread } from "../database/entities/email-thread.entity";
import {
  detectGithubUserMention,
  mayMentionGithubUser,
} from "../github/github-user-mention.util";
import type { PriorityBreakdownItem } from "./priority-explanation.types";

/** A teammate mentioning the user on GitHub is never rated below Urgent. */
export const GITHUB_MENTION_PRIORITY_SCORE =
  PRIORITY_BAND_REPRESENTATIVE_SCORE.urgent;

export const GITHUB_MENTION_FACTOR = "📣 Mentioned on GitHub";

type MentionEmail = Pick<
  Email,
  "from" | "fromName" | "cc" | "body" | "htmlBody" | "receivedAt"
>;

function describeMention(actorLogin: string | null | undefined): string {
  return actorLogin
    ? `@${actorLogin} mentioned your GitHub account`
    : "Someone mentioned your GitHub account";
}

/**
 * True when this email may mention the user on GitHub (its own comment text
 * `@`-mentions someone) or its thread is already flagged. The cheap no-LLM
 * paths (learned rules, local model, incremental re-check) key on the sender
 * or keep the old score, so such emails go to the full priority path, which
 * checks the mention against the connected login and applies the urgent floor.
 */
export function hasGithubMentionSignal(
  email: MentionEmail,
  thread: Pick<EmailThread, "githubMentionedAt"> | null,
): boolean {
  return !!thread?.githubMentionedAt || mayMentionGithubUser(email);
}

/** Who mentioned the user, when the comment opener names them. */
type MentionSource = { actorLogin: string | null };

/** The breakdown row that lifts a mentioned thread to the urgent band, or null. */
export function githubMentionFloorItem(
  mention: MentionSource | null,
  breakdown: ReadonlyArray<{ value?: number }>,
): PriorityBreakdownItem | null {
  if (!mention) return null;
  const scoreSoFar = breakdown.reduce(
    (sum, item) => sum + (item.value || 0),
    0,
  );
  const value = GITHUB_MENTION_PRIORITY_SCORE - scoreSoFar;
  if (value <= 0) return null;
  return {
    factor: GITHUB_MENTION_FACTOR,
    value,
    description: `${describeMention(mention.actorLogin)} — GitHub mentions are never rated below Urgent`,
  };
}

/**
 * The LLM's priority result with the GitHub-mention floor applied: a mentioned
 * thread scores at least Urgent whatever the model said. Unchanged otherwise.
 */
export function withGithubMentionFloor<
  T extends { breakdown: PriorityBreakdownItem[]; finalScore: number },
>(result: T, mention: MentionSource | null): T {
  const item = githubMentionFloorItem(mention, result.breakdown);
  if (!item) return result;
  return {
    ...result,
    breakdown: [...result.breakdown, item],
    finalScore: result.finalScore + item.value,
  };
}

/**
 * Over the plan's volume cap no AI runs, so a mention would keep the thread's
 * old (usually zero) score. Lifts it to the urgent band and flags the thread;
 * never lowers a score. Returns true when the email mentioned the user.
 */
export function applyGithubMentionWithoutAi(
  thread: EmailThread,
  email: MentionEmail,
  connectedLogin: string | null,
): boolean {
  const mention = detectGithubUserMention(email, connectedLogin);
  if (!mention) return false;
  thread.githubMentionedAt = email.receivedAt;
  if ((thread.priorityScore ?? 0) >= GITHUB_MENTION_PRIORITY_SCORE) return true;
  const reason = describeMention(mention.actorLogin);
  thread.priorityScore = GITHUB_MENTION_PRIORITY_SCORE;
  thread.prioritySource = "rule";
  thread.priorityExplanation = {
    score: GITHUB_MENTION_PRIORITY_SCORE,
    breakdown: [
      {
        factor: GITHUB_MENTION_FACTOR,
        value: GITHUB_MENTION_PRIORITY_SCORE,
        description: `${reason} — AI scoring was skipped (plan email limit reached)`,
      },
    ],
    dimensions: {
      urgency: { score: GITHUB_MENTION_PRIORITY_SCORE, reasons: [reason] },
      goalAlignment: { score: 0, reasons: [] },
      vipContact: { score: 0, reasons: [] },
      sentiment: { score: 0, type: SENTIMENT_TYPES.NEUTRAL, reasons: [] },
    },
    calculatedAt: new Date().toISOString(),
  };
  return true;
}
