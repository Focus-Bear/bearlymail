import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axios from 'axios';

import { AUTO_ARCHIVE_RULE_NAME_MAX_CHARS } from 'constants/autoArchive';

import { AutoArchiveProposal } from './autoArchiveProposals.api';
import { AutoArchiveProposalsPanel } from './AutoArchiveProposalsPanel';

vi.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

const showSuccess = vi.fn();
const showError = vi.fn();
vi.mock('contexts/NotificationContext', () => ({
  useNotifications: () => ({ showSuccess, showError }),
}));

vi.mock('utils/posthog', () => ({ captureEvent: vi.fn() }));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) => (params ? `${key}:${JSON.stringify(params)}` : key),
  }),
}));

const stats = (overrides = {}) => ({
  matched: 48,
  engaged: 0,
  strongEngaged: 0,
  glanced: 0,
  opened: 0,
  replied: 0,
  starred: 0,
  ...overrides,
});

const proposal: AutoArchiveProposal = {
  id: 'p1',
  status: 'pending',
  scope: 'address',
  senderDisplay: 'GitHub <notifications@github.com>',
  senderNames: [],
  condition: {
    senderPattern: 'notifications@github.com',
    subjectPatterns: ['check translations'],
    bodyPatterns: [],
  },
  evidence: {
    windowDays: 60,
    senderTotal: 132,
    window: stats(),
    holdout: stats({ matched: 17 }),
    openRate: 0,
    engagementUpperBound: 0.07,
    clusterSize: 31,
    sampleSubjects: ['[Focus-Bear/Mac-App] Run failed: Check Translations - main (cc20259)'],
    firstMatchedAt: '2026-08-21T07:52:09.444Z',
    lastMatchedAt: '2026-10-19T13:19:54.484Z',
  },
  workflowRuleId: null,
  createdAt: '2026-10-20T00:00:00Z',
  updatedAt: '2026-10-20T00:00:00Z',
};

const renderPanel = (props: React.ComponentProps<typeof AutoArchiveProposalsPanel> = {}) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AutoArchiveProposalsPanel {...props} />
    </QueryClientProvider>
  );

