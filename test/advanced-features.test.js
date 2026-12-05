import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { buildSite } from '../src/builder.js';
import { loadConfig } from '../src/config.js';
import { normalizeI18nConfig, resolveMessages } from '../src/i18n.js';
import { renderMarkdown, parseLineRanges } from '../src/markdown.js';
import { htmlToPlainText } from '../src/search.js';

const execFileAsync = promisify(execFile);
const CLI = path.resolve('bin/independoc.js');

async function withTempDir(fn) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'independoc-features-'));
  try {
    return await fn(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

async function writeDocs(tmp, files) {
  for (const [name, content] of Object.entries(files)) {
    const abs = path.join(tmp, name);
    await fs.mkdir(path.dirname(abs), { recursive: true });
    await fs.writeFile(abs, content);
  }
}

describe('code block line features', () => {
  it('parses highlight ranges and emits valid line markup with CSS line numbers', () => {
    assert.deepEqual([...parseLineRanges('1,3-5')], [1, 3, 4, 5]);
    const result = renderMarkdown('```js title="x.js" {1,3-4} showLineNumbers=10\nconst a=1;\n/* multi\nline */\nconst d=4; // [!code highlight]\n```');
    assert.match(result.html, /nd-code--lines/);
    assert.match(result.html, /nd-code--line-numbers/);
    assert.match(result.html, /data-line="10"/);
    assert.match(result.html, /nd-code__line--hl/);
    assert.doesNotMatch(result.html, /\[!code highlight\]/);
    const code = result.html.match(/<code class="language-js">([\s\S]*?)<\/code>/)[1];
    assert.equal((code.match(/<span/g) || []).length, (code.match(/<\/span>/g) || []).length);
    assert.match(code, /<span class="hl-com">\/\* multi<\/span>/);
    assert.match(code, /<span class="hl-com">line \*\/<\/span>/);
  });

  it('renders diff and hybrid diff-<lang> without passing diff prefixes to target tokenizers', () => {
    const pure = renderMarkdown('```diff\n@@ -1 +1 @@\n+new\n-old\n```');
    assert.match(pure.html, /nd-code__line--meta/);
    assert.match(pure.html, /hl-meta/);
    assert.match(pure.html, /nd-code__line--add/);
    assert.match(pure.html, /nd-code__line--del/);
    assert.match(pure.html, /<span class="nd-code__diff-prefix" aria-hidden="true">\+<\/span>/);

    const hybridJs = renderMarkdown('```diff-js\n@@ -1,2 +1,2 @@\n const keep = 1;\n-// old\n+// comment\n+const a = 1;\n-const b = 2;\n```');
    assert.match(hybridJs.html, /nd-code__line--meta/);
    assert.match(hybridJs.html, /nd-code__line--add/);
    assert.match(hybridJs.html, /nd-code__line--del/);
    assert.match(hybridJs.html, /<span class="nd-code__diff-prefix" aria-hidden="true">\+<\/span><span class="hl-com">\/\/ comment<\/span>/);
    assert.match(hybridJs.html, /<span class="nd-code__diff-prefix" aria-hidden="true">\+<\/span><span class="hl-kw">const<\/span>/);
    assert.doesNotMatch(htmlToPlainText(hybridJs.html), /\+const/);
    assert.match(htmlToPlainText(hybridJs.html), /const a = 1;/);

    const hybridJson = renderMarkdown('```diff-json\n@@ -1 +1 @@\n-  "old": false\n+  "key": "value"\n```');
    assert.match(
      hybridJson.html,
      /<span class="nd-code__diff-prefix" aria-hidden="true">\+<\/span>  <span class="hl-attr">&quot;key&quot;<\/span>: <span class="hl-str">&quot;value&quot;<\/span>/,
    );

    const highlightedHeader = renderMarkdown('```diff-js\n@@ -1 +1 @@ // [!code highlight]\n+const a = 1;\n```');
    assert.match(highlightedHeader.html, /nd-code__line--hl/);
    assert.match(highlightedHeader.html, /nd-code__line--meta/);
  });

  it('supports CSS block and HTML comment syntax for magic code comments', () => {
    const css = renderMarkdown('```css\n.box {\n  color: red; /* [!code --] */\n  color: blue; /* [!code ++] */\n  padding: 8px; /* [!code highlight] */\n}\n```');
    assert.match(css.html, /nd-code__line--del/);
    assert.match(css.html, /nd-code__line--add/);
    assert.match(css.html, /nd-code__line--hl/);
    assert.doesNotMatch(css.html, /\[!code/);

    const html = renderMarkdown('```html\n<div>\n  <p>Old</p> <!-- [!code --] -->\n  <p>New</p> <!-- [!code ++] -->\n  <p>Note</p> <!-- [!code highlight] -->\n</div>\n```');
    assert.match(html.html, /nd-code__line--del/);
    assert.match(html.html, /nd-code__line--add/);
    assert.match(html.html, /nd-code__line--hl/);
    assert.doesNotMatch(html.html, /\[!code/);
  });

  it('excludes diff prefixes, deleted lines, and hunk headers in client copy runtime and prevents double line spacing in CSS', async () => {
    const siteJs = await fs.readFile(path.resolve('src/client/site.js'), 'utf8');
    assert.match(siteJs, /nd-code__line--del/);
    assert.match(siteJs, /nd-code__line--meta/);
    assert.match(siteJs, /nd-code__diff-prefix/);

    const themeCss = await fs.readFile(path.resolve('src/client/theme.css'), 'utf8');
    assert.match(themeCss, /\.nd-code--lines pre code[\s\S]*?white-space:\s*normal;/);
    assert.match(themeCss, /\.nd-code__line\s*\{[\s\S]*?white-space:\s*pre;/);
  });

  it('prevents mobile text inflation and tunes code block typography and nested spacing on small viewports', async () => {
    const themeCss = await fs.readFile(path.resolve('src/client/theme.css'), 'utf8');
    assert.match(themeCss, /html\s*\{[\s\S]*?-webkit-text-size-adjust:\s*100%;[\s\S]*?text-size-adjust:\s*100%;/);
    const mobileMatch = /@media\s*\(max-width:\s*640px\)\s*\{([\s\S]*)\}\s*$/.exec(themeCss);
    assert.ok(mobileMatch, 'expected a @media (max-width: 640px) block at the end of theme.css');
    const mobileBlock = mobileMatch[1];
    assert.match(mobileBlock, /\.nd-code pre code\s*\{[\s\S]*?font-size:\s*0\.75rem;/);
    assert.match(mobileBlock, /\.nd-code--line-numbers \.nd-code__line\s*\{[\s\S]*?padding:\s*0 12px 0 3em;/);
    assert.match(mobileBlock, /\.nd-code--line-numbers \.nd-code__line::before\s*\{[\s\S]*?width:\s*2\.7em;/);
    assert.match(mobileBlock, /nd-steps > ol > li[\s\S]*?padding-left:\s*2rem;/);
    assert.match(mobileBlock, /nd-file-tree\s*\{[\s\S]*?font-size:\s*0\.75rem;/);
  });
});

describe('extended Web Components', () => {
  it('resolves nd-card hrefs, renders static titles without href, and strips dangerous URLs while keeping titles', () => {
    const good = renderMarkdown('<nd-card-grid cols="2">\n<nd-card title="Start" href="./start.md">\nBody **bold**\n</nd-card>\n</nd-card-grid>', {
      resolveLink: (url) => url === './start.md' ? '/start/' : url,
    });
    assert.match(good.html, /class="nd-card__link" href="\/start\/"/);
    assert.match(good.html, /<strong>bold<\/strong>/);
    assert.equal(good.links[0].resolved, '/start/');

    const staticCard = renderMarkdown('<nd-card title="Zero Dependencies">\nNo href needed.\n</nd-card>');
    assert.match(staticCard.html, /<div class="nd-card__title">Zero Dependencies<\/div>/);
    assert.doesNotMatch(staticCard.html, /nd-card__link/);

    const singleLineStatic = renderMarkdown('<nd-card title="Inline Card">Short copy</nd-card>');
    assert.match(singleLineStatic.html, /<div class="nd-card__title">Inline Card<\/div>/);

    const bad = renderMarkdown('<nd-card title="Bad" href="javascript:alert(1)">\nBody\n</nd-card>');
    assert.doesNotMatch(bad.html, /javascript:/i);
    assert.doesNotMatch(bad.html, /nd-card__link/);
    assert.match(bad.html, /<div class="nd-card__title">Bad<\/div>/);

    const rawHtml = renderMarkdown('<div>\n<nd-card title="Raw Card" href="./guide.md">Guide</nd-card>\n</div>', {
      resolveLink: (url) => url === './guide.md' ? '/guide/' : url,
    });
    assert.match(rawHtml.html, /<a class="nd-card__link" href="\/guide\/">/);
    assert.match(rawHtml.html, /<span class="nd-card__title">Raw Card<\/span>/);
    assert.equal(rawHtml.links.at(-1).resolved, '/guide/');

    const rawEntities = renderMarkdown('<div>\n<nd-card title="A &amp; B" href="https://example.com/search?q=guide&amp;lang=ja">Guide</nd-card>\n</div>');
    assert.ok(rawEntities.html.includes('href="https://example.com/search?q=guide&amp;lang=ja"'));
    assert.ok(!rawEntities.html.includes('&amp;amp;'));
    assert.ok(rawEntities.html.includes('A &amp; B'));

    const commentedAndScript = renderMarkdown(`<div>
<!-- <nd-card href="./future.md">Future</nd-card> -->
<script>const card = '<nd-card href="./script.md">Script</nd-card>';</script>
<nd-card title="Actual" href="./guide.md">Guide</nd-card>
</div>`, {
      resolveLink: (url) => url === './guide.md' ? '/guide/' : url,
    });
    assert.ok(!commentedAndScript.links.some((link) => link.raw === './future.md'));
    assert.ok(!commentedAndScript.links.some((link) => link.raw === './script.md'));
    assert.ok(commentedAndScript.links.some((link) => link.raw === './guide.md'));
    assert.match(commentedAndScript.html, /<a class="nd-card__link" href="\/guide\/">/);

    const rawBad = renderMarkdown('<div>\n<nd-card title="Raw Bad" href="javascript:alert(1)">Guide</nd-card>\n</div>');
    assert.doesNotMatch(rawBad.html, /javascript:/i);
    assert.doesNotMatch(rawBad.html, /nd-card__link/);
    assert.match(rawBad.html, /<div class="nd-card__title">Raw Bad<\/div>/);
  });

  it('uses CSS stretched link for nd-card without nested role=link and scopes nd-steps and nd-file-tree CSS properly', async () => {
    const componentsJs = await fs.readFile(path.resolve('src/client/components.js'), 'utf8');
    assert.doesNotMatch(componentsJs, /setAttribute\(['"]role['"],\s*['"]link['"]\)/);

    const themeCss = await fs.readFile(path.resolve('src/client/theme.css'), 'utf8');
    assert.match(themeCss, /nd-card\s*\{[\s\S]*?position:\s*relative;/);
    assert.match(themeCss, /\.nd-card__link::after\s*\{[\s\S]*?position:\s*absolute;[\s\S]*?inset:\s*0;/);
    assert.doesNotMatch(themeCss, /nd-steps\s+ol\s*>\s*li/);
    assert.match(themeCss, /nd-steps\s*>\s*ol\s*>\s*li/);
    assert.match(themeCss, /\.nd-article nd-file-tree li > p/);
    assert.doesNotMatch(themeCss, /nd-file-tree li:has\(strong:first-child\)/);
  });

  it('renders nd-tabs as a single-row horizontally scrollable bar with fade hints and active-tab scroll tracking', async () => {
    const themeCss = await fs.readFile(path.resolve('src/client/theme.css'), 'utf8');
    assert.match(themeCss, /\.nd-tabs__header\s*\{[\s\S]*?position:\s*relative;/);
    assert.match(themeCss, /\.nd-tabs__header\[data-fade-left="true"\]::before,\s*\.nd-tabs__header\[data-fade-right="true"\]::after\s*\{[\s\S]*?opacity:\s*1;/);
    assert.match(themeCss, /\.nd-tabs__bar\s*\{[\s\S]*?flex-wrap:\s*nowrap;[\s\S]*?overflow-x:\s*auto;/);
    assert.match(themeCss, /\.nd-tabs__btn\s*\{[\s\S]*?white-space:\s*nowrap;/);
    assert.match(themeCss, /\.nd-tabs__header\s*\{[\s\S]*?grid-template-columns:\s*0 minmax\(0, 1fr\) 0;/);
    assert.match(themeCss, /\.nd-tabs__header\[data-overflow="true"\]\s*\{[\s\S]*?grid-template-columns:\s*30px minmax\(0, 1fr\) 30px;/);
    assert.match(themeCss, /\.nd-tabs__scroll--left\s*\{[\s\S]*?left:\s*3px;/);
    assert.match(themeCss, /\.nd-tabs__header\[data-fade-right="true"\] \.nd-tabs__scroll--right\s*\{[\s\S]*?pointer-events:\s*auto;/);
    const mobileMatch = /@media\s*\(max-width:\s*640px\)\s*\{([\s\S]*)\}\s*$/.exec(themeCss);
    assert.ok(mobileMatch);
    assert.match(mobileMatch[1], /\.nd-tabs__btn\s*\{[\s\S]*?font-size:\s*0\.82rem;/);

    const componentsJs = await fs.readFile(path.resolve('src/client/components.js'), 'utf8');
    const registry = new Map();
    const listeners = new Map();
    let disconnectedObservers = 0;
    let canceledRaf = 0;

    class MockElement {
      constructor(tagName = 'DIV') {
        this.tagName = tagName.toUpperCase();
        this.className = '';
        this.id = '';
        this.textContent = '';
        this.hidden = false;
        this.tabIndex = 0;
        this.dataset = {};
        this.children = [];
        this.attrs = new Map();
        this._listeners = new Map();
        this._scrollLeft = 0;
        this.rtlScroll = false;
        this.clientWidth = 240;
        this.scrollWidth = 240;
        this.offsetLeft = 0;
        this.offsetWidth = 120;
        this._rect = { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 };
      }
      getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
      setAttribute(k, v) { this.attrs.set(k, String(v)); }
      hasAttribute(k) { return this.attrs.has(k); }
      appendChild(child) { this.children.push(child); return child; }
      prepend(child) { this.children.unshift(child); }
      addEventListener(type, fn) {
        const set = this._listeners.get(type) || new Set();
        set.add(fn);
        this._listeners.set(type, set);
      }
      removeEventListener(type, fn) { this._listeners.get(type)?.delete(fn); }
      dispatch(type) { for (const fn of this._listeners.get(type) || []) fn(); }
      get scrollLeft() { return this._scrollLeft; }
      set scrollLeft(value) {
        const max = Math.max(0, this.scrollWidth - this.clientWidth);
        const clamped = this.rtlScroll
          ? Math.max(-max, Math.min(0, value))
          : Math.max(0, Math.min(max, value));
        const delta = clamped - this._scrollLeft;
        this._scrollLeft = clamped;
        for (const child of this.children) {
          child._rect.left -= delta;
          child._rect.right -= delta;
        }
      }
      getBoundingClientRect() { return this._rect; }
      setRect(left, width) {
        this._rect = { left, right: left + width, top: 0, bottom: 20, width, height: 20 };
      }
      scrollTo({ left }) { this.scrollLeft = left; this.dispatch('scroll'); }
      scrollBy({ left }) { this.scrollLeft += left; this.dispatch('scroll'); }
    }

    const sandbox = {
      HTMLElement: MockElement,
      CustomEvent: class CustomEvent { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } },
      document: { createElement: (tag) => new MockElement(tag) },
      customElements: {
        get: (name) => registry.get(name),
        define: (name, ctor) => registry.set(name, ctor),
      },
      window: {
        addEventListener: (type, fn) => {
          const set = listeners.get(type) || new Set();
          set.add(fn);
          listeners.set(type, set);
        },
        removeEventListener: (type, fn) => listeners.get(type)?.delete(fn),
        dispatchEvent: () => {},
      },
      localStorage: { getItem: () => null, setItem: () => {} },
      ResizeObserver: class {
        observe() {}
        disconnect() { disconnectedObservers += 1; }
      },
      requestAnimationFrame: () => 42,
      cancelAnimationFrame: (id) => { if (id === 42) canceledRaf += 1; },
    };

    vm.runInNewContext(componentsJs, sandbox);
    const NdTabs = registry.get('nd-tabs');
    const tabsEl = new NdTabs('ND-TABS');
    for (const [label, value] of [['One', 'one'], ['Two', 'two'], ['Three', 'three'], ['Four', 'four']]) {
      const panel = new MockElement('ND-TAB');
      panel.setAttribute('label', label);
      panel.setAttribute('value', value);
      tabsEl.appendChild(panel);
    }

    tabsEl.connectedCallback();
    assert.equal(tabsEl.children[0].className, 'nd-tabs__header');
    const header = tabsEl._header;
    const bar = tabsEl._bar;
    assert.equal(header.children[0], bar);
    assert.equal(bar.getAttribute('role'), 'tablist');

    // Simulate horizontal overflow across 4 tabs (total width 480 in 240px viewport)
    bar.clientWidth = 240;
    bar.scrollWidth = 480;
    bar.setRect(0, 240);
    tabsEl._buttons.forEach((btn, i) => {
      btn.offsetLeft = i * 120;
      btn.offsetWidth = 120;
      btn.setRect(i * 120, 120);
    });
    tabsEl._updateScrollFades();
    assert.equal(header.dataset.overflow, 'true');
    assert.equal(header.dataset.fadeLeft, 'false');
    assert.equal(header.dataset.fadeRight, 'true');

    // Overflowing tabs expose clickable scroll controls for mouse users
    assert.equal(tabsEl._scrollLeftButton.textContent, '‹');
    assert.equal(tabsEl._scrollRightButton.textContent, '›');
    tabsEl._scrollRightButton.dispatch('click');
    assert.equal(bar.scrollLeft, 180);
    assert.equal(header.dataset.fadeLeft, 'true');
    assert.equal(header.dataset.fadeRight, 'true');

    // Selecting the last tab scrolls it into view and hides right fade while showing left fade
    bar.scrollLeft = 0;
    tabsEl.select(3, true);
    assert.equal(bar.scrollLeft, 240);
    assert.equal(header.dataset.fadeLeft, 'true');
    assert.equal(header.dataset.fadeRight, 'false');

    // RTL layout starts at the physical right edge and may need negative scrollLeft values
    bar.rtlScroll = true;
    bar.scrollLeft = 0;
    tabsEl._buttons.forEach((btn, i) => {
      const layoutLeft = 480 - (i + 1) * 120;
      btn.setRect(layoutLeft - 240, 120);
    });
    tabsEl._updateScrollFades();
    assert.equal(header.dataset.fadeLeft, 'true');
    assert.equal(header.dataset.fadeRight, 'false');
    tabsEl.select(3, true);
    assert.equal(bar.scrollLeft, -240);
    assert.equal(header.dataset.fadeLeft, 'false');
    assert.equal(header.dataset.fadeRight, 'true');

    // Overflow is measured against the full header width so widening the viewport can clear it
    header.clientWidth = 400;
    bar.clientWidth = 340;
    bar.scrollWidth = 380;
    tabsEl._updateScrollFades();
    assert.equal(header.dataset.overflow, 'false');

    // Disconnecting cleans up ResizeObserver, scroll listener, and pending rAF
    tabsEl.disconnectedCallback();
    assert.equal(disconnectedObservers, 1);
    assert.equal(canceledRaf, 1);
    assert.equal(bar._listeners.get('scroll')?.size || 0, 0);
  });
});

describe('tags, SEO, and operational UX', () => {
  it('builds tag pages, canonical/OGP/sitemap/llms files, breadcrumbs, edit link, and last updated fallback', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '---\ntags: [Guide, 日本語]\ndescription: Home desc\n---\n# Home\n\n[Guide](./guides/01-intro.md)',
        'docs/guides/_category.json': '{"label":"Guides"}',
        'docs/guides/01-intro.md': '---\ntags: [guide]\n---\n# Intro\n\n## Section',
        'independoc.config.json': JSON.stringify({
          title: 'T', siteUrl: 'https://example.com', basePath: '/docs/', onBrokenLinks: 'error',
          editBaseUrl: 'https://github.com/example/repo/edit/main/docs/', showLastUpdated: true,
          seo: { ogImage: '/og.png' },
        }),
      });
      const result = await buildSite({ cwd: tmp, write: true });
      assert.equal(result.brokenLinks.length, 0);
      const out = path.join(tmp, 'dist');
      const sitemapXml = await fs.readFile(path.join(out, 'sitemap.xml'), 'utf8');
      assert.match(sitemapXml, /https:\/\/example\.com\/docs\/guides\/intro\//);
      assert.match(sitemapXml, /https:\/\/example\.com\/docs\/tags\/%E6%97%A5%E6%9C%AC%E8%AA%9E\//);
      assert.doesNotMatch(sitemapXml, /\/tags\/日本語\//);
      assert.match(await fs.readFile(path.join(out, 'llms.txt'), 'utf8'), /- \[Home\]\(https:\/\/example\.com\/docs\/\): Home desc/);
      assert.match(await fs.readFile(path.join(out, 'llms-full.txt'), 'utf8'), /# Intro/);
      const indexHtml = await fs.readFile(path.join(out, 'index.html'), 'utf8');
      assert.match(indexHtml, /<link rel="canonical" href="https:\/\/example\.com\/docs\/">/);
      assert.match(indexHtml, /property="og:image" content="https:\/\/example\.com\/docs\/og\.png"/);
      assert.match(indexHtml, /class="nd-tag" href="\/docs\/tags\/guide\/"/);
      assert.match(indexHtml, /nd-edit-link/);
      assert.match(indexHtml, /<time datetime="[^"]+"/);
      const guideHtml = await fs.readFile(path.join(out, 'guides', 'intro', 'index.html'), 'utf8');
      assert.match(guideHtml, /nd-breadcrumbs/);
      assert.match(guideHtml, /Guides/);
      const tagIndexHtml = await fs.readFile(path.join(out, 'tags', 'index.html'), 'utf8');
      assert.match(tagIndexHtml, /<a href="\/docs\/"><span>Home<\/span><\/a>/);
      assert.match(tagIndexHtml, /<li aria-current="page"><span>Tags<\/span>/);
      const tagDetailHtml = await fs.readFile(path.join(out, 'tags', 'guide', 'index.html'), 'utf8');
      assert.match(tagDetailHtml, /<a href="\/docs\/tags\/"><span>Tags<\/span><\/a>/);
      assert.match(tagDetailHtml, /<li aria-current="page"><span>guide<\/span>/);
      await fs.access(path.join(out, 'tags', '日本語', 'index.html'));
    });
  });

  it('lets the CLI override the deployment origin for generated absolute URLs', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '# Home',
        'independoc.config.json': JSON.stringify({ title: 'T', siteUrl: 'https://old.example.com', onBrokenLinks: 'error' }),
      });
      await execFileAsync(process.execPath, [CLI, 'build', '--site-url', 'https://docs.example.com', '--base', '/docs/'], { cwd: tmp });
      const html = await fs.readFile(path.join(tmp, 'dist', 'index.html'), 'utf8');
      assert.match(html, /<link rel="canonical" href="https:\/\/docs\.example\.com\/docs\/">/);
      assert.match(await fs.readFile(path.join(tmp, 'dist', 'sitemap.xml'), 'utf8'), /https:\/\/docs\.example\.com\/docs\//);
      assert.match(await fs.readFile(path.join(tmp, 'dist', 'llms.txt'), 'utf8'), /https:\/\/docs\.example\.com\/docs\//);
    });
  });
});

describe('i18n', () => {
  it('builds localized pages, fallback pages, independent search indexes, hreflang, and switcher links', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '# ホーム\n\n[ガイド](./guide.md)',
        'docs/guide.md': '# ガイド',
        'i18n/en/docs/index.md': '# Home\n\n[Guide](./guide.md)',
        'independoc.config.json': JSON.stringify({
          title: 'T', lang: 'ja', basePath: '/sub/', onBrokenLinks: 'error',
          i18n: { defaultLocale: 'ja', locales: ['ja', 'en'], fallbackToDefault: true, localeConfigs: { en: { label: 'English' } } },
        }),
      });
      const result = await buildSite({ cwd: tmp, write: true });
      assert.equal(result.brokenLinks.length, 0);
      const out = path.join(tmp, 'dist');
      await fs.access(path.join(out, 'en', 'guide', 'index.html'));
      await fs.access(path.join(out, 'en', 'search-index.json'));
      const enGuide = await fs.readFile(path.join(out, 'en', 'guide', 'index.html'), 'utf8');
      assert.match(enGuide, /data-fallback-locale/);
      assert.match(enGuide, /nd-lang-switcher/);
      assert.match(enGuide, /nd-lang-switcher"><summary><svg class="nd-switcher__icon"/);
      assert.match(enGuide, /href="\/sub\/guide\/"/);
      assert.match(enGuide, /hreflang="x-default" href="\/sub\/guide\/"/);
      assert.match(enGuide, /data-search-index="\/en\/search-index\.json"/);
    });
  });

  it('localizes markdown UI labels and allows message overrides', () => {
    const ja = renderMarkdown('## 見出し\n\n:::note\n本文\n:::\n\n```js\nconst a = 1;\n```', { messages: resolveMessages('ja') });
    assert.match(ja.html, /nd-callout__title">注記</);
    assert.match(ja.html, /aria-label="コードをコピー"/);
    assert.match(ja.html, /aria-label="「見出し」へのリンク"/);
    assert.doesNotMatch(ja.html, /コピー code/);

    const custom = renderMarkdown(':::tip\n本文\n:::\n\n```js\nconst a = 1;\n```', {
      messages: resolveMessages('ja', { admonitionTip: 'カスタムヒント', copyCode: 'カスタムコードコピー' }),
    });
    assert.match(custom.html, /nd-callout__title">カスタムヒント</);
    assert.match(custom.html, /aria-label="カスタムコードコピー"/);

    const escaped = renderMarkdown(':::note\n本文\n:::', {
      messages: resolveMessages('ja', { admonitionNote: '注意: <textarea>' }),
    });
    assert.match(escaped.html, /nd-callout__title">注意: &lt;textarea&gt;</);
    assert.doesNotMatch(escaped.html, /<textarea/);
  });

  it('uses complete built-in ja/zh UI messages without mixed-language aria labels', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '---\ntags: [guide]\n---\n# ホーム\n\n## 見出し\n\n:::note\n本文\n:::\n\n```js\nconst a = 1;\n```',
        'i18n/zh/docs/index.md': '---\ntags: [guide]\n---\n# 主页\n\n```js\nconst a = 1;\n```',
        'independoc.config.json': JSON.stringify({
          title: 'T', lang: 'ja', onBrokenLinks: 'error', tags: { enabled: true },
          i18n: { defaultLocale: 'ja', locales: ['ja', 'zh'], fallbackToDefault: false },
        }),
      });
      const result = await buildSite({ cwd: tmp, write: true });
      assert.equal(result.brokenLinks.length, 0);
      const out = path.join(tmp, 'dist');
      const jaHtml = await fs.readFile(path.join(out, 'index.html'), 'utf8');
      assert.match(jaHtml, /aria-label="ドキュメントを検索"/);
      assert.match(jaHtml, /aria-label="サイドバーを開閉"/);
      assert.match(jaHtml, /aria-label="ドキュメントナビゲーション"/);
      assert.match(jaHtml, /aria-label="検索を閉じる"/);
      assert.match(jaHtml, /aria-label="コードをコピー"/);
      assert.match(jaHtml, /data-i18n-switch-to-light-mode="ライトモードに切り替え"/);
      assert.doesNotMatch(jaHtml, /検索 documentation/);
      assert.doesNotMatch(jaHtml, /Switch to ライト mode/);
      assert.doesNotMatch(jaHtml, /コピー code/);
      const jaTags = await fs.readFile(path.join(out, 'tags', 'index.html'), 'utf8');
      assert.match(jaTags, /<h1>タグ<\/h1>/);
      assert.match(jaTags, /content="すべてのドキュメントタグ"/);
      const ja404 = await fs.readFile(path.join(out, '404.html'), 'utf8');
      assert.match(ja404, /content="要求されたドキュメントページは見つかりませんでした。"/);

      const zhHtml = await fs.readFile(path.join(out, 'zh', 'index.html'), 'utf8');
      assert.match(zhHtml, /aria-label="搜索文档"/);
      assert.match(zhHtml, /aria-label="复制代码"/);
      assert.match(zhHtml, /data-i18n-switch-to-light-mode="切换到浅色模式"/);
      const zhTags = await fs.readFile(path.join(out, 'zh', 'tags', 'index.html'), 'utf8');
      assert.match(zhTags, /<h1>标签<\/h1>/);
      assert.match(zhTags, /content="所有文档标签"/);
      assert.doesNotMatch(zhTags, /<h1>Tags<\/h1>/);
    });
  });

  it('rejects unsafe locale identifiers', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, { 'docs/index.md': '# Home' });
      await assert.rejects(() => buildSite({
        cwd: tmp,
        overrides: { i18n: { defaultLocale: 'ja', locales: ['ja', '../en'] } },
      }), /Invalid locale/);
    });
  });
});

describe('versioning', () => {
  it('builds versioned outputs, banners, switcher links, and independent search indexes', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '# Next Home',
        'versioned_docs/v2/index.md': '# V2 Home\n\n[Guide](./guide.md)',
        'versioned_docs/v2/guide.md': '# V2 Guide',
        'versioned_docs/v1/index.md': '# V1 Home',
        'independoc.config.json': JSON.stringify({
          title: 'T', onBrokenLinks: 'error',
          versions: {
            current: { label: 'Next', path: 'next' }, latest: 'v2',
            items: [
              { name: 'v2', label: 'v2.x (Latest)', docsDir: 'versioned_docs/v2', path: '' },
              { name: 'v1', label: 'v1.x', docsDir: 'versioned_docs/v1', path: 'v1', banner: 'unmaintained' },
            ],
          },
        }),
      });
      const result = await buildSite({ cwd: tmp, write: true });
      assert.equal(result.brokenLinks.length, 0);
      const out = path.join(tmp, 'dist');
      await fs.access(path.join(out, 'next', 'index.html'));
      await fs.access(path.join(out, 'v1', 'index.html'));
      await fs.access(path.join(out, 'v1', 'search-index.json'));
      const v1 = await fs.readFile(path.join(out, 'v1', 'index.html'), 'utf8');
      assert.match(v1, /nd-version-banner/);
      assert.match(v1, /nd-version-switcher/);
      assert.match(v1, /href="\/"/);
    });
  });

  it('creates safe version snapshots with the CLI and rejects invalid or duplicate names', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, { 'docs/index.md': '# Home' });
      await execFileAsync(process.execPath, [CLI, 'version', 'v1'], { cwd: tmp });
      assert.equal(await fs.readFile(path.join(tmp, 'versioned_docs', 'v1', 'index.md'), 'utf8'), '# Home');
      await assert.rejects(execFileAsync(process.execPath, [CLI, 'version', '../bad'], { cwd: tmp }));
      await assert.rejects(execFileAsync(process.execPath, [CLI, 'version', 'v1'], { cwd: tmp }));
    });
  });
});

