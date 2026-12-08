/**
 * The unsubscribe confirm dialog for each method. "By email" shows the exact
 * email that will be sent from the user's account before they agree to send it.
 */
// The dialog is portalled to <body>, outside Storybook's wrapper, so it needs the app's global font.
import '../index.css';

import React from 'react';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import type { Meta, StoryObj } from '@storybook/react';
import i18n from 'i18next';

import { UnsubscribeDialogs } from 'components/inbox/actions/UnsubscribeDialogs';
import { UNSUBSCRIBE_METHODS, UnsubscribeMethod } from 'constants/unsubscribe';
import { UNSUBSCRIBE_FLOW_STEPS, UnsubscribeFlow, UnsubscribeMailtoMessage } from 'hooks/useUnsubscribeFlow';
import en from 'locales/en.json';

const unsubscribeI18n = i18n.createInstance();
unsubscribeI18n.use(initReactI18next).init({
  lng: 'en',
  resources: { en: { translation: en } },
  interpolation: { escapeValue: false },
});

const SENDER = "Michael O'Sullivan";
const SENDER_ADDRESS = 'michael@news.example.com';

const MAILTO_MESSAGE: UnsubscribeMailtoMessage = {
  to: 'unsubscribe-4f2a9@lists.example.com',
  subject: 'unsubscribe',
  body: 'unsubscribe',
};

const noop = () => undefined;
const noopAsync = async () => undefined;

function confirmFlow(method: UnsubscribeMethod, mailto: UnsubscribeMailtoMessage | null): UnsubscribeFlow {
  const action = { method, bodyUrl: null };
  return {
    action,
    step: { kind: UNSUBSCRIBE_FLOW_STEPS.CONFIRM, action, mailto },
    senderName: SENDER,
    senderAddress: SENDER_ADDRESS,
    start: noop,
    confirm: noopAsync,
    openFallbackLink: noop,
    archiveSender: noopAsync,
    dismiss: noop,
  };
}

const UnsubscribeConfirm: React.FC<{ method: UnsubscribeMethod }> = ({ method }) => (
  <I18nextProvider i18n={unsubscribeI18n}>
    <UnsubscribeDialogs
      flow={confirmFlow(method, method === UNSUBSCRIBE_METHODS.MAILTO ? MAILTO_MESSAGE : null)}
    />
  </I18nextProvider>
);

const meta: Meta<typeof UnsubscribeConfirm> = {
  title: 'Inbox/Unsubscribe confirm',
  component: UnsubscribeConfirm,
  parameters: { layout: 'fullscreen' },
};
export default meta;
type Story = StoryObj<typeof UnsubscribeConfirm>;

export const OneClick: Story = { args: { method: UNSUBSCRIBE_METHODS.ONE_CLICK } };

export const ByEmail: Story = { args: { method: UNSUBSCRIBE_METHODS.MAILTO } };

export const WebPage: Story = { args: { method: UNSUBSCRIBE_METHODS.LINK } };
