import React from 'react';
import { theme } from 'theme/theme';

import { BatchSchedulePicker } from 'components/setup-wizard/batch-schedule-picker/BatchSchedulePicker';
import { sortBatchTimes } from 'components/setup-wizard/batch-schedule-picker/batchSchedulePicker.helpers';
import { useBatchSchedulePicker } from 'components/setup-wizard/batch-schedule-picker/useBatchSchedulePicker';
import type { BatchSchedule } from 'hooks/settings/useBatchSchedule';

import { DeliveryDaysSelector } from './DeliveryDaysSelector';
import { DeliveryTimezoneSelect } from './DeliveryTimezoneSelect';
import { TurnOffBatchingControl } from './TurnOffBatchingControl';

interface BatchingScheduleEditorProps {
  schedule: BatchSchedule;
  onChange: (schedule: BatchSchedule) => void;
  onTurnOff: () => void;
}

/**
 * What "Change" opens: the onboarding batch picker, pre-filled from the saved
 * schedule, plus the days and time zone onboarding sets for the user, and the
 * hold-to-turn-off control. Mount it only while open so the picker starts from
 * the latest schedule.
 */
export const BatchingScheduleEditor: React.FC<BatchingScheduleEditorProps> = ({ schedule, onChange, onTurnOff }) => {
  const picker = useBatchSchedulePicker(schedule.deliveryTimes);

  const saveTimes = (times: string[]) => onChange({ ...schedule, deliveryTimes: sortBatchTimes(times) });

  const toggleDeliveryDay = (day: number) =>
    onChange({
      ...schedule,
      deliveryDays: schedule.deliveryDays.includes(day)
        ? schedule.deliveryDays.filter(dayItem => dayItem !== day)
        : [...schedule.deliveryDays, day].sort((dayA, dayB) => dayA - dayB),
    });

  return (
    <div style={{ paddingTop: theme.spacing.sm }}>
      <BatchSchedulePicker
        frequency={picker.frequency}
        times={picker.times}
        sortedTimes={picker.sortedTimes}
        onFrequencyChange={frequency => saveTimes(picker.chooseFrequency(frequency))}
        onTimeChange={(index, value) => saveTimes(picker.changeTime(index, value))}
      />
      <DeliveryDaysSelector deliveryDays={schedule.deliveryDays} onToggleDay={toggleDeliveryDay} />
      <DeliveryTimezoneSelect timezone={schedule.timezone} onChange={timezone => onChange({ ...schedule, timezone })} />
      <TurnOffBatchingControl onTurnOff={onTurnOff} />
    </div>
  );
};
