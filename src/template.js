import { escapeHtml } from './highlight.js';
import { withBasePath } from './config.js';
import { formatMessage, joinRoutePrefix, resolveMessages } from './i18n.js';
import { absoluteSiteUrl, resolveSeoImageUrl } from './seo.js';
import { sanitizeUrl, slugify } from './markdown.js';

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('nd-theme');if(t==='dark'||t==='light'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();`;

function renderDevReloadScript(basePath) {
  const ssePath = withBasePath('/__independoc_sse', basePath);
  return `<script>(function(){var es=new EventSource(${JSON.stringify(ssePath)});es.addEventListener('reload',function(){location.reload();});})();</script>`;
}

function renderSidebarNodes(nodes, currentRoute, basePath, collapseAll = false) {
  if (!nodes || nodes.length === 0) return '';

  const lis = nodes
    .map((node) => {
      if (node.type === 'doc') {
        const active = node.route === currentRoute ? ' aria-current="page"' : '';
        const href = withBasePath(node.route, basePath);
        return `<li><a class="nd-sidebar__link" href="${escapeHtml(href)}"${active}>${escapeHtml(node.label)}</a></li>`;
      }

      if (node.type === 'category') {
        const containsCurrent = categoryContainsRoute(node, currentRoute);
        const openAttr = collapseAll ? '' : containsCurrent || !node.collapsed ? ' open' : '';
        const summaryContent = node.href
          ? `<a class="nd-sidebar__link" href="${escapeHtml(withBasePath(node.href, basePath))}"${
              node.href === currentRoute ? ' aria-current="page"' : ''
            }>${escapeHtml(node.label)}</a>`
          : escapeHtml(node.label);
        const childrenHtml = renderSidebarNodes(node.items, currentRoute, basePath, collapseAll);
        return (
          `<li><details class="nd-sidebar__group"${openAttr}>` +
          `<summary>${summaryContent}</summary>` +
          `${childrenHtml}` +
          `</details></li>`
        );
      }

      return '';
    })
    .join('\n');

  return `<ul>\n${lis}\n</ul>`;
}

function categoryContainsRoute(category, route) {
  if (category.href === route) return true;
  for (const child of category.items || []) {
    if (child.type === 'doc' && child.route === route) return true;
    if (child.type === 'category' && categoryContainsRoute(child, route)) return true;
  }
  return false;
}

function renderToc(headings, messages) {
  const items = (headings || []).filter((h) => h.level === 2 || h.level === 3);
  if (items.length === 0) return '';

  const lis = items
    .map(
      (h) =>
        `<li class="nd-toc--h${h.level}"><a href="#${escapeHtml(h.id)}">${escapeHtml(h.text)}</a></li>`,
    )
    .join('\n');

  return `<aside class="nd-toc" aria-label="${escapeHtml(messages.onThisPage)}"><div class="nd-toc__title">${escapeHtml(messages.onThisPage)}</div><ul>\n${lis}\n</ul></aside>`;
}

function renderPagination(nav, basePath, messages) {
  if (!nav || (!nav.prev && !nav.next)) return '';

  const prevHtml = nav.prev
    ? `<a class="nd-pagination__card" href="${escapeHtml(withBasePath(nav.prev.route, basePath))}">` +
      `<span class="nd-pagination__dir">${escapeHtml(messages.previous)}</span>` +
      `<span class="nd-pagination__title">${escapeHtml(nav.prev.title)}</span>` +
      `</a>`
    : '';

  const nextHtml = nav.next
    ? `<a class="nd-pagination__card nd-pagination__card--next" href="${escapeHtml(withBasePath(nav.next.route, basePath))}">` +
      `<span class="nd-pagination__dir">${escapeHtml(messages.next)}</span>` +
      `<span class="nd-pagination__title">${escapeHtml(nav.next.title)}</span>` +
      `</a>`
    : '';

  return `<nav class="nd-pagination" aria-label="${escapeHtml(messages.pageNavigation)}">${prevHtml}${nextHtml}</nav>`;
}

function splitHrefSuffix(href) {
  const hashIndex = href.indexOf('#');
  const beforeHash = hashIndex >= 0 ? href.slice(0, hashIndex) : href;
  const hash = hashIndex >= 0 ? href.slice(hashIndex) : '';
  const queryIndex = beforeHash.indexOf('?');
  const pathname = queryIndex >= 0 ? beforeHash.slice(0, queryIndex) : beforeHash;
  const query = queryIndex >= 0 ? beforeHash.slice(queryIndex) : '';
  return { pathname, suffix: `${query}${hash}` };
}

function hasExplicitContextPrefix(pathname, contexts) {
  return (contexts || [])
    .map((ctx) => ctx.routePrefix)
    .filter((prefix) => prefix && prefix !== '/')
    .some((prefix) => pathname === prefix.slice(0, -1) || pathname.startsWith(prefix));
}

export function localizeInternalHref(href, context, contexts = []) {
  if (!href || /^(?:https?:|mailto:|tel:|#|\/\/)/i.test(href)) return href;
  const { pathname, suffix } = splitHrefSuffix(href);
  if (!pathname.startsWith('/')) return href;
  if (hasExplicitContextPrefix(pathname, contexts)) return pathname + suffix;
  const lastSegment = pathname.split('/').filter(Boolean).pop() || '';
  if (/\.[A-Za-z0-9][A-Za-z0-9-]*$/.test(lastSegment)) return pathname + suffix;
  return joinRoutePrefix(context.routePrefix, pathname) + suffix;
}

function renderNavLinks(navItems, basePath, context, contexts, className = 'nd-nav-links') {
  if (!Array.isArray(navItems) || navItems.length === 0) return '';
  const links = navItems
    .map((item) => {
      const localized = localizeInternalHref(item.href, context, contexts);
      const href = withBasePath(localized, basePath);
      const external = /^https?:\/\//i.test(href)
        ? ' target="_blank" rel="noopener noreferrer"'
        : '';
      return `<a href="${escapeHtml(href)}"${external}>${escapeHtml(item.label)}</a>`;
    })
    .join('');
  return `<div class="${escapeHtml(className)}">${links}</div>`;
}

function renderBreadcrumbs(page, context, basePath, messages, enabled) {
  if (!enabled || page.route === context.routePrefix) return '';
  const trail = [
    { label: messages.home || 'Home', route: context.routePrefix },
    ...(page.breadcrumbs || []),
  ];
  const items = trail
    .map((item, index) => {
      const current = index === trail.length - 1;
      const label = `<span>${escapeHtml(item.label)}</span>`;
      const content = !current && item.route
        ? `<a href="${escapeHtml(withBasePath(item.route, basePath))}">${label}</a>`
        : `${label}${current ? `<span class="nd-sr-only"> ${escapeHtml(messages.current)}</span>` : ''}`;
      return `<li${current ? ' aria-current="page"' : ''}>${content}</li>`;
    })
    .join('');
  return `<nav class="nd-breadcrumbs" aria-label="${escapeHtml(messages.breadcrumb)}"><ol>${items}</ol></nav>`;
}

function tagRoute(config, context, tag) {
  const base = (config.tags?.baseRoute || '/tags/').replace(/^\/+|\/+$/g, '');
  return joinRoutePrefix(context.routePrefix, `/${base}/${slugify(tag)}/`);
}

function renderTags(page, config, context, basePath, messages) {
  if (!config.tags?.enabled || !Array.isArray(page.tags) || page.tags.length === 0) return '';
  const seen = new Set();
  const links = [];
  for (const rawTag of page.tags) {
    const tag = String(rawTag);
    const slug = slugify(tag);
    if (seen.has(slug)) continue;
    seen.add(slug);
    links.push(
      `<a class="nd-tag" href="${escapeHtml(withBasePath(tagRoute(config, context, tag), basePath))}">${escapeHtml(tag)}</a>`,
    );
  }
  if (links.length === 0) return '';
  return `<div class="nd-tags" aria-label="${escapeHtml(messages.tags)}">${links.join('')}</div>`;
}

const LANGUAGE_ICON = '<svg class="nd-switcher__icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><circle cx="8" cy="8" r="6.25"></circle><path d="M1.75 8h12.5M8 1.75c1.65 1.55 2.45 3.65 2.45 6.25S9.65 12.7 8 14.25C6.35 12.7 5.55 10.6 5.55 8S6.35 3.3 8 1.75Z"></path></svg>';

function renderSwitcher({ className, label, currentLabel, targets, iconHtml = '' }) {
  if (!targets || targets.length === 0) return '';
  const items = targets
    .map((target) => {
      const current = target.current ? ' aria-current="true"' : '';
      return `<a href="${escapeHtml(target.href)}"${current}>${escapeHtml(target.label)}</a>`;
    })
    .join('');
  return `<details class="nd-switcher ${escapeHtml(className)}"><summary>${iconHtml}<span class="nd-sr-only">${escapeHtml(label)}: </span><span class="nd-switcher__current">${escapeHtml(currentLabel)}</span></summary><div class="nd-switcher__menu">${items}</div></details>`;
}

function renderVersionBanner(page, context, messages, basePath) {
  if (!context.version?.banner) return '';
  const kind = context.version.banner === 'unreleased' ? 'unreleasedVersion' : 'unmaintainedVersion';
  const link = page.latestVersionRoute
    ? `<p><a href="${escapeHtml(withBasePath(page.latestVersionRoute, basePath))}">${escapeHtml(messages.latestVersionLink)}</a></p>`
    : '';
  return `<aside class="nd-callout nd-callout--warning nd-version-banner" data-version-banner="${escapeHtml(context.version.banner)}"><div class="nd-callout__body"><p>${escapeHtml(messages[kind])}</p>${link}</div></aside>`;
}

function renderFallbackBanner(page, messages) {
  if (!page.fallbackFrom) return '';
  return `<aside class="nd-callout nd-callout--info nd-fallback-banner" data-fallback-locale="${escapeHtml(page.fallbackFrom)}"><div class="nd-callout__body"><p>${escapeHtml(messages.untranslatedFallback)}</p></div></aside>`;
}

function renderPageMeta(page, config, messages, context) {
  const parts = [];
  const customEditUrl = page.frontmatter?.custom_edit_url;
  const editBaseUrl = page.sourceEditBaseUrl ?? context?.editBaseUrl ?? config.editBaseUrl;
  const editUrl = customEditUrl === null || customEditUrl === false
    ? null
    : typeof customEditUrl === 'string' && customEditUrl.trim()
      ? sanitizeUrl(customEditUrl)
      : editBaseUrl && page.relFromDocs
        ? sanitizeUrl(`${String(editBaseUrl).replace(/\/+$/, '')}/${page.relFromDocs.split('/').map(encodeURIComponent).join('/')}`)
        : null;
  if (editUrl) {
    parts.push(`<a class="nd-edit-link" href="${escapeHtml(editUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(messages.editThisPage)}</a>`);
  }
  if (config.showLastUpdated && page.lastUpdated) {
    const dateText = page.lastUpdated.slice(0, 10);
    parts.push(`<span class="nd-last-updated">${escapeHtml(messages.lastUpdated)}: <time datetime="${escapeHtml(page.lastUpdated)}">${escapeHtml(dateText)}</time></span>`);
  }
  if (parts.length === 0) return '';
  return `<div class="nd-page-meta">${parts.join('<span aria-hidden="true"> · </span>')}</div>`;
}

