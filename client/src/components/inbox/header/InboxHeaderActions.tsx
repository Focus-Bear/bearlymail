import React from 'react';
import { useTranslation } from 'react-i18next';
import { theme } from 'theme/theme';
import { InboxMode } from 'types/email';

import { HelpLink } from 'components/inbox/header/HelpLink';
import { EMOJI_BUG } from 'constants/emojis';

interface InboxHeaderActionsProps {
  mode: InboxMode;
  isAdmin?: boolean;
  debugViewOpen?: boolean;
  onToggleDebug?: () => void;
}

/**
 * Inbox header actions component.
 * Displays the debug toggle (admin only) and the help link; the ⋮ overflow menu
 * sits beside the filter toggle instead (InboxOverflowMenu).
 */
export const InboxHeaderActions: React.FC<InboxHeaderActionsProps> = ({
  mode,
  isAdmin,
  debugViewOpen,
  onToggleDebug,
}) => {
  const { t } = useTranslation();

  return (
    <div style={{ display: 'flex', gap: theme.spacing.sm, alignItems: 'center' }}>
      {isAdmin && onToggleDebug && (
        <button
          onClick={onToggleDebug}
          title={t('inbox.toggleDebug')}
          style={{
            padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
            fontSize: theme.typography.fontSize.base,
            borderRadius: theme.borderRadius.md,
            border: debugViewOpen
              ? `1px solid ${theme.colors.warning.main}`
              : `1px solid ${theme.colors.border.medium}`,
            backgroundColor: debugViewOpen ? theme.colors.warning.light : theme.colors.background.paper,
            color: theme.colors.text.primary,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: theme.spacing.xs,
            transition: theme.transitions.fast,
          }}
        >
          <span>{EMOJI_BUG}</span>
        </button>
      )}
      <HelpLink mode={mode} />
    </div>
  );
};
