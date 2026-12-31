import { findProductSections, hasMalformedPromotion, PROMOTION_MARKERS, splitPromotions } from './promotions.mjs';

const QUOTE_BLOCK = '> "I answer it later."\n>\n> Jeremy Nagel, Founder of BearlyMail';
const INLINE_CTA_BLOCK = '> BearlyMail holds it back. [Try BearlyMail free](/login)';
const PRODUCT_SECTION = '## How BearlyMail helps\n\nIt holds back what can wait.';
const TRIAL_LINK_BLOCK = '[Try BearlyMail free](/login)';
const EMAIL_TEMPLATE_BLOCK = '> Hi Priya,\n>\n> Could you send the price list by Thursday?';

describe('splitPromotions', () => {
  it('reads founder quotes in order and leaves a marker for each', () => {
    const longerQuote = QUOTE_BLOCK.replace('it later.', 'it later.\n>\n> Or I forget.');

    const { body, quotes } = splitPromotions(`Before.\n\n${QUOTE_BLOCK}\n\nBetween.\n\n${longerQuote}`);

    expect(quotes).toEqual([['I answer it later.'], ['I answer it later.', 'Or I forget.']]);
    expect(body).toBe(`Before.\n\n${PROMOTION_MARKERS.quote}\n\nBetween.\n\n${PROMOTION_MARKERS.quote}`);
  });

  it('reads the call to action in the middle of a post', () => {
    const { body, inlineCtas } = splitPromotions(`Before.\n\n${INLINE_CTA_BLOCK}\n\nAfter.`);

    expect(inlineCtas).toEqual(['BearlyMail holds it back.']);
    expect(body).toBe(`Before.\n\n${PROMOTION_MARKERS.inlineCta}\n\nAfter.`);
  });

  it('leaves ordinary block quotes alone', () => {
    expect(splitPromotions(EMAIL_TEMPLATE_BLOCK)).toEqual({ body: EMAIL_TEMPLATE_BLOCK, quotes: [], inlineCtas: [] });
  });
});

describe('findProductSections', () => {
  it('returns the section above each trial button', () => {
    const { body } = splitPromotions(`## The method\n\nDecide.\n\n${PRODUCT_SECTION}\n\n${TRIAL_LINK_BLOCK}\n\n## Sources`);

    expect(findProductSections(body).map(section => section.trim())).toEqual([PRODUCT_SECTION]);
  });

  it('finds nothing in a post without a trial button', () => {
    expect(findProductSections(PRODUCT_SECTION)).toEqual([]);
  });
});

describe('hasMalformedPromotion', () => {
  it.each([
    ['a quote without quotation marks', '> I answer it later.\n>\n> Jeremy Nagel, Founder of BearlyMail'],
    ['a trial link inside a paragraph', 'BearlyMail holds it back. [Try BearlyMail free](/login)'],
  ])('notices %s', (_description, block) => {
    expect(hasMalformedPromotion(splitPromotions(block).body)).toBe(true);
  });

  it('accepts a body whose promotions were all recognized', () => {
    const { body } = splitPromotions([QUOTE_BLOCK, INLINE_CTA_BLOCK, TRIAL_LINK_BLOCK].join('\n\n'));

    expect(hasMalformedPromotion(body)).toBe(false);
  });
});
