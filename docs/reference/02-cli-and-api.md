---
title: CLI と API
sidebar_position: 2
description: independoc CLI コマンド・オプション一覧と Node.js プログラマブル API
tags: [cli, api, versioning]
---

# CLI と API

`independoc` はコマンドラインツールとしても、Node.js（ESM）のプログラマブル API としても利用できます。

## CLI コマンド一覧

```bash
independoc <command> [options]
```

| コマンド | 説明 |
|---|---|
| `build` | 静的ドキュメントサイト（HTML / CSS / JS / 検索インデックス / `sitemap.xml` / `llms.txt` / `404.html`）を生成 |
| `serve` | ファイル変更監視＋SSE ライブリロード付きのローカルプレビューサーバーを起動 |
| `check` | ファイルを出力せず、Markdown・重複ルート・内部リンク・アンカー・`nav` を検証 |
| `init [dir]` | 最小構成の `independoc.config.json` とサンプル `docs/` を作成 |
| `version <name>` | 現在の `docsDir` を `versioned_docs/<name>/` へスナップショット複製 |

### 主なオプション

| オプション | 既定値 | 説明 |
|---|---|---|
| `-c, --config <path>` | `independoc.config.json` | 設定ファイルのパス |
| `-d, --docs <dir>` | `docs` | 入力 Markdown ディレクトリ |
| `-o, --out <dir>` | `dist` | 出力先ディレクトリ |
| `-b, --base <path>` | `/` | サブパス公開用のベースパス（例：`/independoc/`） |
| `--site-url <url>` | 設定値 | canonical・sitemap・llms URLに使う絶対オリジン |
| `-p, --port <number>` | `3000` | `serve` の待受ポート |
| `--host <address>` | `127.0.0.1` | `serve` のバインドホスト（`::1` 等の IPv6 対応） |
| `--include-drafts` | `false` | `draft: true` のページを含める |
| `--strict-links` | `false` | リンク切れ・アンカー切れをエラー終了にする |
| `--write-link-manifest <file>` | — | ビルド時に公開ページのパスと見出し ID を JSON に保存 |
| `--against <file>` | — | 前回公開した URL を追加検査（`check` 専用） |
| `-v, --version` | — | バージョンを表示 |
| `-h, --help` | — | ヘルプを表示 |

## 公開済みのリンクを検査する

外部の記事から `/guide/#install` へのリンクがある場合、見出しを変更すると、サイト内のリンクがすべて正しくてもその節には移動できなくなります。次の手順で公開前に検出できます。

1. 公開用ビルドで一覧を生成し、公開が成功したら JSON を CI の成果物や Git で保管します。保存先は、ビルドで置き換わる `dist/` の外にします。
2. 次の変更を検査するときは前回の JSON を使います。意図した削除なら、差分を確認して次の公開成功後に基準を更新します。

```bash
independoc build --strict-links --write-link-manifest public-links.json
```

```bash
independoc check --against public-links.json
```

ページが消えると旧 URL を 1 行、見出しだけが消えるとフラグメント付きの旧 URL を表示してエラー終了します。`redirects` がある場合は転送先の本文に同じ ID があれば成功します。

言語・バージョン別のパス、タグページ、転送元を扱い、元の `basePath` は報告時に一度だけ付けます。本文、テンプレートの ID、下書き（`--include-drafts` 指定時も）は保存しません。検査時にはファイルを書き換えず、外部への通信も行いません。

## プログラマブル API（ESM）

独自のビルドスクリプトや CI ツールから直接呼び出せます。

```js title="scripts/build-docs.mjs" {4,8} showLineNumbers
import { buildSite, startDevServer, renderMarkdown } from 'independoc';

// 1. 静的ビルド
const result = await buildSite({
  cwd: process.cwd(),
  overrides: {
    basePath: '/independoc/',
    onBrokenLinks: 'error',
  },
});
console.log(`${result.pageCount} pages built in ${result.durationMs}ms`);

// 2. Markdown 単体レンダリング
const { html, headings, customElements } = renderMarkdown('# こんにちは\n\n<nd-badge>Zero Dep</nd-badge>');
console.log({ headings, customElements, htmlLength: html.length });
```

### エクスポートされている関数

- `buildSite(options)` — 静的サイト生成（`write: false` で検証のみ実行可能）
- `startDevServer(options)` — 開発プレビューサーバー起動（`{ server, url, port, close }` を返却）
- `loadConfig(options)` / `normalizeBasePath(raw)` / `withBasePath(href, basePath)` — 設定・URL ヘルパー
- `parseFrontmatter(source)` — Frontmatter 抽出
- `renderMarkdown(markdown, options)` / `sanitizeUrl(url)` / `slugify(text)` / `parseLineRanges(raw)` — Markdown 変換
- `highlightCode(code, lang)` / `highlightCodeLines(code, lang)` — ビルド時シンタックスハイライト
- `discoverDocs(docsDirAbs, options)` — 文書探索・サイドバー構築
- `buildSearchIndex(pages, options)` / `htmlToPlainText(html)` — 検索インデックス生成
- `checkLinks(params)` / `createLinkResolver(params)` — リンク・アンカー検証
- `normalizeI18nConfig(config)` / `normalizeVersionsConfig(config)` / `createBuildContexts(config)` — 多言語・バージョニング設定解決
- `buildSitemapXml(pages, config)` / `buildLlmsTxt(contextResults, config)` / `buildLlmsFullTxt(contextResults, config)` — SEO・LLM 向け出力

## バージョンスナップショット CLI

```bash
independoc version v1
```

現在の `docsDir` を `versioned_docs/<name>/` へ再帰コピーし、設定ファイルへ登録する JSON 例を表示します。同名ディレクトリが既にある場合と、`../foo` のような不正なバージョン名は安全に拒否します。既存ファイルは上書きしません。
