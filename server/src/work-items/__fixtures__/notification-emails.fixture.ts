/**
 * Tool notifications modelled on one real week of a GitHub- and Jira-heavy
 * mailbox (December 2026). Senders, subject skeletons and body openers are the
 * tools' real templates; every person, login, repository, project, ticket and
 * title is invented.
 */
import type { WorkItemEmail } from "../work-item.types";

const GITHUB_SENDER = "notifications@github.com";
const REPO = "example-org/example-app";
const PR_URL = `https://github.com/${REPO}/pull/512`;
const ISSUE_URL = `https://github.com/${REPO}/issues/101`;
const SUBSCRIBED_FOOTER =
  "You are receiving this because you are subscribed to this thread.";
const PR_TITLE = "fix(blocking): close picture-in-picture windows";

/**
 * One issue → PR → review → CI → merge lifecycle, in the order the emails
 * arrived. Before work-item grouping these were two mail threads plus one
 * thread per CI run, filed under five different categories.
 */
export const GITHUB_LIFECYCLE = {
  issueOpened: {
    from: `Quinn QA <${GITHUB_SENDER}>`,
    subject: `[${REPO}] Picture-in-picture escapes blocking (Issue #101)`,
    body: [
      "qa-quinn created an issue (example-org/example-app#101)",
      "Steps to reproduce: start a video, go home.",
      `Reply to this email directly, view it on GitHub: ${ISSUE_URL}`,
      SUBSCRIBED_FOOTER,
    ].join("\n"),
  },
  prOpened: {
    from: `Dana Dev <${GITHUB_SENDER}>`,
    subject: `[${REPO}] ${PR_TITLE} (PR #512)`,
    body: [
      "Description of change",
      "Closes PiP windows of blocked apps.",
      "Fixes #101",
      `You can view, comment on, or merge this pull request online at: ${PR_URL}`,
      SUBSCRIBED_FOOTER,
    ].join("\n"),
  },
  pushed: {
    from: `Dana Dev <${GITHUB_SENDER}>`,
    subject: `Re: [${REPO}] ${PR_TITLE} (PR #512)`,
    body: [
      "@dana-dev pushed 2 commits.",
      "3473ba3 refine dismissal",
      `View it on GitHub: ${PR_URL}/files`,
      SUBSCRIBED_FOOTER,
    ].join("\n"),
  },
  botReview: {
    from: `"review-bot[bot]" <${GITHUB_SENDER}>`,
    subject: `Re: [${REPO}] ${PR_TITLE} (PR #512)`,
    body: [
      "review-bot[bot] left a comment (example-org/example-app#512)",
      "Code review: no issues found.",
      `Reply to this email directly, view it on GitHub: ${PR_URL}#issuecomment-1`,
      "You are receiving this because you commented.",
    ].join("\n"),
  },
  ciFailed: {
    from: `Jo Owner <${GITHUB_SENDER}>`,
    subject: `[${REPO}] PR run failed: Unit Tests - ${PR_TITLE} (e09ab2e)`,
    body: [
      "[example-org/example-app] Unit Tests workflow run",
      "Repository: example-org/example-app Workflow: Unit Tests",
      "Duration: 15 minutes",
    ].join("\n"),
  },
  ciFailedAgain: {
    from: `Jo Owner <${GITHUB_SENDER}>`,
    subject: `[${REPO}] PR run failed: UI Tests, Attempt #2 - ${PR_TITLE} (99b2dbd)`,
    body: "[example-org/example-app] UI Tests workflow run, Attempt #2",
  },
  mention: {
    from: `Dana Dev <${GITHUB_SENDER}>`,
    subject: `Re: [${REPO}] ${PR_TITLE} (PR #512)`,
    body: [
      "dana-dev left a comment (example-org/example-app#512)",
      "@jo-owner addressed your feedback, can you take another look?",
      `Reply to this email directly, view it on GitHub: ${PR_URL}#issuecomment-2`,
      "You are receiving this because you were mentioned.",
    ].join("\n"),
  },
  approved: {
    from: `Rae Reviewer <${GITHUB_SENDER}>`,
    subject: `Re: [${REPO}] ${PR_TITLE} (PR #512)`,
    body: [
      "@rae-reviewer approved this pull request.",
      `Reply to this email directly, view it on GitHub: ${PR_URL}#pullrequestreview-1`,
      SUBSCRIBED_FOOTER,
    ].join("\n"),
  },
  merged: {
    from: `Rae Reviewer <${GITHUB_SENDER}>`,
    subject: `Re: [${REPO}] ${PR_TITLE} (PR #512)`,
    body: [
      "Merged #512 into main.",
      `Reply to this email directly or view it on GitHub: ${PR_URL}#event-1`,
      SUBSCRIBED_FOOTER,
    ].join("\n"),
  },
} satisfies Record<string, WorkItemEmail>;

