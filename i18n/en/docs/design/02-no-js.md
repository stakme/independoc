---
title: No-JS Behavior
sidebar_position: 2
description: How independoc works without JavaScript, pure-CSS component fallbacks, and the zero-script /no-js/ live preview
tags: [architecture, no-js]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/en/docs/design/02-no-js.md
---

# No-JS Behavior

`independoc` follows progressive enhancement. Page content, navigation, syntax highlighting, table of contents, and callouts are emitted as static HTML and CSS at build time so the documentation stays readable even when JavaScript is disabled.

## Live Preview (`/no-js/` Mirror)

Open any card below to inspect the live `/no-js/` build of these exact pages—served with **0 `.js` files, 0 `<script>` tags, and `Content-Security-Policy: script-src 'none'`**.

<nd-card-grid cols="2">
  <nd-card title="Home (No-JS)" href="https://independoc.stak.me/no-js/en/">
    Inspect sidebar disclosure groups, the language switcher, automatic OS dark mode, and standard reading layout.
  </nd-card>
  <nd-card title="Built-in Components (No-JS)" href="https://independoc.stak.me/no-js/en/guides/components/">
    See how `<nd-tabs>`, `<nd-callout>`, `<nd-details>`, `<nd-steps>`, and `<nd-file-tree>` render without `components.js`.
  </nd-card>
  <nd-card title="Custom Web Components (No-JS)" href="https://independoc.stak.me/no-js/en/guides/custom-components/">
    See the static fallback HTML inside `<hello-counter>` remain visible when custom element scripts are absent.
  </nd-card>
  <nd-card title="Markdown Support (No-JS)" href="https://independoc.stak.me/no-js/en/guides/markdown/">
    Verify build-time syntax highlighting, tables, `:::` Admonitions, and native HTML `<details>` without JS.
  </nd-card>
</nd-card-grid>

## Pure HTML / CSS vs. Progressive JS Enhancement

| Feature | Without JavaScript (HTML / CSS only) | Enhanced with JavaScript |
|---|---|---|
| Content, headings, ToC, breadcrumbs, tags | Pre-rendered static HTML at build time (ToC `#anchor` jumps work natively) | Active ToC heading tracking via `IntersectionObserver` |
| Sidebar categories & language/version switchers | Native `<details>` / `<summary>` and `<a href>` navigation links | Click-outside and `Esc` dismissal for open switcher menus |
| Mobile navigation drawer | Hidden `<input type="checkbox">`, `<label>`, and CSS transitions | `Esc` key dismissal |
| Dark mode | Follows OS preference via `@media (prefers-color-scheme: dark)` | Manual header toggle persisted in `localStorage` |
| Syntax highlighting & Admonitions | Build-time tokenizer spans and bundled CSS | Copy button in code block headers |
| Built-in `<nd-*>` components | `<nd-badge>`, `<nd-card-grid>`, `<nd-steps>`, and `<nd-file-tree>` look identical; `<nd-tab>`, `<nd-callout>`, and `<nd-details>` stack cleanly with CSS `attr(...)` titles | Interactive tab switching, `group-id` sync, and `<nd-details>` toggle |
| Custom Web Components | Displays static fallback markup placed inside the element | Upgrades to interactive Custom Elements via `customScripts` |
| Local full-text search | Search button is hidden via `<noscript>` / `data-no-js="true"` so no dead controls appear | `⌘K` / `Ctrl+K` modal `<dialog>` search |
