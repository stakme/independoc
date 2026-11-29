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

  it('handles CRLF line endings cleanly', () => {
    const src = '---\r\ntitle: CRLF Test\r\n---\r\n\r\nParagraph';
    const { data, content } = parseFrontmatter(src);
    assert.equal(data.title, 'CRLF Test');
    assert.equal(content, 'Paragraph');
  });
});
