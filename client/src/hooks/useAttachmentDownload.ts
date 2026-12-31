import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { fetchAttachmentContent } from 'utils/attachmentContent';
import { downloadBlob } from 'utils/downloadBlob';

import { useNotifications } from 'contexts/NotificationContext';

export type AttachmentDownloader = (emailId: string, attachmentId: string, filename: string) => Promise<void>;

/**
 * Returns a function that saves one attachment to the user's downloads under
 * its own file name and content type, and reports a failure as a toast.
 */
export function useAttachmentDownload(): AttachmentDownloader {
  const { t } = useTranslation();
  const { showError } = useNotifications();

  return useCallback(
    async (emailId: string, attachmentId: string, filename: string) => {
      try {
        const { bytes, mimeType } = await fetchAttachmentContent(emailId, attachmentId);
        downloadBlob(new Blob([bytes], { type: mimeType }), filename);
      } catch (error) {
        console.error('Error downloading attachment:', error);
        showError(t('emailDetail.downloadAttachmentFailed'));
      }
    },
    [showError, t]
  );
}
