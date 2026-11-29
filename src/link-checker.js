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
 * Verify all internal links and heading anchors across rendered pages.
 *
 * @param {object} params
 * @param {Array<object>} params.pages
 * @param {Set<string>} params.assetUrls - site-root asset URLs (e.g. `/logo.svg`, `/guides/diagram.png`)
 * @param {string} params.basePath
 * @returns {Array<{ source: string, link: string, reason: string }>}
 */
export function checkLinks({ pages, assetUrls, basePath }) {
  const pageByRoute = new Map();
  for (const page of pages) {
    const headingIds = new Set(page.headings.map((h) => h.id));
    pageByRoute.set(page.route, { page, headingIds });
  }

  const issues = [];

  for (const page of pages) {
    for (const link of page.links) {
      const target = link.resolved;
      if (!target || isExternalUrl(target)) continue;

      const { pathname, hash } = splitUrlParts(target);

      // Same-page anchor (`#section-id`)
      if (!pathname && hash) {
        const decoded = safeDecode(hash);
        const ids = pageByRoute.get(page.route)?.headingIds;
        if (!ids || !ids.has(decoded)) {
          issues.push({
            source: page.relFromDocs,
            link: link.raw,
            reason: `Anchor "#${decoded}" not found on current page (${page.route})`,
          });
        }
        continue;
      }

      // Strip basePath to obtain site-root path
      const sitePath = stripBasePath(pathname, basePath);
      if (sitePath === null) {
        issues.push({
          source: page.relFromDocs,
          link: link.raw,
          reason: `Resolved URL "${target}" is outside configured basePath "${basePath}"`,
        });
        continue;
      }

      // Check asset match first (for images or downloadable files)
      if (assetUrls.has(sitePath)) {
        continue;
      }

      const normRoute = normalizeRoute(sitePath);
      const targetEntry = pageByRoute.get(normRoute);
      if (!targetEntry) {
        issues.push({
          source: page.relFromDocs,
          link: link.raw,
          reason: link.isImage
            ? `Image asset not found: "${sitePath}"`
            : `Target page or asset not found: "${sitePath}"`,
        });
        continue;
      }

      if (hash) {
        const decoded = safeDecode(hash);
        if (!targetEntry.headingIds.has(decoded)) {
          issues.push({
            source: page.relFromDocs,
            link: link.raw,
            reason: `Anchor "#${decoded}" not found on target page "${normRoute}"`,
          });
        }
      }
    }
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
