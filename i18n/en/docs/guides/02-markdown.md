---
title: Markdown Support
sidebar_position: 2
description: Supported Markdown syntax in independoc, how syntax highlighting and CSS work without external dependencies, and differences from full CommonMark/GFM
tags: [markdown, syntax-highlighting]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/en/docs/guides/02-markdown.md
---

# Markdown Support

This page explains how standard Markdown renders in `independoc`, as well as how syntax highlighting and CSS work under the hood without external dependencies.

`independoc` converts Markdown at build time into static HTML using its own built-in parser covering CommonMark core, GFM (tables, strikethrough, task lists), and Admonitions (`:::`). For UI elements such as tabs and cards, see [Built-in Components](./03-components.md).

## Headings, Table of Contents & Anchors

ATX headings from `#` through `######` are supported.

- If a document starts with `# Heading` (H1), that heading is used as the page title heading; otherwise the Frontmatter `title` is automatically inserted as `<h1>`.
- Each heading automatically receives a Unicode-safe slug ID (NFKC-normalized, preserving Japanese and Chinese characters, appending `-1`, `-2`, ... on duplicates) and a `#` anchor link.
- `##` (H2) and `###` (H3) headings automatically populate the right-hand "On this page" table of contents with scroll tracking.

````markdown
# Page Title

## Section Heading

### Subsection
````

## Paragraphs, Line Breaks & Inline Formatting

Blank lines separate paragraphs. Two or more trailing spaces or a trailing `\` creates an explicit line break (`<br>`).

Underscores inside identifiers such as `snake_case_name` or `foo__bar` respect word boundaries and are not converted into emphasis.

````markdown
This is a normal paragraph. Placing `\` at the end of a line\
creates a line break.

You can use **bold**, __bold__, *italic*, _italic_, ***bold italic***, ~~strikethrough~~,
`inline code`, `` `code containing backticks` ``, and backslash escapes (\*literal\*).

Identifiers such as `snake_case_name` or foo_bar_baz are not italicized.
````

**Rendered result:**

This is a normal paragraph. Placing `\` at the end of a line\
creates a line break.

You can use **bold**, __bold__, *italic*, _italic_, ***bold italic***, ~~strikethrough~~,
`inline code`, `` `code containing backticks` ``, and backslash escapes (\*literal\*).

Identifiers such as `snake_case_name` or foo_bar_baz are not italicized.

## Links & Images

- **Relative `.md` links**: Links such as `[Quick Start](./01-getting-started.md)` are rewritten at build time with numeric prefixes stripped and `basePath` / locale prefixes applied. `independoc check` and `onBrokenLinks: "error"` verify internal links and heading anchors.
- **External links**: `http://` and `https://` links automatically receive `target="_blank" rel="noopener noreferrer"`.
- **Autolinks**: HTTP/HTTPS URLs wrapped in angle brackets such as `<https://github.com/stakme/independoc>` render as external links (bare URLs without `<...>` and `<mailto:...>` are not auto-linked).
- **Images**: `![alt](path "title")` renders with `loading="lazy"`. Relative sibling assets inside `docs/` and files under `static/` (such as `/og-image.svg`) are resolved with `basePath`.
- **URL sanitization**: Dangerous schemes such as `javascript:`, `vbscript:`, `data:text/html`, and `data:image/svg+xml` are stripped.

````markdown
- Relative doc link: [Built-in Components](./03-components.md)
- Autolink: <https://github.com/stakme/independoc>
- Image: ![independoc OGP image](/og-image.svg "independoc")
````

**Rendered result:**

- Relative doc link: [Built-in Components](./03-components.md)
- Autolink: <https://github.com/stakme/independoc>
- Image:

![independoc OGP image](/og-image.svg "independoc")

## Lists & Task Lists

Unordered lists (`-`, `*`, `+`), ordered lists (`1.`, `1)`, preserving non-`1` `start` values), nested lists, code blocks inside list items, and GFM task lists (`- [x]` / `- [ ]`) are supported.

````markdown
1. Ordered item 1

   ```bash
   npx independoc check
   ```

2. Ordered item 2
   - Nested bullet A
   - Nested bullet B

- [x] Build and preview using only Node.js standard APIs
- [ ] Optional checklist item (rendered as a disabled checkbox)
````

**Rendered result:**

1. Ordered item 1

   ```bash
   npx independoc check
   ```

2. Ordered item 2
   - Nested bullet A
   - Nested bullet B

- [x] Build and preview using only Node.js standard APIs
- [ ] Optional checklist item (rendered as a disabled checkbox)

## Blockquotes & Horizontal Rules

Blockquotes (`>`, supporting nested Markdown) and horizontal rules (`---`, `***`, `___` -> `<hr>`) are supported.

````markdown
> Blockquotes can contain **formatting** and `inline code`.

---
````

**Rendered result:**

> Blockquotes can contain **formatting** and `inline code`.

---

## Tables (GFM)

Pipe-delimited tables support column alignment (`:---` left, `:---:` center, `---:` right), are automatically wrapped in a horizontally scrollable `.nd-table-wrap` container, and support inline formatting as well as escaped `\|`.

