import React from 'react';
import { useTranslation } from 'react-i18next';
import { FiActivity } from 'react-icons/fi';
import { theme } from 'theme/theme';
import type { WorkItemSummary, WorkItemSummaryStep } from 'types/email';

import { MIN_WORK_ITEM_EVENTS_TO_SUMMARISE } from 'constants/workItems';

const ICON_SIZE = 12;
const STEP_SEPARATOR = ' → ';
const QUIET_SEPARATOR = ' · ';

interface WorkItemSummaryLineProps {
  summary: WorkItemSummary | null | undefined;
}

/**
 * One line of history for a PR, issue or task — "Opened → CI failed ×2 →
 * Approved → Merged · +3 quiet updates" — so the card says where the item has
 * got to without opening each notification. Pushes, field edits, passing CI
 * and bot comments are only counted.
 */
export const WorkItemSummaryLine: React.FC<WorkItemSummaryLineProps> = ({ summary }) => {
  const { t } = useTranslation();
  if (!summary || summary.total < MIN_WORK_ITEM_EVENTS_TO_SUMMARISE) {
    return null;
  }

  const stepLabel = ({ event, count }: WorkItemSummaryStep) => {
    const label = t(`inbox.workItemEvents.${event}`);
    return count > 1 ? t('inbox.workItemStepRepeated', { label, count }) : label;
  };
  const steps = summary.steps.map(stepLabel);
  if (summary.omittedSteps > 0) {
    steps.unshift(t('inbox.workItemEarlierSteps'));
  }

  return (
    <div
      data-testid="work-item-summary"
      title={t('inbox.workItemSummaryTitle')}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: theme.spacing.xs,
        fontSize: theme.typography.fontSize.xs,
        color: theme.colors.text.secondary,
      }}
    >
      <FiActivity size={ICON_SIZE} aria-hidden />
      <span>
        {steps.join(STEP_SEPARATOR)}
        {summary.quietCount > 0 && (
          <span title={t('inbox.workItemQuietUpdatesTitle')}>
            {steps.length > 0 && QUIET_SEPARATOR}
            {t('inbox.workItemQuietUpdates', { count: summary.quietCount })}
          </span>
        )}
      </span>
    </div>
  );
};
