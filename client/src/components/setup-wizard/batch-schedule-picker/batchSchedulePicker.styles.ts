import type React from 'react';

import { ONBOARDING_TOKENS as TOK } from 'components/setup-wizard/onboarding-tokens';

const FONT_WEIGHT_SEMIBOLD = 600;
const FONT_WEIGHT_MEDIUM = 500;
const FONT_WEIGHT_REGULAR = 400;
const COLOR_WHITE = '#fff';

export const moonIconStyle: React.CSSProperties = { color: TOK.sunDark, flexShrink: 0 };

export const labelStrongStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'baseline',
  justifyContent: 'space-between',
  fontSize: '13px',
  fontWeight: FONT_WEIGHT_SEMIBOLD,
  color: TOK.ink2,
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  margin: '0 0 10px',
};

export const batchHeaderStyle: React.CSSProperties = {
  ...labelStrongStyle,
  marginTop: '8px',
};

export const hintStyle: React.CSSProperties = {
  fontSize: '12px',
  color: TOK.ink3,
  fontWeight: FONT_WEIGHT_MEDIUM,
  textTransform: 'none',
  letterSpacing: 0,
};

export const freqGridStyle: React.CSSProperties = {
  display: 'grid',
  // minmax(0, …) lets the cards shrink below their content on a phone-width settings card.
  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
  gap: '10px',
  marginBottom: '24px',
};

export const freqStyle = (selected: boolean): React.CSSProperties => ({
  appearance: 'none',
  cursor: 'pointer',
  // Narrower side padding on a phone so "Recommended" fits; 14px from ~700px up, as onboarding always had.
  padding: '18px clamp(6px, 2vw, 14px) 16px',
  minWidth: 0,
  textAlign: 'center',
  background: selected ? TOK.sunPale : COLOR_WHITE,
  border: `1.5px solid ${selected ? TOK.sun : TOK.line2}`,
  borderRadius: '14px',
  transition: 'border-color .15s, background .15s',
});

export const freqXStyle: React.CSSProperties = {
  fontFamily: TOK.fontSerif,
  fontSize: '36px',
  lineHeight: 1,
  color: TOK.sunDark,
};

export const freqNameStyle: React.CSSProperties = {
  fontSize: '13.5px',
  fontWeight: FONT_WEIGHT_SEMIBOLD,
  marginTop: '8px',
  color: TOK.ink,
};

export const freqDescStyle: React.CSSProperties = {
  fontSize: '11.5px',
  color: TOK.ink3,
  marginTop: '2px',
  // A long word like "Recommended" breaks rather than spilling out of a phone-width card.
  overflowWrap: 'anywhere',
};

export const batchListStyle: React.CSSProperties = {
  display: 'grid',
  gap: '8px',
  marginBottom: '16px',
};

// Flex-wrap rather than a grid so the time pickers drop under the label on narrow screens.
export const batchFieldStyle: React.CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '12px',
  alignItems: 'center',
  padding: '10px 14px',
  background: COLOR_WHITE,
  border: `1.5px solid ${TOK.line2}`,
  borderRadius: '12px',
};

export const batchNumStyle: React.CSSProperties = {
  flexShrink: 0,
  width: '28px',
  height: '28px',
  borderRadius: '999px',
  background: TOK.cream2,
  border: `1px solid ${TOK.line}`,
  display: 'grid',
  placeItems: 'center',
  fontSize: '12px',
  fontWeight: FONT_WEIGHT_SEMIBOLD,
  color: TOK.ink2,
  fontFamily: TOK.fontMono,
};

export const batchLabelBlockStyle: React.CSSProperties = { flex: '1 1 140px', minWidth: 0 };

export const batchLabelStyle: React.CSSProperties = {
  fontSize: '13.5px',
  color: TOK.ink2,
  fontWeight: FONT_WEIGHT_MEDIUM,
};

export const batchSubLabelStyle: React.CSSProperties = {
  display: 'block',
  color: TOK.ink4,
  fontWeight: FONT_WEIGHT_REGULAR,
  marginTop: '1px',
  fontSize: '11.5px',
};

export const quietSummaryStyle: React.CSSProperties = {
  padding: '12px 14px',
  marginBottom: '20px',
  background: TOK.cream2,
  border: `1px solid ${TOK.line}`,
  borderRadius: '10px',
  fontSize: '13px',
  color: TOK.ink2,
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
};

export const quietBoldStyle: React.CSSProperties = { color: TOK.ink, fontWeight: FONT_WEIGHT_SEMIBOLD };
