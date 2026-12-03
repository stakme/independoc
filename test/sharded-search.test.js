import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { setImmediate } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { test } from 'node:test';
import { createSearchEngine, parseSearchQuery, renderSearchResults } from '../src/client/search.js';
import { buildSearchIndex } from '../src/search.js';
import { buildShardedSearchAssets } from '../src/sharded-search.js';

const runCli = promisify(execFile);
const cli = fileURLToPath(new URL('../bin/independoc.js', import.meta.url));
const origin = 'https://docs.example';
const indexUrl = `${origin}/search-manifest.json`;
const simpleUrl = `${origin}/search-index.json`;
const context = { routePrefix: '/', searchIndexRoute: '/search-manifest.json', searchIndexOutRel: 'search-manifest.json' };

function page(id, { body = '', title = `Page ${id}`, description = '', tags = [], headings = [] } = {}) {
  return { route: `/page-${id}/`, title, description, html: body, tags, headings };
}

function assetsFor(pages) {
  const assets = buildShardedSearchAssets(pages, context);
  return new Map(assets.map(({ url, content }) => [origin + url, content]));
}

function responses(assets, requested = []) {
  return async (url) => {
    requested.push(url);
    return assets.has(url) ? new Response(assets.get(url)) : new Response(null, { status: 404 });
  };
}

