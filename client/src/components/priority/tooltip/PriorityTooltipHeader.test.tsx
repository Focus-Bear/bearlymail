import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import { PriorityTooltipHeader } from './PriorityTooltipHeader';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) => (params ? `${key}:${JSON.stringify(params)}` : key),
  }),
}));

const breakdown = [
  { factor: '🔥 Urgency', value: 8, description: 'Time-sensitive' },
  { factor: '🎯 Goal Alignment', value: 32, description: 'Job search' },
];

describe('PriorityTooltipHeader', () => {
  it('shows the score out of 100, the level pill and a labelled score bar', () => {
    render(<PriorityTooltipHeader score={0} breakdown={breakdown} onClose={() => {}} />);
    expect(screen.getByRole('heading', { name: /scoreOutOfMax.*"score":40.*"max":100/ })).toBeInTheDocument();
    expect(screen.getByTestId('priority-level-pill')).toHaveTextContent('priority.high');
    expect(screen.getByRole('img', { name: /scoreBarLabel/ })).toBeInTheDocument();
  });

  it('closes from the labelled close button', () => {
    const onClose = vi.fn();
    render(<PriorityTooltipHeader score={40} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'common.close' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('shows the calculating state without a level pill', () => {
    render(
      <PriorityTooltipHeader
        score={0}
        breakdown={[{ factor: '🔥 Urgency', value: 0, description: 'Calculating...' }]}
        onClose={() => {}}
      />
    );
    expect(screen.getByText('email.calculating')).toBeInTheDocument();
    expect(screen.queryByTestId('priority-level-pill')).not.toBeInTheDocument();
  });
});
