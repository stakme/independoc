---
title: Zero-Dependency Design Philosophy
sidebar_position: 1
description: Why zero external dependencies matters today and why Markdown + standard HTML / Web Components fits the AI era
tags: [architecture, zero-dependency]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/en/docs/guides/01-zero-dependency-design.md
---

# Zero-Dependency Design Philosophy

`independoc` is built around two simple ideas: **the long-term value of having zero external dependencies**, and **how documentation is actually written in the AI era**.

## 1. Why Zero Dependencies Matters Today

When maintaining technical documentation over several years, the biggest source of friction is often the documentation toolchain itself. Even a one-line text edit can get blocked by security alerts, breaking dependency upgrades, or supply-chain audits.

`independoc` maintains **`dependencies: 0` and `devDependencies: 0`**, relying solely on Node.js standard APIs and browser standards (HTML, CSS, and Web Components).

- Deliberately scoped to standard technologies and simple building blocks
- Easy to open years later and build without fighting dependency churn
- Keeps your attention on documentation content rather than toolchain maintenance

It intentionally makes pragmatic trade-offs—and those trade-offs are what make it convenient and dependable for the long run.

## 2. Markdown by Default, HTML / Web Components When Needed

Traditionally, documentation tools introduced custom syntaxes and compilers because writing raw HTML or Web Components by hand felt verbose.

Today, however, writing and updating documentation is increasingly handled by **AI**. When AI generates or edits the markup, writing standard HTML or Web Components directly is no burden at all. There is no need for a custom template language when the browser already understands HTML natively.

- **Markdown by default**: Headings, paragraphs, lists, code blocks, tables, and Admonitions stay clean and readable in Markdown
- **HTML / Web Components when needed**: Tabs, cards, step lists, collapsible sections, custom layouts, or interactive widgets are written directly as standard HTML or Web Components (`<nd-tabs>`, `<nd-card-grid>`, etc.)
- The built-in `components.js` script loads only on pages that use `<nd-*>` elements, and team-specific interactive components take just a single vanilla JS file in `static/` (see [Custom Web Components Guide](./02-custom-components.md))

## 3. True Zero Dependencies Across All Three Layers

Rather than hiding dependencies behind pre-bundled scripts or external CDNs, `independoc` keeps external package dependencies at **0** across every layer:

- **Build time**: Only Node.js 22+ standard modules (`node:fs`, `node:path`, `node:util`, `node:child_process`).
- **Development & testing**: `node:http` + `fs.watch` + SSE dev server and automated tests using `node --test`. `devDependencies` is also **0**.
- **Browser delivery**: No external fonts, no external CDNs, and no external JS frameworks. Static HTML and CSS deliver readable pages and navigation on their own.

## 4. Progressive Enhancement Without JavaScript

- **Content, headings, ToC, syntax highlighting, Admonitions, breadcrumbs, and tag lists**: All rendered to static HTML at build time.
- **Sidebar categories & language/version switchers**: Built on native `<details>` / `<summary>` and standard `<a href>` links.
- **Mobile navigation drawer**: Implemented with a hidden checkbox, `<label>`, and CSS so small viewports remain fully navigable even with JavaScript disabled.

## 5. Build & Dev Server Safeguards

- **Source protection**: Refuses builds if `outDir` overlaps the project root, any locale/version `docsDir`, `staticDir`, or the config file (including symlinked real paths).
- **Output collision checks**: Validates a unified output manifest before writing so duplicate routes or file-vs-directory conflicts fail cleanly.
- **Atomic staging swap**: Writes to a temporary staging directory first and swaps it into place so failed builds never leave a broken `dist/`.
- **Dev server hardening**: Enforces `Host` header validation on loopback binds (DNS rebinding protection), path traversal guards, and sanitized HTTP error responses.
