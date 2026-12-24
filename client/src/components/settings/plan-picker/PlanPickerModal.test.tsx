import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axios from 'axios';
import { VolumeUsage } from 'queries/useOrgUsage';

import { PlanPickerModal } from './PlanPickerModal';

vi.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

const showError = vi.fn();
const showSuccess = vi.fn();
vi.mock('contexts/NotificationContext', () => ({
  useNotifications: () => ({ showError, showSuccess }),
}));

vi.mock('utils/posthog', () => ({ captureEvent: vi.fn() }));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}:${JSON.stringify(params)}` : key,
  }),
}));

const TIERS = [
  { id: 'bearlymail_starter', monthlyPriceUsd: 5, emailsPerCycle: 3000, seats: 1, includesEmailTracking: false, includesCrm: false },
  { id: 'bearlymail_growth', monthlyPriceUsd: 15, emailsPerCycle: 10000, seats: 1, includesEmailTracking: true, includesCrm: true },
  { id: 'bearlymail_enterprise', monthlyPriceUsd: 40, emailsPerCycle: 30000, seats: 5, includesEmailTracking: true, includesCrm: true },
];

const CHECKOUT_URL = 'https://checkout.stripe.com/c/pay/cs_test_123';

// jsdom's window.location.assign is non-configurable, so replace the whole
// location object with a mock we can assert the redirect against.
const assignMock = vi.fn();
Object.defineProperty(window, 'location', {
  configurable: true,
  value: { assign: assignMock, href: 'http://localhost/settings', search: '', pathname: '/settings', hash: '' },
});

function buildVolumeUsage(overrides: Partial<VolumeUsage> = {}): VolumeUsage {
  return {
    emailsUsed: 100,
    emailLimit: 3000,
    percentUsed: 3,
    tier: 'none',
    planStatus: 'trial',
    trialEndsAt: null,
    ...overrides,
  };
}

function renderModal(props: Partial<React.ComponentProps<typeof PlanPickerModal>> = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <PlanPickerModal
        isOpen
        onClose={vi.fn()}
        volumeUsage={buildVolumeUsage()}
        canPurchase
        showMemberNote={false}
        {...props}
      />
    </QueryClientProvider>,
  );
}

describe('PlanPickerModal (Stripe Hosted Checkout)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedAxios.get.mockImplementation((url: string) => {
      if (url.includes('/subscriptions/tiers')) {
        return Promise.resolve({ data: TIERS });
      }
      return Promise.reject(new Error(`unexpected GET ${url}`));
    });
    mockedAxios.post.mockResolvedValue({ data: { url: CHECKOUT_URL } });
  });

  it('renders all three tiers with buy buttons for an owner/admin', async () => {
    renderModal();

    expect(await screen.findByTestId('plan-tier-card-bearlymail_starter')).toBeInTheDocument();
    expect(screen.getByTestId('plan-tier-card-bearlymail_growth')).toBeInTheDocument();
    expect(screen.getByTestId('plan-tier-card-bearlymail_enterprise')).toBeInTheDocument();
    expect(screen.getAllByText('team.settings.planPicker.choosePlan')).toHaveLength(3);
  });

  it('shows each tier\'s price and key inclusions', async () => {
    renderModal();

    expect(await screen.findByTestId('plan-tier-price-bearlymail_starter')).toHaveTextContent('"price":5');
    expect(screen.getByTestId('plan-tier-price-bearlymail_growth')).toHaveTextContent('"price":15');
    expect(screen.getByTestId('plan-tier-price-bearlymail_enterprise')).toHaveTextContent('"price":40');

    expect(screen.queryByTestId('plan-tier-email-tracking-bearlymail_starter')).not.toBeInTheDocument();
    expect(screen.getByTestId('plan-tier-email-tracking-bearlymail_growth')).toBeInTheDocument();
    expect(screen.getByTestId('plan-tier-email-tracking-bearlymail_enterprise')).toBeInTheDocument();

    expect(screen.queryByTestId('plan-tier-seats-bearlymail_starter')).not.toBeInTheDocument();
    expect(screen.queryByTestId('plan-tier-seats-bearlymail_growth')).not.toBeInTheDocument();
    expect(screen.getByTestId('plan-tier-seats-bearlymail_enterprise')).toHaveTextContent(
      'team.settings.planPicker.teamMembers:{"count":5}',
    );
  });

  it('creates a Stripe checkout session and redirects when a plan is chosen', async () => {
    renderModal();

    await userEvent.click(await screen.findByTestId('plan-choose-bearlymail_growth'));

    await waitFor(() =>
      expect(mockedAxios.post).toHaveBeenCalledWith(
        expect.stringMatching(/\/subscriptions\/checkout$/),
        { tierId: 'bearlymail_growth' },
      ),
    );
    await waitFor(() => expect(assignMock).toHaveBeenCalledWith(CHECKOUT_URL));
    expect(showError).not.toHaveBeenCalled();
  });

  it('shows an error toast and does not redirect when checkout creation fails', async () => {
    mockedAxios.post.mockRejectedValue(new Error('boom'));
    renderModal();

    await userEvent.click(await screen.findByTestId('plan-choose-bearlymail_enterprise'));

    await waitFor(() => expect(showError).toHaveBeenCalledWith('team.settings.planPicker.purchaseError'));
    expect(assignMock).not.toHaveBeenCalled();
    // Button is re-enabled for a retry.
    expect(await screen.findByTestId('plan-choose-bearlymail_enterprise')).toBeEnabled();
  });

  it('highlights the current plan and disables its button', async () => {
    renderModal({
      volumeUsage: buildVolumeUsage({ planStatus: 'active', tier: 'bearlymail_growth' }),
    });

    await screen.findByTestId('plan-tier-card-bearlymail_growth');
    expect(screen.getAllByText('team.settings.planPicker.currentPlan').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByTestId('plan-choose-bearlymail_growth')).not.toBeInTheDocument();
    expect(screen.getByTestId('plan-choose-bearlymail_starter')).toBeInTheDocument();
  });

  it('sends an org that already has a subscription to the billing portal instead of a second checkout', async () => {
    const portalUrl = 'https://billing.stripe.com/p/session/test_123';
    mockedAxios.post.mockResolvedValue({ data: { url: portalUrl } });
    renderModal({
      volumeUsage: buildVolumeUsage({
        planStatus: 'active',
        tier: 'bearlymail_starter',
        hasBillingAccount: true,
        hasStripeSubscription: true,
      }),
    });

    await userEvent.click(await screen.findByTestId('plan-manage-billing-bearlymail_growth'));

    await waitFor(() => expect(assignMock).toHaveBeenCalledWith(portalUrl));
    expect(mockedAxios.post).toHaveBeenCalledWith(expect.stringMatching(/\/subscriptions\/portal$/));
    expect(mockedAxios.post).not.toHaveBeenCalledWith(expect.stringMatching(/\/subscriptions\/checkout$/), expect.anything());
    expect(screen.queryByText('team.settings.planPicker.choosePlan')).not.toBeInTheDocument();
    expect(screen.getByText('team.settings.planPicker.changeInBillingNote')).toBeInTheDocument();
  });

  it('lets an org whose subscription has ended buy again through checkout', async () => {
    renderModal({
      volumeUsage: buildVolumeUsage({ planStatus: 'expired', hasBillingAccount: true, hasStripeSubscription: false }),
    });

    expect(await screen.findByTestId('plan-choose-bearlymail_growth')).toBeInTheDocument();
    expect(screen.queryByText('team.settings.planPicker.changeInBillingNote')).not.toBeInTheDocument();
  });

  it('shows a read-only view with a hint for non-admin members', async () => {
    renderModal({ canPurchase: false, showMemberNote: true });

    await screen.findByTestId('plan-tier-card-bearlymail_starter');
    expect(screen.getByText('team.settings.planPicker.memberNote')).toBeInTheDocument();
    expect(screen.queryByText('team.settings.planPicker.choosePlan')).not.toBeInTheDocument();
  });

  it('falls back to the contact-us CTA when the user has no org to bill', async () => {
    renderModal({ canPurchase: false, showMemberNote: false });

    await screen.findByTestId('plan-tier-card-bearlymail_starter');
    expect(screen.getAllByText('team.settings.planPicker.contactUs')).toHaveLength(3);
    expect(screen.getByText('team.settings.planPicker.contactNote')).toBeInTheDocument();
    expect(screen.queryByText('team.settings.planPicker.choosePlan')).not.toBeInTheDocument();
  });
});
