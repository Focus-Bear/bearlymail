import {
  BLOG_BASE_PATH,
  BLOG_DESCRIPTION,
  BLOG_TAGLINE,
  BLOG_TITLE,
  BRAND_MARK_PATH,
  CATEGORIES,
  FOUNDER,
  PUBLISHER_LOGO_PATH,
  SIGNUP_PATH,
  SITE_NAME,
  SITE_URL,
} from './config.mjs';
import { escapeHtml } from './markdown.mjs';
import { PROMOTION_MARKERS } from './promotions.mjs';

const UTM_SOURCE = 'blog';
/** Sent as utm_content so sign-ups can be compared by where on the page the link was. */
const CTA_PLACEMENTS = { header: 'header', inline: 'inline', end: 'end' };
const LISTING_CTA = {
  heading: 'Let your inbox sort itself',
  text: `${SITE_NAME} scores every email by importance, groups the rest into categories and delivers non-urgent mail in batches at the times you choose. It works with Gmail, Microsoft 365 and Zoho.`,
};
const TRIAL_LINK_TEXT = `Try ${SITE_NAME} free for 7 days`;
/** Names the same work mail providers as the landing page, so readers know before they click whether their account is supported. */
const SIGNUP_NOTE =
  'No card needed to start. Works with Gmail and Google Workspace, Microsoft 365 and Outlook, and Zoho Mail.';
const MIN_TOC_ENTRIES = 3;
const OG_TYPE_ARTICLE = 'article';
const OG_TYPE_WEBSITE = 'website';
const DATE_FORMAT = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const CATEGORY_BY_SLUG = new Map(CATEGORIES.map(category => [category.slug, category]));

export function categoryUrlPath(categorySlug) {
  return `${BLOG_BASE_PATH}/category/${categorySlug}/`;
}

function absoluteUrl(urlPath) {
  return `${SITE_URL}${urlPath}`;
}

function formatDate(isoDate) {
  return DATE_FORMAT.format(new Date(`${isoDate}T00:00:00Z`));
}

/** Tags the sign-up link so product analytics can attribute sign-ups to the page that sent them. */
function signupHref(campaign, placement) {
  return `${SIGNUP_PATH}?utm_source=${UTM_SOURCE}&amp;utm_medium=article&amp;utm_campaign=${encodeURIComponent(campaign)}&amp;utm_content=${placement}`;
}

