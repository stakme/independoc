---
title: 設定リファレンス
sidebar_position: 1
description: independoc.config.json、Frontmatter、_category.json の全設定項目
tags: [configuration, i18n, seo, versioning]
---

# 設定リファレンス

プロジェクトルートに `independoc.config.json`（または ESM 形式の `independoc.config.mjs` / `independoc.config.js`）を配置すると自動で読み込まれます。

## サイト設定ファイル（`independoc.config.json`）

```json title="independoc.config.json" {9,11,12} showLineNumbers
{
  "title": "independoc",
  "tagline": "外部パッケージ依存なしで動作する静的ドキュメントサイトジェネレータ",
  "docsDir": "docs",
  "staticDir": "static",
  "outDir": "dist",
  "basePath": "/",
  "lang": "ja",
  "onBrokenLinks": "error",
  "customCss": "/site-custom.css",
  "customScripts": ["/hello-counter.js"],
  "showLastUpdated": true,
  "nav": [
    { "label": "使い方", "href": "/guides/getting-started/" },
    { "label": "GitHub", "href": "https://github.com/stakme/independoc" }
  ]
}
```

| キー | 型 | デフォルト | 説明 |
|---|---|---|---|
| `title` | `string` | `"Documentation"` | サイトタイトル（ナビバーと `<title>` に使用） |
| `tagline` | `string` | `""` | ページ固有の `description` がない場合の `<meta name="description">` |
| `docsDir` | `string` | `"docs"` | Markdown 文書のルートディレクトリ |
| `staticDir` | `string` | `"static"` | そのまま `outDir` へコピーされる静的アセットディレクトリ |
| `outDir` | `string` | `"dist"` | 静的サイト出力先（原本やルートと重なるパスは拒否） |
| `basePath` | `string` | `"/"` | サブパス公開用のベースパス（例：`"/independoc/"`） |
| `lang` | `string` | `"en"` | `<html lang="...">` 属性値 |
| `onBrokenLinks` | `"error" \| "warn" \| "ignore"` | `"warn"` | 内部リンク・アンカー・`nav` リンク切れ検知時の挙動 |
| `includeDrafts` | `boolean` | `false` | `draft: true` のページを出力対象に含めるかどうか |
| `search.mode` | `"simple" \| "sharded"` | `"simple"` | 静的全文検索インデックスの配信方式 |
| `sidebar.initialState` | `"expanded" \| "collapsed"` | `"expanded"` | サイドバーのカテゴリ初期状態。`collapsed` では最上位カテゴリだけが見える状態から始まる |
| `nav` | `Array<{ label, href }>` | `[]` | 上部ナビゲーションバーのリンク一覧 |
| `redirects` | `Object<string, string>` | `{}` | 旧パスから新パスへの静的転送。`basePath` を考慮した転送ページを生成し、JavaScript では `#fragment` も引き継ぐ。チェーン・外部URL・query/fragment付きパスは拒否 |
| `footer` | `string \| false \| null` | `""` | 記事最下部に表示する任意のフッター文字列（既定は非表示。文字列指定時のみ表示し、`""` / `false` / `null` で全体またはロケール単位の無効化が可能） |
| `bottomLink` | `{ label, href } \| null` | `null` | ページネーション下部に表示する任意リンク |
| `customCss` | `string` | `""` | 追加読み込むカスタム CSS のパス（`static/` 配下など） |
| `customScripts` | `string[]` | `[]` | 独自 Web Components 等を読み込む ESM スクリプトパス配列 |

## Frontmatter 項目

Markdown ファイル先頭の `---` ブロックでページ単位のメタデータを指定できます（インラインコメント `# ...` 対応）。

```yaml showLineNumbers
---
title: ページタイトル
sidebar_label: サイドバー用の短い名前
sidebar_position: 1
description: 検索結果や meta description に表示される説明
slug: /custom-url/
tags: [guide, architecture]
image: /og-image.svg
custom_edit_url: https://github.com/stakme/independoc/edit/main/docs/example.md
draft: false # true にすると本番ビルドから除外
sidebar_hidden: false
---
```

`slug` に `.` / `..` セグメントを含めた場合や、異なるファイルが同一ルート／同一出力パス（`static/` と `docs/` の同名アセット衝突を含む）にマッピングされた場合は、書き込み前にビルドエラーで停止します。

## サイドバー初期状態

```json
{
  "sidebar": {
    "initialState": "collapsed"
  }
}
```

`sidebar.initialState` の既定値は `"expanded"` で、従来どおり `_category.json` の `collapsed` が `false` のカテゴリを開いた状態で表示します。`"collapsed"` を指定すると、個別の `_category.json` に関係なく全カテゴリを閉じた初期状態にできるため、最上位のカテゴリだけが見えるサイドバーにできます。現在表示中のページを含むカテゴリも自動では開かず、利用者が必要な階層だけを順に開けます。

## カテゴリ設定（`_category.json`）

