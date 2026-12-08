import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { isAiLimitError } from 'utils/aiLimitError';

import {
  getPhishingVerdict,
  PHISHING_VERDICTS,
  PhishingVerdictEmail,
} from 'components/priority/tooltip/phishingVerdict.helpers';
import { API_URL } from 'config/api';
import { apiEndpointPhishingCheck } from 'constants/strings';

export const PHISHING_CHECK_STATUS = {
  IDLE: 'idle',
  CHECKING: 'checking',
  FAILED: 'failed',
  /** The plan's AI volume for this cycle is used up, so the check can't run. */
  AI_LIMIT_REACHED: 'aiLimitReached',
} as const;

export type PhishingCheckStatus = (typeof PHISHING_CHECK_STATUS)[keyof typeof PHISHING_CHECK_STATUS];

type StoredVerdict = Pick<PhishingVerdictEmail, 'phishingConfidence' | 'phishingReason' | 'phishingCheckedAt'>;

type PhishingCheckResponse = { checked: false } | ({ checked: true } & StoredVerdict);

/**
 * Emails already checked automatically this session, so reopening the popover
 * (or a check that gave no verdict) doesn't call the model again and again.
 */
const autoCheckedEmailIds = new Set<string>();

/** Test hook: forget which emails were auto-checked. */
export function resetAutoCheckedEmailIds(): void {
  autoCheckedEmailIds.clear();
}

/**
 * Emails summarised before verdicts were stored read "Not checked yet". Rather
 * than ask the user to regenerate the summary, run the phishing check as soon
 * as the popover shows such an email, once per session, with a manual retry.
 */
export function usePhishingCheck(emailId: string | undefined, email: PhishingVerdictEmail) {
  const [checkedVerdict, setCheckedVerdict] = useState<StoredVerdict | null>(null);
  const [status, setStatus] = useState<PhishingCheckStatus>(PHISHING_CHECK_STATUS.IDLE);
  const shown: PhishingVerdictEmail = checkedVerdict ? { ...email, ...checkedVerdict } : email;
  const isUnchecked = getPhishingVerdict(shown) === PHISHING_VERDICTS.NOT_CHECKED;

  const runCheck = useCallback(async () => {
    if (!emailId) {
      return;
    }
    setStatus(PHISHING_CHECK_STATUS.CHECKING);
    try {
      const response = await axios.post<PhishingCheckResponse>(`${API_URL}${apiEndpointPhishingCheck(emailId)}`);
      if (!response.data.checked) {
        setStatus(PHISHING_CHECK_STATUS.FAILED);
        return;
      }
      const { phishingConfidence, phishingReason, phishingCheckedAt } = response.data;
      setCheckedVerdict({ phishingConfidence, phishingReason, phishingCheckedAt });
      setStatus(PHISHING_CHECK_STATUS.IDLE);
    } catch (error) {
      if (isAiLimitError(error)) {
        setStatus(PHISHING_CHECK_STATUS.AI_LIMIT_REACHED);
        return;
      }
      console.error('Phishing check failed:', error);
      setStatus(PHISHING_CHECK_STATUS.FAILED);
    }
  }, [emailId]);

  useEffect(() => {
    if (!emailId || !isUnchecked || autoCheckedEmailIds.has(emailId)) {
      return;
    }
    autoCheckedEmailIds.add(emailId);
    void runCheck();
  }, [emailId, isUnchecked, runCheck]);

  return { email: shown, status, retry: runCheck };
}