function jsonLdScript(data) {
  // "<" is escaped so no string in the data can close the script element.
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

function renderHead({ title, description, urlPath, ogType, imageUrlPath, stylesheetPath, structuredData }) {
  const canonical = absoluteUrl(urlPath);
  const ogImage = absoluteUrl(imageUrlPath ?? PUBLISHER_LOGO_PATH);
  return `<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<link rel="canonical" href="${canonical}">
<meta name="color-scheme" content="light">
<meta name="theme-color" content="#ECB559">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="alternate" type="application/rss+xml" title="${escapeHtml(BLOG_TITLE)}" href="${BLOG_BASE_PATH}/rss.xml">
<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:type" content="${ogType}">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${ogImage}">
<meta name="twitter:card" content="${imageUrlPath ? 'summary_large_image' : 'summary'}">
<link rel="stylesheet" href="${stylesheetPath}">
${structuredData.map(jsonLdScript).join('\n')}
</head>`;
}

function renderSiteHeader(campaign) {
  return `<header class="site">
<div class="wrap row">
<a class="brand" href="/"><img class="brand-mark" src="${BRAND_MARK_PATH}" alt="" width="32" height="32"><span>${SITE_NAME}</span></a>
<nav class="nav" aria-label="Main">
<a href="${BLOG_BASE_PATH}/">Blog</a>
<a href="/#how">How it works</a>
<a href="/#pricing">Pricing</a>
</nav>
<a class="btn btn-outline" href="${signupHref(campaign, CTA_PLACEMENTS.header)}">Get started</a>
</div>
</header>`;
}

function renderSiteFooter(categories) {
  const categoryLinks = categories.map(
    category => `<a href="${categoryUrlPath(category.slug)}">${escapeHtml(category.name)}</a>`,
  ).join('\n');
  return `<footer class="site">
<div class="wrap">
<nav class="footer-categories" aria-label="Blog categories">
${categoryLinks}
</nav>
<div class="row">
<div class="brand"><img class="brand-mark" src="${BRAND_MARK_PATH}" alt="" width="28" height="28"><span>© ${SITE_NAME}</span></div>
<div class="links">
<a href="/">Home</a>
<a href="${BLOG_BASE_PATH}/">Blog</a>
<a href="/privacy">Privacy</a>
<a href="/terms">Terms</a>
<a href="${BLOG_BASE_PATH}/rss.xml">RSS</a>
</div>
</div>
</div>
</footer>`;
}

function renderTrialLink(campaign) {
  return `<a class="btn btn-sun" href="${signupHref(campaign, CTA_PLACEMENTS.end)}">${TRIAL_LINK_TEXT}</a>
<p class="cta-note">${SIGNUP_NOTE}</p>`;
}

function renderListingCta(campaign) {
  return `<aside class="cta">
<h2>${escapeHtml(LISTING_CTA.heading)}</h2>
<p>${escapeHtml(LISTING_CTA.text)}</p>
${renderTrialLink(campaign)}
</aside>`;
}

function renderInlineCta(campaign, text) {
  return `<aside class="cta-inline">
<p>${escapeHtml(text)} <a href="${signupHref(campaign, CTA_PLACEMENTS.inline)}">${TRIAL_LINK_TEXT}</a></p>
</aside>`;
}

/** Follows the section that explains how the product helps, so it needs no text of its own. */
function renderTrialButton(campaign) {
  return `<aside class="cta">
${renderTrialLink(campaign)}
</aside>`;
}

function renderFounderQuote(paragraphs) {
  return `<figure class="founder-quote">
<blockquote>${paragraphs.map(paragraph => `<p>${escapeHtml(paragraph)}</p>`).join('')}</blockquote>
<figcaption><strong>${FOUNDER.name}</strong>, ${FOUNDER.role}</figcaption>
</figure>`;
}

function fillPromotionMarkers(html, { slug, quotes, inlineCtas: [inlineCta] }) {
  const remainingQuotes = [...quotes];
  // Replacer functions, because "$" in the text would be special in a replacement string.
  return html
    .replaceAll(PROMOTION_MARKERS.quote, () => renderFounderQuote(remainingQuotes.shift()))
    .replace(PROMOTION_MARKERS.inlineCta, () => renderInlineCta(slug, inlineCta))
    .replace(PROMOTION_MARKERS.trialButton, () => renderTrialButton(slug));
}

/** Cards sit one level below the heading above them: a section heading, or the page title on category pages. */
const CARD_TITLE_TAG = { underSection: 'h3', underPageTitle: 'h2' };

function renderPostCard(post, titleTag) {
  const category = CATEGORY_BY_SLUG.get(post.category);
  return `<article class="card">
<a class="card-image" href="${post.urlPath}" tabindex="-1" aria-hidden="true"><img src="${post.imageUrlPath}" alt="" width="${post.credit.width}" height="${post.credit.height}" loading="lazy" decoding="async"></a>
<div class="card-body">
<a class="eyebrow" href="${categoryUrlPath(category.slug)}">${escapeHtml(category.name)}</a>
<${titleTag} class="card-title"><a href="${post.urlPath}">${escapeHtml(post.title)}</a></${titleTag}>
<p>${escapeHtml(post.description)}</p>
<span class="meta">${post.readingMinutes} min read</span>
</div>
</article>`;
}

function renderCardGrid(posts, titleTag = CARD_TITLE_TAG.underSection) {
  const cards = posts.map(post => renderPostCard(post, titleTag));
  return `<div class="card-grid">\n${cards.join('\n')}\n</div>`;
}

function renderPage({ head, campaign, main, categories }) {
  return `<!doctype html>
<html lang="en">
${renderHead(head)}
<body>
<a class="skip-link" href="#main">Skip to content</a>
${renderSiteHeader(campaign)}
<main id="main">
${main}
</main>
${renderSiteFooter(categories)}
</body>
</html>
`;
}

function breadcrumbStructuredData(trail) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.urlPath),
    })),
  };
}

function renderBreadcrumb(trail) {
  const links = trail.map(crumb => `<a href="${crumb.urlPath}">${escapeHtml(crumb.name)}</a>`);
  return `<nav class="breadcrumb" aria-label="Breadcrumb">${links.join('<span aria-hidden="true"> / </span>')}</nav>`;
}

