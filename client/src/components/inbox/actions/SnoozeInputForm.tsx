import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { theme } from 'theme/theme';
import { Email } from 'types/email';
import { humanizeDuration } from 'utils/parseDuration';
import { captureEvent } from 'utils/posthog';

import { ANALYTICS_EVENTS } from 'constants/analytics-events';
import { COLOR_TRANSPARENT } from 'constants/colors';
import { OPACITY_DISABLED, OPACITY_FULL } from 'constants/numbers';
import { SNOOZE_PREVIEW_KEYS } from 'constants/snooze';
import { KEY_ENTER, KEY_ESCAPE, STRING_NONE } from 'constants/strings';
import { useResponsiveBreakpoints } from 'hooks/useResponsiveBreakpoints';

const labelStyle: React.CSSProperties = {
  fontSize: theme.typography.fontSize.xs,
  color: theme.colors.text.secondary,
  whiteSpace: 'nowrap',
};

const inputStyle: React.CSSProperties = {
  padding: theme.spacing.xs,
  borderRadius: theme.borderRadius.sm,
  border: `1px solid ${theme.colors.primary.main}`,
  fontSize: theme.typography.fontSize.sm,
  width: '120px',
  outline: 'none',
};

const cancelButtonStyle: React.CSSProperties = {
  padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
  borderRadius: theme.borderRadius.sm,
  backgroundColor: COLOR_TRANSPARENT,
  color: theme.colors.text.secondary,
  border: STRING_NONE,
  cursor: 'pointer',
  fontSize: theme.typography.fontSize.xs,
};

const previewStyle: React.CSSProperties = {
  fontSize: theme.typography.fontSize.xs,
  color: theme.colors.text.tertiary,
};

const MOBILE_TAP_HEIGHT = '40px';

/**
 * Phone sizes: the label gets its own line, the input fills the row, the buttons are
 * thumb-sized, and the input text is 16px so iOS Safari doesn't zoom in on focus.
 */
const mobileLabelStyle: React.CSSProperties = {
  ...labelStyle,
  flexBasis: '100%',
  fontSize: theme.typography.fontSize.sm,
};

const mobileInputStyle: React.CSSProperties = {
  ...inputStyle,
  flex: '1 1 120px',
  width: 'auto',
  minWidth: 0,
  minHeight: MOBILE_TAP_HEIGHT,
  padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
  fontSize: theme.typography.fontSize.base,
};

const mobileButtonSizing: React.CSSProperties = {
  minHeight: MOBILE_TAP_HEIGHT,
  padding: `${theme.spacing.sm} ${theme.spacing.md}`,
  fontSize: theme.typography.fontSize.sm,
  flexShrink: 0,
};

interface SnoozeInputFormProps {
  email: Email;
  snoozeValue: string;
  onValueChange: (value: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export const SnoozeInputForm: React.FC<SnoozeInputFormProps> = ({
  email,
  snoozeValue,
  onValueChange,
  onConfirm,
  onCancel,
}) => {
  const { t, i18n } = useTranslation();
  const { isMobile } = useResponsiveBreakpoints();
  const preview = useMemo(
    () => humanizeDuration(snoozeValue, i18n.language, undefined, SNOOZE_PREVIEW_KEYS),
    [snoozeValue, i18n.language]
  );
  const humanizedPreview = preview ? t(preview.i18nKey, preview.values) : null;
  // Only a time we can read may be confirmed: the server would quietly fall back to 1 hour.
  const hasValue = !!preview;
  const isUnrecognised = !preview && !!snoozeValue?.trim();

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === KEY_ENTER) {
      event.preventDefault();
      if (hasValue) {
        onConfirm();
      }
    }
    if (event.key === KEY_ESCAPE) {
      onCancel();
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.xs }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: isMobile ? theme.spacing.sm : theme.spacing.xs,
          alignItems: 'center',
        }}
      >
        <span style={isMobile ? mobileLabelStyle : labelStyle} title={t('emailActions.snoozeTooltip')}>
          {t('emailActions.snoozeUntil')}
        </span>
        <input
          type="text"
          placeholder={t('emailActions.snoozePlaceholder')}
          autoFocus
          value={snoozeValue}
          onChange={event => onValueChange(event.target.value)}
          onKeyDown={handleKeyDown}
          title={t('emailActions.snoozeTooltip')}
          style={isMobile ? mobileInputStyle : inputStyle}
        />
        <button
          onClick={() => {
            if (hasValue) {
              onConfirm();
            }
          }}
          disabled={!hasValue}
          style={{
            padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
            borderRadius: theme.borderRadius.sm,
            backgroundColor: hasValue
              ? theme.colors.primary.main
              : theme.colors.background.subtle,
            color: hasValue ? 'white' : theme.colors.text.tertiary,
            border: STRING_NONE,
            cursor: hasValue ? 'pointer' : 'not-allowed',
            fontSize: theme.typography.fontSize.xs,
            fontWeight: theme.typography.fontWeight.medium,
            opacity: hasValue ? OPACITY_FULL : OPACITY_DISABLED,
            ...(isMobile ? mobileButtonSizing : {}),
          }}
        >
          {t('common.confirm')}
        </button>
        <button
          onClick={() => {
            captureEvent(ANALYTICS_EVENTS.EMAIL_SNOOZE_CANCELLED, { email_id: email.id });
            onCancel();
          }}
          style={isMobile ? { ...cancelButtonStyle, ...mobileButtonSizing } : cancelButtonStyle}
        >
          {t('common.cancel')}
        </button>
      </div>
      {humanizedPreview && (
        <span data-testid="snooze-humanized-preview" style={previewStyle}>
          {humanizedPreview}
        </span>
      )}
      {isUnrecognised && (
        <span data-testid="snooze-unrecognised" role="status" style={previewStyle}>
          {t('emailActions.snoozeNotUnderstood')}
        </span>
      )}
    </div>
  );
};
