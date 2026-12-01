---
title: GitHub Pages・静的ホスティングへのデプロイ
sidebar_position: 3
description: GitHub Actions を使った npm install 不要の GitHub Pages 自動公開と各種静的ホスティング手順
tags: [deployment, github-pages, seo]
---

# GitHub Pages・静的ホスティングへのデプロイ

`independoc build` の生成物（`dist/`）は純粋な静的ファイル（HTML / CSS / JS / JSON / XML / TXT）のみです。サーバーサイドの Node.js 実行環境は不要で、あらゆる静的ホスティングにそのまま配置できます。

## GitHub Pages（GitHub Actions）で自動公開する

このリポジトリには、**`npm install` を一切実行しない** GitHub Pages デプロイ用ワークフロー（`.github/workflows/pages.yml`）が含まれています。

### 1. リポジトリ側の初期設定（1 回のみ）

<nd-steps>

1. GitHub リポジトリの **Settings → Pages** を開きます。
2. **Build and deployment → Source** を **GitHub Actions** に変更します。
3. ワークフローのマージ後に Source を変更した場合は自動起動されないため、**Actions → Deploy Docs to GitHub Pages → Run workflow** で初回デプロイを手動実行します（以降は `main` への push ごとに自動公開されます）。

</nd-steps>

:::note[プライベートリポジトリでの利用について]
GitHub Pages をプライベートリポジトリで公開するには GitHub Pro / Team / Enterprise プランが必要です。公開リポジトリ（Public）であれば無料プランでも利用できます。
:::

### 2. ワークフローの仕組み（`.github/workflows/pages.yml`）

`actions/configure-pages` の出力 `base_path` を `--base`、`origin` を `--site-url` に渡しているため、プロジェクトページ（`https://<user>.github.io/<repo>/`）でもカスタムドメインでも、canonical・sitemap・`llms.txt` の絶対 URL が公開ホストに合います。また、`showLastUpdated: true` で各ファイルの Git 更新日を取得するため `fetch-depth: 0` を指定しています。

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

## その他の静的ホスティング

canonical・sitemap・`llms.txt` の絶対 URL を公開ホストに合わせる場合は、ビルド時に `--site-url https://docs.example.com` のように公開オリジンを渡してください。

<nd-tabs group-id="hosting">
  <nd-tab label="Cloudflare Pages / Netlify" value="static-hosting">
    - **Build command**: `node ./bin/independoc.js build --strict-links`
    - **Output directory**: `dist`
    - **Node.js version**: `22` 以上（依存インストール設定は不要）
  </nd-tab>
  <nd-tab label="社内 Nginx / Apache / S3" value="self-hosted">
    `dist/` をそのままドキュメントルートまたはサブパスへ配置します。全ページが `<route>/index.html` のクリーン URL 構造のため、SPA 用のリライト設定は不要です。S3 で公開する場合は、REST エンドポイントではなく静的ウェブサイトホスティングを有効化したウェブサイトエンドポイントを使用し、インデックスドキュメントに `index.html` を設定してください。

    ```bash
    # 例：社内ポータルの /docs/ 配下へ配置する場合
    node ./bin/independoc.js build --base /docs/ --strict-links
    ```
  </nd-tab>
</nd-tabs>
