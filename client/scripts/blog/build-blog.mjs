/**
 * Generates the static blog into build/blog (plus build/sitemap.xml) from the
 * markdown in blog/posts. Runs after `vite build`: the blog is plain HTML so
 * search engines can read it without running the React app.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { marked } from 'marked';

import {
  BLOG_BASE_PATH,
  BLOG_OUT_DIR,
  BUILD_DIR,
  CATEGORIES,
  FONTS,
  FONTSOURCE_DIR,
  IMAGES_DIR,
  IMAGES_URL_PATH,
  RELATED_POST_COUNT,
  STYLESHEET_SOURCE,
} from './config.mjs';
import { renderRss, renderSitemap } from './feeds.mjs';
import { renderMarkdown } from './markdown.mjs';
import { loadPosts } from './posts.mjs';
import { renderCategoryPage, renderIndexPage, renderPostPage } from './templates.mjs';

const FONT_EXTENSION = '.woff2';
const FONTS_DIR_NAME = 'fonts';
const INDEX_FILE_NAME = 'index.html';
const CONTENT_HASH_LENGTH = 10;

function writeFile(filePath, contents) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, contents);
}

function writePage(urlPath, html) {
  writeFile(path.join(BUILD_DIR, urlPath, INDEX_FILE_NAME), html);
}

function fontFileName(font, weight) {
  return `${font.filePrefix}-${weight}-normal${FONT_EXTENSION}`;
}

function copyFonts() {
  for (const font of FONTS) {
    for (const weight of font.weights) {
      const fileName = fontFileName(font, weight);
      const source = path.join(FONTSOURCE_DIR, font.packageDir, 'files', fileName);
      writeFile(path.join(BLOG_OUT_DIR, FONTS_DIR_NAME, fileName), fs.readFileSync(source));
    }
  }
}

function renderFontFaces() {
  return FONTS.flatMap(font =>
    font.weights.map(
      weight =>
        `@font-face{font-family:"${font.family}";font-style:normal;font-weight:${weight};font-display:swap;src:url("${BLOG_BASE_PATH}/${FONTS_DIR_NAME}/${fontFileName(font, weight)}") format("woff2")}`,
    ),
  ).join('\n');
}

/** The hash in the file name lets browsers cache the stylesheet without ever seeing a stale one. */
function writeStylesheet() {
  const css = `${renderFontFaces()}\n${fs.readFileSync(STYLESHEET_SOURCE, 'utf-8')}`;
  const hash = createHash('sha256').update(css).digest('hex').slice(0, CONTENT_HASH_LENGTH);
  const fileName = `blog.${hash}.css`;
  writeFile(path.join(BLOG_OUT_DIR, fileName), css);
  return `${BLOG_BASE_PATH}/${fileName}`;
}

/** Same-category posts first, then the newest others, so every post links onward. */
function pickRelatedPosts(post, posts) {
  const others = posts.filter(candidate => candidate.slug !== post.slug);
  const sameCategory = others.filter(candidate => candidate.category === post.category);
  const explicit = (post.related ?? []).map(slug => others.find(candidate => candidate.slug === slug)).filter(Boolean);
  const ranked = [...explicit, ...sameCategory, ...others];
  return [...new Set(ranked)].slice(0, RELATED_POST_COUNT);
}

function buildBlog() {
  if (!fs.existsSync(BUILD_DIR)) {
    throw new Error(`${BUILD_DIR} does not exist. Run "vite build" first (npm run build does both).`);
  }
  fs.rmSync(BLOG_OUT_DIR, { recursive: true, force: true });
  const posts = loadPosts();
  const categories = CATEGORIES.filter(category => posts.some(post => post.category === category.slug));
  // Vite already copied public/blog, but the clean-up above removed it with the previous output.
  fs.cpSync(IMAGES_DIR, path.join(BUILD_DIR, IMAGES_URL_PATH), { recursive: true });
  copyFonts();
  const stylesheetPath = writeStylesheet();
  const renderInline = text => marked.parseInline(text);

  for (const post of posts) {
    const html = renderPostPage({
      post,
      rendered: renderMarkdown(post.body),
      relatedPosts: pickRelatedPosts(post, posts),
      stylesheetPath,
      renderInline,
      categories,
    });
    writePage(post.urlPath, html);
  }

  for (const category of categories) {
    const categoryPosts = posts.filter(post => post.category === category.slug);
    writePage(
      `${BLOG_BASE_PATH}/category/${category.slug}/`,
      renderCategoryPage({ category, posts: categoryPosts, stylesheetPath, categories }),
    );
  }

  writePage(`${BLOG_BASE_PATH}/`, renderIndexPage({ posts, stylesheetPath, categories }));
  writeFile(path.join(BLOG_OUT_DIR, 'rss.xml'), renderRss(posts));
  writeFile(path.join(BUILD_DIR, 'sitemap.xml'), renderSitemap(posts));
  console.log(`Blog: wrote ${posts.length} posts to ${path.relative(process.cwd(), BLOG_OUT_DIR)}`);
}

buildBlog();
