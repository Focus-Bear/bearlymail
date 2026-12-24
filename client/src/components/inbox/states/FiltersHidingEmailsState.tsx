import React from 'react';
import { useTranslation } from 'react-i18next';
import { theme } from 'theme/theme';

export const FILTERS_HIDING_CLEAR_TEST_ID = 'filters-hiding-clear';

interface FiltersHidingEmailsStateProps {
  /** Clears the filters so the tab shows all its emails. */
  onClearFilters?: () => void;
}

/**
 * Shown on Action / Follow Up when the list is empty only because a filter is
 * narrowing it, so it never reads as "everything has been dealt with".
 */
export const FiltersHidingEmailsState: React.FC<FiltersHidingEmailsStateProps> = ({ onClearFilters }) => {
  const { t } = useTranslation();

  return (
    <div
      data-testid="filters-hiding-emails"
      style={{
        padding: theme.spacing['3xl'],
        textAlign: 'center',
        backgroundColor: theme.colors.background.paper,
        borderRadius: theme.borderRadius.xl,
        border: `1px dashed ${theme.colors.border.medium}`,
      }}
    >
      <div style={{ fontSize: '3rem', marginBottom: theme.spacing.md }} aria-hidden="true">
        🔍
      </div>
      <h3
        style={{
          color: theme.colors.text.primary,
          marginBottom: theme.spacing.sm,
          fontWeight: theme.typography.fontWeight.semibold,
        }}
      >
        {t('inbox.filtersHiding.title')}
      </h3>
      <p style={{ color: theme.colors.text.secondary, marginBottom: onClearFilters ? theme.spacing.lg : undefined }}>
        {t('inbox.filtersHiding.body')}
      </p>
      {onClearFilters && (
        <button
          type="button"
          onClick={onClearFilters}
          data-testid={FILTERS_HIDING_CLEAR_TEST_ID}
          style={{
            padding: `${theme.spacing.sm} ${theme.spacing.lg}`,
            backgroundColor: theme.colors.accent.success,
            color: theme.colors.common.white,
            border: 'none',
            borderRadius: theme.borderRadius.md,
            cursor: 'pointer',
            fontWeight: theme.typography.fontWeight.semibold,
            fontSize: theme.typography.fontSize.sm,
          }}
        >
          {t('inbox.filtersHiding.clear')}
        </button>
      )}
    </div>
  );
};
