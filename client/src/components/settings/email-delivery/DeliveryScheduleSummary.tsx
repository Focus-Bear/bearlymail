import React from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { theme } from 'theme/theme';

import { COLOR_TRANSPARENT } from 'constants/colors';
import type { BatchSchedule } from 'hooks/settings/useBatchSchedule';

import { describeDeliverySchedule } from './deliverySchedule.helpers';

interface DeliveryScheduleSummaryProps {
  schedule: BatchSchedule;
  isEditing: boolean;
  /** Id of the days/times/time zone editor that "Change" opens. */
  editorId: string;
  onToggleEditing: () => void;
  onTurnBatchingOn: () => void;
}

/**
 * The schedule as one plain sentence, with one "Change" button for the details
 * (#482). With batching off the button turns it back on instead.
 */
export const DeliveryScheduleSummary: React.FC<DeliveryScheduleSummaryProps> = ({
  schedule,
  isEditing,
  editorId,
  onToggleEditing,
  onTurnBatchingOn,
}) => {
  const { t } = useTranslation();
  const isBatchingOff = !schedule.isEnabled;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        flexWrap: 'wrap',
        gap: theme.spacing.md,
        marginBottom: theme.spacing.lg,
      }}
    >
      <p
        style={{
          flex: '1 1 260px',
          margin: 0,
          color: theme.colors.text.primary,
          lineHeight: theme.typography.lineHeight.normal,
        }}
      >
        {describeDeliverySchedule(schedule, t)}
      </p>
      <button
        type="button"
        aria-expanded={isBatchingOff ? undefined : isEditing}
        aria-controls={isBatchingOff ? undefined : editorId}
        onClick={isBatchingOff ? onTurnBatchingOn : onToggleEditing}
        style={{
          flexShrink: 0,
          padding: `${theme.spacing.xs} ${theme.spacing.md}`,
          border: `1px solid ${theme.colors.border.medium}`,
          borderRadius: theme.borderRadius.md,
          backgroundColor: COLOR_TRANSPARENT,
          color: theme.colors.text.primary,
          fontWeight: theme.typography.fontWeight.medium,
          cursor: 'pointer',
        }}
      >
        {summaryButtonLabel(isBatchingOff, isEditing, t)}
      </button>
    </div>
  );
};

function summaryButtonLabel(isBatchingOff: boolean, isEditing: boolean, translate: TFunction): string {
  if (isBatchingOff) {
    return translate('settings.delivery.turnOn');
  }
  return isEditing ? translate('settings.delivery.done') : translate('settings.delivery.change');
}
