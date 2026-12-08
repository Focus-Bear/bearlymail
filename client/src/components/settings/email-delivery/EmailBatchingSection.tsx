import React, { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { theme } from 'theme/theme';

import { SaveStatus } from 'components/settings/SaveStatus';
import { INPUT_WIDTH_PX } from 'constants/numbers';
import { SETTINGS_ANCHORS } from 'constants/settingsAnchors';
import type { BatchSchedule } from 'hooks/settings/useBatchSchedule';
import { useAutosave } from 'hooks/useAutosave';

import { BatchingScheduleEditor } from './BatchingScheduleEditor';
import { canSaveDeliverySchedule } from './deliverySchedule.helpers';
import { DeliveryScheduleSummary } from './DeliveryScheduleSummary';

interface EmailBatchingSectionProps {
  batchSchedule: BatchSchedule;
  onBatchScheduleChange: (schedule: BatchSchedule) => void;
  onSaveBatchSchedule: (schedule: BatchSchedule) => Promise<boolean>;
}

/**
 * When non-urgent email arrives: the schedule as one sentence, and behind
 * "Change" the same batch picker as onboarding plus days and time zone.
 * Turning batching off takes a five-second hold. Every change saves itself; a
 * schedule with no day or no time waits until it has both (see
 * canSaveDeliverySchedule).
 */
export const EmailBatchingSection: React.FC<EmailBatchingSectionProps> = ({
  batchSchedule,
  onBatchScheduleChange,
  onSaveBatchSchedule,
}) => {
  const { t } = useTranslation();
  const [isEditing, setIsEditing] = useState(false);
  const editorId = useId();
  const autosave = useAutosave<BatchSchedule>(async schedule => {
    if (!(await onSaveBatchSchedule(schedule))) {
      throw new Error('Delivery schedule was not saved');
    }
  });

  const change = (next: BatchSchedule) => {
    onBatchScheduleChange(next);
    if (canSaveDeliverySchedule(next)) {
      autosave.saveNow(next);
    }
  };

  const turnBatchingOff = () => {
    setIsEditing(false);
    change({ ...batchSchedule, isEnabled: false });
  };

  // Batching off keeps the user's days and times, so turning it on restores them; the editor opens to adjust.
  const turnBatchingOn = () => {
    change({ ...batchSchedule, isEnabled: true });
    setIsEditing(true);
  };

  return (
    <div
      id={SETTINGS_ANCHORS.EMAIL_BATCHING}
      style={{
        backgroundColor: theme.colors.background.paper,
        borderRadius: theme.borderRadius.lg,
        padding: theme.spacing.xl,
        marginBottom: theme.spacing.lg,
        boxShadow: theme.shadows.md,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          gap: theme.spacing.sm,
          flexWrap: 'wrap',
          marginBottom: theme.spacing.md,
        }}
      >
        <h3
          style={{
            color: theme.colors.text.primary,
            margin: 0,
            fontSize: theme.typography.fontSize.xl,
            scrollMarginTop: `${INPUT_WIDTH_PX}px`,
          }}
        >
          {t('settings.emailBatching.title')}
        </h3>
        <SaveStatus status={autosave.status} onRetry={autosave.retry} />
      </div>

      <DeliveryScheduleSummary
        schedule={batchSchedule}
        isEditing={isEditing}
        editorId={editorId}
        onToggleEditing={() => setIsEditing(previous => !previous)}
        onTurnBatchingOn={turnBatchingOn}
      />

      <div id={editorId} hidden={!isEditing}>
        {isEditing && batchSchedule.isEnabled && (
          <BatchingScheduleEditor schedule={batchSchedule} onChange={change} onTurnOff={turnBatchingOff} />
        )}
      </div>
    </div>
  );
};
