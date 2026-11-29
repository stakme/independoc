import { escapeHtml } from './highlight.js';
import { withBasePath } from './config.js';

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('nd-theme');if(t==='dark'||t==='light'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();`;

function renderDevReloadScript(basePath) {
  const ssePath = withBasePath('/__nulldepdoc_sse', basePath);
  return `<script>(function(){var es=new EventSource(${JSON.stringify(ssePath)});es.addEventListener('reload',function(){location.reload();});})();</script>`;
}

function renderSidebarNodes(nodes, currentRoute, basePath) {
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
        const openAttr = containsCurrent || !node.collapsed ? ' open' : '';
        const summaryContent = node.href
          ? `<a class="nd-sidebar__link" href="${escapeHtml(withBasePath(node.href, basePath))}"${
              node.href === currentRoute ? ' aria-current="page"' : ''
            }>${escapeHtml(node.label)}</a>`
          : escapeHtml(node.label);
        const childrenHtml = renderSidebarNodes(node.items, currentRoute, basePath);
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

function renderToc(headings) {
  const items = (headings || []).filter((h) => h.level === 2 || h.level === 3);
  if (items.length === 0) return '';

  const lis = items
    .map(
      (h) =>
        `<li class="nd-toc--h${h.level}"><a href="#${escapeHtml(h.id)}">${escapeHtml(h.text)}</a></li>`,
    )
    .join('\n');

  return `<aside class="nd-toc" aria-label="On this page"><div class="nd-toc__title">On this page</div><ul>\n${lis}\n</ul></aside>`;
}

function renderPagination(nav, basePath) {
  if (!nav || (!nav.prev && !nav.next)) return '';

  const prevHtml = nav.prev
    ? `<a class="nd-pagination__card" href="${escapeHtml(withBasePath(nav.prev.route, basePath))}">` +
      `<span class="nd-pagination__dir">← Previous</span>` +
      `<span class="nd-pagination__title">${escapeHtml(nav.prev.title)}</span>` +
      `</a>`
    : '';

  const nextHtml = nav.next
    ? `<a class="nd-pagination__card nd-pagination__card--next" href="${escapeHtml(withBasePath(nav.next.route, basePath))}">` +
      `<span class="nd-pagination__dir">Next →</span>` +
      `<span class="nd-pagination__title">${escapeHtml(nav.next.title)}</span>` +
      `</a>`
    : '';

  return `<nav class="nd-pagination" aria-label="Page navigation">${prevHtml}${nextHtml}</nav>`;
}

function renderNavLinks(navItems, basePath) {
  if (!Array.isArray(navItems) || navItems.length === 0) return '';
  const links = navItems
    .map((item) => {
      const href = withBasePath(item.href, basePath);
      const external = /^https?:\/\//i.test(href)
        ? ' target="_blank" rel="noopener noreferrer"'
        : '';
      return `<a href="${escapeHtml(href)}"${external}>${escapeHtml(item.label)}</a>`;
    })
    .join('');
  return `<div class="nd-nav-links">${links}</div>`;
}

/**
 * Render a full documentation HTML page.
 * @param {object} params
 */
export function renderPage({ page, config, sidebar, nav, devMode = false }) {
  const basePath = config.basePath;
  const pageTitle = page.route === '/' ? config.title : `${page.title} | ${config.title}`;
  const description = page.description || config.tagline || '';

  const themeCssHref = withBasePath('/assets/theme.css', basePath);
  const siteJsSrc = withBasePath('/assets/site.js', basePath);
  const componentsJsSrc = withBasePath('/assets/components.js', basePath);

  const customCssLink = config.customCss
    ? `<link rel="stylesheet" href="${escapeHtml(withBasePath(config.customCss, basePath))}">`
    : '';

  const customScripts = (config.customScripts || [])
    .map(
      (src) =>
        `<script type="module" src="${escapeHtml(withBasePath(src, basePath))}"></script>`,
    )
    .join('\n');

  // Only include built-in Web Components bundle on pages that actually use custom elements
  const needsBuiltInComponents = (page.customElements || []).some((tag) =>
    tag.startsWith('nd-'),
  );
  const componentsScript = needsBuiltInComponents
    ? `<script type="module" src="${escapeHtml(componentsJsSrc)}"></script>`
    : '';

  const sidebarHtml = renderSidebarNodes(sidebar, page.route, basePath);
  const tocHtml = renderToc(page.headings);
  const paginationHtml = renderPagination(nav, basePath);
  const footerHtml = config.footer
    ? `<footer class="nd-footer">${escapeHtml(config.footer)}</footer>`
    : '';

  // If the Markdown body doesn't start with an <h1>, prepend the document title as <h1>
  const hasH1 = /^<h1[\s>]/i.test(page.html.trim());
  const articleBody = hasH1 ? page.html : `<h1>${escapeHtml(page.title)}</h1>\n${page.html}`;

  return `<!DOCTYPE html>
<html lang="${escapeHtml(config.lang || 'en')}" data-base-path="${escapeHtml(basePath)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(pageTitle)}</title>
  ${description ? `<meta name="description" content="${escapeHtml(description)}">` : ''}
  <script>${THEME_INIT_SCRIPT}</script>
  <link rel="stylesheet" href="${escapeHtml(themeCssHref)}">
  ${customCssLink}
</head>
<body>
  <input type="checkbox" id="nd-nav-drawer" class="nd-nav-checkbox" aria-label="Toggle sidebar">
  <a class="nd-skip-link" href="#nd-content">Skip to main content</a>
  <header class="nd-navbar">
    <div class="nd-navbar__left">
      <label for="nd-nav-drawer" id="nd-menu-toggle" class="nd-icon-btn nd-menu-btn" aria-controls="nd-sidebar">Menu</label>
      <a class="nd-brand" href="${escapeHtml(withBasePath('/', basePath))}">${escapeHtml(config.title)}</a>
      ${renderNavLinks(config.nav, basePath)}
    </div>
    <div class="nd-navbar__right">
      <button type="button" id="nd-search-open" class="nd-search-btn" aria-label="Search documentation">
        <span>Search</span>
        <kbd>⌘K</kbd>
      </button>
      <button type="button" id="nd-theme-toggle" class="nd-icon-btn" aria-label="Toggle color theme">Theme</button>
    </div>
  </header>

  <div class="nd-shell">
    <nav id="nd-sidebar" class="nd-sidebar" aria-label="Documentation navigation">
      ${sidebarHtml}
    </nav>
    <label for="nd-nav-drawer" class="nd-sidebar-backdrop" aria-hidden="true"></label>

    <main id="nd-content" class="nd-main">
      <article class="nd-article">
        ${articleBody}
        ${paginationHtml}
        ${footerHtml}
      </article>
    </main>

    ${tocHtml}
  </div>

  <dialog id="nd-search-dialog" class="nd-search-dialog" aria-label="Search documentation">
    <div class="nd-search-dialog__head">
      <input id="nd-search-input" class="nd-search-dialog__input" type="search" placeholder="Search docs…" autocomplete="off">
      <button type="button" id="nd-search-close" class="nd-icon-btn" aria-label="Close search">Esc</button>
    </div>
    <div id="nd-search-results" class="nd-search-dialog__results" role="region" aria-live="polite"></div>
  </dialog>

  <script defer src="${escapeHtml(siteJsSrc)}"></script>
  ${componentsScript}
  ${customScripts}
  ${devMode ? renderDevReloadScript(basePath) : ''}
</body>
</html>
`;
}

/**
 * Render a standalone 404 page.
 */
export function render404Page({ config, sidebar, devMode = false }) {
  return renderPage({
    page: {
      route: '/404/',
      title: '404 — Page Not Found',
      description: 'The requested documentation page could not be found.',
      html:
        `<h1>404 — Page Not Found</h1>` +
        `<p>The page you are looking for does not exist or has been moved.</p>` +
        `<p><a href="${escapeHtml(withBasePath('/', config.basePath))}">Return to Home</a></p>`,
      headings: [],
      customElements: [],
    },
    config,
    sidebar,
    nav: null,
    devMode,
  });
}
