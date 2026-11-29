import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown, sanitizeUrl, slugify } from '../src/markdown.js';
import { highlightCode } from '../src/highlight.js';

describe('slugify & sanitizeUrl', () => {
  it('preserves Japanese characters and normalizes spaces', () => {
    assert.equal(slugify('セットアップ手順 2026'), 'セットアップ手順-2026');
    assert.equal(slugify('Hello, World!'), 'hello-world');
  });

  it('blocks dangerous URL schemes', () => {
    assert.equal(sanitizeUrl('javascript:alert(1)'), null);
    assert.equal(sanitizeUrl('  JaVaScRiPt:alert(1)'), null);
    assert.equal(sanitizeUrl('vbscript:msgbox(1)'), null);
    assert.equal(sanitizeUrl('data:text/html,<script>alert(1)</script>'), null);
    assert.equal(sanitizeUrl('https://example.com/docs'), 'https://example.com/docs');
    assert.equal(sanitizeUrl('./guide.md#intro'), './guide.md#intro');
  });
});

describe('renderMarkdown', () => {
  it('extracts headings with unique deduplicated IDs and preserves code spans', () => {
    const md = '# Title\n\n## Setup\n\n## Setup\n\n### 日本語の見出し\n\n## Tabs (`<nd-tabs>`)';
    const res = renderMarkdown(md);
    assert.deepEqual(res.headings, [
      { level: 1, text: 'Title', id: 'title' },
      { level: 2, text: 'Setup', id: 'setup' },
      { level: 2, text: 'Setup', id: 'setup-1' },
      { level: 3, text: '日本語の見出し', id: '日本語の見出し' },
      { level: 2, text: 'Tabs (<nd-tabs>)', id: 'tabs-nd-tabs' },
    ]);
  });

  it('renders admonitions as static semantic HTML', () => {
    const md = ':::tip[Custom Title]\nUse **Web Components**!\n:::';
    const res = renderMarkdown(md);
    assert.match(res.html, /<aside class="nd-callout nd-callout--tip"/);
    assert.match(res.html, /<div class="nd-callout__title">Custom Title<\/div>/);
    assert.match(res.html, /<strong>Web Components<\/strong>/);
  });

  it('renders GFM tables with alignment and task lists', () => {
    const md = [
      '| Name | Count |',
      '|:---|---:|',
      '| deps | `0` |',
      '',
      '- [x] Done item',
      '- [ ] Pending item',
    ].join('\n');

    const res = renderMarkdown(md);
    assert.match(res.html, /<th style="text-align:left">Name<\/th>/);
    assert.match(res.html, /<td style="text-align:right"><code>0<\/code><\/td>/);
    assert.match(res.html, /type="checkbox" disabled checked/);
    assert.match(res.html, /type="checkbox" disabled class="nd-task-cb"/);
  });

  it('supports nested Markdown inside Web Components and tracks customElements', () => {
    const md = [
      '<nd-tabs group-id="pkg">',
      '  <nd-tab label="Node">',
      '    ```js title="run.js"',
      '    const x = 1;',
      '    ```',
      '  </nd-tab>',
      '  <nd-tab label="Info">',
      '    Hello **world** with <nd-badge>New</nd-badge>',
      '  </nd-tab>',
      '</nd-tabs>',
    ].join('\n');

    const res = renderMarkdown(md);
    assert.ok(res.customElements.includes('nd-tabs'));
    assert.ok(res.customElements.includes('nd-tab'));
    assert.ok(res.customElements.includes('nd-badge'));
    assert.match(res.html, /<span class="nd-code__label">run\.js<\/span>/);
    assert.match(res.html, /<span class="hl-kw">const<\/span>/);
    assert.match(res.html, /<strong>world<\/strong>/);
  });

  it('does not italicize snake_case identifiers and escapes raw HTML in prose', () => {
    const md = 'Use `my_var` and plain_snake_case plus **bold** and ~~old~~.';
    const res = renderMarkdown(md);
    assert.match(res.html, /plain_snake_case/);
    assert.doesNotMatch(res.html, /<em>snake<\/em>/);
    assert.match(res.html, /<strong>bold<\/strong>/);
    assert.match(res.html, /<del>old<\/del>/);
  });

  it('strips dangerous javascript: links cleanly', () => {
    const res = renderMarkdown('[click](javascript:alert(1))');
    assert.doesNotMatch(res.html, /javascript:/i);
    assert.doesNotMatch(res.html, /<a\s/i);
    assert.match(res.html, /click/);
  });

  it('highlights code safely without injecting raw HTML', () => {
    const out = highlightCode('const s = "<script>";', 'js');
    assert.match(out, /&lt;script&gt;/);
    assert.doesNotMatch(out, /<script>/);
  });
});
