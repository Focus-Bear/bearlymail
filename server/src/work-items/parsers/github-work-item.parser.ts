import {
  GITHUB_ACTOR_KINDS,
  GITHUB_NOTIFICATION_EVENTS,
  GITHUB_NOTIFICATION_REASONS,
  GithubNotificationEvent,
  GithubNotificationReason,
} from "../../constants/github-notification.constants";
import { isGitHubNotificationEmail } from "../../github/github.service";
import {
  detectGithubNotificationFacts,
  GithubNotificationFacts,
} from "../../github/github-notification-facts.util";
import {
  WORK_ITEM_EVENTS,
  WORK_ITEM_KEY_SEPARATOR,
  WORK_ITEM_SOURCES,
  WorkItemEvent,
} from "../work-item.constants";
import type {
  WorkItemEmail,
  WorkItemParser,
  WorkItemRef,
} from "../work-item.types";
import {
  eventForActor,
  notificationScanText,
} from "./notification-text.helper";

const REPO = "[A-Za-z0-9_.-]+\\/[A-Za-z0-9_.-]+";

/** `[owner/repo] Title (PR #12)` / `Re: [owner/repo] Title (Issue #12)`. */
const ITEM_SUBJECT_PATTERN = new RegExp(
  `\\[(${REPO})\\]\\s*([^]*?)\\s*\\((?:PR|Issue) #(\\d+)\\)\\s*$`,
  "i",
);

/** `[owner/repo] Run failed: CI - branch-name (abc1234)` — a push's Actions run. */
const CI_RUN_SUBJECT_PATTERN = new RegExp(
  `\\[(${REPO})\\]\\s+Run\\s+([a-z ]+):\\s+.+?\\s+-\\s+(\\S+)\\s+\\([0-9a-f]{7,40}\\)\\s*$`,
  "i",
);

/**
 * `[owner/repo] PR run failed: Unit Tests - Fix the widget (abc1234)` — a pull
 * request's Actions run. It names the PR's title, not its number, so it joins
 * the PR through the title alias every PR notification carries.
 */
const PR_CI_RUN_SUBJECT_PATTERN = new RegExp(
  `\\[(${REPO})\\]\\s+PR\\s+run\\s+([a-z ]+):\\s+[^-]+?\\s+-\\s+(.+?)\\s+\\([0-9a-f]{7,40}\\)\\s*$`,
  "i",
);

/** Run statuses GitHub reports that mean the run did not pass. */
const CI_FAILED_STATUS_PATTERN = /fail|cancel|error|timed out|startup failure/i;

/**
 * `Fix the widget (#12)` — the common convention for "this PR is for #12".
 * Only a trailing reference counts: a number mid-title is usually prose.
 */
