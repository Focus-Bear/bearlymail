import React from 'react';
import { useTranslation } from 'react-i18next';
import { FiArchive, FiLayers } from 'react-icons/fi';
import { theme } from 'theme/theme';

const ICON_SIZE = 12;

interface WorkItemUpdatesBadgeProps {
  /** Ids of every loaded thread about the same PR, issue or task, this one included. */
  updateIds: string[];
  onArchiveAll: (emailIds: string[]) => Promise<void>;
}

/**
 * Tool notifications arrive as one email per event (assigned, PR opened,
 * comment, CI run); this says how many of the loaded cards are about the same
 * work item and clears them in one go.
 */
export const WorkItemUpdatesBadge: React.FC<WorkItemUpdatesBadgeProps> = ({ updateIds, onArchiveAll }) => {
  const { t } = useTranslation();
  const count = updateIds.length;

  const handleArchiveAll = (event: React.MouseEvent) => {
    // The card itself opens the email on click.
    event.stopPropagation();
    void onArchiveAll(updateIds);
  };

  return (
    <div
      data-testid="work-item-updates-badge"
      title={t('inbox.workItemUpdatesTitle')}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: theme.spacing.sm,
        fontSize: theme.typography.fontSize.xs,
        color: theme.colors.text.secondary,
      }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: theme.spacing.xs }}>
        <FiLayers size={ICON_SIZE} aria-hidden />
        {t('inbox.workItemUpdates', { count })}
      </span>
      <button
        type="button"
        onClick={handleArchiveAll}
        aria-label={t('inbox.workItemArchiveAllLabel', { count })}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: theme.spacing.xs,
          fontSize: theme.typography.fontSize.xs,
          color: theme.colors.primary.main,
          background: 'none',
          border: 'none',
          padding: 0,
          cursor: 'pointer',
        }}
      >
        <FiArchive size={ICON_SIZE} aria-hidden />
        {t('inbox.workItemArchiveAll', { count })}
      </button>
    </div>
  );
};
