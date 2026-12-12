import {
  chooseWorkItemAnchor,
  WorkItemThreadState,
} from "./work-item-anchor.helper";

const EARLY = new Date("2026-12-01T09:00:00Z");
const MIDDLE = new Date("2026-12-02T09:00:00Z");
const LATE = new Date("2026-12-03T09:00:00Z");

function thread(overrides: Partial<WorkItemThreadState>): WorkItemThreadState {
  return {
    id: "thread",
    categoryId: "cat-topic",
    categorySource: "priority",
    workItemNeedsYouAt: null,
    lastReceivedAt: EARLY,
    ...overrides,
  };
}

describe("chooseWorkItemAnchor", () => {
  it("follows the newest update when nothing needs the user", () => {
    const anchor = chooseWorkItemAnchor([
      thread({ id: "issue", categoryId: "cat-a", lastReceivedAt: EARLY }),
      thread({ id: "pr", categoryId: "cat-b", lastReceivedAt: LATE }),
    ]);
    expect(anchor?.id).toBe("pr");
  });

  it("stays with the newest review request over a later broadcast update", () => {
    const anchor = chooseWorkItemAnchor([
      thread({
        id: "review",
        categoryId: "cat-review",
        workItemNeedsYouAt: MIDDLE,
        lastReceivedAt: MIDDLE,
      }),
      thread({ id: "ci", categoryId: "cat-bots", lastReceivedAt: LATE }),
    ]);
    expect(anchor?.id).toBe("review");
  });

  it("lets the user's manual choice win over everything", () => {
    const anchor = chooseWorkItemAnchor([
      thread({
        id: "manual",
        categoryId: "cat-manual",
        categorySource: "user",
        lastReceivedAt: EARLY,
      }),
      thread({
        id: "review",
        categoryId: "cat-review",
        workItemNeedsYouAt: LATE,
        lastReceivedAt: LATE,
      }),
    ]);
    expect(anchor?.id).toBe("manual");
  });

  it("never anchors on an uncategorised or still-pending thread", () => {
    const anchor = chooseWorkItemAnchor([
      thread({ id: "older", categoryId: "cat-a", lastReceivedAt: EARLY }),
      thread({ id: "pending", categoryId: null, lastReceivedAt: LATE }),
    ]);
    expect(anchor?.id).toBe("older");
  });

  it("returns null when no thread has a category", () => {
    expect(chooseWorkItemAnchor([thread({ categoryId: null })])).toBeNull();
  });
});
