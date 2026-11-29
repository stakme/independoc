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
  const { docs, assets: docAssets, sidebar, navMap } = await discoverDocs(config.docsDirAbs, {
    includeDrafts: config.includeDrafts,
  });

  if (docs.length === 0) {
    throw new Error(`No Markdown documents found in "${config.docsDirAbs}".`);
  }

  const staticAssets = await listStaticFiles(config.staticDirAbs);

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
    '/assets/theme.css',
    '/assets/site.js',
    '/assets/components.js',
    '/search-index.json',
    ...docAssets.map((a) => a.url),
    ...staticAssets.map((a) => a.url),
  ]);

  const brokenLinks = checkLinks({
    pages: renderedPages,
    assetUrls,
    basePath: config.basePath,
  });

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
    await fs.rm(config.outDirAbs, { recursive: true, force: true });
    await fs.mkdir(config.outDirAbs, { recursive: true });

    // 1. Copy built-in client assets
    const assetsOutDir = path.join(config.outDirAbs, 'assets');
    await fs.mkdir(assetsOutDir, { recursive: true });
    for (const fileName of ['theme.css', 'site.js', 'components.js']) {
      await fs.copyFile(path.join(CLIENT_DIR, fileName), path.join(assetsOutDir, fileName));
    }

    // 2. Copy static/ directory files and sibling docs/ assets
    for (const asset of [...staticAssets, ...docAssets]) {
      const destAbs = path.join(config.outDirAbs, asset.outRelPath);
      assertWithinDir(config.outDirAbs, destAbs);
      await fs.mkdir(path.dirname(destAbs), { recursive: true });
      await fs.copyFile(asset.absPath, destAbs);
    }

    // 3. Write search-index.json
    const searchIndex = buildSearchIndex(renderedPages);
    await fs.writeFile(
      path.join(config.outDirAbs, 'search-index.json'),
      JSON.stringify(searchIndex),
      'utf8',
    );

    // 4. Write rendered HTML pages
    for (const page of renderedPages) {
      const destAbs = path.join(config.outDirAbs, page.outRelPath);
      assertWithinDir(config.outDirAbs, destAbs);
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
    const html404 = render404Page({ config, sidebar, devMode });
    await fs.writeFile(path.join(config.outDirAbs, '404.html'), html404, 'utf8');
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
