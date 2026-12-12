#!/usr/bin/env node
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { execFile, spawnSync } from 'node:child_process';
import { promisify } from 'node:util';
import { buildSite } from '../src/builder.js';

const execFileAsync = promisify(execFile);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

const DEFAULT_ROUTES = [
  '/',
  '/guides/getting-started/',
  '/guides/markdown/',
  '/guides/components/',
  '/guides/custom-components/',
  '/guides/deployment/',
  '/reference/configuration/',
  '/reference/cli-and-api/',
  '/design/zero-dependency/',
  '/design/no-js/',
  '/tags/',
  '/en/',
  '/en/guides/getting-started/',
  '/zh/',
  '/zh/guides/getting-started/',
];

const DEFAULT_VIEWPORTS = [
  { name: 'mobile', width: 360, height: 1200 },
  { name: 'tablet', width: 768, height: 1000 },
  { name: 'desktop', width: 1280, height: 900 },
];

function usage() {
  console.error(`usage: node scripts/capture-screenshots.js [--out screenshots] [--base /docs/] [--route /path/ ...] [--viewport mobile:360x1200 ...]

Builds dist/, serves it locally, and captures screenshots with headless Chrome.
Set CHROME_BIN when Chrome is not on PATH.`);
  process.exit(64);
}

function parseArgs(argv) {
  const out = { outDir: 'screenshots', basePath: null, routes: [], viewports: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--out') out.outDir = argv[++i];
    else if (arg === '--base') out.basePath = argv[++i];
    else if (arg === '--route') out.routes.push(argv[++i]);
    else if (arg === '--viewport') {
      const raw = argv[++i];
      const match = /^([A-Za-z0-9_-]+):(\d+)x(\d+)$/.exec(raw || '');
      if (!match) usage();
      out.viewports.push({ name: match[1], width: Number(match[2]), height: Number(match[3]) });
    } else usage();
    if (!argv[i]) usage();
  }
  return {
    outDir: out.outDir,
    basePath: out.basePath,
    routes: out.routes.length ? out.routes : DEFAULT_ROUTES,
    viewports: out.viewports.length ? out.viewports : DEFAULT_VIEWPORTS,
  };
}

function resolveChrome() {
  const candidates = [process.env.CHROME_BIN, 'google-chrome', 'chrome', 'chromium', 'chromium-browser'].filter(Boolean);
  for (const candidate of candidates) {
    const result = spawnSync(candidate, ['--version'], { stdio: 'ignore' });
    if (!result.error && result.status === 0) return candidate;
  }
  throw new Error('Chrome executable not found. Set CHROME_BIN or install google-chrome/chromium.');
}

function normalizedBasePrefix(basePath) {
  if (!basePath || basePath === '/') return '';
  const prefixed = basePath.startsWith('/') ? basePath : `/${basePath}`;
  return prefixed.replace(/\/+$/g, '');
}

function stripBasePath(pathname, basePath) {
  const prefix = normalizedBasePrefix(basePath);
  if (!prefix) return pathname;
  let decodedPrefix = prefix;
  try {
    decodedPrefix = decodeURIComponent(prefix);
  } catch {
    // Keep the configured prefix when it contains a literal percent sign.
  }
  if (pathname === decodedPrefix) return '/';
  if (pathname.startsWith(`${decodedPrefix}/`)) return pathname.slice(decodedPrefix.length);
  return pathname;
}

function routeWithBasePath(route, basePath) {
  const prefix = normalizedBasePrefix(basePath);
  if (!prefix) return route;
  return `${prefix}${route.startsWith('/') ? route : `/${route}`}`;
}

function serveStatic(rootDir, basePath = '/') {
  const root = path.resolve(rootDir);
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://127.0.0.1');
      let pathname = stripBasePath(decodeURIComponent(url.pathname), basePath);
      if (pathname.endsWith('/')) pathname += 'index.html';
      let filePath = path.resolve(root, `.${pathname}`);
      if (!filePath.startsWith(`${root}${path.sep}`)) {
        res.writeHead(403).end('Forbidden');
        return;
      }
      let stat = await fsp.stat(filePath).catch(() => null);
      if (!stat?.isFile() && !path.extname(pathname)) {
        const indexPath = path.resolve(root, `.${pathname.replace(/\/+$/g, '')}/index.html`);
        const indexStat = indexPath.startsWith(`${root}${path.sep}`) ? await fsp.stat(indexPath).catch(() => null) : null;
        if (indexStat?.isFile()) {
          filePath = indexPath;
          stat = indexStat;
        }
      }
      if (!stat?.isFile()) {
        res.writeHead(404).end('Not Found');
        return;
      }
      res.writeHead(200, { 'content-type': MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    } catch {
      res.writeHead(500).end('Internal Server Error');
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve({ server, url: `http://127.0.0.1:${address.port}` });
    });
  });
}

function slugForRoute(route) {
  const clean = route.replace(/^\/+|\/+$/g, '');
  return clean ? clean.replaceAll('/', '__') : 'index';
}

async function captureOne({ chrome, baseUrl, outDir, route, viewport }) {
  const dir = path.join(outDir, viewport.name);
  await fsp.mkdir(dir, { recursive: true });
  const file = path.join(dir, `${slugForRoute(route)}.png`);
  const url = new URL(route, baseUrl).href;
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--window-size=${viewport.width},${viewport.height}`,
    `--screenshot=${file}`,
    url,
  ];
  await execFileAsync(chrome, args, { timeout: 30000, maxBuffer: 1024 * 1024 });
  return { file: path.relative(process.cwd(), file), route, viewport: viewport.name };
}

async function mapLimit(items, limit, worker) {
  const results = [];
  let index = 0;
  async function run() {
    while (index < items.length) {
      const current = index;
      index += 1;
      results[current] = await worker(items[current]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

function renderIndex(results, outDir) {
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const rows = results.map((r) => `    <figure><figcaption>${esc(r.viewport)} — ${esc(r.route)}</figcaption><img src="${esc(path.relative(outDir, r.file))}" loading="lazy"></figure>`).join('\n');
  return `<!doctype html><meta charset="utf-8"><title>independoc screenshots</title><style>body{font-family:system-ui,sans-serif;margin:24px;background:#f8fafc;color:#0f172a}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:20px}figure{margin:0;padding:10px;background:white;border:1px solid #cbd5e1}figcaption{font-size:13px;margin-bottom:8px}img{width:100%;height:auto;border:1px solid #e2e8f0}</style><h1>independoc screenshots</h1><main>\n${rows}\n</main>\n`;
}

const options = parseArgs(process.argv.slice(2));
const build = await buildSite({ write: true, overrides: options.basePath ? { basePath: options.basePath } : {} });
const chrome = resolveChrome();
const outDir = path.resolve(process.cwd(), options.outDir);
await fsp.mkdir(outDir, { recursive: true });
const { server, url } = await serveStatic(build.config.outDirAbs, build.config.basePath);
try {
  const jobs = [];
  const routes = options.routes.map((route) => routeWithBasePath(route, build.config.basePath));
  for (const viewport of options.viewports) {
    for (const route of routes) jobs.push({ chrome, baseUrl: url, outDir, route, viewport });
  }
  const results = await mapLimit(jobs, 3, captureOne);
  await fsp.writeFile(path.join(outDir, 'index.html'), renderIndex(results, outDir), 'utf8');
  console.log(`Captured ${results.length} screenshots -> ${path.relative(process.cwd(), outDir)}`);
} finally {
  await new Promise((resolve) => server.close(resolve));
}
