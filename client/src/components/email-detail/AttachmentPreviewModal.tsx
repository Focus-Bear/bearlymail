import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { theme } from 'theme/theme';

import { API_URL } from 'config/api';
import { COLOR_ERROR_DARK, COLOR_WHITE_FULL } from 'constants/colors';
import { EMOJI_DOWNLOAD } from 'constants/emojis';
import { OPACITY_DISABLED_ALT, OPACITY_FULL } from 'constants/numbers';

import { getAttachmentPreviewType, PREVIEW_KIND_IMAGE } from './attachmentPreviewType';
import { ImagePreview, PreviewLightbox } from './PreviewLightbox';

interface EmailAttachment {
  attachmentId: string;
  filename: string;
  mimeType: string;
  size: number;
}

interface AttachmentPreviewModalProps {
  emailId: string;
  attachment: EmailAttachment;
  onClose: () => void;
  onDownload: (emailId: string, attachmentId: string, filename: string) => Promise<void>;
}

const PreviewLoading: React.FC = () => {
  const { t } = useTranslation();
  return (
    <div style={{ color: COLOR_WHITE_FULL, fontSize: theme.typography.fontSize.md }}>
      {t('emailDetail.previewLoading')}
    </div>
  );
};

interface PreviewErrorProps {
  message: string;
}
const PreviewError: React.FC<PreviewErrorProps> = ({ message }) => (
  <div
    style={{
      color: COLOR_ERROR_DARK,
      fontSize: theme.typography.fontSize.md,
      textAlign: 'center',
    }}
  >
    {message}
  </div>
);

interface PdfPreviewProps {
  src: string;
  title: string;
}
const PdfPreview: React.FC<PdfPreviewProps> = ({ src, title }) => (
  <iframe
    src={src}
    title={title}
    style={{
      width: '100%',
      height: '100%',
      border: 'none',
      borderRadius: theme.borderRadius.sm,
    }}
  />
);

interface DownloadButtonProps {
  isDownloading: boolean;
  onDownload: () => void;
}
const DownloadButton: React.FC<DownloadButtonProps> = ({ isDownloading, onDownload }) => {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onDownload}
      disabled={isDownloading}
      aria-label={t('emailDetail.downloadAttachment')}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: theme.spacing.xs,
        padding: `${theme.spacing.xs} ${theme.spacing.md}`,
        backgroundColor: theme.colors.primary.main,
        color: COLOR_WHITE_FULL,
        border: 'none',
        borderRadius: theme.borderRadius.sm,
        cursor: isDownloading ? 'wait' : 'pointer',
        fontSize: theme.typography.fontSize.sm,
        opacity: isDownloading ? OPACITY_DISABLED_ALT : OPACITY_FULL,
      }}
    >
      <span>{EMOJI_DOWNLOAD}</span>
      <span>{isDownloading ? t('emailDetail.downloading') : t('emailDetail.download')}</span>
    </button>
  );
};

interface AttachmentPreviewContentProps {
  isLoading: boolean;
  error: string | null;
  blobUrl: string | null;
  isImage: boolean;
  filename: string;
}
const AttachmentPreviewContent: React.FC<AttachmentPreviewContentProps> = ({
  isLoading,
  error,
  blobUrl,
  isImage,
  filename,
}) => {
  if (isLoading) {
    return <PreviewLoading />;
  }
  if (error) {
    return <PreviewError message={error} />;
  }
  if (!blobUrl) {
    return null;
  }
  return isImage ? <ImagePreview src={blobUrl} alt={filename} /> : <PdfPreview src={blobUrl} title={filename} />;
};

export const AttachmentPreviewModal: React.FC<AttachmentPreviewModalProps> = ({
  emailId,
  attachment,
  onClose,
  onDownload,
}) => {
  const { t } = useTranslation();
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const blobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const fetchAttachment = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const response = await axios.get(`${API_URL}/emails/${emailId}/attachments/${attachment.attachmentId}`, {
          responseType: 'json',
        });

        if (cancelled) {
          return;
        }

        const base64Data = response.data.base64Content;
        const binaryString = atob(base64Data);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }

        const previewType = getAttachmentPreviewType(attachment.mimeType);
        if (!previewType) {
          throw new Error('Attachment type cannot be previewed');
        }
        const blob = new Blob([bytes], { type: previewType.blobType });
        const url = window.URL.createObjectURL(blob);
        blobUrlRef.current = url;
        setBlobUrl(url);
      } catch (err) {
        if (!cancelled) {
          console.error('Failed to load attachment preview:', err);
          setError(t('emailDetail.previewLoadError'));
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    fetchAttachment();

    return () => {
      cancelled = true;
      if (blobUrlRef.current) {
        window.URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
    };
  }, [emailId, attachment.attachmentId, attachment.mimeType, t]);

  const handleDownload = useCallback(async () => {
    setIsDownloading(true);
    try {
      await onDownload(emailId, attachment.attachmentId, attachment.filename);
    } finally {
      setIsDownloading(false);
    }
  }, [onDownload, emailId, attachment.attachmentId, attachment.filename]);

  const isImage = getAttachmentPreviewType(attachment.mimeType)?.kind === PREVIEW_KIND_IMAGE;

  return (
    <PreviewLightbox
      title={attachment.filename}
      ariaLabel={t('emailDetail.previewTitle', { filename: attachment.filename })}
      onClose={onClose}
      toolbarActions={<DownloadButton isDownloading={isDownloading} onDownload={handleDownload} />}
    >
      <AttachmentPreviewContent
        isLoading={isLoading}
        error={error}
        blobUrl={blobUrl}
        isImage={isImage}
        filename={attachment.filename}
      />
    </PreviewLightbox>
  );
};
