import type { WorkItemEvent, WorkItemSource } from "./work-item.constants";

/** The stored fields of an email that work-item parsers read. */
export interface WorkItemEmail {
  from: string;
  subject: string;
  body?: string | null;
  htmlBody?: string | null;
}

/** What a notification email says about the work item it concerns. */
export interface WorkItemRef {
  source: WorkItemSource;
  /** Canonical plaintext key, e.g. `github:owner/repo#12`. Never stored as is. */
  key: string;
  /**
   * Keys of items this notification says it belongs to — a PR that "Fixes #12"
   * belongs to issue #12's item, so the PR joins the issue's group when the
   * issue is already known.
   */
  relatedKeys: string[];
  /**
   * Other names the same item is known by in notifications that cannot carry
   * its key. A GitHub PR's run emails name its title, not its number, so a PR
   * notification also answers to `github:owner/repo:title:<title>`.
   */
  aliasKeys: string[];
  /** The notification asks something of the user: review, assignment, mention. */
  needsYou: boolean;
  /** What happened, in the tool-independent vocabulary. */
  event: WorkItemEvent;
}

/** One tool's notification format. Returns null for mail it does not own. */
export interface WorkItemParser {
  source: WorkItemSource;
  parse(email: WorkItemEmail): WorkItemRef | null;
}

/** One step of an item's history: an event and how many times in a row. */
export interface WorkItemSummaryStep {
  event: WorkItemEvent;
  count: number;
}

/**
 * An item's rolling history across all its notifications, oldest first:
 * "opened → 3 comments → CI failed ×2 → merged", with low-signal events
 * (pushes, field edits, green CI, bots) folded into `quietCount`.
 */
export interface WorkItemSummary {
  steps: WorkItemSummaryStep[];
  /** Steps dropped from the front so `steps` stays short. */
  omittedSteps: number;
  quietCount: number;
  /** Every notification of the item, quiet ones included. */
  total: number;
}
