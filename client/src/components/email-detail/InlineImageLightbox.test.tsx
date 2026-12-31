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
  returnFocusTo = null,
}: {
  images?: LightboxImage[];
  startAt?: number;
  onClose?: () => void;
  returnFocusTo?: HTMLElement | null;
}) {
  const [index, setIndex] = useState(startAt);
  return (
    <InlineImageLightbox
      images={images}
      index={index}
      onIndexChange={setIndex}
      onClose={onClose}
      returnFocusTo={returnFocusTo}
    />
  );
}

/** A focused button on the page behind the lightbox. */
function focusedPageButton(): HTMLElement {
  const button = document.createElement('button');
  document.body.appendChild(button);
  onTestFinished(() => button.remove());
  button.focus();
  return button;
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

  it('stays readable on white screenshots and see-through images', () => {
    render(<Harness startAt={1} />);

    expect(shownImage()).toHaveStyle({ backgroundColor: '#FFFFFF' });
    for (const name of ['emailDetail.previousImage', 'emailDetail.nextImage']) {
      expect(screen.getByRole('button', { name })).toHaveStyle({ backgroundColor: 'rgba(0, 0, 0, 0.6)' });
    }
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

  it('gives focus back to the image it was opened from', () => {
    const { unmount } = render(<Harness returnFocusTo={focusedPageButton()} />);
    expect(screen.getByRole('dialog')).toHaveFocus();

    unmount();

    expect(document.querySelector('button')).toHaveFocus();
  });

  it('leaves focus to the page when it was opened with the mouse', () => {
    focusedPageButton();
    const { unmount } = render(<Harness />);

    unmount();

    expect(document.body).toHaveFocus();
  });

  it('keeps Tab among its own buttons', () => {
    const pageButton = focusedPageButton();
    render(<Harness startAt={1} />);
    const close = screen.getByLabelText('emailDetail.closePreview');
    const next = screen.getByLabelText('emailDetail.nextImage');

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(next).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(close).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(next).toHaveFocus();

    // Between two of its buttons the browser moves focus itself.
    close.focus();
    expect(fireEvent.keyDown(document, { key: 'Tab' })).toBe(true);

    // Focus that got out, for example because the button it was on is gone, comes back in.
    pageButton.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(close).toHaveFocus();
  });

  it("keeps the email's text out of analytics autocapture", () => {
    render(<Harness />);

    expect(screen.getByRole('dialog').getAttribute('aria-label')).toContain('Bug report form');
    expect(screen.getByRole('dialog')).toHaveClass('ph-no-capture');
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
