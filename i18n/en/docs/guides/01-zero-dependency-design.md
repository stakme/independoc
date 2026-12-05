---
title: Zero-Dependency Design
sidebar_position: 1
description: Dependency-free architecture and how Markdown and HTML / Web Components are combined
tags: [architecture, zero-dependency]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/en/docs/guides/01-zero-dependency-design.md
---

<div id="zero-dependency-design-philosophy"></div>

# Zero-Dependency Design

`independoc` is built without external package dependencies and combines Markdown with standard HTML and Web Components.

<div id="1-why-zero-dependencies-matters-today"></div>

## 1. Why Zero External Dependencies

When a documentation toolchain depends on many external packages, even small text edits can require dealing with dependency updates, major version changes, or security alerts unrelated to the documentation itself.

`independoc` keeps both `dependencies` and `devDependencies` at 0 and relies only on Node.js standard APIs and browser standards (HTML, CSS, and Web Components).

- Scope features to what can be handled with platform standards
- Keep sites rebuildable with the same commands over long periods
- Reduce time spent maintaining the documentation toolchain

<div id="2-markdown-by-default-html-web-components-when-needed"></div>

## 2. Markdown and HTML / Web Components

Documentation tools have often introduced custom template syntaxes or compilers to avoid writing HTML and Web Components by hand.

As AI is increasingly used to draft and maintain documentation, generating standard HTML or Web Components directly is straightforward and reduces the need for custom template syntax.

- **Markdown**: Used for headings, paragraphs, lists, code blocks, tables, and Admonitions
- **HTML / Web Components**: Used directly only where tabs, cards, step lists, collapsible sections, or interactive widgets are needed
- The built-in `components.js` script loads only on pages containing `<nd-*>` elements, and custom elements can be added with a single vanilla JS file in `static/` (see [Custom Web Components Guide](./02-custom-components.md))

<div id="3-true-zero-dependencies-across-all-three-layers"></div>

## 3. Architecture Across Layers

External packages are neither pre-bundled nor loaded from external CDNs:

- **Build time**: Uses only Node.js 22+ standard modules (`node:fs`, `node:path`, `node:util`, `node:child_process`).
- **Development & testing**: Uses a `node:http` + `fs.watch` + SSE dev server and `node --test`. `devDependencies` is 0.
- **Browser delivery**: Uses no external fonts, external CDNs, or frontend frameworks. Content and navigation are output as static HTML and CSS.

<div id="4-progressive-enhancement-without-javascript"></div>

## 4. Behavior Without JavaScript

- **Content, headings, ToC, syntax highlighting, Admonitions, breadcrumbs, and tag lists**: Generated as static HTML at build time.
- **Sidebar categories & language/version switchers**: Built with native `<details>` / `<summary>` and standard `<a href>` links.
- **Mobile navigation drawer**: Implemented with a hidden checkbox, `<label>`, and CSS.

## 5. Build & Dev Server Safeguards

- **Output directory checks**: Refuses builds if `outDir` overlaps the project root, any locale/version `docsDir`, `staticDir`, or the config file (including symlinked real paths).
- **Output collision checks**: Validates the output manifest before writing so duplicate routes or file/directory conflicts fail before disk writes.
- **Staging swap**: Writes to a temporary staging directory first and swaps it into place so failed builds do not overwrite existing output.
- **Dev server restrictions**: Validates the `Host` header on loopback binds (DNS rebinding protection), blocks path traversal, and omits local absolute paths from error responses.
