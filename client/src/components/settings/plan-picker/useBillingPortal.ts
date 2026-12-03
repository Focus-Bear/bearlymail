import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { captureEvent } from 'utils/posthog';

import { API_URL } from 'config/api';
import { ANALYTICS_EVENTS } from 'constants/analytics-events';
import { useNotifications } from 'contexts/NotificationContext';

interface BillingPortalResponse {
  url: string;
}

/**
 * Opens the Stripe Billing Portal for the caller's org, where the owner
 * changes plan, updates the card or cancels. Cancelling there is what stops
 * Stripe charging; nothing in BearlyMail itself can end a subscription.
 */
export function useBillingPortal() {
  const { t } = useTranslation();
  const { showError } = useNotifications();
  const [isOpening, setIsOpening] = useState(false);

  const openBillingPortal = useCallback(async () => {
    if (isOpening) {
      return;
    }
    setIsOpening(true);
    try {
      const { data: portal } = await axios.post<BillingPortalResponse>(`${API_URL}/subscriptions/portal`);
      captureEvent(ANALYTICS_EVENTS.BILLING_PORTAL_OPENED);
      window.location.assign(portal.url);
    } catch {
      showError(t('team.settings.planPicker.billingPortalError'));
      setIsOpening(false);
    }
  }, [isOpening, showError, t]);

  return { isOpening, openBillingPortal };
}
