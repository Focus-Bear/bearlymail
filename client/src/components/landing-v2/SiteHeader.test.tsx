import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SIGNED_IN_CHECK_TIMEOUT_MS } from './constants';
import { SiteHeader } from './SiteHeader';

// The mocked t() echoes the key, so assertions target stable i18n keys.
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('utils/posthog', () => ({
  captureEvent: vi.fn(),
}));

interface MockAuthState {
  user: { id: string; email: string } | null;
  loading: boolean;
}

const SIGNED_IN_USER = { id: 'user-1', email: 'reader@example.com' };
const SIGN_IN_LABEL = 'landing.v2.header.signIn';
const GET_STARTED_LABEL = 'landing.v2.cta.getStarted';
const OPEN_INBOX_LABEL = 'landing.v2.header.openInbox';

let mockAuth: MockAuthState;

vi.mock('contexts/AuthContext', () => ({
  useAuth: () => mockAuth,
}));

function renderHeader() {
  return render(
    <MemoryRouter>
      <SiteHeader />
    </MemoryRouter>
  );
}

// Role queries skip aria-hidden subtrees, so they see only the button set a visitor can use.
function visibleLink(name: string) {
  return screen.queryByRole('link', { name });
}

function expectSignedOutButtons() {
  expect(visibleLink(SIGN_IN_LABEL)).toHaveAttribute('href', '/login');
  expect(visibleLink(GET_STARTED_LABEL)).toHaveAttribute('href', '/login');
  expect(visibleLink(OPEN_INBOX_LABEL)).not.toBeInTheDocument();
}

describe('SiteHeader', () => {
  beforeEach(() => {
    mockAuth = { user: null, loading: false };
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('routes the primary CTA to the direct sign-up flow, not a waitlist', () => {
    renderHeader();

    const cta = visibleLink(GET_STARTED_LABEL);
    expect(cta?.tagName).toBe('A');
    expect(cta).toHaveAttribute('href', '/login');

    // The old waitlist CTA must no longer be rendered.
    expect(screen.queryByText('landing.v2.header.joinWaitlist')).not.toBeInTheDocument();
  });

  it('links to the pricing section from the nav', () => {
    renderHeader();

    expect(screen.getByText('landing.v2.header.nav.pricing')).toHaveAttribute('href', '#pricing');
  });

  it('shows Sign in when the visitor has no session', () => {
    renderHeader();

    expectSignedOutButtons();
  });

  it('shows Open inbox, linking to the inbox, when the visitor is signed in', () => {
    mockAuth = { user: SIGNED_IN_USER, loading: false };

    renderHeader();

    expect(visibleLink(OPEN_INBOX_LABEL)).toHaveAttribute('href', '/inbox');
    expect(visibleLink(SIGN_IN_LABEL)).not.toBeInTheDocument();
    expect(visibleLink(GET_STARTED_LABEL)).not.toBeInTheDocument();
  });

  it('shows Sign in while the session check is running', () => {
    mockAuth = { user: null, loading: true };

    renderHeader();

    expectSignedOutButtons();
  });

  it('swaps to Open inbox when the session check answers in time', () => {
    vi.useFakeTimers();
    mockAuth = { user: null, loading: true };
    const { rerender } = renderHeader();

    act(() => {
      vi.advanceTimersByTime(SIGNED_IN_CHECK_TIMEOUT_MS - 1);
    });
    mockAuth = { user: SIGNED_IN_USER, loading: false };
    rerender(
      <MemoryRouter>
        <SiteHeader />
      </MemoryRouter>
    );

    expect(visibleLink(OPEN_INBOX_LABEL)).toHaveAttribute('href', '/inbox');
  });

  it('keeps Sign in when the session check answers after the timeout', () => {
    vi.useFakeTimers();
    mockAuth = { user: null, loading: true };
    const { rerender } = renderHeader();

    act(() => {
      vi.advanceTimersByTime(SIGNED_IN_CHECK_TIMEOUT_MS);
    });
    mockAuth = { user: SIGNED_IN_USER, loading: false };
    rerender(
      <MemoryRouter>
        <SiteHeader />
      </MemoryRouter>
    );

    expectSignedOutButtons();
  });

  it('keeps Sign in when the session check fails', () => {
    mockAuth = { user: null, loading: true };
    const { rerender } = renderHeader();

    // AuthProvider settles a failed /users/me (401) as "no user".
    mockAuth = { user: null, loading: false };
    rerender(
      <MemoryRouter>
        <SiteHeader />
      </MemoryRouter>
    );

    expectSignedOutButtons();
  });
});
