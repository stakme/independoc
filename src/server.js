import fs from 'node:fs';
import fsp from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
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

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '::ffff:7f00:1']);
const WILDCARD_HOSTS = new Set(['0.0.0.0', '::']);

function getMimeType(filePath) {
  return MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
}

/**
 * Canonicalize a hostname or IP literal (IPv4/IPv6) to a consistent lowercase form
 * without surrounding brackets (matching WHATWG URL IPv6 canonicalization).
 * @param {string} rawHost
 * @returns {string | null}
 */
export function normalizeHostLiteral(rawHost) {
  if (!rawHost || typeof rawHost !== 'string') return null;
  const unwrapped = rawHost.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!unwrapped) return null;

  // Strip optional IPv6 zone identifier (e.g., `::1%lo` -> `::1`) for URL/Host comparison
  const withoutZone = unwrapped.includes(':') ? unwrapped.split('%')[0] : unwrapped;
  const ipVersion = net.isIP(withoutZone);
  if (ipVersion === 6) {
    try {
      const canonical = new URL(`http://[${withoutZone}]/`).hostname;
      return canonical.replace(/^\[|\]$/g, '');
    } catch {
      return null;
    }
  }
  if (ipVersion === 4) {
    try {
      return new URL(`http://${withoutZone}/`).hostname;
    } catch {
      return null;
    }
  }
  return unwrapped;
}

/**
 * Format host for URL display, canonicalizing and wrapping IPv6 literals in brackets.
 * @param {string} host
 * @returns {string}
 */
export function formatHostForUrl(host) {
  const normalized = normalizeHostLiteral(host || '127.0.0.1') || '127.0.0.1';
  if (normalized.includes(':')) {
    return `[${normalized}]`;
  }
  return normalized;
}

/**
 * Extract canonical hostname (without port or IPv6 brackets) from an HTTP Host header.
 * @param {string | undefined} hostHeader
 * @returns {string | null}
 */
export function extractHeaderHostname(hostHeader) {
  if (!hostHeader || typeof hostHeader !== 'string') return null;
  const trimmed = hostHeader.trim().toLowerCase();
  if (!trimmed) return null;

  // Bracketed IPv6: `[::1]:3000` or `[::ffff:7f00:1]`
  if (trimmed.startsWith('[')) {
    const closeIdx = trimmed.indexOf(']');
    if (closeIdx === -1) return null;
    const after = trimmed.slice(closeIdx + 1);
    if (after && !/^:\d+$/.test(after)) return null;
    return normalizeHostLiteral(trimmed.slice(1, closeIdx));
  }

  // Hostname or IPv4 with optional `:port`
  const colonIdx = trimmed.lastIndexOf(':');
  if (colonIdx !== -1 && trimmed.indexOf(':') === colonIdx) {
    const portPart = trimmed.slice(colonIdx + 1);
    if (!/^\d+$/.test(portPart)) return null;
    return normalizeHostLiteral(trimmed.slice(0, colonIdx));
  }

  if (trimmed.includes(':')) return null;
  return normalizeHostLiteral(trimmed);
}

/**
 * Validate HTTP Host header against the bound listening host to block DNS rebinding.
 * Both hosts are canonicalized so equivalent IPv6 representations match.
 * @param {string | undefined} hostHeader
 * @param {string} bindHost
 * @returns {boolean}
 */
export function isAllowedHostHeader(hostHeader, bindHost) {
  const normalizedBind = normalizeHostLiteral(bindHost || '127.0.0.1');
  const headerHost = extractHeaderHostname(hostHeader);
  if (!normalizedBind || !headerHost) return false;

  // If the user explicitly bound to all interfaces (0.0.0.0 / :: / 0:0:0:0:0:0:0:0), allow valid Host
  if (WILDCARD_HOSTS.has(normalizedBind)) return true;

  if (LOOPBACK_HOSTS.has(normalizedBind)) {
    return LOOPBACK_HOSTS.has(headerHost);
  }

  return headerHost === normalizedBind || LOOPBACK_HOSTS.has(headerHost);
}

/**
 * Safely resolve a URL pathname under `outDirAbs`, preventing directory traversal.
 * @param {string} outDirAbs
 * @param {string} relUrlPath
 * @returns {string | null}
 */
function resolveSafeFile(outDirAbs, relUrlPath) {
  const root = path.resolve(outDirAbs);
  let decoded;
  try {
    decoded = decodeURIComponent(relUrlPath);
  } catch {
    return null;
  }
  const cleaned = decoded.replace(/^\/+/, '');
  const candidate = path.resolve(root, cleaned);
  if (candidate !== root && !candidate.startsWith(root + path.sep)) {
    return null;
  }
  return candidate;
}