`docs/` 配下のサブディレクトリに `_category.json` を置くと、サイドバーのカテゴリ表示をカスタマイズできます。

```json title="docs/guides/_category.json"
{
  "label": "使い方",
  "position": 1,
  "collapsed": false
}
```

## 閲覧・運用 UX 設定

```json
{
  "breadcrumbs": true,
  "editBaseUrl": "https://github.com/stakme/independoc/edit/main/docs/",
  "showLastUpdated": true
}
```

| キー | 型 | デフォルト | 説明 |
|---|---|---|---|
| `breadcrumbs` | `boolean` | `true` | サイドバー階層からパンくずリストを自動生成 |
| `editBaseUrl` | `string` | `""` | 各ページの `relFromDocs` を末尾に結合した Edit this page リンクを表示。Frontmatter の `custom_edit_url` でページ単位に上書き、`null` で非表示 |
| `showLastUpdated` | `boolean` | `false` | `git log -1 --format=%cI` を優先し、Git 管理外ではファイル mtime にフォールバックして最終更新日を表示 |

右ペイン ToC は `IntersectionObserver` によるスクロール連動にも対応しています（追加設定不要）。

## タグ設定

```json
{
  "tags": {
    "enabled": true,
    "baseRoute": "/tags/"
  }
}
```

Frontmatter の `tags` を持つページがある場合、記事内タグバッジ・`/tags/`・`/tags/<slug>/` が静的生成されます。タグは `slugify()` で正規化されるため日本語・中国語タグにも対応し、大小文字違いで同一スラッグになるタグは同一グループに統合されます。検索モーダルでは通常キーワードに加えて `tag:<keyword>` で絞り込めます。

| キー | 型 | デフォルト | 説明 |
|---|---|---|---|
| `tags.enabled` | `boolean` | `true` | タグページとタグバッジを生成するかどうか。`tags: false` でも無効化可能 |
| `tags.baseRoute` | `string` | `"/tags/"` | タグ索引と個別タグページの基底ルート |

## 静的全文検索

```json
{
  "search": { "mode": "sharded" }
}
```

- **`simple`（既定）** — 検索を開くと、現在の言語・バージョンの `search-index.json` を1回取得します。文書量が小さく、1回の取得で済ませたいサイトに向いています。
- **`sharded`** — 検索を開くと `search-manifest.json` だけを取得します。入力後に必要な索引を取得し、順位を決めてから最大12件の表示用データを取得します。同じ検索ダイアログを使う間は取得済みのデータを再利用します。検索用ファイルは各言語・バージョンの配下に生成されるため、ビルド出力全体を配信してください。

実文書8ページでは、初回の識別子検索で約38 kB（`simple`）と約135 kB（`sharded`）を転送しました。日英混在の合成1万ページでは、珍しい識別子で約8.0 MB・1 GETと約87 kB・8 GETでした。頻出語では分割後も約695 kB・16 GET、1文字では約138 kB・14 GETを要し、サイト全体の生成サイズは約69 MBから約123 MBに増えました。

小規模サイトは `simple` を使い、初回転送量が負担になるサイトでは、よく使う語で両方式の転送量・GET数とホスティングの容量を比較して選べます。分割の目安は非圧縮64 KiBです。頻出する1組だけで目安を超える場合は、その組が1ファイルになります。計測はリポジトリルートの `node scripts/benchmark-search.js` で再実行できます。

## SEO / AI エージェント向け出力

```json
{
  "siteUrl": "https://stakme.github.io",
  "basePath": "/independoc/",
  "seo": {
    "ogImage": "/og-image.svg",
    "twitterCard": "summary_large_image",
    "sitemap": true
  },
  "llmsTxt": {
    "enabled": true,
    "full": true
  }
}
```

| キー | 説明 |
|---|---|
| `siteUrl` | `http:` / `https:` のオリジン。設定時に canonical・`og:url`・`sitemap.xml` の絶対 URL を生成 |
| `seo.ogImage` | サイト共通 OGP 画像。Frontmatter の `image` でページ単位に上書き可能 |
| `seo.twitterCard` | `twitter:card` メタタグの値。既定は `"summary_large_image"` |
| `seo.sitemap` | `false` で `sitemap.xml` 生成を無効化 |
| `llmsTxt.enabled` | `llms.txt`（ページ索引）を生成 |
| `llmsTxt.full` | `llms-full.txt`（全ページ本文結合）も生成 |

生成ファイルと `static/` 内の同名ファイルが衝突する場合は、書き込み前にビルドエラーになります。

## 多言語対応（i18n）

この公式サイト自体も日本語（`ja`）・英語（`en`）・中国語（`zh`）の 3 言語構成でビルドしています。

