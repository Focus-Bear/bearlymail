import { Marked } from 'marked';

const HEADING_LEVEL_FOR_TOC = 2;
const EXTERNAL_LINK_PATTERN = /^https?:\/\//;

export function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function slugifyHeading(text) {
  return text
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function uniqueId(baseId, usedIds) {
  let id = baseId || 'section';
  for (let suffix = 2; usedIds.has(id); suffix += 1) {
    id = `${baseId}-${suffix}`;
  }
  usedIds.add(id);
  return id;
}

/**
 * Renders a post body to HTML. Returns the HTML plus the H2 headings, which the
 * page template turns into a table of contents.
 */
export function renderMarkdown(markdown) {
  const usedIds = new Set();
  const tocEntries = [];
  // Email templates in block quotes put each line on its own row. Without `breaks` they run together.
  const marked = new Marked({ gfm: true, breaks: true });

  marked.use({
    renderer: {
      heading({ tokens, depth }) {
        const html = this.parser.parseInline(tokens);
        const text = this.parser.parseInline(tokens, this.parser.textRenderer);
        const id = uniqueId(slugifyHeading(text), usedIds);
        if (depth === HEADING_LEVEL_FOR_TOC) {
          tocEntries.push({ id, text });
        }
        return `<h${depth} id="${id}">${html}</h${depth}>\n`;
      },
      link({ href, title, tokens }) {
        const html = this.parser.parseInline(tokens);
        const titleAttribute = title ? ` title="${escapeHtml(title)}"` : '';
        const externalAttributes = EXTERNAL_LINK_PATTERN.test(href) ? ' target="_blank" rel="noopener"' : '';
        return `<a href="${escapeHtml(href)}"${titleAttribute}${externalAttributes}>${html}</a>`;
      },
      table(token) {
        const headerCells = token.header.map(cell => `<th>${this.parser.parseInline(cell.tokens)}</th>`).join('');
        const bodyRows = token.rows
          .map(row => `<tr>${row.map(cell => `<td>${this.parser.parseInline(cell.tokens)}</td>`).join('')}</tr>`)
          .join('\n');
        // Wrapper lets wide tables scroll sideways on phones instead of breaking the layout.
        return `<div class="table-scroll"><table><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table></div>\n`;
      },
      image({ href, title, text }) {
        const titleAttribute = title ? ` title="${escapeHtml(title)}"` : '';
        return `<img src="${escapeHtml(href)}" alt="${escapeHtml(text)}"${titleAttribute} loading="lazy" decoding="async">`;
      },
    },
  });

  return { html: marked.parse(markdown), tocEntries };
}
