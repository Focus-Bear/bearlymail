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
