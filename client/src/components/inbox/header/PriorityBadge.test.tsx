import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { mockPartial } from 'test/mockUtils';
import { simulatePageTranslation } from 'test/simulatePageTranslation';
import { Email } from 'types/email';

import { PRIORITY_CALCULATED_FLASH_MS } from 'constants/numbers';

import { PriorityBadge } from './PriorityBadge';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const PRIORITY_SCORE = 72;

const priorityTooltip = {
  hoveredPriorityEmailId: null,
  priorityExplanation: null,
  loadingPriorityExplanation: false,
  priorityExplanationError: false,
  togglePriorityTooltip: vi.fn(),
  hidePriorityTooltip: vi.fn(),
  expeditePriorityCalculation: vi.fn(),
  retryPriorityExplanation: vi.fn(),
};

const emailWith = (isProcessingPriority: boolean) =>
  mockPartial<Email>({ id: 'email-1', priorityScore: PRIORITY_SCORE, isProcessingPriority });

const renderBadge = (isProcessingPriority: boolean) => (
  <PriorityBadge email={emailWith(isProcessingPriority)} priorityTooltip={priorityTooltip} />
);

describe('header PriorityBadge', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('swaps the calculating text for the score once prioritised', () => {
    const { rerender } = render(renderBadge(true));
    expect(screen.getByText(/email\.calculating/)).toBeInTheDocument();

    rerender(renderBadge(false));

    expect(screen.queryByText(/email\.calculating/)).not.toBeInTheDocument();
    expect(screen.getByText(new RegExp(`\\(${PRIORITY_SCORE}\\)`))).toBeInTheDocument();
  });

  it('survives browser page translation while the priority recalculates', () => {
    const { container, rerender } = render(renderBadge(false));
    simulatePageTranslation(container);

    expect(() => rerender(renderBadge(true))).not.toThrow();
    simulatePageTranslation(container);
    expect(() => rerender(renderBadge(false))).not.toThrow();
    simulatePageTranslation(container);
    expect(() =>
      act(() => {
        vi.advanceTimersByTime(PRIORITY_CALCULATED_FLASH_MS + 1);
      })
    ).not.toThrow();
  });
});
