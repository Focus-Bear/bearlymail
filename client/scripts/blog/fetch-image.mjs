/**
 * Finds and downloads a freely licensed hero image for a blog post from
 * Wikimedia Commons, and records the attribution the licence requires.
 *
 *   node scripts/blog/fetch-image.mjs search "laptop coffee desk"
 *   node scripts/blog/fetch-image.mjs pick <post-slug> "File:Exact title.jpg"
 *
 * `pick` needs the `cwebp` binary (brew install webp). The build does not: the
 * converted image and its credit file are committed.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { ALLOWED_IMAGE_LICENSES, CREDITS_DIR, IMAGE_EXTENSION, IMAGES_DIR } from './config.mjs';

const COMMONS_API_URL = 'https://commons.wikimedia.org/w/api.php';
const IMAGE_SOURCE_NAME = 'Wikimedia Commons';
const USER_AGENT = 'BlogImageFetcher/1.0 (static site build tool)';
/** Commons only serves thumbnails at a fixed set of widths; 1280 is the largest that suits a hero. */
const HERO_WIDTH_PX = 1280;
const MIN_SOURCE_WIDTH_PX = 1200;
const MIN_ASPECT_RATIO = 1.25;
const MAX_ASPECT_RATIO = 2.4;
const SEARCH_RESULT_LIMIT = 50;
const MAX_LISTED_RESULTS = 15;
const WEBP_QUALITY = 78;
const MAX_ATTEMPTS = 5;
const RETRY_DELAY_MS = 2500;
const HTTP_TOO_MANY_REQUESTS = 429;
const DESCRIPTION_PREVIEW_LENGTH = 110;
const RASTER_MIME_TYPES = new Set(['image/jpeg', 'image/png']);
/** Some file pages credit a wiki account ("en:User:Name"); readers only need the name. */
const WIKI_USER_PREFIX_PATTERN = /^(?:[a-z-]+:)?User:/;
const RETRYABLE_ERROR_PATTERN = /busy|ratelimit|maxlag/i;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function stripHtml(html = '') {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

async function callCommons(params) {
  const url = `${COMMONS_API_URL}?${new URLSearchParams({ format: 'json', ...params })}`;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    if (response.status === HTTP_TOO_MANY_REQUESTS) {
      // Rate-limit answers are plain text, so they must be handled before parsing JSON.
      await sleep(RETRY_DELAY_MS * attempt);
      continue;
    }
    const payload = await response.json();
    if (!payload.error) return payload;
    if (!RETRYABLE_ERROR_PATTERN.test(payload.error.code) || attempt === MAX_ATTEMPTS) {
      throw new Error(`Commons API error: ${payload.error.code} ${payload.error.info}`);
    }
    await sleep(RETRY_DELAY_MS * attempt);
  }
  throw new Error('Commons is rate limiting requests. Wait a few minutes and try again.');
}

const IMAGE_INFO_PARAMS = {
  action: 'query',
  prop: 'imageinfo',
  iiprop: 'url|size|mime|extmetadata',
  iiurlwidth: String(HERO_WIDTH_PX),
};

function toCandidate(page) {
  const info = page.imageinfo?.[0];
  if (!info) return null;
  const metadata = info.extmetadata ?? {};
  return {
    title: page.title,
    searchRank: page.index ?? 0,
    mime: info.mime,
    width: info.width,
    height: info.height,
    thumbUrl: info.thumburl,
    thumbWidth: info.thumbwidth,
    thumbHeight: info.thumbheight,
    pageUrl: info.descriptionurl,
    license: stripHtml(metadata.LicenseShortName?.value),
    licenseUrl: metadata.LicenseUrl?.value ?? '',
    author: stripHtml(metadata.Artist?.value).replace(WIKI_USER_PREFIX_PATTERN, '') || 'Unknown author',
    description: stripHtml(metadata.ImageDescription?.value),
  };
}

function isLicenseAllowed(license) {
  return ALLOWED_IMAGE_LICENSES.some(pattern => pattern.test(license));
}

function isUsableHero(candidate) {
  const aspectRatio = candidate.width / candidate.height;
  return (
    RASTER_MIME_TYPES.has(candidate.mime) &&
    candidate.width >= MIN_SOURCE_WIDTH_PX &&
    aspectRatio >= MIN_ASPECT_RATIO &&
    aspectRatio <= MAX_ASPECT_RATIO &&
    isLicenseAllowed(candidate.license)
  );
}

