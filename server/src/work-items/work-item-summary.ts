import {
  LOW_SIGNAL_WORK_ITEM_EVENTS,
  WORK_ITEM_EVENTS,
  WORK_ITEM_SUMMARY_MAX_STEPS,
  WorkItemEvent,
} from "./work-item.constants";
import type { WorkItemSummary, WorkItemSummaryStep } from "./work-item.types";

const KNOWN_EVENTS: ReadonlySet<string> = new Set(
  Object.values(WORK_ITEM_EVENTS),
);

/** A stored event value, or OTHER for rows tagged before events existed. */
export function toWorkItemEvent(
  value: string | null | undefined,
): WorkItemEvent {
  return value && KNOWN_EVENTS.has(value)
    ? (value as WorkItemEvent)
    : WORK_ITEM_EVENTS.OTHER;
}

/**
 * Folds an item's notifications (oldest first) into its rolling history:
 * repeated events collapse into one step with a count ("3 comments"), and
 * low-signal events are counted rather than listed, so "pushed, bot comment,
 * pushed, CI passed" does not bury "review requested". Only the newest steps
 * are kept; the rest are counted in `omittedSteps`.
 */
export function buildWorkItemSummary(
  eventsOldestFirst: readonly WorkItemEvent[],
): WorkItemSummary {
  const steps: WorkItemSummaryStep[] = [];
  let quietCount = 0;
  for (const event of eventsOldestFirst) {
    if (LOW_SIGNAL_WORK_ITEM_EVENTS.has(event)) {
      quietCount += 1;
      continue;
    }
    const last = steps[steps.length - 1];
    if (last?.event === event) {
      last.count += 1;
    } else {
      steps.push({ event, count: 1 });
    }
  }
  const omittedSteps = Math.max(0, steps.length - WORK_ITEM_SUMMARY_MAX_STEPS);
  return {
    steps: steps.slice(omittedSteps),
    omittedSteps,
    quietCount,
    total: eventsOldestFirst.length,
  };
}
