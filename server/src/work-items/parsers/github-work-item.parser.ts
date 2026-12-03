import {
  GITHUB_NOTIFICATION_EVENTS,
  GITHUB_NOTIFICATION_REASONS,
  GithubNotificationEvent,
  GithubNotificationReason,
} from "../../constants/github-notification.constants";
import { isGitHubNotificationEmail } from "../../github/github.service";
import { detectGithubNotificationFacts } from "../../github/github-notification-facts.util";
import {
  WORK_ITEM_KEY_SEPARATOR,
  WORK_ITEM_SOURCES,
} from "../work-item.constants";
import type {
  WorkItemEmail,
  WorkItemParser,
  WorkItemRef,
} from "../work-item.types";
import { notificationScanText } from "./notification-text.helper";

const REPO = "[A-Za-z0-9_.-]+\\/[A-Za-z0-9_.-]+";

/** `[owner/repo] Title (PR #12)` / `Re: [owner/repo] Title (Issue #12)`. */
const ITEM_SUBJECT_PATTERN = new RegExp(
  `\\[(${REPO})\\][^]*\\((?:PR|Issue) #(\\d+)\\)\\s*$`,
  "i",
);

/** `[owner/repo] Run failed: CI - branch-name (abc1234)` — GitHub Actions. */
const CI_RUN_SUBJECT_PATTERN = new RegExp(
  `\\[(${REPO})\\]\\s+Run\\s+[a-z ]+:\\s+.+?\\s+-\\s+(\\S+)\\s+\\([0-9a-f]{7,40}\\)\\s*$`,
  "i",
);

/** The footer's "view it on GitHub" link names the item the email is about. */
const FOOTER_ITEM_URL_PATTERN = new RegExp(
  `view it on GitHub[^h]{0,40}https://github\\.com/(${REPO})/(?:pull|issues)/(\\d+)`,
  "i",
);

/**
 * Closing keywords GitHub itself honours (`Fixes #12`, `closes owner/repo#12`,
 * `resolves https://github.com/owner/repo/issues/12`).
 */
const CLOSING_REFERENCE_PATTERN = new RegExp(
  `\\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\\s*:?\\s+(?:https://github\\.com/(${REPO})/issues/(\\d+)|(${REPO})?#(\\d+))`,
  "gi",
);

const NEEDS_YOU_EVENTS: ReadonlySet<GithubNotificationEvent> = new Set([
  GITHUB_NOTIFICATION_EVENTS.REVIEW_REQUESTED,
  GITHUB_NOTIFICATION_EVENTS.ASSIGNED,
  GITHUB_NOTIFICATION_EVENTS.MENTIONED,
]);

const NEEDS_YOU_REASONS: ReadonlySet<GithubNotificationReason> = new Set([
  GITHUB_NOTIFICATION_REASONS.MENTION,
  GITHUB_NOTIFICATION_REASONS.TEAM_MENTION,
  GITHUB_NOTIFICATION_REASONS.REVIEW_REQUESTED,
  GITHUB_NOTIFICATION_REASONS.ASSIGN,
]);

const CI_BRANCH_SEGMENT = "branch";

/** PRs and issues share one number space per repo, so one key fits both. */
export function githubItemKey(repo: string, itemNumber: string): string {
  return [WORK_ITEM_SOURCES.GITHUB, `${repo.toLowerCase()}#${itemNumber}`].join(
    WORK_ITEM_KEY_SEPARATOR,
  );
}

function githubBranchKey(repo: string, branch: string): string {
  return [
    WORK_ITEM_SOURCES.GITHUB,
    repo.toLowerCase(),
    CI_BRANCH_SEGMENT,
    branch,
  ].join(WORK_ITEM_KEY_SEPARATOR);
}

function findItem(
  subject: string,
  text: string,
): { repo: string; itemNumber: string } | null {
  const fromSubject = ITEM_SUBJECT_PATTERN.exec(subject);
  if (fromSubject) {
    return { repo: fromSubject[1], itemNumber: fromSubject[2] };
  }
  const fromFooter = FOOTER_ITEM_URL_PATTERN.exec(text);
  return fromFooter ? { repo: fromFooter[1], itemNumber: fromFooter[2] } : null;
}

function findClosedIssueKeys(
  text: string,
  repo: string,
  ownKey: string,
): string[] {
  const keys = new Set<string>();
  for (const match of text.matchAll(CLOSING_REFERENCE_PATTERN)) {
    const [, urlRepo, urlNumber, refRepo, refNumber] = match;
    const key = urlRepo
      ? githubItemKey(urlRepo, urlNumber)
      : githubItemKey(refRepo ?? repo, refNumber);
    if (key !== ownKey) {
      keys.add(key);
    }
  }
  return [...keys];
}

function isAddressedToUser(email: WorkItemEmail): boolean {
  const facts = detectGithubNotificationFacts(
    email.from,
    email.subject,
    email.body,
    email.htmlBody,
  );
  if (!facts) {
    return false;
  }
  return (
    NEEDS_YOU_EVENTS.has(facts.event) ||
    (facts.reason !== null && NEEDS_YOU_REASONS.has(facts.reason))
  );
}

function parseGithubNotification(email: WorkItemEmail): WorkItemRef | null {
  if (!isGitHubNotificationEmail(email.from)) {
    return null;
  }
  const subject = email.subject ?? "";
  const ciRun = CI_RUN_SUBJECT_PATTERN.exec(subject);
  if (ciRun) {
    // A run email names its branch, not its PR, so repeated runs on one
    // branch form their own item rather than guessing which PR they belong to.
    return {
      source: WORK_ITEM_SOURCES.GITHUB,
      key: githubBranchKey(ciRun[1], ciRun[2]),
      relatedKeys: [],
      needsYou: false,
    };
  }
  const text = notificationScanText(email);
  const item = findItem(subject, text);
  if (!item) {
    return null;
  }
  const key = githubItemKey(item.repo, item.itemNumber);
  return {
    source: WORK_ITEM_SOURCES.GITHUB,
    key,
    relatedKeys: findClosedIssueKeys(text, item.repo, key),
    needsYou: isAddressedToUser(email),
  };
}

export const GITHUB_WORK_ITEM_PARSER: WorkItemParser = {
  source: WORK_ITEM_SOURCES.GITHUB,
  parse: parseGithubNotification,
};
