import type { Mock } from 'vitest';

import {
  attachInlineImageLightbox,
  ENLARGEABLE_IMAGE_CURSOR,
  enlargeableImages,
  isEnlargeableImage,
  MIN_ENLARGEABLE_IMAGE_PX,
  OpenImageLightbox,
} from './enlargeableEmailImages';

const SCREENSHOT_SRC = 'data:image/png;base64,c2NyZWVuc2hvdA==';
const SECOND_SRC = 'data:image/png;base64,c2Vjb25k';
const PIXEL_SRC = 'data:image/gif;base64,R0lGOD';
const UNNAMED_IMAGE_LABEL = 'Image in email';

interface ImageSize {
  natural: [number, number];
  /** The size the image is drawn at; defaults to its natural size. */
  shown?: [number, number];
}

/** jsdom never decodes images, so give one the sizes a browser would report once it loads. */
function setImageSize(image: HTMLImageElement, { natural, shown = natural }: ImageSize): void {
  Object.defineProperty(image, 'naturalWidth', { configurable: true, value: natural[0] });
  Object.defineProperty(image, 'naturalHeight', { configurable: true, value: natural[1] });
  Object.defineProperty(image, 'width', { configurable: true, value: shown[0] });
  Object.defineProperty(image, 'height', { configurable: true, value: shown[1] });
}

function emailDocument(bodyHtml: string): Document {
  const doc = document.implementation.createHTMLDocument('');
  doc.body.innerHTML = bodyHtml;
  return doc;
}

function imageById(doc: Document, id: string): HTMLImageElement {
  const image = doc.getElementById(id);
  if (!(image instanceof HTMLImageElement)) {
    throw new Error(`no image #${id}`);
  }
  return image;
}

/** A mouse click, which has a click count (`detail`), unlike one from the keyboard. */
function click(target: Element): MouseEvent {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 });
  target.dispatchEvent(event);
  return event;
}

function press(target: Element, key: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key });
  target.dispatchEvent(event);
  return event;
}

describe('isEnlargeableImage', () => {
  function image(size: ImageSize, wrapperHtml = ''): HTMLImageElement {
    const doc = emailDocument(wrapperHtml || `<img id="img" src="${SCREENSHOT_SRC}" alt="Bug report">`);
    const element = imageById(doc, 'img');
    setImageSize(element, size);
    return element;
  }

  it('accepts a loaded screenshot', () => {
    expect(isEnlargeableImage(image({ natural: [1600, 900], shown: [480, 270] }))).toBe(true);
  });

  it('accepts an image exactly at the minimum size', () => {
    const edge = MIN_ENLARGEABLE_IMAGE_PX;
    expect(isEnlargeableImage(image({ natural: [edge, edge] }))).toBe(true);
  });

  it('skips a tracking pixel', () => {
    expect(isEnlargeableImage(image({ natural: [1, 1] }))).toBe(false);
  });

  it('skips a tracking pixel the email stretches to a large box', () => {
    expect(isEnlargeableImage(image({ natural: [1, 1], shown: [600, 600] }))).toBe(false);
  });

  it('skips an icon smaller than the minimum on one side', () => {
    expect(isEnlargeableImage(image({ natural: [600, MIN_ENLARGEABLE_IMAGE_PX - 1] }))).toBe(false);
  });

  it('skips a high-resolution icon drawn small', () => {
    expect(isEnlargeableImage(image({ natural: [128, 128], shown: [24, 24] }))).toBe(false);
  });

  it('skips an image that has not loaded (blocked remote or broken)', () => {
    expect(isEnlargeableImage(image({ natural: [0, 0], shown: [600, 400] }))).toBe(false);
  });

  it('skips an image inside a link, so the link keeps working', () => {
    const linked = image(
      { natural: [1600, 900] },
      `<a href="https://example.com"><span><img id="img" src="${SCREENSHOT_SRC}"></span></a>`
    );
    expect(isEnlargeableImage(linked)).toBe(false);
  });

  it('accepts an image inside an anchor that is not a link', () => {
    const anchored = image({ natural: [1600, 900] }, `<a name="top"><img id="img" src="${SCREENSHOT_SRC}"></a>`);
    expect(isEnlargeableImage(anchored)).toBe(true);
  });
});

