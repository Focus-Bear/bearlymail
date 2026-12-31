import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axios from 'axios';

import { EmailAttachments } from './EmailAttachments';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, unknown>) => {
      if (opts?.count != null) {
        return `${key}:${opts.count}`;
      }
      return opts?.filename ? `${key}:${opts.filename}` : key;
    },
  }),
}));

vi.mock('axios');
const mockedGet = vi.mocked(axios.get);

const showError = vi.fn();
vi.mock('contexts/NotificationContext', () => ({
  useNotifications: () => ({ showError }),
}));

const createObjectURL = vi.fn((_blob: Blob) => 'blob:attachment');
const revokeObjectURL = vi.fn();
// jsdom has no object URLs; give the download and preview paths something to call.
Object.assign(window.URL, { createObjectURL, revokeObjectURL });

const DOCX_MIME_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const ATTACHMENT_BYTES = 'PK-docx-bytes';

const docxAttachment = {
  attachmentId: 'att-docx',
  filename: 'Report 18 Dec 2026.docx',
  mimeType: DOCX_MIME_TYPE,
  size: 75550,
};

const pdfAttachment = {
  attachmentId: 'att-pdf',
  filename: 'INVOICE.pdf',
  mimeType: 'application/pdf',
  size: 4096,
};

const imageAttachment = {
  attachmentId: 'att-img',
  filename: 'photo.png',
  mimeType: 'image/png',
  size: 1024,
};

