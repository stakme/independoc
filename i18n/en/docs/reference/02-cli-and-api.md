---
title: CLI & API
sidebar_position: 2
description: independoc CLI commands, flags, and Node.js ESM programmatic API
tags: [cli, api, versioning]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/en/docs/reference/02-cli-and-api.md
---

# CLI & API

`independoc` can be invoked either from the command line or programmatically as a Node.js ESM module.

## CLI Commands

```bash
independoc <command> [options]
```

| Command | Description |
|---|---|
| `build` | Generate static site (`HTML` / `CSS` / `JS` / search index / `sitemap.xml` / `llms.txt` / `404.html`) |
| `serve` | Start local preview server with file watching and SSE live reload |
| `check` | Validate Markdown, duplicate routes, internal links, anchors, and `nav` without writing files |
| `init [dir]` | Scaffold a minimal `independoc.config.json` and starter `docs/` directory |
| `version <name>` | Snapshot the current `docsDir` into `versioned_docs/<name>/` |

### Common Options

| Option | Default | Description |
|---|---|---|
| `-c, --config <path>` | `independoc.config.json` | Path to config file |
| `-d, --docs <dir>` | `docs` | Source Markdown directory |
| `-o, --out <dir>` | `dist` | Output directory |
| `-b, --base <path>` | `/` | Base URL path for sub-path deployment (e.g. `/independoc/`) |
| `--site-url <url>` | config value | Absolute site origin used for canonical, sitemap, and llms URLs |
| `-p, --port <number>` | `3000` | Dev server port |
| `--host <address>` | `127.0.0.1` | Dev server bind host (supports IPv6 such as `::1`) |
| `--include-drafts` | `false` | Include pages marked `draft: true` |
| `--strict-links` | `false` | Fail the build on broken links or anchors |
| `--write-link-manifest <file>` | — | Save public paths and heading IDs as JSON during `build` |
| `--against <file>` | — | Compare previously published URLs during `check` |
| `-v, --version` | — | Print version |
| `-h, --help` | — | Show help |

## Check previously published links

Renaming a heading can break bookmarks such as `/guide/#install` even when all internal links work.

1. Generate the JSON file with the release build. After successful publication, keep it in Git or as a CI artifact outside `dist/`, which each build replaces.
2. Check the next change against that saved file. For intentional removals, review the differences and update the baseline after publishing successfully.

```bash
independoc build --strict-links --write-link-manifest public-links.json
```

```bash
independoc check --against public-links.json
```

The check fails with one old URL per missing page or a URL with a fragment for each missing heading. A configured `redirects` entry passes if the target body retains the ID.

Paths distinguish languages and versions and include tag pages and redirect sources. Reports apply the original `basePath` once. The file omits body text, template IDs and drafts, even with `--include-drafts`. The check writes no files and makes no external requests.

## Programmatic API (ESM)

Invoke `independoc` directly from custom build scripts or CI tasks.

```js title="scripts/build-docs.mjs" {4,8} showLineNumbers
import { buildSite, startDevServer, renderMarkdown } from 'independoc';

// 1. Static build
const result = await buildSite({
  cwd: process.cwd(),
  overrides: {
    basePath: '/independoc/',
    onBrokenLinks: 'error',
  },
});
console.log(`${result.pageCount} pages built in ${result.durationMs}ms`);

// 2. Standalone Markdown rendering
const { html, headings, customElements } = renderMarkdown('# Hello\n\n<nd-badge>Zero Dep</nd-badge>');
console.log({ headings, customElements, htmlLength: html.length });
```

### Exported Functions

- `buildSite(options)` — Generate static site (`write: false` runs validation only)
- `startDevServer(options)` — Start dev server (returns `{ server, url, port, close }`)
- `loadConfig(options)` / `normalizeBasePath(raw)` / `withBasePath(href, basePath)` — Config and URL helpers
- `parseFrontmatter(source)` — Frontmatter parser
- `renderMarkdown(markdown, options)` / `sanitizeUrl(url)` / `slugify(text)` / `parseLineRanges(raw)` — Markdown rendering
- `highlightCode(code, lang)` / `highlightCodeLines(code, lang)` — Build-time syntax highlighting
- `discoverDocs(docsDirAbs, options)` — Document discovery and sidebar generation
- `buildSearchIndex(pages, options)` / `htmlToPlainText(html)` — Search index builder
- `checkLinks(params)` / `createLinkResolver(params)` — Internal link and anchor checker
- `normalizeI18nConfig(config)` / `normalizeVersionsConfig(config)` / `createBuildContexts(config)` — i18n and versioning context helpers
- `buildSitemapXml(pages, config)` / `buildLlmsTxt(contextResults, config)` / `buildLlmsFullTxt(contextResults, config)` — SEO and LLM outputs

## Version Snapshot CLI

```bash
independoc version v1
```

Recursively copies the current `docsDir` into `versioned_docs/<name>/` and prints an example JSON snippet to register the version in `independoc.config.json`. Existing snapshot directories and unsafe names (such as `../foo`) are rejected without overwriting existing files.
