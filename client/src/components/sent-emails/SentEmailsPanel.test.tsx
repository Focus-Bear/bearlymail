import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { useSentEmailsQuery } from 'queries/useSentEmailsQuery';
import { SentEmail } from 'types/email';

import { SentEmailsPanel } from './SentEmailsPanel';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { recipients?: string }) =>
      options?.recipients === undefined ? key : `${key}:${options.recipients}`,
  }),
}));
vi.mock('queries/useSentEmailsQuery', () => ({ useSentEmailsQuery: vi.fn() }));

type SentEmailsQueryResult = ReturnType<typeof useSentEmailsQuery>;

const SENT_TO_CAROL: SentEmail = {
  id: 'email-1',
  threadId: 'thread-1',
  to: '"Carol Jones" <carol@example.com>, bob@example.com',
  subject: 'Launch plan',
  snippet: 'Here is the plan we agreed',
  sentAt: '2026-12-03T09:00:00Z',
};

function mockQuery(overrides: Partial<SentEmailsQueryResult>) {
  const result = {
    sentEmails: [],
    isPending: false,
    isError: false,
    refetch: vi.fn(),
    hasNextPage: false,
    fetchNextPage: vi.fn(),
    isFetchingNextPage: false,
    ...overrides,
  } as unknown as SentEmailsQueryResult;
  vi.mocked(useSentEmailsQuery).mockReturnValue(result);
  return result;
}

function renderPanel() {
  const onOpenEmail = vi.fn();
  const onBack = vi.fn();
  render(<SentEmailsPanel onOpenEmail={onOpenEmail} onBack={onBack} />);
  return { onOpenEmail, onBack };
}

describe('SentEmailsPanel', () => {
  it('lists sent emails with recipients by name, subject and preview', () => {
    mockQuery({ sentEmails: [SENT_TO_CAROL] });
    renderPanel();

    const card = screen.getByTestId('sent-email-card');
    expect(card).toHaveTextContent('sentEmails.to:Carol Jones, bob@example.com');
    expect(card).toHaveTextContent('Launch plan');
    expect(card).toHaveTextContent('Here is the plan we agreed');
  });

  it('opens the email when a card is clicked', () => {
    mockQuery({ sentEmails: [SENT_TO_CAROL] });
    const { onOpenEmail } = renderPanel();

    fireEvent.click(screen.getByTestId('sent-email-card'));

    expect(onOpenEmail).toHaveBeenCalledWith('email-1', expect.anything());
  });

  it('shows the empty state when nothing has been sent', () => {
    mockQuery({ sentEmails: [] });
    renderPanel();

    expect(screen.getByTestId('sent-emails-empty')).toHaveTextContent('sentEmails.empty');
    expect(screen.queryByTestId('sent-email-card')).toBeNull();
  });

  it('shows a loading state while the first page loads', () => {
    mockQuery({ isPending: true });
    renderPanel();

    expect(screen.getByRole('status')).toHaveTextContent('sentEmails.loading');
  });

  it('offers a retry when loading fails', () => {
    const query = mockQuery({ isError: true });
    renderPanel();

    expect(screen.getByRole('alert')).toHaveTextContent('sentEmails.loadFailed');
    fireEvent.click(screen.getByRole('button', { name: 'common.retry' }));
    expect(query.refetch).toHaveBeenCalled();
  });

  it('loads the next page on request', () => {
    const query = mockQuery({ sentEmails: [SENT_TO_CAROL], hasNextPage: true });
    renderPanel();

    fireEvent.click(screen.getByRole('button', { name: 'sentEmails.loadMore' }));

    expect(query.fetchNextPage).toHaveBeenCalled();
  });

  it('goes back to the inbox tabs', () => {
    mockQuery({ sentEmails: [] });
    const { onBack } = renderPanel();

    fireEvent.click(screen.getByRole('button', { name: 'sentEmails.backToInbox' }));

    expect(onBack).toHaveBeenCalled();
  });
});
