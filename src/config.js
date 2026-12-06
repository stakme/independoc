import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const DEFAULT_CONFIG = Object.freeze({
  title: 'Documentation',
  tagline: '',
  docsDir: 'docs',
  staticDir: 'static',
  outDir: 'dist',
  basePath: '/',
  lang: 'en',
  onBrokenLinks: 'warn', // 'error' | 'warn' | 'ignore'
  includeDrafts: false,
  nav: [],
  footer: '',
  bottomLink: null,
  customCss: '',
  customScripts: [],
  breadcrumbs: true,
  editBaseUrl: '',
  showLastUpdated: false,
  siteUrl: '',
  seo: {
    ogImage: '',
    twitterCard: 'summary_large_image',
    sitemap: true,
  },
  llmsTxt: {
    enabled: true,
    full: true,
  },
  tags: {
    enabled: true,
    baseRoute: '/tags/',
  },
  search: { mode: 'simple' },
  sidebar: { initialState: 'expanded' },
  redirects: {},
  i18n: null,
  versions: null,
});

/**
 * Normalize basePath so it always starts and ends with `/`.
 * Examples: "" -> "/", "docs" -> "/docs/", "/my-repo/" -> "/my-repo/"
 * @param {string} raw
 * @returns {string}
 */
export function normalizeBasePath(raw = '/') {
  const trimmed = String(raw || '/').trim();
  if (!trimmed || trimmed === '/') return '/';
  const cleaned = trimmed.replace(/^\/+/, '').replace(/\/+$/, '');
  return cleaned ? `/${cleaned}/` : '/';
}

/**
 * Prefix an internal path with basePath.
 * External URLs, mailto, tel, and pure hash fragments are returned untouched.
 * @param {string} href
 * @param {string} basePath
 * @returns {string}
 */
