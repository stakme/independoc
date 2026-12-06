import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { loadConfig } from './config.js';
import { discoverDocs, computeNavMap, annotateBreadcrumbs, routeToOutputRelPath } from './sidebar.js';
import { renderMarkdown } from './markdown.js';
import { escapeHtml } from './highlight.js';
import { createLinkResolver, checkLinks } from './link-checker.js';
import { buildSearchIndex } from './search.js';
import { buildShardedSearchAssets } from './sharded-search.js';
import { createBuildContexts } from './contexts.js';
import { formatMessage, joinRoutePrefix, joinUrlPrefix } from './i18n.js';
import { slugify } from './markdown.js';
import { buildSitemapXml } from './seo.js';
import { buildLlmsOutputs } from './llms.js';
import { renderPage, render404Page, renderTagsIndexPage, renderTagPage } from './template.js';

const CLIENT_DIR = fileURLToPath(new URL('./client', import.meta.url));
const BUILTIN_CLIENT_ASSETS = ['theme.css', 'site.js', 'components.js', 'search.js', 'language-match.js'];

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

  const extraDocsDirs = (config.allDocsDirAbs || []).filter((dir) => dir !== config.docsDirAbs);
  const protectedTargets = [
    { label: 'project root', target: config.cwd },
    { label: 'docsDir', target: config.docsDirAbs },
    ...extraDocsDirs.map((dir) => ({ label: 'docsDir', target: dir })),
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
  const { contexts, i18n, versioning } = createBuildContexts(config);
  config.allDocsDirAbs = [...new Set([
    ...contexts.map((ctx) => ctx.docsDirAbs),
    ...i18n.locales.map((locale) => locale.docsDirAbs),
    ...(versioning.enabled ? versioning.versions.map((version) => version.docsDirAbs) : []),
  ].filter(Boolean))];
  config.watchDocsDirsAbs = config.allDocsDirAbs;
  if (write) {
    await assertSafeOutDir(config);
  }

  const staticAssets = await listStaticFiles(config.staticDirAbs);
  const contextData = [];
  const defaultLocaleDataByVersion = new Map();

  for (const context of contexts) {
    const discovered = await discoverDocs(context.docsDirAbs, {
      includeDrafts: config.includeDrafts,
      routePrefix: context.routePrefix,
      contextKey: context.key,
      locale: context.locale.locale,
      version: context.version.key,
    });

    let { docs, assets, sidebar } = discovered;
    let usedFallback = false;
    const defaultData = defaultLocaleDataByVersion.get(context.version.key);
    if (!context.locale.isDefault && i18n.enabled && i18n.fallbackToDefault && defaultData) {
      const ownDocRels = new Set(docs.map((doc) => doc.relFromDocs));
      const ownAssetRels = new Set(assets.map((asset) => asset.relFromDocs));
      const fallbackDocs = [];
      for (const defaultDoc of defaultData.docs) {
        if (ownDocRels.has(defaultDoc.relFromDocs)) continue;
        fallbackDocs.push(cloneDocForContext(defaultDoc, context, defaultData.context));
        usedFallback = true;
      }
      const fallbackAssets = [];
      for (const defaultAsset of defaultData.assets) {
        if (ownAssetRels.has(defaultAsset.relFromDocs)) continue;
        fallbackAssets.push(cloneAssetForContext(defaultAsset, context));
      }
      docs = [...docs, ...fallbackDocs];
      assets = [...assets, ...fallbackAssets];
      sidebar = mergeSidebarWithFallback(sidebar, defaultData.sidebar, docs, fallbackDocs, defaultData.docs);
    }

    annotateBreadcrumbs(sidebar, docs);
    const navMap = computeNavMap(docs, sidebar);

    if (docs.length === 0) {
      throw new Error(`No Markdown documents found in "${context.docsDirAbs}".`);
    }

    const data = {
      context,
      docs,
      assets,
      sidebar,
      navMap,
      pages: [],
      tagGroups: [],
      tagOutputs: [],
      usedFallback,
    };
    contextData.push(data);
    if (context.locale.isDefault) {
      defaultLocaleDataByVersion.set(context.version.key, data);
    }
  }

  const contextPrefixes = contexts.map((ctx) => ctx.routePrefix);

  // Render Markdown bodies in every context before rendering templates, because
  // language/version switchers need the complete logical-route map.
  for (const data of contextData) {
    const docByRelPath = new Map(data.docs.map((d) => [d.relFromDocs, d]));
    const assetByRelPath = new Map(data.assets.map((a) => [a.relFromDocs, a]));
    data.pages = data.docs.map((doc) => {
      const resolveLink = createLinkResolver({
        currentDoc: doc,
        docByRelPath,
        assetByRelPath,
        basePath: config.basePath,
        routePrefix: data.context.routePrefix,
        contextPrefixes,
      });
      const rendered = renderMarkdown(doc.content, {
        resolveLink,
        messages: data.context.locale.messages,
      });
      return {
        ...doc,
        ...rendered,
      };
    });
  }

  if (config.showLastUpdated) {
    await attachLastUpdated(contextData, config);
  }

  for (const data of contextData) {
    data.tagGroups = collectTagGroups(data.pages, config, data.context);
  }

  function normalizeLogicalRoute(route) {
    const clean = `/${String(route || '/').replace(/^\/+|\/+$/g, '')}`;
    return clean === '/' ? '/' : `${clean}/`;
  }

  function findExactTarget(targetData, logicalRoute) {
    const normalized = normalizeLogicalRoute(logicalRoute);
    const targetPage = targetData.pages.find((candidate) => normalizeLogicalRoute(candidate.logicalRoute) === normalized);
    if (targetPage) return targetPage;
    const tagBase = normalizeLogicalRoute(config.tags?.baseRoute || '/tags/');
    if (normalized === tagBase && targetData.tagGroups.length > 0) {
      return { route: joinRoutePrefix(targetData.context.routePrefix, tagBase), generated: true };
    }
    const targetTag = targetData.tagGroups.find((tag) => normalizeLogicalRoute(tag.logicalRoute) === normalized);
    return targetTag ? { route: targetTag.route, generated: true } : null;
  }

  function findTargetRoute(targetData, logicalRoute) {
    return findExactTarget(targetData, logicalRoute)?.route || targetData.context.rootRoute;
  }

  function targetHasOwnExactContent(targetData, logicalRoute) {
    const exact = findExactTarget(targetData, logicalRoute);
    if (!exact || exact.fallbackFrom) return false;
    if (exact.generated) return generatedTargetHasOwnContent(targetData, logicalRoute);
    return true;
  }

  function buildTargets(data, page, axis) {
    const targets = [];
    for (const otherData of contextData) {
      const sameSlot = axis === 'language'
        ? otherData.context.version.key === data.context.version.key
        : otherData.context.locale.locale === data.context.locale.locale;
      if (!sameSlot) continue;
      const isCurrent = otherData.context.key === data.context.key;
      const label = axis === 'language' ? otherData.context.locale.label : otherData.context.version.label;
      targets.push({
        label,
        route: findTargetRoute(otherData, page.logicalRoute || '/'),
        current: isCurrent,
        ...(axis === 'language' ? {
          locale: otherData.context.locale.locale,
          htmlLang: otherData.context.locale.htmlLang,
          exact: targetHasOwnExactContent(otherData, page.logicalRoute || '/'),
          languageSuggestion: otherData.context.locale.messages.languageSuggestion,
          languageSuggestionAction: formatMessage(otherData.context.locale.messages.languageSuggestionAction, { language: label }),
          languageSuggestionDismiss: otherData.context.locale.messages.languageSuggestionDismiss,
        } : {}),
      });
    }
    return targets.length > 1 ? targets : [];
  }

  function generatedTargetHasOwnContent(targetData, logicalRoute) {
    const normalized = normalizeLogicalRoute(logicalRoute);
    const tagBase = normalizeLogicalRoute(config.tags?.baseRoute || '/tags/');
    const groups = normalized === tagBase
      ? targetData.tagGroups
      : targetData.tagGroups.filter((tag) => normalizeLogicalRoute(tag.logicalRoute) === normalized);
    return groups.some((tag) => (tag.pages || []).some((taggedPage) => !taggedPage.fallbackFrom));
  }

  function buildAlternates(data, page) {
    if (!i18n.enabled) return [];
    const alternates = [];
    for (const otherData of contextData) {
      if (otherData.context.version.key !== data.context.version.key) continue;
      const exact = findExactTarget(otherData, page.logicalRoute || '/');
      if (!exact || exact.fallbackFrom) continue;
      if (exact.generated && !generatedTargetHasOwnContent(otherData, page.logicalRoute || '/')) continue;
      alternates.push({
        hreflang: otherData.context.locale.htmlLang,
        route: exact.route,
      });
    }
    const defaultData = contextData.find(
      (candidate) =>
        candidate.context.version.key === data.context.version.key && candidate.context.locale.isDefault,
    );
    if (defaultData) {
      const exactDefault = findExactTarget(defaultData, page.logicalRoute || '/');
      if (exactDefault) {
        alternates.push({
          hreflang: 'x-default',
          route: exactDefault.route,
        });
      }
    }
    return alternates;
  }

  function latestVersionRoute(data, page) {
    if (!versioning.enabled) return null;
    const latestData = contextData.find(
      (candidate) =>
        candidate.context.locale.locale === data.context.locale.locale && candidate.context.version.isLatest,
    );
    return latestData ? findTargetRoute(latestData, page.logicalRoute || '/') : null;
  }

  // Render final HTML in memory so the link checker validates navbar links,
  // switcher links, breadcrumbs, tag links, banners, and authored content together.
  const allCheckPages = [];
  const allOutputPages = [];
  for (const data of contextData) {
    for (const page of data.pages) {
      page.latestVersionRoute = latestVersionRoute(data, page);
      const languageTargets = i18n.enabled ? buildTargets(data, page, 'language') : [];
      const versionTargets = versioning.enabled ? buildTargets(data, page, 'version') : [];
      const alternateLinks = buildAlternates(data, page);
      const finalHtml = renderPage({
        page,
        config,
        sidebar: data.sidebar,
        nav: data.navMap.get(page.route) || null,
        devMode,
        context: data.context,
        contexts,
        languageTargets,
        versionTargets,
        alternateLinks,
      });
      page.finalHtml = finalHtml;
      page.checkHtml = finalHtml;
      allOutputPages.push({ data, page, outRelPath: page.outRelPath, html: finalHtml, kind: 'doc' });
      allCheckPages.push(page);
    }

    if (config.tags.enabled && data.tagGroups.length > 0) {
      const tagIndexPage = { logicalRoute: config.tags.baseRoute, route: joinRoutePrefix(data.context.routePrefix, config.tags.baseRoute) };
      const tagIndexHtml = renderTagsIndexPage({
        config,
        context: data.context,
        sidebar: data.sidebar,
        tags: data.tagGroups,
        devMode,
        contexts,
        languageTargets: i18n.enabled ? buildTargets(data, tagIndexPage, 'language') : [],
        versionTargets: versioning.enabled ? buildTargets(data, tagIndexPage, 'version') : [],
        alternateLinks: buildAlternates(data, tagIndexPage),
      });
      const tagIndexRoute = joinRoutePrefix(data.context.routePrefix, config.tags.baseRoute);
      const tagIndexOutput = {
        data,
        route: tagIndexRoute,
        outRelPath: routeToOutputRelPath(tagIndexRoute),
        html: tagIndexHtml,
        kind: 'tags-index',
      };
      data.tagOutputs.push(tagIndexOutput);
      allOutputPages.push(tagIndexOutput);
      allCheckPages.push({
        route: tagIndexRoute,
        outRelPath: tagIndexOutput.outRelPath,
        html: tagIndexHtml,
        checkHtml: tagIndexHtml,
        headings: [],
        links: [],
        relFromDocs: `generated ${tagIndexRoute}`,
      });

      for (const tag of data.tagGroups) {
        const tagHtml = renderTagPage({
          config,
          context: data.context,
          sidebar: data.sidebar,
          tag,
          devMode,
          contexts,
          languageTargets: i18n.enabled ? buildTargets(data, tag, 'language') : [],
          versionTargets: versioning.enabled ? buildTargets(data, tag, 'version') : [],
          alternateLinks: buildAlternates(data, tag),
        });
        const outRelPath = routeToOutputRelPath(tag.route);
        const output = { data, route: tag.route, outRelPath, html: tagHtml, kind: 'tag' };
        data.tagOutputs.push(output);
        allOutputPages.push(output);
        allCheckPages.push({
          route: tag.route,
          outRelPath,
          html: tagHtml,
          checkHtml: tagHtml,
          headings: [],
          links: [],
          relFromDocs: `generated ${tag.route}`,
        });
      }
    }
  }

  const defaultLocaleContext = contexts.find((ctx) => ctx.locale.isDefault && ctx.version.isLatest) || contexts.find((ctx) => ctx.locale.isDefault) || contexts[0];
  const defaultContextData = contextData.find((data) => data.context === defaultLocaleContext) || contextData[0];
  const notFoundLogicalPage = { logicalRoute: '/' };
  const html404 = render404Page({
    config,
    sidebar: defaultContextData.sidebar,
    devMode,
    context: defaultContextData.context,
    contexts,
    languageTargets: i18n.enabled ? buildTargets(defaultContextData, notFoundLogicalPage, 'language') : [],
    versionTargets: versioning.enabled ? buildTargets(defaultContextData, notFoundLogicalPage, 'version') : [],
  });

  const needsRootRedirect = i18n.enabled && i18n.prefixDefaultLocale;
  const rootRedirectHtml = needsRootRedirect
    ? renderRootRedirect(config, contexts, defaultLocaleContext)
    : null;

  const redirectOutputs = Object.entries(config.redirects || {}).map(([sourceRoute, targetRoute]) => {
    const targetHref = withBaseUrlSafe(config, encodeUrlPathForOutput(targetRoute));
    const html = renderRedirectPage(config, sourceRoute, targetHref);
    const output = {
      route: sourceRoute,
      targetRoute,
      outRelPath: routeToOutputRelPath(sourceRoute),
      html,
      kind: 'redirect',
    };
    allOutputPages.push(output);
    allCheckPages.push({
      route: sourceRoute,
      outRelPath: output.outRelPath,
      html,
      checkHtml: html,
      headings: [],
      links: [],
      relFromDocs: `generated redirect "${sourceRoute}"`,
    });
    return output;
  });

  const generateSitemap = Boolean(config.siteUrl) && config.seo?.sitemap !== false;
  const sitemapXml = generateSitemap
    ? buildSitemapXml(
        allOutputPages
          .filter((entry) => entry.kind !== '404' && entry.kind !== 'redirect')
          .map((entry) => ({ route: entry.route || entry.page?.route, lastUpdated: entry.page?.lastUpdated })),
        config,
      )
    : null;
  const llmsOutputs = buildLlmsOutputs(contextData, config);

  const searchAssets = contextData.flatMap(({ context, pages }) => {
    if (config.search?.mode === 'sharded') return buildShardedSearchAssets(pages, context);
    return [{
      url: context.searchIndexRoute,
      outRelPath: context.searchIndexOutRel,
      content: write ? JSON.stringify(buildSearchIndex(pages)) : null,
    }];
  });
  const manifest = [
    ...BUILTIN_CLIENT_ASSETS.map((f) => ({
      outRelPath: `assets/${f}`,
      source: `built-in asset "assets/${f}"`,
    })),
    { outRelPath: '404.html', source: 'generated 404 page' },
    ...(needsRootRedirect ? [{ outRelPath: 'index.html', source: 'generated locale redirect' }] : []),
    ...redirectOutputs.map((output) => ({
      outRelPath: output.outRelPath,
      source: `generated redirect "${output.route}"`,
    })),
    ...(sitemapXml ? [{ outRelPath: 'sitemap.xml', source: 'generated sitemap' }] : []),
    ...llmsOutputs.map((output) => ({
      outRelPath: output.outRelPath,
      source: output.source,
    })),
    ...staticAssets.map((a) => ({
      outRelPath: a.outRelPath,
      source: `static asset "${a.outRelPath}"`,
    })),
    ...searchAssets.map((asset) => ({
      outRelPath: asset.outRelPath,
      source: `generated search asset "${asset.url}"`,
    })),
    ...contextData.flatMap((data) => [
      ...data.assets.map((a) => ({
        outRelPath: a.outRelPath,
        source: `docs asset "${a.relFromDocs}" (${data.context.key})`,
      })),
      ...data.pages.map((d) => ({
        outRelPath: d.outRelPath,
        source: `doc page "${d.relFromDocs}" (${data.context.key})`,
      })),
      ...data.tagOutputs.map((tagOutput) => ({
        outRelPath: tagOutput.outRelPath,
        source: `generated tag page "${tagOutput.route}"`,
      })),
    ]),
  ];
  assertNoOutputCollisions(manifest);

  const assetUrls = new Set([
    ...BUILTIN_CLIENT_ASSETS.map((f) => `/assets/${f}`),
    '/404.html',
    ...searchAssets.map((asset) => asset.url),
    ...staticAssets.map((a) => a.url),
    ...contextData.flatMap((data) => data.assets.map((a) => a.url)),
    ...(sitemapXml ? ['/sitemap.xml'] : []),
    ...llmsOutputs.map((output) => output.url),
  ]);

  const extraHtmlFiles = [{ fileUrl: '/404.html', label: '/404.html', html: html404 }];
  if (rootRedirectHtml) {
    extraHtmlFiles.push({ fileUrl: '/index.html', label: '/index.html', html: rootRedirectHtml });
  }

  const brokenLinks = checkLinks({
    pages: allCheckPages,
    extraHtmlFiles,
    assetUrls,
    basePath: config.basePath,
    nav: [],
    redirects: config.redirects || {},
  });

  const rootServed = allCheckPages.some((page) => page.route === '/') || needsRootRedirect;
  if (!rootServed) {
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
    const parentDir = path.dirname(config.outDirAbs);
    await fs.mkdir(parentDir, { recursive: true });
    const stageDir = await fs.mkdtemp(path.join(parentDir, '.independoc-stage-'));
    let backupDir = null;

    try {
      const assetsOutDir = path.join(stageDir, 'assets');
      await fs.mkdir(assetsOutDir, { recursive: true });
      for (const fileName of BUILTIN_CLIENT_ASSETS) {
        await fs.copyFile(path.join(CLIENT_DIR, fileName), path.join(assetsOutDir, fileName));
      }

      const copiedAssetKeys = new Set();
      for (const asset of [...staticAssets, ...contextData.flatMap((data) => data.assets)]) {
        if (copiedAssetKeys.has(asset.outRelPath)) continue;
        copiedAssetKeys.add(asset.outRelPath);
        const destAbs = path.join(stageDir, asset.outRelPath);
        assertWithinDir(stageDir, destAbs);
        await fs.mkdir(path.dirname(destAbs), { recursive: true });
        await fs.copyFile(asset.absPath, destAbs);
      }

      const searchDirs = new Set();
      for (const asset of searchAssets) {
        const searchDest = path.join(stageDir, asset.outRelPath);
        assertWithinDir(stageDir, searchDest);
        const dir = path.dirname(searchDest);
        if (!searchDirs.has(dir)) {
          await fs.mkdir(dir, { recursive: true });
          searchDirs.add(dir);
        }
        await fs.writeFile(searchDest, asset.content, 'utf8');
      }

      for (const output of allOutputPages) {
        const destAbs = path.join(stageDir, output.outRelPath);
        assertWithinDir(stageDir, destAbs);
        await fs.mkdir(path.dirname(destAbs), { recursive: true });
        await fs.writeFile(destAbs, output.html, 'utf8');
      }

      await fs.writeFile(path.join(stageDir, '404.html'), html404, 'utf8');
      if (rootRedirectHtml) {
        await fs.writeFile(path.join(stageDir, 'index.html'), rootRedirectHtml, 'utf8');
      }
      if (sitemapXml) await fs.writeFile(path.join(stageDir, 'sitemap.xml'), sitemapXml, 'utf8');
      for (const output of llmsOutputs) {
        const destAbs = path.join(stageDir, output.outRelPath);
        assertWithinDir(stageDir, destAbs);
        await fs.mkdir(path.dirname(destAbs), { recursive: true });
        await fs.writeFile(destAbs, output.content, 'utf8');
      }

      if (process.platform !== 'win32') {
        const defaultDirMode = (await fs.stat(assetsOutDir)).mode & 0o777;
        await fs.chmod(stageDir, defaultDirMode);
      }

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
    contexts,
    i18n,
    versioning,
    pageCount: contextData.reduce((sum, data) => sum + data.pages.length, 0),
    assetCount: staticAssets.length + contextData.reduce((sum, data) => sum + data.assets.length, 0),
    brokenLinks,
    pages: contextData.flatMap((data) => data.pages),
    contextData,
    durationMs,
  };
}

function cloneDocForContext(doc, context, sourceContext) {
  const route = joinRoutePrefix(context.routePrefix, doc.logicalRoute || doc.route);
  return {
    ...doc,
    route,
    outRelPath: routeToOutputRelPath(route),
    contextKey: context.key,
    locale: context.locale.locale,
    version: context.version.key,
    fallbackFrom: doc.locale || 'default',
    sourceEditBaseUrl: sourceContext?.editBaseUrl || '',
    breadcrumbs: [{ label: doc.sidebarLabel, route }],
  };
}

function cloneAssetForContext(asset, context) {
  const url = joinUrlPrefix(context.routePrefix, asset.logicalUrl || `/${asset.relFromDocs}`);
  return {
    ...asset,
    outRelPath: url.slice(1),
    url,
  };
}

function mergeSidebarWithFallback(ownSidebar, defaultSidebar, allDocs, fallbackDocs, defaultDocs) {
  const docsByRel = new Map(allDocs.map((doc) => [doc.relFromDocs, doc]));
  const defaultByRoute = new Map((defaultDocs || []).map((doc) => [doc.route, doc]));
  const fallbackRels = new Set(fallbackDocs.map((doc) => doc.relFromDocs));
  const ownRelByRoute = new Map(allDocs.map((doc) => [doc.route, doc.relFromDocs]));
  const representedRels = new Set();

  function findOwnCategoryByDirRel(nodes, dirRel) {
    for (const node of nodes || []) {
      if (node.type !== 'category') continue;
      if (node.dirRel === dirRel) return node;
      const nested = findOwnCategoryByDirRel(node.items || [], dirRel);
      if (nested) return nested;
    }
    return null;
  }

  function cloneNodes(nodes) {
    const cloned = [];
    for (const node of nodes || []) {
      if (node.type === 'doc') {
        const rel = node.doc?.relFromDocs;
        const doc = docsByRel.get(rel);
        if (!doc) continue;
        cloned.push({
          ...node,
          label: doc.sidebarLabel,
          route: doc.route,
          isIndex: doc.isIndex,
          position: doc.position,
          sortKey: doc.sortKey,
          doc,
        });
      } else if (node.type === 'category') {
        const items = cloneNodes(node.items || []);
        const indexRel = node.href ? defaultByRoute.get(node.href)?.relFromDocs : null;
        const indexDoc = indexRel ? docsByRel.get(indexRel) : null;
        if (indexDoc) representedRels.add(indexRel);
        const ownCategory = findOwnCategoryByDirRel(ownSidebar, node.dirRel);
        if (indexDoc?.fallbackFrom && ownCategory?.href && ownCategory.href !== indexDoc.route) {
          indexDoc.excludeFromNav = true;
        }
        cloned.push({
          ...node,
          ...(ownCategory
            ? {
                label: ownCategory.label,
                ...(ownCategory.hasCollapsedMeta ? { collapsed: ownCategory.collapsed } : {}),
                ...(ownCategory.hasPositionMeta ? { position: ownCategory.position } : {}),
              }
            : {}),
          items,
          href: ownCategory?.href || indexDoc?.route || null,
        });
      }
    }
    return cloned;
  }

  const merged = cloneNodes(defaultSidebar);
  (function collect(nodes) {
    for (const node of nodes || []) {
      if (node.type === 'doc') representedRels.add(node.doc.relFromDocs);
      if (node.type === 'category') collect(node.items);
    }
  })(merged);
  for (const rel of fallbackRels) representedRels.add(rel);
  function ownOnlyNodes(nodes) {
    const result = [];
    for (const node of nodes || []) {
      if (node.type === 'doc' && !representedRels.has(node.doc.relFromDocs)) {
        result.push(node);
      } else if (node.type === 'category') {
        const items = ownOnlyNodes(node.items || []);
        const indexRel = node.href ? ownRelByRoute.get(node.href) : null;
        if (items.length > 0 || (indexRel && !representedRels.has(indexRel))) result.push({ ...node, items });
      }
    }
    return result;
  }
  function integrateOwnNodes(targetNodes, ownNodes) {
    for (const node of ownNodes) {
      if (node.type === 'doc') {
        targetNodes.push(node);
        continue;
      }
      if (node.type !== 'category') continue;
      const existing = targetNodes.find((candidate) => candidate.type === 'category' && candidate.dirRel === node.dirRel);
      if (!existing) {
        targetNodes.push(node);
        continue;
      }
      if (!existing.href && node.href) existing.href = node.href;
      integrateOwnNodes(existing.items, node.items || []);
    }
  }
  function sortNodes(nodes) {
    return [...nodes]
      .sort((a, b) => {
        const posA = typeof a.position === 'number' ? a.position : Number.MAX_SAFE_INTEGER;
        const posB = typeof b.position === 'number' ? b.position : Number.MAX_SAFE_INTEGER;
        const indexA = a.isIndex ? 0 : 1;
        const indexB = b.isIndex ? 0 : 1;
        if (indexA !== indexB) return indexA - indexB;
        if (posA !== posB) return posA - posB;
        return String(a.sortKey || a.label || '').localeCompare(String(b.sortKey || b.label || ''), undefined, { numeric: true, sensitivity: 'base' });
      })
      .map((node) => node.type === 'category' ? { ...node, items: sortNodes(node.items || []) } : node);
  }
  integrateOwnNodes(merged, ownOnlyNodes(ownSidebar));
  return sortNodes(merged);
}

function collectTagGroups(pages, config, context) {
  if (!config.tags?.enabled) return [];
  const groups = new Map();
  for (const page of pages) {
    for (const rawTag of page.tags || []) {
      const label = String(rawTag);
      const slug = slugify(label);
      if (!slug) continue;
      if (!groups.has(slug)) {
        const base = config.tags.baseRoute.replace(/^\/+|\/+$/g, '');
        groups.set(slug, {
          slug,
          label,
          logicalRoute: `/${base}/${slug}/`,
          route: joinRoutePrefix(context.routePrefix, `/${base}/${slug}/`),
          pages: [],
          count: 0,
        });
      }
      const group = groups.get(slug);
      group.pages.push(page);
      group.count++;
    }
  }
  return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
}

async function attachLastUpdated(contextData, config) {
  const cache = new Map();
  const uniquePages = [];
  const seen = new Set();
  for (const data of contextData) {
    for (const page of data.pages) {
      if (seen.has(page.absPath)) continue;
      seen.add(page.absPath);
      uniquePages.push(page);
    }
  }

  async function resolveOne(page) {
    const relToCwd = path.relative(config.cwd, page.absPath);
    const gitDate = await new Promise((resolve) => {
      execFile('git', ['log', '-1', '--format=%cI', '--', relToCwd], { cwd: config.cwd }, (err, stdout) => {
        if (err) resolve(null);
        else resolve(stdout.trim() || null);
      });
    });
    if (gitDate) return gitDate;
    try {
      const stat = await fs.stat(page.absPath);
      return stat.mtime.toISOString();
    } catch {
      return null;
    }
  }

  const concurrency = 8;
  for (let i = 0; i < uniquePages.length; i += concurrency) {
    const chunk = uniquePages.slice(i, i + concurrency);
    const values = await Promise.all(chunk.map(resolveOne));
    chunk.forEach((page, index) => cache.set(page.absPath, values[index]));
  }
  for (const data of contextData) {
    for (const page of data.pages) {
      page.lastUpdated = cache.get(page.absPath) || null;
    }
  }
}

function inlineJsonForScript(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

function encodeUrlPathForOutput(value) {
  return encodeURI(String(value)).replace(/#/g, '%23').replace(/\?/g, '%3F');
}

function renderRedirectPage(config, sourceRoute, targetHref) {
  const escapedTarget = escapeHtml(targetHref);
  const title = `Redirecting — ${config.title}`;
  const targetJson = inlineJsonForScript(targetHref);
  const firstSegment = sourceRoute.split('/').filter(Boolean)[0] || '';
  const htmlLang = config.i18n?.localeConfigs?.[firstSegment]?.htmlLang || config.lang || 'en';
  return `<!DOCTYPE html><html lang="${escapeHtml(htmlLang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=${escapedTarget}"><title>${escapeHtml(title)}</title><script>location.replace(${targetJson}+location.hash);</script></head><body><p><a href="${escapedTarget}">${escapeHtml(title)}</a></p></body></html>`;
}

function renderRootRedirect(config, contexts, defaultLocaleContext) {
  const defaultHref = withBaseUrlSafe(config, defaultLocaleContext.routePrefix);
  const localeMap = contexts
    .filter((ctx, index, arr) => arr.findIndex((other) => other.context?.locale === ctx.locale) === index)
    .map((ctx) => ctx);
  const uniqueLocales = [...new Map(contexts.map((ctx) => [ctx.locale.locale, ctx.locale])).values()];
  const localeRoutes = Object.fromEntries(
    uniqueLocales.map((locale) => [
      locale.locale,
      withBaseUrlSafe(config, (contexts.find((ctx) => ctx.locale.locale === locale.locale && ctx.version.isLatest) || contexts.find((ctx) => ctx.locale.locale === locale.locale) || defaultLocaleContext).routePrefix),
    ]),
  );
  return `<!DOCTYPE html><html lang="${escapeHtml(defaultLocaleContext.locale.htmlLang)}"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=${escapeHtml(defaultHref)}"><title>${escapeHtml(config.title)}</title><script>var r=${JSON.stringify(localeRoutes)};var n=(navigator.languages&&navigator.languages[0])||navigator.language||'';var exact=r[n]||r[n.split('-')[0]];location.replace(exact||${JSON.stringify(defaultHref)});</script></head><body><p><a href="${escapeHtml(defaultHref)}">${escapeHtml(config.title)}</a></p></body></html>`;
}

function withBaseUrlSafe(config, route) {
  const base = config.basePath === '/' ? '/' : config.basePath;
  const clean = route.startsWith('/') ? route.slice(1) : route;
  return base === '/' ? `/${clean}` : `${base}${clean}`;
}