const TITLE_ITEM_REFERENCE_PATTERN = /\(#(\d+)\)\s*$/;

const REPLY_PREFIX_PATTERN = /^(?:re|fwd?):\s*/i;
const WHITESPACE_RUN_PATTERN = /\s+/g;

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
const TITLE_SEGMENT = "title";

const EVENT_BY_GITHUB_EVENT: Record<GithubNotificationEvent, WorkItemEvent> = {
  [GITHUB_NOTIFICATION_EVENTS.OPENED]: WORK_ITEM_EVENTS.OPENED,
  [GITHUB_NOTIFICATION_EVENTS.COMMENT]: WORK_ITEM_EVENTS.COMMENTED,
  [GITHUB_NOTIFICATION_EVENTS.REVIEW_REQUESTED]:
    WORK_ITEM_EVENTS.REVIEW_REQUESTED,
  [GITHUB_NOTIFICATION_EVENTS.REVIEW_APPROVED]: WORK_ITEM_EVENTS.APPROVED,
  [GITHUB_NOTIFICATION_EVENTS.CHANGES_REQUESTED]:
    WORK_ITEM_EVENTS.CHANGES_REQUESTED,
  [GITHUB_NOTIFICATION_EVENTS.PUSH]: WORK_ITEM_EVENTS.PUSHED,
  [GITHUB_NOTIFICATION_EVENTS.MERGED]: WORK_ITEM_EVENTS.MERGED,
  [GITHUB_NOTIFICATION_EVENTS.CLOSED]: WORK_ITEM_EVENTS.CLOSED,
  [GITHUB_NOTIFICATION_EVENTS.REOPENED]: WORK_ITEM_EVENTS.REOPENED,
  [GITHUB_NOTIFICATION_EVENTS.ASSIGNED]: WORK_ITEM_EVENTS.ASSIGNED,
  [GITHUB_NOTIFICATION_EVENTS.MENTIONED]: WORK_ITEM_EVENTS.MENTIONED,
  [GITHUB_NOTIFICATION_EVENTS.OTHER]: WORK_ITEM_EVENTS.OTHER,
};

const MENTION_REASONS: ReadonlySet<GithubNotificationReason> = new Set([
  GITHUB_NOTIFICATION_REASONS.MENTION,
  GITHUB_NOTIFICATION_REASONS.TEAM_MENTION,
]);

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

/**
 * A PR's title as both its notifications and its run emails print it, so the
 * two meet on one key. Case and spacing are normalised; the title is hashed
 * before it is stored, like every key.
 */
function githubTitleKey(repo: string, title: string): string {
  const normalisedTitle = title
    .replace(WHITESPACE_RUN_PATTERN, " ")
    .trim()
    .toLowerCase();
  return [
    WORK_ITEM_SOURCES.GITHUB,
    repo.toLowerCase(),
    TITLE_SEGMENT,
    normalisedTitle,
  ].join(WORK_ITEM_KEY_SEPARATOR);
}

interface GithubItem {
  repo: string;
  itemNumber: string;
  /** The title as the subject prints it; null when found from the footer. */
  title: string | null;
}

function findItem(subject: string, text: string): GithubItem | null {
  const fromSubject = ITEM_SUBJECT_PATTERN.exec(
    subject.replace(REPLY_PREFIX_PATTERN, ""),
  );
  if (fromSubject) {
    return {
      repo: fromSubject[1],
      title: fromSubject[2] || null,
      itemNumber: fromSubject[3],
    };
  }
  const fromFooter = FOOTER_ITEM_URL_PATTERN.exec(text);
  return fromFooter
    ? { repo: fromFooter[1], itemNumber: fromFooter[2], title: null }
    : null;
}

function findTitleReferenceKey(item: GithubItem, ownKey: string): string[] {
  const itemNumber = item.title
    ? TITLE_ITEM_REFERENCE_PATTERN.exec(item.title)?.[1]
    : undefined;
  if (!itemNumber) {
    return [];
  }
  const key = githubItemKey(item.repo, itemNumber);
  return key === ownKey ? [] : [key];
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

function isAddressedToUser(facts: GithubNotificationFacts | null): boolean {
  if (!facts) {
    return false;
  }
  return (
    NEEDS_YOU_EVENTS.has(facts.event) ||
    (facts.reason !== null && NEEDS_YOU_REASONS.has(facts.reason))
  );
}

function workItemEventOf(facts: GithubNotificationFacts | null): WorkItemEvent {
  if (!facts) {
    return WORK_ITEM_EVENTS.OTHER;
  }
  const isMentionComment =
    facts.event === GITHUB_NOTIFICATION_EVENTS.COMMENT &&
    facts.reason !== null &&
    MENTION_REASONS.has(facts.reason);
  const event = isMentionComment
    ? WORK_ITEM_EVENTS.MENTIONED
    : EVENT_BY_GITHUB_EVENT[facts.event];
  return eventForActor(event, facts.actorKind === GITHUB_ACTOR_KINDS.BOT);
}

function ciEventOf(status: string): WorkItemEvent {
  return CI_FAILED_STATUS_PATTERN.test(status)
    ? WORK_ITEM_EVENTS.CI_FAILED
    : WORK_ITEM_EVENTS.CI_PASSED;
}

function ciRunRef(key: string, status: string): WorkItemRef {
  return {
    source: WORK_ITEM_SOURCES.GITHUB,
    key,
    relatedKeys: [],
    aliasKeys: [],
    needsYou: false,
    event: ciEventOf(status),
  };
}

function parseGithubNotification(email: WorkItemEmail): WorkItemRef | null {
  if (!isGitHubNotificationEmail(email.from)) {
    return null;
  }
  const subject = email.subject ?? "";
  const prRun = PR_CI_RUN_SUBJECT_PATTERN.exec(subject);
  if (prRun) {
    // Keyed by the PR's title; the thread helper finds the PR under that
    // alias and joins its item. Until the PR is known, runs group by title.
    return ciRunRef(githubTitleKey(prRun[1], prRun[3]), prRun[2]);
  }
  const branchRun = CI_RUN_SUBJECT_PATTERN.exec(subject);
  if (branchRun) {
    // A push run names its branch, not a PR, so repeated runs on one branch
    // form their own item rather than guessing which PR they belong to.
    return ciRunRef(githubBranchKey(branchRun[1], branchRun[3]), branchRun[2]);
  }
  const text = notificationScanText(email);
  const item = findItem(subject, text);
  if (!item) {
    return null;
  }
  const key = githubItemKey(item.repo, item.itemNumber);
  const facts = detectGithubNotificationFacts(
    email.from,
    subject,
    email.body,
    email.htmlBody,
  );
  return {
    source: WORK_ITEM_SOURCES.GITHUB,
    key,
    relatedKeys: [
      ...new Set([
        ...findClosedIssueKeys(text, item.repo, key),
        ...findTitleReferenceKey(item, key),
      ]),
    ],
    aliasKeys: item.title ? [githubTitleKey(item.repo, item.title)] : [],
    needsYou: isAddressedToUser(facts),
    event: workItemEventOf(facts),
  };
}

export const GITHUB_WORK_ITEM_PARSER: WorkItemParser = {
  source: WORK_ITEM_SOURCES.GITHUB,
  parse: parseGithubNotification,
};
