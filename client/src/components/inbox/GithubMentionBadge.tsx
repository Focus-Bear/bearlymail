import React from 'react';
import { useTranslation } from 'react-i18next';
import { FiAtSign } from 'react-icons/fi';
import { theme } from 'theme/theme';

const ICON_SIZE = 12;

/**
 * "Mentioned on GitHub": a teammate's GitHub comment in this thread mentioned
 * the user's own GitHub account. Filled dark so it stands apart from the light
 * informational badges — it is the one GitHub signal that needs the user.
 */
export const GithubMentionBadge: React.FC = () => {
  const { t } = useTranslation();
  return (
    <span
      data-testid="github-mention-badge"
      title={t('inbox.githubMentionBadgeTitle')}
      style={{
        fontSize: theme.typography.fontSize.xs,
        fontWeight: theme.typography.fontWeight.semibold,
        color: theme.colors.text.inverse,
        backgroundColor: theme.colors.brand.richBlack,
        padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
        borderRadius: theme.borderRadius.sm,
        display: 'flex',
        alignItems: 'center',
        gap: theme.spacing.xs,
      }}
    >
      <FiAtSign size={ICON_SIZE} aria-hidden />
      {t('inbox.githubMentionBadge')}
    </span>
  );
};
