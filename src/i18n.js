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
    searchDocumentation: 'Search documentation',
    toggleSidebar: 'Toggle sidebar',
    documentationNavigation: 'Documentation navigation',
    closeSearch: 'Close search',
    pageNavigation: 'Page navigation',
    current: '(current)',
    allDocumentationTags: 'All documentation tags',
    documentationTagged: 'Documentation tagged {tag}',
    notFoundDescription: 'The requested documentation page could not be found.',
    copyCode: 'Copy code',
    headingAnchor: 'Link to {heading}',
    switchToLightMode: 'Switch to light mode',
    switchToDarkMode: 'Switch to dark mode',
    admonitionNote: 'Note',
    admonitionTip: 'Tip',
    admonitionInfo: 'Info',
    admonitionWarning: 'Warning',
    admonitionCaution: 'Caution',
    admonitionDanger: 'Danger',
    languageSuggestion: 'This page is available in another language.',
    languageSuggestionAction: 'View in {language}',
    languageSuggestionDismiss: 'Dismiss language suggestion',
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
    searchDocumentation: 'ドキュメントを検索',
    toggleSidebar: 'サイドバーを開閉',
    documentationNavigation: 'ドキュメントナビゲーション',
    closeSearch: '検索を閉じる',
    pageNavigation: 'ページナビゲーション',
    current: '（現在のページ）',
    allDocumentationTags: 'すべてのドキュメントタグ',
    documentationTagged: 'タグ「{tag}」のドキュメント',
    notFoundDescription: '要求されたドキュメントページは見つかりませんでした。',
    copyCode: 'コードをコピー',
    headingAnchor: '「{heading}」へのリンク',
    switchToLightMode: 'ライトモードに切り替え',
    switchToDarkMode: 'ダークモードに切り替え',
    admonitionNote: '注記',
    admonitionTip: 'ヒント',
    admonitionInfo: '情報',
    admonitionWarning: '警告',
    admonitionCaution: '注意',
    admonitionDanger: '危険',
    languageSuggestion: 'このページは他の言語でも利用できます。',
    languageSuggestionAction: '{language}で表示',
    languageSuggestionDismiss: '言語案内を閉じる',
  }),
  zh: Object.freeze({
    skipToContent: '跳转到正文',
    menu: '菜单',
    search: '搜索',
    searchPlaceholder: '搜索文档…',
    searchEmpty: '输入关键词以搜索文档…',
    searchNoResults: '未找到匹配的文档。',
    searchLoading: '正在搜索…',
    searchError: '无法加载搜索数据。按 Enter 键重试。',
    onThisPage: '本页目录',
    previous: '← 上一页',
    next: '下一页 →',
    theme: '主题',
    light: '浅色',
    dark: '深色',
    copy: '复制',
    copied: '已复制',
    copyError: '复制失败',
    notFoundTitle: '404 — 页面未找到',
    notFoundBody: '您访问的页面不存在或已被移动。',
    returnHome: '返回首页',
    editThisPage: '编辑此页',
    lastUpdated: '最后更新',
    tags: '标签',
    language: '语言',
    version: '版本',
    untranslatedFallback: '此页面尚未翻译，当前显示默认语言内容。',
    unmaintainedVersion: '此文档对应较旧的版本。',
    unreleasedVersion: '此文档对应尚未发布的版本。',
    latestVersionLink: '查看此页面的最新版本',
    breadcrumb: '面包屑导航',
    home: '首页',
    searchDocumentation: '搜索文档',
    toggleSidebar: '切换侧边栏',
    documentationNavigation: '文档导航',
    closeSearch: '关闭搜索',
    pageNavigation: '页面导航',
    current: '（当前页面）',
    allDocumentationTags: '所有文档标签',
    documentationTagged: '带有标签“{tag}”的文档',
    notFoundDescription: '找不到请求的文档页面。',
    copyCode: '复制代码',
    headingAnchor: '链接到“{heading}”',
    switchToLightMode: '切换到浅色模式',
    switchToDarkMode: '切换到深色模式',
    admonitionNote: '备注',
    admonitionTip: '提示',
    admonitionInfo: '信息',
    admonitionWarning: '警告',
    admonitionCaution: '注意',
    admonitionDanger: '危险',
    languageSuggestion: '此页面提供其他语言版本。',
    languageSuggestionAction: '以{language}查看',
    languageSuggestionDismiss: '关闭语言提示',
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

export function formatMessage(template, values = {}) {
  return String(template || '').replace(/\{([A-Za-z0-9_]+)\}/g, (match, key) =>
    Object.hasOwn(values, key) ? String(values[key]) : match,
  );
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
  const defaultFooter = config.footer === null || config.footer === false || config.footer === undefined ? '' : config.footer;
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
          footer: defaultFooter,
          nav: config.nav || [],
          messages: resolveMessages(config.lang || 'en'),
          editBaseUrl: '',
          versionEditBaseUrls: {},
          versionDocsDirs: {},
        },
      ],
    };
  }

  if (raw.browserLanguageBanner !== undefined && typeof raw.browserLanguageBanner !== 'boolean') {
    throw new Error('Invalid i18n.browserLanguageBanner: expected a boolean.');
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
    let localeFooter = defaultFooter;
    if (Object.hasOwn(lc, 'footer')) {
      if (lc.footer === null || lc.footer === false || lc.footer === undefined) {
        localeFooter = '';
      } else if (typeof lc.footer === 'string') {
        localeFooter = lc.footer;
      } else {
        throw new Error(`Invalid i18n.localeConfigs.${locale}.footer: expected a string, false, or null.`);
      }
    }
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
      footer: localeFooter,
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
    browserLanguageBanner: raw.browserLanguageBanner === true,
    locales,
  };
}
