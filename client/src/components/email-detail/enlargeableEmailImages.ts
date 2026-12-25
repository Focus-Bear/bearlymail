import { EVENT_CLICK, EVENT_KEYDOWN, EVENT_LOAD, KEY_ENTER, KEY_SPACE } from 'constants/strings';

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
const PROBE_EVENT = 'bearlymail-probe';

/** An image from an email body, as the lightbox shows it. */
export interface LightboxImage {
  src: string;
  alt: string;
}

/**
 * Called with every enlargeable image in the email, the index of the one opened, and what gets
 * focus back when the lightbox closes (null: nothing in the email).
 */
export type OpenImageLightbox = (images: LightboxImage[], index: number, returnFocusTo: HTMLElement | null) => void;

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
  return { src: image.currentSrc || image.src, alt: image.alt.trim() };
}

/** Shows the zoom cursor on an image and makes it a button for the keyboard and screen readers. */
function markEnlargeableImage(image: HTMLImageElement, unnamedImageLabel: string): void {
  image.style.setProperty(CURSOR_PROPERTY, ENLARGEABLE_IMAGE_CURSOR);
  image.tabIndex = 0;
  image.setAttribute('role', 'button');
  if (!image.alt.trim()) {
    image.setAttribute('aria-label', unnamedImageLabel);
  }
}

/**
 * False in Safari versions with WebKit bug 218086, which never call this page's listeners on a
 * document sandboxed without `allow-scripts`.
 */
function canHearEvents(doc: Document): boolean {
  let isHeard = false;
  doc.addEventListener(PROBE_EVENT, () => (isHeard = true), { once: true });
  doc.dispatchEvent(new Event(PROBE_EVENT));
  return isHeard;
}

/**
 * Makes the enlargeable images in a rendered email open in the lightbox when clicked, or with
 * Enter or Space. Everything runs from this (the parent) document: the email's sandbox has no
 * `allow-scripts`, and listeners are added to its already-sanitised DOM through
 * `allow-same-origin`. Where they can't work the images stay as they are, so nothing looks
 * clickable that isn't. Returns a cleanup that removes the listeners.
 */
export function attachInlineImageLightbox(
  doc: Document,
  openLightbox: OpenImageLightbox,
  unnamedImageLabel: string
): () => void {
  if (!canHearEvents(doc)) {
    return () => {};
  }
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
    // `detail` is 0 for a click without a pointer. After a mouse click focus must not go back into
    // the email: the inbox shortcuts don't hear keys pressed in there.
    openLightbox(images.map(toLightboxImage), index, event.detail === 0 ? target : null);
  };
  const handleKeyDown = (event: KeyboardEvent) => {
    const isActivation = event.key === KEY_ENTER || event.key === KEY_SPACE;
    if (isActivation && isImageElement(event.target) && isEnlargeableImage(event.target)) {
      event.preventDefault();
      event.target.click();
    }
  };
  // Image load events do not bubble, so listen in the capture phase; an image only knows its size
  // (and so whether it is enlargeable) once it has loaded.
  const handleLoad = (event: Event) => {
    if (isImageElement(event.target) && isEnlargeableImage(event.target)) {
      markEnlargeableImage(event.target, unnamedImageLabel);
    }
  };

  enlargeableImages(doc).forEach(image => markEnlargeableImage(image, unnamedImageLabel));
  doc.addEventListener(EVENT_CLICK, handleClick);
  doc.addEventListener(EVENT_KEYDOWN, handleKeyDown);
  doc.addEventListener(EVENT_LOAD, handleLoad, true);
  return () => {
    doc.removeEventListener(EVENT_CLICK, handleClick);
    doc.removeEventListener(EVENT_KEYDOWN, handleKeyDown);
    doc.removeEventListener(EVENT_LOAD, handleLoad, true);
  };
}
