const TRANSLATION_WRAPPER_TAG = 'font';

/**
 * Mimics what Chrome's built-in page translation (and most translation extensions) does to
 * the DOM: every visible text node is detached and replaced by `<font><font>…</font></font>`.
 * React still holds references to the detached text nodes, so any later insert positioned
 * before one of them, or removal of one, throws `NotFoundError` — the crash this helper lets
 * tests reproduce. Text that is the only child of an element is safe because React updates it
 * through the element's `textContent` and positions siblings relative to the element.
 */
export function simulatePageTranslation(root: HTMLElement): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  while (walker.nextNode()) {
    const textNode = walker.currentNode as Text;
    if (textNode.data.trim()) {
      textNodes.push(textNode);
    }
  }

  for (const textNode of textNodes) {
    const outer = document.createElement(TRANSLATION_WRAPPER_TAG);
    const inner = document.createElement(TRANSLATION_WRAPPER_TAG);
    inner.textContent = textNode.data;
    outer.appendChild(inner);
    textNode.replaceWith(outer);
  }
}
