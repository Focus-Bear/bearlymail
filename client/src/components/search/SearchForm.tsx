import React from 'react';
import { useTranslation } from 'react-i18next';
import { theme } from 'theme/theme';

import { COLOR_NAMED_WHITE } from 'constants/colors';
import { OPACITY_DISABLED, OPACITY_FULL } from 'constants/numbers';
import { STRING_NONE } from 'constants/strings';
import { useResponsiveBreakpoints } from 'hooks/useResponsiveBreakpoints';

const MOBILE_CONTROL_HEIGHT = '48px';

interface SearchFormProps {
  query: string;
  loading: boolean;
  onQueryChange: (query: string) => void;
  onSubmit: (event: React.FormEvent) => void;
}

/**
 * The search box and button. Wider screens keep them side by side; on a phone the box
 * takes the full width and the button sits underneath it, full width, so neither is
 * squeezed and both are easy to tap. With nothing typed the button is a faded orange
 * rather than dark grey, which read as a broken control.
 */
export const SearchForm: React.FC<SearchFormProps> = ({ query, loading, onQueryChange, onSubmit }) => {
  const { t } = useTranslation();
  const { isMobile } = useResponsiveBreakpoints();
  const isQueryEmpty = !query.trim();

  return (
    <form onSubmit={onSubmit} style={{ marginBottom: isMobile ? theme.spacing.lg : theme.spacing.xl }}>
      <div
        style={{
          display: 'flex',
          flexDirection: isMobile ? 'column' : 'row',
          gap: theme.spacing.md,
          alignItems: isMobile ? 'stretch' : 'center',
        }}
      >
        <input
          type="text"
          value={query}
          onChange={event => onQueryChange(event.target.value)}
          placeholder={t('search.placeholder')}
          style={{
            flex: isMobile ? undefined : 1,
            // A text input won't shrink below its default ~20-character width without this,
            // which pushed the Search button off the right edge on phones.
            minWidth: 0,
            minHeight: isMobile ? MOBILE_CONTROL_HEIGHT : undefined,
            padding: isMobile ? `${theme.spacing.sm} ${theme.spacing.md}` : theme.spacing.md,
            border: `2px solid ${theme.colors.border.medium}`,
            borderRadius: theme.borderRadius.md,
            fontSize: theme.typography.fontSize.base,
            fontFamily: theme.typography.fontFamily,
          }}
          autoFocus
        />
        {/* Disabling the submit button while loading would also block Enter (implicit
            form submission), so a typo fixed mid-search couldn't be resubmitted. */}
        <button
          type="submit"
          disabled={isQueryEmpty}
          style={{
            minHeight: isMobile ? MOBILE_CONTROL_HEIGHT : undefined,
            padding: `${theme.spacing.md} ${theme.spacing.lg}`,
            backgroundColor: theme.colors.primary.main,
            opacity: loading || isQueryEmpty ? OPACITY_DISABLED : OPACITY_FULL,
            color: COLOR_NAMED_WHITE,
            border: STRING_NONE,
            borderRadius: theme.borderRadius.md,
            cursor: isQueryEmpty ? 'not-allowed' : 'pointer',
            fontSize: theme.typography.fontSize.base,
            fontWeight: theme.typography.fontWeight.semibold,
            flexShrink: 0,
            whiteSpace: 'nowrap',
          }}
        >
          {loading ? t('search.searching') : t('search.search')}
        </button>
      </div>
      <p
        style={{
          marginTop: isMobile ? theme.spacing.md : theme.spacing.sm,
          marginBottom: 0,
          fontSize: theme.typography.fontSize.lg,
          lineHeight: 1.5,
          color: theme.colors.text.secondary,
        }}
      >
        {t('search.hint')}
      </p>
    </form>
  );
};
