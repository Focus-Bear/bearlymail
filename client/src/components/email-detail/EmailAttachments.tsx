import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { theme } from 'theme/theme';
import { getReferencedCidSet } from 'utils/emailBodyUtils';

import { POSTHOG_NO_CAPTURE_CLASS } from 'constants/analytics-events';
import { EMOJI_DOWNLOAD } from 'constants/emojis';
import { TOUCH_TARGET_MIN_PX } from 'constants/layout';
import { FONT_WEIGHT_MEDIUM, FONT_WEIGHT_SEMIBOLD, OPACITY_DISABLED_ALT, OPACITY_FULL } from 'constants/numbers';
import { useAttachmentDownload } from 'hooks/useAttachmentDownload';
import { useResponsiveBreakpoints } from 'hooks/useResponsiveBreakpoints';

import { AttachmentPreviewModal } from './AttachmentPreviewModal';
import { getAttachmentPreviewType } from './attachmentPreviewType';

interface EmailAttachment {
  attachmentId: string;
  filename: string;
  mimeType: string;
  size: number;
  contentId?: string;
}

interface EmailAttachmentsProps {
  emailId: string;
  attachments: EmailAttachment[];
  /**
   * The email's HTML body. Used to determine which image attachments are actually
   * embedded inline (via `<img src="cid:...">`) and should therefore be hidden from
   * this list. Image attachments carrying a Content-ID that the body does NOT
   * reference are real attachments and are still shown.
   */
  htmlBody?: string;
}

/**
 * Format file size in human-readable format
 */
const formatFileSize = (bytes: number): string => {
  if (bytes === 0) {
    return '0 Bytes';
  }
  const kb = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(kb));
  return `${Math.round((bytes / Math.pow(kb, i)) * 100) / 100} ${sizes[i]}`;
};

/**
 * Get file icon based on MIME type
 */
const getFileIcon = (mimeType: string): string => {
  if (mimeType.startsWith('image/')) {
    return '🖼️';
  }
  if (mimeType.startsWith('video/')) {
    return '🎥';
  }
  if (mimeType.startsWith('audio/')) {
    return '🎵';
  }
  if (mimeType.includes('pdf')) {
    return '📄';
  }
  if (mimeType.includes('word') || mimeType.includes('document')) {
    return '📝';
  }
  if (mimeType.includes('excel') || mimeType.includes('spreadsheet')) {
    return '📊';
  }
  if (mimeType.includes('zip') || mimeType.includes('archive')) {
    return '📦';
  }
  return '📎';
};

const NOT_TABBABLE = -1;

const isPreviewable = (mimeType: string): boolean => getAttachmentPreviewType(mimeType) !== null;

interface AttachmentDownloadButtonProps {
  attachment: EmailAttachment;
  isDownloading: boolean;
  onDownload: () => void;
}

/**
 * The row's own download control. It sits beside the row's preview button, so
 * its click (mouse, Enter or Space) is stopped here and never reaches a row
 * handler that would open the preview instead.
 */
const AttachmentDownloadButton: React.FC<AttachmentDownloadButtonProps> = ({
  attachment,
  isDownloading,
  onDownload,
}) => {
  const { t } = useTranslation();
  const { isMobile } = useResponsiveBreakpoints();

  return (
    // `disabled` would take the keyboard focus away as soon as the download starts.
    <button
      type="button"
      onClick={event => {
        event.stopPropagation();
        onDownload();
      }}
      aria-disabled={isDownloading}
      aria-busy={isDownloading}
      aria-label={t('emailDetail.downloadAttachment', { filename: attachment.filename })}
      title={isDownloading ? t('emailDetail.downloading') : t('emailDetail.download')}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: theme.spacing.xs,
        background: 'none',
        border: `1px solid ${theme.colors.border.light}`,
        borderRadius: theme.borderRadius.sm,
        cursor: isDownloading ? 'wait' : 'pointer',
        opacity: isDownloading ? OPACITY_DISABLED_ALT : OPACITY_FULL,
        flexShrink: 0,
        color: theme.colors.primary.main,
        fontSize: theme.typography.fontSize.sm,
        ...(isMobile ? { minWidth: `${TOUCH_TARGET_MIN_PX}px`, minHeight: `${TOUCH_TARGET_MIN_PX}px` } : {}),
      }}
    >
      <span aria-hidden="true">{EMOJI_DOWNLOAD}</span>
    </button>
  );
};

interface AttachmentItemProps {
  attachment: EmailAttachment;
  onPreview: (attachment: EmailAttachment) => void;
  onDownload: (attachment: EmailAttachment) => Promise<void>;
}

