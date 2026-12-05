---
title: クイックスタート
sidebar_position: 1
description: independoc の動作要件、基本コマンド、ディレクトリ構成と URL ルール
tags: [getting-started, cli]
---

# クイックスタート

**Node.js 22.0.0 以上**（Node.js 22 / 24 LTS 推奨）が必要です。npm 経由（`npx independoc`）またはリポジトリをそのまま実行して、ドキュメントサイトの作成・プレビュー・ビルドを行えます。

## セットアップ手順

1. Node.js のバージョンを確認します。

   ```bash
   node --version
   # v22.x.x 以上
   ```

2. 新しいドキュメントプロジェクトの雛形を作成します。

   ```bash
   npx independoc init ./my-docs
   cd my-docs
   ```

3. 開発サーバーを起動してブラウザで確認します。

   ```bash
   npx independoc serve --port 3000
   ```

4. リンク切れを検証し、静的サイトをビルドします。

   ```bash
   npx independoc check
   npx independoc build --strict-links
   ```

プロジェクトに固定して導入する場合は `npm install -D independoc` を実行します（依存パッケージがないため本体のみ入ります）。`independoc` リポジトリ自体を clone している場合は `npm install` なしで `node ./bin/independoc.js ...` や `npm run serve` / `npm run build` を実行できます。

## 基本コマンド

### 雛形作成（`init`）

ドキュメントプロジェクトの最小構成を作成します。

```bash
npx independoc init ./my-docs
cd my-docs
```

`independoc.config.json`、`docs/index.md`、`docs/01-getting-started.md` が生成されます。リポジトリ自身の公式サイトを扱う場合は、ルートディレクトリで `npm run serve` や `npm run build` を実行してください。

### ローカルプレビュー（`serve`）

ファイル変更監視と SSE（Server-Sent Events）による自動リロード付きの開発サーバーを起動します。

```bash
npx independoc serve --port 3000
```

既定では `127.0.0.1` にバインドし、DNS リバインディング対策として `Host` ヘッダーを検証します。

### 静的ビルド（`build`）

`docs/`（設定に応じて `i18n/`・`versioned_docs/`）の Markdown と `static/` のアセットから `dist/` へ静的サイトを出力します。

```bash
npx independoc build --strict-links
```

出力は一時ステージングディレクトリで生成してから差し替えるため、ビルド失敗時に既存の `dist/` を上書きしません。

### リンク検査（`check`）

ファイルを出力せずに、Markdown 構文・重複ルート・内部リンク・見出しアンカー・ナビリンクを検証します。

```bash
npx independoc check
```

## ディレクトリ構成と URL ルール

`docs/` 内のファイル配置がそのままサイドバー階層と末尾 `/` の URL にマッピングされます。多言語化する場合は `i18n/<locale>/docs/` を追加し、`i18n.locales` と `i18n.localeConfigs` に登録します。

```text
docs/
  index.md                          -> /
  guides/
    _category.json                  # カテゴリ表示名・並び順・初期折りたたみ
    01-getting-started.md           -> /guides/getting-started/
    02-markdown.md                  -> /guides/markdown/
    03-components.md                -> /guides/components/
  reference/
    _category.json
    01-configuration.md             -> /reference/configuration/
    02-cli-and-api.md               -> /reference/cli-and-api/
  design/
    _category.json
    01-zero-dependency.md           -> /design/zero-dependency/
i18n/
  en/docs/                          -> /en/...
  zh/docs/                          -> /zh/...
static/                             # そのままコピーされる静的アセット
independoc.config.json              # サイト設定
```

- **先頭連番の除去**: `01-getting-started.md` の `01-` は並び順として使われ、URL からは除かれます。
- **インデックスページ**: `index.md`（または `README.md`）はそのディレクトリのトップ URL になります。
- **相対 `.md` リンクの変換**: `[設定リファレンス](../reference/01-configuration.md)` のような相対パスリンクは、ビルド時に `basePath` とロケールを考慮した URL に変換されます。
- **下書きの除外**: Frontmatter に `draft: true` を付けたページは通常のビルド・検索インデックス・`llms.txt` から除外されます（`--include-drafts` 指定時のみ対象）。

対応している Markdown 記法やコードハイライトの仕組みは [Markdown サポート](./02-markdown.md)、組み込みの `<nd-*>` コンポーネントは [組み込みコンポーネント](./03-components.md) を参照してください。
