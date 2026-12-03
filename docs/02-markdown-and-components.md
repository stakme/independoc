---
title: Markdown と HTML / Web Components
sidebar_position: 2
description: 対応している Markdown 記法と、標準 HTML・組み込み Web Components の使い方
tags: [markdown, web-components, syntax-highlighting]
---

# Markdown と HTML / Web Components

`independoc` の基本は **「普段は Markdown、何かあれば HTML や Web Components をそのまま書く」** というシンプルな構成です。CommonMark コア・GFM 拡張・Admonitions に加え、標準の HTML 要素やブラウザ標準の **Web Components（Custom Elements）** を Markdown 内に直接記述できます。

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
  <nd-tab label="JavaScript" value="javascript">
    ```js title="build.mjs" showLineNumbers
    import { buildSite } from 'independoc';

    const result = await buildSite({
      cwd: process.cwd(),
      overrides: { onBrokenLinks: 'error' }, // [!code highlight]
    });
    console.log(`Built ${result.pageCount} pages in ${result.durationMs}ms`);
    ```
  </nd-tab>
  <nd-tab label="JSON 設定" value="json">
    ```json title="independoc.config.json" showLineNumbers
    {
      "title": "Team Docs",
      "docsDir": "docs",
      "outDir": "dist",
      "lang": "ja",
      "onBrokenLinks": "error"
    }
    ```
  </nd-tab>
  <nd-tab label="CLI" value="cli">
    ```bash
    npx independoc check
    npx independoc build --base /team-docs/
    ```
  </nd-tab>
</nd-tabs>

## コールアウト・バッジ・折りたたみ要素

- **インラインバッジ**：<nd-badge>Zero Dep</nd-badge> <nd-badge variant="success">Stable</nd-badge> <nd-badge variant="warn">Experimental</nd-badge> <nd-badge variant="danger">Breaking</nd-badge>
- **コンポーネント形式のコールアウト**：

<nd-callout type="info" title="条件付きスクリプト読み込み">
  組み込みの `components.js` は、実際に `<nd-*>` 要素を含むページでのみ読み込まれます。通常のテキストページには一切配信されません。
</nd-callout>

- **折りたたみ（`<nd-details>` または標準 `<details>`）**：

<nd-details summary="クリックして詳細を展開">
  標準の HTML `<details>` 要素に展開されるため、キーボード操作やスクリーンリーダーでも自然に扱えます。内側に `<nd-tabs>` を入れてもグループ同期が維持されます。
</nd-details>

## シンタックスハイライトとコードブロック行装飾

コードフェンス（```` ```lang title="ファイル名" ````）はビルド時に静的な HTML へ変換されます（クライアント側 JS 0）。

対応言語：`js` / `ts` / `json` / `bash` / `html` / `css` / `go` / `rust` / `python` / `yaml` / `markdown` / `diff` / `diff-<lang>`

- `{1,3-5}`：1 始まりの行番号・範囲をハイライト
- `showLineNumbers` / `showLineNumbers=10`：CSS による行番号表示（コピー時に行番号は混入しません）
- `// [!code highlight]` / `// [!code ++]` / `// [!code --]`：行末マーカーで強調・追加・削除を装飾（マーカー自体は出力から除去）
- `diff` / `diff-<lang>`：行頭 `+` / `-` / `@@` を diff 装飾（コピー時は削除行を除外）

### ライブ表示例：行番号・行ハイライト・追加/削除マーカー

```js title="src/example.js" {1,4} showLineNumbers=10
export function greet(name) {
  const oldPrefix = 'Hi'; // [!code --]
  const prefix = 'Hello'; // [!code ++]
  return `${prefix}, ${name}!`;
}
```

### ライブ表示例：`diff` コードブロック

```diff title="independoc.config.json"
@@ -5,3 +5,4 @@
   "lang": "ja",
-  "onBrokenLinks": "warn"
+  "onBrokenLinks": "error",
+  "showLastUpdated": true
```

## カードグリッド（`<nd-card-grid>` / `<nd-card>`）

トップページや機能紹介に使えるレスポンシブカードです。`href` は相対 Markdown リンクとしてビルド時に解決され、`javascript:` 等の危険な URL は除去されます。`cols` は `2` / `3` / `4`、省略時は自動フィットです。

<nd-card-grid cols="2">
  <nd-card title="はじめに" href="./01-getting-started.md">
    ゼロ依存ドキュメントサイトを最短手順で構築します。
  </nd-card>
  <nd-card title="設定リファレンス" href="./03-configuration.md">
    `independoc.config.json` と Frontmatter の一覧です。
  </nd-card>
</nd-card-grid>

## 手順ステップ（`<nd-steps>`）

番号付きリストを縦ライン付きの手順 UI として描画します。クライアント JS は不要です。

<nd-steps>

1. プロジェクトの雛形を作成します。

   ```bash
   npx independoc init ./my-docs
   ```

2. 開発サーバーを起動します。

   ```bash
   npx independoc serve
   ```

</nd-steps>

## ファイルツリー（`<nd-file-tree>`）

ネストした Markdown リストを、モノスペースのディレクトリ構造表示として描画します。JS が無効でも通常の箇条書きとして読めます。

<nd-file-tree>
- docs/
  - **index.md** トップページ
  - guides/
    - `_category.json`
    - 01-zero-dependency-design.md
- independoc.config.json
</nd-file-tree>

## GFM テーブルとタスクリスト

| 機能 | 必要な外部 npm パッケージ | ブラウザ側 JS |
|---|---:|---|
| Markdown → HTML | 0 | 不要 |
| シンタックスハイライト・行装飾 | 0 | 不要（ビルド時生成） |
| モバイルサイドバー開閉・言語/バージョン切替 | 0 | 不要（HTML/CSS のみで動作） |
| タブ・検索・テーマ切替・ToC 連動 | 0 | 最小限のバニラ JS |

- [x] Node.js 標準 API のみでビルド・プレビュー・テスト
- [x] 危険な URL スキーム（`javascript:`, `vbscript:`, `data:text/html`）の自動遮断
- [x] 日本語・中国語対応の見出しスラッグ生成と 2-gram 対応ローカル全文検索

独自コンポーネントを追加したい場合は [独自 Web Components の作り方](./guides/02-custom-components.md) を参照してください。
