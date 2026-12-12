import { useMemo, useState } from 'react';

import {
  BatchFrequency,
  batchPickerStateFromTimes,
  DEFAULT_BATCH_FREQUENCY,
  DEFAULT_BATCH_TIMES,
  sortBatchTimes,
} from './batchSchedulePicker.helpers';

interface UseBatchSchedulePickerResult {
  frequency: BatchFrequency;
  /** In the order the batch rows show them, so a row doesn't jump while its time is edited. */
  times: string[];
  sortedTimes: string[];
  chooseFrequency: (frequency: BatchFrequency) => string[];
  changeTime: (index: number, value: string) => string[];
}

/**
 * State for BatchSchedulePicker. Starts from `initialTimes` (an existing
 * schedule) or the recommended default. Both updaters return the new times so
 * a caller can save them straight away.
 */
export function useBatchSchedulePicker(initialTimes?: readonly string[]): UseBatchSchedulePickerResult {
  const [state, setState] = useState(() =>
    initialTimes
      ? batchPickerStateFromTimes(initialTimes)
      : { frequency: DEFAULT_BATCH_FREQUENCY, times: [...DEFAULT_BATCH_TIMES[DEFAULT_BATCH_FREQUENCY]] }
  );

  const sortedTimes = useMemo(() => sortBatchTimes(state.times), [state.times]);

  const chooseFrequency = (frequency: BatchFrequency) => {
    const times = [...DEFAULT_BATCH_TIMES[frequency]];
    setState({ frequency, times });
    return times;
  };

  const changeTime = (index: number, value: string) => {
    const times = state.times.map((time, timeIndex) => (timeIndex === index ? value : time));
    setState({ frequency: state.frequency, times });
    return times;
  };

  return { frequency: state.frequency, times: state.times, sortedTimes, chooseFrequency, changeTime };
}
