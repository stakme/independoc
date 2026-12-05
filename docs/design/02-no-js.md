---
title: JavaScript なしでの動作
sidebar_position: 2
description: JavaScript 無効環境での挙動、純粋 CSS フォールバック、およびスクリプトを一切含まない /no-js/ ライブプレビュー
tags: [architecture, no-js]
---

# JavaScript なしでの動作

`independoc` はプログレッシブエンハンスメントを採用しています。記事本文・ナビゲーション・シンタックスハイライト・目次・コールアウトはビルド時に静的 HTML / CSS として生成するため、JavaScript が無効なブラウザでもドキュメントをそのまま閲覧できます。

## ライブプレビュー（`/no-js/` ミラー）

以下のカードから、同じドキュメントを **`.js` ファイル 0 本・`<script>` タグ 0 個・`Content-Security-Policy: script-src 'none'`** で配信している `/no-js/` 版をブラウザで直接確認できます。

<nd-card-grid cols="2">
  <nd-card title="トップページ（No-JS）" href="https://independoc.stak.me/no-js/">
    サイドバーの開閉、言語切替メニュー、OS ダークモード連動、基本的な記事表示を確認できます。
  </nd-card>
  <nd-card title="組み込みコンポーネント（No-JS）" href="https://independoc.stak.me/no-js/guides/components/">
    `components.js` 無しで `<nd-tabs>`・`<nd-callout>`・`<nd-details>`・`<nd-steps>` 等がどう描画されるかを確認できます。
  </nd-card>
  <nd-card title="独自 Web Components（No-JS）" href="https://independoc.stak.me/no-js/guides/custom-components/">
    カスタム要素 `<hello-counter>` の内側に書かれたフォールバック HTML がそのまま表示される様子を確認できます。
  </nd-card>
  <nd-card title="Markdown サポート（No-JS）" href="https://independoc.stak.me/no-js/guides/markdown/">
    ビルド時シンタックスハイライト、テーブル、Admonitions（`:::`）、標準 HTML `<details>` の動作を確認できます。
  </nd-card>
</nd-card-grid>

## HTML / CSS のみで動作する機能と JS で拡張される機能

| 機能 | JavaScript なし（HTML / CSS のみ） | JavaScript 有効時の拡張 |
|---|---|---|
| 本文・見出し・ToC・パンくず・タグ | ビルド時に静的 HTML として出力（見出し・ToC アンカー移動も動作） | ToC のスクロール連動ハイライト（`IntersectionObserver`） |
| サイドバー階層・言語／バージョン切替 | 標準の `<details>` / `<summary>` と `<a href>` リンクで開閉・遷移 | メニュー外クリック・`Esc` キーでの自動クローズ |
| モバイル用サイドバードロワー | 非表示チェックボックス + `<label>` + CSS で開閉・背景タップ閉じ | `Esc` キーでのクローズ |
| ダークモード | `@media (prefers-color-scheme: dark)` により OS 設定へ自動追従 | ヘッダーのボタンで手動切替・`localStorage` 保存 |
| シンタックスハイライト・Admonitions | ビルド時トークナイザと CSS で色付け・枠表示を完結 | コードブロック右上のコピーボタン表示とクリップボードコピー |
| 組み込みコンポーネント（`<nd-*>`） | `<nd-badge>`・`<nd-card-grid>`・`<nd-steps>`・`<nd-file-tree>` は同一表示。`<nd-tab>` / `<nd-callout>` / `<nd-details>` は純 CSS（`attr(...)`）で見出し付き展開表示 | タブ切替・グループ同期・`<nd-details>` 開閉トグル |
| 独自 Web Components | カスタム要素内のフォールバック HTML / テキストを表示 | `customScripts` による対話 UI へのアップグレード |
| ローカル全文検索 | `<noscript>` / `data-no-js="true"` で検索ボタンを非表示にし、死にボタンを出さない | `⌘K` / `Ctrl+K` と `<dialog>` による全文検索モーダル |

## `/no-js/` ライブプレビューの仕組み

このサイトの GitHub Pages ビルド（`scripts/build-pages.js`）では、通常のサイトを `dist/` に出力したうえで、同じ Markdown ソースを `--base /no-js/` 相当の設定で `dist/no-js/` にもビルドし、次の処理を行っています。

1. `dist/no-js/` 配下のすべての `.js` / `.mjs` ファイルおよび検索インデックス JSON を削除します。
2. 各 HTML の `<head>` にあるテーマ初期化インライン `<script>` と末尾の `<script type="module">`、`<dialog id="nd-search-dialog">` を除去します。
3. `<html>` に `data-no-js="true"` を付与し、`<meta http-equiv="Content-Security-Policy" content="script-src 'none'">` と `<meta name="robots" content="noindex">` を追加します。
4. 各ページ先頭に、通常版サイトの同じページへ戻る案内バナーを挿入します。

`<noscript>` と `data-no-js="true"` の CSS ルールにより、JS が無い環境では検索ボタン・テーマ手動切替ボタン・コードコピーボタンを非表示にし、操作できない UI が残らないようにしています。
