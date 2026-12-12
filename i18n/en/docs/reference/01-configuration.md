---
title: Configuration Reference
sidebar_position: 1
description: Complete reference for independoc.config.json, Frontmatter, and _category.json
tags: [configuration, i18n, seo, versioning]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/en/docs/reference/01-configuration.md
---

# Configuration Reference

Place `independoc.config.json` (or ESM `independoc.config.mjs` / `independoc.config.js`) in your project root and `independoc` loads it automatically.

## Site Configuration (`independoc.config.json`)

```json title="independoc.config.json" showLineNumbers
{
  "title": "independoc",
  "tagline": "Static documentation site generator with zero external dependencies.",
  "docsDir": "docs",
  "staticDir": "static",
  "outDir": "dist",
  "basePath": "/",
  "lang": "en",
  "onBrokenLinks": "error",
  "customCss": "/site-custom.css",
  "customScripts": ["/hello-counter.js"],
  "showLastUpdated": true,
  "nav": [
    { "label": "Guides", "href": "/guides/getting-started/" },
    { "label": "GitHub", "href": "https://github.com/stakme/independoc" }
  ]
}
```

| Key | Type | Default | Description |
|---|---|---|---|
| `title` | `string` | `"Documentation"` | Site title used in the navbar and `<title>` |
| `tagline` | `string` | `""` | Fallback `<meta name="description">` when a page has no `description` |
| `docsDir` | `string` | `"docs"` | Root directory for Markdown documents |
| `staticDir` | `string` | `"static"` | Static asset directory copied verbatim into `outDir` |
| `outDir` | `string` | `"dist"` | Output directory (paths overlapping source/root are rejected) |
| `basePath` | `string` | `"/"` | Base URL prefix for sub-path hosting (e.g. `"/independoc/"`) |
| `lang` | `string` | `"en"` | `<html lang="...">` attribute value |
| `onBrokenLinks` | `"error" \| "warn" \| "ignore"` | `"warn"` | Behavior when broken internal links, anchors, or nav links are detected |
| `includeDrafts` | `boolean` | `false` | Include documents with `draft: true` |
| `search.mode` | `"simple" \| "sharded"` | `"simple"` | Delivery format for the static full-text search index |
| `sidebar.initialState` | `"expanded" \| "collapsed"` | `"expanded"` | Initial state of sidebar categories; `"collapsed"` starts with only top-level categories visible |
| `nav` | `Array<{ label, href }>` | `[]` | Top navbar links |
| `redirects` | `Object<string, string>` | `{}` | Static redirects from old paths to new paths. Generates `basePath`-aware redirect pages and preserves `#fragment` when JavaScript is available. Chains, external URLs, and paths with query strings/fragments are rejected |
| `footer` | `string \| false \| null` | `""` | Optional footer text below article content (off by default; set a string to show, or `""`, `false`, or `null` to disable globally or per locale) |
| `bottomLink` | `{ label, href } \| null` | `null` | Optional link displayed below pagination |
| `customCss` | `string` | `""` | Additional stylesheet path (e.g. under `static/`) |
| `customScripts` | `string[]` | `[]` | ESM script paths for custom Web Components |

## Frontmatter Fields

Specify per-page metadata in a leading `---` block (supports inline `# ...` comments).

```yaml showLineNumbers
---
title: Page Title
sidebar_label: Short Sidebar Label
sidebar_position: 1
description: Summary shown in search results and meta description
slug: /custom-url/
tags: [guide, architecture]
image: /og-image.svg
custom_edit_url: https://github.com/stakme/independoc/edit/main/docs/example.md
draft: false # Exclude from production build when true
sidebar_hidden: false
---
```

Slugs containing `.` or `..` segments, or duplicate routes/output paths (including collisions between `static/` and `docs/` assets), fail the build before writing anything to disk.

## Sidebar Initial State

```json
{
  "sidebar": {
    "initialState": "collapsed"
  }
}
```

The default value of `sidebar.initialState` is `"expanded"`, which opens categories whose `_category.json` has `collapsed: false`. Setting it to `"collapsed"` starts all categories collapsed regardless of individual `_category.json` files, showing only top-level categories initially. Categories containing the current page are not auto-expanded either, allowing readers to open only the sections they need.

