import React from 'react';
import { useTranslation } from 'react-i18next';
import { FiX } from 'react-icons/fi';
import { theme } from 'theme/theme';
import { getPriorityBadge } from 'utils/priorityUtils';

import { priorityPillStyle, scoreTitleStyle } from 'components/priority/tooltip/priorityPopup.styles';
import { PriorityTotalBar } from 'components/priority/tooltip/PriorityScoreBar';
import { PRIORITY_SCORE_MAX, scoreBarSegments, ScoreFactor } from 'components/priority/tooltip/scoreBarSegments';
import { PRIORITY_STATUS_CALCULATING } from 'constants/strings';

const CLOSE_ICON_SIZE_PX = 20;

interface PriorityTooltipHeaderProps {
  score: number;
  breakdown?: ScoreFactor[];
  onClose: () => void;
  onExpedite?: () => void;
}

const isCalculatingItem = (item: ScoreFactor): boolean => !!item.description?.includes(PRIORITY_STATUS_CALCULATING);

const closeButtonStyle: React.CSSProperties = {
  marginLeft: 'auto',
  background: 'transparent',
  border: 'none',
  cursor: 'pointer',
  padding: 0,
  display: 'flex',
  color: theme.colors.priorityPopup.closeIcon,
};

export const PriorityTooltipHeader: React.FC<PriorityTooltipHeaderProps> = ({
  score,
  breakdown,
  onClose,
  onExpedite,
}) => {
  const { t } = useTranslation();
  const factors = breakdown ?? [];
  const hasBreakdown = factors.length > 0;
  // The breakdown is what the user reads below, so the headline sums it rather
  // than trusting a stored score that may predate the latest recalculation.
  const displayScore = hasBreakdown ? factors.reduce((sum, item) => sum + (item.value || 0), 0) : score;
  const isCalculating = hasBreakdown && factors.some(isCalculatingItem) && displayScore === 0;
  const canExpedite = isCalculating && !!onExpedite;
  const roundedScore = Math.round(displayScore);
  const badge = getPriorityBadge(roundedScore, t);

  return (
    <div style={{ marginBottom: theme.spacing.md }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: theme.spacing.md, marginBottom: theme.spacing.md }}>
        <h3
          style={{
            ...scoreTitleStyle,
            cursor: canExpedite ? 'pointer' : 'default',
            textDecoration: canExpedite ? 'underline' : 'none',
          }}
          onClick={canExpedite ? onExpedite : undefined}
          title={canExpedite ? t('priority.tooltip.expediteCalculation') : undefined}
        >
          {isCalculating
            ? t('email.calculating')
            : t('priority.tooltip.scoreOutOfMax', { score: roundedScore, max: PRIORITY_SCORE_MAX })}
        </h3>
        {!isCalculating && (
          <span data-testid="priority-level-pill" style={priorityPillStyle(badge.color)}>
            {badge.label}
          </span>
        )}
        <button
          type="button"
          onClick={onClose}
          style={closeButtonStyle}
          title={t('common.close')}
          aria-label={t('common.close')}
        >
          <FiX size={CLOSE_ICON_SIZE_PX} aria-hidden />
        </button>
      </div>
      <PriorityTotalBar
        segments={isCalculating ? [] : scoreBarSegments(factors, roundedScore)}
        ariaLabel={t('priority.tooltip.scoreBarLabel', { score: roundedScore, max: PRIORITY_SCORE_MAX })}
      />
    </div>
  );
};
