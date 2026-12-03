import { computeFingerprintHmac } from "../utils/hmac-email";
import { GITHUB_WORK_ITEM_PARSER } from "./parsers/github-work-item.parser";
import {
  CLICKUP_WORK_ITEM_PARSER,
  JIRA_WORK_ITEM_PARSER,
  LINEAR_WORK_ITEM_PARSER,
} from "./parsers/tracker-work-item.parsers";
import type {
  WorkItemEmail,
  WorkItemParser,
  WorkItemRef,
} from "./work-item.types";

/**
 * Every parser checks its own sender first, so order only matters if two tools
 * ever claimed the same sender. Adding a tool = adding a parser here.
 */
export const DEFAULT_WORK_ITEM_PARSERS: readonly WorkItemParser[] = [
  GITHUB_WORK_ITEM_PARSER,
  JIRA_WORK_ITEM_PARSER,
  LINEAR_WORK_ITEM_PARSER,
  CLICKUP_WORK_ITEM_PARSER,
];

/**
 * The work item a notification email is about, or null for mail no parser
 * recognises (people, newsletters, unknown tools) — such mail keeps the mail
 * provider's own threading untouched.
 */
export function extractWorkItem(
  email: WorkItemEmail,
  parsers: readonly WorkItemParser[] = DEFAULT_WORK_ITEM_PARSERS,
): WorkItemRef | null {
  for (const parser of parsers) {
    const ref = parser.parse(email);
    if (ref) {
      return ref;
    }
  }
  return null;
}

/**
 * The stored form of a key. Repo, project and task identifiers are as private
 * as the subject they come from (which is encrypted), but grouping only needs
 * equality, so a keyed fingerprint is stored instead of the key itself.
 */
export function fingerprintWorkItemKey(key: string): string {
  return computeFingerprintHmac(key);
}