````markdown
| Capability | External Packages | Browser JS |
|:---|---:|:---:|
| Markdown → HTML | 0 | None |
| Syntax highlighting | 0 | None (build-time) |
| Search, theme toggle & copy | 0 | Vanilla JS |
````

**Rendered result:**

| Capability | External Packages | Browser JS |
|:---|---:|:---:|
| Markdown → HTML | 0 | None |
| Syntax highlighting | 0 | None (build-time) |
| Search, theme toggle & copy | 0 | Vanilla JS |

## Admonitions (`:::` Callouts)

`:::` directives compile at build time into static `<aside class="nd-callout nd-callout--<type>">` HTML (no client JavaScript required).

- Six types are supported: `:::note`, `:::tip`, `:::info`, `:::warning`, `:::caution`, and `:::danger`.
- You can specify a custom title with `:::tip[Custom Title]` or `:::tip Custom Title`. If omitted, the locale's default label (`Note`, `Tip`, `Info`, `Warning`, `Caution`, `Danger` in English) is displayed and can be customized via `messages`.
- Admonitions can contain code blocks and lists, and can be nested using four or more colons (`::::`).

````markdown
:::note[Note — Additional context]
Six admonition types are supported: `:::note`, `:::tip`, `:::info`, `:::warning`, `:::caution`, and `:::danger`.
:::

:::tip
If you omit the title, the default label for the current locale is displayed.
:::
````

**Rendered result:**

:::note[Note — Additional context]
Six admonition types are supported: `:::note`, `:::tip`, `:::info`, `:::warning`, `:::caution`, and `:::danger`.
:::

:::tip
If you omit the title, the default label for the current locale is displayed.
:::

:::warning[Warning — Link checking]
Use `onBrokenLinks: "error"` (or `--strict-links`) to fail the build when an internal link or heading anchor is broken.
:::

## Code Blocks & Syntax Highlighting

Fenced code blocks using ```` ``` ```` or `~~~` support the following options on the opening fence line:

- **Language identifier**: e.g. ```` ```js ```` or ```` ```bash ```` enables build-time highlighting.
- **`title="..."`**: Displays a custom label such as a filename in the code header (defaults to the language name).
- **Line range highlights (`{1,3-5}`)**: Highlights 1-based line numbers or ranges.
- **Line numbers (`showLineNumbers` / `showLineNumbers=10`)**: Renders CSS line numbers in the left gutter (`=10` sets the starting number).
- **Line-end markers**: Placing `// [!code highlight]`, `// [!code ++]`, or `// [!code --]` at the end of a line applies highlight, addition, or deletion styling and strips the marker from the output HTML (`#`, `/* ... */`, and `<!-- ... -->` comment styles are also supported).
- **Diff rendering (`diff` / `diff-<lang>`)**: Highlights leading `+`, `-`, and `@@` lines. Suffixing a language such as `diff-js` applies language syntax highlighting alongside diff line decorations.

### Example: Line Numbers, Line Highlights, and Add/Remove Markers

Source markup (with `title`, line numbers, line highlights, plus `// [!code --]` at the end of line 2 and `// [!code ++]` at the end of line 3):

````markdown
```js title="src/example.js" {1,4} showLineNumbers=10
export function greet(name) {
  const oldPrefix = 'Hi';   // Append // [!code --] to style as a deleted line
  const prefix = 'Hello';   // Append // [!code ++] to style as an added line
  return `${prefix}, ${name}!`;
}
```
````

Rendered result:

```js title="src/example.js" {1,4} showLineNumbers=10
export function greet(name) {
  const oldPrefix = 'Hi'; // [!code --]
  const prefix = 'Hello'; // [!code ++]
  return `${prefix}, ${name}!`;
}
```

### Example: `diff` Code Block

````markdown
```diff title="independoc.config.json"
@@ -5,3 +5,4 @@
   "lang": "en",
-  "onBrokenLinks": "warn"
+  "onBrokenLinks": "error",
+  "showLastUpdated": true
```
````

Rendered result:

```diff title="independoc.config.json"
@@ -5,3 +5,4 @@
   "lang": "en",
-  "onBrokenLinks": "warn"
+  "onBrokenLinks": "error",
+  "showLastUpdated": true
```

### How Syntax Highlighting Works (Zero External Dependencies, CSS & Customization)

Here is how code coloring works internally in `independoc`:

- **Zero external libraries**: `independoc` does not use Prism, highlight.js, Shiki, or any external npm package or CDN. It uses its own built-in, zero-dependency regex tokenizer (`src/highlight.js`) implemented with standard JavaScript sticky (`y`) regular expressions.
- **Build-time static HTML generation**: During build or dev-server rendering, supported code blocks are tokenized into static `<span class="hl-*">` elements inside `<pre><code>` (for example, `<span class="hl-kw">export</span>`). No syntax-highlighting JavaScript runs in the browser (only the copy button uses `assets/site.js`).
- **CSS comes from the bundled `assets/theme.css`**: No stylesheets are fetched from external CDNs. Every build outputs `assets/theme.css`, which styles `.hl-*` classes using CSS custom properties (`--hl-*`) for both light mode and dark mode (`:root[data-theme="dark"]` and `@media (prefers-color-scheme: dark)`).