const PUBLISHER_STRUCTURED_DATA = {
  '@type': 'Organization',
  name: SITE_NAME,
  url: SITE_URL,
  logo: { '@type': 'ImageObject', url: absoluteUrl(PUBLISHER_LOGO_PATH) },
};

function articleStructuredData(post) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.description,
    image: absoluteUrl(post.imageUrlPath),
    datePublished: post.date,
    dateModified: post.updated,
    wordCount: post.wordCount,
    keywords: [post.keyword, ...post.keywords].join(', '),
    mainEntityOfPage: absoluteUrl(post.urlPath),
    author: PUBLISHER_STRUCTURED_DATA,
    publisher: PUBLISHER_STRUCTURED_DATA,
  };
}

function faqStructuredData(faqItems, renderInline) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqItems.map(item => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: renderInline(item.a) },
    })),
  };
}

function renderImageCredit(credit) {
  const license = credit.licenseUrl
    ? `<a href="${escapeHtml(credit.licenseUrl)}" rel="noopener license">${escapeHtml(credit.license)}</a>`
    : escapeHtml(credit.license);
  return `Image: <a href="${escapeHtml(credit.sourceUrl)}" rel="noopener">${escapeHtml(credit.title)}</a> by ${escapeHtml(credit.author)}, ${license}, via ${escapeHtml(credit.source)}. Resized.`;
}

function renderTakeaways(takeaways, renderInline) {
  if (takeaways.length === 0) return '';
  const items = takeaways.map(takeaway => `<li>${renderInline(takeaway)}</li>`).join('\n');
  return `<section class="takeaways" aria-labelledby="takeaways-heading">
<h2 id="takeaways-heading">Key takeaways</h2>
<ul>
${items}
</ul>
</section>`;
}

function renderToc(tocEntries, hasFaq) {
  const entries = hasFaq ? [...tocEntries, { id: 'faq', text: 'Frequently asked questions' }] : tocEntries;
  if (entries.length < MIN_TOC_ENTRIES) return '';
  const items = entries.map(entry => `<li><a href="#${entry.id}">${escapeHtml(entry.text)}</a></li>`).join('\n');
  return `<nav class="toc" aria-labelledby="toc-heading">
<h2 id="toc-heading">In this article</h2>
<ol>
${items}
</ol>
</nav>`;
}

function renderFaq(faqItems, renderInline) {
  if (faqItems.length === 0) return '';
  const items = faqItems
    .map(item => `<h3>${escapeHtml(item.q)}</h3>\n<p>${renderInline(item.a)}</p>`)
    .join('\n');
  return `<section class="faq">
<h2 id="faq">Frequently asked questions</h2>
${items}
</section>`;
}

function renderRelated(relatedPosts) {
  if (relatedPosts.length === 0) return '';
  return `<section class="related wrap">
<h2>Keep reading</h2>
${renderCardGrid(relatedPosts)}
</section>`;
}

/** `categories` are the ones with at least one post; `rendered` is the output of renderMarkdown(); `renderInline` renders one line of markdown. */
export function renderPostPage({ post, rendered, relatedPosts, stylesheetPath, renderInline, categories }) {
  const category = CATEGORY_BY_SLUG.get(post.category);
  const trail = [
    { name: 'Blog', urlPath: `${BLOG_BASE_PATH}/` },
    { name: category.name, urlPath: categoryUrlPath(category.slug) },
  ];
  const structuredData = [articleStructuredData(post), breadcrumbStructuredData(trail)];
  if (post.faq.length > 0) structuredData.push(faqStructuredData(post.faq, renderInline));
  const updatedNote = post.updated !== post.date ? ` · Updated ${formatDate(post.updated)}` : '';

  const main = `<article class="post wrap-narrow">
${renderBreadcrumb(trail)}
<h1>${escapeHtml(post.title)}</h1>
<p class="lede">${escapeHtml(post.description)}</p>
<p class="meta"><time datetime="${post.date}">${formatDate(post.date)}</time>${updatedNote} · ${post.readingMinutes} min read</p>
<figure class="hero">
<img src="${post.imageUrlPath}" alt="${escapeHtml(post.imageAlt)}" width="${post.credit.width}" height="${post.credit.height}" fetchpriority="high">
<figcaption>${renderImageCredit(post.credit)}</figcaption>
</figure>
${renderTakeaways(post.takeaways, renderInline)}
${renderToc(rendered.tocEntries, post.faq.length > 0)}
<div class="prose">
${fillPromotionMarkers(rendered.html, post)}
</div>
${renderFaq(post.faq, renderInline)}
</article>
${renderRelated(relatedPosts)}`;

  return renderPage({
    head: {
      title: `${post.title} | ${SITE_NAME}`,
      description: post.description,
      urlPath: post.urlPath,
      ogType: OG_TYPE_ARTICLE,
      imageUrlPath: post.imageUrlPath,
      stylesheetPath,
      structuredData,
    },
    campaign: post.slug,
    main,
    categories,
  });
}

