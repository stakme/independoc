---
title: クイックスタート
sidebar_position: 1
description: nulldepdoc を使って依存ゼロのドキュメントサイトを立ち上げる最短手順
tags: [getting-started, cli]
---

# クイックスタート

**Node.js 22.0.0 以上**（Node.js 22 / 24 LTS 推奨）があれば、`npm install` なしでそのままドキュメントサイトを構築・プレビューできます。

## 最短セットアップ手順

<nd-steps>

1. Node.js のバージョンを確認します。

   ```bash
   node --version
   # v22.x.x 以上であること
   ```

2. 新しいドキュメントプロジェクトの雛形を作成します。

   ```bash
   node ./bin/nulldepdoc.js init ./my-docs
   cd my-docs
   ```

3. 開発サーバーを起動し、ブラウザでプレビューします。

   ```bash
   node ../bin/nulldepdoc.js serve --port 3000
   ```

4. リンク切れを検証して静的サイトをビルドします。

   ```bash
   node ../bin/nulldepdoc.js check
   node ../bin/nulldepdoc.js build --strict-links
   ```

</nd-steps>

## 基本ワークフロー詳細

<nd-tabs group-id="workflow">
  <nd-tab label="新規作成（init）" value="init">
    新しいドキュメントディレクトリの雛形を数秒で生成します。

    ```bash
    node ./bin/nulldepdoc.js init ./my-docs
    cd my-docs
    ```

    `nulldepdoc.config.json`、`docs/index.md`、`docs/01-getting-started.md` が作成されます。リポジトリ自身の公式サイトを扱う場合は、ルートディレクトリで `npm run serve` や `npm run build` を実行してください。
  </nd-tab>
  <nd-tab label="ローカルプレビュー（serve）" value="serve">
    ファイル変更監視と SSE（Server-Sent Events）による自動リロード付きの開発サーバーを起動します。

    ```bash
    # my-docs ディレクトリ内で実行する場合
    node ../bin/nulldepdoc.js serve --port 3000
    ```

    既定では `127.0.0.1` にバインドし、DNS リバインディング対策として `Host` ヘッダー検証も有効です。
  </nd-tab>
  <nd-tab label="静的ビルド（build）" value="build">
    `docs/`（および `i18n/`・`versioned_docs/`）の Markdown と `static/` のアセットから `dist/` へ静的サイトを出力します。

    ```bash
    # my-docs ディレクトリ内で実行する場合
    node ../bin/nulldepdoc.js build --strict-links
    ```

    ビルドは一時ステージングディレクトリで完結してから切り替わるため、失敗時に既存の `dist/` を壊しません。
  </nd-tab>
  <nd-tab label="リンク検査（check）" value="check">
    ファイルを出力せずに Markdown 構文・重複ルート・内部リンク・見出しアンカー・ナビリンクを一括検証します。

    ```bash
    # my-docs ディレクトリ内で実行する場合
    node ../bin/nulldepdoc.js check
    ```
  </nd-tab>
</nd-tabs>

## ディレクトリ構成と URL ルール

`docs/` 内のファイル配置がそのままサイドバー階層とクリーン URL（末尾 `/`）にマッピングされます。多言語化したい場合は `i18n/<locale>/docs/` を追加し、そのロケールを `i18n.locales` と `i18n.localeConfigs` に登録します。

<nd-file-tree>
- docs/
  - **index.md** → `/`
  - 01-getting-started.md → `/getting-started/`
  - 02-markdown-and-components.md → `/markdown-and-components/`
  - 03-configuration.md → `/configuration/`
  - guides/
    - `_category.json` カテゴリ表示名・並び順・初期折りたたみ
    - 01-zero-dependency-design.md → `/guides/zero-dependency-design/`
    - 03-deployment.md → `/guides/deployment/`
- i18n/
  - en/
    - docs/ → `/en/...`
  - zh/
    - docs/ → `/zh/...`
- static/ そのままコピーされる静的アセット
- **nulldepdoc.config.json** サイト設定
</nd-file-tree>

- **先頭連番の自動除去**：`01-getting-started.md` の `01-` は並び順として使われ、URL からは自動的に取り除かれます。
- **インデックスページ**：`index.md`（または `README.md`）はそのディレクトリのトップ URL になります。
- **相対 `.md` リンクの自動変換**：`[設定リファレンス](./03-configuration.md)` のように Markdown ファイル同士を相対パスでリンクすると、ビルド時に `basePath` とロケールを考慮した最終 URL へ自動変換されます。
- **下書きの除外**：Frontmatter に `draft: true` を付けたページは通常のビルド・検索インデックス・`llms.txt` から除外されます（プレビュー時のみ `--include-drafts` で表示可能）。

次は [Markdown と Web Components](./02-markdown-and-components.md) をご覧ください。
