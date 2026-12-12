import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { discoverDocs } from '../src/sidebar.js';
import { renderMarkdown } from '../src/markdown.js';
import { createLinkResolver, checkLinks } from '../src/link-checker.js';
import { render404Page } from '../src/template.js';

async function withTempDir(fn) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'independoc-test-'));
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

  it('skips HTML comments/raw-text, handles SVG self-closing title, underscore custom elements, 404 anchors, and strict sub-path HTML links', async () => {
    await withTempDir(async (tmp) => {
      await fs.writeFile(
        path.join(tmp, 'index.md'),
        [
          '# Home',
          '',
          '<!-- <a href="/coming-soon/">Commented out link</a> -->',
          '<script>const fake = \'<a href="/fake-script-link/" id="fake-script-id">x</a>\';</script>',
          '<textarea><a href="/fake-textarea-link/">x</a></textarea>',
          '<div><svg><title /></svg></div>',
          '<div id="after-svg">After SVG</div>',
          '<a_icon-link href="/not-a-page-link">Custom icon</a_icon-link>',
          '<div id = "spaced-id" data-id="not-an-anchor">Spaced</div>',
          '<h2 id=unquoted-id>Unquoted</h2>',
          '<span id="a&amp;b">Entity</span>',
          '',
          '[After SVG](#after-svg)',
          '[Spaced](#spaced-id)',
          '[Unquoted](#unquoted-id)',
          '[Entity](#a&b)',
          '[Fake data-id](#not-an-anchor)',
          '[Fake script id](#fake-script-id)',
          '[Bad 404 anchor](/404.html#missing)',
          '[Unbuilt 404 route](/404/)',
          '',
          '<a href="/setup/">Missing basePath in raw HTML</a>',
          '<a href="/docs/setup/">Valid raw HTML with basePath</a>',
          '<a href="setup/">Valid relative raw HTML</a>',
          '<a data-href="/docs/setup/" href = /docs/missing-unquoted/>Bad unquoted</a>',
        ].join('\n'),
      );
      await fs.writeFile(
        path.join(tmp, '01-setup.md'),
        '# Setup\n\n## Install\n\n<div id="shared-doc-only">Doc only</div>',
      );

      const { docs, sidebar } = await discoverDocs(tmp);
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
      // Give index page the same doc-only ID to confirm 404.html catches missing nav fragment
      pages.find((p) => p.route === '/').html += '\n<div id="shared-doc-only">Doc only</div>';

      const html404 = render404Page({
        config: { title: 'Test Docs', basePath: '/docs/', nav: [] },
        sidebar,
      });

      const broken = checkLinks({
        pages,
        extraHtmlFiles: [{ fileUrl: '/404.html', label: '/404.html', html: html404 }],
        assetUrls: new Set(),
        basePath: '/docs/',
        nav: [
          { label: 'Skip to body', href: '#nd-content' },
          { label: 'Missing on 404', href: '#shared-doc-only' },
          { label: 'Direct HTML page', href: '/setup/index.html#install' },
          { label: 'Direct 404', href: '/404.html' },
          { label: 'Valid 404 anchor', href: '/404.html#nd-content' },
          { label: 'Top of 404', href: '/404.html#top' },
          { label: 'Top of 404 uppercase', href: '/404.html#TOP' },
          { label: 'Bad anchor on direct HTML', href: '/setup/index.html#nope' },
        ],
      });

      assert.equal(broken.length, 8, `Unexpected broken links: ${JSON.stringify(broken, null, 2)}`);
      assert.ok(broken.some((b) => b.link === '#not-an-anchor'));
      assert.ok(broken.some((b) => b.link === '#fake-script-id'));
      assert.ok(broken.some((b) => b.link === '/404.html#missing'));
      assert.ok(broken.some((b) => b.link === '/404/'));
      assert.ok(broken.some((b) => b.link === '/setup/'));
      assert.ok(broken.some((b) => b.link === '/docs/missing-unquoted/'));
      assert.ok(
        broken.some(
          (b) =>
            b.source === 'config.nav' &&
            b.link === '#shared-doc-only' &&
            b.reason.includes('/404.html'),
        ),
      );
      assert.ok(broken.some((b) => b.source === 'config.nav' && b.link === '/setup/index.html#nope'));

      // Ignored & valid targets must NOT fail
      assert.ok(!broken.some((b) => b.link === '/coming-soon/'));
      assert.ok(!broken.some((b) => b.link === '/fake-script-link/'));
      assert.ok(!broken.some((b) => b.link === '/fake-textarea-link/'));
      assert.ok(!broken.some((b) => b.link === '/not-a-page-link'));
      assert.ok(!broken.some((b) => b.link === '#after-svg'));
      assert.ok(!broken.some((b) => b.link === '#spaced-id'));
      assert.ok(!broken.some((b) => b.link === '#unquoted-id'));
      assert.ok(!broken.some((b) => b.link === '#a&b'));
      assert.ok(!broken.some((b) => b.link === '#nd-content'));
      assert.ok(!broken.some((b) => b.link === '/setup/index.html#install'));
      assert.ok(!broken.some((b) => b.link === '/404.html'));
      assert.ok(!broken.some((b) => b.link === '/404.html#nd-content'));
      assert.ok(!broken.some((b) => b.link === '/404.html#top'));
      assert.ok(!broken.some((b) => b.link === '/404.html#TOP'));
    });
  });

  it('rejects generated pages as image sources but allows page links and image assets', () => {
    const home = { relFromDocs: 'index.md', route: '/' };
    const resolveLink = createLinkResolver({
      currentDoc: home, docByRelPath: new Map(), assetByRelPath: new Map(), basePath: '/docs/',
    });
    const rendered = renderMarkdown([
      '![Wrong](/guide/)',
      '[Guide](/guide/)',
      '![Logo](/logo.svg?v=1#icon)',
      '![Remote](https://example.com/photo.png)',
      '',
      '<img src="guide/index.html">',
      '<img src="/docs/404.html">',
      '<img src="#top">',
    ].join('\n'), { resolveLink });
    const broken = checkLinks({
      pages: [
        { ...home, ...rendered },
        { route: '/guide/', outRelPath: 'guide/index.html', html: '<h1>Guide</h1>' },
      ],
      extraHtmlFiles: [{ fileUrl: '/404.html', html: '<p>Not found</p>' }],
      assetUrls: new Set(['/logo.svg', '/404.html']),
      basePath: '/docs/',
    });
    assert.deepEqual(broken.map((issue) => issue.link), ['/guide/', 'guide/index.html', '/docs/404.html', '#top']);
    assert.ok(broken.every((issue) => issue.reason.includes('Image asset')));
  });

  it('preserves query strings and matches percent-encoded asset paths', async () => {
    const currentDoc = { relFromDocs: 'index.md', route: '/' };
    const resolveLink = createLinkResolver({
      currentDoc,
      docByRelPath: new Map([['guide.md', { route: '/guide/' }]]),
      assetByRelPath: new Map([
        ['my file.pdf', { url: '/my file.pdf' }],
        ['C#.pdf', { url: '/C#.pdf' }],
      ]),
      basePath: '/docs/',
    });

    assert.equal(resolveLink('./guide.md?tab=install#setup', false), '/docs/guide/?tab=install#setup');
    assert.equal(resolveLink('?tab=home#top', false), '?tab=home#top');
    assert.equal(resolveLink('./my%20file.pdf', true), '/docs/my%20file.pdf');
    assert.equal(resolveLink('./C%23.pdf', true), '/docs/C%23.pdf');

    const broken = checkLinks({
      pages: [
        {
          relFromDocs: 'index.md',
          route: '/',
          html: '',
          headings: [],
          links: [
            { raw: '?tab=home', resolved: '?tab=home', isImage: false },
            { raw: './my%20file.pdf', resolved: '/docs/my%20file.pdf', isImage: true },
            { raw: './C%23.pdf', resolved: '/docs/C%23.pdf', isImage: true },
            { raw: './資料.pdf', resolved: '/docs/%E8%B3%87%E6%96%99.pdf', isImage: true },
            { raw: './a%2Fb.pdf', resolved: '/docs/a%2Fb.pdf', isImage: true },
          ],
        },
      ],
      assetUrls: new Set(['/my file.pdf', '/C#.pdf', '/資料.pdf', '/a/b.pdf']),
      basePath: '/docs/',
      nav: [],
    });
    assert.equal(broken.length, 1);
    assert.match(broken[0].link, /a%2Fb\.pdf/);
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
