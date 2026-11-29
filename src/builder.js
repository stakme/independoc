import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.js';
import { discoverDocs } from './sidebar.js';
import { renderMarkdown } from './markdown.js';
import { createLinkResolver, checkLinks } from './link-checker.js';
import { buildSearchIndex } from './search.js';
import { renderPage, render404Page } from './template.js';

const CLIENT_DIR = fileURLToPath(new URL('./client', import.meta.url));
const BUILTIN_CLIENT_ASSETS = ['theme.css', 'site.js', 'components.js'];

/**
 * Ensure `targetAbs` stays strictly inside `rootAbs` (prevents path traversal).
 * @param {string} rootAbs
 * @param {string} targetAbs
 */
export function assertWithinDir(rootAbs, targetAbs) {
  const resolvedRoot = path.resolve(rootAbs);
  const resolvedTarget = path.resolve(targetAbs);
  if (
    resolvedTarget !== resolvedRoot &&
    !resolvedTarget.startsWith(resolvedRoot + path.sep)
  ) {
    throw new Error(`Refusing to write outside output directory: "${resolvedTarget}"`);
  }
}

/**
 * Resolve the real path of `targetPath`, falling back to the nearest existing ancestor
 * so symlinked non-existent output paths are also detected accurately.
 * @param {string} targetPath
 * @returns {Promise<string>}
 */
async function resolveRealPathBestEffort(targetPath) {
  const abs = path.resolve(targetPath);
  const tail = [];
  let cur = abs;
  while (true) {
    try {
      const real = await fs.realpath(cur);
      return tail.length > 0 ? path.join(real, ...tail.reverse()) : real;
    } catch (err) {
      if (err.code !== 'ENOENT' && err.code !== 'ENOTDIR') {
        return abs;
      }
      const parent = path.dirname(cur);
      if (parent === cur) return abs;
      tail.push(path.basename(cur));
      cur = parent;
    }
  }
}

function isSameOrParentPath(parentAbs, childAbs) {
  const p = path.resolve(parentAbs);
  const c = path.resolve(childAbs);
  return p === c || c.startsWith(p + path.sep);
}

/**
 * Ensure `outDirAbs` cannot destroy the project root, docsDir, staticDir, config file,
 * or filesystem root when cleaned before writing.
 * @param {object} config
 */
export async function assertSafeOutDir(config) {
  const outAbs = path.resolve(config.outDirAbs);
  const outReal = await resolveRealPathBestEffort(outAbs);

  // Refuse filesystem root
  if (outAbs === path.parse(outAbs).root || outReal === path.parse(outReal).root) {
    throw new Error(`Refusing to use filesystem root as output directory: "${outAbs}"`);
  }

  const protectedTargets = [
    { label: 'project root', target: config.cwd },
    { label: 'docsDir', target: config.docsDirAbs },
    { label: 'staticDir', target: config.staticDirAbs },
    ...(config.configPath ? [{ label: 'config file', target: config.configPath }] : []),
  ];

  for (const { label, target } of protectedTargets) {
    const targetAbs = path.resolve(target);
    const targetReal = await resolveRealPathBestEffort(targetAbs);

    // Reject if outDir equals or contains a protected path (deleting outDir would wipe it)
    if (isSameOrParentPath(outAbs, targetAbs) || isSameOrParentPath(outReal, targetReal)) {
      throw new Error(
        `Refusing to use output directory "${outAbs}" because it overlaps or contains ${label} ("${targetAbs}").`,
      );
    }

    // Also reject placing outDir inside docsDir or staticDir (recursive self-ingestion)
    if (
      (label === 'docsDir' || label === 'staticDir') &&
      (isSameOrParentPath(targetAbs, outAbs) || isSameOrParentPath(targetReal, outReal))
    ) {
      throw new Error(
        `Refusing to place output directory "${outAbs}" inside ${label} ("${targetAbs}").`,
      );
    }
  }
}

/**
 * Validate a list of output manifest entries (`{ outRelPath, source }`) for both
 * exact file-vs-file collisions and file-vs-directory prefix collisions.
 * @param {Array<{ outRelPath: string, source: string }>} entries
 */
