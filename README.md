# independoc

A static documentation site generator with **zero npm dependencies**. Built on Node.js 22+ standard APIs, Markdown, and standard HTML / Web Components. Publish the generated `dist/` directory on any static host.

[Read the docs](https://independoc.stak.me/en/) · [Try the no-JavaScript preview](https://independoc.stak.me/no-js/en/) · [View on npm](https://www.npmjs.com/package/independoc)

## Why independoc?

- **Zero dependencies.** Both `dependencies` and `devDependencies` are empty. The generator, preview server, and test suite rely only on Node.js standard APIs and browser standards, so a site that goes months between edits can still be rebuilt without upgrading a toolchain first.
- **Markdown by default, HTML and Web Components when needed.** Write ordinary Markdown for most pages. When a page needs custom layout or interactive UI, write standard HTML or Web Components directly—giving both human authors and coding assistants browser standards instead of a separate template language.
- **Static HTML first.** Article content, tables of contents, callouts, and syntax highlighting are rendered at build time. The built-in Web Components script loads only on pages that use custom elements, and pages remain readable even with JavaScript disabled.

````markdown
:::tip[Preview your changes]
Save a Markdown file to refresh the local preview.
:::

<nd-tabs group-id="package-manager">
  <nd-tab label="npm">
    ```sh
    npm install --save-dev independoc
    ```
  </nd-tab>
  <nd-tab label="pnpm">
    ```sh
    pnpm add --save-dev independoc
    ```
  </nd-tab>
</nd-tabs>
````

See [Markdown support](https://independoc.stak.me/en/guides/markdown/) and [built-in components](https://independoc.stak.me/en/guides/components/) for more examples.

## Quick start

Requires **Node.js 22.0.0 or later**.

```sh
npx independoc init my-docs
cd my-docs
npx independoc serve
```

Open [localhost:3000](http://localhost:3000/), edit `docs/index.md`, and save. The preview reloads automatically. Stop the server with Ctrl+C, then validate links and build the site:

```sh
npx independoc check
npx independoc build --strict-links
```

To pin the generator in an existing project, run `npm install --save-dev --save-exact independoc`.

## What's included

- **Navigation & structure.** Folders, numeric prefixes, frontmatter, and `_category.json` drive the sidebar and previous/next links. Supports breadcrumbs, edit links, and last-updated dates.
- **Local search.** Press Cmd+K or Ctrl+K to search a build-time index with CJK support, `tag:` filters, and a sharded mode for large sites.
- **Code examples.** Build-time syntax highlighting, line highlights, line numbers, diffs, and copy buttons, with responsive light and dark themes.
- **Link checking.** Validate internal links and heading anchors without writing files, or compare against a saved link manifest to catch removed public URLs.
- **Languages & versions.** Build translations and version snapshots together, with per-locale search indexes and links between corresponding pages.
- **SEO & LLM outputs.** Generate tag pages, canonical URLs, Open Graph metadata, `sitemap.xml`, `llms.txt`, and `llms-full.txt`.

The [documentation site](https://independoc.stak.me/en/) is built with independoc. It is also available in [Japanese](https://independoc.stak.me/) and [Chinese](https://independoc.stak.me/zh/).

## CLI

```text
independoc init [dir]
independoc serve [-p 3000] [--host 127.0.0.1] [-d docs] [-o dist]
independoc check [-c config] [-d docs] [--against file]
independoc build [-c config] [-d docs] [-o dist] [-b /base/] [--site-url https://example.com] [--strict-links] [--write-link-manifest file]
independoc version <name>
```

Run `npx independoc --help` for all options. See the [CLI & API reference](https://independoc.stak.me/en/reference/cli-and-api/), [configuration reference](https://independoc.stak.me/en/reference/configuration/), and [deployment guide](https://independoc.stak.me/en/guides/deployment/).

## Working from a clone

You can run these commands immediately after cloning the repository. No install step is required.

```sh
npm run build
npm run serve
npm run check
npm test
npm run screenshots
```

The screenshot command requires Chrome or Chromium. Open `screenshots/index.html` to review the results. For maintainer release steps, see [RELEASING.md](https://github.com/stakme/independoc/blob/main/RELEASING.md).

## License

[MIT](https://github.com/stakme/independoc/blob/main/LICENSE)
