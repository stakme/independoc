---
title: 組み込みコンポーネント
sidebar_position: 3
description: independoc が提供する組み込み Web Components（<nd-tabs>、<nd-callout>、<nd-badge>、<nd-details>、<nd-card-grid>、<nd-steps>、<nd-file-tree>）のリファレンスと表示サンプル
tags: [web-components, components]
---

# 組み込みコンポーネント

このページでは、`independoc` が標準で提供する組み込み Web Components（`<nd-*>` 要素）の仕様と表示サンプルを説明します。通常の Markdown 記法（見出し・テーブル・Admonitions・コードハイライト）については [Markdown サポート](./02-markdown.md) を参照してください。

## 組み込みコンポーネントの仕組み

`independoc` では独自テンプレート構文を増やさず、HTML 標準の Custom Elements（`<nd-*>`）を Markdown 内にそのまま記述する設計にしています。

- **条件付きスクリプト読み込み**: 組み込みコンポーネント用の `assets/components.js` は、実際に `<nd-*>` 要素を含む HTML ページでのみ読み込まれます。通常の Markdown ページには読み込まれません。
- **スタイルは `assets/theme.css` に同梱**: 外部 CDN から CSS やフォントを取得せず、ビルド時に出力される `assets/theme.css` でライト／ダークモード対応のスタイルを適用します。
- **内側の Markdown 展開**: 複数行の `<nd-*>` ブロック（開始タグを単独行に書く形式）ではインデントを自動調整したうえで内側の Markdown（コードブロック、リスト、リンク等）を展開し、1 行形式ではインライン Markdown を展開します。

### 提供コンポーネント一覧

| コンポーネント | 用途 | 主な属性 | JS 無効時の挙動 |
|---|---|---|---|
| `<nd-tabs>` / `<nd-tab>` | タブ切替 UI | `group-id` / `label`, `value`, `default` | 各タブの内容に `label` 見出しを付けて縦に並べて表示（CSS のみ） |
| `<nd-callout>` | コンポーネント形式のコールアウト | `type`, `title` | 枠線・背景色と `title` 属性の見出しを表示（CSS のみ） |
| `<nd-badge>` | インラインバッジ | `variant` | CSS のみで同一表示 |
| `<nd-details>` | 折りたたみパネル | `summary`, `open` | `summary` 見出し付きで内容を展開表示（CSS のみ） |
| `<nd-card-grid>` / `<nd-card>` | カードレイアウト | `cols` / `title`, `href` | ビルド時に HTML 展開済みのため同一表示 |
| `<nd-steps>` | 番号付き手順ステップ | — | CSS カウンタのみで同一表示 |
| `<nd-file-tree>` | ディレクトリ構成ツリー | — | CSS のみで同一表示（非対応環境でも通常リストとして可読） |

