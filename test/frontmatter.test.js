import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseFrontmatter } from '../src/frontmatter.js';

describe('parseFrontmatter', () => {
  it('returns empty data when no frontmatter exists', () => {
    const res = parseFrontmatter('# Hello\n\nBody text');
    assert.deepEqual(res.data, {});
    assert.equal(res.content, '# Hello\n\nBody text');
  });

  it('parses scalars, quotes, numbers, booleans, and arrays', () => {
    const src = [
      '---',
      '# comment line',
      'title: "Hello: World"',
      "sidebar_label: 'Intro'",
      'sidebar_position: 2',
      'draft: false',
      'tags: [docs, "zero-dep", guide]',
      'authors:',
      '  - alice',
      '  - bob',
      '---',
      '',
      '# Body',
    ].join('\n');

    const { data, content } = parseFrontmatter(src);
    assert.equal(data.title, 'Hello: World');
    assert.equal(data.sidebar_label, 'Intro');
    assert.equal(data.sidebar_position, 2);
    assert.equal(data.draft, false);
    assert.deepEqual(data.tags, ['docs', 'zero-dep', 'guide']);
    assert.deepEqual(data.authors, ['alice', 'bob']);
    assert.equal(content, '# Body');
  });

  it('strips inline comments before parsing booleans, numbers, arrays, and quoted strings', () => {
    const src = [
      '---',
      'draft: true # 未公開',
      'published: false # comment',
      'sidebar_position: 3 # order',
      'title: "Keep # hash" # trailing comment',
      'tags: [a, b] # list comment',
      'empty: null # nothing',
      '---',
      '',
      '# Secret',
    ].join('\n');

    const { data } = parseFrontmatter(src);
    assert.strictEqual(data.draft, true);
    assert.strictEqual(data.published, false);
    assert.strictEqual(data.sidebar_position, 3);
    assert.strictEqual(data.title, 'Keep # hash');
    assert.deepEqual(data.tags, ['a', 'b']);
    assert.strictEqual(data.empty, null);
  });

  it('parses frontmatter and strips a UTF-8 BOM', () => {
    const { data, content } = parseFrontmatter('\uFEFF---\ndraft: true\n---\n# Secret');
    assert.equal(data.draft, true);
    assert.equal(content, '# Secret');
  });

  it('handles CRLF line endings cleanly', () => {
    const src = '---\r\ntitle: CRLF Test\r\n---\r\n\r\nParagraph';
    const { data, content } = parseFrontmatter(src);
    assert.equal(data.title, 'CRLF Test');
    assert.equal(content, 'Paragraph');
  });
});
