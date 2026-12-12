#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { buildSite } from '../src/builder.js';
import { checkPublishedLinks, writeLinkManifest } from '../src/link-manifest.js';
import { startDevServer } from '../src/server.js';
import { loadConfig } from '../src/config.js';
import { validateVersionName } from '../src/versioning.js';

const pkgUrl = new URL('../package.json', import.meta.url);
const pkg = JSON.parse(await fs.readFile(pkgUrl, 'utf8'));

const HELP_TEXT = `independoc v${pkg.version} — Zero-dependency documentation site generator

Usage:
  independoc <command> [options]

Commands:
  build             Generate static documentation site
  serve             Start local preview server with live reload (SSE)
  check             Validate Markdown docs, internal links, and anchors without writing files
  init [dir]        Scaffold a minimal zero-dependency docs directory
  version <name>    Copy current docs to versioned_docs/<name> as a version snapshot

Options:
  -c, --config <path>       Path to config file (default: independoc.config.json)
  -d, --docs <dir>          Source Markdown directory (default: docs)
  -o, --out <dir>           Output static site directory (default: dist)
  -b, --base <path>         Base URL path for sub-path deployment (default: /)
      --site-url <url>      Absolute site origin used for canonical, sitemap, and llms URLs
  -p, --port <number>       Dev server port (default: 3000)
      --host <address>      Dev server bind host (default: 127.0.0.1)
      --include-drafts      Include documents marked with draft: true
      --strict-links        Treat broken links as build errors
      --write-link-manifest <file>  Save public page and heading URLs after build
      --against <file>      Check previously published URLs during check
  -v, --version             Print version
  -h, --help                Show help
`;

async function scaffoldProject(targetDir) {
  const dir = path.resolve(process.cwd(), targetDir || '.');
  const docsDir = path.join(dir, 'docs');
  await fs.mkdir(docsDir, { recursive: true });

  const configPath = path.join(dir, 'independoc.config.json');
  const indexMdPath = path.join(docsDir, 'index.md');
  const guideMdPath = path.join(docsDir, '01-getting-started.md');

  const files = [
    {
      path: configPath,
      content: JSON.stringify(
        {
          title: 'My Docs',
          tagline: 'Zero-dependency documentation site',
          docsDir: 'docs',
          outDir: 'dist',
          basePath: '/',
          onBrokenLinks: 'error',
        },
        null,
        2,
      ) + '\n',
    },
    {
      path: indexMdPath,
      content: `---
title: Welcome
description: Zero-dependency documentation powered by independoc
---

# Welcome

This documentation site is built with **independoc** — zero npm dependencies.

:::tip[Ready to write]
Edit \`docs/index.md\` or add new Markdown files under \`docs/\`.
:::

<nd-tabs group-id="pkg">
  <nd-tab label="Build">
    \`\`\`bash
    independoc build
    \`\`\`
  </nd-tab>
  <nd-tab label="Preview">
    \`\`\`bash
    independoc serve
    \`\`\`
  </nd-tab>
</nd-tabs>

See [Getting Started](./01-getting-started.md) for next steps.
`,
    },
    {
      path: guideMdPath,
      content: `---
title: Getting Started
sidebar_position: 1
---

# Getting Started

1. Write Markdown in \`docs/\`.
2. Run \`independoc serve\` to preview locally with live reload.
3. Run \`independoc build\` and deploy \`dist/\` to any static host.
`,
    },
  ];

  for (const file of files) {
    try {
      await fs.access(file.path);
      console.log(`  skip  ${path.relative(process.cwd(), file.path)} (already exists)`);
    } catch {
      await fs.writeFile(file.path, file.content, 'utf8');
      console.log(`  create ${path.relative(process.cwd(), file.path)}`);
    }
  }
  console.log('\nDone! Run `independoc serve` to preview your docs.');
}

