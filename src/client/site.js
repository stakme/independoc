/* nulldepdoc minimal site runtime — theme toggle, mobile drawer, code copy, local search */

(() => {
  const root = document.documentElement;
  const basePath = root.dataset.basePath || '/';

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
    themeBtn.textContent = isDark ? 'Light' : 'Dark';
    themeBtn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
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

  // 2. Mobile sidebar toggle
  const menuBtn = document.getElementById('nd-menu-toggle');
  if (menuBtn) {
    menuBtn.addEventListener('click', () => {
      const open = document.body.classList.toggle('nd-sidebar-open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', (e) => {
      if (!document.body.classList.contains('nd-sidebar-open')) return;
      const sidebar = document.querySelector('.nd-sidebar');
      if (sidebar && !sidebar.contains(e.target) && !menuBtn.contains(e.target)) {
        document.body.classList.remove('nd-sidebar-open');
        menuBtn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // 3. Copy code button
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest?.('.nd-copy-btn');
    if (!btn) return;
    const codeEl = btn.closest('.nd-code')?.querySelector('pre code');
    if (!codeEl) return;
    try {
      await navigator.clipboard.writeText(codeEl.textContent || '');
      const prev = btn.textContent;
      btn.textContent = 'Copied!';
      setTimeout(() => {
        btn.textContent = prev;
      }, 1600);
    } catch {
      btn.textContent = 'Error';
    }
  });

  // 4. Local full-text search using native <dialog> + lazy search-index.json
  const searchDialog = document.getElementById('nd-search-dialog');
  const searchOpenBtn = document.getElementById('nd-search-open');
  const searchCloseBtn = document.getElementById('nd-search-close');
  const searchInput = document.getElementById('nd-search-input');
  const searchResults = document.getElementById('nd-search-results');

  let searchIndex = null;
  let loadingIndex = null;

  async function ensureIndex() {
    if (searchIndex) return searchIndex;
    if (!loadingIndex) {
      loadingIndex = fetch(`${basePath}search-index.json`)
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

  function scoreDoc(doc, terms) {
    const titleLower = doc.t.toLowerCase();
    const descLower = (doc.d || '').toLowerCase();
    const bodyLower = (doc.b || '').toLowerCase();
    const headingText = (doc.h || []).map((h) => h.t.toLowerCase()).join(' ');

    let score = 0;
    for (const term of terms) {
      let termScore = 0;
      if (titleLower.includes(term)) termScore += 12;
      if (headingText.includes(term)) termScore += 7;
      if (descLower.includes(term)) termScore += 4;
      if (bodyLower.includes(term)) termScore += 2;

      // Japanese / CJK fallback via 2-gram overlap when exact substring fails
      if (termScore === 0 && term.length >= 3 && /[^\x00-\x7F]/.test(term)) {
        const grams = bigrams(term);
        let hits = 0;
        for (const g of grams) {
          if (titleLower.includes(g) || headingText.includes(g) || bodyLower.includes(g)) {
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
    const clean = route.startsWith('/') ? route.slice(1) : route;
    return `${basePath}${clean}`;
  }

  async function runSearch(query) {
    if (!searchResults) return;
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      searchResults.innerHTML = '<div class="nd-search-empty">Type keywords to search docs…</div>';
      return;
    }

    const index = await ensureIndex();
    const terms = trimmed.split(/\s+/).filter(Boolean);
    const ranked = index
      .map((doc) => ({ doc, score: scoreDoc(doc, terms) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 12);

    if (ranked.length === 0) {
      searchResults.innerHTML = '<div class="nd-search-empty">No matching documents found.</div>';
      return;
    }

    searchResults.innerHTML = ranked
      .map(({ doc }) => {
        const snippet = makeSnippet(doc.d || doc.b || '', terms);
        return (
          `<a class="nd-search-item" href="${escapeHtml(toHref(doc.r))}">` +
          `<div class="nd-search-item__title">${highlightMatches(doc.t, terms)}</div>` +
          `<div class="nd-search-item__snippet">${highlightMatches(snippet, terms)}</div>` +
          `</a>`
        );
      })
      .join('');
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
    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openSearch();
      }
    });
  }
})();
