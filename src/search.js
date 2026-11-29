/**
 * Build-time static search index generator.
 * Produces a compact JSON payload consumed by the zero-dependency client search modal.
 */

/**
 * Strip HTML tags and collapse whitespace to extract searchable plain text.
 * @param {string} html
 * @returns {string}
 */
export function htmlToPlainText(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<a class="nd-anchor"[^>]*>#<\/a>/gi, ' ')
    .replace(/<button class="nd-copy-btn"[^>]*>.*?<\/button>/gi, ' ')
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
 * Build a lightweight search index array from rendered pages.
 * @param {Array<{
 *   route: string,
 *   title: string,
 *   description: string,
 *   headings: Array<{ level: number, text: string, id: string }>,
 *   html: string,
 *   tags: string[],
 * }>} pages
 * @param {object} [options]
 * @param {number} [options.maxBodyLength=4000]
 */
export function buildSearchIndex(pages, { maxBodyLength = 4000 } = {}) {
  return pages.map((page) => {
    const plain = htmlToPlainText(page.html);
    return {
      r: page.route,
      t: page.title,
      d: page.description || '',
      h: page.headings
        .filter((h) => h.level >= 2 && h.level <= 3)
        .map((h) => ({ t: h.text, id: h.id })),
      tags: page.tags || [],
      b: plain.length > maxBodyLength ? plain.slice(0, maxBodyLength) : plain,
    };
  });
}
