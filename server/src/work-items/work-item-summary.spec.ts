import { GITHUB_LIFECYCLE } from "./__fixtures__/notification-emails.fixture";
import {
  WORK_ITEM_EVENTS,
  WORK_ITEM_SUMMARY_MAX_STEPS,
} from "./work-item.constants";
import { extractWorkItem } from "./work-item-extractor";
import { buildWorkItemSummary, toWorkItemEvent } from "./work-item-summary";

describe("buildWorkItemSummary", () => {
  it("tells an issue → PR → merge lifecycle in a few steps", () => {
    const events = Object.values(GITHUB_LIFECYCLE).map(
      (email) => extractWorkItem(email)?.event ?? WORK_ITEM_EVENTS.OTHER,
    );

    expect(buildWorkItemSummary(events)).toEqual({
      steps: [
        { event: WORK_ITEM_EVENTS.OPENED, count: 2 },
        { event: WORK_ITEM_EVENTS.CI_FAILED, count: 2 },
        { event: WORK_ITEM_EVENTS.MENTIONED, count: 1 },
        { event: WORK_ITEM_EVENTS.APPROVED, count: 1 },
        { event: WORK_ITEM_EVENTS.MERGED, count: 1 },
      ],
      omittedSteps: 0,
      quietCount: 2,
      total: 9,
    });
  });

  it("collapses repeats across quiet events between them", () => {
    const summary = buildWorkItemSummary([
      WORK_ITEM_EVENTS.COMMENTED,
      WORK_ITEM_EVENTS.PUSHED,
      WORK_ITEM_EVENTS.COMMENTED,
      WORK_ITEM_EVENTS.BOT_ACTIVITY,
      WORK_ITEM_EVENTS.COMMENTED,
    ]);
    expect(summary.steps).toEqual([
      { event: WORK_ITEM_EVENTS.COMMENTED, count: 3 },
    ]);
    expect(summary.quietCount).toBe(2);
  });

  it("keeps the newest steps and counts the ones it drops", () => {
    const alternating = Array.from(
      { length: WORK_ITEM_SUMMARY_MAX_STEPS + 2 },
      (_, index) =>
        index % 2 === 0
          ? WORK_ITEM_EVENTS.COMMENTED
          : WORK_ITEM_EVENTS.STATUS_CHANGED,
    );
    const summary = buildWorkItemSummary([
      ...alternating,
      WORK_ITEM_EVENTS.MERGED,
    ]);
    expect(summary.steps).toHaveLength(WORK_ITEM_SUMMARY_MAX_STEPS);
    expect(summary.omittedSteps).toBe(3);
    expect(summary.steps[summary.steps.length - 1].event).toBe(
      WORK_ITEM_EVENTS.MERGED,
    );
  });

  it("reads untagged and unknown stored events as other", () => {
    expect(toWorkItemEvent(null)).toBe(WORK_ITEM_EVENTS.OTHER);
    expect(toWorkItemEvent("exploded")).toBe(WORK_ITEM_EVENTS.OTHER);
    expect(toWorkItemEvent("merged")).toBe(WORK_ITEM_EVENTS.MERGED);
  });
});