const AttachmentItem: React.FC<AttachmentItemProps> = ({ attachment, onPreview, onDownload }) => {
  const { t } = useTranslation();
  const [isHovered, setIsHovered] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const canPreview = isPreviewable(attachment.mimeType);

  const download = async () => {
    if (isDownloading) {
      return;
    }
    setIsDownloading(true);
    try {
      await onDownload(attachment);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: theme.spacing.sm,
        padding: theme.spacing.sm,
        backgroundColor: isHovered ? theme.colors.primary.light : theme.colors.background.paper,
        border: `1px solid ${isHovered ? theme.colors.primary.main : theme.colors.border.light}`,
        borderRadius: theme.borderRadius.sm,
        transition: theme.transitions.default,
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* For a file that can't be previewed the row downloads, exactly like the download button, so
          it is hidden from keyboard and screen-reader users to avoid announcing the same action twice. */}
      <button
        type="button"
        onClick={canPreview ? () => onPreview(attachment) : download}
        aria-label={canPreview ? t('emailDetail.previewAttachment', { filename: attachment.filename }) : undefined}
        aria-hidden={canPreview ? undefined : true}
        tabIndex={canPreview ? undefined : NOT_TABBABLE}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: theme.spacing.sm,
          flex: 1,
          minWidth: 0,
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          textAlign: 'left',
          padding: 0,
        }}
      >
        <span style={{ fontSize: theme.typography.fontSize.lg }}>{getFileIcon(attachment.mimeType)}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontSize: theme.typography.fontSize.sm,
              fontWeight: FONT_WEIGHT_MEDIUM,
              color: theme.colors.text.primary,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {attachment.filename}
          </div>
          <div
            style={{
              fontSize: theme.typography.fontSize.xs,
              color: theme.colors.text.secondary,
              marginTop: theme.spacing.xs,
              overflowWrap: 'anywhere',
            }}
          >
            {formatFileSize(attachment.size)} • {attachment.mimeType}
            {canPreview && (
              <span style={{ marginLeft: theme.spacing.xs, color: theme.colors.primary.main }}>
                — {t('emailDetail.clickToPreview')}
              </span>
            )}
          </div>
        </div>
      </button>

      <AttachmentDownloadButton attachment={attachment} isDownloading={isDownloading} onDownload={download} />
    </div>
  );
};

/**
 * Email attachments component
 * Displays list of attachments. Clicking a row previews an image or PDF in a
 * modal and downloads any other type; every row also has its own download
 * button, so a file can always be saved without opening a preview.
 */
export const EmailAttachments: React.FC<EmailAttachmentsProps> = ({ emailId, attachments, htmlBody }) => {
  const { t } = useTranslation();
  const [previewAttachment, setPreviewAttachment] = useState<EmailAttachment | null>(null);
  const downloadAttachment = useAttachmentDownload();

  const referencedCids = useMemo(() => getReferencedCidSet(htmlBody), [htmlBody]);

  // Hide an image attachment ONLY when it is actually embedded inline — i.e. its Content-ID is
  // referenced by an `<img src="cid:...">` in the body. Image attachments carrying a Content-ID
  // header that the body never references (e.g. a screenshot the sender's client tagged) are real
  // attachments and must still be shown. Non-image files and attachments without a Content-ID are
  // never inline and are always shown.
  const visibleAttachments =
    attachments?.filter(att => {
      const isImage = att.mimeType?.toLowerCase().startsWith('image/') ?? false;
      const isInlineReferenced = isImage && !!att.contentId && referencedCids.has(att.contentId);
      return !isInlineReferenced;
    }) ?? [];

  if (visibleAttachments.length === 0) {
    return null;
  }

  const handleDownload = (attachment: EmailAttachment) =>
    downloadAttachment(emailId, attachment.attachmentId, attachment.filename);

  return (
    // PostHog records these labels, which hold the file names, with every click inside.
    <div className={POSTHOG_NO_CAPTURE_CLASS}>
      <div
        style={{
          marginTop: theme.spacing.lg,
          padding: theme.spacing.md,
          backgroundColor: theme.colors.background.default,
          borderRadius: theme.borderRadius.md,
          border: `1px solid ${theme.colors.border.light}`,
        }}
      >
        <div
          style={{
            fontSize: theme.typography.fontSize.sm,
            fontWeight: FONT_WEIGHT_SEMIBOLD,
            color: theme.colors.text.secondary,
            marginBottom: theme.spacing.sm,
          }}
        >
          {t('emailDetail.attachments', { count: visibleAttachments.length })}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.xs }}>
          {visibleAttachments.map(attachment => (
            <AttachmentItem
              key={attachment.attachmentId}
              attachment={attachment}
              onPreview={setPreviewAttachment}
              onDownload={handleDownload}
            />
          ))}
        </div>
      </div>

      {previewAttachment && (
        <AttachmentPreviewModal
          emailId={emailId}
          attachment={previewAttachment}
          onClose={() => setPreviewAttachment(null)}
          onDownload={downloadAttachment}
        />
      )}
    </div>
  );
};
