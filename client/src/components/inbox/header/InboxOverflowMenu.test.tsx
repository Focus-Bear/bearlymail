import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { captureEvent } from 'utils/posthog';

import { ANALYTICS_EVENTS } from 'constants/analytics-events';

import { InboxOverflowMenu } from './InboxOverflowMenu';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('utils/posthog', () => ({ captureEvent: vi.fn() }));
vi.mock('utils/scheduledTour', () => ({
  dismissScheduledTour: vi.fn(),
  shouldShowScheduledTour: () => false,
  SCHEDULED_TOUR_UPDATED_EVENT: 'scheduled-tour-updated',
}));

const MENU_ITEM_LABELS = ['inbox.viewSentEmails', 'inbox.viewBlockedEmails', 'inbox.viewAutoRespondedEmails', 'nav.scheduled'];

function renderMenu() {
  const handlers = {
    onViewSentEmails: vi.fn(),
    onViewBlockedEmails: vi.fn(),
    onViewAutoRespondedEmails: vi.fn(),
  };
  render(
    <MemoryRouter>
      <InboxOverflowMenu {...handlers} />
    </MemoryRouter>
  );
  return handlers;
}

const openMenu = () => fireEvent.click(screen.getByRole('button', { name: 'inbox.moreInboxActions' }));

describe('InboxOverflowMenu', () => {
  beforeEach(() => vi.clearAllMocks());

  it('opens with Sent first, then the existing items', () => {
    renderMenu();
    const toggle = screen.getByRole('button', { name: 'inbox.moreInboxActions' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    openMenu();

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const items = Array.from(screen.getByTestId('inbox-overflow-menu').querySelectorAll('button'));
    expect(items.map(item => item.textContent?.trim())).toEqual(
      MENU_ITEM_LABELS.map(label => expect.stringContaining(label))
    );
  });

  it('opens the Sent view, records it and closes', () => {
    const { onViewSentEmails } = renderMenu();
    openMenu();

    fireEvent.click(screen.getByRole('button', { name: /inbox\.viewSentEmails/ }));

    expect(onViewSentEmails).toHaveBeenCalledTimes(1);
    expect(captureEvent).toHaveBeenCalledWith(ANALYTICS_EVENTS.INBOX_SENT_VIEW_OPENED);
    expect(screen.queryByTestId('inbox-overflow-menu')).toBeNull();
  });

  it('keeps the blocked and auto-responded items working', () => {
    const { onViewBlockedEmails, onViewAutoRespondedEmails } = renderMenu();
    openMenu();
    fireEvent.click(screen.getByRole('button', { name: /inbox\.viewBlockedEmails/ }));
    openMenu();
    fireEvent.click(screen.getByRole('button', { name: /inbox\.viewAutoRespondedEmails/ }));

    expect(onViewBlockedEmails).toHaveBeenCalledTimes(1);
    expect(onViewAutoRespondedEmails).toHaveBeenCalledTimes(1);
  });

  it('closes on a click outside', () => {
    renderMenu();
    openMenu();

    fireEvent.mouseDown(document.body);

    expect(screen.queryByTestId('inbox-overflow-menu')).toBeNull();
  });
});
