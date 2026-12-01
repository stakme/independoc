import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { buildSite } from '../src/builder.js';
import { resolveMessages } from '../src/i18n.js';
import { renderMarkdown, parseLineRanges } from '../src/markdown.js';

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
    assert.match(result.html, /nd-code--line-numbers/);
    assert.match(result.html, /data-line="10"/);
    assert.match(result.html, /nd-code__line--hl/);
    assert.doesNotMatch(result.html, /\[!code highlight\]/);
    const code = result.html.match(/<code class="language-js">([\s\S]*?)<\/code>/)[1];
    assert.equal((code.match(/<span/g) || []).length, (code.match(/<\/span>/g) || []).length);
    assert.match(code, /<span class="hl-com">\/\* multi<\/span>/);
    assert.match(code, /<span class="hl-com">line \*\/<\/span>/);
  });

  it('renders diff and hybrid diff line decorations', () => {
    const pure = renderMarkdown('```diff\n@@ -1 +1 @@\n+new\n-old\n```');
    assert.match(pure.html, /hl-meta/);
    assert.match(pure.html, /nd-code__line--add/);
    assert.match(pure.html, /nd-code__line--del/);
    const hybrid = renderMarkdown('```diff-js\n+const a=1;\n-const b=2;\n```');
    assert.match(hybrid.html, /nd-code__line--add/);
    assert.match(hybrid.html, /<span class="hl-kw">const<\/span>/);
  });
});

describe('extended Web Components', () => {
  it('resolves nd-card hrefs and strips dangerous URLs', () => {
    const good = renderMarkdown('<nd-card-grid cols="2">\n<nd-card title="Start" href="./start.md">\nBody **bold**\n</nd-card>\n</nd-card-grid>', {
      resolveLink: (url) => url === './start.md' ? '/start/' : url,
    });
    assert.match(good.html, /class="nd-card__link" href="\/start\/"/);
    assert.match(good.html, /<strong>bold<\/strong>/);
    assert.equal(good.links[0].resolved, '/start/');

    const bad = renderMarkdown('<nd-card title="Bad" href="javascript:alert(1)">\nBody\n</nd-card>');
    assert.doesNotMatch(bad.html, /javascript:/i);
    assert.doesNotMatch(bad.html, /nd-card__link/);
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
