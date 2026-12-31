import React, { useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import { LightboxImage } from './enlargeableEmailImages';
import { ImagePreview, PreviewLightbox } from './PreviewLightbox';

interface InlineImageLightboxProps {
  images: LightboxImage[];
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  /** What gets focus back on close; null leaves focus to the page. */
  returnFocusTo: HTMLElement | null;
}

/**
 * Shows an image from an email body in the attachment-preview lightbox, stepping through the
 * email's other images with the arrow keys or buttons. Rendered into `document.body` so no
 * transformed or clipping ancestor of the email pane can trap the fixed overlay.
 */
export const InlineImageLightbox: React.FC<InlineImageLightboxProps> = ({
  images,
  index,
  onIndexChange,
  onClose,
  returnFocusTo,
}) => {
  const { t } = useTranslation();
  const image = images[index];
  const hasPrevious = index > 0;
  const hasNext = index < images.length - 1;
  const showPrevious = useCallback(() => onIndexChange(index - 1), [index, onIndexChange]);
  const showNext = useCallback(() => onIndexChange(index + 1), [index, onIndexChange]);

  if (!image) {
    return null;
  }
  const title = image.alt || t('emailDetail.inlineImage');

  return createPortal(
    <PreviewLightbox
      title={title}
      ariaLabel={t('emailDetail.previewTitle', { filename: title })}
      onClose={onClose}
      returnFocusTo={returnFocusTo}
      onPrevious={hasPrevious ? showPrevious : undefined}
      onNext={hasNext ? showNext : undefined}
      positionLabel={
        images.length > 1 ? t('emailDetail.imagePosition', { current: index + 1, total: images.length }) : undefined
      }
    >
      <ImagePreview src={image.src} alt={title} />
    </PreviewLightbox>,
    document.body
  );
};
