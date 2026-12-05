---
title: independoc
description: 外部パッケージ依存なしで動作する静的ドキュメントサイトジェネレータ
tags: [overview, zero-dependency]
---

# independoc

`independoc` は、Node.js 22 以上の標準 API と Web 標準（HTML / CSS / Web Components）のみで動作する静的ドキュメントサイトジェネレータです。`package.json` の `dependencies` と `devDependencies` はどちらも 0 です。

このサイト自体も `independoc` でビルドしており、多言語切替（日本語 / English / 中文）、`⌘K`（`Ctrl+K`）によるローカル全文検索、ダークモード切替、[タグ一覧](/tags/)、[llms.txt](/llms.txt) を含みます。

<div id="依存がないことの価値"></div>

<div id="基本は-markdown何かあれば-html"></div>

## 設計方針

- **外部パッケージ依存を持たない**: ビルド・開発サーバー・テスト・クライアント配信のすべてを標準機能と自前実装で構成しています。依存パッケージの更新や破壊的変更への追従を減らし、長期間同じ手順でビルドできる状態を維持することが目的です。
- **基本は Markdown、必要時のみ HTML / Web Components**: 日常的な文書は Markdown で記述し、追加のレイアウトや対話 UI が必要な箇所だけ標準の HTML や Web Components をそのまま埋め込みます。AI がドキュメントを記述・編集する場合でも、独自テンプレート構文ではなく標準仕様のまま扱えます。

背景や構成の詳細は [ゼロ依存設計の考え方](./guides/01-zero-dependency-design.md) を参照してください。

<div id="主な特徴"></div>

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

<div id="ドキュメント案内"></div>

## ドキュメント一覧

- [クイックスタート](./01-getting-started.md) — 動作要件、`init` / `serve` / `build` / `check` の使い方、ディレクトリ規則
- [Markdown 記法とコンポーネントサンプル](./02-markdown-and-components.md) — 対応 Markdown 記法と組み込み Web Components の表示サンプル
- [設定リファレンス](./03-configuration.md) — `independoc.config.json`、Frontmatter、多言語・タグ・検索・SEO・バージョニングの設定
- [CLI と API](./04-cli-and-api.md) — コマンド・オプション一覧、バージョンスナップショット、Node.js ESM API
- [ゼロ依存設計の考え方](./guides/01-zero-dependency-design.md) — 外部依存を持たない構成とビルド・開発サーバーの仕様
- [独自 Web Components の作り方](./guides/02-custom-components.md) — バニラ JS でのカスタム要素追加手順と動作例
- [GitHub Pages・静的ホスティングへのデプロイ](./guides/03-deployment.md) — GitHub Actions および各種静的ホスティングでの公開手順
