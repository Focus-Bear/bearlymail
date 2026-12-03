import React from 'react';
import { useTranslation } from 'react-i18next';
import { theme } from 'theme/theme';

import { UnsubscribeMailtoMessage } from 'hooks/useUnsubscribeFlow';

const fieldLabelStyle: React.CSSProperties = {
  color: theme.colors.text.tertiary,
  fontSize: theme.typography.fontSize.xs,
  fontWeight: theme.typography.fontWeight.semibold,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
};

const fieldValueStyle: React.CSSProperties = {
  margin: `0 0 ${theme.spacing.sm}`,
  color: theme.colors.text.primary,
  fontSize: theme.typography.fontSize.sm,
  overflowWrap: 'anywhere',
};

/** The unsubscribe email exactly as it will be sent, so nothing leaves the user's account unseen. */
export const UnsubscribeEmailPreview: React.FC<{ message: UnsubscribeMailtoMessage }> = ({ message }) => {
  const { t } = useTranslation();
  const fields: Array<[string, string]> = [
    [t('inbox.unsubscribeFlow.emailPreview.to'), message.to],
    [t('inbox.unsubscribeFlow.emailPreview.subject'), message.subject],
    [t('inbox.unsubscribeFlow.emailPreview.body'), message.body],
  ];
  return (
    <dl
      data-testid="unsubscribe-email-preview"
      style={{
        margin: 0,
        padding: theme.spacing.md,
        backgroundColor: theme.colors.background.subtle,
        border: `1px solid ${theme.colors.border.light}`,
        borderRadius: theme.borderRadius.md,
      }}
    >
      {fields.map(([label, value]) => (
        <React.Fragment key={label}>
          <dt style={fieldLabelStyle}>{label}</dt>
          <dd style={{ ...fieldValueStyle, whiteSpace: 'pre-wrap' }}>{value}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
};
