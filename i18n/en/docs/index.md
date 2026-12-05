---
title: independoc
description: Static documentation site generator with zero external dependencies
tags: [overview, zero-dependency]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/en/docs/index.md
---

# independoc

`independoc` is a static documentation site generator built on Node.js 22+ standard APIs and Web standards (HTML, CSS, and Web Components). Both `dependencies` and `devDependencies` in `package.json` are 0.

This site itself is built with `independoc`, including language switching (日本語 / English / 中文), local full-text search via `⌘K` (`Ctrl+K`), dark mode, [Tags](/tags/), and [llms.txt](/llms.txt).

## Design Principles

- **Zero external package dependencies**: Build, dev server, tests, and browser assets rely only on platform standards and built-in code. The goal is to reduce maintenance overhead from dependency upgrades and breaking changes so sites can be rebuilt consistently over time.
- **Markdown by default, HTML / Web Components when needed**: Everyday documentation is written in Markdown, while custom layouts or interactive UI are written directly as standard HTML or Web Components. This also avoids custom template syntax when documentation is authored or updated with AI.

See [Zero-Dependency Design](./guides/01-zero-dependency-design.md) for details.

## Features

| Feature | Summary |
|---|---|
| Markdown + HTML | Built-in CommonMark core, GFM, and Admonitions parser with raw HTML and Web Components support |
| Built-in Components | `<nd-tabs>`, `<nd-callout>`, `<nd-card-grid>`, `<nd-steps>`, `<nd-file-tree>`, `<nd-details>`, `<nd-badge>` (`components.js` loads only on pages that use them) |
| Syntax Highlighting | Build-time tokenizer producing static HTML, line highlights, line numbers, and diff rendering |
| Multi-language (i18n) | Per-locale builds, language switcher, `hreflang` tags, and per-locale search indexes |
| Local Search & Tags | Build-time static JSON index (`simple` / `sharded`), `<dialog>` UI, CJK 2-gram, `tag:` filtering, and `/tags/` pages |
| Navigation & Operations | Auto-generated sidebar, breadcrumbs, ToC scroll tracking, edit links, last updated dates, and versioning |
| SEO & AI Outputs | `sitemap.xml`, canonical / OGP meta tags, `llms.txt`, and `llms-full.txt` |
| Link Check & Dev Server | Internal link and heading anchor verification, plus `node:http` + `fs.watch` + SSE live reload |

## Documentation

- [Quick Start](./01-getting-started.md) — Requirements, `init` / `serve` / `build` / `check` commands, and directory conventions
- [Markdown Support](./02-markdown.md) — Supported Markdown syntax, syntax highlighting and CSS internals, and unsupported syntax
- [Built-in Components](./03-components.md) — Built-in Web Components (`<nd-tabs>`, `<nd-callout>`, `<nd-card-grid>`, etc.) and samples
- [Configuration Reference](./04-configuration.md) — `independoc.config.json`, Frontmatter, i18n, tags, SEO, and versioning options
- [CLI & API](./05-cli-and-api.md) — CLI flags, version snapshots, and Node.js ESM API
- [Zero-Dependency Design](./guides/01-zero-dependency-design.md) — Dependency-free architecture and build/server safeguards
- [Custom Web Components Guide](./guides/02-custom-components.md) — Adding custom elements with a vanilla JS file and a working example
- [Deploy to GitHub Pages & Static Hosts](./guides/03-deployment.md) — GitHub Actions workflow and static hosting setup
