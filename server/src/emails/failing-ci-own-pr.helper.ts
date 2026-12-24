import type { EmailThread } from "../database/entities/email-thread.entity";
import type { PriorityBreakdownItem } from "./priority-explanation.types";

const CHECKS_STATE_FAILING = "failing";
const GITHUB_AUTHOR_TYPE_BOT = "Bot";
const FAILING_CHECKS_PREVIEW_COUNT = 2;
const FAILING_CI_PRIORITY_BUMP = 20;

/**
 * Detect failing CI on a PR authored by the connected user. Returns a
 * human-readable description for the priority breakdown, or null when the
 * condition doesn't apply (thread isn't a PR, CI isn't failing, the user
 * isn't the author, etc.).
 *
 * Bot-authored PRs are deliberately excluded — failing CI on Renovate is
 * noise, not a signal to escalate priority.
 */
function detectFailingCiOnOwnPr(
  thread: EmailThread | null,
  githubUsername: string | null,
): string | null {
  if (!thread?.githubMetadata?.links?.length || !githubUsername) {
    return null;
  }
  const lowerLogin = githubUsername.toLowerCase();
  for (const link of thread.githubMetadata.links) {
    const { status } = link;
    if (!status || status.checks?.state !== CHECKS_STATE_FAILING) {
      continue;
    }
    const { author } = status;
    if (!author || author.type === GITHUB_AUTHOR_TYPE_BOT) {
      continue;
    }
    if (author.login.toLowerCase() !== lowerLogin) {
      continue;
    }

    const failing = status.checks.failingChecks ?? [];
    const preview =
      failing.slice(0, FAILING_CHECKS_PREVIEW_COUNT).join(", ") || "CI";
    return `${preview} failing on ${link.owner}/${link.repo}#${link.number}`;
  }
  return null;
}

/** The priority bump for failing CI on the user's own PR, or null. */
export function failingCiOnOwnPrItem(
  thread: EmailThread | null,
  githubUsername: string | null,
): PriorityBreakdownItem | null {
  const description = detectFailingCiOnOwnPr(thread, githubUsername);
  return description
    ? {
        factor: "💥 CI failing on your PR",
        value: FAILING_CI_PRIORITY_BUMP,
        description,
      }
    : null;
}
