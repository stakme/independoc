---
title: ゼロ依存設計の考え方
sidebar_position: 1
description: Pure Node.js + Web Components で依存ゼロを貫くアーキテクチャ設計
---

# ゼロ依存設計の考え方

`nulldepdoc` は以下の 3 つの原則に基づいて設計されています。

## 1. サプライチェーン露出をゼロにする

- `dependencies` と `devDependencies` をともに空（0）に保ちます。
- ビルド・テスト・開発サーバーはすべて Node.js 22+ の標準モジュール（`node:fs`, `node:http`, `node:path`, `node:util`, `node:test`）で完結します。

## 2. React / MDX の代わりに Web Components を使う

Markdown 内のコンポーネント埋め込みには、ブラウザ標準の Custom Elements を使います。

- React ランタイムや 100 以上の推移依存を持つ MDX コンパイラが不要になります。
- `components.js` は `<nd-*>` 要素を実際に含むページでのみ `<script type="module">` として読み込まれます。
- チーム固有の対話ウィジェットも、バニラ JS の Web Component 1 ファイルを `static/` に置き `customScripts` に追加するだけで動作します。

## 3. 静的 HTML / CSS ファースト

すべてのドキュメント本文・シンタックスハイライト・目次・サイドバーはビルド時に静的な HTML/CSS として出力されます。JavaScript を無効にしたブラウザでも記事の閲覧とナビゲーションが完結します。
