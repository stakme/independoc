---
title: Markdown サポート
sidebar_position: 2
description: independoc が対応している Markdown 記法、シンタックスハイライトの仕組み（CSS・外部依存の有無）、一般的な Markdown との違い
tags: [markdown, syntax-highlighting]
---

# Markdown サポート

このページでは、一般的な Markdown を記述したときに `independoc` でどのように変換・表示されるか、およびシンタックスハイライトや CSS の仕組みを説明します。

`independoc` は外部の Markdown パーサを使わず、CommonMark コア・GFM（テーブル・打ち消し線・タスクリスト）・Admonitions（`:::`）に対応した組み込みパーサでビルド時に静的 HTML へ変換します。タブやカードなどの独自 UI 要素については [組み込みコンポーネント](./03-components.md) を参照してください。

## 見出し・目次・アンカー

`#` から `######` までの ATX 見出しに対応しています。

- 本文の先頭が `# 見出し`（H1）で始まる場合はそのままページの主見出しとして使われ、省略した場合は Frontmatter の `title` が自動で `<h1>` として挿入されます。
- 各見出しには Unicode 対応のスラッグ ID（NFKC 正規化済み。日本語や中国語の文字も保持し、重複時は `-1`、`-2` を付与）と `#` アンカーリンクが自動生成されます。
- `##`（H2）と `###`（H3）の見出しは、右側の「このページの目次」に自動収集され、スクロール位置と連動します。

````markdown
# ページタイトル

## セクション見出し

### サブセクション
````

## 段落・改行・インライン記法

空行で段落が分かれ、行末の半角スペース 2 つ以上または末尾の `\` で強制改行（`<br>`）になります。

`snake_case_name` や `foo__bar` のような識別子の中の `_` / `__` は、単語境界を判定して強調に変換しないようになっています。

````markdown
通常の段落です。行末に `\` を置くと\
強制改行になります。

**太字**、__太字__、*斜体*、_斜体_、***太字＋斜体***、~~打ち消し線~~、
`インラインコード`、`` `バッククォートを含むコード` ``、バックスラッシュエスケープ（\*文字\*）が使えます。

識別子の `snake_case_name` や foo_bar_baz は斜体になりません。
````

**表示結果:**

通常の段落です。行末に `\` を置くと\
強制改行になります。

**太字**、__太字__、*斜体*、_斜体_、***太字＋斜体***、~~打ち消し線~~、
`インラインコード`、`` `バッククォートを含むコード` ``、バックスラッシュエスケープ（\*文字\*）が使えます。

識別子の `snake_case_name` や foo_bar_baz は斜体になりません。

## リンクと画像

- **相対 `.md` リンク**: `[クイックスタート](./01-getting-started.md)` のようなリンクは、ビルド時に連番プレフィックスの除去と `basePath`・ロケール解決を行い、出力 URL へ自動変換されます。`independoc check` や `onBrokenLinks: "error"` によりリンク切れや見出しアンカー切れを検出できます。
- **外部リンク**: `http://` / `https://` のリンクには自動で `target="_blank" rel="noopener noreferrer"` が付きます。
- **オートリンク**: `<https://github.com/stakme/independoc>` のように `<...>` で囲んだ HTTP/HTTPS URL が外部リンクになります（`<...>` なしの裸の URL や `<mailto:...>` は自動リンクされません）。
- **画像**: `![代替テキスト](パス "タイトル")` は `loading="lazy"` 付きで出力されます。`docs/` 内の相対画像パスや `static/` 配下の絶対パス（例: `/og-image.svg`）は `basePath` を考慮して解決されます。
- **URL サニタイズ**: `javascript:`、`vbscript:`、`data:text/html`、`data:image/svg+xml` などの危険なスキームは除去されます。

````markdown
- 相対ページリンク: [組み込みコンポーネント](./03-components.md)
- オートリンク: <https://github.com/stakme/independoc>
- 画像: ![independoc OGP 画像](/og-image.svg "independoc")
````

**表示結果:**

- 相対ページリンク: [組み込みコンポーネント](./03-components.md)
- オートリンク: <https://github.com/stakme/independoc>
- 画像:

![independoc OGP 画像](/og-image.svg "independoc")

## リスト・タスクリスト

順序なしリスト（`-` / `*` / `+`）、順序付きリスト（`1.` / `1)`、開始番号が `1` 以外の `start` 属性も保持）、ネストしたリストやリスト内のコードブロック、GFM タスクリスト（`- [x]` / `- [ ]`）に対応しています。

