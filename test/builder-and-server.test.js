import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSite, assertWithinDir } from '../src/builder.js';
import { startDevServer, formatHostForUrl, isAllowedHostHeader } from '../src/server.js';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));

async function withTempDir(fn) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'independoc-e2e-'));
  try {
    return await fn(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

function rawHttpRequest({ host = '127.0.0.1', port, reqPath = '/', headers = {} }) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host, port, path: reqPath, method: 'GET', headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: Buffer.concat(chunks).toString('utf8'),
        });
      });
    });
    req.on('error', reject);
    req.end();
  });
}

describe('zero-dependency & safety guarantees', () => {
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

  it('keeps drafts out of published files even with trailing delimiter spaces or mixed-case Markdown extensions', async () => {
    await withTempDir(async (tmp) => {
      const docs = path.join(tmp, 'docs');
      const dist = path.join(tmp, 'dist');
      await fs.mkdir(docs);
      await fs.writeFile(path.join(docs, 'index.md'), '# Home');
      await fs.writeFile(path.join(docs, 'spaces.md'), '---  \t\r\ndraft: true\r\n---\r\n# DraftSpaces');
      await fs.writeFile(path.join(docs, 'upper.MD'), '---\ndraft: true\n---\n# DraftUpper');
      await fs.writeFile(path.join(docs, 'public.Md'), '# Public');
      const overrides = { siteUrl: 'https://example.com', onBrokenLinks: 'error' };

      await buildSite({ cwd: tmp, overrides });
      const files = await fs.readdir(dist, { recursive: true, withFileTypes: true });
      for (const file of files.filter((entry) => entry.isFile())) {
        const output = path.join(file.parentPath, file.name);
        assert.doesNotMatch(await fs.readFile(output, 'utf8'), /DraftSpaces|DraftUpper|\/(spaces|upper)\//, output);
      }
      assert.match(await fs.readFile(path.join(dist, 'public/index.html'), 'utf8'), /Public/);

      await buildSite({ cwd: tmp, overrides: { ...overrides, includeDrafts: true } });
      assert.match(await fs.readFile(path.join(dist, 'spaces/index.html'), 'utf8'), /DraftSpaces/);
      assert.match(await fs.readFile(path.join(dist, 'upper/index.html'), 'utf8'), /DraftUpper/);
      await assert.rejects(fs.access(path.join(dist, 'upper.MD')), { code: 'ENOENT' });
    });
  });

  it('refuses to overwrite docsDir, project root, or symlinked docsDir', async () => {
    await withTempDir(async (tmp) => {
      const docsDir = path.join(tmp, 'docs');
      await fs.mkdir(docsDir, { recursive: true });
      await fs.writeFile(path.join(docsDir, 'index.md'), '# Safe Doc');

      await assert.rejects(
        () => buildSite({ cwd: tmp, overrides: { docsDir: 'docs', outDir: 'docs' } }),
        /overlaps or contains docsDir/,
      );
      await assert.rejects(
        () => buildSite({ cwd: tmp, overrides: { docsDir: 'docs', outDir: '.' } }),
        /overlaps or contains project root/,
      );

      // Symlink pointing to docsDir must also be refused without deleting docs/index.md
      const linkOut = path.join(tmp, 'dist-link');
      await fs.symlink(docsDir, linkOut);
      await assert.rejects(
        () => buildSite({ cwd: tmp, overrides: { docsDir: 'docs', outDir: 'dist-link' } }),
        /overlaps or contains docsDir/,
      );

      // Verify original file is untouched
      assert.equal(await fs.readFile(path.join(docsDir, 'index.md'), 'utf8'), '# Safe Doc');
    });
  });

  it('rejects output collisions between static assets, docs assets, and generated pages', async () => {
    await withTempDir(async (tmp) => {
      await fs.mkdir(path.join(tmp, 'docs'), { recursive: true });
      await fs.mkdir(path.join(tmp, 'static'), { recursive: true });
      await fs.writeFile(path.join(tmp, 'docs', 'index.md'), '# Home');
      await fs.writeFile(path.join(tmp, 'docs', 'logo.svg'), '<svg>docs</svg>');
      await fs.writeFile(path.join(tmp, 'static', 'logo.svg'), '<svg>static</svg>');

      await assert.rejects(
        () => buildSite({ cwd: tmp, overrides: { docsDir: 'docs', outDir: 'dist' } }),
        /Output path collision on "logo\.svg"/,
      );
    });

    await withTempDir(async (tmp) => {
      await fs.mkdir(path.join(tmp, 'docs'), { recursive: true });
      await fs.mkdir(path.join(tmp, 'static'), { recursive: true });
      await fs.writeFile(path.join(tmp, 'docs', 'index.md'), '# Home');
      await fs.writeFile(path.join(tmp, 'docs', 'setup.md'), '# Setup');
      await fs.writeFile(path.join(tmp, 'static', 'setup'), 'file-collision');

      await assert.rejects(
        () => buildSite({ cwd: tmp, overrides: { docsDir: 'docs', outDir: 'dist' } }),
        /Output path collision/,
      );
    });
  });

  it('rejects case-only output collisions for portable output archives', async () => {
    await withTempDir(async (tmp) => {
      await fs.mkdir(path.join(tmp, 'docs'), { recursive: true });
      await fs.mkdir(path.join(tmp, 'static'), { recursive: true });
      await fs.writeFile(path.join(tmp, 'docs', 'index.md'), '# Home');
      await fs.writeFile(path.join(tmp, 'docs', 'logo.svg'), '<svg>docs</svg>');
      await fs.writeFile(path.join(tmp, 'static', 'Logo.svg'), '<svg>static</svg>');

      await assert.rejects(
        () => buildSite({ cwd: tmp, overrides: { docsDir: 'docs', outDir: 'dist' } }),
        /Output path collision/,
      );
    });
  });

  it('refuses to replace an existing regular file used as output path', async () => {
    await withTempDir(async (tmp) => {
      await fs.mkdir(path.join(tmp, 'docs'), { recursive: true });
      await fs.writeFile(path.join(tmp, 'docs', 'index.md'), '# Home');
      await fs.writeFile(path.join(tmp, 'notes.txt'), 'keep me');

      await assert.rejects(
        () => buildSite({ cwd: tmp, overrides: { docsDir: 'docs', outDir: 'notes.txt' } }),
        /exists and is not a directory/,
      );
      assert.equal(await fs.readFile(path.join(tmp, 'notes.txt'), 'utf8'), 'keep me');
    });
  });

  it('reports a missing root page as a broken strict-link target', async () => {
    await withTempDir(async (tmp) => {
      await fs.mkdir(path.join(tmp, 'docs'), { recursive: true });
      await fs.writeFile(path.join(tmp, 'docs', 'getting-started.md'), '# Guide');

      await assert.rejects(
        () =>
          buildSite({
            cwd: tmp,
            overrides: { docsDir: 'docs', outDir: 'dist', onBrokenLinks: 'error' },
          }),
        /site root/,
      );
    });
  });

  it('validates Host headers and canonicalizes IPv6 URLs', () => {
    assert.equal(formatHostForUrl('::1'), '[::1]');
    assert.equal(formatHostForUrl('::1%lo'), '[::1]');
    assert.equal(formatHostForUrl('::ffff:127.0.0.1'), '[::ffff:7f00:1]');
    assert.equal(formatHostForUrl('127.0.0.1'), '127.0.0.1');
    assert.equal(isAllowedHostHeader('127.0.0.1:3000', '127.0.0.1'), true);
    assert.equal(isAllowedHostHeader('localhost:3000', '127.0.0.1'), true);
    assert.equal(isAllowedHostHeader('[::1]:3000', '::1'), true);
    assert.equal(isAllowedHostHeader('[::1]:3000', '::1%lo'), true);
    assert.equal(isAllowedHostHeader('[::1]:3000', '0:0:0:0:0:0:0:1'), true);
    assert.equal(isAllowedHostHeader('[::ffff:7f00:1]:3000', '::ffff:127.0.0.1'), true);
    assert.equal(isAllowedHostHeader('evil.example:3000', '127.0.0.1'), false);
    assert.equal(isAllowedHostHeader('evil.example:3000', '0.0.0.0'), true);
    assert.equal(isAllowedHostHeader('evil.example:3000', '0:0:0:0:0:0:0:0'), true);
  });
});

describe('buildSite & startDevServer end-to-end', () => {
  it('builds static HTML, preserves normal Unix dir permissions, conditionally loads components.js, and supports basePath', async () => {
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

      // Verify output directory permissions match normal fs.mkdir mode (not mkdtemp's 0700)
      if (process.platform !== 'win32') {
        const probeDir = path.join(tmp, 'mode-probe');
        await fs.mkdir(probeDir);
        const expectedMode = (await fs.stat(probeDir)).mode & 0o777;
        const actualMode = (await fs.stat(outDir)).mode & 0o777;
        assert.equal(actualMode, expectedMode);
      }

      const indexHtml = await fs.readFile(path.join(outDir, 'index.html'), 'utf8');
      const tabsHtml = await fs.readFile(path.join(outDir, 'tabs', 'index.html'), 'utf8');
      const notFoundHtml = await fs.readFile(path.join(outDir, '404.html'), 'utf8');
      const searchJson = JSON.parse(
        await fs.readFile(path.join(outDir, 'search-index.json'), 'utf8'),
      );

      // Plain page does NOT load components.js and puts skip-link before mobile checkbox
      assert.doesNotMatch(indexHtml, /components\.js/);
      assert.match(indexHtml, /id="nd-nav-drawer"/);
      assert.ok(indexHtml.indexOf('nd-skip-link') < indexHtml.indexOf('nd-nav-drawer'));
      assert.match(indexHtml, /href="\/sub\/assets\/theme\.css"/);
      assert.match(indexHtml, /href="\/sub\/tabs\/"/);
      assert.doesNotMatch(indexHtml, /__independoc_sse/);

      // Page with <nd-tabs> DOES load components.js
      assert.match(tabsHtml, /src="\/sub\/assets\/components\.js"/);
      assert.match(notFoundHtml, /404 — Page Not Found/);
      assert.equal(searchJson.length, 2);
    });
  });

  it('preserves the query when adding a trailing slash to the preview base path', async () => {
    await withTempDir(async (tmp) => {
      await fs.mkdir(path.join(tmp, 'docs'));
      await fs.writeFile(path.join(tmp, 'docs/index.md'), '# Home');
      const dev = await startDevServer({
        cwd: tmp, overrides: { basePath: '/manual/' }, port: 0, watch: false,
      });
      try {
        for (const query of ['', '?tab=setup&tag=a%2Fb&tag=c']) {
          const res = await rawHttpRequest({ port: dev.port, reqPath: `/manual${query}` });
          assert.equal(res.status, 302);
          assert.equal(res.headers.location, `/manual/${query}`);
        }
      } finally {
        await dev.close();
      }
    });
  });

  it('serves built pages, 404s on indexless category dirs, blocks invalid Host, and streams SSE reload on file edit', async () => {
    await withTempDir(async (tmp) => {
      const docsDir = path.join(tmp, 'docs');
      await fs.mkdir(path.join(docsDir, 'guides'), { recursive: true });
      await fs.writeFile(path.join(docsDir, 'index.md'), '# Dev Home\n\nInitial version.');
      await fs.writeFile(path.join(docsDir, 'guides', '01-intro.md'), '# Guide Intro');

      const dev = await startDevServer({
        cwd: tmp,
        overrides: { docsDir: 'docs', outDir: 'dist' },
        port: 0,
        watch: true,
      });

      try {
        // 1. Standard page
        const res = await fetch(dev.url);
        assert.equal(res.status, 200);
        const body = await res.text();
        assert.match(body, /Initial version/);
        assert.match(body, /__independoc_sse/);

        // 2. Clean page URLs without a trailing slash are normalized before relative links resolve
        const cleanRes = await rawHttpRequest({
          port: dev.port,
          reqPath: '/guides/intro?from=test',
        });
        assert.equal(cleanRes.status, 302);
        assert.equal(cleanRes.headers.location, '/guides/intro/?from=test');
        const repeatedSlashRes = await rawHttpRequest({
          port: dev.port,
          reqPath: '/guides//intro?from=test',
        });
        assert.equal(repeatedSlashRes.status, 302);
        assert.equal(repeatedSlashRes.headers.location, '/guides/intro/?from=test');
        assert.ok(!repeatedSlashRes.headers.location.startsWith('//'));
        const cleanBody = await fetch(`${dev.url}guides/intro/`);
        assert.match(await cleanBody.text(), /Guide Intro/);

        // 3. Category directory without index.md returns 404 (not 500 with local paths)
        const catRes = await fetch(`${dev.url}guides/`);
        assert.equal(catRes.status, 404);
        const catBody = await catRes.text();
        assert.match(catBody, /404 — Page Not Found/);
        assert.doesNotMatch(catBody, new RegExp(tmp.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));

        // 4. Invalid Host header is rejected with 403 (DNS rebinding defense)
        const badHostRes = await rawHttpRequest({
          port: dev.port,
          reqPath: '/',
          headers: { Host: `evil.example:${dev.port}` },
        });
        assert.equal(badHostRes.status, 403);

        // 5. Starting a second server on the same occupied port fails cleanly without leaking watchers
        await assert.rejects(
          () =>
            startDevServer({
              cwd: tmp,
              overrides: { docsDir: 'docs', outDir: 'dist' },
              port: dev.port,
              watch: true,
            }),
          /EADDRINUSE/,
        );

        // 6. Real SSE live-reload integration test: connect, edit file, receive `event: reload`
        const ac = new AbortController();
        const sseRes = await fetch(`${dev.url}__independoc_sse`, { signal: ac.signal });
        assert.equal(sseRes.status, 200);
        assert.match(sseRes.headers.get('content-type') || '', /text\/event-stream/);

        const reader = sseRes.body.getReader();
        const decoder = new TextDecoder();

        // Read initial `: connected` comment
        const firstChunk = await reader.read();
        assert.match(decoder.decode(firstChunk.value), /: connected/);

        // Edit markdown file and await SSE reload event
        await fs.writeFile(path.join(docsDir, 'index.md'), '# Dev Home\n\nUpdated via watch!');

        let receivedReload = false;
        const deadline = Date.now() + 5000;
        while (!receivedReload && Date.now() < deadline) {
          let timerId;
          const next = await Promise.race([
            reader.read(),
            new Promise((_, rej) => {
              timerId = setTimeout(() => rej(new Error('SSE reload timeout')), 4000);
            }),
          ]);
          clearTimeout(timerId);
          if (next.done) break;
          if (decoder.decode(next.value).includes('event: reload')) {
            receivedReload = true;
          }
        }
        await reader.cancel().catch(() => {});
        ac.abort();
        assert.equal(receivedReload, true, 'Expected SSE event: reload after editing docs/index.md');

        const updatedRes = await fetch(dev.url);
        assert.equal(updatedRes.status, 200);
        assert.match(await updatedRes.text(), /Updated via watch!/);
      } finally {
        await dev.close();
      }
    });
  });

  it('watches a static directory created after server startup', async () => {
    await withTempDir(async (tmp) => {
      const docsDir = path.join(tmp, 'docs');
      await fs.mkdir(docsDir, { recursive: true });
      await fs.writeFile(path.join(docsDir, 'index.md'), '# Home');

      const dev = await startDevServer({
        cwd: tmp,
        overrides: { docsDir: 'docs', outDir: 'dist' },
        port: 0,
        watch: true,
      });

      try {
        const ac = new AbortController();
        const sseRes = await fetch(`${dev.url}__independoc_sse`, { signal: ac.signal });
        const reader = sseRes.body.getReader();
        const decoder = new TextDecoder();
        await reader.read();

        await fs.mkdir(path.join(tmp, 'static'));
        await fs.writeFile(path.join(tmp, 'static', 'hello.txt'), 'static hello');

        let receivedReload = false;
        const deadline = Date.now() + 5000;
        while (!receivedReload && Date.now() < deadline) {
          let timerId;
          const next = await Promise.race([
            reader.read(),
            new Promise((_, rej) => {
              timerId = setTimeout(() => rej(new Error('SSE static reload timeout')), 4000);
            }),
          ]);
          clearTimeout(timerId);
          if (next.done) break;
          if (decoder.decode(next.value).includes('event: reload')) receivedReload = true;
        }
        await reader.cancel().catch(() => {});
        ac.abort();
        assert.equal(receivedReload, true, 'Expected reload after creating static/');

        const assetRes = await fetch(`${dev.url}hello.txt`);
        assert.equal(assetRes.status, 200);
        assert.equal(await assetRes.text(), 'static hello');
      } finally {
        await dev.close();
      }
    });
  });

  it('supports IPv6 loopback bind host (::1)', async () => {
    await withTempDir(async (tmp) => {
      const docsDir = path.join(tmp, 'docs');
      await fs.mkdir(docsDir, { recursive: true });
      await fs.writeFile(path.join(docsDir, 'index.md'), '# IPv6 Home');

      let dev;
      try {
        dev = await startDevServer({
          cwd: tmp,
          overrides: { docsDir: 'docs', outDir: 'dist' },
          host: '::1',
          port: 0,
          watch: false,
        });
      } catch (err) {
        // Skip only if IPv6 loopback is unavailable in the environment
        if (err.code === 'EADDRNOTAVAIL' || err.code === 'EAFNOSUPPORT') return;
        throw err;
      }

      try {
        assert.match(dev.url, /^http:\/\/\[::1\]:\d+\/$/);
        const res = await fetch(dev.url);
        assert.equal(res.status, 200);
        assert.match(await res.text(), /IPv6 Home/);
      } finally {
        await dev.close();
      }
    });
  });
});
