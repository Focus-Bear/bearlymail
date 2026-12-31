import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';

import {
  BLOG_BASE_PATH,
  CATEGORIES,
  CREDITS_DIR,
  IMAGE_EXTENSION,
  IMAGES_DIR,
  IMAGES_URL_PATH,
  MAX_CTA_TEXT_LENGTH,
  MAX_DESCRIPTION_LENGTH,
  MAX_QUOTE_LENGTH,
  MAX_TITLE_LENGTH,
  MIN_PRODUCT_SECTION_WORDS,
  POSTS_DIR,
  SITE_NAME,
  WORDS_PER_MINUTE,
} from './config.mjs';
import { findProductSections, hasMalformedPromotion, splitPromotions } from './promotions.mjs';

const FRONTMATTER_PATTERN = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const INTERNAL_LINK_PATTERN = /\]\(\/blog\/([^)#\s]*)(?:#[^)\s]*)?\)/g;
/** Marks text a writer meant to come back to. Case-sensitive so ordinary uses of the words pass. */
const UNFINISHED_TEXT_PATTERN = /\b(?:PLACEHOLDER|TODO|TKTK|FIXME)\b|Lorem ipsum/;
const MARKDOWN_EXTENSION = '.md';
const REQUIRED_FIELDS = ['title', 'description', 'date', 'category', 'keyword', 'imageAlt'];
const REQUIRED_CREDIT_FIELDS = ['title', 'author', 'license', 'sourceUrl', 'width', 'height'];
const CATEGORY_SLUGS = new Set(CATEGORIES.map(category => category.slug));

function splitFrontmatter(raw, fileName) {
  const match = FRONTMATTER_PATTERN.exec(raw.replace(/\r\n/g, '\n'));
  if (!match) {
    throw new Error(`${fileName}: missing "---" frontmatter block`);
  }
  return { data: parseYaml(match[1]) ?? {}, body: match[2].trim(), hasUnfinishedText: UNFINISHED_TEXT_PATTERN.test(raw) };
}

function toIsoDate(value) {
  return value instanceof Date ? value.toISOString().slice(0, 10) : String(value);
}

function countWords(markdown) {
  return markdown.split(/\s+/).filter(Boolean).length;
}

function readCredit(slug) {
  const creditPath = path.join(CREDITS_DIR, `${slug}.json`);
  return fs.existsSync(creditPath) ? JSON.parse(fs.readFileSync(creditPath, 'utf-8')) : null;
}

function loadPost(fileName) {
  const slug = path.basename(fileName, MARKDOWN_EXTENSION);
  const { data, body: markdown, hasUnfinishedText } = splitFrontmatter(fs.readFileSync(path.join(POSTS_DIR, fileName), 'utf-8'), fileName);
  const { body, quotes, inlineCtas } = splitPromotions(markdown);
  const wordCount = countWords(markdown);
  return {
    ...data,
    slug,
    body,
    quotes,
    inlineCtas,
    hasUnfinishedText,
    wordCount,
    date: toIsoDate(data.date),
    updated: toIsoDate(data.updated ?? data.date),
    keywords: data.keywords ?? [],
    takeaways: data.takeaways ?? [],
    faq: data.faq ?? [],
    isFeatured: data.featured === true,
    readingMinutes: Math.max(1, Math.round(wordCount / WORDS_PER_MINUTE)),
    urlPath: `${BLOG_BASE_PATH}/${slug}/`,
    imageUrlPath: `${IMAGES_URL_PATH}/${slug}${IMAGE_EXTENSION}`,
    credit: readCredit(slug),
  };
}

function findFrontmatterProblems(post) {
  const problems = REQUIRED_FIELDS.filter(field => !post[field]).map(field => `missing "${field}"`);
  if (!SLUG_PATTERN.test(post.slug)) problems.push('file name must be a lowercase-hyphenated slug');
  if (!ISO_DATE_PATTERN.test(post.date)) problems.push(`date "${post.date}" is not YYYY-MM-DD`);
  if (post.category && !CATEGORY_SLUGS.has(post.category)) problems.push(`unknown category "${post.category}"`);
  if (post.title && post.title.length > MAX_TITLE_LENGTH) {
    problems.push(`title is ${post.title.length} chars (max ${MAX_TITLE_LENGTH})`);
  }
  if (post.description && post.description.length > MAX_DESCRIPTION_LENGTH) {
    problems.push(`description is ${post.description.length} chars (max ${MAX_DESCRIPTION_LENGTH})`);
  }
  if (post.faq.some(item => !item.q || !item.a)) problems.push('every faq item needs "q" and "a"');
  if (/^#\s/m.test(post.body)) problems.push('body must not contain an H1 (the title is the H1)');
  if (post.hasUnfinishedText) problems.push('contains unfinished placeholder text');
  return problems;
}

function findTooLongProblem(label, text, maxLength) {
  return text.length > maxLength ? [`${label} is ${text.length} chars (max ${maxLength})`] : [];
}

function findProductSectionProblems(body) {
  const sections = findProductSections(body);
  if (sections.length !== 1) return [`has ${sections.length} sections that end in a trial link (needs 1)`];
  const wordCount = countWords(sections[0]);
  return wordCount < MIN_PRODUCT_SECTION_WORDS
    ? [`explains how ${SITE_NAME} helps in ${wordCount} words (needs ${MIN_PRODUCT_SECTION_WORDS})`]
    : [];
}

function findPromotionProblems({ body, quotes, inlineCtas }) {
  const problems = [
    ...quotes.flatMap(paragraphs => findTooLongProblem('founder quote', paragraphs.join(' '), MAX_QUOTE_LENGTH)),
    ...inlineCtas.flatMap(text => findTooLongProblem('call to action', text, MAX_CTA_TEXT_LENGTH)),
    ...findProductSectionProblems(body),
  ];
  if (inlineCtas.length !== 1) problems.push(`has ${inlineCtas.length} calls to action in a block quote (needs 1)`);
  if (hasMalformedPromotion(body)) {
    problems.push('has a founder quote or call to action that is not in the format shown in blog/README.md');
  }
  return problems;
}

function findImageProblems(post) {
  if (!fs.existsSync(path.join(IMAGES_DIR, `${post.slug}${IMAGE_EXTENSION}`))) {
    return [`missing hero image public/blog/images/${post.slug}${IMAGE_EXTENSION}`];
  }
  if (!post.credit) return [`missing image credit blog/credits/${post.slug}.json`];
  return REQUIRED_CREDIT_FIELDS.filter(field => !post.credit[field]).map(field => `image credit missing "${field}"`);
}

function findBrokenLinkProblems(post, knownSlugs) {
  const problems = [];
  for (const match of post.body.matchAll(INTERNAL_LINK_PATTERN)) {
    const target = match[1].replace(/\/$/, '');
    const isCategoryLink = target.startsWith('category/') && CATEGORY_SLUGS.has(target.slice('category/'.length));
    if (target !== '' && !isCategoryLink && !knownSlugs.has(target)) {
      problems.push(`links to /blog/${match[1]} which does not exist`);
    }
  }
  return problems;
}

function findSharedImageProblems(posts) {
  const firstUserBySource = new Map();
  return posts.flatMap(post => {
    const source = post.credit?.sourceTitle;
    if (!source) return [];
    const firstUser = firstUserBySource.get(source);
    if (firstUser) return [`${post.slug}: uses the same hero image as ${firstUser}`];
    firstUserBySource.set(source, post.slug);
    return [];
  });
}

/** Loads every post, newest first. Throws one error listing every problem found. */
export function loadPosts({ shouldRequireImages = true } = {}) {
  const posts = fs
    .readdirSync(POSTS_DIR)
    .filter(fileName => fileName.endsWith(MARKDOWN_EXTENSION))
    .map(loadPost);
  const knownSlugs = new Set(posts.map(post => post.slug));
  const problems = posts.flatMap(post =>
    [
      ...findFrontmatterProblems(post),
      ...findPromotionProblems(post),
      ...(shouldRequireImages ? findImageProblems(post) : []),
      ...findBrokenLinkProblems(post, knownSlugs),
    ].map(problem => `${post.slug}: ${problem}`),
  );
  if (shouldRequireImages) problems.push(...findSharedImageProblems(posts));
  if (problems.length > 0) {
    throw new Error(`Blog content problems:\n  - ${problems.join('\n  - ')}`);
  }
  return posts.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
}