test('matches the original scan on IDs, scores, ordering, and rendered result links', async () => {
  const pages = [
    page(0, { body: '検索語の例' }),
    page(1, { body: '検索と索語' }),
    page(2, { body: '検索だけ' }),
    page(3, { body: '検索と検索語' }),
    page(4, { body: '索語', title: '検索' }),
    page(5, { body: 'あい うえ おか' }),
    page(6, { body: 'あい うえ' }),
    page(7, { description: 'あいうえおか' }),
    page(8, { description: 'あい うえ おか' }),
    page(9, { body: '人人。' }),
    page(10, { body: '人人人。' }),
    page(11, {
      title: 'Console.LOG',
      description: 'Help first',
      body: '<code><span>console</span>.<span>log</span></code> 🚀日本',
      tags: ['Java Script', 'API reference', 'tu', 'vw'],
      headings: [{ level: 2, text: 'CONSOLE.LOG Console', id: 'logging' }, { level: 4, text: 'excluded', id: 'excluded' }],
    }),
    page(12, {
      title: 'Java console.log', description: 'Console.log help', body: 'console.log',
      tags: ['Java', 'Console.log'], headings: [{ level: 3, text: 'Console.log', id: 'console' }],
    }),
    ...Array.from({ length: 14 }, (_, i) => page(13 + i, { body: 'tie' })),
    page(27, { tags: ['alph', 'abet'], headings: [{ level: 2, text: 'split', id: 'split' }, { level: 2, text: 'across', id: 'across' }] }),
  ];
  const assets = assetsFor(pages);
  assets.set(simpleUrl, JSON.stringify(buildSearchIndex(pages)));
  const simple = createSearchEngine(simpleUrl, responses(assets));
  const sharded = createSearchEngine(indexUrl, responses(assets));
  const queries = [
    '検索', '検索語', 'あいうえおか', '人人人', '。', '🚀', '🚀日本', '\ud83d', '本', 'CONSOLE.LOG',
    'console.log java', 'console.log tag:script tag:api', 'tag:script tag:refer', 'tag:tuvw', 'tag:alphabet',
    'tag:log tag:log', 'tvw', 'splitacross', 'excluded', 'tie', '   ', 'nothing-exists', 'console.log missing',
  ];
  for (const query of queries) {
    const parsed = parseSearchQuery(query);
    const expected = await simple.rank(parsed);
    const actual = await sharded.rank(parsed);
    assert.deepEqual(actual, expected, query);
    const toHref = (route) => '/docs' + route;
    const expectedHtml = renderSearchResults(await simple.readDocuments(expected), parsed, toHref);
    const actualHtml = renderSearchResults(await sharded.readDocuments(actual), parsed, toHref);
    assert.equal(actualHtml, expectedHtml, query);
    if (query === 'CONSOLE.LOG') {
      assert.match(actualHtml, /href="\/docs\/page-11\/#logging"/);
      assert.match(actualHtml, /href="\/docs\/page-12\/#console"/);
      assert.match(actualHtml, /nd-search-item__snippet"><mark>Console\.log<\/mark> help</);
      assert.match(actualHtml, /nd-search-item__snippet"><mark>console\.log<\/mark> 🚀日本</);
    }
  }
  const rank = (query) => sharded.rank(parseSearchQuery(query));
  assert.deepEqual(await rank('検索語'), [
    { id: 1, score: 3 }, { id: 4, score: 3 }, { id: 0, score: 2 }, { id: 3, score: 2 },
  ]);
  assert.deepEqual(await rank('あいうえおか'), [{ id: 7, score: 4 }, { id: 5, score: 2 }]);
  assert.deepEqual(await rank('人人人'), [{ id: 9, score: 3 }, { id: 10, score: 2 }]);
  assert.deepEqual((await rank('tie')).map(({ id }) => id), Array.from({ length: 12 }, (_, i) => 13 + i));
  assert.equal((await rank('console.log'))[0].score, 33);
});

test('groups ordered UTF-16 keys by byte size and gives an oversized gram its own asset', () => {
  const pages = [page(0, { body: '検索語 漢'.concat('漢'.repeat(16000), ' 🚀 😀') })];
  const assets = assetsFor(pages);
  const manifest = JSON.parse(assets.get(indexUrl));
  assert.equal(manifest.version, 1);
  assert.deepEqual(Object.keys(manifest).sort(), ['documentsDir', 'ranges', 'version']);
  let oversize = 0;
  for (const [index, ranges] of manifest.ranges.entries()) {
    let previous;
    for (const [first, last, file] of ranges) {
      assert.ok(first <= last && (previous === undefined || previous < first));
      previous = last;
      const payload = assets.get(new URL(file, indexUrl).href);
      const entries = JSON.parse(payload);
      const keys = entries.map(([key]) => key);
      assert.deepEqual(keys, [...keys].sort());
      assert.ok(keys.every((key) => key.length === index + 1));
      assert.equal(keys[0], first);
      assert.equal(keys.at(-1), last);
      if (Buffer.byteLength(payload) > 64 * 1024) {
        assert.deepEqual(keys, ['漢漢']);
        oversize++;
      }
    }
  }
  assert.equal(oversize, 1);
  assert.deepEqual(assetsFor(pages), assets);
  // Display-only casing still changes the document URL, but the postings can be reused.
  const changed = assetsFor([{ ...pages[0], title: 'PAGE 0' }]);
  const next = JSON.parse(changed.get(indexUrl));
  assert.notEqual(next.documentsDir, manifest.documentsDir);
  assert.deepEqual(next.ranges, manifest.ranges);
  assert.ok(!changed.has(new URL(`${manifest.documentsDir}0.json`, indexUrl).href));
});

test('reuses inflight shards and waits for top 12 before requesting document payloads', async () => {
  const assets = assetsFor(Array.from({ length: 14 }, (_, id) => page(id, { body: '検索語' })));
  const requested = [];
  const engine = createSearchEngine(indexUrl, responses(assets, requested));
  await engine.load();
  assert.deepEqual(requested, [indexUrl]);
  const [two, three] = await Promise.all([
    engine.rank(parseSearchQuery('検索')), engine.rank(parseSearchQuery('検索語')),
  ]);
  assert.equal(two.length, 12);
  assert.deepEqual(two, three);
  assert.equal(requested.length, 2); // Both bigrams share the same file.
  assert.ok(requested.every((url) => !url.includes('/docs-')));
  const [docs] = await Promise.all([engine.readDocuments(three), engine.readDocuments(two)]);
  assert.deepEqual(docs.map(({ r }) => r), three.map(({ id }) => `/page-${id}/`));
  assert.equal(requested.length, 14);
  assert.equal(new Set(requested).size, requested.length);
});

class SearchElement extends EventTarget {
  value = '';
  open = false;
  innerHTML = '';

  focus() {}
  showModal() { this.open = true; }
  close() {
    if (!this.open) return;
    this.open = false;
    this.send('close');
  }
  removeAttribute() {}
  querySelectorAll() { return []; }
  replaceChildren(node) { this.innerHTML = node.textContent; }
  send(type, props = {}) { this.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), props)); }
}