describe('EmailAttachments', () => {
  it('shows a regular attachment with no contentId', () => {
    render(<EmailAttachments emailId="email-1" attachments={[pdfAttachment]} />);
    expect(screen.getByText('INVOICE.pdf')).toBeInTheDocument();
  });

  it('hides an inline image whose contentId is referenced by the body', () => {
    const inlineImage = { ...imageAttachment, contentId: 'img001@local' };
    const htmlBody = '<p>Hi</p><img src="cid:img001@local" />';
    render(<EmailAttachments emailId="email-1" attachments={[inlineImage]} htmlBody={htmlBody} />);
    expect(screen.queryByText('photo.png')).not.toBeInTheDocument();
  });

  it('shows a real image attachment that carries a contentId but is NOT referenced in the body', () => {
    // Regression (issue): an email client can tag a genuine attachment (e.g. a screenshot)
    // with a Content-ID header even though it is not embedded via cid: in the body. The old
    // filter hid EVERY image-with-a-contentId, wrongly dropping this real attachment.
    const screenshot = {
      attachmentId: 'att-screenshot',
      filename: 'Screenshot 2026-08-04.png',
      mimeType: 'image/png',
      size: 200000,
      contentId: 'screenshot@mail',
    };
    const inlineImage = { ...imageAttachment, contentId: 'sig-logo@local' };
    // Body only references the inline signature image, NOT the screenshot.
    const htmlBody = '<p>See attached</p><img src="cid:sig-logo@local" />';
    render(<EmailAttachments emailId="email-1" attachments={[screenshot, inlineImage]} htmlBody={htmlBody} />);
    expect(screen.getByText('Screenshot 2026-08-04.png')).toBeInTheDocument();
    // The referenced signature image is still hidden.
    expect(screen.queryByText('photo.png')).not.toBeInTheDocument();
  });

  it('shows an image attachment with a contentId when there is no body to reference it', () => {
    const imageWithContentId = { ...imageAttachment, contentId: 'img001@local' };
    render(<EmailAttachments emailId="email-1" attachments={[imageWithContentId]} />);
    expect(screen.getByText('photo.png')).toBeInTheDocument();
  });

  it('shows a non-image attachment even when it has a contentId referenced in the body', () => {
    // Non-image files are never embedded inline; a stray Content-ID must not hide them.
    const pdfWithContentId = { ...pdfAttachment, contentId: 'invoice@example.com' };
    const htmlBody = '<img src="cid:invoice@example.com" />';
    render(<EmailAttachments emailId="email-1" attachments={[pdfWithContentId]} htmlBody={htmlBody} />);
    expect(screen.getByText('INVOICE.pdf')).toBeInTheDocument();
  });

  it('shows an attachment with no contentId regardless of the body', () => {
    const htmlBody = '<img src="cid:something@else" />';
    render(<EmailAttachments emailId="email-1" attachments={[imageAttachment]} htmlBody={htmlBody} />);
    expect(screen.getByText('photo.png')).toBeInTheDocument();
  });

  it('matches referenced cid regardless of image MIME-type casing', () => {
    const inlineImage = { ...imageAttachment, mimeType: 'IMAGE/PNG', contentId: 'img001@local' };
    const htmlBody = '<img src="cid:img001@local" />';
    render(<EmailAttachments emailId="email-1" attachments={[inlineImage]} htmlBody={htmlBody} />);
    expect(screen.queryByText('photo.png')).not.toBeInTheDocument();
  });

  it('returns null when the only attachment is a referenced inline image', () => {
    const inlineImage = { ...imageAttachment, contentId: 'img001@local' };
    const htmlBody = '<img src="cid:img001@local" />';
    const { container } = render(
      <EmailAttachments emailId="email-1" attachments={[inlineImage]} htmlBody={htmlBody} />
    );
    expect(container.firstChild).toBeNull();
  });

  describe('download button', () => {
    let savedFilenames: string[];

    beforeEach(() => {
      vi.clearAllMocks();
      savedFilenames = [];
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
        savedFilenames.push(this.download);
      });
      mockedGet.mockResolvedValue({
        data: { base64Content: btoa(ATTACHMENT_BYTES), filename: docxAttachment.filename, mimeType: DOCX_MIME_TYPE, size: 13 },
      });
    });

    const downloadButtonFor = (filename: string) =>
      screen.getByRole('button', { name: `emailDetail.downloadAttachment:${filename}` });

    it('gives a non-previewable file a real download button that saves it under its own name and type', async () => {
      const user = userEvent.setup();
      render(<EmailAttachments emailId="email-1" attachments={[docxAttachment]} />);

      await user.click(downloadButtonFor(docxAttachment.filename));

      await waitFor(() => expect(savedFilenames).toEqual([docxAttachment.filename]));
      expect(mockedGet).toHaveBeenCalledWith(expect.stringContaining('/emails/email-1/attachments/att-docx'), {
        responseType: 'json',
      });
      const savedBlob = createObjectURL.mock.calls[0][0];
      expect(savedBlob.type).toBe(DOCX_MIME_TYPE);
      expect(savedBlob.size).toBe(ATTACHMENT_BYTES.length);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('downloads a previewable file from the icon without opening the preview', async () => {
      const user = userEvent.setup();
      render(<EmailAttachments emailId="email-1" attachments={[pdfAttachment]} />);

      await user.click(downloadButtonFor(pdfAttachment.filename));

      await waitFor(() => expect(savedFilenames).toEqual([pdfAttachment.filename]));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('still downloads a non-previewable file when the rest of the row is clicked', async () => {
      const user = userEvent.setup();
      render(<EmailAttachments emailId="email-1" attachments={[docxAttachment]} />);

      await user.click(screen.getByText(docxAttachment.filename));

      await waitFor(() => expect(savedFilenames).toEqual([docxAttachment.filename]));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('still previews a previewable file when the rest of the row is clicked', async () => {
      const user = userEvent.setup();
      render(<EmailAttachments emailId="email-1" attachments={[pdfAttachment]} />);

      await user.click(screen.getByRole('button', { name: `emailDetail.previewAttachment:${pdfAttachment.filename}` }));

      expect(await screen.findByRole('dialog')).toBeInTheDocument();
      expect(savedFilenames).toEqual([]);
    });

    it('does not let the download click reach a handler around the row', async () => {
      const user = userEvent.setup();
      const onOuterClick = vi.fn();
      render(
        <div onClick={onOuterClick}>
          <EmailAttachments emailId="email-1" attachments={[pdfAttachment]} />
        </div>
      );

      await user.click(downloadButtonFor(pdfAttachment.filename));

      await waitFor(() => expect(savedFilenames).toHaveLength(1));
      expect(onOuterClick).not.toHaveBeenCalled();
    });

    it('offers a non-previewable row as a single Tab stop that Enter or Space downloads', async () => {
      const user = userEvent.setup();
      render(<EmailAttachments emailId="email-1" attachments={[docxAttachment]} />);

      expect(screen.getAllByRole('button')).toHaveLength(1);
      await user.tab();
      expect(downloadButtonFor(docxAttachment.filename)).toHaveFocus();

      await user.keyboard('{Enter}');
      await waitFor(() => expect(savedFilenames).toHaveLength(1));
      await user.keyboard(' ');
      await waitFor(() => expect(savedFilenames).toHaveLength(2));
    });

    it('keeps the download button focusable while its file downloads', async () => {
      const user = userEvent.setup();
      mockedGet.mockReturnValue(new Promise(() => undefined));
      render(<EmailAttachments emailId="email-1" attachments={[pdfAttachment]} />);

      await user.click(downloadButtonFor(pdfAttachment.filename));

      // A browser takes the focus from a button that becomes `disabled`; jsdom doesn't.
      expect(downloadButtonFor(pdfAttachment.filename)).toBeEnabled();
      expect(downloadButtonFor(pdfAttachment.filename)).toHaveAttribute('aria-busy', 'true');
    });

    it('downloads a file once when its row is double-clicked, then the button clicked', async () => {
      const user = userEvent.setup();
      mockedGet.mockReturnValue(new Promise(() => undefined));
      render(<EmailAttachments emailId="email-1" attachments={[docxAttachment]} />);

      await user.dblClick(screen.getByText(docxAttachment.filename));
      await user.click(downloadButtonFor(docxAttachment.filename));

      expect(mockedGet).toHaveBeenCalledTimes(1);
    });

    it('keeps the file names in the card and the preview out of analytics autocapture', async () => {
      const user = userEvent.setup();
      render(<EmailAttachments emailId="email-1" attachments={[pdfAttachment]} />);

      expect(downloadButtonFor(pdfAttachment.filename).closest('.ph-no-capture')).not.toBeNull();
      await user.click(screen.getByText(pdfAttachment.filename));
      expect((await screen.findByRole('dialog')).closest('.ph-no-capture')).not.toBeNull();
    });

    it.each([
      { screenName: 'a phone', width: 375, minHeight: '44px' },
      { screenName: 'a desktop', width: 1280, minHeight: '' },
    ])('sizes the download button for $screenName', ({ width, minHeight }) => {
      const originalWidth = window.innerWidth;
      window.innerWidth = width;
      try {
        render(<EmailAttachments emailId="email-1" attachments={[docxAttachment]} />);
        const { style } = downloadButtonFor(docxAttachment.filename);
        expect([style.minWidth, style.minHeight]).toEqual([minHeight, minHeight]);
      } finally {
        window.innerWidth = originalWidth;
      }
    });

    it('reports a failed download instead of saving anything', async () => {
      const user = userEvent.setup();
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      mockedGet.mockRejectedValueOnce(new Error('network down'));
      render(<EmailAttachments emailId="email-1" attachments={[docxAttachment]} />);

      await user.click(downloadButtonFor(docxAttachment.filename));

      await waitFor(() => expect(showError).toHaveBeenCalledWith('emailDetail.downloadAttachmentFailed'));
      expect(savedFilenames).toEqual([]);
    });
  });
});
