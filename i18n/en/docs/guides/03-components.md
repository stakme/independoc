---
title: Built-in Components
sidebar_position: 3
description: Reference and live samples for independoc built-in Web Components (<nd-tabs>, <nd-callout>, <nd-badge>, <nd-details>, <nd-card-grid>, <nd-steps>, <nd-file-tree>)
tags: [web-components, components]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/en/docs/guides/03-components.md
---

# Built-in Components

This page documents the built-in Web Components (`<nd-*>`) provided by `independoc`, along with live rendering samples. For standard Markdown syntax, admonitions, and syntax highlighting internals, see [Markdown Support](./02-markdown.md).

## How Built-in Components Work

Instead of introducing custom template syntax, `independoc` lets you place standard HTML Custom Elements (`<nd-*>`) directly inside Markdown files.

- **Conditional script loading**: The built-in `assets/components.js` script is only included on pages that actually contain at least one `<nd-*>` element. Plain Markdown pages do not load it.
- **Bundled styling in `assets/theme.css`**: Component styles are served from the bundled `assets/theme.css` (with automatic light and dark mode support and zero external CDN requests).
- **Nested Markdown parsing**: Multi-line custom element blocks (where the opening tag is on its own line) automatically dedent their inner content and parse full block Markdown (code blocks, lists, links, etc.). Single-line custom elements parse inline Markdown.

### Component Overview

| Component | Purpose | Key Attributes | Without JavaScript |
|---|---|---|---|
| `<nd-tabs>` / `<nd-tab>` | Tabbed panels | `group-id` / `label`, `value`, `default` | Stacks all tab panels vertically with `label` headings (CSS only) |
| `<nd-callout>` | Component-style callout | `type`, `title` | Styled box with `title` heading rendered via CSS `attr(title)` |
| `<nd-badge>` | Inline status badge | `variant` | Identical (CSS only) |
| `<nd-details>` | Collapsible disclosure | `summary`, `open` | Displays `summary` heading and expanded body (CSS only) |
| `<nd-card-grid>` / `<nd-card>` | Responsive card grid | `cols` / `title`, `href` | Identical (static HTML + CSS) |
| `<nd-steps>` | Numbered step list | — | Identical (CSS counters only) |
| `<nd-file-tree>` | Directory tree display | — | Identical (falls back cleanly to standard list) |