describe('combined localization, versioning, and navigation UX', () => {
  it('keeps latest releases at locale roots and preserves versioned translation directories', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '# Next JA',
        'i18n/en/docs/index.md': '# Next EN',
        'versioned_docs/v1/index.md': '# V1 JA',
        'i18n/en/versioned_docs/v1/index.md': '# V1 EN',
        'independoc.config.json': JSON.stringify({
          title: 'T', lang: 'ja', onBrokenLinks: 'error',
          i18n: { defaultLocale: 'ja', locales: ['ja', 'en'], prefixDefaultLocale: true },
          versions: { current: { label: 'Next', path: 'next' }, items: [{ name: 'v1', label: 'v1' }] },
        }),
      });
      const result = await buildSite({ cwd: tmp, write: true });
      assert.equal(result.brokenLinks.length, 0);
      const out = path.join(tmp, 'dist');
      await fs.access(path.join(out, 'ja', 'index.html'));
      await fs.access(path.join(out, 'en', 'index.html'));
      await fs.access(path.join(out, 'ja', 'next', 'index.html'));
      await fs.access(path.join(out, 'en', 'next', 'index.html'));
      assert.match(await fs.readFile(path.join(out, 'index.html'), 'utf8'), /url=\/ja\//);
      const englishRelease = await fs.readFile(path.join(out, 'en', 'index.html'), 'utf8');
      assert.match(englishRelease, /V1 EN/);
      assert.match(englishRelease, /data-search-index="\/en\/search-index\.json"/);
    });
  });

  it('renders configurable bottom links and keeps navbar links available inside the mobile menu', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '# Home',
        'independoc.config.json': JSON.stringify({
          title: 'T',
          nav: [{ label: 'GitHub', href: 'https://github.com/example/repo' }],
          bottomLink: { label: 'Project repository', href: 'https://github.com/example/repo' },
        }),
      });
      await buildSite({ cwd: tmp, write: true });
      const html = await fs.readFile(path.join(tmp, 'dist', 'index.html'), 'utf8');
      assert.match(html, /class="nd-sidebar__nav-links"><a href="https:\/\/github\.com\/example\/repo"/);
      assert.match(html, /class="nd-bottom-link"><a href="https:\/\/github\.com\/example\/repo"[^>]*>Project repository<\/a>/);
    });
  });

  it('preserves translated category metadata and sidebar positions for indexless fallback categories', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '# ホーム',
        'docs/guides/_category.json': '{"label":"設計・運用ガイド","position":4}',
        'docs/guides/01-a.md': '# A',
        'docs/guides/02-b.md': '# B',
        'i18n/en/docs/index.md': '# Home',
        'i18n/en/docs/guides/_category.json': '{"label":"Guides","position":1,"collapsed":true}',
        'i18n/en/docs/guides/01-a.md': '---\nsidebar_position: 2\n---\n# A EN',
        'i18n/en/docs/guides/02-b.md': '---\nsidebar_position: 1\n---\n# B EN',
        'independoc.config.json': JSON.stringify({
          title: 'T', lang: 'ja', onBrokenLinks: 'error',
          i18n: { defaultLocale: 'ja', locales: ['ja', 'en'], fallbackToDefault: true },
        }),
      });
      const result = await buildSite({ cwd: tmp, write: true });
      const enData = result.contextData.find((data) => data.context.locale.locale === 'en');
      const category = enData.sidebar.find((node) => node.type === 'category' && node.dirRel === 'guides');
      assert.equal(category.label, 'Guides');
      assert.equal(category.collapsed, true);
      assert.equal(category.position, 1);
      assert.deepEqual(category.items.map((node) => node.label), ['B EN', 'A EN']);
    });
  });

  it('does not overwrite fallback category ordering without translated category metadata', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '# ホーム',
        'docs/guides/_category.json': '{"label":"設計・運用ガイド","position":4,"collapsed":true}',
        'docs/guides/01-a.md': '# A',
        'i18n/en/docs/index.md': '# Home',
        'i18n/en/docs/guides/01-a.md': '# A EN',
        'independoc.config.json': JSON.stringify({
          title: 'T', lang: 'ja', onBrokenLinks: 'error',
          i18n: { defaultLocale: 'ja', locales: ['ja', 'en'], fallbackToDefault: true },
        }),
      });
      const result = await buildSite({ cwd: tmp, write: true });
      const enData = result.contextData.find((data) => data.context.locale.locale === 'en');
      const category = enData.sidebar.find((node) => node.type === 'category' && node.dirRel === 'guides');
      assert.equal(category.position, 4);
      assert.equal(category.collapsed, true);
    });
  });

  it('merges translation-only pages into the matching fallback category', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '# ホーム',
        'docs/guides/_category.json': '{"label":"ガイド"}',
        'docs/guides/01-a.md': '# A',
        'docs/guides/02-b.md': '# B',
        'i18n/en/docs/index.md': '# Home',
        'i18n/en/docs/guides/01-a.md': '# A EN',
        'i18n/en/docs/guides/03-c.md': '# C EN',
        'independoc.config.json': JSON.stringify({
          title: 'T', lang: 'ja', onBrokenLinks: 'error',
          i18n: { defaultLocale: 'ja', locales: ['ja', 'en'], fallbackToDefault: true },
        }),
      });
      const result = await buildSite({ cwd: tmp, write: true });
      const enData = result.contextData.find((data) => data.context.locale.locale === 'en');
      const categories = enData.sidebar.filter((node) => node.type === 'category' && node.dirRel === 'guides');
      assert.equal(categories.length, 1);
      assert.deepEqual(categories[0].items.map((node) => node.label), ['A EN', 'B', 'C EN']);
    });
  });

  it('prefers a translated category index over a fallback index with a different route', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '# ホーム',
        'docs/guides/index.md': '# ガイドホーム',
        'docs/guides/01-a.md': '# A',
        'i18n/en/docs/index.md': '# Home',
        'i18n/en/docs/guides/README.md': '---\nslug: overview-en\nsidebar_position: 1\n---\n# Guide Home EN',
        'i18n/en/docs/guides/index.md': '---\nslug: index-en\nsidebar_position: 2\n---\n# Index EN',
        'i18n/en/docs/guides/01-a.md': '# A EN',
        'independoc.config.json': JSON.stringify({
          title: 'T', lang: 'ja', onBrokenLinks: 'error',
          i18n: { defaultLocale: 'ja', locales: ['ja', 'en'], fallbackToDefault: true },
        }),
      });
      const result = await buildSite({ cwd: tmp, write: true });
      const enData = result.contextData.find((data) => data.context.locale.locale === 'en');
      const category = enData.sidebar.find((node) => node.type === 'category' && node.dirRel === 'guides');
      assert.equal(category.href, '/en/guides/overview-en/');
      assert.equal(enData.navMap.has('/en/guides/'), false);
      assert.equal(enData.navMap.has('/en/guides/index-en/'), true);
      const html = await fs.readFile(path.join(tmp, 'dist', 'en', 'guides', 'overview-en', 'index.html'), 'utf8');
      assert.match(html, /Guide Home EN/);
    });
  });

  it('keeps a superseded fallback category index available but outside prev/next navigation', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '# ホーム',
        'docs/guides/index.md': '# ガイドホーム',
        'docs/guides/01-a.md': '# A',
        'i18n/en/docs/index.md': '# Home',
        'i18n/en/docs/guides/README.md': '---\nslug: overview-en\n---\n# Guide Home EN',
        'independoc.config.json': JSON.stringify({
          title: 'T', lang: 'ja', onBrokenLinks: 'error',
          i18n: { defaultLocale: 'ja', locales: ['ja', 'en'], fallbackToDefault: true },
        }),
      });
      const result = await buildSite({ cwd: tmp, write: true });
      const enData = result.contextData.find((data) => data.context.locale.locale === 'en');
      assert.equal(enData.navMap.has('/en/guides/'), false);
      assert.match(await fs.readFile(path.join(tmp, 'dist', 'en', 'guides', 'index.html'), 'utf8'), /ガイドホーム/);
      const enLlms = await fs.readFile(path.join(tmp, 'dist', 'en', 'llms.txt'), 'utf8');
      assert.match(enLlms, /- \[ガイドホーム\]\(\/en\/guides\/\)/);
      const enLlmsFull = await fs.readFile(path.join(tmp, 'dist', 'en', 'llms-full.txt'), 'utf8');
      assert.match(enLlmsFull, /# ガイドホーム/);
    });
  });

  it('derives context-aware edit links and keeps fallback pages pointed at source files', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '# Next JA',
        'docs/guide.md': '# Guide JA',
        'i18n/en/docs/index.md': '# Next EN',
        'versioned_docs/v1/index.md': '# V1 JA',
        'versioned_docs/v1/guide.md': '# V1 Guide JA',
        'i18n/en/versioned_docs/v1/index.md': '# V1 EN',
        'independoc.config.json': JSON.stringify({
          title: 'T', lang: 'ja', onBrokenLinks: 'error',
          editBaseUrl: 'https://github.com/example/repo/edit/main/docs/',
          i18n: { defaultLocale: 'ja', locales: ['ja', 'en'], fallbackToDefault: true },
          versions: { current: { path: 'next' }, latest: 'v1', items: [{ name: 'v1' }] },
        }),
      });
      const result = await buildSite({ cwd: tmp, write: true });
      assert.equal(result.brokenLinks.length, 0);
      const out = path.join(tmp, 'dist');
      const enNext = await fs.readFile(path.join(out, 'en', 'next', 'index.html'), 'utf8');
      assert.match(enNext, /href="https:\/\/github\.com\/example\/repo\/edit\/main\/i18n\/en\/docs\/index\.md"/);
      const enFallback = await fs.readFile(path.join(out, 'en', 'next', 'guide', 'index.html'), 'utf8');
      assert.match(enFallback, /href="https:\/\/github\.com\/example\/repo\/edit\/main\/docs\/guide\.md"/);
      const enV1 = await fs.readFile(path.join(out, 'en', 'index.html'), 'utf8');
      assert.match(enV1, /href="https:\/\/github\.com\/example\/repo\/edit\/main\/i18n\/en\/versioned_docs\/v1\/index\.md"/);
      const jaV1 = await fs.readFile(path.join(out, 'index.html'), 'utf8');
      assert.match(jaV1, /href="https:\/\/github\.com\/example\/repo\/edit\/main\/versioned_docs\/v1\/index\.md"/);
    });
  });

  it('omits edit links on fallback pages when the source context has no edit base URL', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '# JA Home',
        'docs/guide.md': '# JA Guide',
        'i18n/en/docs/index.md': '# EN Home',
        'independoc.config.json': JSON.stringify({
          title: 'T', lang: 'ja', onBrokenLinks: 'error',
          i18n: {
            defaultLocale: 'ja', locales: ['ja', 'en'], fallbackToDefault: true,
            localeConfigs: { en: { editBaseUrl: 'https://github.com/example/repo/edit/main/i18n/en/docs/' } },
          },
        }),
      });
      await buildSite({ cwd: tmp, write: true });
      const translated = await fs.readFile(path.join(tmp, 'dist', 'en', 'index.html'), 'utf8');
      assert.match(translated, /nd-edit-link/);
      const fallback = await fs.readFile(path.join(tmp, 'dist', 'en', 'guide', 'index.html'), 'utf8');
      assert.doesNotMatch(fallback, /nd-edit-link/);
    });
  });

  it('keeps single-release custom translations and honors default-locale versionDocsDirs', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'versioned_docs/ja-v1/index.md': '# V1 JA',
        'i18n/en/docs/index.md': '# V1 EN',
        'independoc.config.json': JSON.stringify({
          title: 'T', lang: 'ja', onBrokenLinks: 'error',
          i18n: {
            defaultLocale: 'ja', locales: ['ja', 'en'],
            localeConfigs: {
              ja: { versionDocsDirs: { v1: 'versioned_docs/ja-v1' } },
              en: { docsDir: 'i18n/en/docs' },
            },
          },
          versions: { latest: 'v1', items: [{ name: 'v1', docsDir: 'versioned_docs/v1' }] },
        }),
      });
      const result = await buildSite({ cwd: tmp, write: true });
      assert.equal(result.contexts.find((ctx) => ctx.key === 'ja:v1').docsDirRel, 'versioned_docs/ja-v1');
      assert.equal(result.contexts.find((ctx) => ctx.key === 'en:v1').docsDirRel, 'i18n/en/docs');
      assert.match(await fs.readFile(path.join(tmp, 'dist', 'en', 'index.html'), 'utf8'), /V1 EN/);
      await assert.rejects(
        () => buildSite({ cwd: tmp, write: true, overrides: { outDir: 'versioned_docs/v1' } }),
        /overlaps or contains docsDir/,
      );
    });
  });

  it('prefers an existing version-specific translation over the legacy single-release directory', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'versioned_docs/v1/index.md': '# V1 JA',
        'i18n/en/docs/index.md': '# Development EN',
        'i18n/en/versioned_docs/v1/index.md': '# V1 EN',
        'independoc.config.json': JSON.stringify({
          title: 'T', lang: 'ja', onBrokenLinks: 'error',
          i18n: {
            defaultLocale: 'ja', locales: ['ja', 'en'],
            localeConfigs: { en: { docsDir: 'i18n/en/docs' } },
          },
          versions: { latest: 'v1', items: [{ name: 'v1' }] },
        }),
      });
      const result = await buildSite({ cwd: tmp, write: true });
      assert.equal(result.contexts.find((ctx) => ctx.key === 'en:v1').docsDirRel, 'i18n/en/versioned_docs/v1');
      assert.match(await fs.readFile(path.join(tmp, 'dist', 'en', 'index.html'), 'utf8'), /V1 EN/);
    });
  });

  it('does not treat the default versioned docs directory as a root-level custom translation', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'versioned_docs/v1/index.md': '# V1 JA',
        'docs-en/index.md': '# V1 EN',
        'independoc.config.json': JSON.stringify({
          title: 'T', lang: 'ja', onBrokenLinks: 'error',
          i18n: {
            defaultLocale: 'ja', locales: ['ja', 'en'], fallbackToDefault: false,
            localeConfigs: { en: { docsDir: 'docs-en' } },
          },
          versions: { latest: 'v1', items: [{ name: 'v1' }] },
        }),
      });
      const result = await buildSite({ cwd: tmp, write: true });
      assert.equal(result.contexts.find((ctx) => ctx.key === 'en:v1').docsDirRel, 'docs-en');
      assert.match(await fs.readFile(path.join(tmp, 'dist', 'en', 'index.html'), 'utf8'), /V1 EN/);
    });
  });

  it('uses an existing sibling versioned translation for custom localized docs directories', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'versioned_docs/v1/index.md': '# V1 JA',
        'translations/en/index.md': '# Development EN',
        'translations/versioned_docs/v1/index.md': '# V1 EN',
        'translations/fr/index.md': '# Development FR',
        'i18n/fr/versioned_docs/v1/index.md': '# V1 FR',
        'independoc.config.json': JSON.stringify({
          title: 'T', lang: 'ja', onBrokenLinks: 'error',
          i18n: { defaultLocale: 'ja', locales: ['ja', 'en', 'fr'], localeConfigs: { en: { docsDir: 'translations/en' }, fr: { docsDir: 'translations/fr' } } },
          versions: { latest: 'v1', items: [{ name: 'v1' }] },
        }),
      });
      const result = await buildSite({ cwd: tmp, write: true });
      assert.equal(result.contexts.find((ctx) => ctx.key === 'en:v1').docsDirRel, 'translations/versioned_docs/v1');
      assert.equal(result.contexts.find((ctx) => ctx.key === 'fr:v1').docsDirRel, 'i18n/fr/versioned_docs/v1');
      assert.match(await fs.readFile(path.join(tmp, 'dist', 'en', 'index.html'), 'utf8'), /V1 EN/);
      assert.match(await fs.readFile(path.join(tmp, 'dist', 'fr', 'index.html'), 'utf8'), /V1 FR/);
    });
  });

  it('separates custom localized docs directories by version and renders switchers on 404 pages', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '# Next JA',
        'i18n/en/docs/index.md': '# Next EN',
        'versioned_docs/v1/index.md': '# V1 JA',
        'i18n/en/versioned_docs/v1/index.md': '# V1 EN',
        'independoc.config.json': JSON.stringify({
          title: 'T', lang: 'ja', onBrokenLinks: 'error',
          i18n: {
            defaultLocale: 'ja', locales: ['ja', 'en'],
            localeConfigs: { en: { docsDir: 'i18n/en/docs' } },
          },
          versions: { current: { path: 'next' }, latest: 'v1', items: [{ name: 'v1' }] },
        }),
      });
      const result = await buildSite({ cwd: tmp, write: true });
      const enCurrent = result.contexts.find((ctx) => ctx.key === 'en:current');
      const enV1 = result.contexts.find((ctx) => ctx.key === 'en:v1');
      assert.equal(enCurrent.docsDirRel, 'i18n/en/docs');
      assert.equal(enV1.docsDirRel, 'i18n/en/versioned_docs/v1');
      const out = path.join(tmp, 'dist');
      assert.match(await fs.readFile(path.join(out, 'en', 'next', 'index.html'), 'utf8'), /Next EN/);
      assert.match(await fs.readFile(path.join(out, 'en', 'index.html'), 'utf8'), /V1 EN/);
      const html404 = await fs.readFile(path.join(out, '404.html'), 'utf8');
      assert.match(html404, /nd-lang-switcher/);
      assert.match(html404, /nd-version-switcher/);
      assert.match(html404, /href="\/en\/"/);
      assert.doesNotMatch(html404, /href="\/en\/next\/"/);
    });
  });
});

