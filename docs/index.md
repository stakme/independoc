---
title: nulldepdoc
description: 完全ゼロ依存で動作する Node.js 標準 API + Web Components 製の静的ドキュメントサイト生成基盤
---

# nulldepdoc

<div class="site-hero">
  <span class="site-hero__eyebrow">0 npm dependencies · Node.js 22+ · Web Standards</span>
  <p class="site-hero__title">依存ゼロで動く、Docusaurus ライクなドキュメント基盤</p>
  <p class="site-hero__lead">
    Node.js 標準 API と Web Components だけで動作し、<code>npm install</code> も頻繁な依存更新も不要な静的ドキュメントサイト生成基盤です。
  </p>
  <div class="site-hero__actions">
    <a class="site-btn site-btn--primary" href="getting-started/">クイックスタート →</a>
    <a class="site-btn" href="markdown-and-components/">記法・コンポーネントを見る</a>
    <a class="site-btn" href="guides/deployment/">GitHub Pages で公開する</a>
  </div>
</div>

:::tip[このサイト自体が nulldepdoc でビルドされています]
現在閲覧している公式ドキュメントサイト自体が、外部パッケージ 0 件の `nulldepdoc` で生成されています。`⌘K`（または `Ctrl+K`）で日本語対応のローカル全文検索、右上のボタンでダークモード切替を試せます。
:::

## なぜゼロ依存なのか

社内・チーム向けの技術ドキュメントサイトで、1,000 を超える推移依存の更新やサプライチェーン攻撃への追従に時間を奪われる必要はありません。

<site-dep-compare>
  <p><strong>依存パッケージ比較</strong>：nulldepdoc は 0 パッケージ（npm install 不要）、@mdx-js/mdx 単体は約 112〜114 パッケージ、Docusaurus（classic）は 1,000+ パッケージ。</p>
</site-dep-compare>

## 主な特徴

| 機能 | 仕組み | 外部 npm 依存 |
|---|---|---:|
| **Markdown → HTML** | CommonMark コア＋GFM＋Admonitions 自前パーサ | **0** |
| **コンポーネント埋め込み** | 標準 Web Components（`<nd-tabs>`, `<nd-callout>` 等）＋独自要素対応 | **0** |
| **シンタックスハイライト** | ビルド時トークナイザ（クライアント JS 0） | **0** |
| **ローカル全文検索** | ビルド時静的 JSON インデックス＋`<dialog>`＋日本語 2-gram | **0** |
| **ナビゲーション＆レスポンシブ** | 自動サイドバー・目次・前後リンク・JS なしモバイルドロワー | **0** |
| **リンク・アンカー検査** | 内部リンク・見出し/HTML `id`・ナビ設定の整合性チェック | **0** |
| **開発サーバー** | `node:http` + `fs.watch` + SSE 自動リロード + Host 検証 | **0** |

## ドキュメント案内

<div class="site-cards">
  <a class="site-card" href="getting-started/">
    <span class="site-card__title">1. クイックスタート</span>
    <span class="site-card__desc">init / serve / build / check の基本操作とディレクトリ規則</span>
  </a>
  <a class="site-card" href="markdown-and-components/">
    <span class="site-card__title">2. Markdown と Web Components</span>
    <span class="site-card__desc">Admonitions・タブ・コードハイライト・GFM テーブルの書き方</span>
  </a>
  <a class="site-card" href="configuration/">
    <span class="site-card__title">3. 設定リファレンス</span>
    <span class="site-card__desc">nulldepdoc.config.json・Frontmatter・_category.json 一覧</span>
  </a>
  <a class="site-card" href="cli-and-api/">
    <span class="site-card__title">4. CLI と API</span>
    <span class="site-card__desc">全コマンドオプションと Node.js プログラマブル API の利用方法</span>
  </a>
  <a class="site-card" href="guides/custom-components/">
    <span class="site-card__title">5. 独自 Web Components ガイド</span>
    <span class="site-card__desc">React なしでチーム独自の対話 UI を 1 ファイル追加する手順</span>
  </a>
  <a class="site-card" href="guides/deployment/">
    <span class="site-card__title">6. GitHub Pages 公開ガイド</span>
    <span class="site-card__desc">npm install 不要な GitHub Actions ワークフローと公開設定</span>
  </a>
</div>
