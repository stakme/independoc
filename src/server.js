import fs from 'node:fs';
import fsp from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { buildSite } from './builder.js';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.pdf': 'application/pdf',
  '.woff2': 'font/woff2',
};

function getMimeType(filePath) {
  return MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
}

/**
 * Safely resolve a URL pathname under `outDirAbs`, preventing directory traversal.
 * @param {string} outDirAbs
 * @param {string} relUrlPath
 * @returns {string | null}
 */
function resolveSafeFile(outDirAbs, relUrlPath) {
  const root = path.resolve(outDirAbs);
  const decoded = decodeURIComponent(relUrlPath);
  const cleaned = decoded.replace(/^\/+/, '');
  const candidate = path.resolve(root, cleaned);
  if (candidate !== root && !candidate.startsWith(root + path.sep)) {
    return null;
  }
  return candidate;
}

/**
 * Start a zero-dependency local dev server with `fs.watch` + SSE live reload.
 * @param {object} [options]
 * @param {string} [options.cwd]
 * @param {string} [options.configPath]
 * @param {object} [options.overrides]
 * @param {number} [options.port=3000]
 * @param {string} [options.host='127.0.0.1']
 * @param {boolean} [options.watch=true]
 */
export async function startDevServer(options = {}) {
  const { cwd, configPath, overrides, port = 3000, host = '127.0.0.1', watch = true } = options;

  let buildResult = await buildSite({ cwd, configPath, overrides, devMode: true, write: true });
  const sseClients = new Set();
  const watchers = [];

  function broadcastReload() {
    for (const res of sseClients) {
      res.write(`event: reload\ndata: ${Date.now()}\n\n`);
    }
  }

  let rebuildTimer = null;
  function scheduleRebuild(changedPath) {
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(async () => {
      try {
        buildResult = await buildSite({ cwd, configPath, overrides, devMode: true, write: true });
        console.log(
          `[nulldepdoc] Rebuilt ${buildResult.pageCount} pages in ${buildResult.durationMs}ms (${changedPath})`,
        );
        broadcastReload();
      } catch (err) {
        console.error(`[nulldepdoc] Rebuild failed: ${err.message}`);
      }
    }, 100);
  }

  if (watch) {
    const watchTargets = [
      buildResult.config.docsDirAbs,
      buildResult.config.staticDirAbs,
      buildResult.config.configPath,
    ].filter(Boolean);

    for (const target of watchTargets) {
      try {
        const stat = fs.statSync(target);
        const watcher = fs.watch(target, { recursive: stat.isDirectory() }, (_event, filename) => {
          scheduleRebuild(filename || path.basename(target));
        });
        watchers.push(watcher);
      } catch {
        // Optional directory (e.g., static/) may not exist
      }
    }
  }

  const server = http.createServer(async (req, res) => {
    try {
      const urlObj = new URL(req.url || '/', `http://${host}:${port}`);
      const basePath = buildResult.config.basePath;
      const sseEndpoint = basePath === '/' ? '/__nulldepdoc_sse' : `${basePath}__nulldepdoc_sse`;

      if (urlObj.pathname === sseEndpoint) {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        });
        res.write(': connected\n\n');
        sseClients.add(res);
        req.on('close', () => sseClients.delete(res));
        return;
      }

      let relPath = urlObj.pathname;
      if (basePath !== '/') {
        const baseNoTrailing = basePath.slice(0, -1);
        if (relPath === baseNoTrailing) {
          res.writeHead(302, { Location: basePath });
          res.end();
          return;
        }
        if (!relPath.startsWith(basePath)) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end(`Not Found (configured basePath is ${basePath})`);
          return;
        }
        relPath = '/' + relPath.slice(basePath.length);
      }

      const candidate = resolveSafeFile(buildResult.config.outDirAbs, relPath);
      if (!candidate) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Forbidden');
        return;
      }

      let fileToServe = candidate;
      try {
        const stat = await fsp.stat(candidate);
        if (stat.isDirectory()) {
          fileToServe = path.join(candidate, 'index.html');
        }
      } catch {
        // Try appending `/index.html` for clean URLs without trailing slash
        const indexCandidate = path.join(candidate, 'index.html');
        try {
          await fsp.access(indexCandidate);
          fileToServe = indexCandidate;
        } catch {
          // Serve custom 404.html if present
          const notFoundFile = path.join(buildResult.config.outDirAbs, '404.html');
          try {
            const body = await fsp.readFile(notFoundFile);
            res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(body);
          } catch {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('404 Not Found');
          }
          return;
        }
      }

      const content = await fsp.readFile(fileToServe);
      res.writeHead(200, {
        'Content-Type': getMimeType(fileToServe),
        'Cache-Control': 'no-store',
      });
      res.end(content);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`Internal Server Error: ${err.message}`);
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve());
  });

  const addr = server.address();
  const actualPort = typeof addr === 'object' && addr ? addr.port : port;
  const url = `http://${host}:${actualPort}${buildResult.config.basePath}`;

  async function close() {
    clearTimeout(rebuildTimer);
    for (const watcher of watchers) {
      watcher.close();
    }
    for (const res of sseClients) {
      res.end();
    }
    sseClients.clear();
    await new Promise((resolve) => server.close(() => resolve()));
  }

  return { server, url, port: actualPort, buildResult, close };
}
