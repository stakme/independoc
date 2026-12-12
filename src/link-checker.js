import path from 'node:path';
import { normalizeRoute } from './sidebar.js';
import { withBasePath } from './config.js';
import { joinRoutePrefix, joinUrlPrefix } from './i18n.js';

const RAW_TEXT_TAGS = new Set(['script', 'style', 'textarea', 'title']);

/**
 * Structural element IDs emitted on every page by `src/template.js`.
 */
export const TEMPLATE_ELEMENT_IDS = Object.freeze([
  'nd-nav-drawer',
  'nd-menu-toggle',
  'nd-search-open',
  'nd-theme-toggle',
  'nd-sidebar',
  'nd-content',
  'nd-search-dialog',
  'nd-search-input',
  'nd-search-close',
  'nd-search-results',
]);

/**
 * Check if a URL is external (http/https/mailto/tel/protocol-relative).
 * @param {string} url
 * @returns {boolean}
 */
export function isExternalUrl(url) {
  return /^(?:https?:|mailto:|tel:|\/\/)/i.test(String(url || '').trim());
}

/**
 * Split a URL into `{ pathname, hash }`, stripping query string for route matching.
 * @param {string} url
 */
export function splitUrlParts(url) {
  const hashIdx = url.indexOf('#');
  const hash = hashIdx >= 0 ? url.slice(hashIdx + 1) : '';
  const withoutHash = hashIdx >= 0 ? url.slice(0, hashIdx) : url;
  const queryIdx = withoutHash.indexOf('?');
  const pathname = queryIdx >= 0 ? withoutHash.slice(0, queryIdx) : withoutHash;
  const query = queryIdx >= 0 ? withoutHash.slice(queryIdx) : '';
  return { pathname, query, hash };
}

/**
 * Decode common named and numeric HTML character references in attribute values.
 * @param {string} str
 * @returns {string}
 */
export function decodeHtmlEntities(str) {
  return String(str || '').replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (full, hex, dec, name) => {
    if (hex) {
      const cp = Number.parseInt(hex, 16);
      return Number.isFinite(cp) && cp <= 0x10ffff ? String.fromCodePoint(cp) : full;
    }
    if (dec) {
      const cp = Number.parseInt(dec, 10);
      return Number.isFinite(cp) && cp <= 0x10ffff ? String.fromCodePoint(cp) : full;
    }
    switch (name.toLowerCase()) {
      case 'amp':
        return '&';
      case 'lt':
        return '<';
      case 'gt':
        return '>';
      case 'quot':
        return '"';
      case 'apos':
        return "'";
      case 'nbsp':
        return '\u00a0';
      default:
        return full;
    }
  });
}

/**
 * Zero-dependency HTML start-tag scanner that skips HTML comments (`<!-- ... -->`)
 * and raw-text elements (`<script>`, `<style>`, `<textarea>`, `<title>`),
 * parsing exact attribute names with quoted, unquoted, or whitespace-padded `=` values.
 *
 * @param {string} html
 * @returns {Array<{ tag: string, attrs: Map<string, string>, start: number, end: number, selfClosing: boolean }>}
 */
