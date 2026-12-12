import React from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { theme } from 'theme/theme';
import { captureEvent } from 'utils/posthog';

import { BackToInboxLink } from 'components/common/BackToInboxLink';
import { MOBILE_MENU_BUTTON_CLEARANCE, MOBILE_MENU_BUTTON_HEIGHT } from 'components/layout/MobileMenuButton';
import { ANALYTICS_EVENTS } from 'constants/analytics-events';
import { HELP_ARTICLE_IDS, helpArticlePath } from 'constants/helpArticles';
import { useResponsiveBreakpoints } from 'hooks/useResponsiveBreakpoints';

const HELP_ICON_SIZE = '40px';

const helpTextLinkStyle: React.CSSProperties = {
  fontSize: theme.typography.fontSize.sm,
  color: theme.colors.text.tertiary,
  textDecoration: 'none',
};

/** On a phone Help is a round "?" button: the text link was 15px tall and hard to hit. */
const helpIconLinkStyle: React.CSSProperties = {
  flexShrink: 0,
  width: HELP_ICON_SIZE,
  height: HELP_ICON_SIZE,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: theme.borderRadius.full,
  border: `1px solid ${theme.colors.border.medium}`,
  color: theme.colors.text.secondary,
  fontSize: theme.typography.fontSize.base,
  fontWeight: theme.typography.fontWeight.semibold,
  textDecoration: 'none',
};

/**
 * Search page title bar. On narrow screens it shares its row with the floating menu
 * button (rather than sitting below an empty band reserved for it); on a phone the
 * title is smaller, Help becomes a round "?" button and "Back to Inbox" is left to the
 * menu, so everything fits on one line.
 */
export const SearchHeader: React.FC = () => {
  const { t } = useTranslation();
  const { isMobile, isTablet } = useResponsiveBreakpoints();
  const isNarrow = isMobile || isTablet;

  const helpLink = (
    <Link
      to={helpArticlePath(HELP_ARTICLE_IDS.SEARCH)}
      onClick={() => captureEvent(ANALYTICS_EVENTS.SEARCH_HELP_CLICKED)}
      aria-label={isMobile ? t('search.help') : undefined}
      title={isMobile ? t('search.help') : undefined}
      style={isMobile ? helpIconLinkStyle : helpTextLinkStyle}
      onMouseEnter={event => {
        event.currentTarget.style.color = theme.colors.primary.main;
        if (!isMobile) {
          event.currentTarget.style.textDecoration = 'underline';
        }
      }}
      onMouseLeave={event => {
        event.currentTarget.style.color = isMobile ? theme.colors.text.secondary : theme.colors.text.tertiary;
        event.currentTarget.style.textDecoration = 'none';
      }}
    >
      {isMobile ? <span aria-hidden="true">?</span> : t('search.help')}
    </Link>
  );

  return (
    <header
      style={{
        padding: isNarrow
          ? `${theme.spacing.md} ${theme.spacing.md} ${theme.spacing.md} ${MOBILE_MENU_BUTTON_CLEARANCE}`
          : theme.spacing.lg,
        borderBottom: `1px solid ${theme.colors.border.light}`,
        backgroundColor: theme.colors.background.paper,
      }}
    >
      <div
        style={{
          maxWidth: '1200px',
          minHeight: isNarrow ? MOBILE_MENU_BUTTON_HEIGHT : undefined,
          margin: '0 auto',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: theme.spacing.sm,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: theme.spacing.md, minWidth: 0 }}>
          <h1
            style={{
              fontSize: isMobile ? theme.typography.fontSize.xl : theme.typography.fontSize['2xl'],
              fontWeight: theme.typography.fontWeight.bold,
              color: theme.colors.text.primary,
              margin: 0,
            }}
          >
            {t('search.title')}
          </h1>
          {!isMobile && helpLink}
        </div>
        {isMobile ? (
          helpLink
        ) : (
          <BackToInboxLink onClick={() => captureEvent(ANALYTICS_EVENTS.SEARCH_BACK_TO_INBOX_CLICKED)} />
        )}
      </div>
    </header>
  );
};
