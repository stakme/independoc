import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSite, assertWithinDir } from '../src/builder.js';
import { startDevServer } from '../src/server.js';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));

async function withTempDir(fn) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'nulldepdoc-e2e-'));
  try {
    return await fn(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

describe('zero-dependency package guarantees', () => {
  it('has zero runtime and dev npm dependencies', async () => {
    const pkg = JSON.parse(await fs.readFile(path.join(REPO_ROOT, 'package.json'), 'utf8'));
    assert.equal(Object.keys(pkg.dependencies || {}).length, 0);
    assert.equal(Object.keys(pkg.devDependencies || {}).length, 0);
  });

  it('prevents writing outside outDir', () => {
    assert.throws(
      () => assertWithinDir('/tmp/dist', '/tmp/dist/../escape.html'),
      /outside output directory/,
    );
  });
});

describe('buildSite & startDevServer end-to-end', () => {
  it('builds static HTML, conditionally loads components.js, and supports basePath', async () => {
    await withTempDir(async (tmp) => {
      const docsDir = path.join(tmp, 'docs');
      const outDir = path.join(tmp, 'dist');
      await fs.mkdir(docsDir, { recursive: true });

      await fs.writeFile(
        path.join(docsDir, 'index.md'),
        '# Plain Page\n\nNo custom elements here. See [Tabs](./01-tabs.md).',
      );
      await fs.writeFile(
        path.join(docsDir, '01-tabs.md'),
        '# Tabs Page\n\n<nd-tabs><nd-tab label="A">Hello</nd-tab></nd-tabs>',
      );

      const result = await buildSite({
        cwd: tmp,
        overrides: {
          docsDir: 'docs',
          outDir: 'dist',
          basePath: '/sub/',
          onBrokenLinks: 'error',
        },
      });

      assert.equal(result.pageCount, 2);
      assert.equal(result.brokenLinks.length, 0);

      const indexHtml = await fs.readFile(path.join(outDir, 'index.html'), 'utf8');
      const tabsHtml = await fs.readFile(path.join(outDir, 'tabs', 'index.html'), 'utf8');
      const notFoundHtml = await fs.readFile(path.join(outDir, '404.html'), 'utf8');
      const searchJson = JSON.parse(
        await fs.readFile(path.join(outDir, 'search-index.json'), 'utf8'),
      );

      // Plain page does NOT load components.js
      assert.doesNotMatch(indexHtml, /components\.js/);
      assert.match(indexHtml, /href="\/sub\/assets\/theme\.css"/);
      assert.match(indexHtml, /href="\/sub\/tabs\/"/);
      assert.doesNotMatch(indexHtml, /__nulldepdoc_sse/);

      // Page with <nd-tabs> DOES load components.js
      assert.match(tabsHtml, /src="\/sub\/assets\/components\.js"/);
      assert.match(notFoundHtml, /404 — Page Not Found/);
      assert.equal(searchJson.length, 2);
    });
  });

  it('serves built pages, 404s, and SSE endpoint via zero-dep dev server', async () => {
    await withTempDir(async (tmp) => {
      const docsDir = path.join(tmp, 'docs');
      await fs.mkdir(docsDir, { recursive: true });
      await fs.writeFile(path.join(docsDir, 'index.md'), '# Dev Home\n\nHello server.');

      const dev = await startDevServer({
        cwd: tmp,
        overrides: { docsDir: 'docs', outDir: 'dist' },
        port: 0,
        watch: false,
      });

      try {
        const res = await fetch(dev.url);
        assert.equal(res.status, 200);
        const body = await res.text();
        assert.match(body, /Dev Home/);
        assert.match(body, /__nulldepdoc_sse/);

        const notFound = await fetch(`${dev.url}does-not-exist/`);
        assert.equal(notFound.status, 404);
        assert.match(await notFound.text(), /404 — Page Not Found/);

        const cssRes = await fetch(`${dev.url}assets/theme.css`);
        assert.equal(cssRes.status, 200);
        assert.match(cssRes.headers.get('content-type') || '', /text\/css/);
      } finally {
        await dev.close();
      }
    });
  });
});
