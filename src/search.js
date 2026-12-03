/**
 * Build-time static search index generator.
 * Produces a compact JSON payload consumed by the zero-dependency client search modal.
 */

const INLINE_TAG_RE =
  /<\/?(?:span|strong|em|b|i|u|s|del|ins|code|a|mark|kbd|sub|sup|small|abbr|cite|q|time|var|samp|nd-badge)\b[^>]*>/gi;

/**
 * Strip HTML tags and collapse whitespace to extract searchable plain text.
 * Inline tags (such as syntax-highlight `<span>` elements) are removed without
 * inserting spaces so identifiers like `console.log` remain intact.
 * @param {string} html
 * @returns {string}
 */
export function htmlToPlainText(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<a class="nd-anchor"[^>]*>#<\/a>/gi, ' ')
    .replace(/<button\b(?=[^>]*\bclass="nd-copy-btn")[^>]*>.*?<\/button>/gi, ' ')
    .replace(/<span\b(?=[^>]*\bclass="nd-code__diff-prefix")[^>]*>[\s\S]*?<\/span>/gi, '')
    .replace(INLINE_TAG_RE, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Build a full-text search index array from rendered pages.
 * By default, the full plain text of every page is indexed (`maxBodyLength = Infinity`).
 * @param {Array<{
 *   route: string,
 *   title: string,
 *   description: string,
 *   headings: Array<{ level: number, text: string, id: string }>,
 *   html: string,
 *   tags: string[],
 * }>} pages
 * @param {object} [options]
 * @param {number} [options.maxBodyLength=Infinity]
 */
export function buildSearchIndex(pages, { maxBodyLength = Number.POSITIVE_INFINITY } = {}) {
  return pages.map((page) => {
    const plain = htmlToPlainText(page.html);
    const body =
      Number.isFinite(maxBodyLength) && plain.length > maxBodyLength
        ? plain.slice(0, maxBodyLength)
        : plain;
    return {
      r: page.route,
      t: page.title,
      d: page.description || '',
      h: page.headings
        .filter((h) => h.level >= 2 && h.level <= 3)
        .map((h) => ({ t: h.text, id: h.id })),
      tags: page.tags || [],
      b: body,
    };
  });
}
