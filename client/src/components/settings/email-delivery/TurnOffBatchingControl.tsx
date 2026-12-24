import React, { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { theme } from 'theme/theme';

import { HoldToConfirmButton } from 'components/common/HoldToConfirmButton';

/** Long enough that turning batching off is a decision, not a stray click. */
export const TURN_OFF_BATCHING_HOLD_MS = 5000;

interface TurnOffBatchingControlProps {
  onTurnOff: () => void;
}

/**
 * The only way to switch batching off from Settings: hold the button for five
 * seconds, under a warning that unbatched email fragments focus.
 */
export const TurnOffBatchingControl: React.FC<TurnOffBatchingControlProps> = ({ onTurnOff }) => {
  const { t } = useTranslation();
  const warningId = useId();

  return (
    <div
      style={{
        marginTop: theme.spacing.lg,
        paddingTop: theme.spacing.md,
        borderTop: `1px solid ${theme.colors.border.light}`,
      }}
    >
      <p
        id={warningId}
        style={{
          margin: `0 0 ${theme.spacing.sm}`,
          color: theme.colors.text.secondary,
          fontSize: theme.typography.fontSize.sm,
          lineHeight: theme.typography.lineHeight.normal,
        }}
      >
        {t('settings.delivery.turnOff.warning')}
      </p>
      <HoldToConfirmButton
        label={t('settings.delivery.turnOff.label')}
        holdMessage={t('settings.delivery.turnOff.holding')}
        durationMs={TURN_OFF_BATCHING_HOLD_MS}
        describedBy={warningId}
        onConfirm={onTurnOff}
      />
    </div>
  );
};