describe('llms.txt and llms-full.txt', () => {
  it('emits category headings, category index pages, and llms-full.txt in exact sidebar order', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '---\ndescription: Site home\n---\n# Home\n\nHome body',
        'docs/z-first.md': '---\nsidebar_position: 1\ndescription: First doc\n---\n# First\n\nFirst body',
        'docs/a-second.md': '---\nsidebar_position: 2\n---\n# Second\n\nSecond body',
        'docs/guides/_category.json': '{"label":"Guides","position":3}',
        'docs/guides/index.md': '---\ndescription: Guides overview\n---\n# Guides Overview\n\nOverview body',
        'docs/guides/01-setup.md': '# Setup\n\nSetup body',
        'docs/guides/advanced/_category.json': '{"label":"Advanced","position":2}',
        'docs/guides/advanced/01-deploy.md': '# Deploy\n\nDeploy body',
        'docs/tail.md': '---\nsidebar_position: 10\n---\n# Tail\n\nTail body',
        'independoc.config.json': JSON.stringify({
          title: 'Docs',
          siteUrl: 'https://example.com',
          onBrokenLinks: 'error',
        }),
      });

      await buildSite({ cwd: tmp, write: true });
      const out = path.join(tmp, 'dist');
      const llms = await fs.readFile(path.join(out, 'llms.txt'), 'utf8');
      const llmsFull = await fs.readFile(path.join(out, 'llms-full.txt'), 'utf8');

      const expectedIndexOrder = [
        '## Documentation',
        '- [Home](https://example.com/): Site home',
        '- [First](https://example.com/z-first/): First doc',
        '- [Second](https://example.com/a-second/)',
        '## Guides',
        '- [Guides Overview](https://example.com/guides/): Guides overview',
        '- [Setup](https://example.com/guides/setup/)',
        '### Advanced',
        '- [Deploy](https://example.com/guides/advanced/deploy/)',
        '## Other',
        '- [Tail](https://example.com/tail/)',
      ];
      let prevIdx = -1;
      for (const snippet of expectedIndexOrder) {
        const idx = llms.indexOf(snippet);
        assert.notEqual(idx, -1, `Expected "${snippet}" in llms.txt:\n${llms}`);
        assert.ok(idx > prevIdx, `Expected "${snippet}" after previous entry in llms.txt:\n${llms}`);
        prevIdx = idx;
      }

      const expectedFullOrder = [
        '# Home',
        '# First',
        '# Second',
        '# Guides Overview',
        '# Setup',
        '# Deploy',
        '# Tail',
      ];
      let prevFullIdx = -1;
      for (const heading of expectedFullOrder) {
        const idx = llmsFull.indexOf(heading);
        assert.notEqual(idx, -1, `Expected "${heading}" in llms-full.txt`);
        assert.ok(idx > prevFullIdx, `Expected "${heading}" in sidebar order in llms-full.txt`);
        prevFullIdx = idx;
      }
    });
  });

  it('separates llms.txt and llms-full.txt per locale and version and detects output collisions', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '# Next JA\n\nNext JA body',
        'docs/guides/_category.json': '{"label":"開発ガイド"}',
        'docs/guides/01-next.md': '# Next Guide JA',
        'i18n/en/docs/index.md': '# Next EN\n\nNext EN body',
        'versioned_docs/v1/index.md': '# V1 JA\n\nV1 JA body',
        'versioned_docs/v1/guides/_category.json': '{"label":"V1ガイド"}',
        'versioned_docs/v1/guides/01-intro.md': '# V1 Guide JA',
        'i18n/en/versioned_docs/v1/index.md': '# V1 EN\n\nV1 EN body',
        'i18n/en/versioned_docs/v1/guides/_category.json': '{"label":"V1 Guides"}',
        'i18n/en/versioned_docs/v1/guides/01-intro.md': '# V1 Guide EN',
        'independoc.config.json': JSON.stringify({
          title: 'Docs',
          lang: 'ja',
          siteUrl: 'https://example.com',
          onBrokenLinks: 'error',
          i18n: {
            defaultLocale: 'ja',
            locales: ['ja', 'en'],
            localeConfigs: {
              ja: { label: '日本語' },
              en: { label: 'English' },
            },
          },
          versions: {
            current: { label: 'Next', path: 'next' },
            latest: 'v1',
            items: [{ name: 'v1', label: 'v1.x', path: '' }],
          },
        }),
      });

      const result = await buildSite({ cwd: tmp, write: true });
      assert.equal(result.brokenLinks.length, 0);
      const out = path.join(tmp, 'dist');

      const rootLlms = await fs.readFile(path.join(out, 'llms.txt'), 'utf8');
      assert.match(rootLlms, /## V1ガイド/);
      assert.match(rootLlms, /- \[V1 JA\]\(https:\/\/example\.com\/\)/);
      assert.doesNotMatch(rootLlms, /- \[V1 EN\]/);
      assert.doesNotMatch(rootLlms, /- \[Next JA\]/);
      assert.match(rootLlms, /## Other Languages & Versions/);
      assert.match(rootLlms, /https:\/\/example\.com\/en\/llms\.txt/);
      assert.match(rootLlms, /https:\/\/example\.com\/next\/llms\.txt/);
      assert.match(rootLlms, /https:\/\/example\.com\/en\/next\/llms\.txt/);

      const rootFull = await fs.readFile(path.join(out, 'llms-full.txt'), 'utf8');
      assert.match(rootFull, /# V1 JA/);
      assert.match(rootFull, /# V1 Guide JA/);
      assert.doesNotMatch(rootFull, /# V1 EN/);
      assert.doesNotMatch(rootFull, /# Next JA/);

      const enLlms = await fs.readFile(path.join(out, 'en', 'llms.txt'), 'utf8');
      assert.match(enLlms, /## V1 Guides/);
      assert.match(enLlms, /- \[V1 EN\]\(https:\/\/example\.com\/en\/\)/);
      assert.doesNotMatch(enLlms, /- \[V1 JA\]/);
      assert.match(enLlms, /https:\/\/example\.com\/llms\.txt/);

      const enFull = await fs.readFile(path.join(out, 'en', 'llms-full.txt'), 'utf8');
      assert.match(enFull, /# V1 EN/);
      assert.match(enFull, /# V1 Guide EN/);
      assert.doesNotMatch(enFull, /# V1 JA/);

      const nextLlms = await fs.readFile(path.join(out, 'next', 'llms.txt'), 'utf8');
      assert.match(nextLlms, /## 開発ガイド/);
      assert.match(nextLlms, /- \[Next JA\]\(https:\/\/example\.com\/next\/\)/);

      await fs.access(path.join(out, 'en', 'next', 'llms.txt'));
      await fs.access(path.join(out, 'en', 'next', 'llms-full.txt'));

      // Collision check against a static file at a per-context llms.txt path
      await writeDocs(tmp, { 'static/en/llms.txt': 'custom' });
      await assert.rejects(() => buildSite({ cwd: tmp, write: false }), /Output path collision/);
    });
  });

  it('supports prefixDefaultLocale without root/locale llms.txt collisions', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '# ホーム',
        'i18n/en/docs/index.md': '# Home',
        'independoc.config.json': JSON.stringify({
          title: 'Docs',
          lang: 'ja',
          onBrokenLinks: 'error',
          i18n: {
            defaultLocale: 'ja',
            locales: ['ja', 'en'],
            prefixDefaultLocale: true,
          },
        }),
      });
      const result = await buildSite({ cwd: tmp, write: true });
      assert.equal(result.brokenLinks.length, 0);
      const out = path.join(tmp, 'dist');
      await fs.access(path.join(out, 'llms.txt'));
      await fs.access(path.join(out, 'llms-full.txt'));
      await fs.access(path.join(out, 'ja', 'llms.txt'));
      await fs.access(path.join(out, 'ja', 'llms-full.txt'));
      await fs.access(path.join(out, 'en', 'llms.txt'));
      await fs.access(path.join(out, 'en', 'llms-full.txt'));
      const enLlms = await fs.readFile(path.join(out, 'en', 'llms.txt'), 'utf8');
      assert.match(enLlms, /\/ja\/llms\.txt/);
    });
  });
});

