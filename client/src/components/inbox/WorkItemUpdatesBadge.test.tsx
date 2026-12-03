import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import { WorkItemUpdatesBadge } from './WorkItemUpdatesBadge';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { count?: number }) => (options?.count === undefined ? key : `${key}:${options.count}`),
  }),
}));

vi.mock('theme/theme', () => ({
  theme: {
    colors: { primary: { main: '#E9902C' }, text: { secondary: '#888' } },
    spacing: { xs: '4px', sm: '8px' },
    typography: { fontSize: { xs: '12px' } },
  },
}));

describe('WorkItemUpdatesBadge', () => {
  it('says how many updates the item has', () => {
    render(<WorkItemUpdatesBadge updateIds={['a', 'b', 'c']} onArchiveAll={vi.fn()} />);

    expect(screen.getByText('inbox.workItemUpdates:3')).toBeInTheDocument();
  });

  it('archives every update of the item without opening the card', () => {
    const onArchiveAll = vi.fn().mockResolvedValue(undefined);
    const onCardClick = vi.fn();
    render(
      <div onClick={onCardClick}>
        <WorkItemUpdatesBadge updateIds={['a', 'b']} onArchiveAll={onArchiveAll} />
      </div>
    );

    fireEvent.click(screen.getByRole('button', { name: 'inbox.workItemArchiveAllLabel:2' }));

    expect(onArchiveAll).toHaveBeenCalledWith(['a', 'b']);
    expect(onCardClick).not.toHaveBeenCalled();
  });
});
