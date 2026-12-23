import { EVENT_CLICK, EVENT_LOAD } from 'constants/strings';

/**
 * Images smaller than this (either side, in CSS px) are not opened in the lightbox: tracking
 * pixels, spacers, social icons and signature logos, where a zoom cursor would only be noise.
 */
export const MIN_ENLARGEABLE_IMAGE_PX = 48;

/** The cursor that tells the reader an inline image opens bigger. */
export const ENLARGEABLE_IMAGE_CURSOR = 'zoom-in';

const IMAGE_TAG_NAME = 'IMG';
const LINK_WITH_TARGET_SELECTOR = 'a[href]';
const CURSOR_PROPERTY = 'cursor';

/** An image from an email body, as the lightbox shows it. */
export interface LightboxImage {
  src: string;
  alt: string;
}

/** Called with every enlargeable image in the email and the index of the one clicked. */
export type OpenImageLightbox = (images: LightboxImage[], index: number) => void;

/**
 * Elements inside the email iframe belong to that frame's realm, so `instanceof HTMLImageElement`
 * (this window's constructor) is always false for them; check the tag instead.
 */
function isImageElement(node: EventTarget | null): node is HTMLImageElement {
  return (node as Element | null)?.tagName === IMAGE_TAG_NAME;
}

/**
 * The image's size in CSS px for the size rule: the smaller of its own pixels and the size it is
 * shown at, so neither a high-resolution icon drawn at 24px nor a 1px pixel stretched by the
 * email's markup counts as big.
 */
function displayedImageSize(image: HTMLImageElement): { width: number; height: number } {
  return {
    width: Math.min(image.naturalWidth, image.width),
    height: Math.min(image.naturalHeight, image.height),
  };
}

/**
 * True when clicking this email image should open it in the lightbox: it has loaded (a blocked
 * remote image or a broken one has nothing to show), is at least {@link MIN_ENLARGEABLE_IMAGE_PX}
 * on both sides, and is not inside a link, whose own click must keep working.
 */
export function isEnlargeableImage(image: HTMLImageElement): boolean {
  if (!image.currentSrc && !image.src) {
    return false;
  }
  if (image.closest(LINK_WITH_TARGET_SELECTOR)) {
    return false;
  }
  const { width, height } = displayedImageSize(image);
  return width >= MIN_ENLARGEABLE_IMAGE_PX && height >= MIN_ENLARGEABLE_IMAGE_PX;
}

/** Every enlargeable image in the email, in document order. */
export function enlargeableImages(doc: Document): HTMLImageElement[] {
  return Array.from(doc.querySelectorAll('img')).filter(isEnlargeableImage);
}

function toLightboxImage(image: HTMLImageElement): LightboxImage {
  return { src: image.currentSrc || image.src, alt: image.alt };
}

/** Shows the zoom cursor on the images that open in the lightbox. */
function markEnlargeableImages(doc: Document): void {
  enlargeableImages(doc).forEach(image => image.style.setProperty(CURSOR_PROPERTY, ENLARGEABLE_IMAGE_CURSOR));
}

/**
 * Makes the enlargeable images in a rendered email open in the lightbox when clicked. Everything
 * runs from this (the parent) document: the email's sandbox has no `allow-scripts`, its HTML is
 * not touched, and listeners are added to its already-sanitised DOM through `allow-same-origin`.
 * Returns a cleanup that removes the listeners.
 */
export function attachInlineImageLightbox(doc: Document, openLightbox: OpenImageLightbox): () => void {
  const handleClick = (event: MouseEvent) => {
    const { target } = event;
    if (!isImageElement(target) || !isEnlargeableImage(target)) {
      return;
    }
    const images = enlargeableImages(doc);
    const index = images.indexOf(target);
    if (index < 0) {
      return;
    }
    event.preventDefault();
    openLightbox(images.map(toLightboxImage), index);
  };
  // Image load events do not bubble, so listen in the capture phase; an image only knows its size
  // (and so whether it is enlargeable) once it has loaded.
  const handleLoad = (event: Event) => {
    if (isImageElement(event.target)) {
      markEnlargeableImages(doc);
    }
  };

  markEnlargeableImages(doc);
  doc.addEventListener(EVENT_CLICK, handleClick);
  doc.addEventListener(EVENT_LOAD, handleLoad, true);
  return () => {
    doc.removeEventListener(EVENT_CLICK, handleClick);
    doc.removeEventListener(EVENT_LOAD, handleLoad, true);
  };
}
