import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { renderPage } from '../src/template.js';
import { loadConfig } from '../src/config.js';

function renderSidebar({ initialState, route = '/' }) {
  return renderPage({
    page: {
      route,
      title: 'Home',
      description: '',
      html: '<h1>Home</h1>',
      headings: [],
      tags: [],
      breadcrumbs: [],
      frontmatter: {},
      customElements: [],
    },
    config: {
      title: 'Test Docs',
      basePath: '/',
      lang: 'en',
      nav: [],
      search: { mode: 'simple' },
      sidebar: { initialState },
      tags: { enabled: false },
      seo: {},
      customScripts: [],
    },
    sidebar: [
      { type: 'doc', label: 'Home', route: '/', isIndex: true },
      {
        type: 'category',
        label: 'Guides',
        href: '/guides/',
        collapsed: false,
        items: [{ type: 'doc', label: 'Intro', route: '/guides/intro/', isIndex: false }],
      },
    ],
    nav: null,
  });
}

describe('sidebar initial state', () => {
  it('keeps categories expanded by default', () => {
    const html = renderSidebar({ initialState: 'expanded' });
    assert.match(html, /<details class="nd-sidebar__group" open>/);
  });

  it('closes categories on the initial page when initialState is collapsed', () => {
    const html = renderSidebar({ initialState: 'collapsed' });
    assert.match(html, /<details class="nd-sidebar__group">/);
    assert.doesNotMatch(html, /<details class="nd-sidebar__group" open>/);
  });

  it('keeps even the current page category closed when initialState is collapsed', () => {
    const html = renderSidebar({ initialState: 'collapsed', route: '/guides/intro/' });
    assert.doesNotMatch(html, /<details class="nd-sidebar__group" open>/);
  });

  it('loads collapsed as a config value and rejects unknown values', async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'independoc-sidebar-config-'));
    try {
      const configPath = path.join(tmp, 'independoc.config.json');
      await fs.writeFile(configPath, JSON.stringify({ sidebar: { initialState: 'collapsed' } }));
      const config = await loadConfig({ cwd: tmp });
      assert.equal(config.sidebar.initialState, 'collapsed');

      await fs.writeFile(configPath, JSON.stringify({ sidebar: { initialState: 'top-level' } }));
      await assert.rejects(
        () => loadConfig({ cwd: tmp }),
        /Invalid config sidebar\.initialState/,
      );
    } finally {
      await fs.rm(tmp, { recursive: true, force: true });
    }
  });
});
