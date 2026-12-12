import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../bin/independoc.js', import.meta.url));
const baseline = 'ci/public-links.json';

async function fixture(t, config = {}) {
  const cwd = await fs.mkdtemp(path.join(os.tmpdir(), 'independoc-links-'));
  t.after(() => fs.rm(cwd, { recursive: true, force: true }));
  async function write(name, content) {
    const file = path.join(cwd, name);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, content);
  }
  function run(status, ...args) {
    const result = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' });
    assert.equal(result.status, status, result.stderr || result.stdout);
    return result.stderr;
  }
  await write('independoc.config.json', JSON.stringify(config));
  await write('docs/index.md', '# Home');
  return {
    write, run,
    read: (file) => fs.readFile(path.join(cwd, file), 'utf8'),
    remove: (file) => fs.rm(path.join(cwd, file), { recursive: true }),
  };
}

test('the manifest is deterministic, excludes drafts and contains only public routes and heading IDs', async (t) => {
  const { run, read, write } = await fixture(t, { includeDrafts: true });
  await write('docs/guide.md', [
    '---', 'tags: [manual]', '---', '# Guide', '', '## Install', '', '## Install', '',
    '<h3 id="custom">HTML heading</h3>', '', '<div id="other">Body only</div>',
  ].join('\n'));
  await write('docs/hidden.MD', '---  \ndraft: true\ntags: [private]\n---\n# Secret');
  run(0, 'build', '--write-link-manifest', baseline);
  const first = await read(baseline);
  assert.deepEqual(JSON.parse(first), {
    version: 1, basePath: '/',
    pages: { '/': ['home'], '/guide/': ['custom', 'guide', 'install', 'install-1'], '/tags/': [], '/tags/manual/': [] },
  });
  run(0, 'build', '--write-link-manifest', baseline);
  assert.equal(await read(baseline), first);
});

test('check is opt-in, read-only and reports one old URL per missing page or fragment', async (t) => {
  const { run, read, write, remove } = await fixture(t);
  await write('docs/guide.md', '# Guide\n\n## Install');
  await write('docs/old.md', '# Old\n\n## One\n\n## Two');
  run(0, 'build', '--base', '/manual/', '--write-link-manifest', baseline);
  const first = await read(baseline);
  await remove('dist');
  await write('docs/new.md', '# New');
  await write('docs/guide.md', '# Guide\n\nBody changed\n\n## Install\n\n## Extra');
  run(0, 'check', '--against', baseline);
  await remove('docs/old.md');
  await write('docs/guide.md', '# Guide\n\n## Setup');
  run(0, 'check');
  const err = run(1, 'check', '--against', baseline);
  assert.deepEqual(err.trim().split('\n').slice(1), ['  - /manual/guide/#install', '  - /manual/old/']);
  assert.equal(await read(baseline), first);
  await assert.rejects(read('dist/index.html'), { code: 'ENOENT' });
  run(0, 'build', '--write-link-manifest', baseline);
  run(0, 'check', '--against', baseline);
});

test('redirects preserve old paths and fragments only while the target still serves them', async (t) => {
  const { run, write, remove } = await fixture(t);
  await write('docs/old.md', '# Guide\n\n## Install');
  run(0, 'build', '--write-link-manifest', baseline);
  await remove('docs/old.md');
  await write('independoc.config.json', JSON.stringify({ redirects: { '/old/': '/new/' } }));
  await write('docs/new.md', '# Guide\n\n## Install');
  run(0, 'check', '--against', baseline);
  await write('docs/new.md', '# Guide\n\n## Setup');
  assert.match(run(1, 'check', '--against', baseline), /Missing published links \(1\):\n  - \/old\/#install/);
  await write('docs/new.md', '# Guide\n\n<span id="install"></span>\n\n## Setup');
  run(0, 'check', '--against', baseline);
  run(0, 'build', '--write-link-manifest', baseline);
  await write('independoc.config.json', '{}');
  assert.match(run(1, 'check', '--against', baseline), /  - \/old\//);
});

test('identical headings in another locale or version do not mask a missing fragment', async (t) => {
  const { run, write } = await fixture(t, {
    basePath: '/manual/',
    i18n: { defaultLocale: 'ja', locales: ['ja', 'en'], fallbackToDefault: false },
    versions: { current: { path: 'next' }, items: [{ name: 'v1' }] },
  });
  for (const dir of ['docs', 'i18n/en/docs', 'versioned_docs/v1', 'i18n/en/versioned_docs/v1']) {
    await write(dir + '/index.md', '# Home\n\n## Install');
  }
  run(0, 'build', '--write-link-manifest', baseline);
  await write('i18n/en/docs/index.md', '# Home\n\n## Setup');
  const err = run(1, 'check', '--against', baseline);
  assert.deepEqual(err.trim().split('\n').slice(1), ['  - /manual/en/next/#install']);
});

test('invalid baselines and misplaced options fail without overwriting unrelated files', async (t) => {
  const { run, read, write } = await fixture(t);
  assert.match(run(1, 'check', '--against', baseline), /ENOENT/);
  for (const raw of ['{', '{}', '{"version":1,"basePath":"/","pages":{"/":false}}']) {
    await write(baseline, raw);
    assert.match(run(1, 'check', '--against', baseline), /Invalid link manifest/);
    assert.match(run(1, 'build', '--write-link-manifest', baseline), /Invalid link manifest/);
    assert.equal(await read(baseline), raw);
  }
  assert.match(run(1, 'check', '--write-link-manifest', baseline), /only be used with build/);
  assert.match(run(1, 'build', '--against', baseline), /only be used with check/);
});

test('preserves literal HTML IDs and encodes reported paths and fragments once', async (t) => {
  const { run, write } = await fixture(t, { basePath: '/team%20docs/' });
  await write('docs/設定.md', '# Guide\n\n<h2 id=" 手順 ">Step</h2>');
  run(0, 'build', '--write-link-manifest', baseline);
  run(0, 'check', '--against', baseline);
  await write('docs/設定.md', '# Guide');
  const err = run(1, 'check', '--against', baseline);
  const url = `/team%20docs/${encodeURIComponent('設定')}/#${encodeURIComponent(' 手順 ')}`;
  assert.deepEqual(err.trim().split('\n').slice(1), ['  - ' + url]);
});