function readUsedImages() {
  const usedBy = new Map();
  if (!fs.existsSync(CREDITS_DIR)) return usedBy;
  for (const fileName of fs.readdirSync(CREDITS_DIR)) {
    const credit = JSON.parse(fs.readFileSync(path.join(CREDITS_DIR, fileName), 'utf-8'));
    usedBy.set(credit.sourceTitle, path.basename(fileName, '.json'));
  }
  return usedBy;
}

async function search(query) {
  const payload = await callCommons({
    ...IMAGE_INFO_PARAMS,
    generator: 'search',
    gsrsearch: `${query} filetype:bitmap`,
    gsrnamespace: '6',
    gsrlimit: String(SEARCH_RESULT_LIMIT),
  });
  const usedBy = readUsedImages();
  const candidates = Object.values(payload.query?.pages ?? {})
    .map(toCandidate)
    .filter(candidate => candidate && isUsableHero(candidate) && !usedBy.has(candidate.title))
    .sort((a, b) => a.searchRank - b.searchRank)
    .slice(0, MAX_LISTED_RESULTS);

  if (candidates.length === 0) {
    console.log('No usable results. Try simpler, more concrete words (objects and scenes, not concepts).');
    return;
  }
  for (const candidate of candidates) {
    console.log(`${candidate.title}`);
    console.log(`    ${candidate.width}x${candidate.height} | ${candidate.license} | by ${candidate.author}`);
    if (candidate.description) console.log(`    ${candidate.description.slice(0, DESCRIPTION_PREVIEW_LENGTH)}`);
  }
}

async function lookUp(title) {
  const payload = await callCommons({ ...IMAGE_INFO_PARAMS, titles: title });
  const candidate = Object.values(payload.query?.pages ?? {}).map(toCandidate)[0];
  if (!candidate) throw new Error(`No Commons file called "${title}"`);
  return candidate;
}

async function download(url, destination) {
  const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!response.ok) throw new Error(`Download failed (${response.status}) for ${url}`);
  fs.writeFileSync(destination, Buffer.from(await response.arrayBuffer()));
}

async function pick(slug, title) {
  const candidate = await lookUp(title);
  if (!isUsableHero(candidate)) {
    throw new Error(
      `"${title}" is not usable: ${candidate.width}x${candidate.height}, ${candidate.mime}, licence "${candidate.license}". ` +
        'It must be a landscape JPEG/PNG at least 1200px wide under CC0, public domain, CC BY or CC BY-SA.',
    );
  }
  const otherSlug = readUsedImages().get(candidate.title);
  if (otherSlug && otherSlug !== slug) {
    throw new Error(`"${title}" is already the hero image of "${otherSlug}". Pick a different image.`);
  }

  fs.mkdirSync(IMAGES_DIR, { recursive: true });
  fs.mkdirSync(CREDITS_DIR, { recursive: true });
  const downloadPath = path.join(os.tmpdir(), `blog-hero-${slug}${path.extname(candidate.thumbUrl) || '.jpg'}`);
  const imagePath = path.join(IMAGES_DIR, `${slug}${IMAGE_EXTENSION}`);
  await download(candidate.thumbUrl, downloadPath);
  execFileSync('cwebp', ['-quiet', '-q', String(WEBP_QUALITY), downloadPath, '-o', imagePath]);
  fs.rmSync(downloadPath);

  const credit = {
    title: candidate.title.replace(/^File:/, '').replace(/\.[a-z]+$/i, ''),
    author: candidate.author,
    license: candidate.license,
    licenseUrl: candidate.licenseUrl,
    source: IMAGE_SOURCE_NAME,
    sourceUrl: candidate.pageUrl,
    sourceTitle: candidate.title,
    width: candidate.thumbWidth,
    height: candidate.thumbHeight,
  };
  fs.writeFileSync(path.join(CREDITS_DIR, `${slug}.json`), `${JSON.stringify(credit, null, 2)}\n`);
  console.log(`Saved ${imagePath}`);
  console.log(`Credit: ${credit.title} by ${credit.author} (${credit.license})`);
}

const COMMANDS = {
  search: ([query]) => search(query),
  pick: ([slug, title]) => pick(slug, title),
};

const [commandName, ...commandArguments] = process.argv.slice(2);
const command = COMMANDS[commandName];
if (!command || commandArguments.length === 0 || commandArguments.some(argument => !argument)) {
  console.error('Usage:\n  fetch-image.mjs search "<words>"\n  fetch-image.mjs pick <post-slug> "File:<exact title>"');
  process.exit(1);
}
command(commandArguments).catch(error => {
  console.error(error.message);
  process.exit(1);
});
