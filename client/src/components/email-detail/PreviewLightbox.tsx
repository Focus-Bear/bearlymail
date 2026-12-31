import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import { theme } from 'theme/theme';

import { POSTHOG_NO_CAPTURE_CLASS } from 'constants/analytics-events';
import { COLOR_WHITE_FULL } from 'constants/colors';
import { EMOJI_CLOSE } from 'constants/emojis';
import { Z_INDEX_MODAL_OVERLAY } from 'constants/numbers';
import { EVENT_KEYDOWN, KEY_ARROW_LEFT, KEY_ARROW_RIGHT, KEY_ESCAPE, KEY_TAB } from 'constants/strings';

const BG_OVERLAY = `rgba(0, 0, 0, 0.85)`;
const BG_TOOLBAR = `rgba(0, 0, 0, 0.6)`;
const BG_CONTROL_BUTTON = `rgba(255, 255, 255, 0.15)`;
/** Dark, because the step buttons can sit on top of a white screenshot. */
const BG_STEP_BUTTON = `rgba(0, 0, 0, 0.6)`;
const CONTROL_BUTTON_SIZE_PX = 32;
const STEP_BUTTON_SIZE_PX = 44;
const STEP_ICON_SIZE_PX = 24;
/** Everything Tab can reach in the lightbox (the iframe is the PDF viewer). */
const TAB_STOP_SELECTOR = 'button:not(:disabled), iframe';

interface PreviewLightboxProps {
  /** Shown in the toolbar (a filename, or an image's alt text). */
  title: string;
  ariaLabel: string;
  onClose: () => void;
  /** What gets focus back on close; by default what had it before. Null leaves focus to the page. */
  returnFocusTo?: HTMLElement | null;
  /** Extra toolbar buttons shown before Close (e.g. Download). */
  toolbarActions?: React.ReactNode;
  /** Steps to the previous item; omit when there is no previous item. */
  onPrevious?: () => void;
  /** Steps to the next item; omit when there is no next item. */
  onNext?: () => void;
  /** e.g. "2 of 3"; omit for a single item. */
  positionLabel?: string;
  children: React.ReactNode;
}

interface StepButtonProps {
  label: string;
  onClick: () => void;
  side: 'left' | 'right';
  children: React.ReactNode;
}

const StepButton: React.FC<StepButtonProps> = ({ label, onClick, side, children }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    style={{
      position: 'absolute',
      top: '50%',
      [side]: theme.spacing.md,
      transform: 'translateY(-50%)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: STEP_BUTTON_SIZE_PX,
      height: STEP_BUTTON_SIZE_PX,
      backgroundColor: BG_STEP_BUTTON,
      color: COLOR_WHITE_FULL,
      border: 'none',
      borderRadius: '50%',
      cursor: 'pointer',
    }}
  >
    {children}
  </button>
);

interface LightboxToolbarProps {
  title: string;
  positionLabel?: string;
  actions?: React.ReactNode;
  onClose: () => void;
}

const LightboxToolbar: React.FC<LightboxToolbarProps> = ({ title, positionLabel, actions, onClose }) => {
  const { t } = useTranslation();
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: theme.spacing.md,
        padding: `${theme.spacing.sm} ${theme.spacing.lg}`,
        backgroundColor: BG_TOOLBAR,
        flexShrink: 0,
      }}
    >
      <span
        style={{
          color: COLOR_WHITE_FULL,
          fontSize: theme.typography.fontSize.sm,
          fontWeight: theme.typography.fontWeight.medium,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          maxWidth: '60%',
        }}
      >
        {title}
      </span>
      <div style={{ display: 'flex', alignItems: 'center', gap: theme.spacing.sm, flexShrink: 0 }}>
        {positionLabel && (
          <span style={{ color: COLOR_WHITE_FULL, fontSize: theme.typography.fontSize.sm }}>{positionLabel}</span>
        )}
        {actions}
        <button
          type="button"
          onClick={onClose}
          aria-label={t('emailDetail.closePreview')}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: CONTROL_BUTTON_SIZE_PX,
            height: CONTROL_BUTTON_SIZE_PX,
            backgroundColor: BG_CONTROL_BUTTON,
            color: COLOR_WHITE_FULL,
            border: 'none',
            borderRadius: theme.borderRadius.sm,
            cursor: 'pointer',
            fontSize: theme.typography.fontSize.md,
          }}
        >
          {EMOJI_CLOSE}
        </button>
      </div>
    </div>
  );
};

interface ImagePreviewProps {
  src: string;
  alt: string;
}