````markdown
1. 順序付きリストの項目 1

   ```bash
   npx independoc check
   ```

2. 順序付きリストの項目 2
   - ネストした箇条書き A
   - ネストした箇条書き B

- [x] Node.js 標準 API のみでビルド・プレビューを実行
- [ ] オプション項目の確認（読み取り専用チェックボックスとして描画）
````

**表示結果:**

1. 順序付きリストの項目 1

   ```bash
   npx independoc check
   ```

2. 順序付きリストの項目 2
   - ネストした箇条書き A
   - ネストした箇条書き B

- [x] Node.js 標準 API のみでビルド・プレビューを実行
- [ ] オプション項目の確認（読み取り専用チェックボックスとして描画）

## 引用・水平線

`>` による引用（内側に Markdown のネスト可能）と、`---` / `***` / `___` による水平線（`<hr>`）が使えます。

````markdown
> 引用ブロックの中でも **強調** や `インラインコード` を書けます。

---
````

**表示結果:**

> 引用ブロックの中でも **強調** や `インラインコード` を書けます。

---

## テーブル（GFM）

パイプ区切りテーブルと配置指定（`:---` 左寄せ、`:---:` 中央寄せ、`---:` 右寄せ）に対応しています。テーブルは横スクロール可能なラッパー（`.nd-table-wrap`）で囲まれ、セル内でのインライン Markdown や `\|` エスケープも使えます。

````markdown
| 機能 | 外部依存 | ブラウザ側 JS |
|:---|---:|:---:|
| Markdown → HTML | 0 | 不要 |
| シンタックスハイライト | 0 | 不要（ビルド時生成） |
| 検索・テーマ切替・コピー | 0 | バニラ JS |
````

**表示結果:**

| 機能 | 外部依存 | ブラウザ側 JS |
|:---|---:|:---:|
| Markdown → HTML | 0 | 不要 |
| シンタックスハイライト | 0 | 不要（ビルド時生成） |
| 検索・テーマ切替・コピー | 0 | バニラ JS |

## Admonitions（`:::` コールアウト）

`:::` で囲むコールアウト記法は、ビルド時に静的な `<aside class="nd-callout nd-callout--<type>">` 要素へ変換されます（クライアント JS 不要）。

- 種別は `:::note`、`:::tip`、`:::info`、`:::warning`、`:::caution`、`:::danger` の 6 種類です。
- `:::tip[カスタムタイトル]` または `:::tip カスタムタイトル` のようにタイトルを指定できます。省略した場合はロケールごとの既定ラベル（日本語では `注記` / `ヒント` / `情報` / `警告` / `注意` / `危険`）が表示されます（`messages` 設定で変更可能）。
- 内部にコードブロックやリストを含めることができ、コロンを 4 つ以上（`::::`）にすると Admonition 同士のネストも可能です。

````markdown
:::note[Note — 補足情報]
`:::note`、`:::tip`、`:::info`、`:::warning`、`:::caution`、`:::danger` の 6 種類に対応しています。
:::

:::tip
タイトルを省略すると既定ラベルが表示されます。
:::
````

**表示結果:**

:::note[Note — 補足情報]
`:::note`、`:::tip`、`:::info`、`:::warning`、`:::caution`、`:::danger` の 6 種類に対応しています。
:::

:::tip
タイトルを省略すると既定ラベルが表示されます。
:::

:::warning[Warning — リンク検証]
内部リンクや見出しアンカーが切れている場合、`onBrokenLinks: "error"`（または `--strict-links`）でビルドを失敗させられます。
:::

## コードブロックとシンタックスハイライト

```` ``` ```` または `~~~` で囲むフェンスコードブロックに対応しています。開始行に以下のオプションを指定できます。

- **言語名**: ```` ```js ```` や ```` ```bash ```` のように指定するとビルド時に色付けされます。
- **`title="..."`**: コードブロック上部のヘッダーにファイル名等を表示します（省略時は言語名）。
- **行範囲ハイライト（`{1,3-5}`）**: 1 始まりの行番号・範囲を背景色で強調します。
- **行番号表示（`showLineNumbers` / `showLineNumbers=10`）**: 左側に CSS で行番号を表示します（`=10` で開始番号を指定）。
- **行末マーカー**: 行末に `// [!code highlight]`、`// [!code ++]`、`// [!code --]` を書くと、その行を強調・追加・削除として装飾し、マーカー自体は出力 HTML から除去されます（`#`、`/* ... */`、`<!-- ... -->` 形式にも対応）。
- **diff 表示（`diff` / `diff-<lang>`）**: 行頭の `+` / `-` / `@@` を強調します。`diff-js` のように言語を添えるとコードのシンタックスハイライトも同時に適用されます。

