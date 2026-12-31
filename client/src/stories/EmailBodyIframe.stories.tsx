/**
 * EmailBodyIframe stories: how an email with remote images renders before and
 * after the reader chooses "Show images" (#548), and a pasted screenshot that
 * opens in the preview lightbox when clicked.
 */
import 'i18n';

import type { Meta, StoryObj } from '@storybook/react';

import { EmailBodyIframe } from 'components/email-detail/EmailBodyIframe';

const NEWSLETTER_HTML = `
  <h2>Your weekly digest</h2>
  <p>Here is what happened this week in your projects.</p>
  <img src="https://images.example.com/banner.png" alt="Weekly banner" width="560" height="120">
  <p>Thanks for reading!</p>
  <img src="https://tracker.example.com/open.gif?u=123" width="1" height="1" alt="">
`;

/** A stand-in for a pasted screenshot: a 1200×700 image, drawn small by the email's markup. */
const SCREENSHOT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="700" viewBox="0 0 1200 700">
  <rect width="1200" height="700" fill="#f4f4f5"/>
  <rect width="1200" height="44" fill="#e4e4e7"/>
  <circle cx="24" cy="22" r="7" fill="#ef4444"/><circle cx="46" cy="22" r="7" fill="#f59e0b"/><circle cx="68" cy="22" r="7" fill="#22c55e"/>
  <rect x="0" y="44" width="240" height="656" fill="#ffffff"/>
  <rect x="300" y="90" width="840" height="560" rx="12" fill="#ffffff" stroke="#e4e4e7"/>
  <text x="330" y="140" font-family="Helvetica, Arial" font-size="28" font-weight="bold" fill="#18181b">Report a bug</text>
  <rect x="330" y="170" width="780" height="70" rx="8" fill="#fef3c7"/>
  <text x="350" y="212" font-family="Helvetica, Arial" font-size="18" fill="#92400e">Can you confirm whether any setting toggles Do Not Disturb?</text>
  <text x="330" y="290" font-family="Helvetica, Arial" font-size="18" fill="#52525b">Platform</text>
  <rect x="330" y="302" width="360" height="44" rx="6" fill="#fafafa" stroke="#d4d4d8"/>
  <text x="346" y="331" font-family="Helvetica, Arial" font-size="18" fill="#18181b">Mac</text>
  <text x="330" y="390" font-family="Helvetica, Arial" font-size="18" fill="#52525b">What went wrong?</text>
  <rect x="330" y="402" width="780" height="150" rx="6" fill="#fafafa" stroke="#d4d4d8"/>
  <text x="346" y="436" font-family="Helvetica, Arial" font-size="18" fill="#18181b">Do Not Disturb switches off after starting a focus session.</text>
  <rect x="930" y="580" width="180" height="48" rx="8" fill="#f97316"/>
  <text x="975" y="611" font-family="Helvetica, Arial" font-size="18" font-weight="bold" fill="#ffffff">Submit</text>
</svg>`;
const SCREENSHOT_SRC = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SCREENSHOT_SVG)}`;

const PASTED_SCREENSHOT_HTML = `
  <p>Hi Jeremy,</p>
  <p>Here is the bug report form I was looking at:</p>
  <img src="${SCREENSHOT_SRC}" alt="Bug report form" width="480">
  <p>Warm regards,<br>Sam</p>
`;

const PLAIN_HTML = '<p>Hi! Are we still on for Thursday at 3pm?</p><p>Thanks,<br>Sam</p>';

const meta: Meta<typeof EmailBodyIframe> = {
  title: 'Email Detail/EmailBodyIframe',
  component: EmailBodyIframe,
  parameters: { layout: 'padded' },
};
export default meta;
type Story = StoryObj<typeof EmailBodyIframe>;

export const RemoteImagesBlocked: Story = { args: { html: NEWSLETTER_HTML } };
export const NoRemoteContent: Story = { args: { html: PLAIN_HTML } };
/** Click the screenshot to open it in the preview lightbox (Esc closes). */
export const PastedScreenshot: Story = { args: { html: PASTED_SCREENSHOT_HTML } };
