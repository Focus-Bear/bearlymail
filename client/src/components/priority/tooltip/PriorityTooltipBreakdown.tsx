import React from 'react';
import { useTranslation } from 'react-i18next';
import { theme } from 'theme/theme';

import {
  bodyTextStyle,
  cardStyle,
  sectionTitleStyle,
  strongTextStyle,
} from 'components/priority/tooltip/priorityPopup.styles';
import { FactorBar } from 'components/priority/tooltip/PriorityScoreBar';
import { factorBarPercent, factorColor, ScoreFactor } from 'components/priority/tooltip/scoreBarSegments';

interface PriorityTooltipBreakdownProps {
  breakdown: ScoreFactor[];
}

const FACTOR_CARD_PADDING = '15px';
const FACTOR_CARD_GAP = '14px';
const FACTOR_CARD_INNER_GAP = '6px';

const formatSignedPoints = (value: number): string => `${value > 0 ? '+' : ''}${value.toFixed(0)}`;

interface FactorCardProps {
  item: ScoreFactor;
  color: string;
}

const FactorCard: React.FC<FactorCardProps> = ({ item, color }) => (
  <div
    data-testid="priority-factor-card"
    style={{
      ...cardStyle,
      display: 'flex',
      flexDirection: 'column',
      gap: FACTOR_CARD_INNER_GAP,
      padding: FACTOR_CARD_PADDING,
    }}
  >
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: theme.spacing.sm }}>
      <span style={{ ...strongTextStyle, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {item.factor}
      </span>
      <span
        style={{
          ...strongTextStyle,
          flexShrink: 0,
          color: item.value < 0 ? theme.colors.error.main : theme.colors.priorityPopup.factorValue,
        }}
      >
        {formatSignedPoints(item.value)}
      </span>
    </div>
    <FactorBar color={color} percent={factorBarPercent(item.value)} />
    {item.description && <div style={bodyTextStyle}>{item.description}</div>}
  </div>
);

export const PriorityTooltipBreakdown: React.FC<PriorityTooltipBreakdownProps> = ({ breakdown }) => {
  const { t } = useTranslation();
  if (!breakdown || breakdown.length === 0) {
    return null;
  }

  return (
    <div style={{ marginBottom: theme.spacing.md }}>
      <h4 style={sectionTitleStyle}>{t('emailDetail.scoreBreakdown')}</h4>
      <div style={{ display: 'flex', flexDirection: 'column', gap: FACTOR_CARD_GAP }}>
        {breakdown.map((item, index) => (
          <FactorCard
            key={`${item.factor}-${item.value}-${item.description}`}
            item={item}
            color={factorColor(index, item.value)}
          />
        ))}
      </div>
    </div>
  );
};
