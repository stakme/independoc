import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { discoverDocs } from '../src/sidebar.js';
import { renderMarkdown } from '../src/markdown.js';
import { createLinkResolver, checkLinks } from '../src/link-checker.js';

async function withTempDir(fn) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'nulldepdoc-test-'));
  try {
    return await fn(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

describe('sidebar discovery and link checking', () => {
  it('orders docs by numeric prefix, skips commented drafts, and builds prev/next navigation', async () => {
    await withTempDir(async (tmp) => {
      await fs.writeFile(path.join(tmp, 'index.md'), '# Home\n\nSee [Setup](./01-setup.md#install).');
      await fs.writeFile(path.join(tmp, '01-setup.md'), '# Setup\n\n## Install\n\nDone.');
      await fs.writeFile(
        path.join(tmp, '02-secret.md'),
        '---\ndraft: true # 未公開\ntitle: Draft\n---\n# Hidden',
      );
      await fs.mkdir(path.join(tmp, 'guides'));
      await fs.writeFile(
        path.join(tmp, 'guides', '_category.json'),
        JSON.stringify({ label: 'Guides', position: 10 }),
      );
      await fs.writeFile(path.join(tmp, 'guides', '01-deploy.md'), '# Deploy\n\nBack to [Home](../index.md).');

      const { docs, sidebar, navMap } = await discoverDocs(tmp);
      assert.equal(docs.length, 3);
      assert.equal(sidebar[0].route, '/');
      assert.equal(sidebar[1].route, '/setup/');
      assert.equal(sidebar[2].type, 'category');
      assert.equal(sidebar[2].label, 'Guides');

      assert.equal(navMap.get('/').next.route, '/setup/');
      assert.equal(navMap.get('/setup/').prev.route, '/');
      assert.equal(navMap.get('/setup/').next.route, '/guides/deploy/');
      assert.equal(navMap.get('/guides/deploy/').next, null);

      // Verify relative .md links rewrite and pass link checking with basePath
      const docByRelPath = new Map(docs.map((d) => [d.relFromDocs, d]));
      const pages = docs.map((doc) => {
        const resolveLink = createLinkResolver({
          currentDoc: doc,
          docByRelPath,
          assetByRelPath: new Map(),
          basePath: '/docs/',
        });
        return { ...doc, ...renderMarkdown(doc.content, { resolveLink }) };
      });

      const homePage = pages.find((p) => p.route === '/');
      assert.match(homePage.html, /href="\/docs\/setup\/#install"/);

      const broken = checkLinks({
        pages,
        assetUrls: new Set(),
        basePath: '/docs/',
        nav: [{ label: 'Setup', href: '/setup/' }],
      });
      assert.deepEqual(broken, []);
    });
  });

  it('recognizes HTML id attributes as valid anchor targets and detects broken raw HTML & nav links', async () => {
    await withTempDir(async (tmp) => {
      await fs.writeFile(
        path.join(tmp, 'index.md'),
        [
          '# Home',
          '',
          '<h2 id="manual-id">Manual Heading</h2>',
          '',
          '[Valid HTML anchor](#manual-id)',
          '',
          '<a href="/missing-html-target/">Broken HTML link</a>',
          '',
          '[Missing](./nope.md)',
          '',
          '[Bad Anchor](#nonexistent)',
        ].join('\n'),
      );
      const { docs } = await discoverDocs(tmp);
      const docByRelPath = new Map(docs.map((d) => [d.relFromDocs, d]));
      const pages = docs.map((doc) => {
        const resolveLink = createLinkResolver({
          currentDoc: doc,
          docByRelPath,
          assetByRelPath: new Map(),
          basePath: '/',
        });
        return { ...doc, ...renderMarkdown(doc.content, { resolveLink }) };
      });

      const broken = checkLinks({
        pages,
        assetUrls: new Set(),
        basePath: '/',
        nav: [
          { label: 'Valid Home', href: '/' },
          { label: 'Stale Nav', href: '/old-slug/' },
        ],
      });

      assert.equal(broken.length, 4);
      assert.ok(broken.some((b) => b.link === './nope.md'));
      assert.ok(broken.some((b) => b.link === '#nonexistent'));
      assert.ok(broken.some((b) => b.link === '/missing-html-target/'));
      assert.ok(broken.some((b) => b.source === 'config.nav' && b.link === '/old-slug/'));
      // `#manual-id` must NOT be reported as broken
      assert.ok(!broken.some((b) => b.link === '#manual-id'));
    });
  });

  it('rejects duplicate routes including repeated-slash variants and rejects dot segments', async () => {
    await withTempDir(async (tmp) => {
      await fs.writeFile(path.join(tmp, 'a.md'), '---\nslug: /guides//setup/\n---\n# A');
      await fs.writeFile(path.join(tmp, 'b.md'), '---\nslug: /guides/setup/\n---\n# B');
      await assert.rejects(() => discoverDocs(tmp), /Duplicate route/);
    });

    await withTempDir(async (tmp) => {
      await fs.writeFile(path.join(tmp, 'bad.md'), '---\nslug: /guides/../secret/\n---\n# Bad');
      await assert.rejects(() => discoverDocs(tmp), /Invalid route segment/);
    });
  });
});
