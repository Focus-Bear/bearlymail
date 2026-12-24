import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { clearPostLoginPath, peekPostLoginPath } from 'utils/postLoginRedirect';

import AcceptInvite from './AcceptInvite';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const mockUseAuth = vi.fn();
vi.mock('contexts/AuthContext', () => ({ useAuth: () => mockUseAuth() }));
vi.mock('queries/useValidateInvite', () => ({
  useValidateInvite: () => ({
    data: { valid: true, orgName: 'Acme', role: 'member', inviterName: 'Bob' },
    isLoading: false,
    isError: false,
  }),
}));
const mockAccept = vi.fn();
vi.mock('queries/useAcceptInvite', () => ({
  useAcceptInvite: () => ({ mutateAsync: mockAccept, isPending: false, isError: false }),
}));

function renderInvite() {
  return render(
    <MemoryRouter initialEntries={['/accept-invite/tok123']}>
      <Routes>
        <Route path="/accept-invite/:token" element={<AcceptInvite />} />
        <Route path="/login" element={<div>login page</div>} />
        <Route path="/inbox" element={<div>inbox page</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('AcceptInvite', () => {
  afterEach(() => clearPostLoginPath());

  it('sends a signed-out invitee to login and brings them back to the invite (#537)', () => {
    mockUseAuth.mockReturnValue({ user: null });
    renderInvite();

    fireEvent.click(screen.getByText('team.invite.loginToAccept'));

    expect(screen.getByText('login page')).toBeInTheDocument();
    expect(peekPostLoginPath()).toBe('/accept-invite/tok123');
  });

  it('forgets the return path once the signed-in user is back on the invite', async () => {
    mockUseAuth.mockReturnValue({ user: { id: 'u1' } });
    mockAccept.mockResolvedValue({});
    sessionStorage.setItem('bearlymail_post_login_path', '/accept-invite/tok123');
    renderInvite();

    expect(peekPostLoginPath()).toBeNull();
    fireEvent.click(screen.getByText('team.invite.accept'));

    expect(await screen.findByText('inbox page')).toBeInTheDocument();
    expect(mockAccept).toHaveBeenCalledWith('tok123');
  });
});