### 表示例: 行番号・行ハイライト・追加/削除マーカー

記述方法（タイトル・行番号・行ハイライト指定に加え、2 行目末に `// [!code --]`、3 行目末に `// [!code ++]` を記述した例）:

````markdown
```js title="src/example.js" {1,4} showLineNumbers=10
export function greet(name) {
  const oldPrefix = 'Hi';   // [!code --] を末尾に付けると削除行として装飾
  const prefix = 'Hello';   // [!code ++] を末尾に付けると追加行として装飾
  return `${prefix}, ${name}!`;
}
```
````

実際の表示結果:

```js title="src/example.js" {1,4} showLineNumbers=10
export function greet(name) {
  const oldPrefix = 'Hi'; // [!code --]
  const prefix = 'Hello'; // [!code ++]
  return `${prefix}, ${name}!`;
}
```

### 表示例: `diff` コードブロック

````markdown
```diff title="independoc.config.json"
@@ -5,3 +5,4 @@
   "lang": "ja",
-  "onBrokenLinks": "warn"
+  "onBrokenLinks": "error",
+  "showLastUpdated": true
```
````

実際の表示結果:

```diff title="independoc.config.json"
@@ -5,3 +5,4 @@
   "lang": "ja",
-  "onBrokenLinks": "warn"
+  "onBrokenLinks": "error",
+  "showLastUpdated": true
```

### シンタックスハイライトの仕組み（外部ライブラリ・CSS・カスタマイズ）

コードブロックの色付けがどのように動作しているかの内訳は以下のとおりです。

- **外部ライブラリ依存は 0**: Prism、highlight.js、Shiki といった外部 npm パッケージや外部 CDN は一切使用していません。`independoc` 本体に同梱されたゼロ依存の正規表現トークナイザ（`src/highlight.js`）が、JavaScript 標準の sticky 正規表現（`y` フラグ）でコードをトークン分割しています。
- **色付けはビルド時の静的 HTML 生成**: ビルド（または開発サーバーの描画）時にコード文字列をトークン化し、`<span class="hl-kw">export</span>` のような `<span class="hl-*">` 要素を `<pre><code>` 内に直接出力します。ブラウザ側ではシンタックスハイライト用の JavaScript を一切実行しません（コピーボタンのみ `assets/site.js` で動作します）。
- **CSS は同梱テーマ `assets/theme.css` から配信**: 外部サイトからスタイルシートを読み込むことはありません。ビルド時に出力される `assets/theme.css` に `.hl-*` クラスの配色定義が含まれており、CSS カスタム変数（`--hl-*`）によってライトモードとダークモード（`:root[data-theme="dark"]` および `@media (prefers-color-scheme: dark)`）の両方に対応しています。

配色のカスタム変数とクラス対応は次のとおりです。`independoc.config.json` の `customCss` で CSS を追加すれば、好みに合わせて配色を上書きできます。

| トークン / 装飾 | CSS クラス | CSS カスタム変数 | 主な対象 |
|---|---|---|---|
| キーワード | `.hl-kw` | `--hl-kw` | 予約語、CSS の `@` ルール、Markdown 見出し |
| 文字列 | `.hl-str` | `--hl-str` | 文字列リテラル、Markdown インラインコード |
| 数値 | `.hl-num` | `--hl-num` | 数値リテラル、CSS の色コード・単位付き数値 |
| コメント | `.hl-com` | `--hl-com` | 行コメント・ブロックコメント・HTML コメント |
| 関数・フラグ | `.hl-fn` | `--hl-fn` | 関数呼び出し名、シェルの `--option` フラグ |
| タグ | `.hl-tag` | `--hl-tag` | HTML / XML / カスタム要素タグ |
| 属性・キー | `.hl-attr` | `--hl-attr` | HTML 属性名、JSON / YAML キー、CSS プロパティ、シェル変数 |
| diff / 行装飾 | `.hl-add` / `.hl-del` / `.hl-meta` / `.nd-code__line--*` | — | diff の `+` / `-` / `@@` や `[!code ...]`・`{1,3-5}` による行ハイライト |

