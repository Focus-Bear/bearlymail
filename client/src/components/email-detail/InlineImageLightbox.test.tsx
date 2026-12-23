import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import { LightboxImage } from './enlargeableEmailImages';
import { InlineImageLightbox } from './InlineImageLightbox';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, unknown>) => (opts ? `${key}:${JSON.stringify(opts)}` : key),
  }),
}));

const IMAGES: LightboxImage[] = [
  { src: 'data:image/png;base64,AAAA', alt: 'Bug report form' },
  { src: 'data:image/png;base64,BBBB', alt: '' },
  { src: 'data:image/png;base64,CCCC', alt: 'Settings' },
];

function Harness({
  images = IMAGES,
  startAt = 0,
  onClose = vi.fn(),
}: {
  images?: LightboxImage[];
  startAt?: number;
  onClose?: () => void;
}) {
  const [index, setIndex] = useState(startAt);
  return <InlineImageLightbox images={images} index={index} onIndexChange={setIndex} onClose={onClose} />;
}

function shownImage(): HTMLImageElement {
  return screen.getByRole('dialog').querySelector('img') as HTMLImageElement;
}

describe('InlineImageLightbox', () => {
  it('shows the clicked image in the preview dialog, titled by its alt text', () => {
    render(<Harness />);

    expect(shownImage().getAttribute('src')).toBe(IMAGES[0].src);
    expect(screen.getByText('Bug report form')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toHaveFocus();
  });

  it('falls back to a generic title for an image without alt text', () => {
    render(<Harness startAt={1} />);

    expect(screen.getByText('emailDetail.inlineImage')).toBeInTheDocument();
  });

  it('steps through the email images with the arrow keys, stopping at either end', () => {
    render(<Harness />);

    fireEvent.keyDown(document, { key: 'ArrowLeft' });
    expect(shownImage().getAttribute('src')).toBe(IMAGES[0].src);

    fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(shownImage().getAttribute('src')).toBe(IMAGES[1].src);
    expect(screen.getByText('emailDetail.imagePosition:{"current":2,"total":3}')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'ArrowRight' });
    fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(shownImage().getAttribute('src')).toBe(IMAGES[2].src);
  });

  it('steps with the previous/next buttons, showing only the ones that apply', () => {
    render(<Harness />);
    expect(screen.queryByLabelText('emailDetail.previousImage')).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('emailDetail.nextImage'));
    expect(shownImage().getAttribute('src')).toBe(IMAGES[1].src);

    fireEvent.click(screen.getByLabelText('emailDetail.previousImage'));
    expect(shownImage().getAttribute('src')).toBe(IMAGES[0].src);
  });

  it('has no stepping or position for a single image', () => {
    render(<Harness images={[IMAGES[0]]} />);

    expect(screen.queryByLabelText('emailDetail.nextImage')).not.toBeInTheDocument();
    expect(screen.queryByText(/imagePosition/)).not.toBeInTheDocument();
  });

  it('closes on Escape without the key reaching the inbox shortcuts', () => {
    const onClose = vi.fn();
    const inboxShortcut = vi.fn();
    window.addEventListener('keydown', inboxShortcut);
    render(<Harness onClose={onClose} />);

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(inboxShortcut).not.toHaveBeenCalled();
    window.removeEventListener('keydown', inboxShortcut);
  });

  it('closes when the backdrop is clicked but not when the image is', () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);

    fireEvent.click(shownImage());
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('dialog'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
