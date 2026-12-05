#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { buildSite, assertSafeOutDir } from '../src/builder.js';
import { normalizeBasePath } from '../src/config.js';
import { escapeHtml } from '../src/highlight.js';
import { routeToOutputRelPath } from '../src/sidebar.js';

const NO_JS_LIVE_ORIGIN = 'https://independoc.stak.me/no-js/';
const NO_JS_LINK_RE = /<(a|nd-card)\b([^>]*?)href="https:\/\/independoc\.stak\.me\/no-js\/([^"]*)"([^>]*)>/gi;

const NO_JS_BANNER_COPY = Object.freeze({
  ja: {
    title: 'No-JS プレビュー',
    beforeLink: 'このページは <code>&lt;script&gt;</code> タグ 0 個・<code>Content-Security-Policy: script-src \'none\'</code> で配信しています。',
    linkLabel: '通常版（JavaScript 有効）の同じページを見る',
  },
  en: {
    title: 'No-JS Preview',
    beforeLink: 'This page is served with zero <code>&lt;script&gt;</code> tags and <code>Content-Security-Policy: script-src \'none\'</code>. ',
    linkLabel: 'Open the standard page (with JavaScript)',
  },
  zh: {
    title: 'No-JS 实时预览',
    beforeLink: '本页面以 0 个 <code>&lt;script&gt;</code> 标签与 <code>Content-Security-Policy: script-src \'none\'</code> 策略提供服务。',
    linkLabel: '查看同一页面的标准版本（启用 JavaScript）',
  },
});

async function walkDir(rootDir, visitor) {
  const entries = await fs.readdir(rootDir, { withFileTypes: true });
  for (const entry of entries) {
    const absPath = path.join(rootDir, entry.name);
    await visitor(absPath, entry);
    if (entry.isDirectory()) {
      const stillExists = await fs
        .lstat(absPath)
        .then((stat) => stat.isDirectory())
        .catch(() => false);
      if (stillExists) {
        await walkDir(absPath, visitor);
      }
    }
  }
}

async function applyNoJsRedirectAliases(noJsOutDir, redirects) {
  for (const [sourceRoute, targetRoute] of Object.entries(redirects || {})) {
    const sourceAbs = path.join(noJsOutDir, routeToOutputRelPath(sourceRoute));
    const targetAbs = path.join(noJsOutDir, routeToOutputRelPath(targetRoute));
    let targetHtml;
    try {
      targetHtml = await fs.readFile(targetAbs, 'utf8');
    } catch (err) {
      throw new Error(
        `Cannot create No-JS alias "${sourceRoute}" because redirect target "${targetRoute}" was not generated.`,
        { cause: err },
      );
    }
    await fs.writeFile(sourceAbs, targetHtml, 'utf8');
  }
}

async function stripJsAndSearchArtifacts(noJsOutDir) {
  const toRemove = [];
  await walkDir(noJsOutDir, async (absPath, entry) => {
    if (entry.isDirectory()) {
      if (entry.name === 'search-shards' || entry.name === 'search-docs') {
        toRemove.push(absPath);
      }
      return;
    }
    if (entry.isFile()) {
      if (
        entry.name.endsWith('.js') ||
        entry.name.endsWith('.mjs') ||
        entry.name === 'search-index.json' ||
        entry.name === 'search-manifest.json'
      ) {
        toRemove.push(absPath);
      }
    }
  });

  for (const target of toRemove) {
    await fs.rm(target, { recursive: true, force: true });
  }
}

