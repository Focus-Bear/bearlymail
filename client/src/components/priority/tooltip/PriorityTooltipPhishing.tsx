import React, { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { theme } from 'theme/theme';

import {
  formatSenderAuthResults,
  getPhishingVerdict,
  PHISHING_VERDICTS,
  PhishingVerdict,
  PhishingVerdictEmail,
  splitPhishingReasons,
} from 'components/priority/tooltip/phishingVerdict.helpers';
import {
  PHISHING_CHECK_STATUS,
  PhishingCheckStatus,
  usePhishingCheck,
} from 'components/priority/tooltip/usePhishingCheck';
import { EMOJI_PHISHING, EMOJI_SHIELD, EMOJI_WARNING } from 'constants/emojis';

const VERDICT_STYLES: Record<PhishingVerdict, { emoji: string; color: string; background: string }> = {
  [PHISHING_VERDICTS.PHISHING]: {
    emoji: EMOJI_PHISHING,
    color: theme.colors.error.dark,
    background: theme.colors.error.light,
  },
  [PHISHING_VERDICTS.SUSPICIOUS]: {
    emoji: EMOJI_WARNING,
    color: theme.colors.text.primary,
    background: theme.colors.warning.light,
  },
  [PHISHING_VERDICTS.SAFE]: {
    emoji: EMOJI_SHIELD,
    color: theme.colors.text.primary,
    background: theme.colors.success.light,
  },
  [PHISHING_VERDICTS.NOT_CHECKED]: {
    emoji: EMOJI_SHIELD,
    color: theme.colors.text.secondary,
    background: theme.colors.background.subtle,
  },
};

const labelStyle: React.CSSProperties = {
  fontWeight: theme.typography.fontWeight.semibold,
  color: theme.colors.text.secondary,
};

interface PriorityTooltipPhishingProps {
  /** Lets the popover run the check itself when the email was never checked. */
  emailId?: string;
  email: PhishingVerdictEmail;
}

const retryButtonStyle: React.CSSProperties = {
  marginTop: theme.spacing.xs,
  padding: 0,
  background: 'none',
  border: 'none',
  color: theme.colors.primary.dark,
  textDecoration: 'underline',
  cursor: 'pointer',
  font: 'inherit',
};

/** Heading and explanation keys: an unchecked email reads as being checked, or as a failed check. */
function verdictTextKey(verdict: PhishingVerdict, status: PhishingCheckStatus): string {
  if (verdict !== PHISHING_VERDICTS.NOT_CHECKED || status === PHISHING_CHECK_STATUS.IDLE) {
    return verdict;
  }
  return status === PHISHING_CHECK_STATUS.CHECKING ? 'checking' : 'checkFailed';
}

/**
 * The phishing decision for an email, shown in the priority popover so the
 * user can see why an email was (or wasn't) flagged without opening it.
 */
export const PriorityTooltipPhishing: React.FC<PriorityTooltipPhishingProps> = ({ emailId, email: storedEmail }) => {
  const { t } = useTranslation();
  const headingId = useId();
  const { email, status, retry } = usePhishingCheck(emailId, storedEmail);
  const verdict = getPhishingVerdict(email);
  const textKey = verdictTextKey(verdict, status);
  const verdictStyle = VERDICT_STYLES[verdict];
  const reasons = splitPhishingReasons(email.phishingReason);
  const senderChecks = formatSenderAuthResults(email.senderAuthResults);

  return (
    <section
      aria-labelledby={headingId}
      data-testid="priority-tooltip-phishing"
      data-verdict={verdict}
      aria-busy={status === PHISHING_CHECK_STATUS.CHECKING}
      style={{
        marginBottom: theme.spacing.md,
        padding: theme.spacing.sm,
        borderRadius: theme.borderRadius.sm,
        backgroundColor: verdictStyle.background,
        color: verdictStyle.color,
        lineHeight: '1.4',
      }}
    >
      <h4 id={headingId} style={{ margin: 0, fontSize: theme.typography.fontSize.sm }}>
        <span aria-hidden>{verdictStyle.emoji} </span>
        {t('priority.tooltip.phishing.heading')}: {t(`priority.tooltip.phishing.verdict.${textKey}`)}
      </h4>
      {email.phishingConfidence && (
        <div style={{ marginTop: theme.spacing.xs }}>
          <span style={labelStyle}>{t('phishing.confidence')}:</span>{' '}
          {t(`phishing.confidenceLevel.${email.phishingConfidence}`)}
        </div>
      )}
      {reasons.length > 0 ? (
        <div style={{ marginTop: theme.spacing.xs }}>
          <span style={labelStyle}>{t('priority.tooltip.phishing.why')}</span>
          <ul style={{ margin: `${theme.spacing.xs} 0 0`, paddingLeft: theme.spacing.lg }}>
            {reasons.map(reason => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </div>
      ) : (
        <div style={{ marginTop: theme.spacing.xs }}>{t(`priority.tooltip.phishing.explanation.${textKey}`)}</div>
      )}
      {status === PHISHING_CHECK_STATUS.FAILED && (
        <button type="button" onClick={() => void retry()} style={retryButtonStyle}>
          {t('common.retry')}
        </button>
      )}
      {senderChecks && (
        <div style={{ marginTop: theme.spacing.xs }}>
          <span style={labelStyle}>{t('priority.tooltip.phishing.senderChecks')}:</span> {senderChecks}
        </div>
      )}
    </section>
  );
};
