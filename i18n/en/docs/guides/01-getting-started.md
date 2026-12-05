---
title: Quick Start
sidebar_position: 1
description: Requirements, core commands, directory layout, and URL rules for independoc
tags: [getting-started, cli]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/en/docs/guides/01-getting-started.md
---

# Quick Start

**Node.js 22.0.0 or newer** (Node.js 22 / 24 LTS recommended) is required. You can scaffold, preview, and build a documentation site via npm (`npx independoc`) or directly from the repository.

## Setup Steps

1. Check your Node.js version.

   ```bash
   node --version
   # v22.x.x or newer
   ```

2. Initialize a new documentation project.

   ```bash
   npx independoc init ./my-docs
   cd my-docs
   ```

3. Start the local development server.

   ```bash
   npx independoc serve --port 3000
   ```

4. Validate internal links and build the static site.

   ```bash
   npx independoc check
   npx independoc build --strict-links
   ```

To pin `independoc` in a project, run `npm install -D independoc` (only `independoc` itself is installed because it has no dependencies). If you cloned the `independoc` repository directly, you can run `node ./bin/independoc.js ...`, `npm run serve`, or `npm run build` without `npm install`.

## Core Commands

### Initialize (`init`)

Creates a minimal documentation project structure.

```bash
npx independoc init ./my-docs
cd my-docs
```

This creates `independoc.config.json`, `docs/index.md`, and `docs/01-getting-started.md`. To preview or build this repository's own official site, run `npm run serve` or `npm run build` from the repository root.

### Local Preview (`serve`)

Starts a local development server with file watching and SSE (Server-Sent Events) live reload.

```bash
npx independoc serve --port 3000
```

By default it binds to `127.0.0.1` and validates the `Host` header against DNS rebinding.

### Static Build (`build`)

Generates the static site in `dist/` from Markdown files under `docs/` (plus `i18n/` and `versioned_docs/` when configured) and assets in `static/`.

```bash
npx independoc build --strict-links
```

Output is staged in a temporary directory and swapped into place so a failed build does not overwrite an existing `dist/`.

### Link Check (`check`)

Validates Markdown syntax, duplicate routes, internal links, heading anchors, and navbar links without writing output files.

```bash
npx independoc check
```

## Directory Layout & URL Rules

Files under `docs/` map directly to the sidebar hierarchy and trailing-slash URLs. For multi-language documentation, add `i18n/<locale>/docs/` and register the locale in `i18n.locales` and `i18n.localeConfigs`.

```text
docs/
  index.md                          -> /
  guides/
    _category.json                  # Category label, order, and initial collapse state
    01-getting-started.md           -> /guides/getting-started/
    02-markdown.md                  -> /guides/markdown/
    03-components.md                -> /guides/components/
  reference/
    _category.json
    01-configuration.md             -> /reference/configuration/
    02-cli-and-api.md               -> /reference/cli-and-api/
  design/
    _category.json
    01-zero-dependency.md           -> /design/zero-dependency/
i18n/
  en/docs/                          -> /en/...
  zh/docs/                          -> /zh/...
static/                             # Static assets copied as-is
independoc.config.json              # Site configuration
```

- **Numeric prefix stripping**: Prefixes like `01-` in `01-getting-started.md` control ordering and are removed from output URLs.
- **Index pages**: `index.md` (or `README.md`) maps to the directory root URL.
- **Relative `.md` link rewriting**: Links such as `[Configuration Reference](../reference/01-configuration.md)` are rewritten at build time with `basePath` and locale prefixes.
- **Draft exclusion**: Pages with `draft: true` in Frontmatter are excluded from builds, search indexes, and `llms.txt` unless `--include-drafts` is passed.

For supported Markdown syntax and syntax-highlighting details, see [Markdown Support](./02-markdown.md). For built-in `<nd-*>` UI elements, see [Built-in Components](./03-components.md).