To see how this exact page renders without any JavaScript, open the [No-JS Live Preview (Built-in Components)](https://independoc.stak.me/no-js/en/guides/components/).

## Tabs (`<nd-tabs>` / `<nd-tab>`)

Standard Markdown (code blocks, lists, links) can be nested inside `<nd-tabs>` and `<nd-tab>`.

- `<nd-tabs group-id="...">`: Synchronizes tab selection across instances and pages using `localStorage` (`nd-tab:<group-id>`).
- `<nd-tab label="..." value="..." default>`: `label` sets the tab button text, `value` sets the sync key (defaults to `label`), and `default` marks the initially active tab.
- Supports keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`) and displays left/right scroll buttons (`‹` / `›`) automatically when tabs overflow horizontally.

````markdown
<nd-tabs group-id="lang">
  <nd-tab label="JavaScript" value="javascript" default>
    ```js title="build.mjs" showLineNumbers
    import { buildSite } from 'independoc';

    const result = await buildSite({
      cwd: process.cwd(),
      overrides: { onBrokenLinks: 'error' },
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
````

**Rendered result:**

<nd-tabs group-id="lang">
  <nd-tab label="JavaScript" value="javascript" default>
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

## Callout (`<nd-callout>`)

Component-style callout usable anywhere HTML or Web Components are preferred.

- `type`: `note` (default), `tip`, `info`, `warning`, `caution`, or `danger`
- `title`: Heading text (defaults to English labels such as `Note` or `Tip`)

If you want static `<aside>` HTML at build time with localized default labels and zero JavaScript, use [`:::` Admonitions](./02-markdown.md#admonitions-callouts) in Markdown instead.

```markdown
<nd-callout type="info" title="Conditional script loading">
  The built-in `components.js` script is loaded only on pages that contain `<nd-*>` elements. Plain text pages do not load it.
</nd-callout>
```

**Rendered result:**

<nd-callout type="info" title="Conditional script loading">
  The built-in `components.js` script is loaded only on pages that contain `<nd-*>` elements. Plain text pages do not load it.
</nd-callout>

## Inline Badges (`<nd-badge>`)

Inline status badges styled purely with CSS.

- `variant`: omit for default, or set `success`, `warn`, or `danger`

```markdown
<nd-badge>Default</nd-badge>
<nd-badge variant="success">Stable</nd-badge>
<nd-badge variant="warn">Experimental</nd-badge>
<nd-badge variant="danger">Breaking</nd-badge>
```

**Rendered result:**

<nd-badge>Default</nd-badge> <nd-badge variant="success">Stable</nd-badge> <nd-badge variant="warn">Experimental</nd-badge> <nd-badge variant="danger">Breaking</nd-badge>

## Collapsible Details (`<nd-details>`)

Wrapper element that renders a native HTML `<details>` / `<summary>` disclosure.

- `summary`: Disclosure label (defaults to `"Details"`)
- `open`: Boolean attribute to expand the panel by default

Nested `<nd-tabs>` and code blocks inside `<nd-details>` work normally and preserve group synchronization. Native HTML `<details><summary>...</summary></details>` also works directly without JS.

```markdown
<nd-details summary="Click to expand details">
  Renders as a native HTML `<details>` element. Nested `<nd-tabs>` preserve group synchronization.
</nd-details>
```

**Rendered result:**

<nd-details summary="Click to expand details">
  Renders as a native HTML `<details>` element. Nested `<nd-tabs>` preserve group synchronization.
</nd-details>

## Card Grids (`<nd-card-grid>` / `<nd-card>`)

Grid layout component for linked or static cards. Titles and links are expanded at build time and laid out with CSS Grid (no client JavaScript required).

- `<nd-card-grid cols="...">`: Accepts `2`, `3`, or `4`, or omit for `auto-fit`.
- `<nd-card title="..." href="...">`: `href` resolves relative Markdown paths (such as `./02-markdown.md`) at build time, participates in `independoc check`, and strips dangerous schemes such as `javascript:`.

```markdown
<nd-card-grid cols="2">
  <nd-card title="Markdown Support" href="./02-markdown.md">
    Supported Markdown syntax, build-time syntax highlighting, and CSS internals.
  </nd-card>
  <nd-card title="Configuration Reference" href="../reference/01-configuration.md">
    Reference for `independoc.config.json` and Frontmatter options.
  </nd-card>
</nd-card-grid>
```

**Rendered result:**

<nd-card-grid cols="2">
  <nd-card title="Markdown Support" href="./02-markdown.md">
    Supported Markdown syntax, build-time syntax highlighting, and CSS internals.
  </nd-card>
  <nd-card title="Configuration Reference" href="../reference/01-configuration.md">
    Reference for `independoc.config.json` and Frontmatter options.
  </nd-card>
</nd-card-grid>

## Step Lists (`<nd-steps>`)

Renders an ordered Markdown list (`1.`, `2.`, ...) as a numbered step-by-step layout with a connecting vertical line using CSS counters (no client JS required).

````markdown
<nd-steps>

1. Initialize a new project.

   ```bash
   npx independoc init ./my-docs
   ```

2. Start the preview server.

   ```bash
   npx independoc serve
   ```

</nd-steps>
````

**Rendered result:**

<nd-steps>

1. Initialize a new project.

   ```bash
   npx independoc init ./my-docs
   ```

2. Start the preview server.

   ```bash
   npx independoc serve
   ```

</nd-steps>

## File Trees (`<nd-file-tree>`)

Renders nested Markdown lists as a monospace directory tree using CSS, remaining readable as standard lists when JavaScript is disabled.

```markdown
<nd-file-tree>
- docs/
  - **index.md** Homepage
  - guides/
    - `_category.json`
    - 01-getting-started.md
  - design/
    - `_category.json`
    - 01-zero-dependency.md
- independoc.config.json
</nd-file-tree>
```

**Rendered result:**

<nd-file-tree>
- docs/
  - **index.md** Homepage
  - guides/
    - `_category.json`
    - 01-getting-started.md
  - design/
    - `_category.json`
    - 01-zero-dependency.md
- independoc.config.json
</nd-file-tree>

## Creating Custom Web Components

To add your own interactive UI beyond the built-in elements, place a vanilla JS Custom Element in `static/` and register it under `customScripts`. See [Custom Web Components Guide](./04-custom-components.md) for a step-by-step example.
