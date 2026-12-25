/**
 * Founder quotes and calls to action are written out in the post, so that someone reading the
 * markdown file sees them where a visitor to the page does. blog/README.md shows the formats.
 */
import { FOUNDER, SIGNUP_PATH, SITE_NAME } from './config.mjs';

const BLOCK_SEPARATOR = '\n\n';
const SECTION_HEADING_OPENING = '\n## ';
const TRIAL_LINK = `[Try ${SITE_NAME} free](${SIGNUP_PATH})`;
const FOUNDER_CREDIT = `${FOUNDER.name}, ${FOUNDER.role}`;
const QUOTE_FORMAT = { opening: '> "', closing: `"\n>\n> ${FOUNDER_CREDIT}` };
const QUOTE_PARAGRAPH_SEPARATOR = '\n>\n> ';
const INLINE_CTA_FORMAT = { opening: '> ', closing: ` ${TRIAL_LINK}` };

/** Stand in for the promotions while the rest of the body is rendered as markdown. */
export const PROMOTION_MARKERS = {
  quote: '<!-- founder quote -->',
  inlineCta: '<!-- inline call to action -->',
  trialButton: '<!-- trial button -->',
};

function textInside(block, { opening, closing }) {
  const isMatch = block.startsWith(opening) && block.endsWith(closing);
  return isMatch ? block.slice(opening.length, -closing.length) : null;
}

/** Takes the promotions out of a post body and leaves a marker where each one was. */
export function splitPromotions(markdown) {
  const quotes = [];
  const inlineCtas = [];
  const blocks = markdown.split(BLOCK_SEPARATOR).map(block => {
    const quote = textInside(block, QUOTE_FORMAT);
    if (quote) {
      quotes.push(quote.split(QUOTE_PARAGRAPH_SEPARATOR));
      return PROMOTION_MARKERS.quote;
    }
    const inlineCta = textInside(block, INLINE_CTA_FORMAT);
    if (inlineCta) {
      inlineCtas.push(inlineCta);
      return PROMOTION_MARKERS.inlineCta;
    }
    return block === TRIAL_LINK ? PROMOTION_MARKERS.trialButton : block;
  });
  return { body: blocks.join(BLOCK_SEPARATOR), quotes, inlineCtas };
}

/** The sections that end in a trial button, which is where a post explains how the product helps. */
export function findProductSections(body) {
  return body
    .split(PROMOTION_MARKERS.trialButton)
    .slice(0, -1)
    .map(textBeforeButton => textBeforeButton.slice(textBeforeButton.lastIndexOf(SECTION_HEADING_OPENING)));
}

/** True when a quote or call to action was not recognized because it strays from its format. */
export function hasMalformedPromotion(body) {
  return body.includes(TRIAL_LINK) || body.includes(FOUNDER_CREDIT);
}
