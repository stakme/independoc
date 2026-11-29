---
title: Markdown と Web Components
sidebar_position: 2
description: 対応している Markdown 記法と、React 不要の Web Components 埋め込みガイド
---

# Markdown と Web Components

`nulldepdoc` は CommonMark コア・GFM 拡張・Admonitions に加え、Web 標準の **Custom Elements** を Markdown 内に直接記述できます。

## Admonitions（コールアウト）

ビルド時に静的 HTML（`<aside>`）へ変換されるため、JavaScript ゼロで動作します。

:::note[補足メモ]
`:::note`, `:::tip`, `:::info`, `:::warning`, `:::caution`, `:::danger` に対応しています。
:::

:::warning[注意事項]
内部リンク切れは `onBrokenLinks: "error"` 設定時にビルドエラーとなります。
:::

## タブコンポーネント（`<nd-tabs>`）

`group-id` 属性を指定すると、ページ内の同名グループのタブ選択が `localStorage` で同期されます。

<nd-tabs group-id="lang">
  <nd-tab label="JavaScript">
    ```js title="example.js"
    import { buildSite } from 'nulldepdoc';

    const result = await buildSite({ cwd: process.cwd() });
    console.log(`Built ${result.pageCount} pages`);
    ```
  </nd-tab>
  <nd-tab label="JSON 設定">
    ```json title="nulldepdoc.config.json"
    {
      "title": "Team Docs",
      "docsDir": "docs",
      "outDir": "dist",
      "onBrokenLinks": "error"
    }
    ```
  </nd-tab>
</nd-tabs>

## その他の組み込み要素

- バッジ：<nd-badge>Zero Dep</nd-badge> <nd-badge variant="success">Stable</nd-badge> <nd-badge variant="warn">Beta</nd-badge>
- 折りたたみ（ネイティブ `<details>` または `<nd-details>`）：

<nd-details summary="クリックして詳細を展開">
  標準の HTML `<details>` 要素に展開されるため、アクセシビリティも標準準拠です。
</nd-details>

## GFM テーブルとタスクリスト

| 機能 | 必要な外部 npm パッケージ | ブラウザ側 JS |
|---|---:|---|
| Markdown → HTML | 0 | 不要 |
| シンタックスハイライト | 0 | 不要（ビルド時生成） |
| タブ・検索・テーマ切替 | 0 | 最小限のバニラ JS |

- [x] Node.js 標準 API のみでビルド
- [x] Web Components による拡張 UI
- [x] 日本語対応ローカル全文検索
