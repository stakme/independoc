---
title: Markdown と Web Components
sidebar_position: 2
description: 対応している Markdown 記法と、React / MDX なしで使える Web Components 一覧
---

# Markdown と Web Components

`nulldepdoc` は CommonMark コア・GFM 拡張・Docusaurus 風 Admonitions に加え、ブラウザ標準の **Web Components（Custom Elements）** を Markdown 内に直接記述できます。

## Admonitions（コールアウト）

`:::` 記法はビルド時に静的な `<aside>` HTML へ変換されるため、JavaScript ゼロで表示されます。

:::note[Note — 補足情報]
`:::note`, `:::tip`, `:::info`, `:::warning`, `:::caution`, `:::danger` の 6 種類に対応しています。
:::

:::tip[Tip — 実践ヒント]
タイトルを省略すると、種別名（`Note`, `Tip` 等）が自動的に表示されます。
:::

:::warning[Warning — 注意事項]
内部リンクや見出しアンカーが切れている場合、`onBrokenLinks: "error"`（または `--strict-links`）でビルドを止められます。
:::

## タブコンポーネント（`<nd-tabs>`）

`<nd-tabs>` と `<nd-tab>` の中には通常の Markdown（コードブロック・箇条書き・リンク等）をそのままネストできます。`group-id` を指定すると、同じグループ名のタブ選択がページ内・ページ間で `localStorage` に同期されます。

<nd-tabs group-id="lang">
  <nd-tab label="JavaScript">
    ```js title="build.mjs"
    import { buildSite } from 'nulldepdoc';

    const result = await buildSite({
      cwd: process.cwd(),
      overrides: { onBrokenLinks: 'error' },
    });
    console.log(`Built ${result.pageCount} pages in ${result.durationMs}ms`);
    ```
  </nd-tab>
  <nd-tab label="JSON 設定">
    ```json title="nulldepdoc.config.json"
    {
      "title": "Team Docs",
      "docsDir": "docs",
      "outDir": "dist",
      "lang": "ja",
      "onBrokenLinks": "error"
    }
    ```
  </nd-tab>
  <nd-tab label="CLI">
    ```bash
    node ./bin/nulldepdoc.js check
    node ./bin/nulldepdoc.js build --base /team-docs/
    ```
  </nd-tab>
</nd-tabs>

## コールアウト・バッジ・折りたたみ要素

- **インラインバッジ**：<nd-badge>Zero Dep</nd-badge> <nd-badge variant="success">Stable</nd-badge> <nd-badge variant="warn">Experimental</nd-badge> <nd-badge variant="danger">Breaking</nd-badge>
- **コンポーネント形式のコールアウト**：

<nd-callout type="info" title="条件付きスクリプト読み込み">
  組み込みの <code>components.js</code> は、実際に <code>&lt;nd-*&gt;</code> 要素を含むページでのみ読み込まれます。通常のテキストページには一切配信されません。
</nd-callout>

- **折りたたみ（`<nd-details>` または標準 `<details>`）**：

<nd-details summary="クリックして詳細を展開">
  標準の HTML `&lt;details&gt;` 要素に展開されるため、キーボード操作やスクリーンリーダーでも自然に扱えます。内側に `&lt;nd-tabs&gt;` を入れてもグループ同期が維持されます。
</nd-details>

## シンタックスハイライト対応言語

コードフェンス（```` ```lang title="ファイル名" ````）はビルド時に静的な `<span class="hl-*">` へ変換されます（クライアント側 JS 0）。

対応言語：`js` / `ts` / `json` / `bash` / `html` / `css` / `go` / `rust` / `python` / `yaml` / `markdown`

## GFM テーブルとタスクリスト

| 機能 | 必要な外部 npm パッケージ | ブラウザ側 JS |
|---|---:|---|
| Markdown → HTML | 0 | 不要 |
| シンタックスハイライト | 0 | 不要（ビルド時生成） |
| モバイルサイドバー開閉 | 0 | 不要（CSS のみ） |
| タブ・検索・テーマ切替 | 0 | 最小限のバニラ JS |

- [x] Node.js 標準 API のみでビルド・プレビュー・テスト
- [x] 危険な URL スキーム（`javascript:`, `vbscript:`, `data:text/html`）の自動遮断
- [x] 日本語見出しスラッグ生成と 2-gram 対応ローカル全文検索

独自コンポーネントを追加したい場合は [独自 Web Components の作り方](./guides/02-custom-components.md) を参照してください。