describe('footer configuration and validation', () => {
  it('omits the footer by default and renders it when configured with a string', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '# Home',
        'independoc.config.json': JSON.stringify({ title: 'Docs' }),
      });
      await buildSite({ cwd: tmp, write: true });
      const defaultHtml = await fs.readFile(path.join(tmp, 'dist', 'index.html'), 'utf8');
      assert.doesNotMatch(defaultHtml, /<footer class="nd-footer">/);
      assert.doesNotMatch(defaultHtml, /Built with/);

      await writeDocs(tmp, {
        'independoc.config.json': JSON.stringify({ title: 'Docs', footer: '© 2026 Example' }),
      });
      await buildSite({ cwd: tmp, write: true });
      const customHtml = await fs.readFile(path.join(tmp, 'dist', 'index.html'), 'utf8');
      assert.match(customHtml, /<footer class="nd-footer">© 2026 Example<\/footer>/);
    });
  });

  it('disables the footer globally and per locale when set to false, null, or empty string', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '# JA',
        'i18n/en/docs/index.md': '# EN',
        'i18n/zh/docs/index.md': '# ZH',
        'independoc.config.json': JSON.stringify({
          title: 'Docs',
          lang: 'ja',
          footer: false,
        }),
      });
      await buildSite({ cwd: tmp, write: true });
      assert.doesNotMatch(await fs.readFile(path.join(tmp, 'dist', 'index.html'), 'utf8'), /<footer class="nd-footer">/);

      await writeDocs(tmp, {
        'independoc.config.json': JSON.stringify({
          title: 'Docs',
          lang: 'ja',
          footer: 'Global Footer',
          i18n: {
            defaultLocale: 'ja',
            locales: ['ja', 'en', 'zh'],
            localeConfigs: {
              ja: { label: '日本語', footer: false },
              en: { label: 'English', footer: null },
              zh: { label: '中文', footer: '' },
            },
          },
        }),
      });
      await buildSite({ cwd: tmp, write: true });
      assert.doesNotMatch(await fs.readFile(path.join(tmp, 'dist', 'index.html'), 'utf8'), /<footer class="nd-footer">/);
      assert.doesNotMatch(await fs.readFile(path.join(tmp, 'dist', 'en', 'index.html'), 'utf8'), /<footer class="nd-footer">/);
      assert.doesNotMatch(await fs.readFile(path.join(tmp, 'dist', 'zh', 'index.html'), 'utf8'), /<footer class="nd-footer">/);

      await writeDocs(tmp, {
        'independoc.config.json': JSON.stringify({
          title: 'Docs',
          footer: null,
        }),
      });
      const loadedNull = await loadConfig({ cwd: tmp });
      assert.equal(loadedNull.footer, '');
    });
  });

  it('rejects non-string/non-null/non-false footer values in config and localeConfigs', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '# Home',
        'independoc.config.json': JSON.stringify({ title: 'Docs', footer: 123 }),
      });
      await assert.rejects(() => loadConfig({ cwd: tmp }), /Invalid config footer/);

      await writeDocs(tmp, {
        'independoc.config.json': JSON.stringify({ title: 'Docs', footer: { text: 'bad' } }),
      });
      await assert.rejects(() => loadConfig({ cwd: tmp }), /Invalid config footer/);

      assert.throws(
        () =>
          normalizeI18nConfig({
            cwd: tmp,
            docsDir: 'docs',
            title: 'Docs',
            tagline: '',
            footer: '',
            lang: 'en',
            i18n: {
              defaultLocale: 'en',
              locales: ['en'],
              localeConfigs: {
                en: { footer: 42 },
              },
            },
          }),
        /Invalid i18n\.localeConfigs\.en\.footer/,
      );
    });
  });
});

