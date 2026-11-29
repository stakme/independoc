---
title: nulldepdoc
description: 完全ゼロ依存な静的ドキュメントサイト生成基盤
---

# nulldepdoc

**nulldepdoc** は、外部 npm パッケージを一切使わずに（`dependencies: 0`, `devDependencies: 0`）Docusaurus ライクなドキュメントサイトを生成する静的サイトジェネレータです。

:::tip[No `npm install` Required]
Node.js 22+ さえあれば、依存のインストールなしでビルド・プレビュー・リンク検証・テストまですべて完結します。
:::

## 主な特徴

- **完全ゼロ依存**：サプライチェーン攻撃面と定期的なパッケージ更新の負担を最小化
- **Web Components ファースト**：React / MDX コンパイラの代わりに `<nd-tabs>` や `<nd-callout>` などの標準 Custom Elements を Markdown に埋め込み可能
- **高速な静的出力**：任意の静的ホスティング（GitHub Pages / Cloudflare Pages / S3 / Nginx 等）にそのままデプロイ可能
- **日本語対応ローカル検索**：`⌘K`（または `Ctrl+K`）で外部サービスなしの全文検索

## はじめに

- [クイックスタート](./01-getting-started.md) — 最小手順でドキュメントを公開する
- [Markdown と Web Components](./02-markdown-and-components.md) — 対応記法と組み込みコンポーネント一覧
- [設定リファレンス](./03-configuration.md) — `nulldepdoc.config.json` と CLI オプション
- [ゼロ依存設計の考え方](./guides/01-zero-dependency-design.md) — なぜこの構成なのか
