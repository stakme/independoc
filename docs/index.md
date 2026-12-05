---
title: independoc
sidebar_label: 概要
description: 外部パッケージ依存なしで動作する静的ドキュメントサイトジェネレータ
tags: [overview, zero-dependency]
---

# independoc

`independoc` は、Node.js 22 以上の標準 API と Web 標準（HTML / CSS / Web Components）のみで動作する静的ドキュメントサイトジェネレータです。`package.json` の `dependencies` と `devDependencies` はどちらも 0 です。

このサイト自体も `independoc` でビルドしており、多言語切替（日本語 / English / 中文）、`⌘K`（`Ctrl+K`）によるローカル全文検索、ダークモード切替、[タグ一覧](/tags/)、[llms.txt](/llms.txt)、および JavaScript を一切含まない [No-JS プレビュー](https://independoc.stak.me/no-js/) を配信しています。

## 設計方針

- **外部パッケージ依存を持たない**: ビルド・開発サーバー・テスト・クライアント配信のすべてを標準機能と自前実装で構成しています。依存パッケージの更新や破壊的変更への追従を減らし、長期間同じ手順でビルドできる状態を維持することが目的です。
- **基本は Markdown、必要時のみ HTML / Web Components**: 日常的な文書は Markdown で記述し、追加のレイアウトや対話 UI が必要な箇所だけ標準の HTML や Web Components をそのまま埋め込みます。AI がドキュメントを記述・編集する場合でも、独自テンプレート構文ではなく標準仕様のまま扱えます。

背景や構成の詳細は [ゼロ依存設計の考え方](./design/01-zero-dependency.md) と [JavaScript なしでの動作](./design/02-no-js.md) を参照してください。

## 主な機能

| 機能 | 概要 |
|---|---|
| Markdown + HTML | CommonMark コア・GFM・Admonitions の自前パーサ、および生 HTML / Web Components の記述 |
| 組み込みコンポーネント | `<nd-tabs>`、`<nd-callout>`、`<nd-card-grid>`、`<nd-steps>`、`<nd-file-tree>`、`<nd-details>`、`<nd-badge>`（該当要素を含むページのみ `components.js` を読み込み） |
| シンタックスハイライト | ビルド時トークナイザによる静的出力、行ハイライト、行番号、diff 表示 |
| 多言語対応（i18n） | ロケール別ビルド、言語切替 UI、`hreflang` 出力、ロケール別検索インデックス |
| ローカル全文検索・タグ | ビルド時静的 JSON インデックス（`simple` / `sharded`）、`<dialog>` 検索 UI、CJK 2-gram、`tag:` 絞り込み、`/tags/` 生成 |
| ナビゲーション・運用補助 | ディレクトリ構成からの自動サイドバー、パンくずリスト、ToC スクロール連動、編集リンク、最終更新日、バージョニング |
| SEO・AI 向け出力 | `sitemap.xml`、canonical / OGP メタタグ、`llms.txt` / `llms-full.txt` の生成 |
| リンク検査・開発サーバー | 内部リンク・見出しアンカー検証と、`node:http` + `fs.watch` + SSE による自動リロード |

## ドキュメント一覧

### 使い方

- [クイックスタート](./guides/01-getting-started.md) — 動作要件、`init` / `serve` / `build` / `check` の使い方、ディレクトリ規則
- [Markdown サポート](./guides/02-markdown.md) — 対応 Markdown 記法、シンタックスハイライトの仕組み（CSS・外部依存）、未対応構文
- [組み込みコンポーネント](./guides/03-components.md) — `<nd-tabs>`、`<nd-callout>`、`<nd-card-grid>` などの組み込み Web Components とサンプル
- [独自 Web Components の作り方](./guides/04-custom-components.md) — バニラ JS でのカスタム要素追加手順と動作例
- [GitHub Pages・静的ホスティングへのデプロイ](./guides/05-deployment.md) — GitHub Actions および各種静的ホスティングでの公開手順

### リファレンス

- [設定リファレンス](./reference/01-configuration.md) — `independoc.config.json`、Frontmatter、多言語・タグ・検索・SEO・バージョニングの設定
- [CLI と API](./reference/02-cli-and-api.md) — コマンド・オプション一覧、バージョンスナップショット、Node.js ESM API

### 設計

- [ゼロ依存設計の考え方](./design/01-zero-dependency.md) — 外部依存を持たない構成とビルド・開発サーバーの仕様
- [JavaScript なしでの動作](./design/02-no-js.md) — JavaScript 無効時の挙動、HTML/CSS フォールバック、実際の [No-JS プレビュー](https://independoc.stak.me/no-js/)
