import {
  WORK_ITEM_EVENTS,
  WORK_ITEM_KEY_SEPARATOR,
  WORK_ITEM_SOURCES,
  WorkItemSource,
} from "../work-item.constants";
import type {
  WorkItemEmail,
  WorkItemParser,
  WorkItemRef,
} from "../work-item.types";
import {
  detectEventFromPhrases,
  eventForActor,
  isAutomationSender,
  notificationScanText,
  senderAddress,
  senderDomain,
} from "./notification-text.helper";

/** `PROJ-123` / `ENG-42` — the issue-key shape Jira and Linear share. */
const TRACKER_ISSUE_KEY_PATTERN = /\b([A-Z][A-Z0-9_]{1,9}-\d+)\b/;

const JIRA_CLOUD_DOMAIN_SUFFIX = ".atlassian.net";
/**
 * Jira's "made an update" email lists each changed field as
 * `<Field> : <old><new>` (`Status : To DoIn Progress`). A description that
 * merely mentions a status reads `Status: Blocked`, without the spaced colon.
 */
const JIRA_STATUS_FIELD_CHANGE_PATTERN = /\bStatus : \S/;
/** Self-hosted Jira mails from `jira@<company domain>`. */
const JIRA_SENDER_PREFIX = "jira@";
const JIRA_BROWSE_URL_PATTERN =
  /https:\/\/([a-z0-9-]+)\.atlassian\.net\/browse\/([A-Z][A-Z0-9_]{1,9}-\d+)/g;

const LINEAR_SENDER_DOMAIN = "linear.app";
const LINEAR_ISSUE_URL_PATTERN =
  /https:\/\/linear\.app\/[a-z0-9-]+\/issue\/([A-Z][A-Z0-9]{0,9}-\d+)/i;

const CLICKUP_SENDER_DOMAINS: readonly string[] = [
  "clickup.com",
  "tasks.clickup.com",
];
/** `app.clickup.com/t/86abc123` or `app.clickup.com/t/<team>/CUSTOM-12`. */
const CLICKUP_TASK_URL_PATTERN =
  /https:\/\/app\.clickup\.com\/t\/(?:\d+\/)?([A-Za-z0-9_-]+)/;

function buildKey(source: WorkItemSource, ...segments: string[]): string {
  return [source, ...segments].join(WORK_ITEM_KEY_SEPARATOR);
}

/**
 * Trackers carry no machine-readable event, so it comes from the email's
 * opening phrase (shared table), and anything an automation rule did is bot
 * activity.
 */
function buildRef(
  source: WorkItemSource,
  key: string,
  email: WorkItemEmail,
  text: string,
): WorkItemRef {
  return {
    source,
    key,
    relatedKeys: [],
    aliasKeys: [],
    event: eventForActor(
      detectEventFromPhrases(text),
      isAutomationSender(email.from),
    ),
  };
}

function isJiraSender(from: string): boolean {
  const domain = senderDomain(from);
  return (
    domain.endsWith(JIRA_CLOUD_DOMAIN_SUFFIX) ||
    senderAddress(from).startsWith(JIRA_SENDER_PREFIX)
  );
}

/**
 * Jira Cloud mails from `jira@<site>.atlassian.net` and puts the issue key in
 * the subject (`[JIRA] (PROJ-12) Title`, `PROJ-12 Title`). Issue keys are only
 * unique per site, so the site is part of the key.
 */
function parseJira(email: WorkItemEmail): WorkItemRef | null {
  if (!isJiraSender(email.from)) {
    return null;
  }
  const text = notificationScanText(email);
  const browseLinks = [...text.matchAll(JIRA_BROWSE_URL_PATTERN)];
  const linkedIssueKeys = new Set(browseLinks.map((link) => link[2]));
  // A digest ("your weekly update") links many issues and is about none of
  // them, so a link only names the item when it is the only issue linked.
  const issueKey =
    TRACKER_ISSUE_KEY_PATTERN.exec(email.subject ?? "")?.[1] ??
    (linkedIssueKeys.size === 1 ? browseLinks[0][2] : undefined);
  if (!issueKey) {
    return null;
  }
  const site =
    browseLinks[0]?.[1] ??
    senderDomain(email.from).replace(JIRA_CLOUD_DOMAIN_SUFFIX, "");
  const ref = buildRef(
    WORK_ITEM_SOURCES.JIRA,
    buildKey(WORK_ITEM_SOURCES.JIRA, site, issueKey),
    email,
    text,
  );
  return ref.event === WORK_ITEM_EVENTS.UPDATED &&
    JIRA_STATUS_FIELD_CHANGE_PATTERN.test(text)
    ? { ...ref, event: WORK_ITEM_EVENTS.STATUS_CHANGED }
    : ref;
}

/**
 * Linear mails from `notifications@linear.app`. The workspace is left out of
 * the key because not every template links the issue; a user is rarely in two
 * workspaces whose teams share a prefix.
 */
function parseLinear(email: WorkItemEmail): WorkItemRef | null {
  if (senderDomain(email.from) !== LINEAR_SENDER_DOMAIN) {
    return null;
  }
  const text = notificationScanText(email);
  const fromUrl = LINEAR_ISSUE_URL_PATTERN.exec(text);
  const issueKey =
    TRACKER_ISSUE_KEY_PATTERN.exec(email.subject ?? "")?.[1] ?? fromUrl?.[1];
  if (!issueKey) {
    return null;
  }
  return buildRef(
    WORK_ITEM_SOURCES.LINEAR,
    buildKey(WORK_ITEM_SOURCES.LINEAR, issueKey.toUpperCase()),
    email,
    text,
  );
}

/** ClickUp subjects carry the task name only; the task link carries its id. */
function parseClickUp(email: WorkItemEmail): WorkItemRef | null {
  const domain = senderDomain(email.from);
  if (!CLICKUP_SENDER_DOMAINS.includes(domain)) {
    return null;
  }
  const text = notificationScanText(email);
  const taskId = CLICKUP_TASK_URL_PATTERN.exec(text)?.[1];
  if (!taskId) {
    return null;
  }
  return buildRef(
    WORK_ITEM_SOURCES.CLICKUP,
    buildKey(WORK_ITEM_SOURCES.CLICKUP, taskId),
    email,
    text,
  );
}

export const JIRA_WORK_ITEM_PARSER: WorkItemParser = {
  source: WORK_ITEM_SOURCES.JIRA,
  parse: parseJira,
};

export const LINEAR_WORK_ITEM_PARSER: WorkItemParser = {
  source: WORK_ITEM_SOURCES.LINEAR,
  parse: parseLinear,
};

export const CLICKUP_WORK_ITEM_PARSER: WorkItemParser = {
  source: WORK_ITEM_SOURCES.CLICKUP,
  parse: parseClickUp,
};