```json {4,5} showLineNumbers
{
  "lang": "ja",
  "i18n": {
    "defaultLocale": "ja",
    "locales": ["ja", "en", "zh"],
    "prefixDefaultLocale": false,
    "fallbackToDefault": false,
    "browserLanguageBanner": true,
    "localeConfigs": {
      "ja": {
        "label": "日本語",
        "htmlLang": "ja",
        "docsDir": "docs",
        "title": "independoc",
        "nav": [{ "label": "使い方", "href": "/guides/getting-started/" }]
      },
      "en": {
        "label": "English",
        "htmlLang": "en",
        "docsDir": "i18n/en/docs",
        "title": "independoc",
        "nav": [{ "label": "Guides", "href": "/guides/getting-started/" }]
      },
      "zh": {
        "label": "中文",
        "htmlLang": "zh-CN",
        "docsDir": "i18n/zh/docs",
        "title": "independoc",
        "nav": [{ "label": "使用指南", "href": "/guides/getting-started/" }]
      }
    }
  }
}
```

| キー | 型 | デフォルト | 説明 |
|---|---|---|---|
| `i18n.defaultLocale` | `string` | `lang` | 既定ロケール。`prefixDefaultLocale: false` では `/` 配下に出力 |
| `i18n.locales` | `string[]` | `[]` | 生成するロケール一覧。`defaultLocale` を必ず含める |
| `i18n.prefixDefaultLocale` | `boolean` | `false` | `true` では既定ロケールも `/<locale>/` 配下に出力し、ルートに言語判定付きリダイレクトページを生成 |
| `i18n.fallbackToDefault` | `boolean` | `true` | 非デフォルトロケールに無い同相対パス文書をデフォルトロケールから生成し、未翻訳バナーと `data-fallback-locale` を付ける |
| `i18n.browserLanguageBanner` | `boolean` | `false` | ブラウザの優先言語に合う翻訳ページへの案内バーを1回だけ表示。無効時はバー用データも出力しない |
| `i18n.localeConfigs` | `object` | `{}` | ロケールごとの上書き設定 |

`browserLanguageBanner` は本文や `Accept-Language` から現在ページの言語を推測しません。ビルド時に各HTMLへ埋め込んだ現在ロケールと翻訳ページURLを、ブラウザの `navigator.languages` と照合します。強制リダイレクトやURL書き換えはせず、表示したことは `localStorage` に記録して再表示しません。利用者が言語切替 UI で手動選択した場合も、その選択を優先してバーを抑止します。同じページの翻訳が存在しない場合は、その言語トップへは誘導せず、バーは表示されません。

`localeConfigs.<locale>` では次のキーを指定できます。

| キー | 説明 |
|---|---|
| `label` | 言語切替 UI に表示する名前。既定はロケールコード |
| `htmlLang` | そのロケールの `<html lang="...">`。既定では既定ロケールが `lang`、他ロケールはロケールコード |
| `dir` | `"ltr"` または `"rtl"`。既定は `"ltr"` |
| `docsDir` | 翻訳Markdownのルート。既定では既定ロケールが `docsDir`、他ロケールが `i18n/<locale>/docs` |
| `title` / `tagline` | サイトタイトルと説明文のロケール別上書き |
| `nav` | ナビゲーションリンクのロケール別上書き |
| `footer` | フッター文字列のロケール別上書き。`false` / `null` でそのロケールだけ無効化 |
| `messages` | 検索・コピー・404などのUI文言の上書き |
| `editBaseUrl` | Edit this page リンクのロケール別上書き |
| `versionDocsDirs` / `versionEditBaseUrls` | バージョンごとの翻訳ディレクトリと編集リンク上書き |

検索インデックスはロケールごとに分離されます（例：`/search-index.json` と `/en/search-index.json`、分割モードでは `search-manifest.json`）。言語切替 UI と `hreflang` メタが自動出力されます。ロケールコードは `../` や `/` を含められません。

## ドキュメントバージョニング

```json
{
  "versions": {
    "current": { "label": "Next", "path": "next" },
    "latest": "v2",
    "items": [
      { "name": "v2", "label": "v2.x (Latest)", "docsDir": "versioned_docs/v2", "path": "" },
      { "name": "v1", "label": "v1.x", "docsDir": "versioned_docs/v1", "path": "v1", "banner": "unmaintained" }
    ]
  }
}
```

`latest` のバージョンが `/` に出力され、`current` と他バージョンは `/<path>/` 配下に出力されます。各バージョンは独立したサイドバー・前後ナビ・検索インデックスを持ち、バージョン切替 UI と旧バージョン／未リリースバナーが自動挿入されます。バージョン識別子とパスは `../` や区切り文字を含められず、出力パス衝突はビルド時に拒否されます。

## ページ下部リンクとモバイルナビゲーション

```json
{
  "bottomLink": {
    "label": "GitHub — stakme/independoc",
    "href": "https://github.com/stakme/independoc"
  }
}
```

`bottomLink` を設定すると、各ページ本文下部（ページネーションの後）に任意テキストのリンクを表示します。省略または `null` の場合は出力されません。`href` は外部 URL またはサイト内パスを指定でき、危険なスキームは除去されます。

画面上部の `nav` リンクは、幅 820px 以下ではヘッダーから退避し、ハンバーガーメニューで開くサイドバー先頭にも表示されます。
