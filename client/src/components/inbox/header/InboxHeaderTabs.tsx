import React, { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { IconType } from 'react-icons';
import { FiCheckSquare, FiClock, FiInbox } from 'react-icons/fi';
import { theme } from 'theme/theme';
import { InboxMode } from 'types/email';
import { captureEvent } from 'utils/posthog';

import { ACTION_TAB_EMPHASIS_CLASS, ActionTabEmphasis } from 'constants/actionMove';
import { ANALYTICS_EVENTS } from 'constants/analytics-events';
import { OPACITY_DISABLED, OPACITY_FULL } from 'constants/numbers';
import { MODE_ACTION, MODE_FOLLOW_UP, MODE_TRIAGE, STRING_NONE } from 'constants/strings';
import { TOUR_TARGETS } from 'constants/tour';
import { useResponsiveBreakpoints } from 'hooks/useResponsiveBreakpoints';

interface TabCounts {
  triage: number;
  action: number;
  followUp: number;
}

interface InboxHeaderTabsProps {
  mode: InboxMode;
  setMode: (mode: InboxMode) => void;
  loadingModeSwitch: boolean;
  triageTabRef: RefObject<HTMLButtonElement | null>;
  actionTabRef: RefObject<HTMLButtonElement | null>;
  followUpTabRef: RefObject<HTMLButtonElement | null>;
  tabCounts?: TabCounts | null;
  /**
   * Threads the active tab's list shows while a priority filter hides some, so
   * its label reads "Triage (3 of 499)" instead of a count that doesn't match the list.
   */
  activeTabVisibleCount?: number | null;
  /** Animation to play on the Action tab because an email just moved there. */
  actionTabEmphasis?: ActionTabEmphasis | null;
  onActionTabEmphasisEnd?: () => void;
  /** Emails moved to Action since the user last opened it, shown as a "+N" badge. */
  actionMovedCount?: number;
  /** The tabs have a header row to themselves (narrow screens), so they split it evenly. */
  isFullWidthRow?: boolean;
}

/** The "+N" badge's pop animation bubbles up to the tab too; only the tab's own animation ends the emphasis. */
function endEmphasisOnOwnAnimation(
  event: React.AnimationEvent<HTMLButtonElement>,
  emphasis: ActionTabEmphasis | null | undefined,
  onEmphasisEnd: (() => void) | undefined
) {
  if (emphasis && event.target === event.currentTarget) {
    onEmphasisEnd?.();
  }
}

const MovedToActionBadge: React.FC<{ count: number }> = ({ count }) => {
  const { t } = useTranslation();
  if (count <= 0) {
    return null;
  }
  return (
    <span className="action-tab-badge" aria-hidden="true" data-testid="action-tab-moved-badge">
      {t('inbox.actionMove.badge', { count })}
    </span>
  );
};

/**
 * Triage = the inbox to sort, Action = a to-do to tick off, Follow Up = waiting on a reply.
 * Sized in em and drawn in currentColor, so each icon follows its pill's font size and
 * selected/unselected colour.
 */
const TAB_ICONS: Record<typeof MODE_TRIAGE | typeof MODE_ACTION | typeof MODE_FOLLOW_UP, IconType> = {
  [MODE_TRIAGE]: FiInbox,
  [MODE_ACTION]: FiCheckSquare,
  [MODE_FOLLOW_UP]: FiClock,
};

const TAB_ICON_SIZE = '1em';

/** On a phone the three tabs share one row; the label truncates rather than spill past its pill. */
const TAB_LABEL_STYLE: React.CSSProperties = { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' };

const TabIcon: React.FC<{ tabMode: keyof typeof TAB_ICONS }> = ({ tabMode }) => {
  const Icon = TAB_ICONS[tabMode];
  return (
    <Icon
      size={TAB_ICON_SIZE}
      aria-hidden="true"
      focusable="false"
      style={{ flexShrink: 0 }}
      data-testid={`tab-icon-${tabMode}`}
    />
  );
};

function getTabButtonStyle({
  isActive,
  isMobile,
  isLoading,
}: {
  isActive: boolean;
  isMobile: boolean;
  isLoading: boolean;
}): React.CSSProperties {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.xs,
    minWidth: 0,
    padding: isMobile ? `${theme.spacing.xs} ${theme.spacing.sm}` : `${theme.spacing.sm} ${theme.spacing.lg}`,
    backgroundColor: isActive ? theme.colors.primary.subtle : 'transparent',
    color: isActive ? theme.colors.primary.main : theme.colors.text.secondary,
    border: STRING_NONE,
    borderRadius: theme.borderRadius.full,
    cursor: isLoading ? 'wait' : 'pointer',
    fontWeight: theme.typography.fontWeight.semibold,
    fontSize: isMobile ? theme.typography.fontSize.md : theme.typography.fontSize.base,
    whiteSpace: 'nowrap',
    opacity: isLoading ? OPACITY_DISABLED : OPACITY_FULL,
  };
}

function getTabName(tabMode: InboxMode, translate: (key: string) => string): string {
  switch (tabMode) {
    case MODE_TRIAGE:
      return translate('inbox.triageTab');
    case MODE_ACTION:
      return translate('inbox.actionTab');
    case MODE_FOLLOW_UP:
      return translate('inbox.followUpTab');
    default:
      return '';
  }
}

function getTabCount(tabMode: InboxMode, tabCounts: TabCounts | null | undefined): number | undefined {
  switch (tabMode) {
    case MODE_TRIAGE:
      return tabCounts?.triage;
    case MODE_ACTION:
      return tabCounts?.action;
    case MODE_FOLLOW_UP:
      return tabCounts?.followUp;
    default:
      return undefined;
  }
}

/** On narrow screens the tabs have their own header row, split evenly; otherwise they sit inline. */
function getTabsRowStyle(isFullWidthRow: boolean): React.CSSProperties {
  if (isFullWidthRow) {
    return { display: 'grid', gridAutoFlow: 'column', gridAutoColumns: 'minmax(0, 1fr)', gap: theme.spacing.xs };
  }
  return { display: 'flex', gap: theme.spacing.md };
}

/**
 * Inbox header tabs component
 * Displays tab navigation for inbox modes
 */
export const InboxHeaderTabs: React.FC<InboxHeaderTabsProps> = ({
  mode,
  setMode,
  loadingModeSwitch,
  triageTabRef,
  actionTabRef,
  followUpTabRef,
  tabCounts,
  activeTabVisibleCount = null,
  actionTabEmphasis,
  onActionTabEmphasisEnd,
  actionMovedCount = 0,
  isFullWidthRow = false,
}) => {
  const { t } = useTranslation();
  const { isMobile } = useResponsiveBreakpoints();

  const handleTabClick = (newMode: InboxMode) => {
    if (mode !== newMode) {
      captureEvent(ANALYTICS_EVENTS.INBOX_MODE_CHANGED, {
        from_mode: mode,
        to_mode: newMode,
      });
      setMode(newMode);
    }
  };

  const getTabStyle = (tabMode: InboxMode) =>
    getTabButtonStyle({ isActive: mode === tabMode, isMobile, isLoading: loadingModeSwitch });

  const getTabLabel = (tabMode: InboxMode): string => {
    if (loadingModeSwitch && mode === tabMode) {
      return 'Loading...';
    }
    const label = getTabName(tabMode, t);
    const count = getTabCount(tabMode, tabCounts);
    if (count === undefined) {
      return label;
    }
    if (tabMode === mode && activeTabVisibleCount !== null) {
      const filteredKey = isMobile ? 'inbox.tabCount.filteredCompact' : 'inbox.tabCount.filtered';
      return t(filteredKey, { label, visible: activeTabVisibleCount, total: count });
    }
    // Show count for all tabs (including 0)
    return `${label} (${count})`;
  };

  /** Explains a filtered count on hover, since "3 of 499" alone doesn't say why the rest are hidden. */
  const getTabTitle = (tabMode: InboxMode): string | undefined => {
    const count = getTabCount(tabMode, tabCounts);
    if (tabMode !== mode || activeTabVisibleCount === null || count === undefined) {
      return undefined;
    }
    return t('inbox.tabCount.filteredHint', { visible: activeTabVisibleCount, total: count });
  };

  return (
    <div style={getTabsRowStyle(isFullWidthRow)}>
      <button
        ref={triageTabRef}
        data-tour={TOUR_TARGETS.TRIAGE_TAB}
        className="triage-tab"
        onClick={() => handleTabClick('triage')}
        disabled={loadingModeSwitch}
        style={getTabStyle('triage')}
        title={getTabTitle('triage')}
      >
        <TabIcon tabMode={MODE_TRIAGE} />
        <span style={TAB_LABEL_STYLE}>{getTabLabel('triage')}</span>
      </button>
      <button
        ref={actionTabRef}
        data-tour={TOUR_TARGETS.ACTION_TAB}
        className={actionTabEmphasis ? `action-tab ${ACTION_TAB_EMPHASIS_CLASS[actionTabEmphasis]}` : 'action-tab'}
        onClick={() => handleTabClick('action')}
        disabled={loadingModeSwitch}
        style={{ ...getTabStyle('action'), position: 'relative' }}
        title={getTabTitle('action')}
        onAnimationEnd={event => endEmphasisOnOwnAnimation(event, actionTabEmphasis, onActionTabEmphasisEnd)}
      >
        <TabIcon tabMode={MODE_ACTION} />
        <span style={TAB_LABEL_STYLE}>{getTabLabel('action')}</span>
        <MovedToActionBadge count={actionMovedCount} />
      </button>
      <button
        ref={followUpTabRef}
        className="follow-up-tab"
        onClick={() => handleTabClick('follow-up')}
        disabled={loadingModeSwitch}
        style={getTabStyle('follow-up')}
        title={getTabTitle('follow-up')}
      >
        <TabIcon tabMode={MODE_FOLLOW_UP} />
        <span style={TAB_LABEL_STYLE}>{getTabLabel('follow-up')}</span>
      </button>
    </div>
  );
};