export function scanHtmlStartTags(html) {
  const s = String(html || '');
  const len = s.length;
  const results = [];
  let i = 0;

  let foreignDepth = 0;

  while (i < len) {
    const lt = s.indexOf('<', i);
    if (lt === -1) break;
    i = lt;

    // Skip HTML comments: <!-- ... -->
    if (s.startsWith('<!--', i)) {
      const endComment = s.indexOf('-->', i + 4);
      i = endComment === -1 ? len : endComment + 3;
      continue;
    }

    // Skip declarations / processing instructions (<!DOCTYPE ...>, <?xml ...?>)
    if (s[i + 1] === '!' || s[i + 1] === '?') {
      const endDecl = s.indexOf('>', i + 2);
      i = endDecl === -1 ? len : endDecl + 1;
      continue;
    }

    // Closing tags (track leaving foreign SVG/MathML contexts)
    if (s[i + 1] === '/') {
      const endClose = s.indexOf('>', i + 2);
      const closeName = s
        .slice(i + 2, endClose === -1 ? len : endClose)
        .trim()
        .toLowerCase();
      if ((closeName === 'svg' || closeName === 'math') && foreignDepth > 0) {
        foreignDepth -= 1;
      }
      i = endClose === -1 ? len : endClose + 1;
      continue;
    }

    // Parse start tag name using HTML5 tag-name delimiters
    const start = i;
    let pos = i + 1;
    if (pos >= len || !/[A-Za-z]/.test(s[pos])) {
      i += 1;
      continue;
    }
    const nameStart = pos;
    while (pos < len && !/[\t\n\f\r />]/.test(s[pos])) pos++;
    const tag = s.slice(nameStart, pos).toLowerCase();

    // Parse attributes until unquoted `>`
    const attrs = new Map();
    let selfClosing = false;
    while (pos < len) {
      while (pos < len && /\s/.test(s[pos])) pos++;
      if (pos >= len) break;
      if (s[pos] === '>') {
        pos += 1;
        break;
      }
      if (s[pos] === '/' && s[pos + 1] === '>') {
        selfClosing = true;
        pos += 2;
        break;
      }

      // Attribute name
      const attrStart = pos;
      while (pos < len && !/[\s=/>"']/.test(s[pos])) pos++;
      if (pos === attrStart) {
        pos += 1;
        continue;
      }
      const attrName = s.slice(attrStart, pos).toLowerCase();

      while (pos < len && /\s/.test(s[pos])) pos++;
      let attrValue = '';
      if (s[pos] === '=') {
        pos += 1;
        while (pos < len && /\s/.test(s[pos])) pos++;
        if (s[pos] === '"' || s[pos] === "'") {
          const quote = s[pos++];
          const valStart = pos;
          const valEnd = s.indexOf(quote, pos);
          if (valEnd === -1) {
            attrValue = s.slice(valStart);
            pos = len;
          } else {
            attrValue = s.slice(valStart, valEnd);
            pos = valEnd + 1;
          }
        } else {
          const valStart = pos;
          while (pos < len && !/[\s>]/.test(s[pos])) pos++;
          attrValue = s.slice(valStart, pos);
        }
      }

      if (!attrs.has(attrName)) {
        attrs.set(attrName, decodeHtmlEntities(attrValue));
      }
    }

    results.push({ tag, attrs, start, end: pos, selfClosing });
    i = pos;

    if ((tag === 'svg' || tag === 'math') && !selfClosing) {
      foreignDepth += 1;
      continue;
    }

    // Skip HTML raw-text element bodies until matching closing tag.
    // Inside foreign SVG/MathML contexts, self-closing elements (e.g. `<title />`)
    // and SVG `<title>` do not enter HTML raw-text mode.
    const isHtmlRawText =
      RAW_TEXT_TAGS.has(tag) && !(foreignDepth > 0 && (selfClosing || tag === 'title'));
    if (isHtmlRawText) {
      const closeRe = new RegExp(`<\\/${tag}\\s*>`, 'i');
      const rest = s.slice(i);
      const closeMatch = closeRe.exec(rest);
      i = closeMatch ? i + closeMatch.index + closeMatch[0].length : len;
    }
  }

  return results;
}

/**
 * Extract all exact `id` attribute values present on real start tags in rendered HTML.
 * Ignores comments, raw-text elements, and non-matching attributes like `data-id`.
 * @param {string} html
 * @returns {Set<string>}
 */
export function extractHtmlIds(html) {
  const ids = new Set();
  for (const { attrs } of scanHtmlStartTags(html)) {
    const val = attrs.get('id');
    if (val && val.trim()) {
      ids.add(val.trim());
    }
  }
  return ids;
}

/**
 * Extract `<a href="...">` and `<img src="...">` links from real HTML start tags
 * (skipping HTML comments, raw-text elements, and auto-generated `.nd-anchor` self-links).
 * @param {string} html
 * @returns {Array<{ url: string, isImage: boolean }>}
 */
export function extractHtmlLinks(html) {
  const links = [];
  for (const { tag, attrs } of scanHtmlStartTags(html)) {
    if (tag === 'a') {
      const cls = attrs.get('class') || '';
      if (/(?:^|\s)nd-anchor(?:\s|$)/.test(cls)) continue;
      if (attrs.has('href')) {
        links.push({ url: attrs.get('href') || '', isImage: false });
      }
    } else if (tag === 'img') {
      if (attrs.has('src')) {
        links.push({ url: attrs.get('src') || '', isImage: true });
      }
    }
  }
  return links;
}

/**
 * Create a link resolver for a specific source document that rewrites relative `.md`
 * links and sibling asset paths to final site URLs (including `basePath`).
 *
 * @param {object} params
 * @param {object} params.currentDoc
 * @param {Map<string, object>} params.docByRelPath
 * @param {Map<string, object>} params.assetByRelPath
 * @param {string} params.basePath
 */
export function createLinkResolver({ currentDoc, docByRelPath, assetByRelPath, basePath, routePrefix = '/', contextPrefixes = ['/'] }) {
  const currentDirPosix = path.posix.dirname(currentDoc.relFromDocs);

  return function resolveLink(rawUrl, isImage) {
    if (!rawUrl || isExternalUrl(rawUrl) || rawUrl.startsWith('#')) {
      return rawUrl;
    }

    const { pathname, query, hash } = splitUrlParts(rawUrl);
    const suffix = `${query}${hash ? `#${hash}` : ''}`;
    const lookupPathname = decodePathForMatch(pathname);

    if (!pathname) {
      return suffix;
    }

    // Root-relative path. Inside an i18n/versioned build it is scoped to the
    // current context unless it already starts with another explicit context prefix.
    if (pathname.startsWith('/')) {
      const explicitOtherPrefix = (contextPrefixes || [])
        .filter((prefix) => prefix && prefix !== '/')
        .some((prefix) => pathname === prefix.slice(0, -1) || pathname.startsWith(prefix));
      const looksLikeFile = /\.[A-Za-z0-9]{1,12}$/.test(pathname);
      let contextAsset = false;
      if (looksLikeFile && !explicitOtherPrefix) {
        for (const asset of assetByRelPath.values()) {
          if (asset.logicalUrl === pathname || `/${asset.relFromDocs}` === pathname) {
            contextAsset = true;
            break;
          }
        }
      }
      const scoped = explicitOtherPrefix ? pathname : looksLikeFile && !contextAsset ? pathname : looksLikeFile ? joinUrlPrefix(routePrefix, pathname) : joinRoutePrefix(routePrefix, pathname);
      return withBasePath(scoped, basePath) + suffix;
    }

    // Resolve relative to current doc's source directory inside `docs/`
    const candidateRel = path.posix.normalize(
      currentDirPosix === '.' ? lookupPathname : path.posix.join(currentDirPosix, lookupPathname),
    );

    if (!isImage) {
      // Exact `.md` reference
      if (docByRelPath.has(candidateRel)) {
        return withBasePath(docByRelPath.get(candidateRel).route, basePath) + suffix;
      }
      // Extensionless `.md` reference (e.g. `./02-setup`)
      if (docByRelPath.has(`${candidateRel}.md`)) {
        return withBasePath(docByRelPath.get(`${candidateRel}.md`).route, basePath) + suffix;
      }
      // Directory index reference (e.g. `./guides/` -> `guides/index.md`)
      const trimmedDir = candidateRel.replace(/\/$/, '');
      if (docByRelPath.has(`${trimmedDir}/index.md`)) {
        return withBasePath(docByRelPath.get(`${trimmedDir}/index.md`).route, basePath) + suffix;
      }
    }

    // Sibling static asset inside `docs/`
    if (assetByRelPath.has(candidateRel)) {
      return withBasePath(encodePathForOutput(assetByRelPath.get(candidateRel).url), basePath) + suffix;
    }

    // Fallback: resolve relative to current page's route URL
    const resolvedFromRoute = path.posix.normalize(path.posix.join(currentDoc.route, lookupPathname));
    return withBasePath(resolvedFromRoute, basePath) + suffix;
  };
}

/**
 * Verify all internal links and heading/HTML anchors across rendered pages,
 * raw HTML links inside pages, and `config.nav` navigation links.
 *
 * @param {object} params
 * @param {Array<object>} params.pages
 * @param {Set<string>} params.assetUrls - site-root asset URLs (e.g. `/logo.svg`, `/404.html`)
 * @param {string} params.basePath
 * @param {Array<{ label?: string, href?: string }>} [params.nav=[]]
 * @returns {Array<{ source: string, link: string, reason: string }>}
 */
export function checkLinks({ pages, extraHtmlFiles = [], assetUrls, basePath, nav = [], redirects = {} }) {
  const pageByRoute = new Map();
  const pageByFileUrl = new Map();
  const navTargets = [];

  for (const page of pages) {
    const validIds = extractHtmlIds(page.checkHtml || page.html);
    for (const h of page.headings || []) {
      validIds.add(h.id);
    }
    for (const tid of TEMPLATE_ELEMENT_IDS) {
      validIds.add(tid);
    }
    const entry = { label: page.route, validIds, route: page.route };
    pageByRoute.set(page.route, entry);
    navTargets.push(entry);

    if (page.outRelPath) {
      const fileUrl = '/' + page.outRelPath.split(path.sep).join('/');
      pageByFileUrl.set(fileUrl, entry);
    }
  }

  for (const extra of extraHtmlFiles) {
    if (!extra || !extra.fileUrl) continue;
    const validIds = extractHtmlIds(extra.html || '');
    for (const tid of TEMPLATE_ELEMENT_IDS) {
      validIds.add(tid);
    }
    const entry = { label: extra.label || extra.fileUrl, validIds };
    pageByFileUrl.set(extra.fileUrl, entry);
    navTargets.push(entry);
  }

  const issues = [];

  function anchorValidationEntry(entry) {
    const targetRoute = entry?.route ? redirects[entry.route] : null;
    return (targetRoute && pageByRoute.get(targetRoute)) || entry;
  }

  function validateTarget({ source, rawLink, target, currentRoute, isImage }) {
    if (!target || isExternalUrl(target)) return;

    const { pathname, hash } = splitUrlParts(target);

    // Same-page query and/or anchor (`?tab=install`, `#section-id`)
    if (!pathname) {
      if (isImage) {
        issues.push({ source, link: rawLink, reason: 'Image asset expected, got the current page' });
      } else if (hash) {
        const decoded = safeDecode(hash);
        const ids = currentRoute ? pageByRoute.get(currentRoute)?.validIds : null;
        if (!ids || !isValidAnchor(ids, decoded)) {
          issues.push({
            source,
            link: rawLink,
            reason: `Anchor "#${decoded}" not found on current page (${currentRoute || source})`,
          });
        }
      }
      return;
    }

    // Strip basePath to obtain site-root path
    const rawSitePath = stripBasePath(pathname, basePath);
    const sitePath = rawSitePath === null ? null : decodePathForMatch(rawSitePath);
    if (sitePath === null) {
      issues.push({
        source,
        link: rawLink,
        reason: `Resolved URL "${target}" is outside configured basePath "${basePath}"`,
      });
      return;
    }

    // Direct link to generated page HTML file (e.g., `/setup/index.html`, `/index.html`, `/404.html`)
    const filePageEntry = pageByFileUrl.get(sitePath);
    // Images require an asset. Some generated pages (e.g. 404.html) are also listed in assetUrls.
    if (isImage) {
      if (filePageEntry || !assetUrls.has(sitePath)) {
        issues.push({ source, link: rawLink, reason: `Image asset not found: "${sitePath}"` });
      }
      return;
    }

    if (filePageEntry) {
      if (hash) {
        const decoded = safeDecode(hash);
        const anchorEntry = anchorValidationEntry(filePageEntry);
        if (!isValidAnchor(anchorEntry.validIds, decoded)) {
          issues.push({
            source,
            link: rawLink,
            reason: `Anchor "#${decoded}" not found on target page "${filePageEntry.label}"`,
          });
        }
      }
      return;
    }

    // Check downloadable static files
    if (assetUrls.has(sitePath)) {
      return;
    }

    let normRoute;
    try {
      normRoute = normalizeRoute(sitePath);
    } catch {
      issues.push({
        source,
        link: rawLink,
        reason: `Invalid internal link path: "${sitePath}"`,
      });
      return;
    }

    const targetEntry = pageByRoute.get(normRoute);
    if (!targetEntry) {
      issues.push({
        source,
        link: rawLink,
        reason: `Target page or asset not found: "${sitePath}"`,
      });
      return;
    }

    if (hash) {
      const decoded = safeDecode(hash);
      const anchorEntry = anchorValidationEntry(targetEntry);
      if (!isValidAnchor(anchorEntry.validIds, decoded)) {
        issues.push({
          source,
          link: rawLink,
          reason: `Anchor "#${decoded}" not found on target page "${normRoute}"`,
        });
      }
    }
  }

  for (const page of pages) {
    const checkedResolved = new Set();

    // 1. Markdown-authored links & images
    for (const link of page.links || []) {
      checkedResolved.add(`${link.isImage ? 'img' : 'a'}:${link.resolved}`);
      validateTarget({
        source: page.relFromDocs,
        rawLink: link.raw,
        target: link.resolved,
        currentRoute: page.route,
        isImage: link.isImage,
      });
    }

    // 2. Raw HTML <a> and <img> links validated against the exact browser-resolved URL
    for (const htmlLink of extractHtmlLinks(page.checkHtml || page.html)) {
      const rawUrl = htmlLink.url;
      if (!rawUrl || isExternalUrl(rawUrl)) continue;
      if (checkedResolved.has(`${htmlLink.isImage ? 'img' : 'a'}:${rawUrl}`)) continue;

      let resolved = rawUrl;
      if (!rawUrl.startsWith('#') && !rawUrl.startsWith('/')) {
        // Relative URL in raw HTML resolves against the current page's final URL (including basePath)
        const { pathname, hash } = splitUrlParts(rawUrl);
        const pageUrlWithBase = withBasePath(page.route, basePath);
        const relResolved = path.posix.normalize(path.posix.join(pageUrlWithBase, pathname));
        resolved = relResolved + (hash ? `#${hash}` : '');
      }
      // Note: root-relative raw HTML URLs (`/foo/`) are checked AS EMITTED without fabricating basePath

      validateTarget({
        source: page.relFromDocs,
        rawLink: rawUrl,
        target: resolved,
        currentRoute: page.route,
        isImage: htmlLink.isImage,
      });
    }
  }

  // 3. Configured navbar links (`config.nav`)
  for (const item of nav || []) {
    if (!item || !item.href || isExternalUrl(item.href)) continue;

    // Fragment-only nav links (e.g., `#nd-content`) are rendered on every page (including 404.html)
    if (item.href.startsWith('#')) {
      const decoded = safeDecode(item.href.slice(1));
      const missingTarget = navTargets.find((entry) => !isValidAnchor(entry.validIds, decoded));
      if (missingTarget) {
        issues.push({
          source: 'config.nav',
          link: item.href,
          reason: `Anchor "#${decoded}" not found on page "${missingTarget.label}"`,
        });
      }
      continue;
    }

    const resolved = withBasePath(item.href, basePath);
    validateTarget({
      source: 'config.nav',
      rawLink: item.href,
      target: resolved,
      currentRoute: null,
      isImage: false,
    });
  }

  return issues;
}

function isValidAnchor(validIds, decoded) {
  return validIds.has(decoded) || decoded.toLowerCase() === 'top';
}

function stripBasePath(pathname, basePath) {
  if (basePath === '/') {
    return pathname.startsWith('/') ? pathname : `/${pathname}`;
  }
  const baseNoTrailing = basePath.slice(0, -1);
  if (pathname === baseNoTrailing || pathname === basePath) return '/';
  if (pathname.startsWith(basePath)) {
    return '/' + pathname.slice(basePath.length);
  }
  return null;
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function decodePathForMatch(value) {
  return String(value)
    .split(/(%2f|%5c)/i)
    .map((part) => (/^%(?:2f|5c)$/i.test(part) ? part : safeDecode(part)))
    .join('');
}

function encodePathForOutput(value) {
  return encodeURI(value).replace(/#/g, '%23').replace(/\?/g, '%3F');
}
