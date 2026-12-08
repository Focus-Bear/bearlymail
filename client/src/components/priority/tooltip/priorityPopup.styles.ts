import type React from 'react';
import { theme } from 'theme/theme';

/** Layout of the priority popup (Figma "BearlyMail PopUp" → "Color Coded", #572). */
export const PRIORITY_POPUP_WIDTH_PX = 523;
const POPUP_RADIUS_PX = 17;
const CARD_RADIUS_PX = 10;
const PILL_RADIUS_PX = 65;
const EDIT_BUTTON_RADIUS_PX = 4;
const SCORE_TITLE_FONT_SIZE = '1.125rem';
const POPUP_PADDING = '1.5rem 1.75rem';
/** Percentage of the level colour mixed into white for the priority pill's fill. */
const PILL_TINT_PERCENT = 15;

export const popupContainerStyle: React.CSSProperties = {
  backgroundColor: theme.colors.background.paper,
  border: `1px solid ${theme.colors.priorityPopup.border}`,
  borderRadius: `${POPUP_RADIUS_PX}px`,
  padding: POPUP_PADDING,
  boxShadow: theme.shadows.popup,
  fontFamily: theme.typography.fontFamily,
  color: theme.colors.common.black,
};

export const sectionTitleStyle: React.CSSProperties = {
  margin: `0 0 ${theme.spacing.sm}`,
  fontSize: theme.typography.fontSize.lg,
  fontWeight: theme.typography.fontWeight.semibold,
  color: theme.colors.common.black,
  textTransform: 'uppercase',
};

export const cardStyle: React.CSSProperties = {
  backgroundColor: theme.colors.background.subtle,
  border: `1px solid ${theme.colors.priorityPopup.cardBorder}`,
  borderRadius: `${CARD_RADIUS_PX}px`,
};

export const scoreTitleStyle: React.CSSProperties = {
  margin: 0,
  fontSize: SCORE_TITLE_FONT_SIZE,
  fontWeight: theme.typography.fontWeight.bold,
  color: theme.colors.common.black,
};

export const strongTextStyle: React.CSSProperties = {
  fontSize: theme.typography.fontSize.lg,
  fontWeight: theme.typography.fontWeight.semibold,
  color: theme.colors.common.black,
};

export const bodyTextStyle: React.CSSProperties = {
  fontSize: theme.typography.fontSize.lg,
  fontWeight: theme.typography.fontWeight.normal,
  lineHeight: theme.typography.lineHeight.tight,
  color: theme.colors.common.black,
};

export const mutedLineStyle: React.CSSProperties = {
  marginTop: theme.spacing.sm,
  fontSize: theme.typography.fontSize.sm,
  color: theme.colors.priorityPopup.mutedText,
};

export const editButtonStyle: React.CSSProperties = {
  marginLeft: 'auto',
  display: 'inline-flex',
  alignItems: 'center',
  gap: theme.spacing.xs,
  padding: `2px ${theme.spacing.md}`,
  border: `1px solid ${theme.colors.priorityPopup.factorValue}`,
  borderRadius: `${EDIT_BUTTON_RADIUS_PX}px`,
  background: theme.colors.background.paper,
  color: theme.colors.priorityPopup.factorValue,
  fontSize: theme.typography.fontSize.sm,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
};

export const correctLinkStyle: React.CSSProperties = {
  color: theme.colors.primary.main,
  cursor: 'pointer',
  fontSize: theme.typography.fontSize.lg,
  fontWeight: theme.typography.fontWeight.semibold,
  textDecoration: 'underline',
};

/** The level pill next to the score ("High Priority"), tinted from the level's colour. */
export function priorityPillStyle(levelColor: string): React.CSSProperties {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    padding: `${theme.spacing.xs} ${theme.spacing.md}`,
    border: `1px solid ${levelColor}`,
    borderRadius: `${PILL_RADIUS_PX}px`,
    backgroundColor: `color-mix(in srgb, ${levelColor} ${PILL_TINT_PERCENT}%, ${theme.colors.common.white})`,
    color: levelColor,
    fontSize: theme.typography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.medium,
    whiteSpace: 'nowrap',
  };
}
