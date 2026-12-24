/**
 * The category header is one wrapping row: the action buttons (Archive All + overflow ⋮)
 * sit beside the name when they fit and wrap below it when they don't. The name wraps
 * instead of truncating. On mobile the padding is tighter and the name block has no
 * minimum width, so a short name shares its row with the actions.
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { Email } from 'types/email';

import { CategoryAccordion } from 'components/inbox/CategoryAccordion';
import { NotificationProvider } from 'contexts/NotificationContext';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, string>) => (opts?.category ? `${key}:${opts.category}` : key),
    i18n: { language: 'en' },
  }),
}));

const mockBreakpoints = vi.fn();
vi.mock('hooks/useResponsiveBreakpoints', () => ({
  useResponsiveBreakpoints: () => mockBreakpoints(),
}));

const emails = [{ id: '1' }] as Email[];

function renderAccordion() {
  render(
    <NotificationProvider>
      <CategoryAccordion
        category="A very long category name that would be truncated"
        categoryId="cat-uuid-1"
        emails={emails}
        count={1}
        isExpanded={false}
        onToggle={vi.fn()}
        onArchiveAll={vi.fn().mockResolvedValue(undefined)}
      >
        <div />
      </CategoryAccordion>
    </NotificationProvider>
  );
}

/** The header row is the grandparent of the Archive All button (button → actions row → header). */
function getHeaderRow(): HTMLElement {
  const button = screen.getByRole('button', { name: 'inbox.category.archiveAll' });
  return button.parentElement!.parentElement!;
}

describe('CategoryAccordion — mobile header layout', () => {
  it('uses a compact wrapping row on mobile so the actions only drop below a name that needs the room', () => {
    mockBreakpoints.mockReturnValue({ isMobile: true, isTablet: false, isDesktop: false });
    renderAccordion();
    const header = getHeaderRow();
    expect(header.style.flexDirection).toBe('row');
    expect(header.style.flexWrap).toBe('wrap');
    expect(header.style.padding).toBe('0.5rem 1rem');
    const identity = header.firstElementChild as HTMLElement;
    expect(identity.style.minWidth).toBe('0px');
    // A zero flex-basis would keep the actions on the row and squeeze a long name into a sliver.
    expect(identity.style.flex).toBe('1 1 auto');
  });

  it('keeps the roomier wrapping row on desktop', () => {
    mockBreakpoints.mockReturnValue({ isMobile: false, isTablet: false, isDesktop: true });
    renderAccordion();
    const header = getHeaderRow();
    expect(header.style.flexDirection).toBe('row');
    expect(header.style.flexWrap).toBe('wrap');
    expect(header.style.padding).toBe('1rem 1.5rem');
  });

  it('wraps a long category name instead of cutting it off', () => {
    mockBreakpoints.mockReturnValue({ isMobile: true, isTablet: false, isDesktop: false });
    renderAccordion();
    const name = screen.getByText('A very long category name that would be truncated');
    expect(name.style.whiteSpace).toBe('');
    expect(name.style.textOverflow).toBe('');
    expect(name.style.overflowWrap).toBe('anywhere');
  });
});
