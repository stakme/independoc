import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPages } from '../scripts/build-pages.js';
import { decodeHtmlEntities } from '../src/link-checker.js';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));

const LEGACY_REDIRECTS = [
  ['getting-started', '/guides/getting-started/'],
  ['markdown', '/guides/markdown/'],
  ['components', '/guides/components/'],
  ['configuration', '/reference/configuration/'],
  ['cli-and-api', '/reference/cli-and-api/'],
  ['guides/zero-dependency-design', '/design/zero-dependency/'],
];
const REDIRECT_CASES = ['', 'en', 'zh'].flatMap((locale) =>
  LEGACY_REDIRECTS.map(([legacyPath, target]) => ({
    rel: locale ? `${locale}/${legacyPath}` : legacyPath,
    target: locale ? `/${locale}${target}` : target,
  })),
);

async function withTempDir(fn) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'independoc-pages-nojs-'));
  try {
    return await fn(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

async function listAllFiles(rootDir) {
  const files = [];
  async function walk(dir) {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(abs);
      } else if (entry.isFile()) {
        files.push(abs);
      }
    }
  }
  await walk(rootDir);
  return files;
}

describe('GitHub Pages dual build with /no-js/ mirror', () => {
  for (const basePath of ['/', '/independoc/']) {
    it(`builds standard site and zero-script /no-js/ mirror for basePath="${basePath}"`, async () => {
      await withTempDir(async (tmp) => {
        const outDir = path.join(tmp, 'dist');
        const result = await buildPages({
          cwd: REPO_ROOT,
          basePath,
          siteUrl: 'https://stakme.github.io',
          outDir,
        });

        assert.equal(result.basePath, basePath);
        assert.equal(result.noJsBasePath, `${basePath}no-js/`);
        assert.ok(result.mainPageCount > 0);
        assert.equal(result.noJsPageCount, result.mainPageCount);

        // 1. Standard site checks (JA, EN, ZH)
        const jaHome = await fs.readFile(path.join(outDir, 'index.html'), 'utf8');
        const enHome = await fs.readFile(path.join(outDir, 'en', 'index.html'), 'utf8');
        const zhHome = await fs.readFile(path.join(outDir, 'zh', 'index.html'), 'utf8');
        const jaNoJsDoc = await fs.readFile(path.join(outDir, 'design', 'no-js', 'index.html'), 'utf8');

        for (const html of [jaHome, enHome, zhHome, jaNoJsDoc]) {
          assert.doesNotMatch(html, /<footer class="nd-footer">/);
          assert.doesNotMatch(html, /Built with independoc\./);
          assert.match(
            html,
            /<noscript><style>#nd-search-open,#nd-theme-toggle,\.nd-copy-btn\{display:none!important\}<\/style><\/noscript>/,
          );
          assert.doesNotMatch(html, /\/no-js\/no-js\//);
        }

        // Readers should be able to copy the complete working example in every locale.
        const script = await fs.readFile(path.join(REPO_ROOT, 'static/hello-counter.js'), 'utf8');
        const example = script.slice(script.indexOf('class HelloCounter')).trimEnd();
        for (const prefix of ['', 'no-js']) {
          for (const locale of ['', 'en', 'zh']) {
            const guides = path.join(outDir, prefix, locale, 'guides');
            const custom = await fs.readFile(path.join(guides, 'custom-components/index.html'), 'utf8');
            const block = custom.match(/<code class="language-js">([\s\S]*?)<\/code>/)?.[1];
            assert.ok(block);
            assert.doesNotMatch(block, /nd-code__line--hl/);
            assert.match(block, /btn\.type = /);
            assert.equal(decodeHtmlEntities(block.replace(/<[^>]+>/g, '')), example);

            const markdown = await fs.readFile(path.join(guides, 'markdown/index.html'), 'utf8');
            assert.match(markdown, /\/\/ \[!code --\]\n/);
            assert.match(markdown, /nd-code__line--hl" data-line="10"/);
            assert.match(markdown, /nd-code__line--del" data-line="11"/);
            assert.match(markdown, /nd-code__line--add" data-line="12"/);
          }
        }

        // Sidebar reorganized into 3 balanced categories per locale
        assert.match(jaHome, /<summary>使い方<\/summary>/);
        assert.match(jaHome, /<summary>リファレンス<\/summary>/);
        assert.match(jaHome, /<summary>設計<\/summary>/);
        assert.match(enHome, /<summary>Guides<\/summary>/);
        assert.match(enHome, /<summary>Reference<\/summary>/);
        assert.match(enHome, /<summary>Design<\/summary>/);
        assert.match(zhHome, /<summary>使用指南<\/summary>/);
        assert.match(zhHome, /<summary>参考手册<\/summary>/);
        assert.match(zhHome, /<summary>设计理念<\/summary>/);

        // Links to /no-js/ on standard site are rewritten to active basePath + no-js/
        assert.match(jaNoJsDoc, new RegExp(`href="${result.noJsBasePath.replace(/\//g, '\\/')}guides\\/components\\/"`));
        assert.doesNotMatch(jaNoJsDoc, /href="https:\/\/independoc\.stak\.me\/no-js\//);

        // Legacy documentation URLs redirect with hash forwarding in the standard site
        // and are static aliases in the No-JS mirror so heading fragments remain available.
        for (const redirectCase of REDIRECT_CASES) {
          const targetWithBase = `${basePath}${redirectCase.target.slice(1)}`;
          const redirectRel = redirectCase.rel.split('/');
          const standardRedirect = await fs.readFile(
            path.join(outDir, ...redirectRel, 'index.html'),
            'utf8',
          );
          const escapedTarget = targetWithBase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          assert.match(standardRedirect, new RegExp(`<meta http-equiv="refresh" content="0; url=${escapedTarget}">`));
          assert.match(standardRedirect, new RegExp(`location\\.replace\\("${escapedTarget}"\\+location\\.hash\\)`));

          const noJsAlias = await fs.readFile(
            path.join(result.noJsOutDir, ...redirectRel, 'index.html'),
            'utf8',
          );
          assert.doesNotMatch(noJsAlias, /<meta http-equiv="refresh"/);
          assert.match(noJsAlias, /<article class="nd-article">/);
          assert.match(noJsAlias, new RegExp(`href="${escapedTarget}"`));
        }

        // 2. No-JS mirror file checks
        const noJsFiles = await listAllFiles(result.noJsOutDir);
        const relFiles = noJsFiles.map((f) => path.relative(result.noJsOutDir, f).split(path.sep).join('/'));

        assert.equal(
          relFiles.some((f) => f.endsWith('.js') || f.endsWith('.mjs')),
          false,
          'no-js output must contain zero .js/.mjs files',
        );
        assert.equal(
          relFiles.some(
            (f) =>
              f.endsWith('search-index.json') ||
              f.endsWith('search-manifest.json') ||
              f.includes('search-shards/') ||
              f.includes('search-docs/'),
          ),
          false,
          'no-js output must contain zero search index assets',
        );

        const htmlFiles = noJsFiles.filter((f) => f.endsWith('.html'));
        assert.ok(htmlFiles.length > 0);

        for (const htmlFile of htmlFiles) {
          const html = await fs.readFile(htmlFile, 'utf8');
          assert.doesNotMatch(html, /<script(?:\s|>|\/)/i, `${htmlFile} must not contain <script>`);
          assert.doesNotMatch(html, /id="nd-search-dialog"/);
          assert.match(html, /<html\b[^>]*\bdata-no-js="true"/);
          assert.match(html, /<title>\[No-JS\] /);
          assert.match(html, /<meta http-equiv="Content-Security-Policy" content="script-src 'none'">/);
          assert.match(html, /<meta name="robots" content="noindex">/);
          assert.match(html, /class="nd-callout nd-callout--info nd-nojs-banner"/);
          assert.doesNotMatch(html, /\/no-js\/no-js\//);
        }

        // Verify matching back-links on representative JA, EN, ZH no-js pages
        const noJsComponentsJa = await fs.readFile(
          path.join(result.noJsOutDir, 'guides', 'components', 'index.html'),
          'utf8',
        );
        assert.match(
          noJsComponentsJa,
          new RegExp(`class="nd-callout nd-callout--info nd-nojs-banner"[\\s\\S]*?href="${basePath.replace(/\//g, '\\/')}guides\\/components\\/"`),
        );

        const noJsComponentsEn = await fs.readFile(
          path.join(result.noJsOutDir, 'en', 'guides', 'components', 'index.html'),
          'utf8',
        );
        assert.match(
          noJsComponentsEn,
          new RegExp(`class="nd-callout nd-callout--info nd-nojs-banner"[\\s\\S]*?href="${basePath.replace(/\//g, '\\/')}en\\/guides\\/components\\/"`),
        );

        const noJsComponentsZh = await fs.readFile(
          path.join(result.noJsOutDir, 'zh', 'guides', 'components', 'index.html'),
          'utf8',
        );
        assert.match(
          noJsComponentsZh,
          new RegExp(`class="nd-callout nd-callout--info nd-nojs-banner"[\\s\\S]*?href="${basePath.replace(/\//g, '\\/')}zh\\/guides\\/components\\/"`),
        );

        // Escaped <script> text in prose/code on /no-js/design/no-js/ must stay intact
        const noJsDesignPage = await fs.readFile(
          path.join(result.noJsOutDir, 'design', 'no-js', 'index.html'),
          'utf8',
        );
        assert.match(noJsDesignPage, /&lt;script&gt;/);
      });
    });
  }

  it('resolves percent-encoded redirect targets when creating No-JS aliases', async () => {
    await withTempDir(async (tmp) => {
      const projectDir = path.join(tmp, 'project');
      const docsDir = path.join(projectDir, 'docs');
      await fs.mkdir(path.join(docsDir, 'guides'), { recursive: true });
      await fs.writeFile(path.join(docsDir, 'index.md'), '# Home\n');
      await fs.writeFile(path.join(docsDir, 'guides', '01-getting-started.md'), '# Target\n\n## Heading\n');
      await fs.writeFile(
        path.join(projectDir, 'independoc.config.json'),
        JSON.stringify({
          title: 'Docs',
          onBrokenLinks: 'error',
          redirects: { '/old-guide/': '/guides/%67etting-started/' },
        }),
      );

      const result = await buildPages({ cwd: projectDir, basePath: '/', outDir: path.join(tmp, 'dist') });
      const standardRedirect = await fs.readFile(path.join(result.outDirAbs, 'old-guide', 'index.html'), 'utf8');
      assert.match(standardRedirect, /<meta http-equiv="refresh" content="0; url=\/guides\/getting-started\/">/);
      const noJsAlias = await fs.readFile(path.join(result.noJsOutDir, 'old-guide', 'index.html'), 'utf8');
      assert.match(noJsAlias, /<article class="nd-article">/);
      assert.match(noJsAlias, /id="heading"/);
    });
  });

  it('keeps the previous output when No-JS verification fails', async () => {
    await withTempDir(async (tmp) => {
      const projectDir = path.join(tmp, 'project');
      const docsDir = path.join(projectDir, 'docs');
      const outDir = path.join(tmp, 'dist');
      await fs.mkdir(docsDir, { recursive: true });
      await fs.mkdir(outDir, { recursive: true });
      await fs.writeFile(
        path.join(docsDir, 'index.md'),
        '# Home\n\n<a href="https://independoc.stak.me/no-js/missing/">Broken preview</a>\n',
      );
      await fs.writeFile(path.join(outDir, 'sentinel.txt'), 'previous good output\n');

      await assert.rejects(
        () => buildPages({ cwd: projectDir, basePath: '/', outDir }),
        /Broken No-JS link/,
      );

      assert.equal(await fs.readFile(path.join(outDir, 'sentinel.txt'), 'utf8'), 'previous good output\n');
      assert.deepEqual(await fs.readdir(outDir), ['sentinel.txt']);
    });
  });

  it('refuses final outputs that overlap docs or the project root before replacing them', async () => {
    await withTempDir(async (tmp) => {
      const projectDir = path.join(tmp, 'project');
      const docsDir = path.join(projectDir, 'docs');
      await fs.mkdir(docsDir, { recursive: true });
      await fs.writeFile(path.join(docsDir, 'index.md'), '# Home\n');
      await fs.writeFile(path.join(projectDir, 'package.json'), '{"type":"module"}\n');

      for (const outDir of ['docs', '.']) {
        await assert.rejects(
          () => buildPages({ cwd: projectDir, basePath: '/', outDir }),
          /overlaps or contains/,
        );
        assert.equal(await fs.readFile(path.join(docsDir, 'index.md'), 'utf8'), '# Home\n');
        assert.equal(await fs.readFile(path.join(projectDir, 'package.json'), 'utf8'), '{"type":"module"}\n');
      }
    });
  });
});