async function mountSearch(t, fetchResource) {
  let nextTimerId = 1;
  const timers = new Map();
  t.mock.method(globalThis, 'setTimeout', (fn) => {
    const id = nextTimerId++;
    timers.set(id, fn);
    return id;
  });
  t.mock.method(globalThis, 'clearTimeout', (id) => {
    timers.delete(id);
  });
  const elements = new Map(['dialog', 'results', 'open', 'input'].map((name) => [`nd-search-${name}`, new SearchElement()]));
  const document = Object.assign(new SearchElement(), {
    documentElement: { dataset: { searchIndex: context.searchIndexRoute } },
    baseURI: origin + '/',
    getElementById: (id) => elements.get(id),
    createElement: () => ({}),
  });
  globalThis.document = document;
  t.after(() => {
    elements.get('nd-search-dialog').close();
    delete globalThis.document;
  });
  t.mock.method(globalThis, 'fetch', fetchResource);
  await import(`../src/client/site.js?${encodeURIComponent(t.name)}`);
  const input = elements.get('nd-search-input');
  return {
    results: elements.get('nd-search-results'),
    open: () => elements.get('nd-search-open').send('click'),
    type: (value) => {
      input.value = value;
      input.send('input');
      for (const [id, fn] of [...timers]) {
        timers.delete(id);
        fn();
      }
    },
    retry: () => input.send('keydown', { key: 'Enter' }),
  };
}