function rewriteNoJsLinks(html, noJsBasePath) {
  return html.replace(NO_JS_LINK_RE, (_, tagName, beforeAttrs, suffixPath, afterAttrs) => {
    const targetHref = `${noJsBasePath}${suffixPath}`;
    if (tagName.toLowerCase() === 'a') {
      const cleanAttr = (attrs) =>
        attrs
          .replace(/\s+target\s*=\s*(?:"_blank"|'_blank'|_blank)/gi, '')
          .replace(/\s+rel\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
      return `<${tagName}${cleanAttr(beforeAttrs)}href="${escapeHtml(targetHref)}"${cleanAttr(afterAttrs)}>`;
    }
    return `<${tagName}${beforeAttrs}href="${escapeHtml(targetHref)}"${afterAttrs}>`;
  });
}

function detectLocaleKey(html) {
  const match = html.match(/<html\b[^>]*\blang="([^"]+)"/i);
  const lang = (match?.[1] || 'en').toLowerCase();
  if (lang.startsWith('ja')) return 'ja';
  if (lang.startsWith('zh')) return 'zh';
  return 'en';
}

function computeStandardHref(relPosix, normalizedBase) {
  if (relPosix === 'index.html' || relPosix === '404.html') {
    return normalizedBase;
  }
  if (relPosix.endsWith('/index.html')) {
    const dirRel = relPosix.slice(0, -'index.html'.length);
    return `${normalizedBase}${dirRel}`;
  }
  return `${normalizedBase}${relPosix}`;
}

function buildNoJsBannerHtml(localeKey, standardHref) {
  const copy = NO_JS_BANNER_COPY[localeKey] || NO_JS_BANNER_COPY.en;
  return (
    `<aside class="nd-callout nd-callout--info nd-nojs-banner">` +
    `<div class="nd-callout__title">${escapeHtml(copy.title)}</div>` +
    `<div class="nd-callout__body"><p>${copy.beforeLink}<a href="${escapeHtml(standardHref)}">${escapeHtml(copy.linkLabel)}</a></p></div>` +
    `</aside>\n`
  );
}

