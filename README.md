# independoc

**完全ゼロ依存（`dependencies: 0`, `devDependencies: 0`）** で動作する、静的ドキュメントサイトジェネレータです。

Node.js 標準 API（22 / 24 LTS）と Web 標準（HTML / CSS / Web Components）のみで構成されています。

## 設計の発想

### 依存がないことの価値

現代のフロントエンドやドキュメント運用では、本体とは無関係な依存パッケージの更新、破壊的変更、サプライチェーンリスクへの対応が継続的な負担になりがちです。

`independoc` は外部 npm パッケージを一切使わず、Node.js 標準 API とブラウザ標準技術だけに絞ることで、機能や仕組みをシンプルに割り切っています。その割り切りがあるからこそ、数年後でもそのままビルドでき、最小限の保守コストでドキュメントを運用し続けられます。

### 基本は Markdown、何かあれば HTML

Web Components や HTML を手書きするのは手間がかかるため、ドキュメント向けにさまざまな独自構文やコンパイラが考えられてきました。しかし現代では、ドキュメントを書く作業そのものを AI が担う場面が増えています。

AI が書くのであれば、標準の HTML や Web Components をそのまま記述しても負担になりません。**基本は Markdown、少し凝った表現が必要なら HTML や Web Components を直接書く** — それで十分実用的、というのが `independoc` の基本的な考え方です。

## 主な特徴

- **外部 npm パッケージ完全ゼロ**：`dependencies` も `devDependencies` も **0**。テストも Node.js 標準の `node --test` で完結。
- **基本は Markdown、必要なときだけ HTML / Web Components**：CommonMark コア・GFM・Admonitions に加え、標準の HTML や組み込み Web Components（`<nd-tabs>`, `<nd-callout>`, `<nd-card-grid>`, `<nd-steps>`, `<nd-file-tree>` 等）・独自 Custom Elements を Markdown 内にそのまま記述可能。
- **静的 HTML / CSS ファースト**：本文・目次・シンタックスハイライト・Admonitions はビルド時に静的 HTML 化。組み込み Web Components 用スクリプト（`components.js`）も、実際にカスタム要素を使うページにだけ自動ロード。
- **実用的なドキュメント機能**：
  - `docs/` のディレクトリ構造・連番プレフィックス・Frontmatter・`_category.json` からの自動サイドバー生成と前後ページナビ
  - ページ内目次（ToC）＆見出しアンカー（日本語・中国語見出し対応）・ToC スクロール連動
  - Admonitions（`:::note` / `:::tip` / `:::info` / `:::warning` / `:::caution` / `:::danger`）
  - ビルド時シンタックスハイライト（クライアント JS 0）・行ハイライト・行番号・diff 表示・コピーボタン
  - ビルド時静的インデックス生成によるローカル全文検索（ネイティブ `<dialog>`、`⌘K` / `Ctrl+K`、CJK 2-gram、`tag:` 絞り込み、大規模サイト向け `sharded` モード）
  - ライト／ダークテーマ切替、レスポンシブ 3 カラムレイアウト
  - 内部リンク＆見出しアンカー切れ検証（`independoc check`）
  - `node:http` + `fs.watch` + SSE によるライブリロード付き開発サーバー（`independoc serve`）
  - 多言語対応（i18n）・複数バージョン切替・タグページ・パンくず・編集リンク・最終更新日・SEO/OGP/`sitemap.xml`・`llms.txt` / `llms-full.txt`

## 動作要件

- **Node.js 22.0.0 以上**（Node.js 22 / 24 LTS 推奨）

## クイックスタート

### npm から使う

```bash
# 新しいドキュメントプロジェクトの雛形を作成
npx independoc init ./my-docs
cd my-docs

# ローカルプレビューサーバー起動（ファイル変更監視 + SSE 自動リロード）
npx independoc serve

# 内部リンク・アンカー切れチェック（ファイル出力なし）
npx independoc check

# 静的サイトをビルド（docs/ -> dist/）
npx independoc build --strict-links
```

プロジェクトに開発依存として追加する場合（`independoc` 自体は依存 0 のため、`node_modules` には本体のみ入ります）：

```bash
npm install -D independoc
```

### リポジトリをそのまま使う

このリポジトリ自体を clone した場合は、`npm install` なしでそのまま実行できます。

```bash
npm run build   # ドキュメントサイトをビルド（docs/ -> dist/）
npm run serve   # ローカルプレビューサーバー起動
npm run check   # 内部リンク・アンカー切れチェック
npm test        # テスト実行（node --test）
npm run screenshots  # レスポンシブスクリーンショット撮影（Chrome / Chromium が必要）
```

スクリーンショットは `screenshots/` に出力され、`screenshots/index.html` で一覧できます。CI でも Node 22 ジョブの artifact（`responsive-screenshots`）として保存されます。

## CLI コマンド

```text
independoc build   [-c config] [-d docs] [-o dist] [-b /base/] [--site-url https://example.com] [--strict-links] [--write-link-manifest file]
independoc serve   [-p 3000] [--host 127.0.0.1] [-d docs] [-o dist]
independoc check   [-c config] [-d docs] [--against file]
independoc init    [dir]
independoc version <name>
```

外部の記事やブックマークから参照される URL を守るには、公開時に `independoc build --write-link-manifest public-links.json` で一覧を保存します。次回の変更時に `independoc check --against public-links.json` を実行すると、サイト内に参照元がないページや見出しの消失も検出できます。

## Markdown + HTML / Web Components の記述例

```markdown
:::tip[ゼロ依存]
Admonition はビルド時に静的 HTML へ変換されます。
:::

<nd-tabs group-id="os">
  <nd-tab label="macOS / Linux">
    ```bash
    npx independoc build
    ```
  </nd-tab>
  <nd-tab label="Windows">
    ```bash
    npx independoc build
    ```
  </nd-tab>
</nd-tabs>
```

詳しい使い方は [公式ドキュメント](https://stakme.github.io/independoc/) または `docs/` 配下（`npm run serve` で閲覧可能）を参照してください。

## リリース

GitHub Release を公開すると `.github/workflows/publish.yml` が走り、タグと `package.json` のバージョン一致・テスト・リンク検証を通った場合に npm へ公開します。タグは `v1.0.0` のように `v` 付きで作成します。

公開には npm trusted publishing を使います。初回公開後に npm のパッケージ設定で GitHub Actions publisher（`stakme/independoc`, workflow filename: `publish.yml`, direct `npm publish` 許可）を登録してください。npm 側の仕様上、trusted publishing はパッケージが存在するまで設定できないため、初回バージョンだけは npm アカウントのブラウザ認証を伴う手動公開または staged publish の承認が必要です。

## License

MIT