test('opening, appending, clearing, and retyping reuse requests and ignore stale responses', async (t) => {
  const assets = assetsFor([
    page(0, { body: '検索語' }),
    page(1, { body: 'ZzBest' }),
    page(2, { body: '漢'.repeat(16000) }), // Splits 検索 and 索語 into distinct files.
  ]);
  const { ranges, documentsDir } = JSON.parse(assets.get(indexUrl));
  const shardFor = (key) => new URL(ranges[key.length - 1].find(([first, last]) => first <= key && key <= last)[2], indexUrl).href;
  const slowUrl = shardFor('索語');
  const firstUrl = shardFor('検索');
  assert.notEqual(slowUrl, firstUrl);
  const requested = [];
  const respond = responses(assets, requested);
  const slow = Promise.withResolvers();
  const slowUnigram = Promise.withResolvers();
  const ui = await mountSearch(t, async (url) => {
    const response = await respond(url);
    if (url === slowUrl) await slow.promise;
    if (url === shardFor('語')) await slowUnigram.promise;
    return response;
  });
  ui.open();
  await setImmediate();
  assert.deepEqual(requested, [indexUrl]);
  assert.match(ui.results.innerHTML, /Type keywords/);
  ui.type('検索');
  await setImmediate();
  assert.match(ui.results.innerHTML, /\/page-0\//);
  const firstDoc = new URL(`${documentsDir}0.json`, indexUrl).href;
  assert.deepEqual(requested, [indexUrl, firstUrl, firstDoc]);

  ui.type('検索語');
  await setImmediate();
  assert.deepEqual(requested, [indexUrl, firstUrl, firstDoc, slowUrl]);
  ui.type('ZzBest');
  await setImmediate();
  assert.match(ui.results.innerHTML, /\/page-1\//);
  slow.resolve();
  await setImmediate();
  assert.match(ui.results.innerHTML, /\/page-1\//);
  ui.type('語');
  await setImmediate();
  ui.type('');
  slowUnigram.resolve();
  await setImmediate();
  assert.match(ui.results.innerHTML, /Type keywords/);
  const before = requested.slice();
  ui.type('検索語');
  await setImmediate();
  assert.match(ui.results.innerHTML, /<mark>検索語<\/mark>/);
  assert.deepEqual(requested, before);
  assert.equal(new Set(requested).size, requested.length);
});

test('manifest, shard, and document failures can be retried without caching an empty result', async (t) => {
  const assets = assetsFor([page(0, { body: '検索語' })]);
  const requested = [];
  const failed = new Set();
  const ui = await mountSearch(t, (url) => {
    requested.push(url);
    if (!failed.has(url)) {
      failed.add(url);
      return new Response(null, { status: 503 });
    }
    return new Response(assets.get(url));
  });
  ui.open();
  await setImmediate();
  assert.match(ui.results.innerHTML, /Press Enter to retry/);
  ui.retry();
  await setImmediate();
  assert.match(ui.results.innerHTML, /Type keywords/);
  ui.type('検索語');
  await setImmediate();
  assert.match(ui.results.innerHTML, /Press Enter to retry/); // Shard
  ui.retry();
  await setImmediate();
  assert.match(ui.results.innerHTML, /Press Enter to retry/); // Document
  ui.retry();
  await setImmediate();
  assert.match(ui.results.innerHTML, /\/page-0\//);
  assert.deepEqual([...new Set(requested)].map((url) => requested.filter((r) => r === url).length), [2, 2, 2]);
});

test('retry revalidates and reranks after the deployment removes an old document asset', async (t) => {
  const original = page(0, { title: 'Earlier title', body: '検索語' });
  let assets = assetsFor([original]);
  const requested = [];
  const ui = await mountSearch(t, (url, options) => {
    requested.push({ url, cache: options?.cache });
    return assets.has(url) ? new Response(assets.get(url)) : new Response(null, { status: 404 });
  });
  ui.open();
  await setImmediate();
  const oldDocument = new URL(`${JSON.parse(assets.get(indexUrl)).documentsDir}0.json`, indexUrl).href;
  // Keep the 検索語 shard while moving the matching page to a new ID and generation.
  const newAssets = assetsFor([page(1), { ...original, title: 'EARLIER TITLE' }]);
  const oldManifest = JSON.parse(assets.get(indexUrl));
  const [, , oldShard] = oldManifest.ranges[1].find(([first, last]) => first <= '検索' && '検索' <= last);
  const oldShardUrl = new URL(oldShard, indexUrl).href;
  newAssets.set(oldShardUrl, assets.get(oldShardUrl));
  assets = newAssets;

  ui.type('検索');
  await setImmediate();
  assert.equal(requested.at(-1).url, oldDocument);
  assert.match(ui.results.innerHTML, /Press Enter to retry/);
  ui.retry();
  await setImmediate();
  assert.deepEqual(requested.filter(({ url }) => url === indexUrl), [
    { url: indexUrl, cache: undefined }, { url: indexUrl, cache: 'reload' },
  ]);
  assert.match(requested.at(-1).url, /\/1\.json$/);
  assert.match(ui.results.innerHTML, /EARLIER TITLE/);
});

test('CLI builds both search modes and resolves relative assets for each locale and version', async (t) => {
  const cwd = await fs.mkdtemp(path.join(os.tmpdir(), 'independoc-search-'));
  t.after(() => fs.rm(cwd, { recursive: true, force: true }));
  const out = path.join(cwd, 'dist');
  const config = {
    i18n: { defaultLocale: 'ja', locales: ['ja', 'en'] },
    versions: { current: { path: 'next' }, items: [{ name: 'v1' }] },
  };
  const configFile = path.join(cwd, 'independoc.config.json');
  for (const [dir, heading] of [
    ['docs', '次期仕様'], ['versioned_docs/v1', '初期仕様'],
    ['i18n/en/docs', 'Upcoming'], ['i18n/en/versioned_docs/v1', 'Initial'],
  ]) {
    await fs.mkdir(path.join(cwd, dir), { recursive: true });
    await fs.writeFile(path.join(cwd, dir, 'index.md'), `# ${heading}\n\n## ${heading} section`);
  }
  const run = (...args) => runCli(process.execPath, [cli, ...args], { cwd });
  await fs.writeFile(configFile, JSON.stringify(config));
  await run('build', '--strict-links');
  const simple = await fs.readFile(path.join(out, 'search-index.json'), 'utf8');
  await fs.writeFile(configFile, JSON.stringify({ ...config, search: { mode: 'simple' } }));
  await run('build', '--strict-links');
  assert.equal(await fs.readFile(path.join(out, 'search-index.json'), 'utf8'), simple);
  await fs.writeFile(configFile, JSON.stringify({ ...config, search: { mode: 'sharded' } }));

  for (const base of ['/', '/project/']) {
    await run('build', '--strict-links', '--base', base);
    for (const [prefix, title] of [['/', '初期仕様'], ['/next/', '次期仕様'], ['/en/', 'Initial'], ['/en/next/', 'Upcoming']]) {
      const html = await fs.readFile(path.join(out, prefix, 'index.html'), 'utf8');
      const route = html.match(/data-search-index="([^"]+)"/)[1];
      assert.equal(route, prefix + 'search-manifest.json');
      assert.ok(html.includes(`<script type="module" src="${base}assets/site.js"></script>`));
      assert.ok(html.includes(`data-base-path="${base}"`));
      await assert.rejects(fs.access(path.join(out, prefix, 'search-index.json')), { code: 'ENOENT' });
      const index = origin + base + route.slice(1);
      const engine = createSearchEngine(index, async (url) => {
        assert.ok(url.startsWith(origin + base + prefix.slice(1)));
        const rel = new URL(url).pathname.slice(base.length);
        return new Response(await fs.readFile(path.join(out, rel)));
      });
      const ranked = await engine.rank(parseSearchQuery(title));
      assert.equal(ranked.length, 1);
      const [doc] = await engine.readDocuments(ranked);
      assert.equal(doc.t, title);
      assert.equal(doc.r, prefix);
    }
  }

  await fs.mkdir(path.join(cwd, 'static'));
  for (const name of ['search-data', 'search-manifest.json']) {
    const collision = path.join(cwd, 'static', name);
    await fs.writeFile(collision, 'asset');
    await assert.rejects(run('check'), /Output path collision/);
    await assert.rejects(run('build'), /Output path collision/);
    assert.match(await fs.readFile(path.join(out, 'index.html'), 'utf8'), /data-base-path="\/project\/"/);
    await fs.unlink(collision);
  }
  await fs.writeFile(configFile, JSON.stringify({ ...config, search: { mode: 'auto' } }));
  await assert.rejects(run('build'), /Invalid config search\.mode/);
});

test('prefers matching description and falls back to matching body context for search snippets', () => {
  const doc = {
    r: '/guide/',
    t: 'Configuration Guide',
    d: 'Overview of site configuration options',
    h: [],
    tags: ['config'],
    b: 'Prefix text '.repeat(6) + 'Enable showLineNumbers to render CSS counters on every line.',
  };
  const toHref = (route) => route;

  const descHit = renderSearchResults([doc], parseSearchQuery('configuration'), toHref);
  assert.match(descHit, /nd-search-item__snippet">Overview of site <mark>configuration<\/mark> options</);

  const bodyHit = renderSearchResults([doc], parseSearchQuery('showLineNumbers'), toHref);
  assert.match(bodyHit, /nd-search-item__snippet">….*<mark>showLineNumbers<\/mark> to render CSS counters/);
  assert.doesNotMatch(bodyHit, /Overview of site configuration options/);

  const tagOnly = renderSearchResults([doc], parseSearchQuery('tag:config'), toHref);
  assert.match(tagOnly, /nd-search-item__snippet">Overview of site <mark>config<\/mark>uration options</);

  const cjkDoc = {
    r: '/ja/',
    t: 'ガイド',
    d: '概要ページ',
    h: [],
    tags: [],
    b: '先頭の文章です。検索スニペットの抽出ロジックをテストします。',
  };
  const cjkFuzzy = renderSearchResults([cjkDoc], parseSearchQuery('抽出ロジック確認'), toHref);
  assert.match(cjkFuzzy, /nd-search-item__snippet">.*抽出ロジック/);
});