このページ自体を JavaScript なしで表示した状態は [No-JS プレビュー（組み込みコンポーネント）](https://independoc.stak.me/no-js/guides/components/) で確認できます。

## タブ（`<nd-tabs>` / `<nd-tab>`）

`<nd-tabs>` と `<nd-tab>` の中には通常の Markdown（コードブロック・箇条書き・リンク等）をネストできます。

- `<nd-tabs group-id="...">`: 同じ `group-id` を持つタブ同士で選択状態をページ内・ページ間で同期し、`localStorage`（キー `nd-tab:<group-id>`）に保存します。
- `<nd-tab label="..." value="..." default>`: `label` がタブボタン表示名、`value` が同期時の識別値（省略時は `label`）、`default` が初期選択タブになります。
- キーボード操作（`←` / `→` / `Home` / `End`）と、タブ数が多い場合の横スクロールボタン（`‹` / `›`）に対応しています。

````markdown
<nd-tabs group-id="lang">
  <nd-tab label="JavaScript" value="javascript" default>
    ```js title="build.mjs" showLineNumbers
    import { buildSite } from 'independoc';

    const result = await buildSite({
      cwd: process.cwd(),
      overrides: { onBrokenLinks: 'error' },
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
````

**表示結果:**

<nd-tabs group-id="lang">
  <nd-tab label="JavaScript" value="javascript" default>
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

## コールアウト（`<nd-callout>`）

HTML / Web Components 形式で記述できるコールアウトです。

- `type`: `note`（既定）・`tip`・`info`・`warning`・`caution`・`danger`
- `title`: 見出しテキスト（省略時は `Note`、`Tip` 等の英語デフォルト名）

JavaScript 不要でビルド時に静的 `<aside>` へ変換し、多言語の既定ラベルを使いたい場合は [Markdown サポートの Admonitions（`:::`）](./02-markdown.md#admonitions-コールアウト) を利用してください。

```markdown
<nd-callout type="info" title="条件付きスクリプト読み込み">
  組み込みの `components.js` は、実際に `<nd-*>` 要素を含むページでのみ読み込まれます。通常のテキストページでは読み込まれません。
</nd-callout>
```

**表示結果:**

<nd-callout type="info" title="条件付きスクリプト読み込み">
  組み込みの `components.js` は、実際に `<nd-*>` 要素を含むページでのみ読み込まれます。通常のテキストページでは読み込まれません。
</nd-callout>

## インラインバッジ（`<nd-badge>`）

文章や見出し・リストの途中にインライン配置できるラベルです。CSS のみで描画されます。

- `variant`: 指定なし（既定）・`success`・`warn`・`danger`

```markdown
<nd-badge>Default</nd-badge>
<nd-badge variant="success">Stable</nd-badge>
<nd-badge variant="warn">Experimental</nd-badge>
<nd-badge variant="danger">Breaking</nd-badge>
```

**表示結果:**

<nd-badge>Default</nd-badge> <nd-badge variant="success">Stable</nd-badge> <nd-badge variant="warn">Experimental</nd-badge> <nd-badge variant="danger">Breaking</nd-badge>

## 折りたたみ（`<nd-details>`）

標準の HTML `<details>` / `<summary>` 要素を生成するラッパーコンポーネントです。

- `summary`: 折りたたみヘッダーの文字列（省略時は `"Details"`）
- `open`: 指定すると初期状態で展開します

内側に `<nd-tabs>` やコードブロックを入れた場合もグループ同期などが動作します。なお、クライアント JS なしで折りたたみを使いたい場合は標準の `<details><summary>...</summary></details>` もそのまま書けます。

```markdown
<nd-details summary="クリックして詳細を展開">
  標準の HTML `<details>` 要素として展開されます。内側に `<nd-tabs>` を入れた場合もグループ同期が動作します。
</nd-details>
```

**表示結果:**

<nd-details summary="クリックして詳細を展開">
  標準の HTML `<details>` 要素として展開されます。内側に `<nd-tabs>` を入れた場合もグループ同期が動作します。
</nd-details>

## カードグリッド（`<nd-card-grid>` / `<nd-card>`）

リンク付きまたは静的なカードをグリッド配置するコンポーネントです。ビルド時にタイトルやリンクが静的 HTML へ展開され、CSS Grid で描画されます（クライアント JS 不要）。

- `<nd-card-grid cols="...">`: 列数を `2` / `3` / `4` から指定できます。省略時は幅に応じた自動フィット（`auto-fit`）になります。
- `<nd-card title="..." href="...">`: `href` は相対 Markdown リンク（`./02-markdown.md` 等）としてビルド時に解決され、`independoc check` の検証対象にもなります。`javascript:` 等の危険な URL スキームは除去されます。

```markdown
<nd-card-grid cols="2">
  <nd-card title="Markdown サポート" href="./02-markdown.md">
    対応 Markdown 記法とシンタックスハイライト・CSS の仕組み。
  </nd-card>
  <nd-card title="設定リファレンス" href="../reference/01-configuration.md">
    `independoc.config.json` と Frontmatter の設定項目一覧。
  </nd-card>
</nd-card-grid>
```

**表示結果:**

<nd-card-grid cols="2">
  <nd-card title="Markdown サポート" href="./02-markdown.md">
    対応 Markdown 記法とシンタックスハイライト・CSS の仕組み。
  </nd-card>
  <nd-card title="設定リファレンス" href="../reference/01-configuration.md">
    `independoc.config.json` と Frontmatter の設定項目一覧。
  </nd-card>
</nd-card-grid>

## 手順ステップ（`<nd-steps>`）

内部の順序付きリスト（`1.`、`2.` …）を、CSS カウンタを用いて番号バッジ＋縦ライン付きの手順 UI として描画します（クライアント JS 不要）。

````markdown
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
````

**表示結果:**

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

ネストした Markdown の箇条書きを等幅フォントのディレクトリツリーとして描画します。CSS のみでスタイル付けされており、JavaScript 無効環境でも通常の箇条書きとしてそのまま読めます。

```markdown
<nd-file-tree>
- docs/
  - **index.md** トップページ
  - guides/
    - `_category.json`
    - 01-getting-started.md
  - design/
    - `_category.json`
    - 01-zero-dependency.md
- independoc.config.json
</nd-file-tree>
```

**表示結果:**

<nd-file-tree>
- docs/
  - **index.md** トップページ
  - guides/
    - `_category.json`
    - 01-getting-started.md
  - design/
    - `_category.json`
    - 01-zero-dependency.md
- independoc.config.json
</nd-file-tree>

## 独自 Web Components の追加

組み込みコンポーネント以外に独自の対話 UI を追加したい場合は、バニラ JS の Custom Elements を `static/` に配置して `customScripts` に登録するだけで利用できます。手順と動作例は [独自 Web Components の作り方](./04-custom-components.md) を参照してください。
