import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown, sanitizeUrl, slugify } from '../src/markdown.js';
import { highlightCode } from '../src/highlight.js';
import { htmlToPlainText, buildSearchIndex } from '../src/search.js';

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

  it('renders GFM tables with alignment, task lists, and stops table before heading with pipe', () => {
    const md = [
      '| Name | Count |',
      '|:---|---:|',
      '| deps | `0` |',
      '## A | B',
      '',
      '- [x] Done item',
      '- [ ] Pending item',
    ].join('\n');

    const res = renderMarkdown(md);
    assert.match(res.html, /<th style="text-align:left">Name<\/th>/);
    assert.match(res.html, /<td style="text-align:right"><code>0<\/code><\/td>/);
    assert.deepEqual(res.headings, [{ level: 2, text: 'A | B', id: 'a-b' }]);
    assert.match(res.html, /<h2 id="a-b">A \| B/);
    assert.match(res.html, /type="checkbox" disabled checked/);
    assert.match(res.html, /type="checkbox" disabled class="nd-task-cb"/);
  });

  it('strips exact ordered list marker indentation so multi-digit Python code blocks keep clean indentation', () => {
    const md = [
      '10. Run Python:',
      '',
      '    ```python',
      '    def main():',
      '        print("ok")',
      '    ```',
    ].join('\n');

    const res = renderMarkdown(md);
    const codeMatch = res.html.match(/<code class="language-python">([\s\S]*?)<\/code>/);
    assert.ok(codeMatch, 'Expected rendered Python code block');
    const plainCode = htmlToPlainText(codeMatch[1]);
    // Extract raw text without HTML tags while preserving newlines
    const rawLines = codeMatch[1]
      .replace(/<[^>]+>/g, '')
      .replace(/&quot;/g, '"')
      .split('\n');
    assert.equal(rawLines[0], 'def main():');
    assert.equal(rawLines[1], '    print("ok")');
    assert.match(plainCode, /def main\(\)/);
  });

  it('preserves recipe tabs in fenced Makefile blocks nested inside list items', () => {
    const md = [
      '- Makefile',
      '',
      '  ```make',
      '  build:',
      '  \t@echo hello',
      '  ```',
    ].join('\n');

    const res = renderMarkdown(md);
    assert.match(res.html, /\t@echo hello/);
    assert.doesNotMatch(res.html, /  @echo hello/);
  });

  it('ends an unclosed fenced code block at the end of its list item', () => {
    const md = [
      '- Example',
      '',
      '  ```',
      '  echo hello',
      '',
      '## Next',
      '',
      'after',
    ].join('\n');

    const res = renderMarkdown(md);
    const codeMatch = res.html.match(/<pre><code>([\s\S]*?)<\/code><\/pre>/);
    assert.ok(codeMatch, 'Expected rendered fenced code block');
    assert.match(codeMatch[1], /echo hello/);
    assert.doesNotMatch(codeMatch[1], /Next|after/);
    assert.ok(res.headings.some((h) => h.id === 'next' && h.text === 'Next'));
    assert.match(res.html, /<h2 id="next">Next/);
  });

  it('keeps sibling list items outside fenced code opened on a child marker line', () => {
    const md = [
      '- Parent',
      '  - ```js',
      '    echo hello',
      '    ```',
      '- Next',
    ].join('\n');

    const res = renderMarkdown(md);
    assert.match(res.html, /<code class="language-js">echo hello<\/code>/);
    assert.match(res.html, /<\/ul><\/li>\n<li>Next<\/li>\n<\/ul>/);
    assert.doesNotMatch(res.html, /echo hello[\s\S]*Next<\/code>/);
  });

  it('ends an unclosed child-item fence when indentation returns to the parent item', () => {
    const md = [
      '- Parent',
      '  - ```js',
      '    echo hello',
      '  trailing parent',
      '- Next',
    ].join('\n');

    const res = renderMarkdown(md);
    const codeMatch = res.html.match(/<pre><code class="language-js">([\s\S]*?)<\/code><\/pre>/);
    assert.ok(codeMatch, 'Expected rendered child fenced code block');
    assert.equal(codeMatch[1], 'echo hello');
    assert.match(res.html, /<\/ul>\n<p>trailing parent<\/p><\/li>\n<li>Next<\/li>/);
  });

  it('leaves a shallowly indented fenced code block outside the preceding ordered list', () => {
    const md = [
      '1. Setup',
      '',
      '  ```sh',
      '  echo ok',
      '  ```',
      '',
      '## Next',
    ].join('\n');

    const res = renderMarkdown(md);
    const codeMatch = res.html.match(/<pre><code class="language-sh">([\s\S]*?)<\/code><\/pre>/);
    assert.ok(codeMatch, 'Expected fenced code block outside the list');
    assert.equal(codeMatch[1], 'echo ok');
    assert.match(res.html, /<\/ol>\n<div class="nd-code">/);
    assert.ok(res.headings.some((h) => h.id === 'next'));
    assert.match(res.html, /<h2 id="next">Next/);
  });

  it('treats triple-backtick spans with closing ticks as inline code inside list items', () => {
    const md = [
      '- ```hello``` done',
      '- [ ] ```todo``` pending',
    ].join('\n');

    const res = renderMarkdown(md);
    assert.match(res.html, /<code>hello<\/code> done/);
    assert.match(res.html, /type="checkbox" disabled class="nd-task-cb"> <code>todo<\/code> pending/);
    assert.doesNotMatch(res.html, /<pre><code/);
  });

  it('allows backticks inside quoted code block titles without swallowing following sections', () => {
    const md = [
      '```sh title="Using `echo`"',
      'echo ok',
      '```',
      '',
      '## Next',
    ].join('\n');

    const res = renderMarkdown(md);
    const codeMatch = res.html.match(/<pre><code class="language-sh">([\s\S]*?)<\/code><\/pre>/);
    assert.ok(codeMatch, 'Expected titled fenced code block');
    assert.equal(codeMatch[1], 'echo ok');
    assert.match(res.html, /<span class="nd-code__label">Using `echo`<\/span>/);
    assert.ok(res.headings.some((h) => h.id === 'next'));
    assert.match(res.html, /<h2 id="next">Next/);
  });

  it('keeps independent shallow headings outside the preceding ordered list', () => {
    const md = [
      '1. 準備する',
      '  ## 次の手順',
    ].join('\n');

    const res = renderMarkdown(md);
    assert.match(res.html, /<\/ol>\n<h2 id="次の手順">次の手順/);
    assert.ok(res.headings.some((h) => h.id === '次の手順'));
  });

  it('keeps badge-led lazy continuation lines inside ordered list items', () => {
    const md = [
      '1. Set the status to',
      '  <nd-badge>Ready</nd-badge> before [continuing](./setup.md).',
      '2. Verify outcome',
    ].join('\n');

    const res = renderMarkdown(md);
    assert.match(res.html, /<ol>[\s\S]*<nd-badge>Ready<\/nd-badge> before <a href="\.\/setup\.md">continuing<\/a>\.[\s\S]*<li>Verify outcome<\/li>\n<\/ol>/);
    assert.ok(res.customElements.includes('nd-badge'));
  });

  it('keeps a complete badge-only lazy continuation line in the same ordered list', () => {
    const md = [
      '1. 対応状況：',
      '  <nd-badge>準備完了</nd-badge>',
      '2. 次の手順',
    ].join('\n');

    const res = renderMarkdown(md);
    assert.match(res.html, /<ol>\n<li>対応状況：\n<nd-badge>準備完了<\/nd-badge><\/li>\n<li>次の手順<\/li>\n<\/ol>/);
    assert.doesNotMatch(res.html, /<ol start="2">/);
  });

  it('parses Markdown in single-line custom elements before trailing HTML comments', () => {
    const md = [
      '<nd-callout>[設定](./setup.md)</nd-callout> <!-- 編集メモ -->',
      '## 次の手順',
    ].join('\n');

    const res = renderMarkdown(md);
    assert.match(res.html, /<nd-callout><a href="\.\/setup\.md">設定<\/a><\/nd-callout> <!-- 編集メモ -->/);
    assert.match(res.html, /<h2 id="次の手順">次の手順/);
    assert.ok(res.headings.some((h) => h.id === '次の手順'));
  });

  it('preserves angle brackets inside quoted inline HTML attributes', () => {
    const res = renderMarkdown('<nd-badge title="Node.js < 22">旧環境</nd-badge>');

    assert.equal(res.html, '<p><nd-badge title="Node.js < 22">旧環境</nd-badge></p>');
    assert.ok(res.customElements.includes('nd-badge'));
  });

  it('treats closing tags with whitespace as complete badge elements in lazy continuations', () => {
    const md = [
      '1. 対応状況：',
      '  <nd-badge>準備完了</nd-badge >',
      '2. 次の手順',
    ].join('\n');

    const res = renderMarkdown(md);
    assert.match(res.html, /<ol>\n<li>対応状況：\n<nd-badge>準備完了<\/nd-badge ><\/li>\n<li>次の手順<\/li>\n<\/ol>/);
    assert.doesNotMatch(res.html, /<ol start="2">/);
  });

  it('preserves HTML comments inside custom elements without registering commented links', () => {
    const md = '<nd-callout>準備 <!-- [旧手順](./removed.md) --> 完了</nd-callout> <!-- 編集メモ -->';

    const res = renderMarkdown(md);
    assert.equal(res.html, md);
    assert.doesNotMatch(res.html, /&lt;!--/);
    assert.doesNotMatch(res.html, /<a[^>]*>旧手順<\/a>/);
    assert.ok(!res.links.some((link) => link.raw === './removed.md'));
  });

  it('preserves HTML comments after whitespace-closed badges in list continuations', () => {
    const md = [
      '1. 対応状況：',
      '  <nd-badge>準備完了</nd-badge > <!-- 編集メモ -->',
      '2. 次の手順',
    ].join('\n');

    const res = renderMarkdown(md);
    assert.match(res.html, /<nd-badge>準備完了<\/nd-badge > <!-- 編集メモ --><\/li>/);
    assert.doesNotMatch(res.html, /&lt;!--/);
    assert.doesNotMatch(res.html, /<ol start="2">/);
  });

  it('closes multi-line custom elements at closing tags with whitespace', () => {
    const md = [
      '<nd-callout>',
      '内容',
      '</nd-callout >',
      '## 次の手順',
    ].join('\n');

    const res = renderMarkdown(md);
    assert.match(res.html, /<\/nd-callout>\n<h2 id="次の手順">次の手順/);
    assert.ok(res.headings.some((h) => h.id === '次の手順'));
  });

  it('ignores container closing tags inside fenced code examples', () => {
    const md = [
      '<nd-details>',
      '```html',
      '</nd-details >',
      '```',
      '</nd-details >',
      '## 次の手順',
    ].join('\n');

    const res = renderMarkdown(md);
    assert.match(res.html, /<span class="hl-tag">&lt;\/nd-details<\/span> <span class="hl-tag">&gt;<\/span>/);
    assert.match(res.html, /<\/nd-details>\n<h2 id="次の手順">次の手順/);
    assert.ok(res.headings.some((h) => h.id === '次の手順'));
  });

  it('ignores container closing tags inside block HTML comments', () => {
    const md = [
      '<nd-details>',
      '<!--',
      '</nd-details >',
      '-->',
      '</nd-details >',
      '## 次の手順',
    ].join('\n');

    const res = renderMarkdown(md);
    assert.match(res.html, /<!--\n<\/nd-details >\n-->/);
    assert.match(res.html, /<\/nd-details>\n<h2 id="次の手順">次の手順/);
    assert.ok(res.headings.some((h) => h.id === '次の手順'));
  });

  it('closes an unclosed fence at the container closing tag', () => {
    const md = [
      '<nd-details>',
      '```js',
      'const x = 42;',
      '</nd-details>',
      '## 次の手順',
    ].join('\n');

    const res = renderMarkdown(md);
    assert.match(res.html, /language-js/);
    assert.match(res.html, /<\/nd-details>\n<h2 id="次の手順">次の手順/);
    assert.ok(res.headings.some((h) => h.id === '次の手順'));
  });

  it('does not treat comment markers in inline code as container comments', () => {
    const md = [
      '<nd-details>',
      '`<!--` でコメントを開始します。',
      '</nd-details>',
      '## 次の手順',
    ].join('\n');

    const res = renderMarkdown(md);
    assert.match(res.html, /<code>&lt;!--<\/code>/);
    assert.match(res.html, /<\/nd-details>\n<h2 id="次の手順">次の手順/);
    assert.ok(res.headings.some((h) => h.id === '次の手順'));
  });

  it('does not treat comment markers in quoted attributes or fence info as container comments', () => {
    const md = [
      '<nd-details>',
      '<nd-badge title="<!--">準備完了</nd-badge>',
      '```html title="<!--"',
      'const x = 42;',
      '```',
      '</nd-details>',
      '## 次の手順',
    ].join('\n');

    const res = renderMarkdown(md);
    assert.match(res.html, /<nd-badge title="<!--">準備完了<\/nd-badge>/);
    assert.match(res.html, /<\/nd-details>\n<h2 id="次の手順">次の手順/);
    assert.ok(res.headings.some((h) => h.id === '次の手順'));
  });

  it('tracks nested same-name containers while ignoring tags in fenced code', () => {
    const md = [
      '<nd-details>',
      '外側前',
      '<nd-details>',
      '```html',
      '<nd-details>',
      '</nd-details>',
      '```',
      '内側後',
      '</nd-details>',
      '外側後',
      '</nd-details>',
      '## 次の手順',
    ].join('\n');

    const res = renderMarkdown(md);
    assert.match(res.html, /<nd-details>\n<p>外側前<\/p>\n<nd-details>[\s\S]*内側後[\s\S]*<\/nd-details>\n<p>外側後<\/p>\n<\/nd-details>\n<h2 id="次の手順">/);
    assert.equal((res.html.match(/<\/nd-details>/g) || []).length, 2);
  });

  it('preserves HTML comments after standalone custom elements as raw HTML', () => {
    const md = '<nd-details summary="手順"><p>追加の手順</p></nd-details> <!-- 編集メモ -->';

    const res = renderMarkdown(md);
    assert.equal(res.html, md);
    assert.doesNotMatch(res.html, /&lt;!--/);
    assert.doesNotMatch(res.html, /<p><nd-details/);
  });

  it('ignores admonition delimiters inside fenced code examples', () => {
    const md = [
      ':::note',
      '```text',
      ':::',
      '```',
      ':::',
      '## 次の手順',
    ].join('\n');

    const res = renderMarkdown(md);
    assert.match(res.html, /<code class="language-text">:::<\/code>/);
    assert.match(res.html, /<\/aside>\n<h2 id="次の手順">次の手順/);
    assert.ok(res.headings.some((h) => h.id === '次の手順'));
  });

  it('preserves multiline comment terminators sharing admonition and container close lines', () => {
    for (const [md, closeHtml] of [
      [
        ['<nd-details>', '<!--', 'note', '--></nd-details>', '## 次の手順'].join('\n'),
        '-->\n</nd-details>',
      ],
      [
        [':::note', '<!--', 'note', '-->:::', '## 次の手順'].join('\n'),
        '--></div></aside>',
      ],
    ]) {
      const res = renderMarkdown(md);
      assert.match(res.html, new RegExp(closeHtml.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      assert.ok(res.headings.some((h) => h.id === '次の手順'));
    }
  });

  it('ignores admonition delimiters inside fenced code opened on a list marker', () => {
    const md = [
      ':::note',
      '- ```text',
      '  :::',
      '  ```',
      ':::',
      '## 次の手順',
    ].join('\n');

    const res = renderMarkdown(md);
    assert.match(res.html, /<code class="language-text">:::<\/code>/);
    assert.ok(res.headings.some((h) => h.id === '次の手順'));
  });

  it('ignores container closing tags inside fenced code opened on a list marker', () => {
    const md = [
      '<nd-details>',
      '- ```text',
      '  </nd-details>',
      '  ```',
      '</nd-details>',
      '## 次の手順',
    ].join('\n');

    const res = renderMarkdown(md);
    assert.match(res.html, /<code class="language-text">&lt;\/nd-details&gt;<\/code>/);
    assert.ok(res.headings.some((h) => h.id === '次の手順'));
  });

  it('keeps container content markdown intact when comments or inline code share the close line', () => {
    const indentedComment = renderMarkdown([
      '<nd-details>',
      '  ## 内側',
      '  <!--',
      '  note',
      '--></nd-details>',
      '## 外側',
    ].join('\n'));
    assert.match(indentedComment.html, /<h2 id="内側">内側/);
    assert.match(indentedComment.html, /<h2 id="外側">外側/);

    const inlineCode = renderMarkdown([
      '<nd-details>',
      '  `</nd-details>` </nd-details>',
      '## 外側',
    ].join('\n'));
    assert.match(inlineCode.html, /<code>&lt;\/nd-details&gt;<\/code>/);
    assert.equal((inlineCode.html.match(/<\/nd-details>/g) || []).length, 1);
  });

  it('keeps inline code on a container close line inside its list item', () => {
    const res = renderMarkdown([
      '<nd-details>',
      '  - item',
      '    `</nd-details>` </nd-details>',
      '## 外側',
    ].join('\n'));

    assert.match(res.html, /<li>item\n<code>&lt;\/nd-details&gt;<\/code> <\/li>/);
    assert.ok(res.headings.some((h) => h.id === '外側'));
  });

  it('closes multi-line custom elements before trailing HTML comments', () => {
    const md = [
      '<nd-details>',
      '内容',
      '</nd-details> <!-- 編集メモ -->',
      '## 次の手順',
    ].join('\n');

    const res = renderMarkdown(md);
    assert.match(res.html, /<\/nd-details> <!-- 編集メモ -->\n<h2 id="次の手順">次の手順/);
    assert.ok(res.headings.some((h) => h.id === '次の手順'));
  });

  it('parses tab-separated list markers and preserves tab-stop alignment for nested child lists', () => {
    const md = [
      '-\tInstall',
      '-\tVerify',
      '',
      '-\t Parent',
      '     \t- Child',
      '',
      '10.\tRun step',
      '\t\tindented line',
    ].join('\n');

    const res = renderMarkdown(md);
    assert.match(res.html, /<ul>[\s\S]*<li>Install<\/li>[\s\S]*<li>Verify<\/li>[\s\S]*<\/ul>/);
    assert.match(res.html, /<li><p>Parent<\/p>\n<ul>\n<li>Child<\/li>\n<\/ul><\/li>/);
    assert.match(res.html, /<ol start="10">[\s\S]*<li>Run step/);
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

  it('preserves backslashes inside code and still escapes backticks in prose', () => {
    const { html } = renderMarkdown('Use `\\` for `<br>` or `\\*`. Escape \\`tick\\`.');
    assert.equal(html, '<p>Use <code>\\</code> for <code>&lt;br&gt;</code> or <code>\\*</code>. Escape `tick`.</p>');
  });

  it('keeps markers literal inside example fences while decorating the surrounding Markdown', () => {
    for (const lang of ['md', 'markdown']) {
      const { html } = renderMarkdown([
        '````' + lang, '~~~js', 'old // [!code --]', 'next // [!code ++]', '~~~',
        'outside <!-- [!code highlight] -->', '````',
      ].join('\n'));
      assert.match(html, /old \/\/ \[!code --\]/);
      assert.match(html, /next \/\/ \[!code \+\+\]/);
      assert.doesNotMatch(html, /nd-code__line--(?:del|add)/);
      assert.match(html, /nd-code__line--hl" data-line="5">outside/);
    }
  });

  it('distinguishes JS and TS keywords from member names and method calls', () => {
    for (const lang of ['js', 'typescript', 'tsx', 'diff-ts']) {
      const out = highlightCode('const type = btn.type ?? obj?.default; Array.from(items);', lang);
      assert.match(out, /<span class="hl-kw">const<\/span>/);
      assert.match(out, /btn\.type \?\? obj\?\.default/);
      assert.match(out, /Array\.<span class="hl-fn">from<\/span>/);
    }
    assert.equal(highlightCode('type', 'javascript'), 'type');
    assert.match(highlightCode('...this.opts', 'js'), /hl-kw">this<\/span>\.opts/);
    assert.equal(highlightCode('type', 'ts'), '<span class="hl-kw">type</span>');
  });

  it('separates simple template substitutions while preserving escapes, text and safe HTML', () => {
    const js = '`<p>${label}: ${obj.count} \\${literal} ${a + b}</p>`';
    const out = highlightCode(js, 'js');
    assert.match(out, /<\/span>label<span class="hl-str">/);
    assert.match(out, /<\/span>obj\.count<span class="hl-str">/);
    assert.ok(out.includes('\\${literal} ${a + b}'));
    assert.doesNotMatch(out, /<p>/);
    assert.equal(out.replace(/<[^>]+>/g, ''), js.replaceAll('<', '&lt;').replaceAll('>', '&gt;'));
  });

  it('recognizes nested YAML keys, Markdown code spans and custom element attributes', () => {
    const yaml = highlightCode('steps:\n  - uses: foo\n    with:\n      fetch-depth: 0', 'yaml');
    assert.deepEqual([...yaml.matchAll(/class="hl-attr">([^<]+)/g)].map(m => m[1]),
      ['steps', 'uses', 'with', 'fetch-depth']);
    assert.equal(highlightCode('`` `name` ``', 'md'), '<span class="hl-str">`` `name` ``</span>');
    for (const lang of ['html', 'markdown']) {
      const out = highlightCode('<hello-counter start="1" reset-label="Reset">', lang);
      assert.match(out, /hl-tag">&lt;hello-counter<\/span>/);
      assert.match(out, /hl-attr">start<\/span>=<span class="hl-str">&quot;1&quot;/);
      assert.match(out, /hl-attr">reset-label<\/span>/);
    }
  });

  it('highlights code safely without injecting raw HTML', () => {
    const out = highlightCode('const s = "<script>";', 'js');
    assert.match(out, /&lt;script&gt;/);
    assert.doesNotMatch(out, /<script>/);
  });
});

describe('search indexing', () => {
  it('preserves inline highlighted code tokens like console.log without injecting spaces', () => {
    const md = '```js\nconsole.log("hello");\n```';
    const rendered = renderMarkdown(md);
    const plain = htmlToPlainText(rendered.html);
    assert.match(plain, /console\.log\("hello"\)/);
  });

  it('excludes copy button labels regardless of attribute order', () => {
    const plain = htmlToPlainText('<div><button type="button" class="nd-copy-btn" aria-label="Copy code">Copy</button><code>const x = 1;</code></div>');
    assert.equal(plain, 'const x = 1;');
  });

  it('indexes full body text past 4000 characters by default', () => {
    const longText = `${'a'.repeat(5000)} uniqueTailKeyword`;
    const index = buildSearchIndex([
      {
        route: '/long/',
        title: 'Long Doc',
        description: '',
        headings: [],
        html: `<p>${longText}</p>`,
        tags: [],
      },
    ]);
    assert.match(index[0].b, /uniqueTailKeyword/);
  });
});
