import React from 'react';
import { useTranslation } from 'react-i18next';

import { BatchTimeInput } from 'components/setup-wizard/BatchTimeInput';

import {
  BATCH_FREQUENCY_OPTIONS,
  BATCH_LABEL_KEYS,
  BatchFrequency,
  formatBatchTime,
} from './batchSchedulePicker.helpers';
import {
  batchFieldStyle,
  batchHeaderStyle,
  batchLabelBlockStyle,
  batchLabelStyle,
  batchListStyle,
  batchNumStyle,
  batchSubLabelStyle,
  freqDescStyle,
  freqGridStyle,
  freqNameStyle,
  freqStyle,
  freqXStyle,
  hintStyle,
  labelStrongStyle,
  moonIconStyle,
  quietBoldStyle,
  quietSummaryStyle,
} from './batchSchedulePicker.styles';

interface BatchSchedulePickerProps {
  frequency: BatchFrequency;
  /** In row order (see useBatchSchedulePicker). */
  times: string[];
  sortedTimes: string[];
  onFrequencyChange: (frequency: BatchFrequency) => void;
  onTimeChange: (index: number, value: string) => void;
}

/**
 * How many batches a day and when each lands, with the quiet hours they leave.
 * Shared by onboarding (ScheduleStep) and Settings → Email Batching so a user
 * edits their schedule with the same controls they first set it with.
 */
export const BatchSchedulePicker: React.FC<BatchSchedulePickerProps> = ({
  frequency,
  times,
  sortedTimes,
  onFrequencyChange,
  onTimeChange,
}) => {
  const { t } = useTranslation();
  const labels = BATCH_LABEL_KEYS[frequency];
  const labelFor = (index: number) => t(labels[index] ?? labels[labels.length - 1]);

  return (
    <>
      <div style={labelStrongStyle}>
        <span>{t('setupWizard.schedule.howOftenLabel')}</span>
        <span style={hintStyle}>{t('setupWizard.schedule.howOftenHint')}</span>
      </div>
      <div className="onboarding-freq-grid" style={freqGridStyle}>
        {BATCH_FREQUENCY_OPTIONS.map(option => {
          const isSelected = option.value === frequency;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onFrequencyChange(option.value)}
              style={freqStyle(isSelected)}
            >
              <div style={freqXStyle}>{option.value}×</div>
              <div style={freqNameStyle}>{t(option.nameKey)}</div>
              <div style={freqDescStyle}>{t(option.descKey)}</div>
            </button>
          );
        })}
      </div>

      <div style={batchHeaderStyle}>
        <span>{t('setupWizard.schedule.batchTimesLabel')}</span>
        <span style={hintStyle}>{t('setupWizard.schedule.batchTimesHint', { count: sortedTimes.length })}</span>
      </div>
      <div style={batchListStyle}>
        {times.map((time, index) => (
          <div key={labels[index] ?? time} style={batchFieldStyle}>
            <span style={batchNumStyle}>{index + 1}</span>
            <div style={batchLabelBlockStyle}>
              <div style={batchLabelStyle}>{labelFor(index)}</div>
              <small style={batchSubLabelStyle}>{t('setupWizard.schedule.batchSubLabel')}</small>
            </div>
            <BatchTimeInput
              value={time}
              onChange={value => onTimeChange(index, value)}
              timeLabel={`${labelFor(index)} — ${t('setupWizard.schedule.timeAria')}`}
              meridiemLabel={`${labelFor(index)} — ${t('setupWizard.schedule.meridiemAria')}`}
            />
          </div>
        ))}
      </div>

      <div style={quietSummaryStyle}>
        <MoonIcon />
        <span>
          {t('setupWizard.schedule.quietHoursPrefix')}{' '}
          <b style={quietBoldStyle}>{formatBatchTime(sortedTimes[sortedTimes.length - 1])}</b>{' '}
          {t('setupWizard.schedule.quietHoursTo')} <b style={quietBoldStyle}>{formatBatchTime(sortedTimes[0])}</b>{' '}
          {t('setupWizard.schedule.quietHoursSuffix')}
        </span>
      </div>
    </>
  );
};

const MoonIcon: React.FC = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    width="18"
    height="18"
    style={moonIconStyle}
  >
    <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z" />
  </svg>
);
