/**
 * What a tool notification reported about its work item — mirrors
 * WORK_ITEM_EVENTS in server/src/work-items/work-item.constants.ts. The server
 * stores these values, so they never change; only labels do.
 */
export const WORK_ITEM_EVENTS = {
  OPENED: 'opened',
  COMMENTED: 'commented',
  MENTIONED: 'mentioned',
  ASSIGNED: 'assigned',
  REVIEW_REQUESTED: 'review_requested',
  APPROVED: 'approved',
  CHANGES_REQUESTED: 'changes_requested',
  STATUS_CHANGED: 'status_changed',
  PUSHED: 'pushed',
  UPDATED: 'updated',
  CI_FAILED: 'ci_failed',
  CI_PASSED: 'ci_passed',
  MERGED: 'merged',
  CLOSED: 'closed',
  REOPENED: 'reopened',
  BOT_ACTIVITY: 'bot_activity',
  OTHER: 'other',
} as const;

export type WorkItemEvent = (typeof WORK_ITEM_EVENTS)[keyof typeof WORK_ITEM_EVENTS];

/** An item needs at least this many notifications before its history is worth a line. */
export const MIN_WORK_ITEM_EVENTS_TO_SUMMARISE = 2;
