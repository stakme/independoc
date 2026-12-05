import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPages } from '../scripts/build-pages.js';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));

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
});
