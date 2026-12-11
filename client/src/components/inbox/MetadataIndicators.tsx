import React from 'react';
import { useTranslation } from 'react-i18next';
import { FiEdit3 } from 'react-icons/fi';
import { theme } from 'theme/theme';
import { AutoDraftReason, Email } from 'types/email';

import { shouldShowPhishingAlert } from 'components/email-detail/emailPhishingWarning.helpers';
import { GithubMentionBadge } from 'components/inbox/GithubMentionBadge';
import { DRAFT_REASON_KIND_FAQ, PERCENT_SCALE } from 'constants/drafts';
import { EMOJI_CHECK, EMOJI_NOTE, EMOJI_PHISHING } from 'constants/emojis';

const EMOJI_ROBOT = '🤖';

interface MetadataIndicatorsProps {
  email: Email;
}

interface DraftBadgeText {
  label: string;
  title: string;
}

/** What the badge says, and why the draft was made when BearlyMail recorded a reason. */
function useDraftBadgeText(reason: AutoDraftReason | null | undefined): DraftBadgeText {
  const { t } = useTranslation();
  if (reason?.kind !== DRAFT_REASON_KIND_FAQ) {
    return { label: t('inbox.autoResponseDraftBadge'), title: t('inbox.autoResponseDraftBadgeTitle') };
  }
  return {
    label: t('inbox.faqDraftBadge'),
    title: t('inbox.faqDraftBadgeTitle', {
      question: reason.question,
      confidence: Math.round(reason.confidence * PERCENT_SCALE),
    }),
  };
}

/**
 * "Reply draft ready": the auto-responder, an AI assistant or a Q&A match saved
 * a reply on this thread that the user hasn't sent, edited or discarded yet.
 * A Q&A draft says which saved question it answers and how sure the match was.
 */
const AutoResponseDraftBadge: React.FC<{ reason?: AutoDraftReason | null }> = ({ reason }) => {
  const { label, title } = useDraftBadgeText(reason);
  return (
    <span
      data-testid="auto-response-draft-badge"
      title={title}
      style={{
        fontSize: theme.typography.fontSize.xs,
        color: theme.colors.primary.main,
        backgroundColor: theme.colors.primary.subtle,
        padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
        borderRadius: theme.borderRadius.sm,
        display: 'flex',
        alignItems: 'center',
        gap: theme.spacing.xs,
      }}
    >
      <FiEdit3 size={12} aria-hidden />
      {label}
    </span>
  );
};

export const MetadataIndicators: React.FC<MetadataIndicatorsProps> = ({ email }) => {
  const { t } = useTranslation();
  const hasAutoResponseMetadata = email.autoResponseCount !== undefined && email.autoResponseCount > 0;
  const showPhishingBadge = shouldShowPhishingAlert(email.phishingConfidence);
  const isGithubMention = Boolean(email.githubMentionedAt);

  const hasIndicators =
    isGithubMention ||
    (email.actionItemsCount !== undefined && email.actionItemsCount > 0) ||
    email.hasPrivateNote ||
    hasAutoResponseMetadata ||
    showPhishingBadge ||
    email.hasAutoResponseDraft;

  if (!hasIndicators) {
    return null;
  }

  return (
    <div
      style={{
        display: 'flex',
        gap: theme.spacing.sm,
        flexWrap: 'wrap',
        marginTop: theme.spacing.xs,
        marginBottom: theme.spacing.sm,
        alignItems: 'center',
      }}
    >
      {isGithubMention && <GithubMentionBadge />}
      {showPhishingBadge && (
        <span
          data-testid="phishing-badge"
          style={{
            fontSize: theme.typography.fontSize.xs,
            color: theme.colors.error.main,
            backgroundColor: theme.colors.error.light,
            padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
            borderRadius: theme.borderRadius.sm,
            display: 'flex',
            alignItems: 'center',
            gap: theme.spacing.xs,
          }}
        >
          {EMOJI_PHISHING} {t('inbox.phishingFlag')}
        </span>
      )}
      {email.hasAutoResponseDraft && <AutoResponseDraftBadge reason={email.autoDraftReason} />}
      {hasAutoResponseMetadata && (
        <span
          style={{
            fontSize: theme.typography.fontSize.xs,
            color: theme.colors.accent.info,
            backgroundColor: theme.colors.primary.subtle,
            padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
            borderRadius: theme.borderRadius.sm,
            display: 'flex',
            alignItems: 'center',
            gap: theme.spacing.xs,
          }}
        >
          {EMOJI_ROBOT}{' '}
          {t('inbox.autoResponseBadge', {
            count: email.autoResponseCount,
            sentAt: email.autoRespondedAt ? new Date(email.autoRespondedAt).toLocaleString() : t('inbox.unknownDate'),
          })}
        </span>
      )}
      {email.actionItemsCount !== undefined && email.actionItemsCount > 0 && (
        <span
          style={{
            fontSize: theme.typography.fontSize.xs,
            color: theme.colors.primary.main,
            backgroundColor: theme.colors.primary.subtle,
            padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
            borderRadius: theme.borderRadius.sm,
            display: 'flex',
            alignItems: 'center',
            gap: theme.spacing.xs,
          }}
        >
          {EMOJI_CHECK} {t('inbox.actionItems', { count: email.actionItemsCount })}
        </span>
      )}
      {email.hasPrivateNote && (
        <span
          style={{
            fontSize: theme.typography.fontSize.xs,
            color: theme.colors.text.secondary,
            backgroundColor: theme.colors.background.subtle,
            padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
            borderRadius: theme.borderRadius.sm,
            display: 'flex',
            alignItems: 'center',
            gap: theme.spacing.xs,
          }}
        >
          {EMOJI_NOTE} {t('inbox.note')}
        </span>
      )}
    </div>
  );
};
