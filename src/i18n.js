import path from 'node:path';

export const UI_MESSAGES = Object.freeze({
  en: Object.freeze({
    skipToContent: 'Skip to main content',
    menu: 'Menu',
    search: 'Search',
    searchPlaceholder: 'Search docs…',
    searchEmpty: 'Type keywords to search docs…',
    searchNoResults: 'No matching documents found.',
    searchLoading: 'Searching…',
    searchError: 'Search could not load. Press Enter to retry.',
    onThisPage: 'On this page',
    previous: '← Previous',
    next: 'Next →',
    theme: 'Theme',
    light: 'Light',
    dark: 'Dark',
    copy: 'Copy',
    copied: 'Copied!',
    copyError: 'Error',
    notFoundTitle: '404 — Page Not Found',
    notFoundBody: 'The page you are looking for does not exist or has been moved.',
    returnHome: 'Return to Home',
    editThisPage: 'Edit this page',
    lastUpdated: 'Last updated',
    tags: 'Tags',
    language: 'Language',
    version: 'Version',
    untranslatedFallback: 'This page is not translated yet; showing the default language version.',
    unmaintainedVersion: 'This documentation is for an older version.',
    unreleasedVersion: 'This documentation is for an unreleased version.',
    latestVersionLink: 'View the latest version of this page',
    breadcrumb: 'Breadcrumb',
    home: 'Home',
  }),
  ja: Object.freeze({
    skipToContent: '本文へスキップ',
    menu: 'メニュー',
    search: '検索',
    searchPlaceholder: 'ドキュメントを検索…',
    searchEmpty: 'キーワードを入力してください…',
    searchNoResults: '一致するドキュメントが見つかりません。',
    searchLoading: '検索しています…',
    searchError: '検索データを読み込めませんでした。Enter キーで再試行できます。',
    onThisPage: 'このページの目次',
    previous: '← 前へ',
    next: '次へ →',
    theme: 'テーマ',
    light: 'ライト',
    dark: 'ダーク',
    copy: 'コピー',
    copied: 'コピーしました',
    copyError: 'エラー',
    notFoundTitle: '404 — ページが見つかりません',
    notFoundBody: 'お探しのページは存在しないか、移動しました。',
    returnHome: 'ホームへ戻る',
    editThisPage: 'このページを編集',
    lastUpdated: '最終更新',
    tags: 'タグ',
    language: '言語',
    version: 'バージョン',
    untranslatedFallback: 'このページは未翻訳のため、デフォルト言語の内容を表示しています。',
    unmaintainedVersion: 'このドキュメントは古いバージョン向けです。',
    unreleasedVersion: 'このドキュメントは未リリースバージョン向けです。',
    latestVersionLink: 'このページの最新版を表示',
    breadcrumb: 'パンくずリスト',
    home: 'ホーム',
  }),
});

export function resolveMessages(locale = 'en', overrides = {}) {
  const baseLang = String(locale || 'en').split('-')[0].toLowerCase();
  return {
    ...UI_MESSAGES.en,
    ...(UI_MESSAGES[baseLang] || {}),
    ...(overrides && typeof overrides === 'object' ? overrides : {}),
  };
}

export function assertSafeSegment(value, label) {
  const text = String(value || '');
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(text) || text.includes('..')) {
    throw new Error(`Invalid ${label} "${value}". Use only letters, numbers, dots, underscores, and hyphens, without "..".`);
  }
  return text;
}

export function validateEditBaseUrl(value, label = 'editBaseUrl') {
  if (value === undefined || value === null || value === '') return '';
  const text = String(value);
  if (!/^https?:\/\//i.test(text)) {
    throw new Error(`${label} must be an absolute http(s) URL.`);
  }
  return text;
}

function normalizeVersionEditBaseUrls(raw, label) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result = {};
  for (const [versionKey, value] of Object.entries(raw)) {
    result[versionKey] = validateEditBaseUrl(value, `${label}.${versionKey}`);
  }
  return result;
}

export function normalizeRoutePrefix(prefix) {
  const clean = String(prefix || '/').replace(/\/+/g, '/').replace(/^\/+|\/+$/g, '');
  return clean ? `/${clean}/` : '/';
}

