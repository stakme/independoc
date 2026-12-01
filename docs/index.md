---
title: independoc
description: 完全ゼロ依存で動作する Node.js 標準 API + Web Components 製の静的ドキュメントサイト生成基盤
tags: [overview, zero-dependency]
---

# independoc

<div class="site-hero">
  <span class="site-hero__eyebrow">0 npm dependencies · Node.js 22+ · Web Standards</span>
  <p class="site-hero__title">依存ゼロで動く、静的ドキュメントサイト生成基盤</p>
  <p class="site-hero__lead">
    Node.js 標準 API と Web Components だけで動作し、<code>npm install</code> も頻繁な依存更新も不要な静的ドキュメントサイト生成基盤です。
  </p>
  <div class="site-hero__actions">
    <a class="site-btn site-btn--primary" href="getting-started/">クイックスタート →</a>
    <a class="site-btn" href="markdown-and-components/">記法・コンポーネントを見る</a>
    <a class="site-btn" href="guides/deployment/">GitHub Pages で公開する</a>
  </div>
</div>

:::tip[このサイト自体が independoc でビルドされています]
現在閲覧している公式ドキュメントサイト自体が、外部パッケージ 0 件の `independoc` で生成されています。右上の言語スイッチャー（日本語 / English / 中文）、`⌘K`（または `Ctrl+K`）による `tag:` 対応ローカル全文検索、ダークモード切替、パンくずリスト、[タグ一覧](/tags/)、[llms.txt](/llms.txt) を実際に試せます。
:::

## なぜゼロ依存なのか

`independoc` は **`dependencies: 0`・`devDependencies: 0`** の完全ゼロ依存で構成されています。`npm install` を実行せずにリポジトリを clone するだけですぐにビルド・プレビュー・テストができ、依存パッケージの更新作業やサプライチェーンリスクを最小限に抑えたまま、技術ドキュメントを長期運用できます。

## 主な特徴

| 機能 | 仕組み | 外部 npm 依存 |
|---|---|---:|
| **Markdown → HTML** | CommonMark コア＋GFM＋Admonitions 自前パーサ | **0** |
| **コンポーネント埋め込み** | 標準 Web Components（`<nd-tabs>`, `<nd-card-grid>`, `<nd-steps>`, `<nd-file-tree>` 等）＋独自要素 | **0** |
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
  <nd-card title="2. Markdown と Web Components" href="./02-markdown-and-components.md">
    Admonitions・タブ・カード・ステップ・ファイルツリー・コード行ハイライトの書き方。
  </nd-card>
  <nd-card title="3. 設定リファレンス" href="./03-configuration.md">
    `independoc.config.json`・多言語（i18n）・タグ・SEO・バージョニング・Frontmatter 一覧。
  </nd-card>
  <nd-card title="4. CLI と API" href="./04-cli-and-api.md">
    全コマンドオプション・バージョンスナップショット・Node.js プログラマブル API の利用方法。
  </nd-card>
  <nd-card title="5. 独自 Web Components ガイド" href="./guides/02-custom-components.md">
    React なしでチーム独自の対話 UI を 1 ファイル追加する手順とライブデモ。
  </nd-card>
  <nd-card title="6. GitHub Pages 公開ガイド" href="./guides/03-deployment.md">
    `npm install` 不要な GitHub Actions ワークフローと各種静的ホスティングへの公開手順。
  </nd-card>
</nd-card-grid>
