---
title: クイックスタート
sidebar_position: 1
description: nulldepdoc を使ってゼロ依存ドキュメントサイトを立ち上げる手順
---

# クイックスタート

Node.js 22 以上があれば、依存パッケージのインストールなしでそのまま利用できます。

## 基本コマンド

<nd-tabs group-id="workflow">
  <nd-tab label="ビルド">
    ```bash
    node ./bin/nulldepdoc.js build
    ```

    `docs/` 配下の Markdown から `dist/` へ静的サイトを出力します。
  </nd-tab>
  <nd-tab label="開発サーバー">
    ```bash
    node ./bin/nulldepdoc.js serve --port 3000
    ```

    `node:http` + `fs.watch` + SSE（Server-Sent Events）でファイル保存時に自動リロードされます。
  </nd-tab>
  <nd-tab label="リンク検査">
    ```bash
    node ./bin/nulldepdoc.js check
    ```

    内部リンクや見出しアンカー切れを検出してエラー終了します。CI 組み込みに最適です。
  </nd-tab>
</nd-tabs>

## ディレクトリ構成

ファイル名の先頭数字（例：`01-getting-started.md`）はサイドバーの表示順として使われ、URL からは自動的に除去されます（`/getting-started/`）。

```text
docs/
├── index.md                      # -> /
├── 01-getting-started.md         # -> /getting-started/
├── 02-markdown-and-components.md # -> /markdown-and-components/
└── guides/
    ├── _category.json            # カテゴリ名・並び順
    └── 01-zero-dependency-design.md
```

次は [Markdown と Web Components](./02-markdown-and-components.md) をご覧ください。
