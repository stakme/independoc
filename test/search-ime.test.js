import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { describe, test } from 'node:test';
import { buildShardedSearchAssets } from '../src/sharded-search.js';

const origin = 'https://docs.example';
const indexUrl = `${origin}/search-manifest.json`;
const context = {
  routePrefix: '/',
  searchIndexRoute: '/search-manifest.json',
  searchIndexOutRel: 'search-manifest.json',
};

function page(id, { body = '', title = `Page ${id}`, description = '', tags = [], headings = [] } = {}) {
  return { route: `/page-${id}/`, title, description, html: body, tags, headings };
}

function assetsFor(pages) {
  const assets = buildShardedSearchAssets(pages, context);
  return new Map(assets.map(({ url, content }) => [origin + url, content]));
}

function createFakeTimers(t) {
  let now = 0;
  let nextId = 1;
  const tasks = new Map();

  t.mock.method(globalThis, 'setTimeout', (fn, delay = 0) => {
    const id = nextId++;
    tasks.set(id, { fn, runAt: now + Math.max(0, Number(delay) || 0) });
    return id;
  });
  t.mock.method(globalThis, 'clearTimeout', (id) => {
    tasks.delete(id);
  });

  return {
    pendingCount: () => tasks.size,
    tick: (ms) => {
      const target = now + ms;
      while (true) {
        let earliest = null;
        for (const [id, task] of tasks) {
          if (task.runAt <= target && (!earliest || task.runAt < earliest.task.runAt)) {
            earliest = { id, task };
          }
        }
        if (!earliest) break;
        tasks.delete(earliest.id);
        now = earliest.task.runAt;
        earliest.task.fn();
      }
      now = target;
    },
  };
}

class MockOption {
  constructor(id, href) {
    this.id = id;
    this.href = new URL(href, origin + '/').href;
    this.attrs = new Map([['aria-selected', 'false']]);
    this.scrolled = 0;
  }

  getAttribute(name) {
    return this.attrs.get(name) ?? null;
  }

  setAttribute(name, value) {
    this.attrs.set(name, String(value));
  }

  scrollIntoView() {
    this.scrolled++;
  }
}

class MockElement extends EventTarget {
  value = '';
  open = false;
  focused = false;
  attrs = new Map();
  #innerHTML = '';
  #items = [];

  get innerHTML() {
    return this.#innerHTML;
  }

  set innerHTML(html) {
    this.#innerHTML = String(html);
    this.#items = [];
    const pattern = /<a\s+class="nd-search-item"\s+id="([^"]+)"\s+role="option"\s+aria-selected="false"\s+href="([^"]+)"/g;
    for (const match of this.#innerHTML.matchAll(pattern)) {
      this.#items.push(new MockOption(match[1], match[2]));
    }
  }

  focus() {
    this.focused = true;
  }

  showModal() {
    this.open = true;
  }

  close() {
    if (!this.open) return;
    this.open = false;
    this.send('close');
  }

  getAttribute(name) {
    return this.attrs.get(name) ?? null;
  }

  setAttribute(name, value) {
    this.attrs.set(name, String(value));
  }

  removeAttribute(name) {
    this.attrs.delete(name);
  }

  querySelectorAll(selector) {
    if (selector === '.nd-search-item') return this.#items;
    return [];
  }

  querySelector(selector) {
    if (selector === '.nd-search-item[aria-selected="true"]') {
      return this.#items.find((item) => item.getAttribute('aria-selected') === 'true') || null;
    }
    return null;
  }

  replaceChildren(node) {
    this.#innerHTML = node.textContent;
    this.#items = [];
  }

  send(type, props = {}) {
    const event = Object.assign(new Event(type, { cancelable: true }), props);
    this.dispatchEvent(event);
    return event;
  }
}