function renderCategoryNav(categories, activeSlug) {
  const links = categories.map(category => {
    const currentAttribute = category.slug === activeSlug ? ' aria-current="page"' : '';
    return `<a class="chip" href="${categoryUrlPath(category.slug)}"${currentAttribute}>${escapeHtml(category.name)}</a>`;
  }).join('\n');
  return `<nav class="chips" aria-label="Categories">\n${links}\n</nav>`;
}

export function renderIndexPage({ posts, stylesheetPath, categories }) {
  const featuredPosts = posts.filter(post => post.isFeatured);
  const featuredSection =
    featuredPosts.length > 0 ? `<section class="wrap"><h2>Start here</h2>\n${renderCardGrid(featuredPosts)}</section>` : '';
  const categorySections = categories.map(category => {
    const categoryPosts = posts.filter(post => post.category === category.slug);
    return `<section class="wrap">
<h2><a href="${categoryUrlPath(category.slug)}">${escapeHtml(category.name)}</a></h2>
<p class="section-lede">${escapeHtml(category.description)}</p>
${renderCardGrid(categoryPosts)}
</section>`;
  }).join('\n');

  const main = `<section class="wrap blog-hero">
<h1>${escapeHtml(BLOG_TITLE)}</h1>
<p class="lede">${escapeHtml(BLOG_TAGLINE)}</p>
${renderCategoryNav(categories, null)}
</section>
${featuredSection}
${categorySections}
<div class="wrap-narrow">${renderListingCta('blog-index')}</div>`;

  return renderPage({
    head: {
      title: `${BLOG_TITLE}: email overload, triage and focus`,
      description: BLOG_DESCRIPTION,
      urlPath: `${BLOG_BASE_PATH}/`,
      ogType: OG_TYPE_WEBSITE,
      stylesheetPath,
      structuredData: [
        {
          '@context': 'https://schema.org',
          '@type': 'Blog',
          name: BLOG_TITLE,
          description: BLOG_DESCRIPTION,
          url: absoluteUrl(`${BLOG_BASE_PATH}/`),
          publisher: PUBLISHER_STRUCTURED_DATA,
        },
      ],
    },
    campaign: 'blog-index',
    main,
    categories,
  });
}

export function renderCategoryPage({ category, posts, stylesheetPath, categories }) {
  const trail = [{ name: 'Blog', urlPath: `${BLOG_BASE_PATH}/` }];
  const main = `<section class="wrap blog-hero">
${renderBreadcrumb(trail)}
<h1>${escapeHtml(category.name)}</h1>
<p class="lede">${escapeHtml(category.description)}</p>
${renderCategoryNav(categories, category.slug)}
</section>
<section class="wrap">
${renderCardGrid(posts, CARD_TITLE_TAG.underPageTitle)}
</section>
<div class="wrap-narrow">${renderListingCta(`category-${category.slug}`)}</div>`;

  return renderPage({
    head: {
      title: `${category.name}: guides and research | ${SITE_NAME} Blog`,
      description: category.description,
      urlPath: categoryUrlPath(category.slug),
      ogType: OG_TYPE_WEBSITE,
      stylesheetPath,
      structuredData: [breadcrumbStructuredData([...trail, { name: category.name, urlPath: categoryUrlPath(category.slug) }])],
    },
    campaign: `category-${category.slug}`,
    main,
    categories,
  });
}