/**
 * Start a zero-dependency local dev server with serialized rebuilds, dynamic `fs.watch`,
 * Host header validation, IPv6 support, and SSE live reload.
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
  let closed = false;

  function broadcastReload() {
    for (const res of sseClients) {
      res.write(`event: reload\ndata: ${Date.now()}\n\n`);
    }
  }

  function closeWatchers() {
    while (watchers.length > 0) {
      const w = watchers.pop();
      try {
        w.close();
      } catch {
        // ignore
      }
    }
  }

  function syncWatchers(config) {
    if (!watch || closed) return;
    closeWatchers();

    const addWatcher = (target, recursive, shouldReact = () => true) => {
      try {
        const stat = fs.statSync(target);
        const watcher = fs.watch(target, { recursive: recursive && stat.isDirectory() }, (_event, filename) => {
          const name = filename == null ? '' : String(filename);
          if (!shouldReact(name)) return;
          scheduleRebuild(name || path.basename(target));
        });
        watchers.push(watcher);
        return true;
      } catch {
        return false;
      }
    };

    const docsDirs = config.watchDocsDirsAbs || [config.docsDirAbs];
    for (const docsDir of docsDirs) {
      if (!addWatcher(docsDir, true)) {
        const docsName = path.basename(docsDir);
        addWatcher(path.dirname(docsDir), false, (name) => name === docsName);
      }
    }

    if (config.staticDirAbs && !addWatcher(config.staticDirAbs, true)) {
      const staticName = path.basename(config.staticDirAbs);
      addWatcher(path.dirname(config.staticDirAbs), false, (name) => name === staticName);
    }

    if (config.configPath) {
      const configName = path.basename(config.configPath);
      addWatcher(config.configPath, false);
      addWatcher(path.dirname(config.configPath), false, (name) => name === configName);
    }

  }

  // Serialize rebuilds so overlapping saves never corrupt output or race with each other
  let rebuildTimer = null;
  let building = false;
  let pendingChangedPath = null;

  async function runSerializedRebuild(changedPath) {
    if (closed) return;
    building = true;
    try {
      const next = await buildSite({ cwd, configPath, overrides, devMode: true, write: true });
      buildResult = next;
      syncWatchers(buildResult.config);
      console.log(
        `[independoc] Rebuilt ${buildResult.pageCount} pages in ${buildResult.durationMs}ms (${changedPath})`,
      );
      broadcastReload();
    } catch (err) {
      console.error(`[independoc] Rebuild failed: ${err.message}`);
    } finally {
      building = false;
      if (pendingChangedPath !== null && !closed) {
        const nextPath = pendingChangedPath;
        pendingChangedPath = null;
        runSerializedRebuild(nextPath);
      }
    }
  }

  function scheduleRebuild(changedPath) {
    if (closed) return;
    if (building) {
      pendingChangedPath = changedPath;
      return;
    }
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(() => {
      if (building) {
        pendingChangedPath = changedPath;
        return;
      }
      runSerializedRebuild(changedPath);
    }, 100);
  }

  async function serve404(res, outDirAbs) {
    const notFoundFile = path.join(outDirAbs, '404.html');
    try {
      const body = await fsp.readFile(notFoundFile);
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(body);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
    }
  }

  const server = http.createServer(async (req, res) => {
    try {
      if (!isAllowedHostHeader(req.headers.host, host)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Forbidden: Invalid Host header');
        return;
      }

      // Use a fixed valid origin to safely parse request path regardless of IPv6 bind host
      const urlObj = new URL(req.url || '/', 'http://localhost');
      const basePath = buildResult.config.basePath;
      const outDirAbs = buildResult.config.outDirAbs;
      const sseEndpoint = basePath === '/' ? '/__independoc_sse' : `${basePath}__independoc_sse`;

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
          res.writeHead(302, { Location: `${basePath}${urlObj.search}` });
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

      const candidate = resolveSafeFile(outDirAbs, relPath);
      if (!candidate) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Forbidden');
        return;
      }

      let fileToServe = candidate;
      let indexCandidate = null;
      try {
        const stat = await fsp.stat(candidate);
        if (stat.isDirectory()) {
          indexCandidate = path.join(candidate, 'index.html');
        }
      } catch (statErr) {
        if (statErr.code !== 'ENOENT' && statErr.code !== 'ENOTDIR') {
          throw statErr;
        }
        // Try appending `/index.html` for clean URLs without trailing slash
        indexCandidate = path.join(candidate, 'index.html');
      }

      if (indexCandidate) {
        const indexStat = await fsp.stat(indexCandidate).catch(() => null);
        if (indexStat?.isFile() && !urlObj.pathname.endsWith('/')) {
          const canonicalPath = urlObj.pathname.replace(/\/{2,}/g, '/');
          res.writeHead(302, { Location: `${canonicalPath}/${urlObj.search}` });
          res.end();
          return;
        }
        fileToServe = indexCandidate;
      }

      let content;
      try {
        content = await fsp.readFile(fileToServe);
      } catch (readErr) {
        if (readErr.code === 'ENOENT' || readErr.code === 'ENOTDIR' || readErr.code === 'EISDIR') {
          await serve404(res, outDirAbs);
          return;
        }
        throw readErr;
      }

      res.writeHead(200, {
        'Content-Type': getMimeType(fileToServe),
        'Cache-Control': 'no-store',
      });
      res.end(content);
    } catch (err) {
      // Log detailed error server-side without exposing local filesystem paths to HTTP clients
      console.error(`[independoc] Request error: ${err.message}`);
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Internal Server Error');
    }
  });

  // Bind socket BEFORE registering fs.watch so listen failures (e.g. EADDRINUSE) exit cleanly
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve());
  });

  syncWatchers(buildResult.config);

  const addr = server.address();
  const actualPort = typeof addr === 'object' && addr ? addr.port : port;
  const url = `http://${formatHostForUrl(host)}:${actualPort}${buildResult.config.basePath}`;

  async function close() {
    closed = true;
    clearTimeout(rebuildTimer);
    closeWatchers();
    for (const res of sseClients) {
      res.end();
    }
    sseClients.clear();
    const closedPromise = new Promise((resolve) => server.close(() => resolve()));
    server.closeAllConnections?.();
    await closedPromise;
  }

  return { server, url, port: actualPort, buildResult, close };
}
