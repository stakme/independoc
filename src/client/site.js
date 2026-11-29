/* nulldepdoc minimal site runtime — theme toggle, mobile drawer, code copy, local search, scroll spy */

(() => {
  const root = document.documentElement;
  const basePath = root.dataset.basePath || '/';
  const messages = {
    searchEmpty: root.dataset.i18nSearchEmpty || 'Type keywords to search docs…',
    searchNoResults: root.dataset.i18nSearchNoResults || 'No matching documents found.',
    copied: root.dataset.i18nCopied || 'Copied!',
    copyError: root.dataset.i18nCopyError || 'Error',
    light: root.dataset.i18nLight || 'Light',
    dark: root.dataset.i18nDark || 'Dark',
  };

  function withBase(route) {
    if (!route) return route;
    if (/^(?:https?:|mailto:|tel:|#|\/\/)/i.test(route)) return route;
    const clean = route.startsWith('/') ? route.slice(1) : route;
    return `${basePath}${clean}`;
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
    themeBtn.textContent = isDark ? messages.light : messages.dark;
    themeBtn.setAttribute('aria-label', isDark ? `Switch to ${messages.light} mode` : `Switch to ${messages.dark} mode`);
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
  // diff lines are excluded from copied text.
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest?.('.nd-copy-btn');
    if (!btn) return;
    const codeEl = btn.closest('.nd-code')?.querySelector('pre code');
    if (!codeEl) return;
    const lineEls = codeEl.querySelectorAll('.nd-code__line');
    const copyText = lineEls.length > 0
      ? Array.from(lineEls)
          .filter((line) => !line.classList.contains('nd-code__line--del'))
          .map((line) => line.textContent || '')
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
  const searchDialog = document.getElementById('nd-search-dialog');
  const searchOpenBtn = document.getElementById('nd-search-open');
  const searchCloseBtn = document.getElementById('nd-search-close');
  const searchInput = document.getElementById('nd-search-input');
  const searchResults = document.getElementById('nd-search-results');

  let searchIndex = null;
  let loadingIndex = null;
  let activeIndex = -1;
  let currentResultCount = 0;

  async function ensureIndex() {
    if (searchIndex) return searchIndex;
    if (!loadingIndex) {
      const indexRoute = root.dataset.searchIndex || '/search-index.json';
      loadingIndex = fetch(withBase(indexRoute))
        .then((res) => (res.ok ? res.json() : []))
        .then((data) => {
          searchIndex = Array.isArray(data) ? data : [];
          return searchIndex;
        })
        .catch(() => []);
    }
    return loadingIndex;
  }

  function bigrams(str) {
    const grams = [];
    for (let i = 0; i < str.length - 1; i++) {
      grams.push(str.slice(i, i + 2));
    }
    return grams;
  }

  function parseSearchQuery(query) {
    const tagFilters = [];
    const terms = [];
    for (const token of query.trim().toLowerCase().split(/\s+/).filter(Boolean)) {
      if (token.startsWith('tag:') && token.length > 4) tagFilters.push(token.slice(4));
      else terms.push(token);
    }
    return { terms, tagFilters };
  }

  function scoreDoc(doc, terms, tagFilters = []) {
    const titleLower = doc.t.toLowerCase();
    const descLower = (doc.d || '').toLowerCase();
    const bodyLower = (doc.b || '').toLowerCase();
    const headingText = (doc.h || []).map((h) => h.t.toLowerCase()).join(' ');
    const tags = (doc.tags || []).map((tag) => String(tag).toLowerCase());
    const tagText = tags.join(' ');

    for (const filter of tagFilters) {
      if (!tags.some((tag) => tag.includes(filter))) return 0;
    }

    let score = tagFilters.length > 0 ? 8 * tagFilters.length : 0;
    for (const term of terms) {
      let termScore = 0;
      if (titleLower.includes(term)) termScore += 12;
      if (tagText.includes(term)) termScore += 8;
      if (headingText.includes(term)) termScore += 7;
      if (descLower.includes(term)) termScore += 4;
      if (bodyLower.includes(term)) termScore += 2;

      if (termScore === 0 && term.length >= 3 && /[^\x00-\x7F]/.test(term)) {
        const grams = bigrams(term);
        let hits = 0;
        for (const g of grams) {
          if (titleLower.includes(g) || headingText.includes(g) || bodyLower.includes(g) || tagText.includes(g)) {
            hits++;
          }
        }
        if (grams.length > 0 && hits / grams.length >= 0.6) {
          termScore += Math.round((hits / grams.length) * 3);
        }
      }

      if (termScore === 0) return 0;
      score += termScore;
    }
    return score;
  }

  function findHeadingMatch(doc, terms) {
    let best = null;
    for (const heading of doc.h || []) {
      const text = String(heading.t || '').toLowerCase();
      if (terms.some((term) => text.includes(term))) {
        best = heading;
        break;
      }
    }
    return best;
  }

  function makeSnippet(text, terms) {
    const lower = text.toLowerCase();
    let idx = -1;
    for (const term of terms) {
      const pos = lower.indexOf(term);
      if (pos >= 0 && (idx === -1 || pos < idx)) idx = pos;
    }
    const start = idx > 40 ? idx - 40 : 0;
    const end = Math.min(text.length, start + 140);
    return (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function highlightMatches(text, terms) {
    let html = escapeHtml(text);
    for (const term of terms) {
      if (!term) continue;
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      html = html.replace(new RegExp(escaped, 'gi'), (m) => `<mark>${m}</mark>`);
    }
    return html;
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

  async function runSearch(query) {
    if (!searchResults) return;
    const { terms, tagFilters } = parseSearchQuery(query);
    if (terms.length === 0 && tagFilters.length === 0) {
      searchResults.innerHTML = `<div class="nd-search-empty">${escapeHtml(messages.searchEmpty)}</div>`;
      setActiveResult(-1);
      return;
    }

    const index = await ensureIndex();
    const ranked = index
      .map((doc) => ({ doc, score: scoreDoc(doc, terms, tagFilters) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 12);

    if (ranked.length === 0) {
      searchResults.innerHTML = `<div class="nd-search-empty">${escapeHtml(messages.searchNoResults)}</div>`;
      setActiveResult(-1);
      return;
    }

    const highlightTerms = [...terms, ...tagFilters];
    searchResults.innerHTML = ranked
      .map(({ doc }, index) => {
        const heading = findHeadingMatch(doc, terms);
        const targetRoute = heading ? `${doc.r}#${heading.id}` : doc.r;
        const snippet = makeSnippet(doc.d || doc.b || '', terms);
        const tags = (doc.tags || [])
          .filter((tag) => tagFilters.length === 0 || tagFilters.some((filter) => String(tag).toLowerCase().includes(filter)))
          .slice(0, 4)
          .map((tag) => `<span class="nd-search-item__tag">${escapeHtml(tag)}</span>`)
          .join('');
        return (
          `<a class="nd-search-item" id="nd-search-option-${index}" role="option" aria-selected="false" href="${escapeHtml(toHref(targetRoute))}">` +
          `<div class="nd-search-item__title">${highlightMatches(doc.t, highlightTerms)}</div>` +
          (heading ? `<div class="nd-search-item__heading"># ${highlightMatches(heading.t, highlightTerms)}</div>` : '') +
          `<div class="nd-search-item__snippet">${highlightMatches(snippet, highlightTerms)}</div>` +
          (tags ? `<div class="nd-search-item__tags">${tags}</div>` : '') +
          `</a>`
        );
      })
      .join('');
    setActiveResult(0);
  }

  function openSearch() {
    if (!searchDialog) return;
    if (!searchDialog.open) {
      searchDialog.showModal();
    }
    ensureIndex();
    searchInput?.focus();
    runSearch(searchInput?.value || '');
  }

  if (searchOpenBtn && searchDialog) {
    searchOpenBtn.addEventListener('click', openSearch);
    searchCloseBtn?.addEventListener('click', () => searchDialog.close());
    searchDialog.addEventListener('click', (e) => {
      if (e.target === searchDialog) searchDialog.close();
    });
    searchInput?.addEventListener('input', (e) => runSearch(e.target.value));
    searchInput?.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveResult(activeIndex + 1 >= currentResultCount ? 0 : activeIndex + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveResult(activeIndex <= 0 ? currentResultCount - 1 : activeIndex - 1);
      } else if (e.key === 'Enter') {
        const selected = searchResults?.querySelector('.nd-search-item[aria-selected="true"]');
        if (selected) {
          e.preventDefault();
          searchDialog.close();
          window.location.href = selected.href;
        }
      }
    });
    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openSearch();
      }
    });
  }
})();
