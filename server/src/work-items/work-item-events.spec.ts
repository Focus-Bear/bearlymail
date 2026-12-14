import {
  CLICKUP_TASK,
  GITHUB_BRANCH_RUN_FAILED,
  GITHUB_LIFECYCLE,
  GITHUB_TITLE_REFERENCE_PR,
  JIRA_TICKET,
  JIRA_WEEKLY_DIGEST,
} from "./__fixtures__/notification-emails.fixture";
import { WORK_ITEM_EVENTS } from "./work-item.constants";
import { extractWorkItem } from "./work-item-extractor";

const PR_KEY = "github:example-org/example-app#512";
const ISSUE_KEY = "github:example-org/example-app#101";
const PR_TITLE_KEY =
  "github:example-org/example-app:title:fix(blocking): close picture-in-picture windows";

describe("work-item events — GitHub lifecycle", () => {
  it.each([
    ["issueOpened", WORK_ITEM_EVENTS.OPENED],
    ["prOpened", WORK_ITEM_EVENTS.OPENED],
    ["pushed", WORK_ITEM_EVENTS.PUSHED],
    ["botReview", WORK_ITEM_EVENTS.BOT_ACTIVITY],
    ["ciFailed", WORK_ITEM_EVENTS.CI_FAILED],
    ["ciFailedAgain", WORK_ITEM_EVENTS.CI_FAILED],
    ["mention", WORK_ITEM_EVENTS.MENTIONED],
    ["approved", WORK_ITEM_EVENTS.APPROVED],
    ["merged", WORK_ITEM_EVENTS.MERGED],
  ] as const)("reads %s as %s", (name, event) => {
    expect(extractWorkItem(GITHUB_LIFECYCLE[name])?.event).toBe(event);
  });

  it('reads a mention in GitHub\'s newer template, which repeats the subject and says "this email because"', () => {
    const { subject } = GITHUB_LIFECYCLE.mention;
    const ref = extractWorkItem({
      ...GITHUB_LIFECYCLE.mention,
      body: `${subject}dana-dev left a comment (example-org/example-app#512)\n@jo-owner can you look?\nYou are receiving this email because you were mentioned.`,
    });
    expect(ref?.key).toBe(PR_KEY);
    expect(ref?.event).toBe(WORK_ITEM_EVENTS.MENTIONED);
  });

  it("gives every PR notification the PR's key and title alias", () => {
    for (const name of [
      "prOpened",
      "pushed",
      "botReview",
      "mention",
      "approved",
      "merged",
    ] as const) {
      const ref = extractWorkItem(GITHUB_LIFECYCLE[name]);
      expect(ref?.key).toBe(PR_KEY);
      expect(ref?.aliasKeys).toEqual([PR_TITLE_KEY]);
    }
  });

  it("keys a PR's Actions run emails by the PR title, so they find the PR", () => {
    expect(extractWorkItem(GITHUB_LIFECYCLE.ciFailed)?.key).toBe(PR_TITLE_KEY);
    expect(extractWorkItem(GITHUB_LIFECYCLE.ciFailedAgain)?.key).toBe(
      PR_TITLE_KEY,
    );
  });

  it("ties the PR to the issue it fixes", () => {
    expect(extractWorkItem(GITHUB_LIFECYCLE.prOpened)?.relatedKeys).toEqual([
      ISSUE_KEY,
    ]);
  });

  it("ties a PR to the issue its title names as (#N)", () => {
    const ref = extractWorkItem(GITHUB_TITLE_REFERENCE_PR);
    expect(ref?.key).toBe("github:example-org/example-app#530");
    expect(ref?.relatedKeys).toEqual([ISSUE_KEY]);
  });

  it("still groups push runs by branch, as passed or failed", () => {
    const ref = extractWorkItem(GITHUB_BRANCH_RUN_FAILED);
    expect(ref?.key).toBe(
      "github:example-org/example-app:branch:cluster/focus-followups",
    );
    expect(ref?.event).toBe(WORK_ITEM_EVENTS.CI_FAILED);
    expect(
      extractWorkItem({
        ...GITHUB_BRANCH_RUN_FAILED,
        subject: GITHUB_BRANCH_RUN_FAILED.subject.replace(
          "Run failed",
          "Run succeeded",
        ),
      })?.event,
    ).toBe(WORK_ITEM_EVENTS.CI_PASSED);
  });
});

describe("work-item events — Jira", () => {
  it.each([
    ["descriptionEdited", WORK_ITEM_EVENTS.UPDATED],
    ["commented", WORK_ITEM_EVENTS.COMMENTED],
    ["mentioned", WORK_ITEM_EVENTS.MENTIONED],
    ["transitioned", WORK_ITEM_EVENTS.STATUS_CHANGED],
    ["statusFieldChanged", WORK_ITEM_EVENTS.STATUS_CHANGED],
    ["automation", WORK_ITEM_EVENTS.BOT_ACTIVITY],
  ] as const)("reads %s as %s", (name, event) => {
    expect(extractWorkItem(JIRA_TICKET[name])?.event).toBe(event);
  });

  it("files every template for the ticket under one key", () => {
    const keys = new Set(
      Object.values(JIRA_TICKET).map((email) => extractWorkItem(email)?.key),
    );
    expect([...keys]).toEqual(["jira:example-site:EX-252"]);
  });

  it("uses the opener, not words quoted from the description", () => {
    // The edited description says "commented" and "Status: Blocked"; the
    // opener says "made an update" and no Status field changed.
    expect(extractWorkItem(JIRA_TICKET.descriptionEdited)?.event).toBe(
      WORK_ITEM_EVENTS.UPDATED,
    );
  });

  it("does not file the weekly digest under one of the tickets it links", () => {
    expect(extractWorkItem(JIRA_WEEKLY_DIGEST)).toBeNull();
  });
});

describe("work-item events — ClickUp", () => {
  it.each([
    ["statusChanged", WORK_ITEM_EVENTS.STATUS_CHANGED],
    ["commented", WORK_ITEM_EVENTS.COMMENTED],
    ["assigned", WORK_ITEM_EVENTS.ASSIGNED],
    ["dueDateChanged", WORK_ITEM_EVENTS.UPDATED],
  ] as const)("reads %s as %s", (name, event) => {
    expect(extractWorkItem(CLICKUP_TASK[name])?.event).toBe(event);
  });

  it("files every template for the task under one key", () => {
    const refs = Object.values(CLICKUP_TASK).map((email) =>
      extractWorkItem(email),
    );
    expect(new Set(refs.map((ref) => ref?.key))).toEqual(
      new Set(["clickup:86exa123"]),
    );
  });
});