export function assertNoOutputCollisions(entries) {
  const fileMap = new Map();
  const dirMap = new Map();
  const collisionKey = (value) => value.normalize('NFC').toLowerCase();

  for (const entry of entries) {
    const norm = path.posix.normalize(entry.outRelPath.replace(/\\/g, '/').replace(/^\/+/, ''));
    const normKey = collisionKey(norm);

    if (fileMap.has(normKey)) {
      throw new Error(
        `Output path collision on "${norm}" between ${fileMap.get(normKey)} and ${entry.source}.`,
      );
    }
    if (dirMap.has(normKey)) {
      throw new Error(
        `Output path collision: file "${norm}" (${entry.source}) conflicts with directory needed by ${dirMap.get(normKey)}.`,
      );
    }

    // Check every ancestor directory of this file against existing files
    const parts = norm.split('/');
    for (let i = 1; i < parts.length; i++) {
      const ancestor = parts.slice(0, i).join('/');
      const ancestorKey = collisionKey(ancestor);
      if (fileMap.has(ancestorKey)) {
        throw new Error(
          `Output path collision: directory "${ancestor}" needed by "${norm}" (${entry.source}) conflicts with file ${fileMap.get(ancestorKey)}.`,
        );
      }
      if (!dirMap.has(ancestorKey)) {
        dirMap.set(ancestorKey, `"${norm}" (${entry.source})`);
      }
    }

    fileMap.set(normKey, entry.source);
  }
}
async function listStaticFiles(staticDirAbs) {
  const results = [];
  async function walk(dirAbs) {
    let entries;
    try {
      entries = await fs.readdir(dirAbs, { withFileTypes: true });
    } catch (err) {
      if (err.code === 'ENOENT') return;
      throw err;
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const abs = path.join(dirAbs, entry.name);
      if (entry.isDirectory()) {
        await walk(abs);
      } else if (entry.isFile()) {
        const rel = path.relative(staticDirAbs, abs).split(path.sep).join('/');
        results.push({ absPath: abs, outRelPath: rel, url: `/${rel}` });
      }
    }
  }
  await walk(staticDirAbs);
  return results;
}

/**
 * Compile and validate documentation without necessarily writing to disk (`write: false` for `check`).
 * @param {object} [options]
 * @param {string} [options.cwd]
 * @param {string} [options.configPath]
 * @param {object} [options.overrides]
 * @param {boolean} [options.devMode=false]
 * @param {boolean} [options.write=true]
 */
