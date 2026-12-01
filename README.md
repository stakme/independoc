# independoc

**完全ゼロ依存（`dependencies: 0`, `devDependencies: 0`）** で動作する、Docusaurus ライクな静的ドキュメントサイトジェネレータです。

Node.js 標準 API（22 / 24 LTS）と Web 標準（HTML5 / モダン CSS / Web Components）のみで構成されており、`npm install` による巨大な `node_modules` やサプライチェーンリスク・頻繁な依存更新からドキュメントサイトを解放します。

## 特徴

- **外部 npm パッケージ完全ゼロ**：`dependencies` も `devDependencies` も **0**。テストも Node.js 標準の `node --test` で完結。
- **Web Components による "No-React MDX"**：React や MDX コンパイラを入れず、Markdown 内に標準の Custom Elements（`<nd-tabs>`, `<nd-callout>`, `<nd-badge>`, `<nd-details>` およびユーザー独自の Web Components）を直接記述可能。
- **静的 HTML / CSS ファースト**：本文閲覧やシンタックスハイライトに JS フレームワーク不要。組み込み Web Components スクリプト（`components.js`）も、実際にカスタム要素を使うページにだけ自動ロード。
- **Docusaurus ライクなドキュメント体験**：
  - `docs/` のディレクトリ構造・連番プレフィックス・Frontmatter・`_category.json` からの自動サイドバー生成と前後ページナビ
  - ページ内目次（ToC）＆見出しアンカー（日本語見出し対応）
  - Admonitions（`:::note` / `:::tip` / `:::warning` / `:::danger`）
  - ビルド時シンタックスハイライト（クライアント JS 0）＋コピーボタン
  - ビルド時静的インデックス生成によるローカル全文検索（ネイティブ `<dialog>`、`⌘K` / `Ctrl+K`、日本語 2-gram 対応）
  - ライト／ダークテーマ切替、レスポンシブ 3 カラムレイアウト
  - 内部リンク＆見出しアンカー切れ検証（`independoc check`）
  - `node:http` + `fs.watch` + SSE によるライブリロード付き開発サーバー（`independoc serve`）
  - 多言語対応（i18n）・複数バージョン切替・タグページ・SEO/OGP/sitemap・`llms.txt` / `llms-full.txt`
  - コード行ハイライト・行番号・diff 表示、パンくず・Edit this page・最終更新日・ToC スクロール連動
  - `<nd-card-grid>` / `<nd-card>` / `<nd-steps>` / `<nd-file-tree>` などの組み込み Web Components

## 動作要件

- **Node.js 22.0.0 以上**（Node.js 22 / 24 LTS 推奨）

## クイックスタート

`npm install` は不要です。リポジトリを clone してそのまま実行できます。

```bash
# ドキュメントサイトをビルド（docs/ -> dist/）
npm run build

# ローカルプレビューサーバー起動（ファイル変更監視 + SSE 自動リロード）
npm run serve

# 内部リンク・アンカー切れチェック（ファイル出力なし）
npm run check

# テスト実行（Node.js 組み込みテストランナー）
npm test

# レスポンシブスクリーンショット撮影（Chrome / Chromium が必要）
npm run screenshots
```

スクリーンショットは `screenshots/` に出力され、`screenshots/index.html` で一覧できます。CI でも Node 22 ジョブの artifact（`responsive-screenshots`）として保存されます。

新しいドキュメントプロジェクトの雛形を作る場合：

```bash
node ./bin/independoc.js init ./my-docs
```

## CLI コマンド

```text
independoc build  [-c config] [-d docs] [-o dist] [-b /base/] [--site-url https://example.com] [--strict-links]
independoc serve  [-p 3000] [--host 127.0.0.1] [-d docs] [-o dist]
independoc check  [-c config] [-d docs]
independoc init   [dir]
independoc version <name>
```

## Markdown 内での Web Components 利用例

```markdown
:::tip[ゼロ依存]
Docusaurus 風の Admonition はビルド時に静的 HTML へ変換されます。
:::

<nd-tabs group-id="os">
  <nd-tab label="macOS / Linux">
    ```bash
    node ./bin/independoc.js build
    ```
  </nd-tab>
  <nd-tab label="Windows">
    ```bash
    node bin/independoc.js build
    ```
  </nd-tab>
</nd-tabs>
```

詳細は `docs/` 内のドキュメント（`npm run serve` で閲覧可能）および [Issue #2](https://github.com/stakme/independoc/issues/2) を参照してください。

## License

MIT
