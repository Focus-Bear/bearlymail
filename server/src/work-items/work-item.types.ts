import type { WorkItemSource } from "./work-item.constants";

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
  /** The notification asks something of the user: review, assignment, mention. */
  needsYou: boolean;
}

/** One tool's notification format. Returns null for mail it does not own. */
export interface WorkItemParser {
  source: WorkItemSource;
  parse(email: WorkItemEmail): WorkItemRef | null;
}
