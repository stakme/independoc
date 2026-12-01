import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSite } from '../src/builder.js';
import { createSearchEngine, parseSearchQuery, renderSearchResults } from '../src/client/search.js';

const repetitions = Number(process.argv[2] || 3);
if (!Number.isInteger(repetitions) || repetitions < 1) throw new Error('Expected a positive repetition count');
const repo = fileURLToPath(new URL('../', import.meta.url));
const modes = ['simple', 'sharded'];
const searchRequest = /^\/(?:simple|sharded)\/(?:search-(?:index|manifest)\.json|search-data\/(?:[12]-[0-9a-f]{32}|docs-[0-9a-f]{32}\/\d+)\.json)$/;
const syntheticQueries = {
  rare: 'xqzv7wk9', frequent: '利用方法', single: 'の', missing: '龘龘龘',
};
const realQueries = {
  rare: 'renderMarkdown', frequent: 'ドキュメント', single: 'の', missing: '龘龘龘',
};

async function generate(root, count) {
  await fs.mkdir(path.join(root, 'docs'), { recursive: true });
  const topics = ['インストール', '設定ファイル', '認証', 'ログ出力', 'バージョン管理', '接続手順'];
  for (let i = 0; i < count; i++) {
    const topic = topics[i % topics.length];
    const body = [
      `---\nsidebar_hidden: ${i !== 0}\ndescription: Docs note ${i} / ${topic}の説明\n---`,
      `# Module ${i} / ${topic}\n\n## 利用方法`,
      '利用方法を確認するには、プロジェクトの設定画面を開き、現在の設定を確認してください。変更は保存後に反映されます。',
      'Use the module with a local project. Check the output and review the configuration before continuing.',
      `## Troubleshooting\n\n${topic}でエラーが発生した場合は、入力値と実行ログを確認します。資産の保存先も確認してください。`,
      `\`\`\`js\nconsole.log("module-${i}", config.get("output"));\n\`\`\``,
      i === 37 ? 'Diagnostic identifier: xqzv7wk9.' : 'See the related module guide for more examples.',
    ].join('\n\n');
    const name = i === 0 ? 'index' : `module-${i}`;
    await fs.writeFile(path.join(root, 'docs', `${name}.md`), body);
  }
}

