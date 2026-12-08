import {
  BATCH_FREQUENCY,
  batchPickerStateFromTimes,
  DEFAULT_BATCH_TIMES,
  formatBatchTime,
  sortBatchTimes,
} from './batchSchedulePicker.helpers';

describe('formatBatchTime', () => {
  it('formats 24-hour times on a 12-hour clock', () => {
    expect(formatBatchTime('00:00')).toBe('12:00 AM');
    expect(formatBatchTime('09:30')).toBe('9:30 AM');
    expect(formatBatchTime('12:00')).toBe('12:00 PM');
    expect(formatBatchTime('23:59')).toBe('11:59 PM');
  });

  it('shows a placeholder for a blank or malformed time', () => {
    expect(formatBatchTime('')).toBe('--:--');
    expect(formatBatchTime('soon')).toBe('--:--');
  });
});

describe('sortBatchTimes', () => {
  it('puts times in delivery order and drops repeats', () => {
    expect(sortBatchTimes(['16:00', '09:00', '16:00'])).toEqual(['09:00', '16:00']);
  });
});

describe('batchPickerStateFromTimes', () => {
  it('keeps a schedule of two to four times as it is', () => {
    expect(batchPickerStateFromTimes(['15:00', '11:00'])).toEqual({
      frequency: BATCH_FREQUENCY.TWICE,
      times: ['11:00', '15:00'],
    });
    expect(batchPickerStateFromTimes(['09:00', '11:00', '14:00', '16:00']).frequency).toBe(BATCH_FREQUENCY.FOUR_TIMES);
  });

  it('starts an out-of-range schedule from the nearest frequency', () => {
    expect(batchPickerStateFromTimes(['10:00'])).toEqual({
      frequency: BATCH_FREQUENCY.TWICE,
      times: DEFAULT_BATCH_TIMES[BATCH_FREQUENCY.TWICE],
    });
    expect(batchPickerStateFromTimes(['08:00', '10:00', '12:00', '14:00', '16:00']).frequency).toBe(
      BATCH_FREQUENCY.FOUR_TIMES
    );
  });
});
