/**
 * On a phone the Search title bar shares its row with the floating menu button, shows
 * Help as a round "?" button and leaves "Back to Inbox" to the menu so it fits on one
 * line. Wider screens keep the text links.
 */
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { render, screen } from '@testing-library/react';

import { SearchHeader } from 'components/search/SearchHeader';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('utils/posthog', () => ({ captureEvent: vi.fn() }));

const breakpoints = vi.hoisted(() => ({ isMobile: false, isTablet: false }));
vi.mock('hooks/useResponsiveBreakpoints', () => ({
  useResponsiveBreakpoints: () => ({
    isMobile: breakpoints.isMobile,
    isTablet: breakpoints.isTablet,
    isDesktop: !breakpoints.isMobile && !breakpoints.isTablet,
  }),
}));

function renderHeader() {
  render(
    <MemoryRouter>
      <SearchHeader />
    </MemoryRouter>
  );
}

describe('SearchHeader', () => {
  afterEach(() => {
    breakpoints.isMobile = false;
    breakpoints.isTablet = false;
  });

  it('on a phone shows Help as a round button and drops Back to Inbox', () => {
    breakpoints.isMobile = true;
    renderHeader();

    const help = screen.getByRole('link', { name: 'search.help' });
    expect(help.style.width).toBe('40px');
    expect(help.style.height).toBe('40px');
    expect(screen.queryByText('common.backToInbox')).toBeNull();
  });

  it('leaves room on the left for the floating menu button on narrow screens', () => {
    breakpoints.isTablet = true;
    renderHeader();

    expect(screen.getByRole('banner').style.padding).toContain('calc(');
    expect(screen.getByText('common.backToInbox')).toBeInTheDocument();
  });

  it('keeps the text Help link and Back to Inbox on desktop', () => {
    renderHeader();

    expect(screen.getByRole('link', { name: 'search.help' }).style.width).toBe('');
    expect(screen.getByText('common.backToInbox')).toBeInTheDocument();
    expect(screen.getByRole('banner').style.padding).toBe('1.5rem');
  });
});