function transformNoJsHtml(html, relPosix, normalizedBase, noJsBasePath) {
  let out = html;

  out = out.replace(/<html\b([^>]*)>/i, (full, attrs) => {
    if (/\bdata-no-js=/i.test(attrs)) return full;
    return `<html${attrs} data-no-js="true">`;
  });

  const hasRobotsNoindex = /<meta\b[^>]*name=["']robots["'][^>]*>/i.test(out);
  const headInject =
    `  <meta http-equiv="Content-Security-Policy" content="script-src 'none'">` +
    (hasRobotsNoindex ? '' : `\n  <meta name="robots" content="noindex">`);

  if (/(<meta\b[^>]*name=["']viewport["'][^>]*>)/i.test(out)) {
    out = out.replace(/(<meta\b[^>]*name=["']viewport["'][^>]*>)/i, `$1\n${headInject}`);
  } else {
    out = out.replace(/<head\b[^>]*>/i, (tag) => `${tag}\n${headInject}`);
  }

  out = out.replace(/<title>([\s\S]*?)<\/title>/i, (full, title) => {
    if (title.startsWith('[No-JS] ')) return full;
    return `<title>[No-JS] ${title}</title>`;
  });

  out = out.replace(/<script\b[^>]*>[\s\S]*?<\/script>\s*/gi, '');
  out = out.replace(/<dialog\b[^>]*id=["']nd-search-dialog["'][^>]*>[\s\S]*?<\/dialog>\s*/gi, '');
  out = rewriteNoJsLinks(out, noJsBasePath);

  const localeKey = detectLocaleKey(out);
  const standardHref = computeStandardHref(relPosix, normalizedBase);
  const bannerHtml = buildNoJsBannerHtml(localeKey, standardHref);

  out = out.replace(
    /(<article class="nd-article">\s*(?:<nav class="nd-breadcrumbs"[\s\S]*?<\/nav>\s*)?)/,
    `$1${bannerHtml}`,
  );

  return out;
}

async function listHtmlFiles(rootDir, excludeDirAbs = null) {
  const files = [];
  await walkDir(rootDir, async (absPath, entry) => {
    if (excludeDirAbs && absPath === excludeDirAbs) return;
    if (excludeDirAbs && absPath.startsWith(excludeDirAbs + path.sep)) return;
    if (entry.isFile() && entry.name.endsWith('.html')) {
      files.push(absPath);
    }
  });
  return files;
}

async function verifyNoJsBuild({ outDirAbs, noJsOutDir, noJsBasePath }) {
  const forbiddenFiles = [];
  await walkDir(noJsOutDir, async (absPath, entry) => {
    if (entry.isFile() && (entry.name.endsWith('.js') || entry.name.endsWith('.mjs'))) {
      forbiddenFiles.push(path.relative(outDirAbs, absPath));
    }
  });
  if (forbiddenFiles.length > 0) {
    throw new Error(`No-JS output must not contain JS files: ${forbiddenFiles.join(', ')}`);
  }

  const noJsHtmlFiles = await listHtmlFiles(noJsOutDir);
  for (const htmlFile of noJsHtmlFiles) {
    const html = await fs.readFile(htmlFile, 'utf8');
    if (/<script(?:\s|>|\/)/i.test(html)) {
      throw new Error(`No-JS HTML file contains a <script> tag: ${path.relative(outDirAbs, htmlFile)}`);
    }
  }

  const allHtmlFiles = [
    ...(await listHtmlFiles(outDirAbs, noJsOutDir)),
    ...noJsHtmlFiles,
  ];
  const hrefRe = /\bhref="([^"]+)"/gi;
  for (const htmlFile of allHtmlFiles) {
    const html = await fs.readFile(htmlFile, 'utf8');
    for (const match of html.matchAll(hrefRe)) {
      const rawHref = match[1];
      if (!rawHref.startsWith(noJsBasePath)) continue;
      const withoutHash = rawHref.split('#')[0].split('?')[0];
      const relPart = withoutHash.slice(noJsBasePath.length);
      let decodedRel;
      try {
        decodedRel = decodeURIComponent(relPart);
      } catch {
        decodedRel = relPart;
      }
      const cleanRel = decodedRel.replace(/^\/+/, '');
      const candidates = !cleanRel
        ? [path.join(noJsOutDir, 'index.html')]
        : cleanRel.endsWith('/')
          ? [path.join(noJsOutDir, cleanRel, 'index.html')]
          : [path.join(noJsOutDir, cleanRel), path.join(noJsOutDir, cleanRel, 'index.html')];

      let found = false;
      for (const candidate of candidates) {
        const resolved = path.resolve(candidate);
        if (resolved !== noJsOutDir && !resolved.startsWith(noJsOutDir + path.sep)) continue;
        const stat = await fs.stat(resolved).catch(() => null);
        if (stat?.isFile()) {
          found = true;
          break;
        }
      }
      if (!found) {
        throw new Error(
          `Broken No-JS link in "${path.relative(outDirAbs, htmlFile)}": "${rawHref}"`,
        );
      }
    }
  }
}

async function assertReplaceableOutputDir(outDirAbs) {
  const existing = await fs.lstat(outDirAbs).catch((err) => {
    if (err.code === 'ENOENT') return null;
    throw err;
  });
  if (existing && !existing.isDirectory()) {
    throw new Error(
      `Refusing to replace output path "${outDirAbs}" because it exists and is not a directory.`,
    );
  }
}

async function replaceOutputDir(stagedOutDir, finalOutDirAbs) {
  await assertReplaceableOutputDir(finalOutDirAbs);

  let backupDir = null;
  const existing = await fs.lstat(finalOutDirAbs).catch((err) => {
    if (err.code === 'ENOENT') return null;
    throw err;
  });
  if (existing) {
    backupDir = `${finalOutDirAbs}.bak-pages-${process.pid}-${Date.now()}`;
    await fs.rename(finalOutDirAbs, backupDir);
  }

  try {
    await fs.rename(stagedOutDir, finalOutDirAbs);
  } catch (err) {
    if (backupDir) {
      await fs.rename(backupDir, finalOutDirAbs).catch(() => {});
      backupDir = null;
    }
    throw err;
  }

  if (backupDir) {
    await fs.rm(backupDir, { recursive: true, force: true });
  }
}

export async function buildPages({
  cwd = process.cwd(),
  basePath = '/',
  siteUrl = '',
  outDir = 'dist',
  noJsDirName = 'no-js',
} = {}) {
  const normalizedBase = normalizeBasePath(basePath);
  const noJsBasePath = normalizeBasePath(`${normalizedBase}${noJsDirName}/`);
  const finalOutDirAbs = path.resolve(cwd, outDir);
  await assertReplaceableOutputDir(finalOutDirAbs);

  const outputParent = path.dirname(finalOutDirAbs);
  await fs.mkdir(outputParent, { recursive: true });
  const stageRoot = await fs.mkdtemp(path.join(outputParent, '.pages-stage-'));
  const stagedOutDir = path.join(stageRoot, 'site');

  try {
    const mainResult = await buildSite({
      cwd,
      write: true,
      overrides: {
        outDir: stagedOutDir,
        basePath: normalizedBase,
        ...(siteUrl ? { siteUrl } : {}),
        onBrokenLinks: 'error',
      },
    });

    const outDirAbs = stagedOutDir;
    const noJsOutDir = path.join(outDirAbs, noJsDirName);
    const existingNoJs = await fs.lstat(noJsOutDir).catch(() => null);
    if (existingNoJs) {
      throw new Error(
        `Cannot build No-JS preview because "${noJsDirName}" already exists in "${outDirAbs}".`,
      );
    }

    await assertSafeOutDir({ ...mainResult.config, outDirAbs: finalOutDirAbs });

    const noJsResult = await buildSite({
      cwd,
      write: true,
      overrides: {
        outDir: noJsOutDir,
        basePath: noJsBasePath,
        siteUrl: '',
        seo: { sitemap: false },
        llmsTxt: { enabled: true, full: false },
        search: { mode: 'simple' },
        onBrokenLinks: 'error',
      },
    });

    await stripJsAndSearchArtifacts(noJsOutDir);

    const noJsHtmlFiles = await listHtmlFiles(noJsOutDir);
    for (const htmlFile of noJsHtmlFiles) {
      const relPosix = path.relative(noJsOutDir, htmlFile).split(path.sep).join('/');
      const original = await fs.readFile(htmlFile, 'utf8');
      const updated = transformNoJsHtml(original, relPosix, normalizedBase, noJsBasePath);
      await fs.writeFile(htmlFile, updated, 'utf8');
    }

    await applyNoJsRedirectAliases(noJsOutDir, mainResult.config.redirects);

    const mainHtmlFiles = await listHtmlFiles(outDirAbs, noJsOutDir);
    for (const htmlFile of mainHtmlFiles) {
      const original = await fs.readFile(htmlFile, 'utf8');
      if (original.includes(NO_JS_LIVE_ORIGIN)) {
        const updated = rewriteNoJsLinks(original, noJsBasePath);
        await fs.writeFile(htmlFile, updated, 'utf8');
      }
    }

    await verifyNoJsBuild({ outDirAbs, noJsOutDir, noJsBasePath });
    await replaceOutputDir(stagedOutDir, finalOutDirAbs);

    return {
      outDirAbs: finalOutDirAbs,
      noJsOutDir: path.join(finalOutDirAbs, noJsDirName),
      basePath: normalizedBase,
      noJsBasePath,
      mainPageCount: mainResult.pageCount,
      noJsPageCount: noJsResult.pageCount,
    };
  } finally {
    await fs.rm(stageRoot, { recursive: true, force: true }).catch(() => {});
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { values } = parseArgs({
    options: {
      base: { type: 'string', short: 'b', default: '/' },
      'site-url': { type: 'string', default: '' },
      out: { type: 'string', short: 'o', default: 'dist' },
    },
  });
  const result = await buildPages({
    basePath: values.base,
    siteUrl: values['site-url'],
    outDir: values.out,
  });
  console.log(
    `Built Pages site (${result.mainPageCount} pages) + No-JS mirror (${result.noJsPageCount} pages) -> ${path.relative(process.cwd(), result.outDirAbs) || '.'} (basePath=${result.basePath}, noJsBasePath=${result.noJsBasePath})`,
  );
}
