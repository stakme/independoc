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

## コードブロックの行装飾

`title` に加えて、行ハイライト・行番号・diff 表示をビルド時の静的 HTML として出力できます。行番号は CSS で描画されるため、コピー時に `code.textContent` へ混入しません。diff 表示でコピーする場合、削除行は除外されます。

````markdown
```js title="src/config.js" {1,3-4} showLineNumbers=10
export const enabled = true;
export const mode = 'dev';
export const retries = 3;
export const timeout = 1000; // [!code highlight]
```
````

- `{1,3-5}`：1 始まりの行番号・範囲をハイライト
- `showLineNumbers` / `showLineNumbers=10`：行番号表示と開始番号
- `// [!code highlight]` / `// [!code ++]` / `// [!code --]`：行末マーカーで装飾（マーカー自体は出力されません）
- `diff`：行頭 `+` / `-` / `@@` を diff 装飾
- `diff-js` / `diff-ts` / `diff-json`：diff 装飾と対象言語のシンタックスハイライトを併用

````markdown
```diff-js
+const current = true;
-const current = false;
```
````

## カードグリッド（`<nd-card-grid>` / `<nd-card>`）

トップページや機能紹介に使えるレスポンシブカードです。`href` は相対 Markdown リンクとしてビルド時に解決され、`javascript:` 等の危険な URL は除去されます。`cols` は `2` / `3` / `4`、省略時は自動フィットです。

<nd-card-grid cols="2">
  <nd-card title="はじめに" href="./01-getting-started.md">
    5 分でゼロ依存ドキュメントサイトを構築します。
  </nd-card>
  <nd-card title="設定リファレンス" href="./03-configuration.md">
    `nulldepdoc.config.json` と Frontmatter の一覧です。
  </nd-card>
</nd-card-grid>

## 手順ステップ（`<nd-steps>`）

番号付きリストを縦ライン付きの手順 UI として描画します。クライアント JS は不要です。

<nd-steps>

1. リポジトリを clone します。

   ```bash
   git clone https://github.com/stakme/nulldepdoc.git
   ```

2. 開発サーバーを起動します。

   ```bash
   npm run serve
   ```

</nd-steps>

## ファイルツリー（`<nd-file-tree>`）

ネストした Markdown リストを、モノスペースのディレクトリ構造表示として描画します。JS が無効でも通常の箇条書きとして読めます。

<nd-file-tree>
- docs/
  - **index.md** トップページ
  - guides/
    - `_category.json`
    - 01-design.md
- nulldepdoc.config.json
</nd-file-tree>