export async function buildSite(options = {}) {
  const { cwd, configPath, overrides, devMode = false, write = true } = options;
  const startTime = performance.now();

  const config = await loadConfig({ cwd, configPath, overrides });
  if (write) {
    await assertSafeOutDir(config);
  }

  const { docs, assets: docAssets, sidebar, navMap } = await discoverDocs(config.docsDirAbs, {
    includeDrafts: config.includeDrafts,
  });

  if (docs.length === 0) {
    throw new Error(`No Markdown documents found in "${config.docsDirAbs}".`);
  }

  const staticAssets = await listStaticFiles(config.staticDirAbs);

  // Build and validate unified output manifest BEFORE writing anything
  const manifest = [
    ...BUILTIN_CLIENT_ASSETS.map((f) => ({
      outRelPath: `assets/${f}`,
      source: `built-in asset "assets/${f}"`,
    })),
    { outRelPath: 'search-index.json', source: 'generated search index' },
    { outRelPath: '404.html', source: 'generated 404 page' },
    ...staticAssets.map((a) => ({
      outRelPath: a.outRelPath,
      source: `static asset "${a.outRelPath}"`,
    })),
    ...docAssets.map((a) => ({
      outRelPath: a.outRelPath,
      source: `docs asset "${a.relFromDocs}"`,
    })),
    ...docs.map((d) => ({
      outRelPath: d.outRelPath,
      source: `doc page "${d.relFromDocs}"`,
    })),
  ];
  assertNoOutputCollisions(manifest);

  const docByRelPath = new Map(docs.map((d) => [d.relFromDocs, d]));
  const assetByRelPath = new Map(docAssets.map((a) => [a.relFromDocs, a]));

  const renderedPages = docs.map((doc) => {
    const resolveLink = createLinkResolver({
      currentDoc: doc,
      docByRelPath,
      assetByRelPath,
      basePath: config.basePath,
    });
    const rendered = renderMarkdown(doc.content, { resolveLink });
    return {
      ...doc,
      ...rendered,
    };
  });

  // Collect known asset URLs for link checking
  const assetUrls = new Set([
    ...BUILTIN_CLIENT_ASSETS.map((f) => `/assets/${f}`),
    '/search-index.json',
    ...docAssets.map((a) => a.url),
    ...staticAssets.map((a) => a.url),
  ]);

  const html404 = render404Page({ config, sidebar, devMode });

  const brokenLinks = checkLinks({
    pages: renderedPages,
    extraHtmlFiles: [{ fileUrl: '/404.html', label: '/404.html', html: html404 }],
    assetUrls,
    basePath: config.basePath,
    nav: config.nav,
  });

  if (!renderedPages.some((page) => page.route === '/')) {
    brokenLinks.push({
      source: 'site',
      link: '/',
      reason: 'No generated page serves the site root required by the shared home links',
    });
  }

  if (brokenLinks.length > 0 && config.onBrokenLinks !== 'ignore') {
    const summary = brokenLinks
      .map((b) => `  - [${b.source}] "${b.link}": ${b.reason}`)
      .join('\n');
    if (config.onBrokenLinks === 'error') {
      throw new Error(`Broken links detected (${brokenLinks.length}):\n${summary}`);
    }
    console.warn(`Warning: Broken links detected (${brokenLinks.length}):\n${summary}`);
  }

  if (write) {
    // Stage into a sibling temporary directory first, then swap cleanly so failed builds
    // never leave a broken or deleted output directory.
    const parentDir = path.dirname(config.outDirAbs);
    await fs.mkdir(parentDir, { recursive: true });
    const stageDir = await fs.mkdtemp(path.join(parentDir, '.nulldepdoc-stage-'));
    let backupDir = null;

    try {
      // 1. Copy built-in client assets
      const assetsOutDir = path.join(stageDir, 'assets');
      await fs.mkdir(assetsOutDir, { recursive: true });
      for (const fileName of BUILTIN_CLIENT_ASSETS) {
        await fs.copyFile(path.join(CLIENT_DIR, fileName), path.join(assetsOutDir, fileName));
      }

      // 2. Copy static/ directory files and sibling docs/ assets
      for (const asset of [...staticAssets, ...docAssets]) {
        const destAbs = path.join(stageDir, asset.outRelPath);
        assertWithinDir(stageDir, destAbs);
        await fs.mkdir(path.dirname(destAbs), { recursive: true });
        await fs.copyFile(asset.absPath, destAbs);
      }

      // 3. Write search-index.json
      const searchIndex = buildSearchIndex(renderedPages);
      await fs.writeFile(
        path.join(stageDir, 'search-index.json'),
        JSON.stringify(searchIndex),
        'utf8',
      );

      // 4. Write rendered HTML pages
      for (const page of renderedPages) {
        const destAbs = path.join(stageDir, page.outRelPath);
        assertWithinDir(stageDir, destAbs);
        await fs.mkdir(path.dirname(destAbs), { recursive: true });
        const html = renderPage({
          page,
          config,
          sidebar,
          nav: navMap.get(page.route) || null,
          devMode,
        });
        await fs.writeFile(destAbs, html, 'utf8');
      }

      // 5. Write 404.html
      await fs.writeFile(path.join(stageDir, '404.html'), html404, 'utf8');

      // 6. Restore normal umask-applied directory permissions on stageDir (mkdtemp uses 0700)
      if (process.platform !== 'win32') {
        const defaultDirMode = (await fs.stat(assetsOutDir)).mode & 0o777;
        await fs.chmod(stageDir, defaultDirMode);
      }

      // 7. Swap stageDir into config.outDirAbs
      let hadExisting = false;
      try {
        const outStat = await fs.lstat(config.outDirAbs);
        if (!outStat.isDirectory()) {
          throw new Error(
            `Refusing to replace output path "${config.outDirAbs}" because it exists and is not a directory.`,
          );
        }
        hadExisting = true;
      } catch (err) {
        if (err.code !== 'ENOENT') throw err;
      }

      if (hadExisting) {
        backupDir = `${config.outDirAbs}.bak-${process.pid}-${Date.now()}`;
        await fs.rename(config.outDirAbs, backupDir);
      }

      try {
        await fs.rename(stageDir, config.outDirAbs);
      } catch (swapErr) {
        if (backupDir) {
          await fs.rename(backupDir, config.outDirAbs).catch(() => {});
          backupDir = null;
        }
        throw swapErr;
      }

      if (backupDir) {
        await fs.rm(backupDir, { recursive: true, force: true });
        backupDir = null;
      }
    } catch (err) {
      await fs.rm(stageDir, { recursive: true, force: true }).catch(() => {});
      if (backupDir) {
        await fs.rm(backupDir, { recursive: true, force: true }).catch(() => {});
      }
      throw err;
    }
  }

  const durationMs = Math.round(performance.now() - startTime);
  return {
    config,
    pageCount: renderedPages.length,
    assetCount: staticAssets.length + docAssets.length,
    brokenLinks,
    pages: renderedPages,
    durationMs,
  };
}
