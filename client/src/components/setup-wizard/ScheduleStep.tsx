import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import axios from 'axios';

import { API_URL } from 'config/api';
import { STRING_UTC } from 'constants/strings';

import { BatchSchedulePicker } from './batch-schedule-picker/BatchSchedulePicker';
import { useBatchSchedulePicker } from './batch-schedule-picker/useBatchSchedulePicker';
import { onboardingPrimaryButtonStyle as primaryButtonStyle } from './onboarding-buttons';
import { ONBOARDING_TOKENS as TOK } from './onboarding-tokens';

interface ScheduleStepProps {
  onComplete: () => void;
  onBack: () => void;
}

const WEEKDAYS = [1, 2, 3, 4, 5];
const FONT_WEIGHT_SEMIBOLD = 600;
const FONT_WEIGHT_BOLD = 700;

function getLocalTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || STRING_UTC;
  } catch {
    return STRING_UTC;
  }
}

export const ScheduleStep: React.FC<ScheduleStepProps> = ({ onComplete, onBack }) => {
  const { t } = useTranslation();
  const picker = useBatchSchedulePicker();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleNext = async () => {
    setIsSaving(true);
    setError(null);
    try {
      await axios.put(`${API_URL}/batch-schedule`, {
        deliveryDays: WEEKDAYS,
        deliveryTimes: picker.sortedTimes,
        timezone: getLocalTimezone(),
        isEnabled: true,
        urgentBypassSchedule: true,
      });
      onComplete();
    } catch (err) {
      console.error('Failed to save batch schedule:', err);
      setError(t('setupWizard.schedule.saveError'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="onboarding-pane" style={paneStyle}>
      <h1 className="onboarding-h1" style={h1Style}>
        {t('setupWizard.schedule.title')}
      </h1>
      <p className="onboarding-lede" style={ledeStyle}>
        {t('setupWizard.schedule.lede')}
      </p>

      <BatchSchedulePicker
        frequency={picker.frequency}
        times={picker.times}
        sortedTimes={picker.sortedTimes}
        onFrequencyChange={picker.chooseFrequency}
        onTimeChange={picker.changeTime}
      />

      {error && <div style={errorStyle}>{error}</div>}

      <div style={actionsRowStyle}>
        <button type="button" onClick={onBack} style={ghostButtonStyle}>
          ← {t('setupWizard.common.back')}
        </button>
        <div style={spacerStyle} />
        <button onClick={handleNext} disabled={isSaving} style={primaryButtonStyle(!isSaving)}>
          {isSaving ? t('common.loading') : t('setupWizard.schedule.saveSchedule')}
          {!isSaving && <ArrowRight />}
        </button>
      </div>
    </section>
  );
};

const ArrowRight: React.FC = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" width="16" height="16">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

const paneStyle: React.CSSProperties = { display: 'block' };
const spacerStyle: React.CSSProperties = { flex: 1 };

const h1Style: React.CSSProperties = {
  fontSize: '32px',
  lineHeight: 1.1,
  letterSpacing: '-0.025em',
  fontWeight: FONT_WEIGHT_BOLD,
  margin: '0 0 12px',
};

const ledeStyle: React.CSSProperties = {
  fontSize: '16px',
  lineHeight: 1.55,
  color: TOK.ink2,
  margin: '0 0 28px',
};

const errorStyle: React.CSSProperties = {
  marginTop: '12px',
  padding: '10px 14px',
  background: '#FCEAEA',
  border: '1px solid #F4C7C7',
  borderRadius: '10px',
  color: '#A33A3A',
  fontSize: '13px',
};

const actionsRowStyle: React.CSSProperties = {
  marginTop: '28px',
  display: 'flex',
  alignItems: 'center',
  gap: '12px',
};

const ghostButtonStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  height: '48px',
  padding: '0 14px',
  borderRadius: '12px',
  fontSize: '15px',
  fontWeight: FONT_WEIGHT_SEMIBOLD,
  background: 'transparent',
  color: TOK.ink2,
  border: '1.5px solid transparent',
  cursor: 'pointer',
};
