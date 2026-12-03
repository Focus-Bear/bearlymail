import { theme } from 'theme/theme';

import { factorBarPercent, factorColor, scoreBarSegments } from './scoreBarSegments';

const factor = (name: string, value: number) => ({ factor: name, value, description: '' });

describe('scoreBarSegments', () => {
  it('gives each positive factor a segment proportional to its share of the score', () => {
    const segments = scoreBarSegments(
      [factor('🔥 Urgency', 8), factor('🎯 Goal Alignment', 32), factor('😊 Sentiment', 0)],
      40
    );
    expect(segments.map(segment => segment.widthPercent)).toEqual([8, 32]);
    expect(segments.map(segment => segment.color)).toEqual(theme.colors.priorityPopup.factorPalette.slice(0, 2));
  });

  it('shrinks the positives so the bar still ends at the score when a factor is negative', () => {
    const segments = scoreBarSegments(
      [factor('🔥 Urgency', 30), factor('🎯 Goal Alignment', 20), factor('📖 Read', -15)],
      35
    );
    const total = segments.reduce((sum, segment) => sum + segment.widthPercent, 0);
    expect(total).toBeCloseTo(35);
    expect(segments).toHaveLength(2);
  });

  it('draws nothing for a zero or negative score and caps at 100', () => {
    expect(scoreBarSegments([factor('🔥 Urgency', -10)], -10)).toEqual([]);
    const capped = scoreBarSegments([factor('⚡ Deterministic rule', 120)], 120);
    expect(capped[0].widthPercent).toBe(100);
  });
});

describe('factorBarPercent / factorColor', () => {
  it('scales a factor against 50 points and colours negatives as errors', () => {
    expect(factorBarPercent(25)).toBe(50);
    expect(factorBarPercent(-15)).toBe(30);
    expect(factorBarPercent(95)).toBe(100);
    expect(factorColor(0, -15)).toBe(theme.colors.error.main);
  });
});
