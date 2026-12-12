# independoc

Build a static documentation site from Markdown with **zero npm dependencies**. All you need is Node.js 22 or later. Publish the generated `dist/` directory on any static host.

[Read the docs](https://independoc.stak.me/en/) · [Try the no-JavaScript preview](https://independoc.stak.me/no-js/en/) · [View on npm](https://www.npmjs.com/package/independoc)

## Quick start

```sh
npx independoc init my-docs
cd my-docs
npx independoc serve
```

Open [localhost:3000](http://localhost:3000/), edit `docs/index.md`, and save. The preview reloads automatically. Stop the server with Ctrl+C, then run these commands from `my-docs/`.

```sh
npx independoc check
npx independoc build --strict-links
```

The first command checks internal links and anchors without writing files. The second builds the site and fails on broken links. To pin the generator in an existing project, run `npm install --save-dev --save-exact independoc`.

## Keep old bookmarks working

Suppose someone links to `/guide/#install` in a blog post. You rename the heading to “Setup” and update every link in your docs. Your internal links pass, but the reader's bookmark loses its place.

**New in 1.2** — Save the page paths and heading IDs when you build a release.

```sh
npx independoc build --strict-links --write-link-manifest public-links.json
```

After a successful deployment, keep that JSON file in Git or as a CI artifact outside `dist/`. Before publishing the next version, compare your changes with the saved file.

```sh
npx independoc check --against public-links.json
```

If the heading disappears, the check exits with an error and prints the old URL.

```text
Error: Missing published links (1):
  - /guide/#install
```

A page can move if you configure a redirect and keep the original ID on the destination page. The check works offline across languages and versions. It excludes drafts, page text, and template IDs. [See the CLI reference](https://independoc.stak.me/en/reference/cli-and-api/).

## Why zero dependencies?

A small documentation site may go months between edits. The goal is to be able to rebuild it without first upgrading a toolchain. The generator, preview server, and test suite use Node.js standard APIs. Both `dependencies` and `devDependencies` are empty.

Write ordinary Markdown for most pages. When a page needs custom behavior, use HTML or Web Components directly. Authors and coding assistants can use the same browser standards without learning a separate template language.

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

## What's included

- **Static HTML.** Article text, tables of contents, callouts, and syntax highlighting are rendered at build time. The Web Components script loads only on pages that use custom elements.
- **Local search.** Press Cmd+K or Ctrl+K to search an index generated at build time. Search supports CJK text, `tag:` filters, and a sharded index for large sites.
- **Navigation.** Folders, numeric prefixes, frontmatter, and `_category.json` drive the sidebar and previous/next links. Pages can include breadcrumbs, edit links, and last-updated dates.
- **Code examples.** Highlight lines, add line numbers, show diffs, and copy code. The responsive layout includes light and dark themes.
- **Languages and versions.** Build translations and version snapshots together, with separate search indexes and links between corresponding pages.
- **Publishing.** Generate tag pages, canonical URLs, Open Graph metadata, `sitemap.xml`, `llms.txt`, and `llms-full.txt`.

The [documentation site](https://independoc.stak.me/en/) is built with independoc. It's also available in [Japanese](https://independoc.stak.me/) and [Chinese](https://independoc.stak.me/zh/).

## CLI

```text
independoc init [dir]
independoc serve [-p 3000] [--host 127.0.0.1] [-d docs] [-o dist]
independoc check [-c config] [-d docs] [--against file]
independoc build [-c config] [-d docs] [-o dist] [-b /base/] [--site-url https://example.com] [--strict-links] [--write-link-manifest file]
independoc version <name>
```

Run `npx independoc --help` for all options. See the [configuration reference](https://independoc.stak.me/en/reference/configuration/) and [deployment guide](https://independoc.stak.me/en/guides/deployment/).

## Working from a clone

You can run these commands immediately after cloning the repository. No install step is required.

```sh
npm run build
npm run serve
npm run check
npm test
npm run screenshots
```

The screenshot command requires Chrome or Chromium. Open `screenshots/index.html` to review the results. The Node.js 22 CI job also uploads them as the `responsive-screenshots` artifact.

## Releases

Maintainers publish to [npm](https://www.npmjs.com/package/independoc) manually and verify the published version and commit before announcing a [GitHub Release](https://github.com/stakme/independoc/releases). The release workflow only verifies npm. To see the current stable version, run `npm view independoc@latest version`. See the [release checklist](https://github.com/stakme/independoc/blob/main/RELEASING.md).

## License

[MIT](https://github.com/stakme/independoc/blob/main/LICENSE)
