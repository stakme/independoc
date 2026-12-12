import fs from 'node:fs/promises';
import path from 'node:path';
import { normalizeBasePath, withBasePath } from './config.js';
import { scanHtmlStartTags } from './link-checker.js';
import { normalizeRoute } from './sidebar.js';

const isPublic = (page) => page.frontmatter.draft !== true;

// Routes already include locale and version. Keep the deployment prefix separate
// so that a local check can use a different basePath from the published build.
function publicRoutes({ pages, contextData, config, i18n }, { headingsOnly = false } = {}) {
  const routes = new Map();
  for (const page of pages) {
    if (!isPublic(page)) continue;
    const ids = new Set();
    for (const { tag, attrs } of scanHtmlStartTags(page.html)) {
      if (headingsOnly && !/^h[1-6]$/.test(tag)) continue;
      const id = attrs.get('id');
      if (id) ids.add(id);
    }
    routes.set(page.route, ids);
  }
  for (const { tagGroups, tagOutputs } of contextData) {
    const visible = tagGroups.filter((group) => group.pages.some(isPublic));
    if (!visible.length) continue;
    for (const group of visible) routes.set(group.route, new Set());
    const index = tagOutputs.find((entry) => entry.kind === 'tags-index');
    if (index) routes.set(index.route, new Set());
  }
  if (i18n.enabled && i18n.prefixDefaultLocale) routes.set('/', new Set());
  // Config validation rejects chains. Aliases also protect old bookmarks on
  // subsequent releases after the original document has moved.
  for (const [from, to] of Object.entries(config.redirects)) {
    if (routes.has(to)) routes.set(from, routes.get(to));
  }
  return routes;
}

async function readManifest(file) {
  const raw = await fs.readFile(file, 'utf8');
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error(`Invalid link manifest "${file}": expected JSON.`);
  }
  if (data?.version !== 1 || typeof data.basePath !== 'string' ||
      normalizeBasePath(data.basePath) !== data.basePath ||
      !data.pages || typeof data.pages !== 'object' || Array.isArray(data.pages)) {
    throw new Error(`Invalid link manifest "${file}": expected version 1, basePath and pages.`);
  }
  for (const [route, ids] of Object.entries(data.pages)) {
    if (normalizeRoute(route) !== route || !Array.isArray(ids) ||
        !ids.every((id) => typeof id === 'string' && id.length > 0)) {
      throw new Error(`Invalid link manifest entry for "${route}" in "${file}".`);
    }
  }
  return data;
}

export async function writeLinkManifest(file, result) {
  const routes = publicRoutes(result, { headingsOnly: true });
  const pages = Object.fromEntries([...routes.keys()].sort().map((route) => [route, [...routes.get(route)].sort()]));
  const data = { version: 1, basePath: result.config.basePath, pages };

  // Refuse to replace unrelated files. Stage next to the destination so a
  // failed write never truncates a previously published baseline.
  await fs.mkdir(path.dirname(file), { recursive: true });
  try {
    if (!(await fs.lstat(file)).isFile()) throw new Error(`Expected a regular manifest file: "${file}"`);
    await readManifest(file);
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  const tmp = await fs.mkdtemp(path.join(path.dirname(file), '.independoc-links-'));
  try {
    const staged = path.join(tmp, 'links.json');
    await fs.writeFile(staged, JSON.stringify(data, null, 2) + '\n');
    await fs.rename(staged, file);
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
}

export async function checkPublishedLinks(file, result) {
  const { basePath, pages } = await readManifest(file);
  // A manually retained <span id="..."> can still serve a former heading URL.
  const current = publicRoutes(result);
  const missing = [];
  for (const [route, ids] of Object.entries(pages)) {
    const url = withBasePath(route.split('/').map(encodeURIComponent).join('/'), basePath);
    const targets = current.get(route);
    if (!targets) {
      missing.push(url);
      continue;
    }
    for (const id of ids) {
      if (!targets.has(id)) missing.push(`${url}#${encodeURIComponent(id)}`);
    }
  }
  if (missing.length) {
    throw new Error(`Missing published links (${missing.length}):\n${missing.map((url) => '  - ' + url).join('\n')}`);
  }
}
