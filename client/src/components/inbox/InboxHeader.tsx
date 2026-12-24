import React, { RefObject, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiFilter } from 'react-icons/fi';
import { theme } from 'theme/theme';
import { InboxMode } from 'types/email';

import { InboxHeaderActions, InboxHeaderTabs, InboxOverflowMenu } from 'components/inbox/header';
import { COLOR_NAMED_WHITE, COLOR_TRANSPARENT } from 'constants/colors';
import { BREAKPOINT_INBOX_HEADER_SINGLE_ROW } from 'constants/numbers';
import { STRING_NONE } from 'constants/strings';
import { ActionMoveFeedback } from 'hooks/useActionMoveFeedback';
import { isFilterableMode } from 'hooks/useInboxFilters';
import { useIsViewportNarrowerThan } from 'hooks/useIsViewportNarrowerThan';
import { useResponsiveBreakpoints } from 'hooks/useResponsiveBreakpoints';

const HAMBURGER_ICON = '\u2630'; // ☰

interface FilterToggleButtonProps {
  isFilterBarVisible: boolean;
  hasActiveFilters: boolean;
  activeFilterCount: number;
  onToggle: () => void;
}

const FilterToggleButton: React.FC<FilterToggleButtonProps> = ({
  isFilterBarVisible,
  hasActiveFilters,
  activeFilterCount,
  onToggle,
}) => {
  const { t } = useTranslation();
  const [isHovered, setIsHovered] = useState(false);
  const getBackgroundColor = () => {
    if (hasActiveFilters) {
      return theme.colors.primary.main;
    }
    if (isFilterBarVisible || isHovered) {
      return theme.colors.background.subtle;
    }
    return theme.colors.background.paper;
  };
  return (
    <button
      onClick={onToggle}
      data-testid="filter-toggle-button"
      title={t('inbox.filters.toggle')}
      style={{
        padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
        fontSize: theme.typography.fontSize.base,
        borderRadius: theme.borderRadius.md,
        border: hasActiveFilters ? 'none' : `1px solid ${theme.colors.border.medium}`,
        backgroundColor: getBackgroundColor(),
        color: hasActiveFilters ? 'white' : theme.colors.text.primary,
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: theme.spacing.xs,
        transition: theme.transitions.fast,
        flexShrink: 0,
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <FiFilter size={14} />
      {hasActiveFilters && (
        <span
          style={{
            backgroundColor: COLOR_NAMED_WHITE,
            color: theme.colors.primary.main,
            borderRadius: theme.borderRadius.full,
            padding: `0 ${theme.spacing.xs}`,
            fontSize: theme.typography.fontSize.sm,
            fontWeight: theme.typography.fontWeight.bold,
            minWidth: '16px',
            textAlign: 'center',
          }}
        >
          {activeFilterCount}
        </span>
      )}
    </button>
  );
};

interface ClearFiltersButtonProps {
  onClear: () => void;
  label: string;
}

const ClearFiltersButton: React.FC<ClearFiltersButtonProps> = ({ onClear, label }) => (
  <button
    onClick={onClear}
    style={{
      padding: `${theme.spacing.xs} ${theme.spacing.xs}`,
      fontSize: theme.typography.fontSize.lg,
      border: STRING_NONE,
      backgroundColor: COLOR_TRANSPARENT,
      color: theme.colors.primary.main,
      cursor: 'pointer',
      textDecoration: 'underline',
      whiteSpace: 'nowrap',
      flexShrink: 0,
    }}
  >
    {label}
  </button>
);

interface TabCounts {
  triage: number;
  action: number;
  followUp: number;
}

interface InboxHeaderProps {
  mode: InboxMode;
  setMode: (mode: InboxMode) => void;
  loadingModeSwitch: boolean;
  triageTabRef: RefObject<HTMLButtonElement | null>;
  actionTabRef: RefObject<HTMLButtonElement | null>;
  followUpTabRef: RefObject<HTMLButtonElement | null>;
  tabCounts?: TabCounts | null;
  /** Threads the active tab's list shows while a priority filter hides some ("3 of 499"). */
  activeTabVisibleCount?: number | null;
  onToggleMobileMenu?: () => void;
  // Filter props
  isFilterBarVisible: boolean;
  hasActiveFilters: boolean;
  activeFilterCount: number;
  onToggleFilterBar: () => void;
  onClearFilters: () => void;
  // Debug toggle (admin only)
  isAdmin?: boolean;
  debugViewOpen?: boolean;
  onToggleDebug?: () => void;
  onViewSentEmails?: () => void;
  onViewBlockedEmails?: () => void;
  onViewAutoRespondedEmails?: () => void;
  /** Signals that a prioritised email just moved to the Action tab. */
  actionMoveFeedback?: Pick<ActionMoveFeedback, 'tabEmphasis' | 'onTabEmphasisEnd' | 'movedCount'>;
}

export const InboxHeader: React.FC<InboxHeaderProps> = ({
  mode,
  setMode,
  loadingModeSwitch,
  triageTabRef,
  actionTabRef,
  followUpTabRef,
  tabCounts,
  activeTabVisibleCount,
  onToggleMobileMenu,
  isFilterBarVisible,
  hasActiveFilters,
  activeFilterCount,
  onToggleFilterBar,
  onClearFilters,
  isAdmin,
  debugViewOpen,
  onToggleDebug,
  onViewSentEmails,
  onViewBlockedEmails,
  onViewAutoRespondedEmails,
  actionMoveFeedback,
}) => {
  const { t } = useTranslation();
  const { isMobile, isTablet } = useResponsiveBreakpoints();
  const isNarrow = isMobile || isTablet;
  const isStacked = useIsViewportNarrowerThan(BREAKPOINT_INBOX_HEADER_SINGLE_ROW);
  const isFilterable = isFilterableMode(mode);

  const tabs = (
    <InboxHeaderTabs
      mode={mode}
      setMode={setMode}
      loadingModeSwitch={loadingModeSwitch}
      triageTabRef={triageTabRef}
      actionTabRef={actionTabRef}
      followUpTabRef={followUpTabRef}
      tabCounts={tabCounts}
      activeTabVisibleCount={activeTabVisibleCount}
      actionTabEmphasis={actionMoveFeedback?.tabEmphasis}
      onActionTabEmphasisEnd={actionMoveFeedback?.onTabEmphasisEnd}
      actionMovedCount={actionMoveFeedback?.movedCount}
      isFullWidthRow={isStacked}
    />
  );

  return (
    <header
      style={{
        padding: isNarrow ? `${theme.spacing.sm} ${theme.spacing.xs}` : `${theme.spacing.sm} ${theme.spacing.lg}`,
        backgroundColor: theme.colors.background.paper,
        borderBottom: `1px solid ${theme.colors.border.light}`,
        display: 'flex',
        flexDirection: isStacked ? 'column' : 'row',
        gap: isStacked ? theme.spacing.xs : undefined,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', gap: theme.spacing.sm, alignItems: 'center', minWidth: 0 }}>
          {/* Hamburger menu button for mobile and tablet */}
          {isNarrow && (
            <button
              onClick={onToggleMobileMenu}
              style={{
                background: STRING_NONE,
                border: STRING_NONE,
                cursor: 'pointer',
                padding: theme.spacing.xs,
                display: 'flex',
                alignItems: 'center',
                fontSize: '24px',
                color: theme.colors.text.primary,
              }}
              aria-label="Toggle navigation menu"
            >
              {HAMBURGER_ICON}
            </button>
          )}

          {!isStacked && tabs}

          {isFilterable && (
            <FilterToggleButton
              isFilterBarVisible={isFilterBarVisible}
              hasActiveFilters={hasActiveFilters}
              activeFilterCount={activeFilterCount}
              onToggle={onToggleFilterBar}
            />
          )}

          <InboxOverflowMenu
            onViewSentEmails={onViewSentEmails}
            onViewBlockedEmails={onViewBlockedEmails}
            onViewAutoRespondedEmails={onViewAutoRespondedEmails}
          />

          {isFilterable && hasActiveFilters && (
            <ClearFiltersButton
              onClear={onClearFilters}
              label={isMobile ? t('inbox.filters.clearAll') : t('inbox.filters.clear')}
            />
          )}
        </div>

        <InboxHeaderActions
          mode={mode}
          isAdmin={isAdmin}
          debugViewOpen={debugViewOpen}
          onToggleDebug={onToggleDebug}
        />
      </div>
      {isStacked && tabs}
    </header>
  );
};
