/* independoc minimal site runtime — theme toggle, mobile drawer, code copy, local search, scroll spy */

import { createSearchEngine, MissingSearchAssetError, parseSearchQuery, renderSearchResults } from './search.js';
import { findLanguageTarget } from './language-match.js';

(() => {
  const root = document.documentElement;
  const basePath = root.dataset.basePath || '/';
  const messages = {
    searchEmpty: root.dataset.i18nSearchEmpty || 'Type keywords to search docs…',
    searchNoResults: root.dataset.i18nSearchNoResults || 'No matching documents found.',
    searchLoading: root.dataset.i18nSearchLoading || 'Searching…',
    searchError: root.dataset.i18nSearchError || 'Search could not load. Press Enter to retry.',
    copied: root.dataset.i18nCopied || 'Copied!',
    copyError: root.dataset.i18nCopyError || 'Error',
    light: root.dataset.i18nLight || 'Light',
    dark: root.dataset.i18nDark || 'Dark',
    switchToLightMode: root.dataset.i18nSwitchToLightMode || 'Switch to light mode',
    switchToDarkMode: root.dataset.i18nSwitchToDarkMode || 'Switch to dark mode',
  };

  function withBase(route) {
    if (!route) return route;
    if (/^(?:https?:|mailto:|tel:|#|\/\/)/i.test(route)) return route;
    const clean = route.startsWith('/') ? route.slice(1) : route;
    return `${basePath}${clean}`;
  }

  // Browser language banner progressive enhancement. This is emitted only when
  // i18n.browserLanguageBanner is enabled and never rewrites the current URL.
  const languageBannerStorageKey = `nd-language-banner-seen:${basePath}`;
  const languageBannerDataElement = document.getElementById('nd-language-banner-data');
  let languageBannerData = null;
  if (languageBannerDataElement) {
    try {
      languageBannerData = JSON.parse(languageBannerDataElement.textContent || '{}');
    } catch {
      languageBannerData = null;
    }
  }

  function markLanguageBannerSeen() {
    try {
      localStorage.setItem(languageBannerStorageKey, '1');
    } catch {
      // ignore
    }
  }

  function languageBannerSeen() {
    try {
      return localStorage.getItem(languageBannerStorageKey) === '1';
    } catch {
      return false;
    }
  }

  if (languageBannerData) {
    document.addEventListener('click', (event) => {
      if (event.target.closest?.('.nd-lang-switcher .nd-switcher__menu a')) {
        markLanguageBannerSeen();
      }
    });

    if (!languageBannerSeen()) {
      const browserLanguages = Array.isArray(navigator.languages) && navigator.languages.length > 0
        ? navigator.languages
        : [navigator.language];
      const target = findLanguageTarget(browserLanguages, languageBannerData.targets || []);
      if (target && target.href) {
        markLanguageBannerSeen();
        const banner = document.createElement('div');
        banner.className = 'nd-language-banner';
        banner.setAttribute('role', 'region');
        banner.setAttribute('aria-label', target.suggestion || target.label || 'Language suggestion');

        const text = document.createElement('span');
        text.className = 'nd-language-banner__message';
        text.textContent = target.suggestion || '';

        const link = document.createElement('a');
        link.className = 'nd-language-banner__action';
        link.href = target.href;
        link.textContent = target.action || target.label;
        link.addEventListener('click', markLanguageBannerSeen);

        const dismiss = document.createElement('button');
        dismiss.type = 'button';
        dismiss.className = 'nd-language-banner__dismiss';
        dismiss.setAttribute('aria-label', target.dismiss || 'Dismiss');
        dismiss.textContent = '×';
        dismiss.addEventListener('click', () => {
          markLanguageBannerSeen();
          banner.remove();
          root.style.setProperty('--nd-language-banner-offset', '0px');
        });

        banner.append(text, link, dismiss);
        const skipLink = document.body.querySelector(':scope > .nd-skip-link');
        if (skipLink) skipLink.after(banner);
        else document.body.prepend(banner);

        const updateBannerOffset = () => {
          if (!banner.isConnected) {
            root.style.setProperty('--nd-language-banner-offset', '0px');
            return;
          }
          const height = banner.getBoundingClientRect().height;
          const visibleHeight = Math.max(0, Math.min(height, height - window.scrollY));
          root.style.setProperty('--nd-language-banner-offset', `${visibleHeight}px`);
        };
        updateBannerOffset();
        window.addEventListener('scroll', updateBannerOffset, { passive: true });
        window.addEventListener('resize', updateBannerOffset);
        if ('ResizeObserver' in window) {
          new ResizeObserver(updateBannerOffset).observe(banner);
        }
      }
    }
  }

  // 1. Theme toggle
  const themeBtn = document.getElementById('nd-theme-toggle');
  function currentTheme() {
    const explicit = root.getAttribute('data-theme');
    if (explicit === 'dark' || explicit === 'light') return explicit;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function updateThemeButton() {
    if (!themeBtn) return;
    const isDark = currentTheme() === 'dark';
    const label = themeBtn.querySelector('.nd-control-label');
    if (label) label.textContent = isDark ? messages.light : messages.dark;
    else themeBtn.textContent = isDark ? messages.light : messages.dark;
    themeBtn.setAttribute('aria-label', isDark ? messages.switchToLightMode : messages.switchToDarkMode);
  }
  if (themeBtn) {
    updateThemeButton();
    themeBtn.addEventListener('click', () => {
      const next = currentTheme() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try {
        localStorage.setItem('nd-theme', next);
      } catch {
        // ignore
      }
      updateThemeButton();
    });
  }

  // 2. Mobile sidebar drawer progressive enhancement (works without JS via CSS checkbox)
  const navDrawer = document.getElementById('nd-nav-drawer');
  if (navDrawer) {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && navDrawer.checked) {
        navDrawer.checked = false;
      }
    });
  }

  // 3. Dropdown progressive enhancement for language/version switchers
  document.addEventListener('click', (e) => {
    document.querySelectorAll('.nd-switcher[open]').forEach((details) => {
      if (!details.contains(e.target)) details.open = false;
    });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    document.querySelectorAll('.nd-switcher[open]').forEach((details) => {
      details.open = false;
    });
  });

  // 4. Copy code button. Line numbers are CSS-generated and never copied; deleted
  // diff lines, diff hunk headers, and diff prefix markers are excluded from copied text.
  function extractCodeLineText(line) {
    if (!line.querySelector?.('.nd-code__diff-prefix')) return line.textContent || '';
    const clone = line.cloneNode(true);
    clone.querySelectorAll('.nd-code__diff-prefix').forEach((el) => el.remove());
    return clone.textContent || '';
  }

  document.addEventListener('click', async (e) => {
    const btn = e.target.closest?.('.nd-copy-btn');
    if (!btn) return;
    const codeEl = btn.closest('.nd-code')?.querySelector('pre code');
    if (!codeEl) return;
    const lineEls = codeEl.querySelectorAll('.nd-code__line');
    const copyText = lineEls.length > 0
      ? Array.from(lineEls)
          .filter(
            (line) =>
              !line.classList.contains('nd-code__line--del') &&
              !line.classList.contains('nd-code__line--meta'),
          )
          .map(extractCodeLineText)
          .join('\n')
      : codeEl.textContent || '';
    const prev = btn.textContent;
    try {
      await navigator.clipboard.writeText(copyText);
      btn.textContent = messages.copied;
      setTimeout(() => {
        btn.textContent = prev;
      }, 1600);
    } catch {
      btn.textContent = messages.copyError;
    }
  });

  // 5. Table of contents scroll spy
  const tocLinks = Array.from(document.querySelectorAll('.nd-toc a[href^="#"]'));
  if (tocLinks.length > 0 && 'IntersectionObserver' in window) {
    const linkById = new Map(
      tocLinks.map((link) => [decodeURIComponent(link.getAttribute('href').slice(1)), link]),
    );
    const headings = Array.from(linkById.keys())
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    let activeId = null;
    const setActive = (id) => {
      if (!id || id === activeId) return;
      activeId = id;
      tocLinks.forEach((link) => {
        const active = decodeURIComponent(link.getAttribute('href').slice(1)) === id;
        link.classList.toggle('is-active', active);
        if (active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    };
    const visible = new Map();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.set(entry.target.id, entry.boundingClientRect.top);
          else visible.delete(entry.target.id);
        }
        if (visible.size > 0) {
          const nearest = [...visible.entries()].sort((a, b) => Math.abs(a[1]) - Math.abs(b[1]))[0];
          setActive(nearest[0]);
        } else if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 2 && headings.length > 0) {
          setActive(headings[headings.length - 1].id);
        }
      },
      { rootMargin: '-70px 0px -55% 0px', threshold: [0, 1] },
    );
    headings.forEach((heading) => observer.observe(heading));
  }

  // 6. Local full-text search using native <dialog> + lazy locale/version search index
  const SEARCH_DEBOUNCE_MS = 120;
  const searchDialog = document.getElementById('nd-search-dialog');
  const searchOpenBtn = document.getElementById('nd-search-open');
  const searchCloseBtn = document.getElementById('nd-search-close');
  const searchInput = document.getElementById('nd-search-input');
  const searchResults = document.getElementById('nd-search-results');

  const indexRoute = root.dataset.searchIndex || '/search-index.json';
  const indexUrl = new URL(withBase(indexRoute), document.baseURI).href;
  let engine = createSearchEngine(indexUrl);
  let searchRun = 0;
  let searchFailed = false;
  let activeIndex = -1;
  let currentResultCount = 0;
  let isComposing = false;
  let searchTimer = null;
  let searchController = null;
  let lastQuery = null;

  function isImeKeyEvent(e) {
    return isComposing || Boolean(e.isComposing) || e.keyCode === 229 || e.key === 'Process';
  }

  function cancelScheduledSearch() {
    if (searchTimer !== null) {
      clearTimeout(searchTimer);
      searchTimer = null;
    }
  }

  function scheduleSearch(query) {
    cancelScheduledSearch();
    searchTimer = setTimeout(() => {
      searchTimer = null;
      if (isComposing || !searchDialog?.open) return;
      runSearch(query);
    }, SEARCH_DEBOUNCE_MS);
  }

  function toHref(route) {
    const hashIndex = route.indexOf('#');
    const pathname = hashIndex >= 0 ? route.slice(0, hashIndex) : route;
    const hash = hashIndex >= 0 ? route.slice(hashIndex) : '';
    return `${withBase(pathname)}${hash}`;
  }

  function setActiveResult(index) {
    if (!searchResults) return;
    const items = Array.from(searchResults.querySelectorAll('.nd-search-item'));
    currentResultCount = items.length;
    activeIndex = items.length === 0 ? -1 : Math.max(0, Math.min(index, items.length - 1));
    items.forEach((item, itemIndex) => {
      const active = itemIndex === activeIndex;
      item.setAttribute('aria-selected', String(active));
      if (active) {
        searchInput?.setAttribute('aria-activedescendant', item.id);
        item.scrollIntoView({ block: 'nearest' });
      }
    });
    if (activeIndex < 0) searchInput?.removeAttribute('aria-activedescendant');
  }

  function showSearchMessage(message) {
    const status = document.createElement('div');
    status.className = 'nd-search-empty';
    status.textContent = message;
    searchResults.replaceChildren(status);
    setActiveResult(-1);
  }

  async function runSearch(query, preload = false) {
    if (!searchResults) return;
    cancelScheduledSearch();
    searchController?.abort();
    const controller = new AbortController();
    searchController = controller;
    const { signal } = controller;
    const run = ++searchRun;
    const currentEngine = engine;
    lastQuery = query;
    searchFailed = false;
    const parsed = parseSearchQuery(query);
    const empty = parsed.terms.length === 0 && parsed.tagFilters.length === 0;
    showSearchMessage(empty ? messages.searchEmpty : messages.searchLoading);
    try {
      if (empty) {
        if (preload) await currentEngine.load();
        return;
      }
      const ranked = await currentEngine.rank(parsed, { signal });
      // A superseded input does not need its result documents.
      if (run !== searchRun || signal.aborted || !searchDialog.open) return;
      if (ranked.length === 0) {
        showSearchMessage(messages.searchNoResults);
        return;
      }
      const docs = await currentEngine.readDocuments(ranked, { signal });
      if (run !== searchRun || signal.aborted || !searchDialog.open) return;
      searchResults.innerHTML = renderSearchResults(docs, parsed, toHref);
      setActiveResult(0);
    } catch (error) {
      if (run !== searchRun || signal.aborted || !searchDialog.open) return;
      if (error instanceof MissingSearchAssetError) {
        // Re-rank against a fresh manifest on retry so IDs stay scoped to one build.
        engine = createSearchEngine(indexUrl, (url) => fetch(url, url === indexUrl ? { cache: 'reload' } : undefined));
      }
      searchFailed = true;
      showSearchMessage(messages.searchError);
    }
  }

  function openSearch() {
    if (!searchDialog) return;
    if (!searchDialog.open) {
      searchDialog.showModal();
    }
    isComposing = false;
    cancelScheduledSearch();
    searchInput?.focus();
    runSearch(searchInput?.value || '', true);
  }

  if (searchOpenBtn && searchDialog) {
    searchOpenBtn.addEventListener('click', openSearch);
    searchCloseBtn?.addEventListener('click', () => searchDialog.close());
    searchDialog.addEventListener('click', (e) => {
      if (e.target === searchDialog) searchDialog.close();
    });
    searchDialog.addEventListener('close', () => {
      isComposing = false;
      cancelScheduledSearch();
      searchController?.abort();
      searchController = null;
      searchRun++;
      lastQuery = null;
    });
    searchInput?.addEventListener('compositionstart', () => {
      isComposing = true;
      cancelScheduledSearch();
    });
    searchInput?.addEventListener('compositionend', (e) => {
      isComposing = false;
      cancelScheduledSearch();
      runSearch(e.target?.value ?? searchInput.value ?? '');
    });
    searchInput?.addEventListener('input', (e) => {
      if (isComposing || e.isComposing) return;
      const query = e.target?.value ?? searchInput.value ?? '';
      if (query === lastQuery && !searchFailed) {
        cancelScheduledSearch();
        return;
      }
      const parsed = parseSearchQuery(query);
      if (parsed.terms.length === 0 && parsed.tagFilters.length === 0) {
        runSearch(query);
        return;
      }
      scheduleSearch(query);
    });
    searchInput?.addEventListener('keydown', (e) => {
      if (isImeKeyEvent(e)) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveResult(activeIndex + 1 >= currentResultCount ? 0 : activeIndex + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveResult(activeIndex <= 0 ? currentResultCount - 1 : activeIndex - 1);
      } else if (e.key === 'Enter') {
        if (searchTimer !== null) {
          e.preventDefault();
          runSearch(searchInput.value);
          return;
        }
        if (searchFailed) {
          e.preventDefault();
          runSearch(searchInput.value, true);
          return;
        }
        const selected = searchResults?.querySelector('.nd-search-item[aria-selected="true"]');
        if (selected) {
          e.preventDefault();
          searchDialog.close();
          window.location.href = selected.href;
        }
      }
    });
    document.addEventListener('keydown', (e) => {
      if (isImeKeyEvent(e)) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openSearch();
      }
    });
  }
})();
