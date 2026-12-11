/**
 * Unit tests for MetadataIndicators — phishing badge and other metadata badges.
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { Email } from 'types/email';

import { MetadataIndicators } from './MetadataIndicators';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options && 'question' in options ? `${key} ${JSON.stringify(options)}` : key,
  }),
}));

vi.mock('theme/theme', () => ({
  theme: {
    colors: {
      accent: { info: '#E9902C' },
      primary: { main: '#E9902C', subtle: '#FCF8F0' },
      text: { secondary: '#888', inverse: '#FFFFFF' },
      brand: { richBlack: '#0B0B0B' },
      background: { subtle: '#f5f5f5' },
      error: { main: '#EF4444', light: '#FEE2E2' },
    },
    spacing: { xs: '4px', sm: '8px' },
    typography: { fontSize: { xs: '12px' }, fontWeight: { semibold: 600 } },
    borderRadius: { sm: '4px' },
  },
}));

vi.mock('constants/emojis', () => ({
  EMOJI_CHECK: '✅',
  EMOJI_NOTE: '📝',
  EMOJI_PHISHING: '🛑',
}));

vi.mock('components/email-detail/emailPhishingWarning.helpers', () => ({
  shouldShowPhishingAlert: (confidence: string | null | undefined) =>
    confidence === 'medium' || confidence === 'high',
}));

const makeEmail = (overrides: Partial<Email> = {}): Email =>
  ({
    id: 'email-1',
    threadId: 'thread-1',
    from: 'test@example.com',
    subject: 'Test',
    isRead: false,
    isSnoozed: false,
    receivedAt: new Date().toISOString(),
    ...overrides,
  } as Email);

describe('MetadataIndicators – phishing badge', () => {
  it('renders phishing badge for high confidence', () => {
    render(<MetadataIndicators email={makeEmail({ phishingConfidence: 'high' })} />);
    expect(screen.getByTestId('phishing-badge')).toBeInTheDocument();
    expect(screen.getByTestId('phishing-badge')).toHaveTextContent('inbox.phishingFlag');
  });

  it('renders phishing badge for medium confidence', () => {
    render(<MetadataIndicators email={makeEmail({ phishingConfidence: 'medium' })} />);
    expect(screen.getByTestId('phishing-badge')).toBeInTheDocument();
  });

  it('does NOT render phishing badge for low confidence', () => {
    render(<MetadataIndicators email={makeEmail({ phishingConfidence: 'low' })} />);
    expect(screen.queryByTestId('phishing-badge')).not.toBeInTheDocument();
  });

  it('does NOT render phishing badge when phishingConfidence is null', () => {
    render(<MetadataIndicators email={makeEmail({ phishingConfidence: null })} />);
    expect(screen.queryByTestId('phishing-badge')).not.toBeInTheDocument();
  });

  it('does NOT render phishing badge when phishingConfidence is undefined', () => {
    render(<MetadataIndicators email={makeEmail()} />);
    expect(screen.queryByTestId('phishing-badge')).not.toBeInTheDocument();
  });
});

describe('MetadataIndicators – auto-responder draft badge', () => {
  it('shows "Reply draft ready" when the auto-responder left a draft', () => {
    render(<MetadataIndicators email={makeEmail({ hasAutoResponseDraft: true })} />);
    const badge = screen.getByTestId('auto-response-draft-badge');
    expect(badge).toHaveTextContent('inbox.autoResponseDraftBadge');
    expect(badge).toHaveAttribute('title', 'inbox.autoResponseDraftBadgeTitle');
  });

  it('does not show the badge otherwise', () => {
    render(<MetadataIndicators email={makeEmail({ hasAutoResponseDraft: false })} />);
    expect(screen.queryByTestId('auto-response-draft-badge')).not.toBeInTheDocument();
  });

  it('says a Q&A draft came from the user\'s Q&A, which question it matched and how sure it was', () => {
    render(
      <MetadataIndicators
        email={makeEmail({
          hasAutoResponseDraft: true,
          autoDraftReason: { kind: 'faq', question: 'How can I be a guest on your podcast?', confidence: 0.934 },
        })}
      />,
    );
    const badge = screen.getByTestId('auto-response-draft-badge');
    expect(badge).toHaveTextContent('inbox.faqDraftBadge');
    expect(badge.getAttribute('title')).toBe(
      'inbox.faqDraftBadgeTitle {"question":"How can I be a guest on your podcast?","confidence":93}',
    );
  });
});

describe('MetadataIndicators – renders nothing when no indicators', () => {
  it('returns null when no indicators are present', () => {
    const { container } = render(<MetadataIndicators email={makeEmail()} />);
    expect(container.firstChild).toBeNull();
  });
});

describe('MetadataIndicators – shows other indicators alongside phishing badge', () => {
  it('shows phishing badge together with action items badge', () => {
    render(
      <MetadataIndicators email={makeEmail({ phishingConfidence: 'high', actionItemsCount: 2 })} />
    );
    expect(screen.getByTestId('phishing-badge')).toBeInTheDocument();
    expect(screen.getByText(/inbox\.actionItems/)).toBeInTheDocument();
  });

  it('shows phishing badge together with note badge', () => {
    render(
      <MetadataIndicators email={makeEmail({ phishingConfidence: 'medium', hasPrivateNote: true })} />
    );
    expect(screen.getByTestId('phishing-badge')).toBeInTheDocument();
    expect(screen.getByText(/inbox\.note/)).toBeInTheDocument();
  });
});

describe('MetadataIndicators – GitHub mention badge', () => {
  it('flags a thread where a GitHub comment mentioned the user, with a tooltip', () => {
    render(<MetadataIndicators email={makeEmail({ githubMentionedAt: '2026-12-11T08:24:07.000Z' })} />);

    const badge = screen.getByTestId('github-mention-badge');
    expect(badge).toHaveTextContent('inbox.githubMentionBadge');
    expect(badge).toHaveAttribute('title', 'inbox.githubMentionBadgeTitle');
  });

  it('shows nothing for a thread without a mention', () => {
    const { container } = render(<MetadataIndicators email={makeEmail({ githubMentionedAt: null })} />);

    expect(screen.queryByTestId('github-mention-badge')).not.toBeInTheDocument();
    expect(container).toBeEmptyDOMElement();
  });
});
