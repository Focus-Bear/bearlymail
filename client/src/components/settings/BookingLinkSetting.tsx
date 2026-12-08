import React from 'react';
import { useTranslation } from 'react-i18next';
import { theme } from 'theme/theme';

import { ToggleSwitch } from 'components/common/ToggleSwitch';
import { COLOR_NAMED_WHITE } from 'constants/colors';
import { STRING_NONE } from 'constants/strings';

interface BookingLinkSettingProps {
  userId: string;
  isEnabled: boolean;
  onToggle: (isEnabled: boolean) => void;
  linkCopied: boolean;
  onCopyLink: () => void;
  labelStyle: React.CSSProperties;
}

const hintStyle: React.CSSProperties = {
  fontSize: theme.typography.fontSize.lg,
  color: theme.colors.text.tertiary,
  marginBottom: theme.spacing.sm,
  marginTop: 0,
};

/**
 * The public booking page setting: an on/off switch, and while it is on, the
 * link people use to book time and a button to copy it.
 */
export const BookingLinkSetting: React.FC<BookingLinkSettingProps> = ({
  userId,
  isEnabled,
  onToggle,
  linkCopied,
  onCopyLink,
  labelStyle,
}) => {
  const { t } = useTranslation();

  return (
    <div id="scheduling-booking-link">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: theme.spacing.md }}>
        <div style={labelStyle}>{t('settings.schedulingPreferences.bookingLink')}</div>
        <ToggleSwitch
          isOn={isEnabled}
          onToggle={onToggle}
          ariaLabel={t('settings.schedulingPreferences.bookingPageToggle')}
          testId="booking-page-toggle"
        />
      </div>
      {isEnabled ? (
        <>
          <p style={hintStyle}>{t('settings.schedulingPreferences.bookingLinkDescription')}</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: theme.spacing.sm, flexWrap: 'wrap' }}>
            <div
              style={{
                flex: 1,
                minWidth: '200px',
                padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
                borderRadius: theme.borderRadius.sm,
                border: `1px solid ${theme.colors.border.medium}`,
                fontSize: theme.typography.fontSize.lg,
                backgroundColor: theme.colors.background.default,
                color: theme.colors.text.secondary,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >{`${window.location.origin}/book/${userId}`}</div>
            <button
              onClick={onCopyLink}
              style={{
                padding: `${theme.spacing.xs} ${theme.spacing.md}`,
                borderRadius: theme.borderRadius.sm,
                border: STRING_NONE,
                backgroundColor: linkCopied ? theme.colors.accent.success : theme.colors.primary.main,
                color: COLOR_NAMED_WHITE,
                fontSize: theme.typography.fontSize.lg,
                fontWeight: theme.typography.fontWeight.medium,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              {linkCopied
                ? t('settings.schedulingPreferences.linkCopied')
                : t('settings.schedulingPreferences.copyLink')}
            </button>
          </div>
        </>
      ) : (
        <p style={hintStyle} data-testid="booking-page-off-note">
          {t('settings.schedulingPreferences.bookingPageOff')}
        </p>
      )}
    </div>
  );
};