## Category Configuration (`_category.json`)

Place `_category.json` inside a subdirectory of `docs/` to customize how that category appears in the sidebar.

```json title="i18n/en/docs/guides/_category.json"
{
  "label": "Guides",
  "position": 1,
  "collapsed": false
}
```

## Reading & Operational UX

```json
{
  "breadcrumbs": true,
  "editBaseUrl": "https://github.com/stakme/independoc/edit/main/docs/",
  "showLastUpdated": true
}
```

| Key | Type | Default | Description |
|---|---|---|---|
| `breadcrumbs` | `boolean` | `true` | Auto-generate breadcrumbs from sidebar hierarchy |
| `editBaseUrl` | `string` | `""` | Base URL for "Edit this page" links (override per page with `custom_edit_url`, or `null` to hide) |
| `showLastUpdated` | `boolean` | `false` | Show last updated date from `git log -1 --format=%cI` (falls back to file `mtime` outside Git) |

The right-hand Table of Contents also highlights the active heading automatically via `IntersectionObserver`.

## Tags

```json
{
  "tags": {
    "enabled": true,
    "baseRoute": "/tags/"
  }
}
```

When pages declare Frontmatter `tags`, tag badges plus `/tags/` and `/tags/<slug>/` pages are statically generated. Tag slugs use `slugify()`, supporting Unicode/CJK tags and merging case variants into a single group. Search supports `tag:<keyword>` filtering in addition to regular keywords.

| Key | Type | Default | Description |
|---|---|---|---|
| `tags.enabled` | `boolean` | `true` | Generate tag pages and tag badges. `tags: false` also disables them |
| `tags.baseRoute` | `string` | `"/tags/"` | Base route for the tag index and individual tag pages |

## Static Full-Text Search

```json
{
  "search": { "mode": "sharded" }
}
```

- **`simple` (default)** — Opening search downloads one `search-index.json` for the current language and version. This suits small sites.
- **`sharded`** — Opening search downloads only `search-manifest.json`. Matching index shards are fetched after typing, then at most 12 document payloads are fetched after ranking. Downloaded data is reused while the same dialog remains open. Search files are generated under each locale and version, so deploy the whole build output.

On eight real documentation pages, the first identifier search transferred about 38 kB with `simple` and about 135 kB with `sharded`. On 10,000 synthetic mixed Japanese/English pages, a rare identifier required about 8.0 MB in 1 request with `simple` versus about 87 kB in 8 requests with `sharded`. A frequent term still required about 695 kB in 16 requests, and a single character about 138 kB in 14 requests; total generated output grew from about 69 MB to about 123 MB.

Small sites can use `simple`. For larger sites, compare transfer size, request count, and hosting capacity with the queries your readers actually use. Shards target 64 KiB uncompressed; a single oversized term shard remains one file. Re-run the measurement with `node scripts/benchmark-search.js` from the repository root.

## SEO & AI Agent Outputs

```json
{
  "siteUrl": "https://stakme.github.io",
  "basePath": "/independoc/",
  "seo": {
    "ogImage": "/og-image.svg",
    "twitterCard": "summary_large_image",
    "sitemap": true
  },
  "llmsTxt": {
    "enabled": true,
    "full": true
  }
}
```

| Key | Description |
|---|---|
| `siteUrl` | `http:` / `https:` origin used to build absolute `canonical`, `og:url`, and `sitemap.xml` URLs |
| `seo.ogImage` | Site-wide Open Graph image (overridable per page via Frontmatter `image`) |
| `seo.twitterCard` | Value of the `twitter:card` meta tag. Defaults to `"summary_large_image"` |
| `seo.sitemap` | Set to `false` to disable `sitemap.xml` generation |
| `llmsTxt.enabled` | Generate `llms.txt` page index |
| `llmsTxt.full` | Also generate `llms-full.txt` concatenated Markdown document |

Collisions between generated files and `static/` files are rejected before writing.

## Internationalization (i18n)

This official site itself is built in three languages: Japanese (`ja`), English (`en`), and Chinese (`zh`).

