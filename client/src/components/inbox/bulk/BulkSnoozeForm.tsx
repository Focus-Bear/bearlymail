import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { theme } from 'theme/theme';

import { BulkActionButton } from 'components/inbox/bulk/BulkActionButton';
import { COLOR_NAMED_WHITE } from 'constants/colors';
import { OPACITY_DISABLED, OPACITY_FULL } from 'constants/numbers';
import { KEY_ENTER, KEY_ESCAPE, STRING_NONE } from 'constants/strings';
import { useSnoozePreview } from 'hooks/useSnoozePreview';

const inputStyle: React.CSSProperties = {
  padding: theme.spacing.xs,
  borderRadius: theme.borderRadius.sm,
  border: STRING_NONE,
  fontSize: theme.typography.fontSize.sm,
  width: '160px',
  outline: 'none',
};

const previewStyle: React.CSSProperties = {
  fontSize: theme.typography.fontSize.xs,
  color: COLOR_NAMED_WHITE,
  opacity: OPACITY_DISABLED,
  whiteSpace: 'nowrap',
};

/** The hints are full sentences, so they may wrap on a phone. */
const hintStyle: React.CSSProperties = { ...previewStyle, whiteSpace: 'normal' };

interface BulkSnoozeFormProps {
  onConfirm: (duration: string) => void;
  onCancel: () => void;
}

/**
 * Duration entry for snoozing the whole selection. Kept separate from the
 * per-email SnoozeInputForm because it sits on the dark bulk bar and has no
 * single email to report against, but it shares the parser and the live
 * "Reappears …" preview so both forms read a duration the same way.
 */
export const BulkSnoozeForm: React.FC<BulkSnoozeFormProps> = ({ onConfirm, onCancel }) => {
  const { t } = useTranslation();
  const [duration, setDuration] = useState('');
  const { previewText, hintText, canConfirm } = useSnoozePreview(duration);

  const confirmSnooze = () => {
    if (canConfirm) {
      onConfirm(duration.trim());
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === KEY_ENTER) {
      event.preventDefault();
      confirmSnooze();
    }
    if (event.key === KEY_ESCAPE) {
      onCancel();
    }
  };

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: theme.spacing.sm, alignItems: 'center' }}>
      <span style={{ fontSize: theme.typography.fontSize.sm, whiteSpace: 'nowrap' }}>
        {t('emailActions.snoozeUntil')}
      </span>
      <input
        type="text"
        data-testid="bulk-snooze-input"
        placeholder={t('emailActions.snoozePlaceholder')}
        autoFocus
        value={duration}
        onChange={event => setDuration(event.target.value)}
        onKeyDown={handleKeyDown}
        title={t('emailActions.snoozeTooltip')}
        style={inputStyle}
      />
      {previewText && (
        <span data-testid="bulk-snooze-preview" style={previewStyle}>
          {previewText}
        </span>
      )}
      {hintText && (
        <span data-testid="bulk-snooze-hint" role="status" style={hintStyle}>
          {hintText}
        </span>
      )}
      <BulkActionButton
        onClick={confirmSnooze}
        disabled={!canConfirm}
        style={{ opacity: canConfirm ? OPACITY_FULL : OPACITY_DISABLED }}
      >
        {t('common.confirm')}
      </BulkActionButton>
      <BulkActionButton onClick={onCancel}>{t('common.cancel')}</BulkActionButton>
    </div>
  );
};