export function withBasePath(href, basePath = '/') {
  if (!href) return href;
  if (/^(?:https?:|mailto:|tel:|#|\/\/)/i.test(href)) return href;
  const base = normalizeBasePath(basePath);
  const clean = href.startsWith('/') ? href.slice(1) : href;
  if (base === '/') return `/${clean}`;
  return `${base}${clean}`;
}

async function fileExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

function normalizeRedirectPath(value, label) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Invalid redirects ${label}: expected a non-empty internal path string.`);
  }
  const trimmed = value.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('?') || trimmed.includes('#')) {
    throw new Error(`Invalid redirects ${label} "${value}": expected a site-internal path without query or fragment.`);
  }
  let decoded;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    throw new Error(`Invalid redirects ${label} "${value}": malformed percent encoding.`);
  }
  const countSeparators = (input) => (input.match(/[\\/]/g) || []).length;
  if (countSeparators(decoded) !== countSeparators(trimmed)) {
    throw new Error(`Invalid redirects ${label} "${value}": encoded path separators are not allowed.`);
  }
  if (!decoded.startsWith('/') || decoded.startsWith('//') || decoded.includes('?') || decoded.includes('#')) {
    throw new Error(`Invalid redirects ${label} "${value}": expected a site-internal path without query or fragment.`);
  }
  const segments = decoded.replace(/\\/g, '/').split('/').filter((segment) => segment.length > 0);
  for (const segment of segments) {
    if (segment === '.' || segment === '..') {
      throw new Error(`Invalid redirects ${label} "${value}": dot segments are not allowed.`);
    }
  }
  return segments.length > 0 ? `/${segments.join('/')}/` : '/';
}

function normalizeRedirectsConfig(raw) {
  if (raw === undefined || raw === null) return {};
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Invalid config redirects: expected an object mapping source paths to target paths.');
  }
  const normalized = {};
  for (const [source, target] of Object.entries(raw)) {
    const from = normalizeRedirectPath(source, 'source');
    const to = normalizeRedirectPath(target, `target for "${source}"`);
    if (from === to) {
      throw new Error(`Invalid redirects source "${source}": source and target must differ.`);
    }
    if (Object.hasOwn(normalized, from)) {
      throw new Error(`Invalid redirects source "${source}": duplicate normalized source "${from}".`);
    }
    normalized[from] = to;
  }
  for (const [from, to] of Object.entries(normalized)) {
    if (Object.hasOwn(normalized, to)) {
      throw new Error(`Invalid redirects source "${from}": redirect chains are not allowed.`);
    }
  }
  return normalized;
}

/**
 * Load independoc configuration from JSON or ESM JS file and merge with overrides.
 * @param {object} [options]
 * @param {string} [options.cwd]
 * @param {string} [options.configPath]
 * @param {object} [options.overrides]
 */
export async function loadConfig({ cwd = process.cwd(), configPath, overrides = {} } = {}) {
  const rootDir = path.resolve(cwd);
  let loaded = {};
  let resolvedConfigPath = null;

  const candidates = configPath
    ? [path.resolve(rootDir, configPath)]
    : [
        path.join(rootDir, 'independoc.config.json'),
        path.join(rootDir, 'independoc.config.mjs'),
        path.join(rootDir, 'independoc.config.js'),
      ];

  for (const candidate of candidates) {
    if (await fileExists(candidate)) {
      resolvedConfigPath = candidate;
      if (candidate.endsWith('.json')) {
        const raw = await fs.readFile(candidate, 'utf8');
        loaded = JSON.parse(raw);
      } else {
        // Append cache-busting query in case dev server reloads config
        const modUrl = `${pathToFileURL(candidate).href}?t=${Date.now()}`;
        const mod = await import(modUrl);
        loaded = mod.default ?? mod;
      }
      break;
    } else if (configPath) {
      throw new Error(`Config file not found: ${candidate}`);
    }
  }

  const merged = {
    ...DEFAULT_CONFIG,
    ...loaded,
    ...stripUndefined(overrides),
    seo: {
      ...DEFAULT_CONFIG.seo,
      ...(loaded.seo && typeof loaded.seo === 'object' ? loaded.seo : {}),
      ...(overrides.seo && typeof overrides.seo === 'object' ? overrides.seo : {}),
    },
    llmsTxt: {
      ...DEFAULT_CONFIG.llmsTxt,
      ...(loaded.llmsTxt && typeof loaded.llmsTxt === 'object' ? loaded.llmsTxt : {}),
      ...(overrides.llmsTxt && typeof overrides.llmsTxt === 'object' ? overrides.llmsTxt : {}),
    },
  };

  if (!['error', 'warn', 'ignore'].includes(merged.onBrokenLinks)) {
    throw new Error(
      `Invalid onBrokenLinks value "${merged.onBrokenLinks}". Expected "error", "warn", or "ignore".`,
    );
  }

  if (merged.siteUrl) {
    let parsed;
    try {
      parsed = new URL(String(merged.siteUrl));
    } catch {
      throw new Error(`Invalid siteUrl "${merged.siteUrl}". Expected an absolute http(s) origin URL.`);
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error(`Invalid siteUrl protocol "${parsed.protocol}". Expected http: or https:.`);
    }
    merged.siteUrl = parsed.origin;
  }

  if (typeof merged.tags === 'boolean') {
    merged.tags = { ...DEFAULT_CONFIG.tags, enabled: merged.tags };
  } else {
    merged.tags = {
      ...DEFAULT_CONFIG.tags,
      ...(merged.tags && typeof merged.tags === 'object' ? merged.tags : {}),
    };
  }
  merged.tags.baseRoute = normalizeBasePath(merged.tags.baseRoute || '/tags/');

  if (!merged.search || typeof merged.search !== 'object' || Array.isArray(merged.search)) {
    throw new Error('Invalid config search: expected an object with an optional mode.');
  }
  merged.search = { ...DEFAULT_CONFIG.search, ...merged.search };
  if (!['simple', 'sharded'].includes(merged.search.mode)) {
    throw new Error('Invalid config search.mode: expected "simple" or "sharded".');
  }

  if (!merged.sidebar || typeof merged.sidebar !== 'object' || Array.isArray(merged.sidebar)) {
    throw new Error('Invalid config sidebar: expected an object with an optional initialState.');
  }
  merged.sidebar = { ...DEFAULT_CONFIG.sidebar, ...merged.sidebar };
  if (!['expanded', 'collapsed'].includes(merged.sidebar.initialState)) {
    throw new Error('Invalid config sidebar.initialState: expected "expanded" or "collapsed".');
  }

  if (merged.editBaseUrl) {
    const editUrl = String(merged.editBaseUrl);
    if (!/^https?:\/\//i.test(editUrl)) {
      throw new Error('editBaseUrl must be an absolute http(s) URL.');
    }
  }

  if (merged.footer === null || merged.footer === false || merged.footer === undefined) {
    merged.footer = '';
  } else if (typeof merged.footer !== 'string') {
    throw new Error('Invalid config footer: expected a string, false, or null.');
  }

  if (merged.bottomLink !== null && (typeof merged.bottomLink !== 'object' || Array.isArray(merged.bottomLink))) {
    throw new Error('Invalid config bottomLink: expected an object with label and href, or null.');
  }

  merged.redirects = normalizeRedirectsConfig(merged.redirects);

  return {
    ...merged,
    cwd: rootDir,
    configPath: resolvedConfigPath,
    basePath: normalizeBasePath(merged.basePath),
    docsDirAbs: path.resolve(rootDir, merged.docsDir),
    staticDirAbs: path.resolve(rootDir, merged.staticDir),
    outDirAbs: path.resolve(rootDir, merged.outDir),
  };
}

function stripUndefined(obj) {
  const result = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) result[k] = v;
  }
  return result;
}