describe('AutoArchiveProposalsPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedAxios.get.mockResolvedValue({ data: [proposal] });
    mockedAxios.post.mockResolvedValue({ data: { ...proposal, status: 'approved' } });
  });

  it('shows the proposed rule, its evidence and the precision safeguard', async () => {
    renderPanel();

    expect(await screen.findByText('GitHub <notifications@github.com>')).toBeInTheDocument();
    expect(screen.getByText('check translations')).toBeInTheDocument();
    expect(screen.getByText('settings.autoArchive.impact.engagedNone')).toBeInTheDocument();
    expect(screen.getByText('0%')).toBeInTheDocument();
  });

  it('approving creates the rule, removes the card and refreshes workflows', async () => {
    const onRuleCreated = vi.fn();
    renderPanel({ onRuleCreated });

    await userEvent.click(await screen.findByText('settings.autoArchive.card.approve'));

    await waitFor(() => expect(onRuleCreated).toHaveBeenCalled());
    const [url, body] = mockedAxios.post.mock.calls[0];
    expect(url).toMatch(/\/auto-archive-proposals\/p1\/approve$/);
    expect(body).toEqual({
      name: expect.stringContaining('settings.autoArchive.ruleName'),
      keywords: undefined,
    });
    expect(showSuccess).toHaveBeenCalledWith('settings.autoArchive.approved');
    expect(screen.queryByText('GitHub <notifications@github.com>')).not.toBeInTheDocument();
  });

  it('dismissing is remembered server-side and creates nothing', async () => {
    const onRuleCreated = vi.fn();
    renderPanel({ onRuleCreated });

    await userEvent.click(await screen.findByText('settings.autoArchive.card.dismiss'));

    await waitFor(() =>
      expect(screen.queryByText('GitHub <notifications@github.com>')).not.toBeInTheDocument()
    );
    expect(mockedAxios.post).toHaveBeenCalledTimes(1);
    expect(mockedAxios.post.mock.calls[0][0]).toMatch(/\/auto-archive-proposals\/p1\/dismiss$/);
    expect(onRuleCreated).not.toHaveBeenCalled();
  });

  it('editing keywords re-checks the rule and approves the edited version', async () => {
    mockedAxios.post.mockImplementation(async (url: string) =>
      url.endsWith('/preview')
        ? { data: { condition: proposal.condition, senderTotal: 132, window: stats({ matched: 75, engaged: 33, replied: 9 }), sampleSubjects: [] } }
        : { data: { ...proposal, status: 'approved' } }
    );
    renderPanel();

    await userEvent.click(await screen.findByText('settings.autoArchive.card.edit'));
    await userEvent.click(screen.getByLabelText('common.remove'));
    await userEvent.type(
      screen.getByPlaceholderText('settings.autoArchive.editor.subjectPlaceholder'),
      '[[Focus-Bear/Mac-App]{enter}'
    );

    await waitFor(() =>
      expect(
        screen.getByText('settings.autoArchive.impact.engagedSome:{"count":33,"replied":9}')
      ).toBeInTheDocument()
    );
    const previewCalls = mockedAxios.post.mock.calls.filter(([url]) => String(url).endsWith('/preview'));
    expect(previewCalls[previewCalls.length - 1][1]).toEqual({
      subjectPatterns: ['[Focus-Bear/Mac-App]'],
      bodyPatterns: [],
    });

    await userEvent.click(screen.getByText('settings.autoArchive.card.approveEdited'));
    await waitFor(() => expect(showSuccess).toHaveBeenCalled());
    const approveCall = mockedAxios.post.mock.calls.find(([url]) => String(url).endsWith('/approve'));
    expect(approveCall?.[1]).toMatchObject({
      keywords: { subjectPatterns: ['[Focus-Bear/Mac-App]'], bodyPatterns: [] },
    });
  });

  describe('sender name on a shared address', () => {
    const MEETUP_ADDRESS = 'info@email.meetup.com';
    const IGNORED_GROUP = "Men's ADHD Support Group National";
    const KEPT_GROUP = 'Melbourne Rust Meetup';
    const meetupProposal: AutoArchiveProposal = {
      ...proposal,
      id: 'meetup',
      senderDisplay: `"${IGNORED_GROUP}" <${MEETUP_ADDRESS}>`,
      senderNames: [IGNORED_GROUP, KEPT_GROUP],
      condition: { senderPattern: MEETUP_ADDRESS, subjectPatterns: [], bodyPatterns: [] },
    };
    const previewBodies = () =>
      mockedAxios.post.mock.calls.filter(([url]) => String(url).endsWith('/preview')).map(([, body]) => body);

    beforeEach(() => {
      mockedAxios.get.mockResolvedValue({ data: [meetupProposal] });
      mockedAxios.post.mockImplementation(async (url: string) =>
        url.endsWith('/preview')
          ? { data: { condition: meetupProposal.condition, senderTotal: 99, window: stats({ matched: 40 }), sampleSubjects: [] } }
          : { data: { ...meetupProposal, status: 'approved' } }
      );
    });

    it('offers every email from the address (the default) or only one sender name', async () => {
      renderPanel();

      const anyName = await screen.findByLabelText(
        `settings.autoArchive.senderName.anyName:{"address":"${MEETUP_ADDRESS}"}`
      );
      expect(anyName).toBeChecked();
      expect(screen.getByLabelText('settings.autoArchive.senderName.onlyNamePicker')).not.toBeChecked();
      expect(screen.getByRole('option', { name: KEPT_GROUP })).toBeInTheDocument();
      expect(mockedAxios.post).not.toHaveBeenCalled();
    });

    it('keeps the sender names and address out of analytics autocapture', async () => {
      renderPanel();

      // The card itself, because a click inside it also reports the card's label.
      const card = await screen.findByRole('article');
      expect(card.getAttribute('aria-label')).toContain(MEETUP_ADDRESS);
      expect(card).toHaveClass('ph-no-capture');
    });

    it('re-checks and approves the rule narrowed to the chosen sender name', async () => {
      renderPanel();

      await userEvent.click(await screen.findByLabelText('settings.autoArchive.senderName.onlyNamePicker'));
      await waitFor(() => expect(previewBodies()).toContainEqual(expect.objectContaining({ senderName: IGNORED_GROUP })));
      expect(screen.getByText(/settings\.autoArchive\.rule\.senderNameIs/)).toBeInTheDocument();

      await userEvent.selectOptions(screen.getByLabelText('settings.autoArchive.senderName.pickerLabel'), KEPT_GROUP);
      await waitFor(() =>
        expect(previewBodies()[previewBodies().length - 1]).toEqual({
          subjectPatterns: [],
          bodyPatterns: [],
          senderName: KEPT_GROUP,
        })
      );
      expect(
        await screen.findByText('settings.autoArchive.impact.matchedValue:{"count":40,"total":99}')
      ).toBeInTheDocument();

      await userEvent.click(screen.getByText('settings.autoArchive.card.approveEdited'));
      await waitFor(() => expect(showSuccess).toHaveBeenCalled());
      const approveCall = mockedAxios.post.mock.calls.find(([url]) => String(url).endsWith('/approve'));
      expect(approveCall?.[1]).toMatchObject({
        senderName: KEPT_GROUP,
        name: expect.stringMatching(/ruleNameSenderOnly.*senderWithName.*Melbourne Rust Meetup/),
      });
    });

    it('shortens a rule name that is longer than the server accepts', async () => {
      const longName = 'Adult ADHD Support Group '.repeat(8).trim();
      mockedAxios.get.mockResolvedValue({ data: [{ ...meetupProposal, senderNames: [longName] }] });
      renderPanel();

      await userEvent.click(await screen.findByLabelText(/senderName\.onlyName:/));
      await userEvent.click(screen.getByText('settings.autoArchive.card.approveEdited'));

      await waitFor(() => expect(showSuccess).toHaveBeenCalled());
      const approveCall = mockedAxios.post.mock.calls.find(([url]) => String(url).endsWith('/approve'));
      expect(approveCall?.[1]).toMatchObject({ senderName: longName });
      expect((approveCall?.[1] as { name: string }).name).toHaveLength(AUTO_ARCHIVE_RULE_NAME_MAX_CHARS);
    });

    it('switching back to every email approves an address-only rule', async () => {
      renderPanel();

      await userEvent.click(await screen.findByLabelText('settings.autoArchive.senderName.onlyNamePicker'));
      await userEvent.click(
        screen.getByLabelText(`settings.autoArchive.senderName.anyName:{"address":"${MEETUP_ADDRESS}"}`)
      );
      await userEvent.click(screen.getByText('settings.autoArchive.card.approve'));

      await waitFor(() => expect(showSuccess).toHaveBeenCalled());
      const approveCall = mockedAxios.post.mock.calls.find(([url]) => String(url).endsWith('/approve'));
      expect(approveCall?.[1]).toEqual({ name: expect.any(String), keywords: undefined, senderName: undefined });
    });
  });

  it('offers no sender-name choice before the sender has been re-checked', async () => {
    renderPanel();

    expect(await screen.findByText('GitHub <notifications@github.com>')).toBeInTheDocument();
    expect(screen.queryByText('settings.autoArchive.senderName.legend')).not.toBeInTheDocument();
  });

  it('shows an empty state when there is nothing to suggest', async () => {
    mockedAxios.get.mockResolvedValue({ data: [] });
    renderPanel();

    expect(await screen.findByText('settings.autoArchive.empty')).toBeInTheDocument();
  });

  it('queues a fresh check on request', async () => {
    mockedAxios.post.mockResolvedValue({ data: { queued: true } });
    renderPanel();

    await userEvent.click(await screen.findByText('settings.autoArchive.scanNow'));

    expect(mockedAxios.post.mock.calls[0][0]).toMatch(/\/auto-archive-proposals\/scan$/);
    expect(await screen.findByText('settings.autoArchive.scanQueued')).toBeInTheDocument();
  });
});
