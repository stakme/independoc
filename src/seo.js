import { withBasePath } from './config.js';

export function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function absoluteSiteUrl(config, sitePath) {
  if (!config.siteUrl) return '';
  const path = withBasePath(sitePath, config.basePath);
  return `${config.siteUrl}${path}`;
}

export function resolveSeoImageUrl(config, imagePath) {
  if (!imagePath) return '';
  if (/^https?:\/\//i.test(imagePath)) return imagePath;
  if (!config.siteUrl) return '';
  return absoluteSiteUrl(config, imagePath);
}

/**
 * Build a standards-compliant Sitemap 0.9 XML document.
 * `config.siteUrl` must be an absolute http(s) origin for valid sitemap output.
 * @param {Array<{ route: string, lastUpdated?: string }>} pages
 * @param {object} config
 */
export function buildSitemapXml(pages, config) {
  const urls = pages
    .map((page) => {
      const rawLoc = absoluteSiteUrl(config, page.route);
      const loc = rawLoc ? new URL(rawLoc).href : '';
      const lastmod = page.lastUpdated ? `<lastmod>${escapeXml(page.lastUpdated.slice(0, 10))}</lastmod>` : '';
      return `  <url><loc>${escapeXml(loc)}</loc>${lastmod}</url>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