async function mountSearchUi(t, fetchResource) {
  const timers = createFakeTimers(t);
  const elements = new Map(
    ['dialog', 'results', 'open', 'close', 'input'].map((name) => [`nd-search-${name}`, new MockElement()]),
  );
  const doc = Object.assign(new MockElement(), {
    documentElement: { dataset: { searchIndex: context.searchIndexRoute } },
    baseURI: origin + '/',
    getElementById: (id) => elements.get(id),
    createElement: () => ({}),
  });
  const win = {
    location: { href: `${origin}/` },
    matchMedia: () => ({ matches: false }),
  };

  globalThis.document = doc;
  globalThis.window = win;
  t.after(() => {
    elements.get('nd-search-dialog').close();
    delete globalThis.document;
    delete globalThis.window;
  });
  t.mock.method(globalThis, 'fetch', fetchResource);
  await import(`../src/client/site.js?ime-${encodeURIComponent(t.name)}-${Math.random()}`);

  const dialog = elements.get('nd-search-dialog');
  const input = elements.get('nd-search-input');
  const results = elements.get('nd-search-results');

  return {
    timers,
    document: doc,
    window: win,
    dialog,
    input,
    results,
    open: () => elements.get('nd-search-open').send('click'),
    close: () => elements.get('nd-search-close').send('click'),
    type: (value, props = {}) => {
      input.value = value;
      return input.send('input', props);
    },
    composeStart: () => input.send('compositionstart'),
    composeEnd: (value) => {
      input.value = value;
      return input.send('compositionend');
    },
    key: (props) => input.send('keydown', props),
    docKey: (props) => doc.send('keydown', props),
    activeItem: () => results.querySelector('.nd-search-item[aria-selected="true"]'),
    items: () => results.querySelectorAll('.nd-search-item'),
  };
}