```css title="static/site-custom.css"
:root {
  --hl-kw: #6d28d9;
  --hl-str: #047857;
  --nd-code-bg: #f8fafc;
}
```

#### 対応言語と未対応言語の挙動

- **JavaScript / TypeScript**: `js`、`mjs`、`cjs`、`javascript`、`ts`、`mts`、`typescript`、`jsx`、`tsx`
- **JSON**: `json`、`jsonc`
- **シェル**: `bash`、`sh`、`shell`、`zsh`
- **HTML / XML / SVG**: `html`、`xml`、`svg`
- **CSS**: `css`
- **Go**: `go`、`golang`
- **Rust**: `rust`、`rs`
- **Python**: `py`、`python`
- **YAML**: `yml`、`yaml`
- **Markdown**: `md`、`markdown`
- **Diff**: `diff`、`diff-<lang>`（例: `diff-js`、`diff-json`）

上記以外の言語名を指定した場合や言語名を省略した場合は、外部から文法定義を取得したりエラーにしたりせず、安全に HTML エスケープしたうえで通常の等幅コードブロック（ヘッダー・コピーボタン付き）として出力します。また、AST や TextMate 文法ではなく軽量な正規表現トークナイザであるため、ゼロ依存とビルド速度を優先して主要なトークン（キーワード・文字列・数値・コメント・関数・タグ・属性）のハイライトに絞っています。

#### 行番号とコピーボタンの挙動

- `showLineNumbers` の行番号は CSS の `::before`（`content: attr(data-line)`、`user-select: none`）で描画しているため、文字列選択やコピーボタンでコピーしたテキストに行番号は混入しません。
- `diff` / `diff-<lang>` や `// [!code --]` を含むコードブロックでは、コピー時に削除行（`.nd-code__line--del`）、`@@` のハンクヘッダー行（`.nd-code__line--meta`）、行頭の `+` / `-` 記号（`.nd-code__diff-prefix`）が自動で除外されます。

## HTML の直接記述と組み込みコンポーネント

Markdown 内には `<kbd>`、`<details>`、`<table>`、`<!-- HTML コメント -->` などの標準 HTML をそのまま記述できます。`<details>` ブロックの内部ではネストした Markdown も展開されます。

```markdown
<kbd>⌘K</kbd> または <kbd>Ctrl+K</kbd> でローカル検索を開けます。

<details>
<summary>標準の HTML details も使えます</summary>

内側に **Markdown** やコードブロックをそのまま書けます。

</details>
```

**表示結果:**

<kbd>⌘K</kbd> または <kbd>Ctrl+K</kbd> でローカル検索を開けます。

<details>
<summary>標準の HTML details も使えます</summary>

内側に **Markdown** やコードブロックをそのまま書けます。

</details>

タブ、コールアウト、カードグリッド、手順ステップ、ファイルツリーなどの組み込み Web Components（`<nd-*>`）については [組み込みコンポーネント](./03-components.md) を参照してください。

## 一般的な Markdown との違い・未対応構文

`independoc` のパーサはドキュメント用途に絞った軽量実装であるため、CommonMark / GFM の全仕様や拡張 Markdown 方言のうち、以下は未対応となっています。

| 記法 | 一般的な Markdown での扱い | `independoc` での挙動 | 代替方法 |
|---|---|---|---|
| 4 スペースインデントのコードブロック | コードブロックになる | 通常の段落として扱われる | フェンスコードブロック（```` ``` ```` または `~~~`）を使う |
| Setext 見出し（次行に `===` / `---`） | 見出しになる | 見出しにならず、`---` は `<hr>` になる | ATX 見出し（`#` ～ `######`）を使う |
| 参照リンク（`[text][id]` と `[id]: url`） | リンクになる | そのままのテキストとして表示される | インラインリンク `[text](url)` を使う |
| `<...>` なしの裸の URL（`https://example.com`） | 環境により自動リンク | そのままのテキストとして表示される | `<https://example.com>` または `[label](url)` を使う |
| 脚注（`[^1]`） | 脚注リンクになる | そのままのテキストとして表示される | 本文中の補足、Admonitions、`details` を使う |
| LaTeX 数式（`$...$` / `$$...$$`） | 環境により数式描画 | そのままのテキストとして表示される | 必要な場合は `customScripts` でクライアント側レンダラを読み込む |
