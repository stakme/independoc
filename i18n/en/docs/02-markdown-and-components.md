---
title: Markdown & HTML / Web Components
sidebar_position: 2
description: Supported Markdown syntax, standard HTML, and built-in Web Components
tags: [markdown, web-components, syntax-highlighting]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/en/docs/02-markdown-and-components.md
---

# Markdown & HTML / Web Components

`independoc` follows a straightforward model: **write Markdown by default, and use standard HTML or Web Components whenever you need more**. Alongside CommonMark core syntax, GFM extensions, and Admonitions, you can embed standard HTML elements and browser-native **Web Components (Custom Elements)** directly inside Markdown.

## Admonitions (Callouts)

`:::` directives are rendered to static `<aside>` HTML at build time with zero client JavaScript.

:::note[Note — Additional context]
Six admonition types are supported: `:::note`, `:::tip`, `:::info`, `:::warning`, `:::caution`, and `:::danger`.
:::

:::tip[Tip — Practical hint]
If you omit the custom title, the default label (`Note`, `Tip`, etc.) is used automatically.
:::

:::warning[Warning — Link safety]
Use `onBrokenLinks: "error"` (or `--strict-links`) to fail the build whenever an internal link or heading anchor is broken.
:::

## Tabs (`<nd-tabs>`)

Standard Markdown (code blocks, lists, links) can be nested directly inside `<nd-tabs>` and `<nd-tab>`. Adding `group-id` synchronizes tab selection across instances and pages via `localStorage`.

<nd-tabs group-id="lang">
  <nd-tab label="JavaScript" value="javascript">
    ```js title="build.mjs" showLineNumbers
    import { buildSite } from 'independoc';

    const result = await buildSite({
      cwd: process.cwd(),
      overrides: { onBrokenLinks: 'error' }, // [!code highlight]
    });
    console.log(`Built ${result.pageCount} pages in ${result.durationMs}ms`);
    ```
  </nd-tab>
  <nd-tab label="JSON Config" value="json">
    ```json title="independoc.config.json" showLineNumbers
    {
      "title": "Team Docs",
      "docsDir": "docs",
      "outDir": "dist",
      "lang": "en",
      "onBrokenLinks": "error"
    }
    ```
  </nd-tab>
  <nd-tab label="CLI" value="cli">
    ```bash
    npx independoc check
    npx independoc build --base /team-docs/
    ```
  </nd-tab>
</nd-tabs>

## Callouts, Badges, and Collapsible Details

- **Inline badges**: <nd-badge>Zero Dep</nd-badge> <nd-badge variant="success">Stable</nd-badge> <nd-badge variant="warn">Experimental</nd-badge> <nd-badge variant="danger">Breaking</nd-badge>
- **Component-style callout**:

<nd-callout type="info" title="Conditional script loading">
  The built-in `components.js` bundle is only included on pages that actually contain `<nd-*>` elements. Plain Markdown pages ship zero component script.
</nd-callout>

- **Collapsible details (`<nd-details>` or native `<details>`)**:

<nd-details summary="Click to expand details">
  Expands into a native HTML `<details>` element for accessible keyboard and screen-reader interaction. Nested `<nd-tabs>` keep their group sync intact.
</nd-details>

## Syntax Highlighting & Code Block Line Decorations

Fenced code blocks (```` ```lang title="filename" ````) are highlighted at build time with zero client-side syntax-highlighting JS.

Supported languages: `js` / `ts` / `json` / `bash` / `html` / `css` / `go` / `rust` / `python` / `yaml` / `markdown` / `diff` / `diff-<lang>`

- `{1,3-5}`: Highlight 1-based line numbers or ranges
- `showLineNumbers` / `showLineNumbers=10`: Render CSS-based line numbers (excluded from copy)
- `// [!code highlight]` / `// [!code ++]` / `// [!code --]`: Line-end markers for highlight, addition, or deletion (stripped from rendered output)
- `diff` / `diff-<lang>`: Highlight leading `+`, `-`, and `@@` lines (deleted lines are skipped when copying)

### Live Example: Line Numbers, Line Highlights, and Add/Remove Markers

```js title="src/example.js" {1,4} showLineNumbers=10
export function greet(name) {
  const oldPrefix = 'Hi'; // [!code --]
  const prefix = 'Hello'; // [!code ++]
  return `${prefix}, ${name}!`;
}
```

### Live Example: `diff` Code Block

```diff title="independoc.config.json"
@@ -5,3 +5,4 @@
   "lang": "en",
-  "onBrokenLinks": "warn"
+  "onBrokenLinks": "error",
+  "showLastUpdated": true
```

## Card Grids (`<nd-card-grid>` / `<nd-card>`)

Responsive cards for landing pages and feature overviews. `href` resolves relative Markdown paths at build time and strips dangerous schemes such as `javascript:`. Set `cols` to `2`, `3`, or `4`, or omit for `auto-fit`.

<nd-card-grid cols="2">
  <nd-card title="Quick Start" href="./01-getting-started.md">
    Launch a zero-dependency documentation site in minutes.
  </nd-card>
  <nd-card title="Configuration Reference" href="./03-configuration.md">
    Full reference for `independoc.config.json` and Frontmatter.
  </nd-card>
</nd-card-grid>

## Step Lists (`<nd-steps>`)

Renders an ordered list as a numbered step-by-step timeline using pure CSS (no client JS required).

<nd-steps>

1. Scaffold a new project.

   ```bash
   npx independoc init ./my-docs
   ```

2. Start the preview server.

   ```bash
   npx independoc serve
   ```

</nd-steps>

## File Trees (`<nd-file-tree>`)

Renders nested Markdown lists as a monospace directory tree while remaining readable as standard lists without JS.

<nd-file-tree>
- docs/
  - **index.md** Homepage
  - guides/
    - `_category.json`
    - 01-zero-dependency-design.md
- independoc.config.json
</nd-file-tree>

## GFM Tables & Task Lists

| Capability | External npm Packages | Browser JS |
|---|---:|---|
| Markdown → HTML | 0 | None |
| Syntax highlighting & line decorations | 0 | None (build-time) |
| Mobile drawer & language/version switchers | 0 | None (HTML/CSS) |
| Tabs, search, theme toggle, ToC scroll spy | 0 | Minimal vanilla JS |

- [x] Build, preview, and test using only Node.js standard APIs
- [x] Automatic blocking of dangerous URL schemes (`javascript:`, `vbscript:`, `data:text/html`)
- [x] Unicode heading slugs and CJK 2-gram local full-text search

To add your own interactive components, see [Custom Web Components Guide](./guides/02-custom-components.md).
