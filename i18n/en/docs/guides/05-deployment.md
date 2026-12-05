---
title: Deploy to GitHub Pages & Static Hosts
sidebar_label: Deployment
sidebar_position: 5
description: GitHub Pages deployment with GitHub Actions and other static hosting setups
tags: [deployment, github-pages, seo]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/en/docs/guides/05-deployment.md
---

# Deploy to GitHub Pages & Static Hosts

`independoc build` outputs static files (`HTML` / `CSS` / `JS` / `JSON` / `XML` / `TXT`) into `dist/`. No server-side Node.js runtime is required; the output can be deployed to static hosting services or standard web servers.

## GitHub Pages (GitHub Actions)

This repository includes a GitHub Pages workflow (`.github/workflows/pages.yml`) that runs without `npm install`.

### 1. Repository Setup (One-Time)

1. Open **Settings → Pages** in your GitHub repository.
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. If you changed Source after merging the workflow, trigger the initial deployment manually from **Actions → Deploy Docs to GitHub Pages → Run workflow** (subsequent pushes to `main` deploy automatically).

GitHub Pages for private repositories requires a GitHub Pro, Team, or Enterprise plan. Public repositories can use GitHub Pages on the free tier.

### 2. Workflow Configuration (`.github/workflows/pages.yml`)

Passing `actions/configure-pages`'s `base_path` output to `--base` and its `origin` output to `--site-url` keeps canonical, sitemap, and `llms.txt` absolute URLs aligned with project pages (`https://<user>.github.io/<repo>/`) and custom domains alike. Setting `fetch-depth: 0` enables per-file Git timestamps when `showLastUpdated: true` is enabled.

```yaml title=".github/workflows/pages.yml" {22-24,33} showLineNumbers
name: Deploy Docs to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: false

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0
      - uses: actions/setup-node@v7
        with:
          node-version: 22
      - run: npm test
      - id: pages
        uses: actions/configure-pages@v6
      - name: Build static docs
        env:
          PAGES_BASE_PATH: ${{ steps.pages.outputs.base_path }}
          PAGES_ORIGIN: ${{ steps.pages.outputs.origin }}
        run: |
          BASE_PATH="${PAGES_BASE_PATH:-/}"
          SITE_URL_ARGS=()
          if [ -n "${PAGES_ORIGIN}" ]; then
            SITE_URL_ARGS+=(--site-url "${PAGES_ORIGIN}")
          fi
          node ./bin/independoc.js build --base "${BASE_PATH}" "${SITE_URL_ARGS[@]}" --strict-links
      - uses: actions/upload-pages-artifact@v5
        with:
          path: dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v5
```

In this repository's own workflow, `scripts/build-pages.js` runs on top of the standard build shown above to also serve a zero-script mirror under `/no-js/` (see [No-JS Behavior](../design/02-no-js.md)).

## Other Static Hosts

When canonical, sitemap, or `llms.txt` absolute URLs must match the public host, pass the deployment origin at build time, for example `--site-url https://docs.example.com`.

### Cloudflare Pages / Netlify

- **Build command**: `node ./bin/independoc.js build --strict-links`
- **Output directory**: `dist`
- **Node.js version**: `22` or newer (no install command needed)

### Nginx / Apache / S3

Serve `dist/` directly from your document root or sub-path. Because every route maps to `<route>/index.html`, no SPA rewrite rules are needed. On Amazon S3, enable Static Website Hosting with `index.html` as the index document and use the website endpoint.

```bash
# Example: host under /docs/ on an internal portal
node ./bin/independoc.js build --base /docs/ --strict-links
```
