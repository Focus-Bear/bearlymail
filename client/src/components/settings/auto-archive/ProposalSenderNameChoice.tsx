import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { theme } from 'theme/theme';

import { POSTHOG_NO_CAPTURE_CLASS } from 'constants/analytics-events';

interface ProposalSenderNameChoiceProps {
  proposalId: string;
  senderPattern: string;
  senderNames: string[];
  /** The name the rule is narrowed to, or null for every email from the sender. */
  value: string | null;
  onChange: (senderName: string | null) => void;
}

const optionStyle: React.CSSProperties = {
  ...theme.typography.body.small,
  display: 'flex',
  alignItems: 'center',
  gap: theme.spacing.sm,
  flexWrap: 'wrap',
  cursor: 'pointer',
};

/**
 * "Every email from this address" or "only when the sender name is X". One
 * address often carries several senders (every Meetup group mails from
 * info@email.meetup.com), and the user may want only one of them archived.
 */
export const ProposalSenderNameChoice: React.FC<ProposalSenderNameChoiceProps> = ({
  proposalId,
  senderPattern,
  senderNames,
  value,
  onChange,
}) => {
  const { t } = useTranslation();
  // Remembers the picked name while "every email" is selected, so switching back restores it.
  const [pickedName, setPickedName] = useState(senderNames[0] ?? '');
  if (senderNames.length === 0) {
    return null;
  }
  const radioName = `sender-name-choice-${proposalId}`;
  const isNarrowed = value !== null;
  const chosenName = value ?? pickedName;

  const pickName = (name: string) => {
    setPickedName(name);
    onChange(name);
  };

  return (
    // The labels and options show sender names and the address, which are mail content.
    <fieldset
      className={POSTHOG_NO_CAPTURE_CLASS}
      style={{ border: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}
    >
      <legend style={{ ...theme.typography.body.small, fontWeight: 600, padding: 0, marginBottom: 4 }}>
        {t('settings.autoArchive.senderName.legend')}
      </legend>
      <label style={optionStyle}>
        <input type="radio" name={radioName} checked={!isNarrowed} onChange={() => onChange(null)} />
        {t('settings.autoArchive.senderName.anyName', { address: senderPattern })}
      </label>
      <label style={optionStyle}>
        <input type="radio" name={radioName} checked={isNarrowed} onChange={() => onChange(chosenName)} />
        {senderNames.length === 1
          ? t('settings.autoArchive.senderName.onlyName', { name: chosenName })
          : t('settings.autoArchive.senderName.onlyNamePicker')}
      </label>
      {senderNames.length > 1 && (
        <select
          aria-label={t('settings.autoArchive.senderName.pickerLabel')}
          value={chosenName}
          onChange={evt => pickName(evt.target.value)}
          style={{
            ...theme.typography.body.small,
            alignSelf: 'flex-start',
            marginLeft: 24,
            maxWidth: 'calc(100% - 24px)',
            padding: '4px 8px',
            borderRadius: 6,
            border: `1px solid ${theme.colors.border.default}`,
            background: theme.colors.background.paper,
          }}
        >
          {senderNames.map(name => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      )}
    </fieldset>
  );
};
