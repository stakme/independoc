---
title: independoc
description: 依存ゼロ。基本は Markdown、何かあれば HTML / Web Components で書ける静的ドキュメントサイトジェネレータ
tags: [overview, zero-dependency]
---

# independoc

<div class="site-hero">
  <span class="site-hero__eyebrow">0 npm dependencies · Node.js 22+ · Markdown + HTML</span>
  <p class="site-hero__title">依存ゼロで動く、静的ドキュメントサイトジェネレータ</p>
  <p class="site-hero__lead">
    Node.js 標準 API と Web 標準だけで動作します。基本は Markdown、何かあれば標準の HTML や Web Components をそのまま書くだけで、長く運用できるドキュメントサイトが作れます。
  </p>
  <div class="site-hero__actions">
    <a class="site-btn site-btn--primary" href="getting-started/">クイックスタート →</a>
    <a class="site-btn" href="guides/zero-dependency-design/">設計の考え方を読む</a>
    <a class="site-btn" href="markdown-and-components/">記法・HTML / コンポーネント</a>
  </div>
</div>

:::tip[このサイト自体が independoc でビルドされています]
現在閲覧している公式ドキュメントサイト自体が、外部パッケージ 0 件の `independoc` で生成されています。右上の言語スイッチャー（日本語 / English / 中文）、`⌘K`（または `Ctrl+K`）による `tag:` 対応ローカル全文検索、ダークモード切替、パンくずリスト、[タグ一覧](/tags/)、[llms.txt](/llms.txt) を実際に試せます。
:::

## 依存がないことの価値

`independoc` は **`dependencies: 0`・`devDependencies: 0`** の完全ゼロ依存で構成されています。

現代のソフトウェア開発では、ドキュメントサイトのためだけに大量の依存パッケージを抱え、頻繁なバージョンアップや破壊的変更、サプライチェーンリスクに対応し続けることが少なくありません。`independoc` は外部依存を持たず、Node.js 標準 API とブラウザ標準技術だけに絞ってシンプルに割り切っています。その割り切りがあるからこそ、数年後でもそのままビルドでき、最小限の手間で便利に使い続けられます。

## 基本は Markdown、何かあれば HTML

Web Components や HTML を手書きするのは手間がかかるため、ドキュメント向けにさまざまな独自記法や変換の仕組みが考えられてきました。しかし現代では、ドキュメントを書く作業そのものを AI が担う場面が増えています。

AI が書くのであれば、標準の HTML や Web Components をベタで書いても負担になりません。**基本は Markdown で書き、少し凝った表現が必要なら HTML や Web Components をそのまま書く** — それだけで十分実用的です。詳しくは [ゼロ依存設計の考え方](./guides/01-zero-dependency-design.md) をご覧ください。

## 主な特徴

| 機能 | 仕組み | 外部 npm 依存 |
|---|---|---:|
| **Markdown + HTML** | CommonMark コア＋GFM＋Admonitions 自前パーサ＋生 HTML / Web Components | **0** |
| **組み込みコンポーネント** | 標準 Web Components（`<nd-tabs>`, `<nd-card-grid>`, `<nd-steps>`, `<nd-file-tree>` 等）＋独自要素 | **0** |
| **シンタックスハイライト** | ビルド時トークナイザ・行ハイライト・行番号・diff 表示（クライアント JS 0） | **0** |
| **多言語対応（i18n）** | ロケール別ビルド・言語切替 UI・`hreflang`・ロケール別検索インデックス | **0** |
| **ローカル全文検索＆タグ** | ビルド時静的 JSON インデックス・`<dialog>`・CJK 2-gram・`tag:` 検索・`/tags/` 静的生成 | **0** |
| **閲覧・運用 UX** | 自動サイドバー・パンくずリスト・ToC スクロール連動・編集リンク・最終更新日・バージョニング | **0** |
| **SEO / AI エージェント出力** | `sitemap.xml`・canonical / OGP メタタグ・`llms.txt` / `llms-full.txt` 自動生成 | **0** |
| **リンク検査＆開発サーバー** | 内部リンク・アンカー検証と `node:http` + `fs.watch` + SSE 自動リロード | **0** |

## ドキュメント案内

<nd-card-grid cols="2">
  <nd-card title="1. クイックスタート" href="./01-getting-started.md">
    `init` / `serve` / `build` / `check` の基本操作とディレクトリ規則を確認します。
  </nd-card>
  <nd-card title="2. Markdown と HTML / コンポーネント" href="./02-markdown-and-components.md">
    Admonitions・タブ・カード・ステップ・ファイルツリー・生 HTML・コード行ハイライトの書き方。
  </nd-card>
  <nd-card title="3. 設定リファレンス" href="./03-configuration.md">
    `independoc.config.json`・多言語（i18n）・タグ・SEO・バージョニング・Frontmatter 一覧。
  </nd-card>
  <nd-card title="4. CLI と API" href="./04-cli-and-api.md">
    全コマンドオプション・バージョンスナップショット・Node.js プログラマブル API の利用方法。
  </nd-card>
  <nd-card title="5. ゼロ依存設計の考え方" href="./guides/01-zero-dependency-design.md">
    依存を持たない価値と、AI 時代における「基本は Markdown、何かあれば HTML」という発想。
  </nd-card>
  <nd-card title="6. 独自 Web Components ガイド" href="./guides/02-custom-components.md">
    チーム独自の対話 UI をバニラ JS 1 ファイルで追加する手順とライブデモ。
  </nd-card>
</nd-card-grid>