Token classes and CSS custom properties are listed below. You can override them by setting `customCss` in `independoc.config.json`.

| Token / Decoration | CSS Class | CSS Custom Property | Typical Targets |
|---|---|---|---|
| Keyword | `.hl-kw` | `--hl-kw` | Language keywords, CSS `@` rules, Markdown headings |
| String | `.hl-str` | `--hl-str` | String literals, Markdown inline code |
| Number | `.hl-num` | `--hl-num` | Numeric literals, CSS hex colors and units |
| Comment | `.hl-com` | `--hl-com` | Line comments, block comments, HTML comments |
| Function / Flag | `.hl-fn` | `--hl-fn` | Function calls, CLI `--option` flags |
| Tag | `.hl-tag` | `--hl-tag` | HTML / XML / Custom Element tags |
| Attribute / Key | `.hl-attr` | `--hl-attr` | HTML attributes, JSON / YAML keys, CSS properties, shell variables |
| Diff / Line states | `.hl-add` / `.hl-del` / `.hl-meta` / `.nd-code__line--*` | — | Diff `+` / `-` / `@@` markers, `[!code ...]` lines, `{1,3-5}` highlights |

```css title="static/site-custom.css"
:root {
  --hl-kw: #6d28d9;
  --hl-str: #047857;
  --nd-code-bg: #f8fafc;
}
```

#### Supported Languages & Fallback Behavior

- **JavaScript / TypeScript**: `js`, `mjs`, `cjs`, `javascript`, `ts`, `mts`, `typescript`, `jsx`, `tsx`
- **JSON**: `json`, `jsonc`
- **Shell**: `bash`, `sh`, `shell`, `zsh`
- **HTML / XML / SVG**: `html`, `xml`, `svg`
- **CSS**: `css`
- **Go**: `go`, `golang`
- **Rust**: `rust`, `rs`
- **Python**: `py`, `python`
- **YAML**: `yml`, `yaml`
- **Markdown**: `md`, `markdown`
- **Diff**: `diff`, `diff-<lang>` (e.g. `diff-js`, `diff-json`)

When a language is omitted or not in this list, `independoc` does not fail or fetch anything externally: it safely HTML-escapes the code and renders it in the standard monospace code frame with a header and copy button. Because it uses a lightweight regex tokenizer rather than a full AST or TextMate grammar, it focuses on common token types in exchange for zero dependencies and fast builds.

#### Line Numbers & Copy Button Behavior

- Line numbers from `showLineNumbers` are rendered using CSS `::before` (`content: attr(data-line)`, `user-select: none`), so they are never included when selecting or copying text.
- In `diff` / `diff-<lang>` blocks and blocks with `// [!code --]`, copying automatically omits deleted lines (`.nd-code__line--del`), `@@` hunk headers (`.nd-code__line--meta`), and leading `+` / `-` prefixes (`.nd-code__diff-prefix`).

## Raw HTML & Built-in Components

Standard HTML elements such as `<kbd>`, `<details>`, `<table>`, and HTML comments (`<!-- ... -->`) can be written directly inside Markdown. Nested Markdown inside `<details>` blocks is also parsed.

```markdown
Press <kbd>⌘K</kbd> or <kbd>Ctrl+K</kbd> to open local search.

<details>
<summary>Native HTML details also work</summary>

Standard **Markdown** and code blocks work inside `<details>`.

</details>
```

**Rendered result:**

Press <kbd>⌘K</kbd> or <kbd>Ctrl+K</kbd> to open local search.

<details>
<summary>Native HTML details also work</summary>

Standard **Markdown** and code blocks work inside `<details>`.

</details>

For built-in Web Components (`<nd-tabs>`, `<nd-callout>`, `<nd-card-grid>`, `<nd-steps>`, `<nd-file-tree>`, `<nd-details>`, `<nd-badge>`), see [Built-in Components](./03-components.md).

## Differences from Full CommonMark / GFM & Unsupported Syntax

Because `independoc` keeps its parser focused and dependency-free for documentation authoring, the following constructs behave differently or are not implemented:

| Syntax | Typical Markdown Behavior | Behavior in `independoc` | Alternative |
|---|---|---|---|
| 4-space indented code blocks | Parsed as code block | Parsed as a regular paragraph | Use fenced code blocks (```` ``` ```` or `~~~`) |
| Setext headings (`===` / `---` underlines) | Parsed as heading | Not treated as headings (`---` renders as `<hr>`) | Use ATX headings (`#`–`######`) |
| Reference-style links (`[text][id]`, `[id]: url`) | Parsed as link | Left as plain text | Use inline links `[text](url)` |
| Bare URLs without `<...>` (`https://example.com`) | Auto-linked in some GFM parsers | Left as plain text | Wrap as `<https://example.com>` or `[label](url)` |
| Footnotes (`[^1]`) | Parsed as footnote | Left as plain text | Use inline notes, Admonitions, or `<details>` |
| LaTeX math (`$...$` / `$$...$$`) | Rendered as math in some tools | Left as plain text | Load a client script via `customScripts` if needed |
