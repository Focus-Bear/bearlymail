/** How many batches a day the schedule picker offers (onboarding and Settings). */
export type BatchFrequency = 2 | 3 | 4;

export const BATCH_FREQUENCY = {
  TWICE: 2,
  THREE_TIMES: 3,
  FOUR_TIMES: 4,
} as const satisfies Record<string, BatchFrequency>;

export const DEFAULT_BATCH_FREQUENCY: BatchFrequency = BATCH_FREQUENCY.THREE_TIMES;

const NOON_HOUR = 12;
const HOUR_WRAP_OFFSET = 11;
const MINUTES_PAD = 2;
const EMPTY_TIME_DISPLAY = '--:--';

export const DEFAULT_BATCH_TIMES: Record<BatchFrequency, string[]> = {
  [BATCH_FREQUENCY.TWICE]: ['11:00', '15:00'],
  [BATCH_FREQUENCY.THREE_TIMES]: ['11:00', '14:00', '16:00'],
  [BATCH_FREQUENCY.FOUR_TIMES]: ['10:00', '12:00', '14:00', '16:00'],
};

export const BATCH_FREQUENCY_OPTIONS: Array<{ value: BatchFrequency; nameKey: string; descKey: string }> = [
  {
    value: BATCH_FREQUENCY.TWICE,
    nameKey: 'setupWizard.schedule.freq2Name',
    descKey: 'setupWizard.schedule.freq2Desc',
  },
  {
    value: BATCH_FREQUENCY.THREE_TIMES,
    nameKey: 'setupWizard.schedule.freq3Name',
    descKey: 'setupWizard.schedule.freq3Desc',
  },
  {
    value: BATCH_FREQUENCY.FOUR_TIMES,
    nameKey: 'setupWizard.schedule.freq4Name',
    descKey: 'setupWizard.schedule.freq4Desc',
  },
];

export const BATCH_LABEL_KEYS: Record<BatchFrequency, string[]> = {
  [BATCH_FREQUENCY.TWICE]: ['setupWizard.schedule.batchMorning', 'setupWizard.schedule.batchAfternoon'],
  [BATCH_FREQUENCY.THREE_TIMES]: [
    'setupWizard.schedule.batchMorning',
    'setupWizard.schedule.batchMidday',
    'setupWizard.schedule.batchLateAfternoon',
  ],
  [BATCH_FREQUENCY.FOUR_TIMES]: [
    'setupWizard.schedule.batchMorning',
    'setupWizard.schedule.batchMidday',
    'setupWizard.schedule.batchAfternoon',
    'setupWizard.schedule.batchEvening',
  ],
};

/** "15:00" → "3:00 PM"; a blank or malformed value shows as "--:--". */
export function formatBatchTime(time: string): string {
  if (!time) {
    return EMPTY_TIME_DISPLAY;
  }
  const [hourText, minuteText] = time.split(':');
  const rawHour = Number(hourText);
  const minutes = Number(minuteText);
  if (isNaN(rawHour) || isNaN(minutes)) {
    return EMPTY_TIME_DISPLAY;
  }
  const meridiem = rawHour >= NOON_HOUR ? 'PM' : 'AM';
  const hour12 = ((rawHour + HOUR_WRAP_OFFSET) % NOON_HOUR) + 1;
  return `${hour12}:${minutes.toString().padStart(MINUTES_PAD, '0')} ${meridiem}`;
}

/** Times in delivery order, without repeats. */
export function sortBatchTimes(times: readonly string[]): string[] {
  return [...new Set(times)].sort((first, second) => first.localeCompare(second));
}

function isBatchFrequency(count: number): count is BatchFrequency {
  return BATCH_FREQUENCY_OPTIONS.some(option => option.value === count);
}

/**
 * Picker state for an existing schedule. A schedule with 2–4 times keeps its
 * own times; any other count (set before the picker existed) starts from the
 * nearest frequency's default times.
 */
export function batchPickerStateFromTimes(times: readonly string[]): {
  frequency: BatchFrequency;
  times: string[];
} {
  const uniqueTimes = sortBatchTimes(times);
  if (isBatchFrequency(uniqueTimes.length)) {
    return { frequency: uniqueTimes.length, times: uniqueTimes };
  }
  const frequency = uniqueTimes.length < BATCH_FREQUENCY.TWICE ? BATCH_FREQUENCY.TWICE : BATCH_FREQUENCY.FOUR_TIMES;
  return { frequency, times: [...DEFAULT_BATCH_TIMES[frequency]] };
}
