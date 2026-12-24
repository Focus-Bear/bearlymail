import React from 'react';
import { useTranslation } from 'react-i18next';
import { theme } from 'theme/theme';
import { AiDecisionProvider, PriorityScoreSource } from 'types/email';

import { getPrioritySourceLabelKey } from 'components/priority/tooltip/decisionSourceLabels';
import { mutedLineStyle } from 'components/priority/tooltip/priorityPopup.styles';

interface PriorityScoredByLineProps {
  source: PriorityScoreSource;
  provider?: AiDecisionProvider | null;
}

/** "Priority scored by: LLM (Gemini)" — names the engine behind the score. */
export const PriorityScoredByLine: React.FC<PriorityScoredByLineProps> = ({ source, provider }) => {
  const { t } = useTranslation();
  return (
    <div data-testid="priority-scored-by" style={{ ...mutedLineStyle, marginTop: 0, marginBottom: theme.spacing.md }}>
      {t('priority.tooltip.scoredBy.label', { sourceLabel: t(getPrioritySourceLabelKey(source, provider)) })}
    </div>
  );
};
