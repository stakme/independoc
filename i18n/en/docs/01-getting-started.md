---
title: Quick Start
sidebar_position: 1
description: Fastest way to launch a zero-dependency documentation site with nulldepdoc
tags: [getting-started, cli]
custom_edit_url: https://github.com/stakme/nulldepdoc/edit/main/i18n/en/docs/01-getting-started.md
---

# Quick Start

With **Node.js 22.0.0 or newer** (Node.js 22 / 24 LTS recommended), you can scaffold, preview, and build a documentation site directly — without running `npm install`.

## Setup Steps

<nd-steps>

1. Verify your Node.js version.

   ```bash
   node --version
   # Must be v22.x.x or newer
   ```

2. Scaffold a new documentation project.

   ```bash
   node ./bin/nulldepdoc.js init ./my-docs
   cd my-docs
   ```

3. Start the local dev server with live reload.

   ```bash
   node ../bin/nulldepdoc.js serve --port 3000
   ```

4. Check internal links and build the static site.

   ```bash
   node ../bin/nulldepdoc.js check
   node ../bin/nulldepdoc.js build --strict-links
   ```

</nd-steps>

## Core Workflow

<nd-tabs group-id="workflow">
  <nd-tab label="Scaffold (init)" value="init">
    Generate a minimal docs starter directory in seconds.

    ```bash
    node ./bin/nulldepdoc.js init ./my-docs
    cd my-docs
    ```

    This creates `nulldepdoc.config.json`, `docs/index.md`, and `docs/01-getting-started.md`. To preview or build this repository's own official site, run `npm run serve` or `npm run build` from the repository root.
  </nd-tab>
  <nd-tab label="Local Preview (serve)" value="serve">
    Start a local development server with file watching and SSE (Server-Sent Events) live reload.

    ```bash
    # Run inside my-docs
    node ../bin/nulldepdoc.js serve --port 3000
    ```

    By default it binds to `127.0.0.1` and validates the `Host` header to protect against DNS rebinding.
  </nd-tab>
  <nd-tab label="Static Build (build)" value="build">
    Compile Markdown under `docs/` (plus `i18n/` and `versioned_docs/` when configured) and assets in `static/` into `dist/`.

    ```bash
    # Run inside my-docs
    node ../bin/nulldepdoc.js build --strict-links
    ```

    Output is staged into a temporary directory and swapped atomically so a failed build never corrupts an existing `dist/` directory.
  </nd-tab>
  <nd-tab label="Link Check (check)" value="check">
    Validate Markdown syntax, duplicate routes, internal links, heading anchors, and navbar links without writing output files.

    ```bash
    # Run inside my-docs
    node ../bin/nulldepdoc.js check
    ```
  </nd-tab>
</nd-tabs>

## Directory Layout & URL Rules

Files under `docs/` map directly to the sidebar hierarchy and clean trailing-slash URLs. For multi-language documentation, add `i18n/<locale>/docs/` and register the locale in `i18n.locales` and `i18n.localeConfigs`.

<nd-file-tree>
- docs/
  - **index.md** → `/`
  - 01-getting-started.md → `/getting-started/`
  - 02-markdown-and-components.md → `/markdown-and-components/`
  - 03-configuration.md → `/configuration/`
  - guides/
    - `_category.json` Category label, order, and default collapse state
    - 01-zero-dependency-design.md → `/guides/zero-dependency-design/`
    - 03-deployment.md → `/guides/deployment/`
- i18n/
  - en/
    - docs/ → `/en/...`
  - zh/
    - docs/ → `/zh/...`
- static/ Static assets copied as-is
- **nulldepdoc.config.json** Site configuration
</nd-file-tree>

- **Automatic numeric prefix stripping**: Prefixes like `01-` in `01-getting-started.md` control ordering and are stripped from final URLs.
- **Index pages**: `index.md` (or `README.md`) serves the directory root URL.
- **Relative `.md` link rewriting**: Links such as `[Configuration Reference](./03-configuration.md)` are rewritten at build time with `basePath` and locale prefixes.
- **Draft exclusion**: Pages with `draft: true` in Frontmatter are excluded from production builds, search indexes, and `llms.txt` unless `--include-drafts` is passed.

Continue to [Markdown & Web Components](./02-markdown-and-components.md).
