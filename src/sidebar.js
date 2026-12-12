import fs from 'node:fs/promises';
import path from 'node:path';
import { parseFrontmatter } from './frontmatter.js';
import { joinRoutePrefix, joinUrlPrefix } from './i18n.js';

/**
 * Strip leading numeric order prefix (e.g., `01-getting-started` -> `{ order: 1, name: 'getting-started' }`).
 * @param {string} rawName
 * @returns {{ order: number | null, name: string }}
 */
export function parseOrderPrefix(rawName) {
  const m = rawName.match(/^(\d+)[-_](.+)$/);
  if (m) {
    return { order: Number(m[1]), name: m[2] };
  }
  return { order: null, name: rawName };
}

/**
 * Convert a slug/filename into a human-friendly title fallback.
 * @param {string} slug
 * @returns {string}
 */
export function humanizeSlug(slug) {
  return String(slug)
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
}

/**
 * Extract the first H1 heading from raw Markdown body if present.
 * @param {string} content
 * @returns {string | null}
 */
function extractFirstH1(content) {
  let inFence = false;
  for (const line of content.split('\n')) {
    if (/^ {0,3}(`{3,}|~{3,})/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = line.match(/^ {0,3}#\s+(.*?)\s*#*\s*$/);
    if (m) return m[1].trim();
  }
  return null;
}

/**
 * Normalize a route path so it always starts and ends with `/`,
 * collapsing consecutive slashes and rejecting `.` / `..` segments.
 * @param {string} route
 * @returns {string}
 */
export function normalizeRoute(route) {
  const segments = String(route || '/')
    .replace(/\\/g, '/')
    .split('/')
    .filter((seg) => seg.length > 0);

  for (const seg of segments) {
    if (seg === '.' || seg === '..') {
      throw new Error(`Invalid route segment "${seg}" in route "${route}".`);
    }
  }

  return segments.length > 0 ? `/${segments.join('/')}/` : '/';
}

/**
 * Convert a normalized route (e.g. `/guides/deploy/`) to an output HTML path relative to outDir.
 * @param {string} route
 * @returns {string}
 */
export function routeToOutputRelPath(route) {
  const norm = normalizeRoute(route);
  if (norm === '/') return 'index.html';
  return path.join(...norm.slice(1, -1).split('/'), 'index.html');
}

function compareEntries(a, b) {
  // Index page always comes first inside its directory
  if (a.isIndex !== b.isIndex) return a.isIndex ? -1 : 1;
  const posA = a.position ?? Number.POSITIVE_INFINITY;
  const posB = b.position ?? Number.POSITIVE_INFINITY;
  if (posA !== posB) return posA - posB;
  return a.sortKey.localeCompare(b.sortKey, undefined, { numeric: true, sensitivity: 'base' });
}

/**
 * Discover all Markdown docs and static sibling assets under docsDir,
 * returning structured doc descriptors, non-markdown asset files, and sidebar tree.
 * @param {string} docsDirAbs
 * @param {object} [options]
 * @param {boolean} [options.includeDrafts=false]
 */
export async function discoverDocs(docsDirAbs, { includeDrafts = false, routePrefix = '/', contextKey = '', locale = null, version = null } = {}) {
  const docs = [];
  const assets = [];

  async function scanDir(dirAbs, urlSegments) {
    let dirEntries;
    try {
      dirEntries = await fs.readdir(dirAbs, { withFileTypes: true });
    } catch (err) {
      if (err.code === 'ENOENT') return [];
      throw err;
    }

    const items = [];

    for (const entry of dirEntries) {
      if (entry.name.startsWith('.')) continue;

      const absPath = path.join(dirAbs, entry.name);
      const relFromDocs = path.relative(docsDirAbs, absPath).split(path.sep).join('/');

      if (entry.isDirectory()) {
        if (entry.name.startsWith('_')) continue;
        const { order: prefixOrder, name: cleanDirName } = parseOrderPrefix(entry.name);

        let categoryMeta = {};
        const catPath = path.join(absPath, '_category.json');
        try {
          const rawCat = await fs.readFile(catPath, 'utf8');
          categoryMeta = JSON.parse(rawCat);
        } catch (err) {
          if (err.code !== 'ENOENT') {
            throw new Error(`Failed to parse ${catPath}: ${err.message}`);
          }
        }

        const childItems = await scanDir(absPath, [...urlSegments, cleanDirName]);
        if (childItems.length === 0) continue;

        const indexChild = childItems.find((c) => c.type === 'doc' && c.isIndex);
        const nonIndexChildren = childItems.filter((c) => !(c.type === 'doc' && c.isIndex));

        items.push({
          type: 'category',
          label: categoryMeta.label || (indexChild ? indexChild.label : humanizeSlug(cleanDirName)),
          href: indexChild ? indexChild.route : null,
          collapsed: Boolean(categoryMeta.collapsed ?? false),
          position: categoryMeta.position ?? prefixOrder,
          hasCollapsedMeta: Object.hasOwn(categoryMeta, 'collapsed'),
          hasPositionMeta: Object.hasOwn(categoryMeta, 'position'),
          isIndex: false,
          sortKey: entry.name,
          dirRel: relFromDocs,
          items: nonIndexChildren,
        });
        continue;
      }

      if (!entry.isFile()) continue;
      if (entry.name === '_category.json') continue;

      if (!entry.name.toLowerCase().endsWith('.md')) {
        // Non-markdown sibling asset (images, diagrams, PDFs, etc.)
        const logicalUrl = normalizeAssetUrl(urlSegments, entry.name);
        const assetUrl = joinUrlPrefix(routePrefix, logicalUrl);
        assets.push({
          absPath,
          relFromDocs,
          logicalUrl,
          outRelPath: assetUrl.slice(1), // relative to outDir
          url: assetUrl,
        });
        continue;
      }

      const raw = await fs.readFile(absPath, 'utf8');
      const { data: frontmatter, content } = parseFrontmatter(raw);

      if (frontmatter.draft === true && !includeDrafts) {
        continue;
      }

      const baseNoExt = entry.name.slice(0, -3);
      const isIndex = baseNoExt.toLowerCase() === 'index' || baseNoExt.toLowerCase() === 'readme';
      const { order: prefixOrder, name: cleanName } = parseOrderPrefix(baseNoExt);

      let logicalRoute;
      if (typeof frontmatter.slug === 'string' && frontmatter.slug.trim()) {
        const slugVal = frontmatter.slug.trim();
        if (slugVal.startsWith('/')) {
          logicalRoute = normalizeRoute(slugVal);
        } else {
          logicalRoute = normalizeRoute([...urlSegments, slugVal].join('/'));
        }
      } else if (isIndex) {
        logicalRoute = normalizeRoute(urlSegments.join('/'));
      } else {
        logicalRoute = normalizeRoute([...urlSegments, cleanName].join('/'));
      }
      const route = joinRoutePrefix(routePrefix, logicalRoute);

      const h1 = extractFirstH1(content);
      const title =
        (typeof frontmatter.title === 'string' && frontmatter.title.trim()) ||
        h1 ||
        (isIndex && urlSegments.length === 0 ? 'Home' : humanizeSlug(isIndex ? urlSegments.at(-1) : cleanName));

      const sidebarLabel =
        (typeof frontmatter.sidebar_label === 'string' && frontmatter.sidebar_label.trim()) || title;

      const position =
        typeof frontmatter.sidebar_position === 'number'
          ? frontmatter.sidebar_position
          : prefixOrder;

      const doc = {
        absPath,
        relFromDocs,
        route,
        logicalRoute,
        contextKey,
        locale,
        version,
        outRelPath: routeToOutputRelPath(route),
        title,
        sidebarLabel,
        description: typeof frontmatter.description === 'string' ? frontmatter.description.trim() : '',
        tags: Array.isArray(frontmatter.tags) ? frontmatter.tags.map(String) : [],
        frontmatter,
        content,
        isIndex,
        position,
        sortKey: entry.name,
        urlSegments,
      };

      docs.push(doc);

      if (frontmatter.sidebar_hidden !== true) {
        items.push({
          type: 'doc',
          label: sidebarLabel,
          route,
          isIndex,
          position,
          sortKey: entry.name,
          doc,
        });
      }
    }

    items.sort(compareEntries);
    return items;
  }

  const sidebar = await scanDir(docsDirAbs, []);

  // Verify no duplicate routes or output file paths
  const seenRoutes = new Map();
  const seenOutPaths = new Map();
  for (const doc of docs) {
    if (seenRoutes.has(doc.route)) {
      throw new Error(
        `Duplicate route "${doc.route}" produced by "${seenRoutes.get(doc.route)}" and "${doc.relFromDocs}".`,
      );
    }
    const normOut = path.posix.normalize(doc.outRelPath.split(path.sep).join('/'));
    if (seenOutPaths.has(normOut)) {
      throw new Error(
        `Duplicate output path "${normOut}" produced by "${seenOutPaths.get(normOut)}" and "${doc.relFromDocs}".`,
      );
    }
    seenRoutes.set(doc.route, doc.relFromDocs);
    seenOutPaths.set(normOut, doc.relFromDocs);
  }

  annotateBreadcrumbs(sidebar, docs);
  const navMap = computeNavMap(docs, sidebar);

  return { docs, assets, sidebar, navMap };
}

/**
 * Compute linear sidebar order for Prev / Next links.
 * @param {Array<object>} docs
 * @param {Array<object>} sidebar
 */
export function computeNavMap(docs, sidebar) {
  const flatOrder = [];
  const seen = new Set();
  function flatten(nodes) {
    for (const node of nodes) {
      if (node.type === 'doc') {
        if (!seen.has(node.doc.route)) {
          seen.add(node.doc.route);
          flatOrder.push(node.doc);
        }
      } else if (node.type === 'category') {
        if (node.href) {
          const catDoc = docs.find((d) => d.route === node.href);
          if (catDoc && !seen.has(catDoc.route)) {
            seen.add(catDoc.route);
            flatOrder.push(catDoc);
          }
        }
        flatten(node.items);
      }
    }
  }
  flatten(sidebar);
  for (const doc of docs) {
    if (!seen.has(doc.route) && !doc.excludeFromNav) {
      seen.add(doc.route);
      flatOrder.push(doc);
    }
  }

  const navMap = new Map();
  for (let i = 0; i < flatOrder.length; i++) {
    navMap.set(flatOrder[i].route, {
      prev: i > 0 ? { title: flatOrder[i - 1].sidebarLabel, route: flatOrder[i - 1].route } : null,
      next:
        i < flatOrder.length - 1
          ? { title: flatOrder[i + 1].sidebarLabel, route: flatOrder[i + 1].route }
          : null,
    });
  }
  return navMap;
}

export function annotateBreadcrumbs(sidebar, docs) {
  const byRoute = new Map();
  function walk(nodes, trail) {
    for (const node of nodes) {
      if (node.type === 'doc') {
        byRoute.set(node.route, [...trail, { label: node.label, route: node.route }]);
      } else if (node.type === 'category') {
        const nextTrail = [...trail, { label: node.label, route: node.href || null }];
        if (node.href) byRoute.set(node.href, nextTrail);
        walk(node.items || [], nextTrail);
      }
    }
  }
  walk(sidebar, []);
  for (const doc of docs) {
    doc.breadcrumbs = byRoute.get(doc.route) || [{ label: doc.sidebarLabel, route: doc.route }];
  }
}

function normalizeAssetUrl(urlSegments, fileName) {
  return '/' + [...urlSegments, fileName].join('/');
}