async function createVersionSnapshot(name, values, overrides) {
  const versionName = validateVersionName(name || '');
  const config = await loadConfig({ configPath: values.config, overrides });
  const sourceDir = config.docsDirAbs;
  const targetDir = path.resolve(config.cwd, 'versioned_docs', versionName);
  try {
    await fs.access(targetDir);
    throw new Error(`Version snapshot already exists: ${path.relative(process.cwd(), targetDir)}`);
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  await fs.mkdir(path.dirname(targetDir), { recursive: true });
  await fs.cp(sourceDir, targetDir, { recursive: true });
  console.log(`Created version snapshot: ${path.relative(process.cwd(), targetDir)}`);
  console.log('Register it in independoc.config.json, for example:');
  console.log(JSON.stringify({ name: versionName, label: versionName, docsDir: `versioned_docs/${versionName}` }, null, 2));
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      config: { type: 'string', short: 'c' },
      docs: { type: 'string', short: 'd' },
      out: { type: 'string', short: 'o' },
      base: { type: 'string', short: 'b' },
      'site-url': { type: 'string' },
      port: { type: 'string', short: 'p' },
      host: { type: 'string' },
      'include-drafts': { type: 'boolean', default: false },
      'strict-links': { type: 'boolean', default: false },
      'write-link-manifest': { type: 'string' },
      against: { type: 'string' },
      version: { type: 'boolean', short: 'v', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });

  if (values.version) {
    console.log(pkg.version);
    return;
  }

  const command = positionals[0];
  if (values.help || !command) {
    console.log(HELP_TEXT);
    return;
  }

  for (const [flag, allowed] of [['write-link-manifest', 'build'], ['against', 'check']]) {
    if (values[flag] !== undefined && (command !== allowed || !values[flag].trim())) {
      throw new Error(`--${flag} requires a file path and can only be used with ${allowed}.`);
    }
  }

  const overrides = {
    docsDir: values.docs,
    outDir: values.out,
    basePath: values.base,
    siteUrl: values['site-url'],
    includeDrafts: values['include-drafts'] || undefined,
    onBrokenLinks: values['strict-links'] ? 'error' : undefined,
  };

  if (command === 'init') {
    await scaffoldProject(positionals[1]);
    return;
  }

  if (command === 'version') {
    await createVersionSnapshot(positionals[1], values, overrides);
    return;
  }

  if (command === 'build') {
    const result = await buildSite({
      configPath: values.config,
      overrides,
      write: true,
    });
    if (values['write-link-manifest']) {
      await writeLinkManifest(values['write-link-manifest'], result);
    }
    console.log(
      `Built ${result.pageCount} pages and ${result.assetCount} assets -> ${path.relative(process.cwd(), result.config.outDirAbs) || '.'} (${result.durationMs}ms)`,
    );
    return;
  }

  if (command === 'check') {
    const result = await buildSite({
      configPath: values.config,
      overrides: { ...overrides, onBrokenLinks: 'error' },
      write: false,
    });
    if (values.against) await checkPublishedLinks(values.against, result);
    console.log(`Checked ${result.pageCount} pages — 0 broken links (${result.durationMs}ms)`);
    return;
  }

  if (command === 'serve') {
    const port = values.port ? Number(values.port) : 3000;
    if (!Number.isInteger(port) || port < 0 || port > 65535) {
      throw new Error(`Invalid port: ${values.port}`);
    }
    const host = values.host || '127.0.0.1';
    const dev = await startDevServer({
      configPath: values.config,
      overrides,
      port,
      host,
      watch: true,
    });
    console.log(
      `independoc dev server running at ${dev.url} (${dev.buildResult.pageCount} pages built in ${dev.buildResult.durationMs}ms)`,
    );
    console.log('Watching for changes… Press Ctrl+C to stop.');

    const shutdown = async () => {
      await dev.close();
      process.exit(0);
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
    return;
  }

  console.error(`Unknown command: "${command}"\n`);
  console.error(HELP_TEXT);
  process.exitCode = 1;
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exitCode = 1;
});
