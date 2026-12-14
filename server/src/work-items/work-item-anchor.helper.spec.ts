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
    lastReceivedAt: EARLY,
    ...overrides,
  };
}

describe("chooseWorkItemAnchor", () => {
  it("files the item where its newest notification was filed", () => {
    const anchor = chooseWorkItemAnchor([
      thread({ id: "issue", categoryId: "cat-issues", lastReceivedAt: EARLY }),
      thread({ id: "pr", categoryId: "cat-prs", lastReceivedAt: MIDDLE }),
      thread({ id: "ci", categoryId: "cat-ci", lastReceivedAt: LATE }),
    ]);
    expect(anchor?.id).toBe("ci");
  });

  it("follows a rule-placed newest notification too", () => {
    const anchor = chooseWorkItemAnchor([
      thread({ id: "issue", categoryId: "cat-issues", categorySource: "rule" }),
      thread({
        id: "merged",
        categoryId: "cat-merged",
        categorySource: "rule",
        lastReceivedAt: LATE,
      }),
    ]);
    expect(anchor?.id).toBe("merged");
  });

  it("lets a category the user chose win while it stands", () => {
    const anchor = chooseWorkItemAnchor([
      thread({
        id: "manual",
        categoryId: "cat-manual",
        categorySource: "user",
        lastReceivedAt: EARLY,
      }),
      thread({ id: "newer", categoryId: "cat-other", lastReceivedAt: LATE }),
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
