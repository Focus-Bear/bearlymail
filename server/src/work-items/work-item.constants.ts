/**
 * Vocabulary for "work items": the PR, issue, ticket or task that a tool
 * notification (GitHub, Jira, Linear, ClickUp, …) is about. Every tool sends a
 * separate email per event (assigned, PR opened, comment, CI run, merged), and
 * the mail provider threads them by its own rules, so one piece of work used to
 * reach the inbox as several unrelated threads — often filed under different
 * categories. Notifications that share a work-item key are treated as one item.
 */

import { BOOLEAN_STRING_VALUES } from "../constants/domain-types";

/** Tools whose notifications we can tie to a work item. */
export const WORK_ITEM_SOURCES = {
  GITHUB: "github",
  JIRA: "jira",
  LINEAR: "linear",
  CLICKUP: "clickup",
} as const;

export type WorkItemSource =
  (typeof WORK_ITEM_SOURCES)[keyof typeof WORK_ITEM_SOURCES];

/**
 * What a notification says happened to its work item, in one vocabulary shared
 * by every tool: a GitHub "Merged #12", a Jira "changed the status" and a
 * ClickUp "changed status from Open" all map here, so an item's history can be
 * summarised the same way whichever tool sent it. Stored per email
 * (`emails.workItemEvent`), so the values are persisted — never rename them.
 */
export const WORK_ITEM_EVENTS = {
  OPENED: "opened",
  COMMENTED: "commented",
  MENTIONED: "mentioned",
  ASSIGNED: "assigned",
  REVIEW_REQUESTED: "review_requested",
  APPROVED: "approved",
  CHANGES_REQUESTED: "changes_requested",
  STATUS_CHANGED: "status_changed",
  PUSHED: "pushed",
  UPDATED: "updated",
  CI_FAILED: "ci_failed",
  CI_PASSED: "ci_passed",
  MERGED: "merged",
  CLOSED: "closed",
  REOPENED: "reopened",
  /** Anything an automation account did besides opening or closing the item. */
  BOT_ACTIVITY: "bot_activity",
  OTHER: "other",
} as const;

export type WorkItemEvent =
  (typeof WORK_ITEM_EVENTS)[keyof typeof WORK_ITEM_EVENTS];

/**
 * Events that rarely need a person: new commits, field edits, green CI, bot
 * chatter and unrecognised templates. The rolling summary folds them into one
 * "quiet updates" count instead of listing them as steps.
 */
export const LOW_SIGNAL_WORK_ITEM_EVENTS: ReadonlySet<WorkItemEvent> = new Set([
  WORK_ITEM_EVENTS.PUSHED,
  WORK_ITEM_EVENTS.UPDATED,
  WORK_ITEM_EVENTS.CI_PASSED,
  WORK_ITEM_EVENTS.BOT_ACTIVITY,
  WORK_ITEM_EVENTS.OTHER,
]);

/** Joins a key's segments: `github:owner/repo#12`, `jira:acme:PROJ-7`. */
export const WORK_ITEM_KEY_SEPARATOR = ":";

/**
 * `email_threads.categorySource` written when a thread's category was aligned
 * to the rest of its work item rather than decided from its own email.
 */
export const WORK_ITEM_CATEGORY_SOURCE = "work_item";

/** Stored on a thread whose category was aligned to its work item. */
export const WORK_ITEM_ALIGNED_EXPLANATION =
  "Filed with the other notifications about the same PR, issue or task.";

/** Bounds regex work on pathological bodies; keys and links sit near the top. */
export const WORK_ITEM_MAX_SCAN_CHARS = 20000;

/**
 * Kill switch. On by default for every user: it only touches threads whose
 * notifications carry a recognised work-item key, and it never moves a
 * category a user or a deterministic rule set. Read fresh on each call so it
 * can be toggled without a redeploy.
 */
export const WORK_ITEM_GROUPING = {
  enabled(): boolean {
    return (
      process.env.WORK_ITEM_GROUPING_ENABLED !== BOOLEAN_STRING_VALUES.FALSE
    );
  },
};

/**
 * One category per item for its whole life. With it on, once a work-item
 * thread has a category, later automated decisions about the same item (a
 * "Merged" rule, an LLM re-run on a bot comment) leave it where it is: only the
 * user moves an item, and alignment files a new thread of the item (a PR
 * joining its issue) with the rest of the item — even over a rule. Off restores
 * the per-email behaviour where each event could refile the item. Read fresh on
 * each call so it can be toggled without a redeploy.
 */
export const WORK_ITEM_STICKY_CATEGORY = {
  enabled(): boolean {
    return (
      WORK_ITEM_GROUPING.enabled() &&
      process.env.WORK_ITEM_STICKY_CATEGORY_ENABLED !==
        BOOLEAN_STRING_VALUES.FALSE
    );
  },
};

/** Steps the rolling summary keeps; older steps are counted, not listed. */
export const WORK_ITEM_SUMMARY_MAX_STEPS = 6;