export function joinRoutePrefix(prefix, logicalRoute) {
  const base = normalizeRoutePrefix(prefix);
  const logical = String(logicalRoute || '/');
  const cleanLogical = logical.replace(/^\/+|\/+$/g, '');
  if (base === '/') return cleanLogical ? `/${cleanLogical}/` : '/';
  return cleanLogical ? `${base}${cleanLogical}/` : base;
}

export function joinUrlPrefix(prefix, urlPath) {
  const base = normalizeRoutePrefix(prefix);
  const cleanPath = String(urlPath || '').replace(/^\/+/, '');
  if (!cleanPath) return base;
  return base === '/' ? `/${cleanPath}` : `${base}${cleanPath}`;
}

/**
 * Normalize optional i18n configuration while preserving single-language behavior.
 * @param {object} config
 */
export function normalizeI18nConfig(config) {
  const raw = config.i18n;
  if (!raw) {
    return {
      enabled: false,
      defaultLocale: config.lang || 'en',
      locales: [
        {
          locale: config.lang || 'en',
          label: config.lang || 'en',
          htmlLang: config.lang || 'en',
          dir: 'ltr',
          isDefault: true,
          routePrefix: '/',
          docsDirRel: config.docsDir,
          docsDirAbs: path.resolve(config.cwd, config.docsDir),
          title: config.title,
          tagline: config.tagline,
          footer: config.footer,
          nav: config.nav || [],
          messages: resolveMessages(config.lang || 'en'),
          editBaseUrl: '',
          versionEditBaseUrls: {},
          versionDocsDirs: {},
        },
      ],
    };
  }

  const defaultLocale = raw.defaultLocale || config.lang || 'en';
  assertSafeSegment(defaultLocale, 'locale');
  const localeNames = Array.isArray(raw.locales) ? raw.locales.map(String) : [];
  if (!localeNames.includes(defaultLocale)) {
    throw new Error(`i18n.locales must include defaultLocale "${defaultLocale}".`);
  }
  const seen = new Set();
  const locales = [];

  for (const localeName of localeNames) {
    const locale = assertSafeSegment(localeName, 'locale');
    if (seen.has(locale)) throw new Error(`Duplicate i18n locale "${locale}".`);
    seen.add(locale);
    const lc = (raw.localeConfigs && raw.localeConfigs[locale]) || {};
    const isDefault = locale === defaultLocale;
    const docsDirRel = lc.docsDir || (isDefault ? config.docsDir : path.posix.join('i18n', locale, 'docs'));
    const prefixed = !isDefault || raw.prefixDefaultLocale === true;
    const htmlLang = lc.htmlLang || (isDefault ? config.lang || locale : locale);
    locales.push({
      locale,
      label: lc.label || locale,
      htmlLang,
      dir: lc.dir === 'rtl' ? 'rtl' : 'ltr',
      isDefault,
      routePrefix: prefixed ? `/${locale}/` : '/',
      docsDirRel,
      hasCustomDocsDir: Boolean(lc.docsDir),
      docsDirAbs: path.resolve(config.cwd, docsDirRel),
      title: lc.title || config.title,
      tagline: lc.tagline || config.tagline,
      footer: lc.footer ?? config.footer,
      nav: Array.isArray(lc.nav) ? lc.nav : config.nav || [],
      messages: resolveMessages(htmlLang, lc.messages),
      editBaseUrl: validateEditBaseUrl(lc.editBaseUrl, `i18n.localeConfigs.${locale}.editBaseUrl`),
      versionEditBaseUrls: normalizeVersionEditBaseUrls(lc.versionEditBaseUrls, `i18n.localeConfigs.${locale}.versionEditBaseUrls`),
      versionDocsDirs: lc.versionDocsDirs && typeof lc.versionDocsDirs === 'object' && !Array.isArray(lc.versionDocsDirs)
        ? { ...lc.versionDocsDirs }
        : {},
    });
  }

  locales.sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
  return {
    enabled: true,
    defaultLocale,
    prefixDefaultLocale: raw.prefixDefaultLocale === true,
    fallbackToDefault: raw.fallbackToDefault !== false,
    locales,
  };
}
