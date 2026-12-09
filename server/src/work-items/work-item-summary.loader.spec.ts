import type { Repository } from "typeorm";

import type { Email } from "../database/entities/email.entity";
import { WORK_ITEM_EVENTS } from "./work-item.constants";
import {
  attachWorkItemSummaries,
  WorkItemSummaryTarget,
} from "./work-item-summary.loader";

function emailRepositoryReturning(rows: unknown[] | Error) {
  const query = jest.fn();
  if (rows instanceof Error) {
    query.mockRejectedValue(rows);
  } else {
    query.mockResolvedValue(rows);
  }
  return { repository: { query } as unknown as Repository<Email>, query };
}

describe("attachWorkItemSummaries", () => {
  const originalFlag = process.env.WORK_ITEM_GROUPING_ENABLED;
  afterEach(() => {
    if (originalFlag === undefined) {
      delete process.env.WORK_ITEM_GROUPING_ENABLED;
    } else {
      process.env.WORK_ITEM_GROUPING_ENABLED = originalFlag;
    }
  });

  it("gives every row of an item the summary of all the item's notifications", async () => {
    const { repository, query } = emailRepositoryReturning([
      { workItemKey: "item-a", workItemEvent: "opened" },
      { workItemKey: "item-a", workItemEvent: "pushed" },
      { workItemKey: "item-a", workItemEvent: "merged" },
      { workItemKey: "item-b", workItemEvent: null },
    ]);
    const rows: WorkItemSummaryTarget[] = [
      { workItemKey: "item-a" },
      { workItemKey: "item-a" },
      { workItemKey: "item-b" },
      { workItemKey: null },
    ];

    await attachWorkItemSummaries(repository, "user-1", rows);

    expect(query).toHaveBeenCalledWith(expect.any(String), [
      "user-1",
      ["item-a", "item-b"],
    ]);
    expect(rows[0].workItemSummary).toEqual({
      steps: [
        { event: WORK_ITEM_EVENTS.OPENED, count: 1 },
        { event: WORK_ITEM_EVENTS.MERGED, count: 1 },
      ],
      omittedSteps: 0,
      quietCount: 1,
      total: 3,
    });
    expect(rows[1].workItemSummary).toBe(rows[0].workItemSummary);
    expect(rows[2].workItemSummary?.quietCount).toBe(1);
    expect(rows[3].workItemSummary).toBeUndefined();
  });

  it("skips the query when no row is a work item", async () => {
    const { repository, query } = emailRepositoryReturning([]);
    await attachWorkItemSummaries(repository, "user-1", [
      { workItemKey: null },
    ]);
    expect(query).not.toHaveBeenCalled();
  });

  it("returns the rows unchanged when the summary query fails", async () => {
    const { repository } = emailRepositoryReturning(new Error("db down"));
    const rows: WorkItemSummaryTarget[] = [{ workItemKey: "item-a" }];

    await expect(
      attachWorkItemSummaries(repository, "user-1", rows),
    ).resolves.toBeUndefined();
    expect(rows[0].workItemSummary).toBeUndefined();
  });

  it("does nothing when work-item grouping is switched off", async () => {
    process.env.WORK_ITEM_GROUPING_ENABLED = "false";
    const { repository, query } = emailRepositoryReturning([]);
    await attachWorkItemSummaries(repository, "user-1", [
      { workItemKey: "item-a" },
    ]);
    expect(query).not.toHaveBeenCalled();
  });
});
