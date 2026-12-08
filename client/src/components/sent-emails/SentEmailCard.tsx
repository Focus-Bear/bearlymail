import React from 'react';
import { useTranslation } from 'react-i18next';
import { theme } from 'theme/theme';
import { SentEmail } from 'types/email';
import { humanizeTimestamp } from 'utils/dateUtils';
import { parseAddressHeader } from 'utils/recipientParser';

interface SentEmailCardProps {
  email: SentEmail;
  onOpen: (emailId: string, event: React.MouseEvent) => void;
}

const getCardStyle = (): React.CSSProperties => ({
  display: 'block',
  width: '100%',
  textAlign: 'left',
  backgroundColor: theme.colors.background.paper,
  border: `1px solid ${theme.colors.border.light}`,
  borderRadius: theme.borderRadius.lg,
  padding: `${theme.spacing.md} ${theme.spacing.lg}`,
  cursor: 'pointer',
  color: theme.colors.text.primary,
  font: 'inherit',
  transition: theme.transitions.fast,
});

const getSingleLineStyle = (): React.CSSProperties => ({
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

/** Recipients by display name where the header has one, e.g. "Carol, bob@example.com". */
function formatRecipients(toHeader: string): string {
  const recipients = parseAddressHeader(toHeader);
  if (recipients.length === 0) {
    return toHeader;
  }
  return recipients.map(recipient => recipient.name || recipient.email).join(', ');
}

/** One sent email in the Sent view; opens the conversation when clicked. */
export const SentEmailCard: React.FC<SentEmailCardProps> = ({ email, onOpen }) => {
  const { t } = useTranslation();
  const recipients = formatRecipients(email.to);
  const subject = email.subject || t('sentEmails.noSubject');

  return (
    <button
      type="button"
      onClick={event => onOpen(email.id, event)}
      style={getCardStyle()}
      data-testid="sent-email-card"
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: theme.spacing.md }}>
        <span style={{ ...getSingleLineStyle(), fontWeight: theme.typography.fontWeight.semibold }}>
          {t('sentEmails.to', { recipients })}
        </span>
        <span style={{ flexShrink: 0, fontSize: theme.typography.fontSize.sm, color: theme.colors.text.tertiary }}>
          {humanizeTimestamp(email.sentAt)}
        </span>
      </div>
      <div style={{ ...getSingleLineStyle(), marginTop: theme.spacing.xs, fontWeight: theme.typography.fontWeight.medium }}>
        {subject}
      </div>
      {email.snippet && (
        <div
          style={{
            ...getSingleLineStyle(),
            marginTop: theme.spacing.xs,
            fontSize: theme.typography.fontSize.sm,
            color: theme.colors.text.secondary,
          }}
        >
          {email.snippet}
        </div>
      )}
    </button>
  );
};