describe('search modal IME handling, debounce, and keyboard navigation', () => {
  test('Japanese IME composition does not search mid-composition or navigate on confirm Enter, and opens on second Enter', async (t) => {
    const assets = assetsFor([
      page(0, { title: '検索ガイド', body: '静的全文検索の説明' }),
      page(1, { title: 'けんさく中間', body: 'け けん けんさく' }),
    ]);
    const requested = [];
    const ui = await mountSearchUi(t, async (url) => {
      requested.push(url);
      return assets.has(url) ? new Response(assets.get(url)) : new Response(null, { status: 404 });
    });

    ui.open();
    await setImmediate();
    assert.deepEqual(requested, [indexUrl]);
    assert.equal(ui.dialog.open, true);

    // Compose けんさく -> 検索
    ui.composeStart();
    ui.type('け', { isComposing: true });
    ui.type('けん', { isComposing: true });
    ui.type('けんさく', { isComposing: true });
    ui.type('検索', { isComposing: true });
    ui.timers.tick(500);
    await setImmediate();

    // No shard or document requests during composition.
    assert.deepEqual(requested, [indexUrl]);
    assert.equal(ui.items().length, 0);

    // Confirm Enter during composition must not close dialog or navigate.
    const commitEnter = ui.key({ key: 'Enter', keyCode: 13, isComposing: true });
    assert.equal(commitEnter.defaultPrevented, false);
    assert.equal(ui.dialog.open, true);
    assert.equal(ui.window.location.href, `${origin}/`);

    // compositionend triggers a single search immediately for the committed text.
    ui.composeEnd('検索');
    await setImmediate();
    assert.equal(ui.items().length, 1);
    assert.equal(ui.activeItem()?.id, 'nd-search-option-0');
    assert.equal(ui.activeItem()?.href, `${origin}/page-0/`);
    assert.equal(ui.input.getAttribute('aria-activedescendant'), 'nd-search-option-0');

    // A trailing input event with the same committed value does not schedule a duplicate search.
    const reqCountAfterCommit = requested.length;
    ui.type('検索', { isComposing: false });
    assert.equal(ui.timers.pendingCount(), 0);
    ui.timers.tick(500);
    await setImmediate();
    assert.equal(requested.length, reqCountAfterCommit);
    assert.equal(ui.activeItem()?.href, `${origin}/page-0/`);

    // Second Enter after composition ends navigates to the active result.
    const openEnter = ui.key({ key: 'Enter', keyCode: 13, isComposing: false });
    assert.equal(openEnter.defaultPrevented, true);
    assert.equal(ui.dialog.open, false);
    assert.equal(ui.window.location.href, `${origin}/page-0/`);
  });

  test('ignores IME Enter patterns (isComposing, keyCode 229, Process) and Safari compositionend-before-keydown order', async (t) => {
    const assets = assetsFor([
      page(0, { title: 'Alpha Guide', body: 'alpha docs' }),
      page(1, { title: '検索ガイド', body: '静的全文検索' }),
    ]);
    const ui = await mountSearchUi(t, async (url) => (
      assets.has(url) ? new Response(assets.get(url)) : new Response(null, { status: 404 })
    ));

    ui.open();
    await setImmediate();
    ui.type('alpha');
    ui.timers.tick(120);
    await setImmediate();
    assert.equal(ui.activeItem()?.href, `${origin}/page-0/`);

    // Pattern 1: key: "Enter", isComposing: true
    const e1 = ui.key({ key: 'Enter', isComposing: true, keyCode: 13 });
    assert.equal(e1.defaultPrevented, false);
    assert.equal(ui.dialog.open, true);
    assert.equal(ui.window.location.href, `${origin}/`);

    // Pattern 2: key: "Enter", keyCode: 229, isComposing: false (Safari WebKit bug 165004)
    const e2 = ui.key({ key: 'Enter', keyCode: 229, isComposing: false });
    assert.equal(e2.defaultPrevented, false);
    assert.equal(ui.dialog.open, true);
    assert.equal(ui.window.location.href, `${origin}/`);

    // Pattern 3: key: "Process", keyCode: 229 (Linux IBus/Mozc & W3C IME)
    const e3 = ui.key({ key: 'Process', keyCode: 229, isComposing: true });
    const e4 = ui.key({ key: 'Process', keyCode: 229, isComposing: false });
    assert.equal(e3.defaultPrevented, false);
    assert.equal(e4.defaultPrevented, false);
    assert.equal(ui.dialog.open, true);
    assert.equal(ui.window.location.href, `${origin}/`);

    // Safari order: compositionend fires BEFORE keydown while previous results ("alpha") were active.
    ui.composeStart();
    ui.type('検索', { isComposing: true });
    ui.composeEnd('検索');
    const safariKey229 = ui.key({ key: 'Enter', keyCode: 229, isComposing: false });
    const safariKey13 = ui.key({ key: 'Enter', keyCode: 13, isComposing: false });
    assert.equal(safariKey229.defaultPrevented, false);
    assert.equal(safariKey13.defaultPrevented, false);
    assert.equal(ui.dialog.open, true);
    assert.equal(ui.window.location.href, `${origin}/`);

    // Once the committed search finishes, normal Enter opens the new result.
    await setImmediate();
    assert.equal(ui.activeItem()?.href, `${origin}/page-1/`);
    const nextEnter = ui.key({ key: 'Enter', keyCode: 13, isComposing: false });
    assert.equal(nextEnter.defaultPrevented, true);
    assert.equal(ui.dialog.open, false);
    assert.equal(ui.window.location.href, `${origin}/page-1/`);
  });

  test('does not change active result on ArrowUp or ArrowDown during IME composition', async (t) => {
    const assets = assetsFor([
      page(0, { title: 'Doc 0', body: 'common keyword' }),
      page(1, { title: 'Doc 1', body: 'common keyword' }),
      page(2, { title: 'Doc 2', body: 'common keyword' }),
    ]);
    const ui = await mountSearchUi(t, async (url) => (
      assets.has(url) ? new Response(assets.get(url)) : new Response(null, { status: 404 })
    ));

    ui.open();
    await setImmediate();
    ui.type('common');
    ui.timers.tick(120);
    await setImmediate();
    assert.equal(ui.items().length, 3);
    assert.equal(ui.activeItem()?.id, 'nd-search-option-0');

    // Normal ArrowDown moves active selection to option 1.
    const down = ui.key({ key: 'ArrowDown', isComposing: false, keyCode: 40 });
    assert.equal(down.defaultPrevented, true);
    assert.equal(ui.activeItem()?.id, 'nd-search-option-1');

    // During composition, ArrowDown / ArrowUp must be ignored.
    ui.composeStart();
    for (const props of [
      { key: 'ArrowDown', isComposing: true, keyCode: 40 },
      { key: 'ArrowUp', isComposing: true, keyCode: 38 },
      { key: 'ArrowDown', isComposing: false, keyCode: 229 },
      { key: 'ArrowUp', isComposing: false, keyCode: 229 },
    ]) {
      const ev = ui.key(props);
      assert.equal(ev.defaultPrevented, false);
      assert.equal(ui.activeItem()?.id, 'nd-search-option-1');
    }

    // Without compositionstart, isComposing/keyCode 229 still guards Arrow keys.
    ui.composeEnd('common');
    await setImmediate();
    assert.equal(ui.activeItem()?.id, 'nd-search-option-0');
    assert.equal(ui.key({ key: 'ArrowDown', isComposing: true }).defaultPrevented, false);
    assert.equal(ui.key({ key: 'ArrowUp', keyCode: 229, isComposing: false }).defaultPrevented, false);
    assert.equal(ui.activeItem()?.id, 'nd-search-option-0');

    // Normal ArrowUp wraps to the last item and Enter opens it.
    assert.equal(ui.key({ key: 'ArrowUp', isComposing: false, keyCode: 38 }).defaultPrevented, true);
    assert.equal(ui.activeItem()?.id, 'nd-search-option-2');
    ui.key({ key: 'Enter', isComposing: false, keyCode: 13 });
    assert.equal(ui.window.location.href, `${origin}/page-2/`);
  });

  test('debounces normal typing, avoids stale Enter navigation while pending, and cancels superseded searches', async (t) => {
    const assets = assetsFor([
      page(0, { title: 'Alpha', body: 'alpha' }),
      page(1, { title: 'Config', body: 'configuration guide' }),
      page(2, { title: 'Other', body: 'c co con' }),
    ]);
    const requested = [];
    const ui = await mountSearchUi(t, async (url) => {
      requested.push(url);
      return assets.has(url) ? new Response(assets.get(url)) : new Response(null, { status: 404 });
    });

    ui.open();
    await setImmediate();
    assert.deepEqual(requested, [indexUrl]);

    // Rapid typing coalesces into a single search after debounce.
    ui.type('c');
    ui.timers.tick(50);
    ui.type('co');
    ui.timers.tick(50);
    ui.type('config');
    await setImmediate();
    assert.deepEqual(requested, [indexUrl]);

    ui.timers.tick(120);
    await setImmediate();
    assert.equal(ui.activeItem()?.href, `${origin}/page-1/`);
    const afterConfigCount = requested.length;

    // Typing a new query while previous results are shown: pressing Enter before debounce flushes search instead of navigating to stale result.
    ui.type('alpha');
    assert.equal(ui.timers.pendingCount(), 1);
    const flushEnter = ui.key({ key: 'Enter', keyCode: 13, isComposing: false });
    assert.equal(flushEnter.defaultPrevented, true);
    assert.equal(ui.dialog.open, true);
    assert.equal(ui.window.location.href, `${origin}/`);
    await setImmediate();
    assert.equal(ui.activeItem()?.href, `${origin}/page-0/`);
    assert.ok(requested.length > afterConfigCount);

    // Closing the dialog cancels a pending debounced search.
    const beforeCloseCount = requested.length;
    ui.type('configuration');
    assert.equal(ui.timers.pendingCount(), 1);
    ui.close();
    assert.equal(ui.dialog.open, false);
    assert.equal(ui.timers.pendingCount(), 0);
    ui.timers.tick(500);
    await setImmediate();
    assert.equal(requested.length, beforeCloseCount);

    // Superseding an in-flight search while manifest is loading prevents stale shard requests.
    const freshAssets = assetsFor([
      page(0, { title: 'Abca', body: 'abca' }),
      page(1, { title: 'Zyxw', body: 'zyxw' }),
      page(2, { title: 'Filler', body: 'm'.repeat(16000) }),
    ]);
    const freshRequested = [];
    const slowManifest = Promise.withResolvers();
    const ui2 = await mountSearchUi(t, async (url) => {
      freshRequested.push(url);
      if (url === indexUrl) await slowManifest.promise;
      return freshAssets.has(url) ? new Response(freshAssets.get(url)) : new Response(null, { status: 404 });
    });
    ui2.open();
    ui2.type('abca');
    ui2.timers.tick(120); // Starts rank('abca'), waiting on manifest.
    ui2.type('zyxw');
    ui2.timers.tick(120); // Aborts 'abca' run and starts rank('zyxw').
    slowManifest.resolve();
    await setImmediate();
    assert.equal(ui2.activeItem()?.href, `${origin}/page-1/`);
    const manifest = JSON.parse(freshAssets.get(indexUrl));
    const shardFor = (gram) => new URL(
      manifest.ranges[gram.length - 1].find(([first, last]) => first <= gram && gram <= last)[2],
      indexUrl,
    ).href;
    const abcaShard = shardFor('ab');
    const zyxwShard = shardFor('zy');
    assert.notEqual(abcaShard, zyxwShard);
    assert.ok(!freshRequested.includes(abcaShard));
    assert.ok(freshRequested.includes(zyxwShard));
  });

  test('preserves Ctrl+K / Cmd+K, error retry on normal Enter, and ignores IME Enter during error state', async (t) => {
    const assets = assetsFor([page(0, { title: 'Guide', body: 'keyword' })]);
    let failNext = true;
    let fetches = 0;
    const ui = await mountSearchUi(t, async (url) => {
      fetches++;
      if (failNext) {
        failNext = false;
        return new Response(null, { status: 503 });
      }
      return assets.has(url) ? new Response(assets.get(url)) : new Response(null, { status: 404 });
    });

    // Ctrl+K opens search when not composing.
    const ctrlK = ui.docKey({ key: 'k', ctrlKey: true, isComposing: false });
    assert.equal(ctrlK.defaultPrevented, true);
    assert.equal(ui.dialog.open, true);
    await setImmediate();
    assert.match(ui.results.innerHTML, /Press Enter to retry/);
    assert.equal(fetches, 1);

    // Ctrl+K during IME composition is not hijacked.
    const imeCtrlK = ui.docKey({ key: 'k', ctrlKey: true, isComposing: true });
    assert.equal(imeCtrlK.defaultPrevented, false);
    assert.equal(fetches, 1);

    // IME Enter patterns during error state must NOT trigger retry.
    assert.equal(ui.key({ key: 'Enter', isComposing: true }).defaultPrevented, false);
    assert.equal(ui.key({ key: 'Enter', keyCode: 229, isComposing: false }).defaultPrevented, false);
    assert.equal(ui.key({ key: 'Process', keyCode: 229 }).defaultPrevented, false);
    await setImmediate();
    assert.equal(fetches, 1);
    assert.match(ui.results.innerHTML, /Press Enter to retry/);

    // Normal Enter retries and recovers.
    const retry = ui.key({ key: 'Enter', keyCode: 13, isComposing: false });
    assert.equal(retry.defaultPrevented, true);
    await setImmediate();
    assert.equal(fetches, 2);
    assert.match(ui.results.innerHTML, /Type keywords/);

    // Normal alphanumeric search works and produces clickable result link.
    ui.type('keyword');
    ui.timers.tick(120);
    await setImmediate();
    assert.equal(ui.items().length, 1);
    assert.equal(ui.activeItem()?.href, `${origin}/page-0/`);
    assert.match(ui.results.innerHTML, /href="\/page-0\/"/);
  });
});
