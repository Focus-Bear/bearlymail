import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import { popupContainerStyle, PRIORITY_POPUP_WIDTH_PX } from 'components/priority/tooltip/priorityPopup.styles';
import { VIEWPORT_HEIGHT_75, Z_INDEX_MODAL_OVERLAY } from 'constants/numbers';
import { KEY_ESCAPE } from 'constants/strings';

/** Keeps the popup clear of the screen edges on phones. */
const VIEWPORT_GUTTER_PX = 16;

interface PriorityTooltipContainerProps {
  emailId: string;
  children: React.ReactNode;
  /** Escape closes the popover when given. */
  onClose?: () => void;
}

/**
 * The popover is portalled to <body>, so keyboard users opening it from the
 * badge would otherwise have to tab through the whole page to reach it. Focus
 * moves in on open and back to where it was on close.
 */
function useFocusWhileOpen(dialogRef: React.RefObject<HTMLDivElement | null>): void {
  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.focus();
    return () => previouslyFocused?.focus();
  }, [dialogRef]);
}

export const PriorityTooltipContainer: React.FC<PriorityTooltipContainerProps> = ({ emailId, children, onClose }) => {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusWhileOpen(dialogRef);

  const tooltipContent = (
    <div
      ref={dialogRef}
      role="dialog"
      aria-label={t('priority.tooltip.dialogLabel')}
      tabIndex={-1}
      data-priority-tooltip={emailId}
      onKeyDown={event => {
        if (event.key !== KEY_ESCAPE || !onClose) {
          return;
        }
        event.stopPropagation();
        onClose();
      }}
      style={{
        position: 'fixed',
        left: '50%',
        top: '50%',
        transform: 'translate(-50%, -50%)',
        ...popupContainerStyle,
        zIndex: Z_INDEX_MODAL_OVERLAY,
        width: `min(${PRIORITY_POPUP_WIDTH_PX}px, calc(100vw - ${VIEWPORT_GUTTER_PX * 2}px))`,
        boxSizing: 'border-box',
        // Focus is moved here only so keyboard users land inside the popup; the
        // container itself isn't a control, so it shows no focus ring.
        outline: 'none',
        maxHeight: VIEWPORT_HEIGHT_75,
        overflowY: 'auto',
        textAlign: 'left',
      }}
      onClick={event => {
        // Keep the click inside the tooltip (don't bubble to row/close handlers)
        // but DON'T preventDefault — that would block text selection.
        event.stopPropagation();
      }}
      onMouseDown={event => {
        // stopPropagation keeps the tooltip open; preventDefault is omitted so
        // the user can click-drag to select (and copy) the category text.
        event.stopPropagation();
      }}
    >
      {children}
    </div>
  );

  // Use portal to render tooltip at document body level, escaping any overflow:hidden containers
  return createPortal(tooltipContent, document.body);
};
