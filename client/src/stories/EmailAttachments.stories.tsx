/**
 * EmailAttachments stories — uses the real EmailAttachments component.
 *
 * Every row has its own download button. Clicking it saves the file and never
 * opens the preview; clicking the rest of the row previews an image or PDF and
 * downloads any other type.
 */
import React from 'react';
import { I18nextProvider } from 'react-i18next';
import type { Meta, StoryObj } from '@storybook/react';
import i18n from 'i18n';

import { EmailAttachments } from 'components/email-detail/EmailAttachments';
import { NotificationProvider } from 'contexts/NotificationContext';

const STORY_WIDTH = 760;

const ATTACHMENTS = [
  {
    attachmentId: 'att-docx',
    filename: 'Pupil-Activated Curbs on Technology (PACT) 18 Dec 2026.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    size: 75550,
  },
  {
    attachmentId: 'att-pdf',
    filename: 'Invoice 2026-12.pdf',
    mimeType: 'application/pdf',
    size: 204800,
  },
];

const meta: Meta<typeof EmailAttachments> = {
  title: 'Email Detail/EmailAttachments',
  component: EmailAttachments,
  decorators: [
    Story => (
      <I18nextProvider i18n={i18n}>
        <NotificationProvider>
          <div style={{ maxWidth: STORY_WIDTH }}>
            <Story />
          </div>
        </NotificationProvider>
      </I18nextProvider>
    ),
  ],
};

export default meta;

type Story = StoryObj<typeof EmailAttachments>;

export const DocumentAndPdf: Story = {
  args: { emailId: 'email-1', attachments: ATTACHMENTS },
};