function renderSeoHead({ page, config }) {
  const description = page.description || config.tagline || '';
  const canonical = config.siteUrl && !page.noindex ? absoluteSiteUrl(config, page.route) : '';
  const image = resolveSeoImageUrl(config, page.frontmatter?.image || config.seo?.ogImage || '');
  const lines = [];
  if (page.noindex) lines.push('<meta name="robots" content="noindex">');
  if (canonical) {
    lines.push(`<link rel="canonical" href="${escapeHtml(canonical)}">`);
    lines.push(`<meta property="og:url" content="${escapeHtml(canonical)}">`);
  }
  lines.push(`<meta property="og:type" content="${page.route === '/' || page.isGenerated ? 'website' : 'article'}">`);
  lines.push(`<meta property="og:site_name" content="${escapeHtml(config.title)}">`);
  lines.push(`<meta property="og:title" content="${escapeHtml(page.title)}">`);
  if (description) lines.push(`<meta property="og:description" content="${escapeHtml(description)}">`);
  if (image) {
    lines.push(`<meta property="og:image" content="${escapeHtml(image)}">`);
    lines.push(`<meta name="twitter:card" content="${escapeHtml(config.seo?.twitterCard || 'summary_large_image')}">`);
  }
  return lines.join('\n  ');
}

function renderAlternateLinks(alternates, config) {
  return (alternates || [])
    .map((alt) => {
      const href = config.siteUrl ? absoluteSiteUrl(config, alt.route) : withBasePath(alt.route, config.basePath);
      return `<link rel="alternate" hreflang="${escapeHtml(alt.hreflang)}" href="${escapeHtml(href)}">`;
    })
    .join('\n  ');
}

