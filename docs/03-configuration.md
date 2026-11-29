---
title: 設定リファレンス
sidebar_position: 3
description: nulldepdoc.config.json と Frontmatter の設定項目一覧
---

# 設定リファレンス

プロジェクトルートに `nulldepdoc.config.json`（または `nulldepdoc.config.js` / `.mjs`）を配置してサイト設定を行えます。

## 設定ファイル項目

| キー | デフォルト | 説明 |
|---|---|---|
| `title` | `"Documentation"` | サイトタイトル |
| `tagline` | `""` | メタ説明のフォールバック |
| `docsDir` | `"docs"` | Markdown 文書のルートディレクトリ |
| `staticDir` | `"static"` | そのまま `outDir` へコピーされる静的ファイルディレクトリ |
| `outDir` | `"dist"` | ビルド出力先ディレクトリ |
| `basePath` | `"/"` | サブパス公開用のベースパス（例：`"/nulldepdoc/"`） |
| `lang` | `"en"` | `<html lang="...">` 属性 |
| `onBrokenLinks` | `"warn"` | 内部リンク・アンカー切れ時の挙動（`"error"` / `"warn"` / `"ignore"`） |
| `nav` | `[]` | ナビゲーションバー右側のリンク一覧（`{ label, href }`） |
| `footer` | `""` | 記事下部に表示するフッターテキスト |
| `customCss` | `""` | 追加 CSS ファイルのパス（`static/` 配下など） |
| `customScripts` | `[]` | 独自の Web Components 定義など追加 ESM スクリプトのパス配列 |

## Frontmatter 項目

```yaml
---
title: ページタイトル
sidebar_label: サイドバー表示名
sidebar_position: 1
description: 検索や meta description に使われる概要
slug: /custom-url/
tags: [guide, architecture]
draft: false
sidebar_hidden: false
---
```