/** A follow-up PR that names its issue in the title instead of "Fixes #N". */
export const GITHUB_TITLE_REFERENCE_PR: WorkItemEmail = {
  from: `Dana Dev <${GITHUB_SENDER}>`,
  subject: `[${REPO}] feat: disconnect calendars (#101) (PR #530)`,
  body: [
    "Adds the disconnect button.",
    `You can view, comment on, or merge this pull request online at: https://github.com/${REPO}/pull/530`,
  ].join("\n"),
};

/** A push (not PR) Actions run: names its branch. */
export const GITHUB_BRANCH_RUN_FAILED: WorkItemEmail = {
  from: `Jo Owner <${GITHUB_SENDER}>`,
  subject: `[${REPO}] Run failed: Unit Tests - cluster/focus-followups (fd9fbbf)`,
  body: "[example-org/example-app] Unit Tests workflow run",
};

const JIRA_SENDER = "jira@example-site.atlassian.net";
const JIRA_SUBJECT = "[JIRA] (EX-252) Style guide backend: verify flagged gaps";
const JIRA_LINK = "https://example-site.atlassian.net/browse/EX-252";

/** Jira Cloud's templates for one ticket: field edit, comment, mention, transition. */
export const JIRA_TICKET = {
  descriptionEdited: {
    from: `"Lee Lead (Jira)" <${JIRA_SENDER}>`,
    subject: JIRA_SUBJECT,
    body: [
      "Lee Lead 1 made an update",
      "EXAMPLE PROJECT / EX-252",
      "Description : Backend check for the style guide. Reviewers commented on the audit earlier.",
      "Status: Blocked until the audit lands.",
      `View work item ${JIRA_LINK}`,
    ].join("\n"),
  },
  commented: {
    from: `"Max Maker (Jira)" <${JIRA_SENDER}>`,
    subject: JIRA_SUBJECT,
    body: [
      "Max Maker commented on this work item",
      "Fixed the two gaps from the audit.",
      `View work item ${JIRA_LINK}`,
    ].join("\n"),
  },
  mentioned: {
    from: `"Lee Lead (Jira)" <${JIRA_SENDER}>`,
    subject: JIRA_SUBJECT,
    body: [
      "Lee Lead mentioned you on a work item",
      "@Jo can you sign this off?",
      `View work item ${JIRA_LINK}`,
    ].join("\n"),
  },
  transitioned: {
    from: `"Max Maker (Jira)" <${JIRA_SENDER}>`,
    subject: JIRA_SUBJECT,
    body: [
      "Max Maker changed the status to In Review",
      `View work item ${JIRA_LINK}`,
    ].join("\n"),
  },
  statusFieldChanged: {
    from: `"Max Maker (Jira)" <${JIRA_SENDER}>`,
    subject: JIRA_SUBJECT,
    body: [
      "Max Maker 1 made an update",
      "EXAMPLE PROJECT / EX-252",
      "Status : To DoIn Progress",
      `View work item ${JIRA_LINK}`,
    ].join("\n"),
  },
  automation: {
    from: `"Automation for Jira" <${JIRA_SENDER}>`,
    subject: JIRA_SUBJECT,
    body: [
      "Automation for Jira commented on this work item",
      "Sprint field synced.",
      `View work item ${JIRA_LINK}`,
    ].join("\n"),
  },
} satisfies Record<string, WorkItemEmail>;

/** Jira's weekly digest links many tickets and is about none of them. */
export const JIRA_WEEKLY_DIGEST: WorkItemEmail = {
  from: `Jira <${JIRA_SENDER}>`,
  subject: "Jo Owner, here is your weekly update for 4 Dec",
  body: [
    "YOUR WEEKLY UPDATE",
    "https://example-site.atlassian.net/browse/EX-240",
    "https://example-site.atlassian.net/browse/EX-372",
  ].join("\n"),
};

const CLICKUP_SENDER = "notifications@tasks.clickup.com";
const CLICKUP_TASK_LINK = "https://app.clickup.com/t/86exa123";

/** ClickUp's templates for one task: status change, comment, assignment. */
export const CLICKUP_TASK = {
  statusChanged: {
    from: `ClickUp <${CLICKUP_SENDER}>`,
    subject: "Launch checklist",
    body: [
      "Sam Ops changed status from Open to In Progress",
      `Open task ${CLICKUP_TASK_LINK}`,
    ].join("\n"),
  },
  commented: {
    from: `ClickUp <${CLICKUP_SENDER}>`,
    subject: "Launch checklist",
    body: [
      "Sam Ops commented: copy is ready for review",
      `Open task ${CLICKUP_TASK_LINK}`,
    ].join("\n"),
  },
  assigned: {
    from: `ClickUp <${CLICKUP_SENDER}>`,
    subject: "Launch checklist",
    body: [
      "Sam Ops assigned this task to you",
      `Open task ${CLICKUP_TASK_LINK}`,
    ].join("\n"),
  },
  dueDateChanged: {
    from: `ClickUp <${CLICKUP_SENDER}>`,
    subject: "Launch checklist",
    body: [
      "Sam Ops changed due date to Fri",
      `Open task ${CLICKUP_TASK_LINK}`,
    ].join("\n"),
  },
} satisfies Record<string, WorkItemEmail>;
