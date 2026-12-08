import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiMoreVertical } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import { theme } from 'theme/theme';
import { captureEvent } from 'utils/posthog';
import { dismissScheduledTour, SCHEDULED_TOUR_UPDATED_EVENT, shouldShowScheduledTour } from 'utils/scheduledTour';

import { ScheduledCoachmark } from 'components/inbox/header/ScheduledCoachmark';
import { ANALYTICS_EVENTS } from 'constants/analytics-events';
import { EMOJI_BLOCK, EMOJI_CLOCK_FACE, EMOJI_OUTBOX, EMOJI_ROBOT } from 'constants/emojis';
import { ROUTE_SCHEDULED } from 'constants/strings';

export interface InboxOverflowMenuProps {
  onViewSentEmails?: () => void;
  onViewBlockedEmails?: () => void;
  onViewAutoRespondedEmails?: () => void;
}

const MENU_ITEM_STYLE: React.CSSProperties = {
  width: '100%',
  textAlign: 'left',
  background: 'transparent',
  border: 'none',
  cursor: 'pointer',
  padding: `${theme.spacing.sm} ${theme.spacing.md}`,
  color: theme.colors.text.primary,
};

const TOGGLE_BUTTON_STYLE: React.CSSProperties = {
  padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
  fontSize: theme.typography.fontSize.base,
  borderRadius: theme.borderRadius.md,
  border: `1px solid ${theme.colors.border.medium}`,
  backgroundColor: theme.colors.background.paper,
  color: theme.colors.text.primary,
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  flexShrink: 0,
};

/** Left-anchored: the button sits beside the filter toggle near the header's left edge. */
const DROPDOWN_STYLE: React.CSSProperties = {
  position: 'absolute',
  left: 0,
  top: 'calc(100% + 4px)',
  zIndex: 20,
  backgroundColor: theme.colors.background.paper,
  border: `1px solid ${theme.colors.border.light}`,
  borderRadius: theme.borderRadius.md,
  boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
  minWidth: '190px',
};

interface MenuItemProps {
  icon: string;
  label: string;
  onSelect: () => void;
}

const MenuItem: React.FC<MenuItemProps> = ({ icon, label, onSelect }) => (
  <button onClick={onSelect} style={MENU_ITEM_STYLE}>
    <span aria-hidden="true">{icon}</span> {label}
  </button>
);

function useScheduledCoachmark() {
  const [isCoachmarkVisible, setIsCoachmarkVisible] = useState(false);

  useEffect(() => {
    const updateCoachmark = () => setIsCoachmarkVisible(shouldShowScheduledTour());
    updateCoachmark();
    if (typeof window === 'undefined') {
      return undefined;
    }
    window.addEventListener(SCHEDULED_TOUR_UPDATED_EVENT, updateCoachmark);
    return () => window.removeEventListener(SCHEDULED_TOUR_UPDATED_EVENT, updateCoachmark);
  }, []);

  const dismissCoachmark = () => {
    dismissScheduledTour();
    setIsCoachmarkVisible(false);
  };

  return { isCoachmarkVisible, dismissCoachmark };
}

function useCloseOnOutsideClick(
  menuRef: React.RefObject<HTMLDivElement | null>,
  isMenuOpen: boolean,
  closeMenu: () => void
) {
  useEffect(() => {
    if (!isMenuOpen) {
      return undefined;
    }
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        closeMenu();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuRef, isMenuOpen, closeMenu]);
}

/**
 * Overflow menu (⋮ button) in the inbox header, beside the filter toggle.
 *
 * The Sent and Scheduled views live here rather than in the left sidebar (#955
 * removed Scheduled from the nav), and so do the blocked / auto-responded views,
 * so the header stays down to the three tabs and the filter.
 */
export const InboxOverflowMenu: React.FC<InboxOverflowMenuProps> = ({
  onViewSentEmails,
  onViewBlockedEmails,
  onViewAutoRespondedEmails,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const { isCoachmarkVisible, dismissCoachmark } = useScheduledCoachmark();
  const closeMenu = useCallback(() => setIsMenuOpen(false), []);
  useCloseOnOutsideClick(menuRef, isMenuOpen, closeMenu);

  const selectAndClose = (action: () => void) => () => {
    action();
    closeMenu();
  };

  const toggleMenu = () => {
    if (isCoachmarkVisible) {
      dismissCoachmark();
    }
    setIsMenuOpen(previous => !previous);
  };

  const viewSentEmails = () => {
    captureEvent(ANALYTICS_EVENTS.INBOX_SENT_VIEW_OPENED);
    onViewSentEmails?.();
  };

  const moreActionsLabel = t('inbox.moreInboxActions');

  return (
    <div style={{ position: 'relative', flexShrink: 0 }} ref={menuRef}>
      <button
        onClick={toggleMenu}
        title={moreActionsLabel}
        aria-label={moreActionsLabel}
        aria-haspopup="true"
        aria-expanded={isMenuOpen}
        data-testid="inbox-overflow-menu-button"
        style={TOGGLE_BUTTON_STYLE}
      >
        <FiMoreVertical size={14} aria-hidden="true" />
      </button>
      {isMenuOpen && (
        <div style={DROPDOWN_STYLE} data-testid="inbox-overflow-menu">
          {onViewSentEmails && (
            <MenuItem icon={EMOJI_OUTBOX} label={t('inbox.viewSentEmails')} onSelect={selectAndClose(viewSentEmails)} />
          )}
          {onViewBlockedEmails && (
            <MenuItem
              icon={EMOJI_BLOCK}
              label={t('inbox.viewBlockedEmails')}
              onSelect={selectAndClose(onViewBlockedEmails)}
            />
          )}
          {onViewAutoRespondedEmails && (
            <MenuItem
              icon={EMOJI_ROBOT}
              label={t('inbox.viewAutoRespondedEmails')}
              onSelect={selectAndClose(onViewAutoRespondedEmails)}
            />
          )}
          <MenuItem
            icon={EMOJI_CLOCK_FACE}
            label={t('nav.scheduled')}
            onSelect={selectAndClose(() => navigate(ROUTE_SCHEDULED))}
          />
        </div>
      )}
      {isCoachmarkVisible && !isMenuOpen && <ScheduledCoachmark onDismiss={dismissCoachmark} />}
    </div>
  );
};
