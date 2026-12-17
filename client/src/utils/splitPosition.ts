import {
  SPLIT_POSITION_DEFAULT,
  SPLIT_POSITION_KEYBOARD_STEP,
  SPLIT_POSITION_KEYBOARD_STEP_LARGE,
  SPLIT_POSITION_MAX,
  SPLIT_POSITION_MIN,
  SPLIT_POSITION_STORAGE_KEY,
} from 'constants/splitView';
import { KEY_ARROW_LEFT, KEY_ARROW_RIGHT, KEY_END, KEY_HOME } from 'constants/strings';

const PERCENT = 100;

export function clampSplitPosition(position: number): number {
  return Math.max(SPLIT_POSITION_MIN, Math.min(SPLIT_POSITION_MAX, position));
}

export function isValidSplitPosition(position: number): boolean {
  return Number.isFinite(position) && position >= SPLIT_POSITION_MIN && position <= SPLIT_POSITION_MAX;
}

/** Converts a pointer x coordinate into a list-width percentage of the container (unclamped). */
export function pointerToSplitPosition(clientX: number, container: { left: number; width: number }): number {
  if (container.width <= 0) {
    return SPLIT_POSITION_DEFAULT;
  }
  return ((clientX - container.left) / container.width) * PERCENT;
}

/** Returns the new position for a divider key press, or null when the key does nothing. */
export function nextSplitPositionForKey(key: string, current: number, isShiftHeld: boolean): number | null {
  const step = isShiftHeld ? SPLIT_POSITION_KEYBOARD_STEP_LARGE : SPLIT_POSITION_KEYBOARD_STEP;
  switch (key) {
    case KEY_ARROW_LEFT:
      return clampSplitPosition(current - step);
    case KEY_ARROW_RIGHT:
      return clampSplitPosition(current + step);
    case KEY_HOME:
      return SPLIT_POSITION_MIN;
    case KEY_END:
      return SPLIT_POSITION_MAX;
    default:
      return null;
  }
}

export function loadSplitPosition(): number {
  try {
    const saved = localStorage.getItem(SPLIT_POSITION_STORAGE_KEY);
    const position = saved === null ? NaN : parseFloat(saved);
    return isValidSplitPosition(position) ? position : SPLIT_POSITION_DEFAULT;
  } catch {
    return SPLIT_POSITION_DEFAULT;
  }
}

export function saveSplitPosition(position: number): void {
  try {
    localStorage.setItem(SPLIT_POSITION_STORAGE_KEY, position.toString());
  } catch {
    // Storage can be unavailable (private mode, quota); the width just won't persist.
  }
}
