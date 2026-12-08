import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import axios from 'axios';

import { HTTP_PAYMENT_REQUIRED } from 'constants/numbers';
import { AI_VOLUME_LIMIT_REACHED_CODE } from 'constants/strings';

import { PriorityTooltipPhishing } from './PriorityTooltipPhishing';
import { resetAutoCheckedEmailIds } from './usePhishingCheck';

vi.mock('axios', () => ({ default: { post: vi.fn() } }));
const mockedPost = vi.mocked(axios.post);

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const SENDGRID_REASON =
  'The sender name claims to be Twilio SendGrid but the email comes from botmd.io, which is not a Twilio SendGrid domain; it pressures you to act to restore your account.';

describe('PriorityTooltipPhishing', () => {
  it('shows a phishing verdict with its confidence, reasons and sender checks', () => {
    render(
      <PriorityTooltipPhishing
        email={{
          phishingConfidence: 'high',
          phishingReason: SENDGRID_REASON,
          senderAuthResults: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
          phishingCheckedAt: '2026-11-30T05:00:00.000Z',
        }}
      />
    );

    const section = screen.getByRole('region', { name: /priority\.tooltip\.phishing\.heading/ });
    expect(section).toHaveAttribute('data-verdict', 'phishing');
    expect(section).toHaveTextContent('priority.tooltip.phishing.verdict.phishing');
    expect(section).toHaveTextContent('phishing.confidenceLevel.high');
    expect(screen.getAllByRole('listitem').map(item => item.textContent)).toEqual([
      'The sender name claims to be Twilio SendGrid but the email comes from botmd.io, which is not a Twilio SendGrid domain',
      'It pressures you to act to restore your account',
    ]);
    expect(section).toHaveTextContent('SPF pass · DKIM pass · DMARC pass');
  });

  it('says the email was checked and found clean', () => {
    render(
      <PriorityTooltipPhishing email={{ phishingConfidence: null, phishingCheckedAt: '2026-11-30T05:00:00.000Z' }} />
    );

    const section = screen.getByTestId('priority-tooltip-phishing');
    expect(section).toHaveAttribute('data-verdict', 'safe');
    expect(section).toHaveTextContent('priority.tooltip.phishing.explanation.safe');
    expect(section).not.toHaveTextContent('phishing.confidence');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('says when the check has not run yet instead of calling the email safe', () => {
    render(<PriorityTooltipPhishing email={{ phishingConfidence: null, phishingCheckedAt: null }} />);

    const section = screen.getByTestId('priority-tooltip-phishing');
    expect(section).toHaveAttribute('data-verdict', 'notChecked');
    expect(section).toHaveTextContent('priority.tooltip.phishing.explanation.notChecked');
  });
});

describe('PriorityTooltipPhishing — checking emails that were never checked', () => {
  const UNCHECKED = { phishingConfidence: null, phishingCheckedAt: null };
  const verdictOf = () =>
    screen.getByRole('region', { name: /priority\.tooltip\.phishing\.heading/ }).getAttribute('data-verdict');

  beforeEach(() => {
    mockedPost.mockReset();
    resetAutoCheckedEmailIds();
  });

  it('runs the check straight away and shows the result', async () => {
    mockedPost.mockResolvedValueOnce({
      data: { checked: true, phishingConfidence: null, phishingReason: null, phishingCheckedAt: '2026-12-01T00:00:00Z' },
    });

    render(<PriorityTooltipPhishing emailId="email-1" email={UNCHECKED} />);

    expect(screen.getByText(/priority\.tooltip\.phishing\.verdict\.checking/)).toBeInTheDocument();
    expect(await screen.findByText(/priority\.tooltip\.phishing\.verdict\.safe/)).toBeInTheDocument();
    expect(verdictOf()).toBe('safe');
    expect(mockedPost).toHaveBeenCalledWith(expect.stringMatching(/\/summarize\/email-1\/phishing-check$/));
  });

  it('says when the check could not run, and Try again runs it again', async () => {
    mockedPost.mockResolvedValueOnce({ data: { checked: false } }).mockResolvedValueOnce({
      data: { checked: true, phishingConfidence: 'high', phishingReason: 'Lookalike domain', phishingCheckedAt: 'x' },
    });

    render(<PriorityTooltipPhishing emailId="email-2" email={UNCHECKED} />);

    fireEvent.click(await screen.findByRole('button', { name: 'common.retry' }));

    expect(await screen.findByText(/priority\.tooltip\.phishing\.verdict\.phishing/)).toBeInTheDocument();
    expect(mockedPost).toHaveBeenCalledTimes(2);
  });

  it("says the check didn't run when the plan's AI volume is used up, with no retry", async () => {
    mockedPost.mockRejectedValueOnce({
      response: { status: HTTP_PAYMENT_REQUIRED, data: { code: AI_VOLUME_LIMIT_REACHED_CODE } },
    });

    render(<PriorityTooltipPhishing emailId="email-limit" email={UNCHECKED} />);

    expect(await screen.findByText(/priority\.tooltip\.phishing\.verdict\.aiLimitReached/)).toBeInTheDocument();
    expect(screen.getByText('priority.tooltip.phishing.explanation.aiLimitReached')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'common.retry' })).not.toBeInTheDocument();
  });

  it('checks each email automatically only once per session', async () => {
    mockedPost.mockResolvedValue({ data: { checked: false } });

    const { unmount } = render(<PriorityTooltipPhishing emailId="email-3" email={UNCHECKED} />);
    await screen.findByRole('button', { name: 'common.retry' });
    unmount();
    render(<PriorityTooltipPhishing emailId="email-3" email={UNCHECKED} />);

    expect(mockedPost).toHaveBeenCalledTimes(1);
  });

  it('never re-checks an email that already has a verdict', () => {
    render(
      <PriorityTooltipPhishing
        emailId="email-4"
        email={{ phishingConfidence: null, phishingCheckedAt: '2026-11-30T05:00:00.000Z' }}
      />
    );

    expect(mockedPost).not.toHaveBeenCalled();
  });
});
