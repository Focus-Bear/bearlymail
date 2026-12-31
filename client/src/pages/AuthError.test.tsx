import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen } from '@testing-library/react';

import { startGoogleReconnect } from 'components/gmail-access/GmailAccessAlert';
import { ERROR_TYPE_AUTH_ERROR, ERROR_TYPE_MICROSOFT_CONSENT_NEEDED, ERROR_TYPE_MISSING_GMAIL_PERMISSION } from 'constants/strings';

import AuthError from './AuthError';

vi.mock('components/gmail-access/GmailAccessAlert', () => ({ startGoogleReconnect: vi.fn() }));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en' },
  }),
}));

const renderAuthError = (search: string) =>
  render(
    <MemoryRouter initialEntries={[`/auth-error?${search}`]}>
      <AuthError />
    </MemoryRouter>
  );

describe('AuthError', () => {
  it('explains how to grant Gmail access instead of offering the waitlist', () => {
    renderAuthError(
      new URLSearchParams({ error: 'auth_failed', message: 'raw', type: ERROR_TYPE_MISSING_GMAIL_PERMISSION }).toString()
    );

    expect(screen.getByText('auth.errors.missingGmailPermission.title')).toBeInTheDocument();
    expect(screen.getByText('auth.errors.missingGmailPermission.description')).toBeInTheDocument();
    expect(screen.getByText('auth.backToLogin')).toBeInTheDocument();
    expect(screen.queryByText('auth.joinWaitlist')).not.toBeInTheDocument();
  });

  it('offers a button that goes straight back to Google to allow Gmail access', () => {
    renderAuthError(
      new URLSearchParams({ error: 'auth_failed', message: 'raw', type: ERROR_TYPE_MISSING_GMAIL_PERMISSION }).toString()
    );

    fireEvent.click(screen.getByText('auth.errors.missingGmailPermission.grantButton'));

    expect(startGoogleReconnect).toHaveBeenCalledTimes(1);
  });

  it('explains Microsoft admin approval with next steps instead of the raw error or a waitlist', () => {
    const rawMessage = 'AADSTS65004: User declined to consent to access the app.';
    renderAuthError(
      new URLSearchParams({
        error: 'auth_failed',
        message: rawMessage,
        type: ERROR_TYPE_MICROSOFT_CONSENT_NEEDED,
      }).toString()
    );

    expect(screen.getByText('auth.errors.microsoftConsentNeeded.title')).toBeInTheDocument();
    expect(screen.getByText('auth.errors.microsoftConsentNeeded.stepAskAdmin')).toBeInTheDocument();
    expect(screen.getByText('auth.errors.microsoftConsentNeeded.stepOtherAccount')).toBeInTheDocument();
    expect(screen.getByText('auth.backToLogin')).toBeInTheDocument();
    expect(screen.queryByText(rawMessage)).not.toBeInTheDocument();
    expect(screen.queryByText('auth.joinWaitlist')).not.toBeInTheDocument();
  });

  it.each(['pending_approval', 'not_on_waitlist', ERROR_TYPE_AUTH_ERROR])(
    'never offers a waitlist for %s and keeps retry available',
    (type) => {
      renderAuthError(new URLSearchParams({ error: 'auth_failed', message: 'Something went wrong', type }).toString());

      expect(screen.getByText('Something went wrong')).toBeInTheDocument();
      expect(screen.getByText('auth.backToLogin')).toBeInTheDocument();
      expect(screen.queryByText('auth.joinWaitlist')).not.toBeInTheDocument();
    }
  );
});
