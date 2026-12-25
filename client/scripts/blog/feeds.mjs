import {
  BLOG_BASE_PATH,
  BLOG_DESCRIPTION,
  BLOG_TITLE,
  CATEGORIES,
  MARKETING_SITEMAP_PATHS,
  RSS_ITEM_LIMIT,
  SITE_URL,
} from './config.mjs';
import { escapeHtml } from './markdown.mjs';
import { categoryUrlPath } from './templates.mjs';

function sitemapEntry(urlPath, lastModified) {
  const lastModifiedTag = lastModified ? `<lastmod>${lastModified}</lastmod>` : '';
  return `<url><loc>${SITE_URL}${urlPath}</loc>${lastModifiedTag}</url>`;
}

function newestUpdate(posts) {
  return posts.reduce((newest, post) => (post.updated > newest ? post.updated : newest), '');
}

export function renderSitemap(posts) {
  const entries = [
    ...MARKETING_SITEMAP_PATHS.map(urlPath => sitemapEntry(urlPath)),
    sitemapEntry(`${BLOG_BASE_PATH}/`, newestUpdate(posts)),
    ...CATEGORIES.map(category => ({
      category,
      posts: posts.filter(post => post.category === category.slug),
    }))
      .filter(group => group.posts.length > 0)
      .map(group => sitemapEntry(categoryUrlPath(group.category.slug), newestUpdate(group.posts))),
    ...posts.map(post => sitemapEntry(post.urlPath, post.updated)),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>
`;
}

export function renderRss(posts) {
  const items = posts
    .slice(0, RSS_ITEM_LIMIT)
    .map(
      post => `<item>
<title>${escapeHtml(post.title)}</title>
<link>${SITE_URL}${post.urlPath}</link>
<guid>${SITE_URL}${post.urlPath}</guid>
<pubDate>${new Date(`${post.date}T00:00:00Z`).toUTCString()}</pubDate>
<description>${escapeHtml(post.description)}</description>
</item>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
<title>${escapeHtml(BLOG_TITLE)}</title>
<link>${SITE_URL}${BLOG_BASE_PATH}/</link>
<description>${escapeHtml(BLOG_DESCRIPTION)}</description>
<language>en</language>
${items}
</channel>
</rss>
`;
}
