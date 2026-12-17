import React from 'react';
import { theme } from 'theme/theme';

import { FONT_WEIGHT_SEMIBOLD } from 'constants/numbers';

const DRAG_OVERLAY_OPACITY = 0.95;

interface FileDropOverlayProps {
  dropText: string;
}

export const FileDropOverlay: React.FC<FileDropOverlayProps> = ({ dropText }) => (
  <div
    style={{
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: theme.colors.primary.light,
      opacity: DRAG_OVERLAY_OPACITY,
      borderRadius: theme.borderRadius.lg,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 10,
      pointerEvents: 'none',
    }}
  >
    <div
      style={{
        padding: theme.spacing.xl,
        backgroundColor: theme.colors.background.paper,
        borderRadius: theme.borderRadius.md,
        border: `2px dashed ${theme.colors.primary.main}`,
        textAlign: 'center',
      }}
    >
      <div style={{ fontSize: '2rem', marginBottom: theme.spacing.sm }}>📎</div>
      <div
        style={{
          fontSize: theme.typography.fontSize.lg,
          fontWeight: FONT_WEIGHT_SEMIBOLD,
          color: theme.colors.primary.main,
        }}
      >
        {dropText}
      </div>
    </div>
  </div>
);
