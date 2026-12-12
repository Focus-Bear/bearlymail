import React from 'react';
import { render, screen } from '@testing-library/react';

import { WORK_ITEM_EVENTS } from 'constants/workItems';

import { WorkItemSummaryLine } from './WorkItemSummaryLine';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { count?: number; label?: string }) => {
      if (options?.label) {
        return `${options.label} x${options.count}`;
      }
      return options?.count === undefined ? key : `${key}:${options.count}`;
    },
  }),
}));

vi.mock('theme/theme', () => ({
  theme: {
    colors: { text: { secondary: '#888' } },
    spacing: { xs: '4px' },
    typography: { fontSize: { xs: '12px' } },
  },
}));

describe('WorkItemSummaryLine', () => {
  it('tells the item history in order, with repeats counted and quiet updates folded', () => {
    render(
      <WorkItemSummaryLine
        summary={{
          steps: [
            { event: WORK_ITEM_EVENTS.OPENED, count: 1 },
            { event: WORK_ITEM_EVENTS.CI_FAILED, count: 2 },
            { event: WORK_ITEM_EVENTS.MERGED, count: 1 },
          ],
          omittedSteps: 0,
          quietCount: 3,
          total: 7,
        }}
      />
    );

    expect(screen.getByTestId('work-item-summary')).toHaveTextContent(
      'inbox.workItemEvents.opened → inbox.workItemEvents.ci_failed x2 → inbox.workItemEvents.merged · inbox.workItemQuietUpdates:3'
    );
  });

  it('marks that earlier steps were left out', () => {
    render(
      <WorkItemSummaryLine
        summary={{
          steps: [{ event: WORK_ITEM_EVENTS.MERGED, count: 1 }],
          omittedSteps: 4,
          quietCount: 0,
          total: 9,
        }}
      />
    );

    expect(screen.getByTestId('work-item-summary')).toHaveTextContent(
      'inbox.workItemEarlierSteps → inbox.workItemEvents.merged'
    );
  });

  it('shows only the quiet count when nothing notable happened', () => {
    render(<WorkItemSummaryLine summary={{ steps: [], omittedSteps: 0, quietCount: 4, total: 4 }} />);

    expect(screen.getByTestId('work-item-summary')).toHaveTextContent(/^inbox\.workItemQuietUpdates:4$/);
  });

  it('stays hidden for a single notification or no summary', () => {
    const { container } = render(
      <>
        <WorkItemSummaryLine summary={null} />
        <WorkItemSummaryLine
          summary={{ steps: [{ event: WORK_ITEM_EVENTS.OPENED, count: 1 }], omittedSteps: 0, quietCount: 0, total: 1 }}
        />
      </>
    );

    expect(container).toBeEmptyDOMElement();
  });
});
