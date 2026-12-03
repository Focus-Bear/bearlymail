/**
 * The phishing section of the priority popover. An email that was never
 * checked is checked as soon as the popover shows it ("Checking now…", then
 * the verdict); a check that gives no verdict offers Try again.
 */
import React from 'react';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import type { Meta, StoryObj } from '@storybook/react';
import i18n from 'i18next';

import { PriorityTooltipPhishing } from 'components/priority/tooltip/PriorityTooltipPhishing';
import en from 'locales/en.json';

const phishingI18n = i18n.createInstance();
phishingI18n.use(initReactI18next).init({
  lng: 'en',
  resources: { en: { translation: en } },
  interpolation: { escapeValue: false },
});

const SENDER_CHECKS_PASS = { spf: 'pass', dkim: 'pass', dmarc: 'pass' } as const;

const PhishingSection: React.FC<{ emailId: string; checkedAt: string | null }> = ({ emailId, checkedAt }) => (
  <I18nextProvider i18n={phishingI18n}>
    <div style={{ maxWidth: 380, padding: 16, background: '#fff', borderRadius: 12 }}>
      <PriorityTooltipPhishing
        emailId={emailId}
        email={{ phishingConfidence: null, senderAuthResults: SENDER_CHECKS_PASS, phishingCheckedAt: checkedAt }}
      />
    </div>
  </I18nextProvider>
);

const meta: Meta<typeof PhishingSection> = {
  title: 'Priority/Phishing check',
  component: PhishingSection,
  parameters: { layout: 'padded' },
};
export default meta;
type Story = StoryObj<typeof PhishingSection>;

/** Never checked: the popover runs the check (stub the POST to see each state). */
export const NeverChecked: Story = { args: { emailId: 'story-email-unchecked', checkedAt: null } };

export const CheckedClean: Story = { args: { emailId: 'story-email-clean', checkedAt: '2026-12-01T00:00:00Z' } };