async function sizes(dir) {
  let total = 0;
  let index = 0;
  let maxIndex = 0;
  let largestPosting = 0;
  let oversizedPostings = 0;
  const entries = (await fs.readdir(dir, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile());
  for (let i = 0; i < entries.length; i += 128) {
    await Promise.all(entries.slice(i, i + 128).map(async (entry) => {
      const file = path.join(entry.parentPath, entry.name);
      const { size } = await fs.stat(file);
      total += size;
      const posting = /^([12])-[0-9a-f]+\.json$/.test(entry.name) && path.basename(entry.parentPath) === 'search-data';
      const manifest = ['search-index.json', 'search-manifest.json'].includes(entry.name);
      if (manifest || path.relative(dir, file).startsWith(`search-data${path.sep}`)) index += size;
      if (posting || manifest) maxIndex = Math.max(maxIndex, size);
      if (posting) {
        largestPosting = Math.max(largestPosting, size);
        if (size > 64 * 1024) oversizedPostings++;
      }
    }));
  }
  return { total, index, maxIndex, largestPosting, oversizedPostings };
}

async function measureQuery(serverUrl, mode, query, incremental) {
  const filename = mode === 'simple' ? 'search-index.json' : 'search-manifest.json';
  let bytes = 0;
  let gets = 0;
  const engine = createSearchEngine(`${serverUrl}/${mode}/${filename}`, async (url) => {
    gets++;
    const response = await fetch(url);
    bytes += Number(response.headers.get('content-length'));
    return response;
  });
  const mark = () => ({ bytes, gets, time: performance.now() });
  function since(start) {
    return { bytes: bytes - start.bytes, gets: gets - start.gets, ms: performance.now() - start.time };
  }
  async function search(text) {
    const parsed = parseSearchQuery(text);
    const ranked = await engine.rank(parsed);
    if (ranked.length) renderSearchResults(await engine.readDocuments(ranked), parsed, (route) => route);
    return ranked.length;
  }
  const initial = mark();
  await engine.load();
  const open = since(initial);
  if (incremental) {
    for (let length = 1; length < query.length; length++) {
      await search(query.slice(0, length));
    }
  }
  const hits = await search(query);
  const cold = since(initial);
  const retry = mark();
  assert.equal(await search(query), hits);
  return { open, cold, warm: since(retry), hits };
}

function median(values) {
  const sorted = values.toSorted((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

async function measureCorpus(label, cwd, output, queries) {
  const builds = { simple: [], sharded: [] };
  const samples = { simple: {}, sharded: {} };
  const scenarios = [...Object.entries(queries), ['rareTyped', queries.rare, true]];
  const server = http.createServer(async (req, res) => {
    if (!searchRequest.test(req.url)) {
      res.writeHead(404).end();
      return;
    }
    try {
      const data = await fs.readFile(path.join(output, req.url));
      res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': data.length, 'Cache-Control': 'no-store' });
      res.end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    // Warm the loopback connection before recording search requests.
    await (await fetch(`${url}/warmup`)).arrayBuffer();
    let pageCount;
    for (let run = 0; run < repetitions; run++) {
      for (const mode of run % 2 ? modes.toReversed() : modes) {
        const dir = path.join(output, mode);
        await fs.rm(dir, { recursive: true, force: true });
        const started = performance.now();
        const site = await buildSite({ cwd, write: true, overrides: {
          outDir: dir, search: { mode }, onBrokenLinks: 'error',
        } });
        builds[mode].push(performance.now() - started);
        pageCount = site.pageCount;
        for (const [name, query, incremental] of scenarios) {
          (samples[mode][name] ??= []).push(await measureQuery(url, mode, query, incremental));
        }
      }
    }
    const results = {};
    for (const mode of modes) {
      const queries = {};
      for (const [name, runs] of Object.entries(samples[mode])) {
        const { open, cold, warm, hits } = runs[0];
        for (const run of runs) {
          assert.equal(run.hits, hits);
          assert.equal(run.cold.bytes, cold.bytes);
          assert.equal(run.cold.gets, cold.gets);
          assert.equal(run.warm.gets, 0);
          assert.equal(run.warm.bytes, 0);
        }
        const stats = (phase, { bytes, gets }) => [bytes, gets, +median(runs.map((r) => r[phase].ms)).toFixed(2)];
        queries[name] = { hits, open: stats('open', open), cold: stats('cold', cold), warm: stats('warm', warm) };
      }
      results[mode] = {
        buildMs: Math.round(median(builds[mode])),
        ...await sizes(path.join(output, mode)),
        queries,
      };
    }
    for (const [name] of scenarios) {
      assert.equal(results.simple.queries[name].hits, results.sharded.queries[name].hits);
    }
    console.log(JSON.stringify({ corpus: label, pageCount, ...results }));
    return results;
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

const scratch = await fs.mkdtemp(path.join(os.tmpdir(), 'independoc-bench-'));
try {
  console.log(JSON.stringify({ node: process.version, os: os.release(), platform: os.platform(), cpu: os.cpus()[0].model, repetitions }));
  const output = path.join(scratch, 'output');
  await measureCorpus('real', repo, output, realQueries);
  for (const count of [1000, 10000]) {
    const cwd = path.join(scratch, `synthetic-${count}`);
    await generate(cwd, count);
    const results = await measureCorpus(`synthetic-${count}`, cwd, output, syntheticQueries);
    if (count === 10000) {
      assert.equal(results.sharded.queries.rare.hits, 1);
      assert.ok(results.sharded.queries.rare.cold[0] < results.simple.queries.rare.cold[0]);
    }
  }
} finally {
  await fs.rm(scratch, { recursive: true, force: true });
}