```json showLineNumbers
{
  "lang": "ja",
  "i18n": {
    "defaultLocale": "ja",
    "locales": ["ja", "en", "zh"],
    "prefixDefaultLocale": false,
    "fallbackToDefault": false,
    "browserLanguageBanner": true,
    "localeConfigs": {
      "ja": {
        "label": "日本語",
        "htmlLang": "ja",
        "docsDir": "docs",
        "title": "independoc",
        "nav": [{ "label": "使い方", "href": "/guides/getting-started/" }]
      },
      "en": {
        "label": "English",
        "htmlLang": "en",
        "docsDir": "i18n/en/docs",
        "title": "independoc",
        "nav": [{ "label": "Guides", "href": "/guides/getting-started/" }]
      },
      "zh": {
        "label": "中文",
        "htmlLang": "zh-CN",
        "docsDir": "i18n/zh/docs",
        "title": "independoc",
        "nav": [{ "label": "使用指南", "href": "/guides/getting-started/" }]
      }
    }
  }
}
```

| Key | Type | Default | Description |
|---|---|---|---|
| `i18n.defaultLocale` | `string` | `lang` | Default locale. Served at `/` when `prefixDefaultLocale` is `false` |
| `i18n.locales` | `string[]` | `[]` | Locales to generate. Must include `defaultLocale` |
| `i18n.prefixDefaultLocale` | `boolean` | `false` | When `true`, also prefixes the default locale with `/<locale>/` and generates a language-detecting redirect page at `/` |
| `i18n.fallbackToDefault` | `boolean` | `true` | Generate missing same-path documents from the default locale with an untranslated banner and `data-fallback-locale` |
| `i18n.browserLanguageBanner` | `boolean` | `false` | Show a one-time banner linking to a translation that matches the browser's preferred language. No banner data is emitted while disabled |
| `i18n.localeConfigs` | `object` | `{}` | Per-locale overrides |

`browserLanguageBanner` does not infer the current page language from page text or `Accept-Language`. It compares `navigator.languages` with the current locale and translation URLs embedded in each HTML page at build time. It never force-redirects or rewrites the URL. Once shown, it is remembered in `localStorage`; manual use of the language switcher also suppresses the banner. If the same page has no translation, the banner is not shown instead of linking to that language's home page.

The following keys are available under `localeConfigs.<locale>`.

| Key | Description |
|---|---|
| `label` | Display name in the language switcher. Defaults to the locale code |
| `htmlLang` | `<html lang="...">` for the locale. Defaults to `lang` for the default locale and to the locale code otherwise |
| `dir` | `"ltr"` or `"rtl"`. Defaults to `"ltr"` |
| `docsDir` | Root of translated Markdown. Defaults to `docsDir` for the default locale and `i18n/<locale>/docs` otherwise |
| `title` / `tagline` | Per-locale site title and description overrides |
| `nav` | Per-locale navigation link override |
| `footer` | Per-locale footer string override. `false` / `null` disables it for that locale |
| `messages` | Overrides for UI strings such as search, copy, and 404 messages |
| `editBaseUrl` | Per-locale override for "Edit this page" links |
| `versionDocsDirs` / `versionEditBaseUrls` | Per-version translation directories and edit-link overrides |

Search indexes are generated per locale (`/search-index.json`, `/en/search-index.json`, `/zh/search-index.json`), along with a language switcher and `hreflang` link tags. Locale codes cannot contain `../` or `/`.

## Documentation Versioning

```json
{
  "versions": {
    "current": { "label": "Next", "path": "next" },
    "latest": "v2",
    "items": [
      { "name": "v2", "label": "v2.x (Latest)", "docsDir": "versioned_docs/v2", "path": "" },
      { "name": "v1", "label": "v1.x", "docsDir": "versioned_docs/v1", "path": "v1", "banner": "unmaintained" }
    ]
  }
}
```

The `latest` version is emitted at `/`, while `current` and older versions are emitted under `/<path>/`. Each version gets its own sidebar, prev/next navigation, and search index, plus a navbar version switcher and version warning banners.

## Bottom Link & Mobile Navigation

```json
{
  "bottomLink": {
    "label": "GitHub — stakme/independoc",
    "href": "https://github.com/stakme/independoc"
  }
}
```

When `bottomLink` is configured, a link is rendered at the bottom of every page after pagination. On viewports 820px wide or narrower, top navbar links automatically move inside the slide-out mobile sidebar menu.
