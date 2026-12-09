import { WORK_ITEM_EVENTS, WORK_ITEM_SOURCES } from "./work-item.constants";
import type { WorkItemEmail } from "./work-item.types";
import { extractWorkItem, fingerprintWorkItemKey } from "./work-item-extractor";

// Synthetic notification shapes only — no real mailbox content.
const GITHUB_FROM = "octocat <notifications@github.com>";
const GITHUB_BOT_FROM = "ci-bot[bot] <notifications@github.com>";

function github(overrides: Partial<WorkItemEmail>): WorkItemEmail {
  return {
    from: GITHUB_FROM,
    subject: "[acme/widgets] Add a widget (PR #42)",
    body: "Reply to this email directly, view it on GitHub: https://github.com/acme/widgets/pull/42",
    ...overrides,
  };
}

describe("extractWorkItem — GitHub", () => {
  it("keys a PR notification by repo and number", () => {
    expect(extractWorkItem(github({}))).toEqual(
      expect.objectContaining({
        source: WORK_ITEM_SOURCES.GITHUB,
        key: "github:acme/widgets#42",
      }),
    );
  });

  it("gives an issue and its follow-up replies the same key", () => {
    const opened = extractWorkItem(
      github({ subject: "[acme/widgets] Widgets are slow (Issue #7)" }),
    );
    const reply = extractWorkItem(
      github({ subject: "Re: [acme/widgets] Widgets are slow (Issue #7)" }),
    );
    expect(opened?.key).toBe("github:acme/widgets#7");
    expect(reply?.key).toBe(opened?.key);
  });

  it("ignores repo case so renamed-case subjects stay one item", () => {
    expect(
      extractWorkItem(
        github({ subject: "[Acme/Widgets] Add a widget (PR #42)" }),
      )?.key,
    ).toBe("github:acme/widgets#42");
  });

  it("falls back to the footer link when the subject has no item marker", () => {
    const ref = extractWorkItem(
      github({
        subject: "[acme/widgets] Add a widget",
        body: "LGTM\n\nReply to this email directly, view it on GitHub: https://github.com/acme/widgets/issues/9#issuecomment-1",
      }),
    );
    expect(ref?.key).toBe("github:acme/widgets#9");
  });

  it("groups Actions run emails by repo and branch", () => {
    const first = extractWorkItem(
      github({
        from: GITHUB_BOT_FROM,
        subject:
          "[acme/widgets] Run failed: CI - feature/faster-widgets (abc1234)",
        body: "",
      }),
    );
    const second = extractWorkItem(
      github({
        from: GITHUB_BOT_FROM,
        subject:
          "[acme/widgets] Run failed: Lint - feature/faster-widgets (def5678)",
        body: "",
      }),
    );
    expect(first?.key).toBe(
      "github:acme/widgets:branch:feature/faster-widgets",
    );
    expect(second?.key).toBe(first?.key);
    expect(first?.needsYou).toBe(false);
  });

  it("links a PR to the issues it closes", () => {
    const ref = extractWorkItem(
      github({
        body: "Fixes #7 and closes acme/gadgets#3.\nResolves https://github.com/acme/widgets/issues/8\nview it on GitHub: https://github.com/acme/widgets/pull/42",
      }),
    );
    expect(ref?.relatedKeys).toEqual([
      "github:acme/widgets#7",
      "github:acme/gadgets#3",
      "github:acme/widgets#8",
    ]);
  });

  it("does not list the item itself as related", () => {
    const ref = extractWorkItem(github({ body: "Fixes #42" }));
    expect(ref?.relatedKeys).toEqual([]);
  });

  it("flags a review request as needing the user", () => {
    const ref = extractWorkItem(
      github({
        body: "@octocat requested your review on: #42 Add a widget.\n\nYou are receiving this because your review was requested.",
      }),
    );
    expect(ref?.needsYou).toBe(true);
  });

  it("flags a direct mention as needing the user", () => {
    const ref = extractWorkItem(
      github({
        subject: "Re: [acme/widgets] Add a widget (PR #42)",
        body: "@you can you check this?\n\nYou are receiving this because you were mentioned.",
      }),
    );
    expect(ref?.needsYou).toBe(true);
  });

  it("does not flag a broadcast comment to subscribers", () => {
    const ref = extractWorkItem(
      github({
        subject: "Re: [acme/widgets] Add a widget (PR #42)",
        body: "@octocat left a comment (acme/widgets#42)\n\nYou are receiving this because you are subscribed to this thread.",
      }),
    );
    expect(ref?.needsYou).toBe(false);
  });

  it("ignores GitHub mail that is about no PR, issue or run", () => {
    expect(
      extractWorkItem(
        github({ subject: "[GitHub] A new SSH key was added", body: "" }),
      ),
    ).toBeNull();
  });
});

describe("extractWorkItem — other trackers", () => {
  it("keys Jira Cloud notifications by site and issue key", () => {
    const ref = extractWorkItem({
      from: "Someone (Jira) <jira@acme.atlassian.net>",
      subject: "[JIRA] (WID-12) Widgets are slow",
      body: "Someone assigned this to you.",
    });
    expect(ref).toEqual({
      source: WORK_ITEM_SOURCES.JIRA,
      key: "jira:acme:WID-12",
      relatedKeys: [],
      aliasKeys: [],
      needsYou: true,
      event: WORK_ITEM_EVENTS.ASSIGNED,
    });
  });

  it("reads the Jira key from the browse link when the subject lacks it", () => {
    const ref = extractWorkItem({
      from: "jira@acme.atlassian.net",
      subject: "Someone commented on an issue",
      body: "View https://acme.atlassian.net/browse/WID-12",
    });
    expect(ref?.key).toBe("jira:acme:WID-12");
    expect(ref?.needsYou).toBe(false);
  });

  it("keys Linear notifications by issue identifier", () => {
    const fromSubject = extractWorkItem({
      from: "Linear <notifications@linear.app>",
      subject: "ENG-301 Speed up widgets",
      body: "",
    });
    const fromLink = extractWorkItem({
      from: "Linear <notifications@linear.app>",
      subject: "New comment",
      body: "https://linear.app/acme/issue/eng-301/speed-up-widgets",
    });
    expect(fromSubject?.key).toBe("linear:ENG-301");
    expect(fromLink?.key).toBe(fromSubject?.key);
  });

  it("keys ClickUp notifications by task id from the task link", () => {
    const ref = extractWorkItem({
      from: "ClickUp <notifications@tasks.clickup.com>",
      subject: "Speed up widgets",
      body: "Someone mentioned you: https://app.clickup.com/t/86abc123",
    });
    expect(ref).toEqual({
      source: WORK_ITEM_SOURCES.CLICKUP,
      key: "clickup:86abc123",
      relatedKeys: [],
      aliasKeys: [],
      needsYou: true,
      event: WORK_ITEM_EVENTS.MENTIONED,
    });
  });

  it("returns null for mail from people and unknown tools", () => {
    expect(
      extractWorkItem({
        from: "A Person <person@example.com>",
        subject: "Re: [acme/widgets] Add a widget (PR #42)",
        body: "Forwarding this — WID-12",
      }),
    ).toBeNull();
  });
});

describe("fingerprintWorkItemKey", () => {
  it("is deterministic and does not reveal the key", () => {
    const fingerprint = fingerprintWorkItemKey("github:acme/widgets#42");
    expect(fingerprint).toBe(fingerprintWorkItemKey("github:acme/widgets#42"));
    expect(fingerprint).not.toContain("acme");
    expect(fingerprint).toHaveLength(64);
  });
});