describe('attachInlineImageLightbox', () => {
  let doc: Document;
  let openLightbox: Mock<OpenImageLightbox>;
  let detach: () => void;

  beforeEach(() => {
    doc = emailDocument(
      `<p>Hi Jeremy</p>
       <img id="pixel" src="${PIXEL_SRC}">
       <img id="first" src="${SCREENSHOT_SRC}" alt="Bug report form">
       <a href="https://example.com"><img id="banner" src="${SECOND_SRC}"></a>
       <img id="second" src="${SECOND_SRC}">`
    );
    setImageSize(imageById(doc, 'pixel'), { natural: [1, 1] });
    setImageSize(imageById(doc, 'first'), { natural: [1600, 900], shown: [480, 270] });
    setImageSize(imageById(doc, 'banner'), { natural: [600, 200] });
    setImageSize(imageById(doc, 'second'), { natural: [800, 600] });
    openLightbox = vi.fn<OpenImageLightbox>();
    detach = attachInlineImageLightbox(doc, openLightbox, UNNAMED_IMAGE_LABEL);
  });

  afterEach(() => detach());

  it('lists only the enlargeable images, in document order', () => {
    expect(enlargeableImages(doc).map(image => image.id)).toEqual(['first', 'second']);
  });

  it('shows the zoom cursor on enlargeable images only', () => {
    expect(imageById(doc, 'first').style.cursor).toBe(ENLARGEABLE_IMAGE_CURSOR);
    expect(imageById(doc, 'second').style.cursor).toBe(ENLARGEABLE_IMAGE_CURSOR);
    expect(imageById(doc, 'pixel').style.cursor).toBe('');
    expect(imageById(doc, 'banner').style.cursor).toBe('');
  });

  it('opens the clicked image with every enlargeable image to step through', () => {
    const event = click(imageById(doc, 'second'));

    expect(openLightbox).toHaveBeenCalledWith(
      [
        { src: SCREENSHOT_SRC, alt: 'Bug report form' },
        { src: SECOND_SRC, alt: '' },
      ],
      1,
      null
    );
    expect(event.defaultPrevented).toBe(true);
  });

  it('puts enlargeable images, and only those, in the tab order as named buttons', () => {
    const [first, second] = [imageById(doc, 'first'), imageById(doc, 'second')];
    for (const image of [first, second]) {
      expect(image.tabIndex).toBe(0);
      expect(image.getAttribute('role')).toBe('button');
    }
    // An image with alt text is named by it.
    expect(first.hasAttribute('aria-label')).toBe(false);
    expect(second.getAttribute('aria-label')).toBe(UNNAMED_IMAGE_LABEL);
    for (const id of ['pixel', 'banner']) {
      expect(imageById(doc, id).hasAttribute('tabindex')).toBe(false);
      expect(imageById(doc, id).hasAttribute('role')).toBe(false);
    }
  });

  it.each(['Enter', ' '])('opens the focused image with the key "%s" and asks for focus back', key => {
    const second = imageById(doc, 'second');

    const event = press(second, key);

    expect(openLightbox).toHaveBeenCalledExactlyOnceWith(expect.any(Array), 1, second);
    // Space would scroll the page.
    expect(event.defaultPrevented).toBe(true);
  });

  it('leaves other keys, and Enter on a linked image, alone', () => {
    expect(press(imageById(doc, 'first'), 'Tab').defaultPrevented).toBe(false);
    expect(press(imageById(doc, 'banner'), 'Enter').defaultPrevented).toBe(false);

    expect(openLightbox).not.toHaveBeenCalled();
  });

  it('leaves a linked image to its link', () => {
    const event = click(imageById(doc, 'banner'));

    expect(openLightbox).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });

  it('ignores clicks on tiny images and on text', () => {
    click(imageById(doc, 'pixel'));
    click(doc.querySelector('p') as Element);

    expect(openLightbox).not.toHaveBeenCalled();
  });

  it('marks an image once it finishes loading, without measuring the others again', () => {
    const measureFirst = vi.fn(() => 1600);
    Object.defineProperty(imageById(doc, 'first'), 'naturalWidth', { get: measureFirst });
    const late = doc.createElement('img');
    late.src = SCREENSHOT_SRC;
    doc.body.appendChild(late);
    setImageSize(late, { natural: [1200, 800] });

    late.dispatchEvent(new Event('load'));

    expect(late.style.cursor).toBe(ENLARGEABLE_IMAGE_CURSOR);
    expect(late.tabIndex).toBe(0);
    expect(measureFirst).not.toHaveBeenCalled();
  });

  it('marks nothing where the browser never calls listeners on the email document', () => {
    const silentDoc = emailDocument(`<img id="img" src="${SCREENSHOT_SRC}">`);
    setImageSize(imageById(silentDoc, 'img'), { natural: [1600, 900] });
    silentDoc.addEventListener = vi.fn();

    attachInlineImageLightbox(silentDoc, openLightbox, UNNAMED_IMAGE_LABEL);

    expect(imageById(silentDoc, 'img').style.cursor).toBe('');
    expect(imageById(silentDoc, 'img').hasAttribute('tabindex')).toBe(false);
  });

  it('stops opening images once detached', () => {
    detach();
    click(imageById(doc, 'first'));

    expect(openLightbox).not.toHaveBeenCalled();
  });
});
