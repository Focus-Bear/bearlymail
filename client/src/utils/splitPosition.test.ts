import {
  SPLIT_POSITION_DEFAULT,
  SPLIT_POSITION_MAX,
  SPLIT_POSITION_MIN,
  SPLIT_POSITION_STORAGE_KEY,
} from 'constants/splitView';

import {
  clampSplitPosition,
  loadSplitPosition,
  nextSplitPositionForKey,
  pointerToSplitPosition,
  saveSplitPosition,
} from './splitPosition';

describe('splitPosition', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('clamps to the min and max', () => {
    expect(clampSplitPosition(-5)).toBe(SPLIT_POSITION_MIN);
    expect(clampSplitPosition(500)).toBe(SPLIT_POSITION_MAX);
    expect(clampSplitPosition(50)).toBe(50);
  });

  it('converts a pointer x into a percentage of the container', () => {
    expect(pointerToSplitPosition(300, { left: 100, width: 400 })).toBe(50);
    expect(pointerToSplitPosition(300, { left: 100, width: 0 })).toBe(SPLIT_POSITION_DEFAULT);
  });

  it('steps with arrow keys, jumps with Home/End, ignores other keys', () => {
    expect(nextSplitPositionForKey('ArrowRight', 40, false)).toBe(42);
    expect(nextSplitPositionForKey('ArrowLeft', 40, true)).toBe(30);
    expect(nextSplitPositionForKey('ArrowLeft', SPLIT_POSITION_MIN, false)).toBe(SPLIT_POSITION_MIN);
    expect(nextSplitPositionForKey('Home', 40, false)).toBe(SPLIT_POSITION_MIN);
    expect(nextSplitPositionForKey('End', 40, false)).toBe(SPLIT_POSITION_MAX);
    expect(nextSplitPositionForKey('a', 40, false)).toBeNull();
  });

  it('round-trips a saved position', () => {
    saveSplitPosition(55);
    expect(loadSplitPosition()).toBe(55);
  });

  it('falls back to the default for missing, garbage or out-of-range values', () => {
    expect(loadSplitPosition()).toBe(SPLIT_POSITION_DEFAULT);
    localStorage.setItem(SPLIT_POSITION_STORAGE_KEY, 'abc');
    expect(loadSplitPosition()).toBe(SPLIT_POSITION_DEFAULT);
    localStorage.setItem(SPLIT_POSITION_STORAGE_KEY, '99');
    expect(loadSplitPosition()).toBe(SPLIT_POSITION_DEFAULT);
  });

  it('does not throw when storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(loadSplitPosition()).toBe(SPLIT_POSITION_DEFAULT);
    expect(() => saveSplitPosition(50)).not.toThrow();
  });
});
