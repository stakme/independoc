import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { buildSite } from '../src/builder.js';
import { renderMarkdown, parseLineRanges } from '../src/markdown.js';

const execFileAsync = promisify(execFile);
const CLI = path.resolve('bin/nulldepdoc.js');

async function withTempDir(fn) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'nulldepdoc-features-'));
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
        'nulldepdoc.config.json': JSON.stringify({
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
        'nulldepdoc.config.json': JSON.stringify({ title: 'T', siteUrl: 'https://old.example.com', onBrokenLinks: 'error' }),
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
        'nulldepdoc.config.json': JSON.stringify({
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
      assert.match(enGuide, /href="\/sub\/guide\/"/);
      assert.match(enGuide, /hreflang="x-default" href="\/sub\/guide\/"/);
      assert.match(enGuide, /data-search-index="\/en\/search-index\.json"/);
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
        'nulldepdoc.config.json': JSON.stringify({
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
        'nulldepdoc.config.json': JSON.stringify({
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
        'nulldepdoc.config.json': JSON.stringify({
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
});