function defaultContext(config) {
  return {
    key: 'default',
    routePrefix: '/',
    rootRoute: '/',
    searchIndexRoute: config.search?.mode === 'sharded' ? '/search-manifest.json' : '/search-index.json',
    locale: {
      locale: config.lang || 'en',
      htmlLang: config.lang || 'en',
      dir: 'ltr',
      messages: resolveMessages(config.lang || 'en'),
    },
    version: { key: 'default', isLatest: true },
  };
}

function renderBottomLink(config, context, contexts, basePath) {
  const link = config.bottomLink;
  if (!link || !link.label || !link.href) return '';
  const href = sanitizeUrl(link.href);
  if (!href) return '';
  const localized = localizeInternalHref(href, context, contexts);
  const finalHref = withBasePath(localized, basePath);
  const external = /^https?:\/\//i.test(finalHref) ? ' target="_blank" rel="noopener noreferrer"' : '';
  return `<div class="nd-bottom-link"><a href="${escapeHtml(finalHref)}"${external}>${escapeHtml(link.label)}</a></div>`;
}

function inlineJsonForScript(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

function renderBrowserLanguageBannerData(config, context, languageTargets, basePath) {
  if (config.i18n?.browserLanguageBanner !== true || languageTargets.length < 2) return '';
  const targets = languageTargets
    .filter((target) => target.locale && (target.current || target.exact))
    .map((target) => ({
      locale: target.locale,
      htmlLang: target.htmlLang || target.locale,
      label: target.label,
      href: withBasePath(target.route, basePath),
      current: Boolean(target.current),
      exact: Boolean(target.exact),
      suggestion: target.languageSuggestion,
      action: target.languageSuggestionAction,
      dismiss: target.languageSuggestionDismiss,
    }));
  return `<script type="application/json" id="nd-language-banner-data">${inlineJsonForScript({
    currentLocale: context.locale?.locale || '',
    currentHtmlLang: context.locale?.htmlLang || '',
    targets,
  })}</script>`;
}

/**
 * Render a full documentation HTML page.
 * @param {object} params
 */
export function renderPage({
  page,
  config,
  sidebar,
  nav,
  devMode = false,
  context = null,
  contexts = [],
  languageTargets = [],
  versionTargets = [],
  alternateLinks = [],
}) {
  const ctx = context || defaultContext(config);
  const allContexts = contexts.length > 0 ? contexts : [ctx];
  const messages = ctx.locale?.messages || resolveMessages(config.lang || 'en');
  const basePath = config.basePath;
  const localizedConfig = {
    ...config,
    title: ctx.locale?.title || config.title,
    tagline: ctx.locale?.tagline || config.tagline,
    footer: ctx.locale && Object.hasOwn(ctx.locale, 'footer') ? ctx.locale.footer : config.footer,
    nav: ctx.locale?.nav || config.nav,
  };
  const pageTitle = page.route === ctx.routePrefix ? localizedConfig.title : `${page.title} | ${localizedConfig.title}`;
  const description = page.description || localizedConfig.tagline || '';

  const themeCssHref = withBasePath('/assets/theme.css', basePath);
  const siteJsSrc = withBasePath('/assets/site.js', basePath);
  const componentsJsSrc = withBasePath('/assets/components.js', basePath);

  const customCssLink = localizedConfig.customCss
    ? `<link rel="stylesheet" href="${escapeHtml(withBasePath(localizedConfig.customCss, basePath))}">`
    : '';

  const customScripts = (localizedConfig.customScripts || [])
    .map(
      (src) =>
        `<script type="module" src="${escapeHtml(withBasePath(src, basePath))}"></script>`,
    )
    .join('\n');

  const needsBuiltInComponents = (page.customElements || []).some((tag) =>
    tag.startsWith('nd-'),
  );
  const componentsScript = needsBuiltInComponents
    ? `<script type="module" src="${escapeHtml(componentsJsSrc)}"></script>`
    : '';

  const sidebarHtml = renderSidebarNodes(
    sidebar,
    page.route,
    basePath,
    localizedConfig.sidebar?.initialState === 'collapsed',
  );
  const tocHtml = renderToc(page.headings, messages);
  const paginationHtml = renderPagination(nav, basePath, messages);
  const footerText = typeof localizedConfig.footer === 'string' ? localizedConfig.footer.trim() : '';
  const footerHtml = footerText
    ? `<footer class="nd-footer">${escapeHtml(footerText)}</footer>`
    : '';

  const hasH1 = /^<h1[\s>]/i.test(page.html.trim());
  const articleBody = hasH1 ? page.html : `<h1>${escapeHtml(page.title)}</h1>\n${page.html}`;
  const breadcrumbsHtml = renderBreadcrumbs(page, ctx, basePath, messages, localizedConfig.breadcrumbs !== false);
  const tagsHtml = renderTags(page, localizedConfig, ctx, basePath, messages);
  const pageMetaHtml = renderPageMeta(page, localizedConfig, messages, ctx);
  const fallbackBannerHtml = renderFallbackBanner(page, messages);
  const versionBannerHtml = renderVersionBanner(page, ctx, messages, basePath);

  const languageSwitcher = renderSwitcher({
    className: 'nd-lang-switcher',
    label: messages.language,
    iconHtml: LANGUAGE_ICON,
    currentLabel: ctx.locale?.label || ctx.locale?.locale || '',
    targets: languageTargets.map((target) => ({
      ...target,
      href: withBasePath(target.route, basePath),
    })),
  });
  const versionSwitcher = renderSwitcher({
    className: 'nd-version-switcher',
    label: messages.version,
    currentLabel: ctx.version?.label || '',
    targets: versionTargets.map((target) => ({
      ...target,
      href: withBasePath(target.route, basePath),
    })),
  });

  const htmlLang = ctx.locale?.htmlLang || localizedConfig.lang || 'en';
  const htmlDir = ctx.locale?.dir === 'rtl' ? 'rtl' : 'ltr';
  const searchIndexRoute = ctx.searchIndexRoute || '/search-index.json';
  const seoHead = renderSeoHead({ page, config: localizedConfig });
  const alternateHead = renderAlternateLinks(alternateLinks, localizedConfig);
  const browserLanguageBannerData = renderBrowserLanguageBannerData(localizedConfig, ctx, languageTargets, basePath);

  return `<!DOCTYPE html>
<html lang="${escapeHtml(htmlLang)}" dir="${htmlDir}" data-base-path="${escapeHtml(basePath)}" data-search-index="${escapeHtml(searchIndexRoute)}" data-i18n-search-empty="${escapeHtml(messages.searchEmpty)}" data-i18n-search-no-results="${escapeHtml(messages.searchNoResults)}" data-i18n-search-loading="${escapeHtml(messages.searchLoading)}" data-i18n-search-error="${escapeHtml(messages.searchError)}" data-i18n-copied="${escapeHtml(messages.copied)}" data-i18n-copy-error="${escapeHtml(messages.copyError)}" data-i18n-light="${escapeHtml(messages.light)}" data-i18n-dark="${escapeHtml(messages.dark)}" data-i18n-switch-to-light-mode="${escapeHtml(messages.switchToLightMode)}" data-i18n-switch-to-dark-mode="${escapeHtml(messages.switchToDarkMode)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(pageTitle)}</title>
  ${description ? `<meta name="description" content="${escapeHtml(description)}">` : ''}
  ${seoHead}
  ${alternateHead}
  <script>${THEME_INIT_SCRIPT}</script>
  <link rel="stylesheet" href="${escapeHtml(themeCssHref)}">
  ${customCssLink}
  <noscript><style>#nd-search-open,#nd-theme-toggle,.nd-copy-btn{display:none!important}</style></noscript>
</head>
<body>
  <a class="nd-skip-link" href="#nd-content">${escapeHtml(messages.skipToContent)}</a>
  <input type="checkbox" id="nd-nav-drawer" class="nd-nav-checkbox" aria-label="${escapeHtml(messages.toggleSidebar)}">
  <header class="nd-navbar">
    <div class="nd-navbar__left">
      <label for="nd-nav-drawer" id="nd-menu-toggle" class="nd-icon-btn nd-menu-btn" aria-controls="nd-sidebar"><span class="nd-icon-glyph" aria-hidden="true">☰</span><span class="nd-control-label">${escapeHtml(messages.menu)}</span></label>
      <a class="nd-brand" href="${escapeHtml(withBasePath(ctx.routePrefix, basePath))}">${escapeHtml(localizedConfig.title)}</a>
      ${renderNavLinks(localizedConfig.nav, basePath, ctx, allContexts)}
    </div>
    <div class="nd-navbar__right">
      ${languageSwitcher}
      ${versionSwitcher}
      <button type="button" id="nd-search-open" class="nd-search-btn" aria-label="${escapeHtml(messages.searchDocumentation)}">
        <span class="nd-icon-glyph" aria-hidden="true">⌕</span>
        <span class="nd-control-label">${escapeHtml(messages.search)}</span>
        <kbd>⌘K</kbd>
      </button>
      <button type="button" id="nd-theme-toggle" class="nd-icon-btn" aria-label="${escapeHtml(messages.theme)}"><span class="nd-icon-glyph" aria-hidden="true">◐</span><span class="nd-control-label">${escapeHtml(messages.theme)}</span></button>
    </div>
  </header>

  <div class="nd-shell">
    <nav id="nd-sidebar" class="nd-sidebar" aria-label="${escapeHtml(messages.documentationNavigation)}">
      ${renderNavLinks(localizedConfig.nav, basePath, ctx, allContexts, 'nd-sidebar__nav-links')}
      ${sidebarHtml}
    </nav>
    <label for="nd-nav-drawer" class="nd-sidebar-backdrop" aria-hidden="true"></label>

    <main id="nd-content" class="nd-main">
      <article class="nd-article">
        ${breadcrumbsHtml}
        ${fallbackBannerHtml}
        ${versionBannerHtml}
        ${articleBody}
        ${tagsHtml}
        ${pageMetaHtml}
        ${paginationHtml}
        ${renderBottomLink(localizedConfig, ctx, allContexts, basePath)}
        ${footerHtml}
      </article>
    </main>

    ${tocHtml}
  </div>

  <dialog id="nd-search-dialog" class="nd-search-dialog" aria-label="${escapeHtml(messages.searchDocumentation)}">
    <div class="nd-search-dialog__head">
      <input id="nd-search-input" class="nd-search-dialog__input" type="search" placeholder="${escapeHtml(messages.searchPlaceholder)}" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="nd-search-results" aria-activedescendant="">
      <button type="button" id="nd-search-close" class="nd-icon-btn" aria-label="${escapeHtml(messages.closeSearch)}">Esc</button>
    </div>
    <div id="nd-search-results" class="nd-search-dialog__results" role="listbox" aria-live="polite"></div>
  </dialog>

  ${browserLanguageBannerData}
  <script type="module" src="${escapeHtml(siteJsSrc)}"></script>
  ${componentsScript}
  ${customScripts}
  ${devMode ? renderDevReloadScript(basePath) : ''}
</body>
</html>
`;
}

export function renderTagsIndexPage({ config, context, sidebar, tags, devMode = false, languageTargets = [], versionTargets = [], alternateLinks = [], contexts = [] }) {
  const rows = tags
    .map((tag) => `<li><a class="nd-tag" href="${escapeHtml(withBasePath(tag.route, config.basePath))}">${escapeHtml(tag.label)}</a> <span class="nd-tag-count">${tag.count}</span></li>`)
    .join('\n');
  const base = (config.tags?.baseRoute || '/tags/').replace(/^\/+|\/+$/g, '');
  const route = joinRoutePrefix(context.routePrefix, `/${base}/`);
  const messages = context.locale?.messages || resolveMessages(config.lang || 'en');
  const tagsLabel = messages.tags;
  return renderPage({
    page: {
      route,
      logicalRoute: `/${base}/`,
      title: tagsLabel,
      description: messages.allDocumentationTags,
      html: `<h1>${escapeHtml(tagsLabel)}</h1><ul class="nd-tag-list">\n${rows}\n</ul>`,
      breadcrumbs: [{ label: tagsLabel }],
      headings: [],
      customElements: [],
      isGenerated: true,
    },
    config,
    sidebar,
    nav: null,
    devMode,
    context,
    contexts,
    languageTargets,
    versionTargets,
    alternateLinks,
  });
}

export function renderTagPage({ config, context, sidebar, tag, devMode = false, languageTargets = [], versionTargets = [], alternateLinks = [], contexts = [] }) {
  const rows = tag.pages
    .map((page) => `<li><a href="${escapeHtml(withBasePath(page.route, config.basePath))}">${escapeHtml(page.title)}</a>${page.description ? `<p>${escapeHtml(page.description)}</p>` : ''}</li>`)
    .join('\n');
  const base = (config.tags?.baseRoute || '/tags/').replace(/^\/+|\/+$/g, '');
  const tagsIndexRoute = joinRoutePrefix(context.routePrefix, `/${base}/`);
  const messages = context.locale?.messages || resolveMessages(config.lang || 'en');
  const tagsLabel = messages.tags;
  return renderPage({
    page: {
      route: tag.route,
      logicalRoute: tag.logicalRoute || tag.route,
      title: `${tagsLabel}: ${tag.label}`,
      description: formatMessage(messages.documentationTagged, { tag: tag.label }),
      html: `<h1>${escapeHtml(tagsLabel)}: ${escapeHtml(tag.label)}</h1><ul class="nd-tag-page-list">\n${rows}\n</ul>`,
      breadcrumbs: [
        { label: tagsLabel, route: tagsIndexRoute },
        { label: tag.label },
      ],
      headings: [],
      customElements: [],
      isGenerated: true,
    },
    config,
    sidebar,
    nav: null,
    devMode,
    context,
    contexts,
    languageTargets,
    versionTargets,
    alternateLinks,
  });
}

/**
 * Render a standalone 404 page.
 */
export function render404Page({ config, sidebar, devMode = false, context = null, contexts = [], languageTargets = [], versionTargets = [], alternateLinks = [] }) {
  const ctx = context || defaultContext(config);
  const messages = ctx.locale?.messages || resolveMessages(config.lang || 'en');
  return renderPage({
    page: {
      route: '/404/',
      logicalRoute: '/404/',
      title: messages.notFoundTitle,
      description: messages.notFoundDescription,
      html:
        `<h1>${escapeHtml(messages.notFoundTitle)}</h1>` +
        `<p>${escapeHtml(messages.notFoundBody)}</p>` +
        `<p><a href="${escapeHtml(withBasePath(ctx.routePrefix, config.basePath))}">${escapeHtml(messages.returnHome)}</a></p>`,
      headings: [],
      customElements: [],
      noindex: true,
    },
    config,
    sidebar,
    nav: null,
    devMode,
    context: ctx,
    contexts,
    languageTargets,
    versionTargets,
    alternateLinks,
  });
}
