import React from 'react';
import { useTranslation } from 'react-i18next';
import { FiArrowLeft, FiSend } from 'react-icons/fi';
import { useSentEmailsQuery } from 'queries/useSentEmailsQuery';
import { theme } from 'theme/theme';

import { SentEmailCard } from 'components/sent-emails/SentEmailCard';
import { STRING_NONE } from 'constants/strings';

interface SentEmailsPanelProps {
  onOpenEmail: (emailId: string, event: React.MouseEvent) => void;
  /** Returns to the inbox tab the user came from. */
  onBack?: () => void;
}

const getLinkButtonStyle = (): React.CSSProperties => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: theme.spacing.xs,
  background: STRING_NONE,
  border: STRING_NONE,
  padding: 0,
  cursor: 'pointer',
  color: theme.colors.primary.main,
  fontSize: theme.typography.fontSize.base,
  fontWeight: theme.typography.fontWeight.medium,
});

const getSecondaryButtonStyle = (): React.CSSProperties => ({
  alignSelf: 'center',
  padding: `${theme.spacing.sm} ${theme.spacing.lg}`,
  backgroundColor: theme.colors.background.paper,
  border: `1px solid ${theme.colors.border.medium}`,
  borderRadius: theme.borderRadius.md,
  color: theme.colors.text.primary,
  cursor: 'pointer',
});

const getMessageStyle = (): React.CSSProperties => ({
  padding: `${theme.spacing.xl} ${theme.spacing.md}`,
  textAlign: 'center',
  color: theme.colors.text.secondary,
});

const SentEmailsHeader: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const { t } = useTranslation();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.sm }}>
      {onBack && (
        <button type="button" onClick={onBack} style={getLinkButtonStyle()}>
          <FiArrowLeft aria-hidden="true" />
          {t('sentEmails.backToInbox')}
        </button>
      )}
      <h2
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: theme.spacing.sm,
          margin: 0,
          color: theme.colors.text.primary,
          fontSize: theme.typography.fontSize.xl,
        }}
      >
        <FiSend aria-hidden="true" />
        {t('sentEmails.title')}
      </h2>
    </div>
  );
};

const SentEmailsError: React.FC<{ onRetry: () => void }> = ({ onRetry }) => {
  const { t } = useTranslation();
  return (
    <div role="alert" style={{ ...getMessageStyle(), display: 'flex', flexDirection: 'column', gap: theme.spacing.md }}>
      {t('sentEmails.loadFailed')}
      <button type="button" onClick={onRetry} style={getSecondaryButtonStyle()}>
        {t('common.retry')}
      </button>
    </div>
  );
};

const SentEmailsEmpty: React.FC = () => {
  const { t } = useTranslation();
  return (
    <div style={getMessageStyle()} data-testid="sent-emails-empty">
      <div style={{ fontWeight: theme.typography.fontWeight.semibold, color: theme.colors.text.primary }}>
        {t('sentEmails.empty')}
      </div>
      <div style={{ marginTop: theme.spacing.xs, fontSize: theme.typography.fontSize.sm }}>
        {t('sentEmails.emptyHint')}
      </div>
    </div>
  );
};

/** The Sent view, opened from the inbox ⋮ menu: the user's sent emails, newest first. */
export const SentEmailsPanel: React.FC<SentEmailsPanelProps> = ({ onOpenEmail, onBack }) => {
  const { t } = useTranslation();
  const { sentEmails, isPending, isError, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useSentEmailsQuery();

  const renderBody = () => {
    if (isPending) {
      return (
        <div role="status" style={getMessageStyle()}>
          {t('sentEmails.loading')}
        </div>
      );
    }
    if (isError) {
      return <SentEmailsError onRetry={() => void refetch()} />;
    }
    if (sentEmails.length === 0) {
      return <SentEmailsEmpty />;
    }
    return (
      <>
        <ul style={{ listStyle: STRING_NONE, margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: theme.spacing.sm }}>
          {sentEmails.map(email => (
            <li key={email.id}>
              <SentEmailCard email={email} onOpen={onOpenEmail} />
            </li>
          ))}
        </ul>
        {hasNextPage && (
          <button
            type="button"
            onClick={() => void fetchNextPage()}
            disabled={isFetchingNextPage}
            style={getSecondaryButtonStyle()}
          >
            {isFetchingNextPage ? t('sentEmails.loadingMore') : t('sentEmails.loadMore')}
          </button>
        )}
      </>
    );
  };

  return (
    <section
      aria-label={t('sentEmails.title')}
      style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.md, padding: `${theme.spacing.md} 0` }}
    >
      <SentEmailsHeader onBack={onBack} />
      {renderBody()}
    </section>
  );
};
