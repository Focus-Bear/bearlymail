import React from 'react';
import { useTranslation } from 'react-i18next';
import { theme } from 'theme/theme';

import { correctLinkStyle } from 'components/priority/tooltip/priorityPopup.styles';

interface PriorityTooltipActionsProps {
  emailId: string;
  onProvideFeedback?: () => void;
}

export const PriorityTooltipActions: React.FC<PriorityTooltipActionsProps> = ({ emailId, onProvideFeedback }) => {
  const { t } = useTranslation();

  return (
    <div style={{ marginTop: theme.spacing.sm, textAlign: 'center' }}>
      <a
        href={`/email/${emailId}`}
        onClick={event => {
          event.preventDefault();
          event.stopPropagation();
          if (onProvideFeedback) {
            onProvideFeedback();
          }
        }}
        style={correctLinkStyle}
      >
        {t('priority.tooltip.correctPrioritization')}
      </a>
    </div>
  );
};
