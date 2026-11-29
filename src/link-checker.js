import path from 'node:path';
import { normalizeRoute } from './sidebar.js';
import { withBasePath } from './config.js';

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
  return { pathname, hash };
}

/**
 * Extract all `id="..."` / `id='...'` attribute values present in rendered HTML.
 * Recognizes both Markdown-generated heading IDs and manually authored HTML IDs.
 * @param {string} html
 * @returns {Set<string>}
 */
export function extractHtmlIds(html) {
  const ids = new Set();
  const re = /\bid=(?:"([^"]+)"|'([^']+)')/gi;
  let m;
  while ((m = re.exec(String(html || ''))) !== null) {
    const val = (m[1] ?? m[2] ?? '').trim();
    if (val) ids.add(val);
  }
  return ids;
}

/**
 * Extract `<a href="...">` and `<img src="...">` links from rendered HTML
 * (excluding auto-generated `.nd-anchor` self-links).
 * @param {string} html
 * @returns {Array<{ url: string, isImage: boolean }>}
 */
export function extractHtmlLinks(html) {
  const links = [];
  const source = String(html || '');

  const anchorRe = /<a\b([^>]*)>/gi;
  let m;
  while ((m = anchorRe.exec(source)) !== null) {
    const attrs = m[1];
    if (/\bclass=(?:"[^"]*\bnd-anchor\b[^"]*"|'[^']*\bnd-anchor\b[^']*')/i.test(attrs)) {
      continue;
    }
    const hrefMatch = attrs.match(/\bhref=(?:"([^"]*)"|'([^']*)')/i);
    if (hrefMatch) {
      links.push({ url: hrefMatch[1] ?? hrefMatch[2] ?? '', isImage: false });
    }
  }

  const imgRe = /<img\b([^>]*)>/gi;
  while ((m = imgRe.exec(source)) !== null) {
    const attrs = m[1];
    const srcMatch = attrs.match(/\bsrc=(?:"([^"]*)"|'([^']*)')/i);
    if (srcMatch) {
      links.push({ url: srcMatch[1] ?? srcMatch[2] ?? '', isImage: true });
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
export function createLinkResolver({ currentDoc, docByRelPath, assetByRelPath, basePath }) {
  const currentDirPosix = path.posix.dirname(currentDoc.relFromDocs);

  return function resolveLink(rawUrl, isImage) {
    if (!rawUrl || isExternalUrl(rawUrl) || rawUrl.startsWith('#')) {
      return rawUrl;
    }

    const { pathname, hash } = splitUrlParts(rawUrl);
    const suffix = hash ? `#${hash}` : '';

    // Root-relative path (`/getting-started/` or `/images/logo.png`)
    if (pathname.startsWith('/')) {
      return withBasePath(pathname, basePath) + suffix;
    }

    // Resolve relative to current doc's source directory inside `docs/`
    const candidateRel = path.posix.normalize(
      currentDirPosix === '.' ? pathname : path.posix.join(currentDirPosix, pathname),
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
      return withBasePath(assetByRelPath.get(candidateRel).url, basePath) + suffix;
    }

    // Fallback: resolve relative to current page's route URL
    const resolvedFromRoute = path.posix.normalize(path.posix.join(currentDoc.route, pathname));
    return withBasePath(resolvedFromRoute, basePath) + suffix;
  };
}

/**
 * Verify all internal links and heading/HTML anchors across rendered pages,
 * raw HTML links inside pages, and `config.nav` navigation links.
 *
 * @param {object} params
 * @param {Array<object>} params.pages
 * @param {Set<string>} params.assetUrls - site-root asset URLs (e.g. `/logo.svg`, `/guides/diagram.png`)
 * @param {string} params.basePath
 * @param {Array<{ label?: string, href?: string }>} [params.nav=[]]
 * @returns {Array<{ source: string, link: string, reason: string }>}
 */
export function checkLinks({ pages, assetUrls, basePath, nav = [] }) {
  const pageByRoute = new Map();
  for (const page of pages) {
    const validIds = extractHtmlIds(page.html);
    for (const h of page.headings || []) {
      validIds.add(h.id);
    }
    pageByRoute.set(page.route, { page, validIds });
  }

  const issues = [];

  function validateTarget({ source, rawLink, target, currentRoute, isImage }) {
    if (!target || isExternalUrl(target)) return;

    const { pathname, hash } = splitUrlParts(target);

    // Same-page anchor (`#section-id`)
    if (!pathname && hash) {
      const decoded = safeDecode(hash);
      const ids = currentRoute ? pageByRoute.get(currentRoute)?.validIds : null;
      if (!ids || !ids.has(decoded)) {
        issues.push({
          source,
          link: rawLink,
          reason: `Anchor "#${decoded}" not found on current page (${currentRoute || source})`,
        });
      }
      return;
    }

    // Strip basePath to obtain site-root path
    const sitePath = stripBasePath(pathname, basePath);
    if (sitePath === null) {
      issues.push({
        source,
        link: rawLink,
        reason: `Resolved URL "${target}" is outside configured basePath "${basePath}"`,
      });
      return;
    }

    // Check asset match first (for images or downloadable files)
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
        reason: isImage
          ? `Image asset not found: "${sitePath}"`
          : `Target page or asset not found: "${sitePath}"`,
      });
      return;
    }

    if (hash) {
      const decoded = safeDecode(hash);
      if (!targetEntry.validIds.has(decoded)) {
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

    // 2. Raw HTML <a> and <img> links not already checked via Markdown
    for (const htmlLink of extractHtmlLinks(page.html)) {
      const rawUrl = htmlLink.url;
      if (!rawUrl || isExternalUrl(rawUrl)) continue;
      if (checkedResolved.has(`${htmlLink.isImage ? 'img' : 'a'}:${rawUrl}`)) continue;

      let resolved = rawUrl;
      if (!rawUrl.startsWith('#') && !rawUrl.startsWith('/')) {
        const { pathname, hash } = splitUrlParts(rawUrl);
        const relResolved = path.posix.normalize(path.posix.join(page.route, pathname));
        resolved = withBasePath(relResolved, basePath) + (hash ? `#${hash}` : '');
      } else if (rawUrl.startsWith('/')) {
        // Raw HTML root-relative href may already include basePath or be site-root
        resolved =
          basePath !== '/' && !rawUrl.startsWith(basePath)
            ? withBasePath(rawUrl, basePath)
            : rawUrl;
      }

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
