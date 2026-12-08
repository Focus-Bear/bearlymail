import React from 'react';
import { theme } from 'theme/theme';

import type { ScoreBarSegment } from 'components/priority/tooltip/scoreBarSegments';

const TOTAL_BAR_HEIGHT_PX = 14;
const FACTOR_BAR_HEIGHT_PX = 6;

interface ScoreBarTrackProps {
  segments: ScoreBarSegment[];
  heightPx: number;
  ariaLabel?: string;
}

/** A rounded track with segments laid end to end from the left. */
const ScoreBarTrack: React.FC<ScoreBarTrackProps> = ({ segments, heightPx, ariaLabel }) => (
  <div
    role={ariaLabel ? 'img' : undefined}
    aria-label={ariaLabel}
    aria-hidden={ariaLabel ? undefined : true}
    style={{
      display: 'flex',
      width: '100%',
      height: `${heightPx}px`,
      borderRadius: `${heightPx / 2}px`,
      backgroundColor: theme.colors.priorityPopup.barTrack,
      overflow: 'hidden',
    }}
  >
    {segments.map(segment => (
      <div
        key={segment.key}
        style={{
          width: `${segment.widthPercent}%`,
          height: '100%',
          backgroundColor: segment.color,
          borderRadius: `${heightPx / 2}px`,
        }}
      />
    ))}
  </div>
);

interface PriorityTotalBarProps {
  segments: ScoreBarSegment[];
  ariaLabel: string;
}

/** The colour-coded bar under the score: one segment per contributing factor. */
export const PriorityTotalBar: React.FC<PriorityTotalBarProps> = ({ segments, ariaLabel }) => (
  <ScoreBarTrack segments={segments} heightPx={TOTAL_BAR_HEIGHT_PX} ariaLabel={ariaLabel} />
);

interface FactorBarProps {
  color: string;
  percent: number;
}

/** A factor card's own bar, in the same colour as its segment above. */
export const FactorBar: React.FC<FactorBarProps> = ({ color, percent }) => (
  <ScoreBarTrack
    segments={percent > 0 ? [{ key: 'factor', color, widthPercent: percent }] : []}
    heightPx={FACTOR_BAR_HEIGHT_PX}
  />
);