/** An image scaled to fit the lightbox (never upscaled past its natural size). */
export const ImagePreview: React.FC<ImagePreviewProps> = ({ src, alt }) => (
  <img
    src={src}
    alt={alt}
    // Inline email images can be remote (once the reader allows them); don't tell their host
    // where they were viewed from.
    referrerPolicy="no-referrer"
    style={{
      maxWidth: '100%',
      maxHeight: '100%',
      objectFit: 'contain',
      // Dark text on a see-through image would vanish against the dark overlay.
      backgroundColor: COLOR_WHITE_FULL,
      borderRadius: theme.borderRadius.sm,
      boxShadow: theme.shadows.xl,
    }}
  />
);

/**
 * Moves focus into the lightbox so keys reach this document (after a click inside an email's
 * iframe it would otherwise stay in the iframe, whose key events never do), and back on close.
 */
function useLightboxFocus(dialogRef: React.RefObject<HTMLDivElement | null>, returnFocusTo?: HTMLElement | null): void {
  useEffect(() => {
    const opener = returnFocusTo === undefined ? (document.activeElement as HTMLElement | null) : returnFocusTo;
    dialogRef.current?.focus();
    return () => opener?.focus();
  }, [dialogRef, returnFocusTo]);
}

/**
 * Keeps Tab inside the lightbox. Behind it the page is covered but still works, so a control
 * reached there would be pressed unseen.
 */
function keepTabInside(event: KeyboardEvent, dialog: HTMLElement | null): void {
  const tabStops = Array.from(dialog?.querySelectorAll<HTMLElement>(TAB_STOP_SELECTOR) ?? []);
  const lastIndex = tabStops.length - 1;
  const current = tabStops.indexOf(document.activeElement as HTMLElement);
  if (current !== -1 && current !== (event.shiftKey ? 0 : lastIndex)) {
    return;
  }
  event.preventDefault();
  tabStops[event.shiftKey ? lastIndex : 0]?.focus();
}

/**
 * Handles every key while the lightbox is open. It is modal, so no key reaches the inbox's own
 * window-level shortcuts underneath (Esc there would also close the email; arrows would move the
 * inbox selection).
 */
function useLightboxKeys(
  dialogRef: React.RefObject<HTMLDivElement | null>,
  { onClose, onPrevious, onNext }: Pick<PreviewLightboxProps, 'onClose' | 'onPrevious' | 'onNext'>
): void {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      event.stopPropagation();
      if (event.key === KEY_TAB) {
        keepTabInside(event, dialogRef.current);
        return;
      }
      const action = { [KEY_ESCAPE]: onClose, [KEY_ARROW_LEFT]: onPrevious, [KEY_ARROW_RIGHT]: onNext }[event.key];
      if (!action) {
        return;
      }
      event.preventDefault();
      action();
    };
    // Capture phase on the document runs before the inbox's window listeners.
    document.addEventListener(EVENT_KEYDOWN, handleKeyDown, true);
    return () => document.removeEventListener(EVENT_KEYDOWN, handleKeyDown, true);
  }, [dialogRef, onClose, onPrevious, onNext]);
}

/**
 * The full-screen viewer shared by attachment previews and inline email images: dark overlay,
 * toolbar with title and Close, optional previous/next stepping. Esc or a click on the backdrop
 * closes it.
 */
export const PreviewLightbox: React.FC<PreviewLightboxProps> = ({
  title,
  ariaLabel,
  onClose,
  returnFocusTo,
  toolbarActions,
  onPrevious,
  onNext,
  positionLabel,
  children,
}) => {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDivElement>(null);
  useLightboxKeys(dialogRef, { onClose, onPrevious, onNext });
  useLightboxFocus(dialogRef, returnFocusTo);

  return (
    // PostHog records this label, a file name or text from the email, with every click inside.
    <div
      ref={dialogRef}
      className={POSTHOG_NO_CAPTURE_CLASS}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      tabIndex={-1}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: BG_OVERLAY,
        display: 'flex',
        flexDirection: 'column',
        zIndex: Z_INDEX_MODAL_OVERLAY,
        outline: 'none',
      }}
      onClick={event => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <LightboxToolbar title={title} positionLabel={positionLabel} actions={toolbarActions} onClose={onClose} />

      <div
        style={{
          position: 'relative',
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          padding: theme.spacing.lg,
        }}
        onClick={event => {
          if (event.target === event.currentTarget) {
            onClose();
          }
        }}
      >
        {children}
        {onPrevious && (
          <StepButton label={t('emailDetail.previousImage')} onClick={onPrevious} side="left">
            <FiChevronLeft size={STEP_ICON_SIZE_PX} />
          </StepButton>
        )}
        {onNext && (
          <StepButton label={t('emailDetail.nextImage')} onClick={onNext} side="right">
            <FiChevronRight size={STEP_ICON_SIZE_PX} />
          </StepButton>
        )}
      </div>
    </div>
  );
};