describe('redirect configuration', () => {
  it('builds base-path-aware redirect pages that forward fragments with JavaScript', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '# Home\n\n[old](/old-guide/#heading)\n[old file](/old-guide/index.html#heading)',
        'docs/guides/01-target.md': '# Target\n\n## Heading',
        'independoc.config.json': JSON.stringify({
          title: 'Docs',
          basePath: '/docs-base/',
          onBrokenLinks: 'error',
          redirects: {
            '/old-guide/': '/guides/target/',
          },
        }),
      });

      await buildSite({ cwd: tmp, write: true });
      const redirectHtml = await fs.readFile(path.join(tmp, 'dist', 'old-guide', 'index.html'), 'utf8');
      assert.match(redirectHtml, /<meta http-equiv="refresh" content="0; url=\/docs-base\/guides\/target\/">/);
      assert.match(redirectHtml, /location\.replace\("\/docs-base\/guides\/target\/"\+location\.hash\)/);
      assert.match(redirectHtml, /<meta name="robots" content="noindex">/);

      await writeDocs(tmp, {
        'docs/index.md': '# Home\n\n[missing](/old-guide/#missing)',
        'independoc.config.json': JSON.stringify({
          title: 'Docs',
          basePath: '/docs-base/',
          onBrokenLinks: 'warn',
          redirects: { '/old-guide/': '/guides/target/' },
        }),
      });
      const result = await buildSite({ cwd: tmp, write: false });
      assert.ok(
        result.brokenLinks.some((issue) => issue.reason.includes('Anchor "#missing" not found')),
        'unknown fragments on redirect sources must still be reported',
      );
    });
  });

  it('normalizes percent-encoded redirect paths to canonical decoded routes', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '# Home',
        'docs/guides/01-日本語.md': '# Japanese target\n\n## Heading',
        'independoc.config.json': JSON.stringify({
          title: 'Docs',
          basePath: '/docs-base/',
          onBrokenLinks: 'error',
          redirects: {
            '/%E6%97%A7%E3%82%AC%E3%82%A4%E3%83%89/': '/guides/%E6%97%A5%E6%9C%AC%E8%AA%9E/',
          },
        }),
      });

      await buildSite({ cwd: tmp, write: true });
      const redirectHtml = await fs.readFile(path.join(tmp, 'dist', '旧ガイド', 'index.html'), 'utf8');
      assert.match(redirectHtml, /<meta http-equiv="refresh" content="0; url=\/docs-base\/guides\/%E6%97%A5%E6%9C%AC%E8%AA%9E\/">/);
      assert.doesNotMatch(redirectHtml, /url=\/docs-base\/guides\/日本語\//);

      await writeDocs(tmp, {
        'docs/guides/02-100%.md': '# Percent target\n',
      });
      for (const basePath of ['/team%20docs/', '/日本語/']) {
        await writeDocs(tmp, {
          'independoc.config.json': JSON.stringify({
            title: 'Docs',
            basePath,
            onBrokenLinks: 'error',
            redirects: { '/old-percent/': '/guides/100%25/' },
          }),
        });
        await buildSite({ cwd: tmp, write: true });
        const percentRedirect = await fs.readFile(path.join(tmp, 'dist', 'old-percent', 'index.html'), 'utf8');
        assert.match(
          percentRedirect,
          new RegExp(`<meta http-equiv="refresh" content="0; url=${basePath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}guides/100%25/"`),
        );
        assert.doesNotMatch(percentRedirect, /%2520docs|%25E6%2597%25A5%25E6%259C%25AC%25E8%25AA%259E/);
      }
    });
  });

  it('validates redirect targets and rejects malformed redirect config', async () => {
    await withTempDir(async (tmp) => {
      await writeDocs(tmp, {
        'docs/index.md': '# Home',
        'independoc.config.json': JSON.stringify({
          title: 'Docs',
          onBrokenLinks: 'error',
          redirects: { '/old/': '/missing/' },
        }),
      });
      await assert.rejects(() => buildSite({ cwd: tmp, write: false }), /Target page or asset not found/);

      for (const redirects of [
        ['not-an-object'],
        { '/old/': 'https://example.com/target/' },
        { '/old/': '/target/#fragment' },
        { '/old/': '/target/?query=1' },
        { '/old/../secret/': '/target/' },
        { '/%2e%2e/': '/target/' },
        { '/%E6%97%A7%2Fevil/': '/target/' },
        { '/%E6%97/': '/target/' },
        { '/old/': '/target/%3Fquery/' },
        { '/old/': '/old/' },
        { '/old': '/target/', '/old/': '/other/' },
        { '/old/': '/middle/', '/middle/': '/target/' },
      ]) {
        await writeDocs(tmp, {
          'independoc.config.json': JSON.stringify({ title: 'Docs', redirects }),
        });
        await assert.rejects(() => loadConfig({ cwd: tmp }), /Invalid redirects|Invalid config redirects/);
      }
    });
  });
});

