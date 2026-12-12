---
title: 配置参考
sidebar_position: 1
description: independoc.config.json、Frontmatter 与 _category.json 的完整配置项说明
tags: [配置, 多语言, seo, 版本管理]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/zh/docs/reference/01-configuration.md
---

# 配置参考

在项目根目录放置 `independoc.config.json`（或 ESM 格式的 `independoc.config.mjs` / `independoc.config.js`），`independoc` 将自动读取配置。

## 站点配置文件（`independoc.config.json`）

```json title="independoc.config.json" showLineNumbers
{
  "title": "independoc",
  "tagline": "无外部依赖的静态文档站点生成器。",
  "docsDir": "docs",
  "staticDir": "static",
  "outDir": "dist",
  "basePath": "/",
  "lang": "zh-CN",
  "onBrokenLinks": "error",
  "customCss": "/site-custom.css",
  "customScripts": ["/hello-counter.js"],
  "showLastUpdated": true,
  "nav": [
    { "label": "使用指南", "href": "/guides/getting-started/" },
    { "label": "GitHub", "href": "https://github.com/stakme/independoc" }
  ]
}
```

| 配置项 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `title` | `string` | `"Documentation"` | 站点标题（用于导航栏和 `<title>`） |
| `tagline` | `string` | `""` | 页面未定义 `description` 时的默认 `<meta name="description">` |
| `docsDir` | `string` | `"docs"` | Markdown 文档根目录 |
| `staticDir` | `string` | `"static"` | 原样复制到 `outDir` 的静态资源目录 |
| `outDir` | `string` | `"dist"` | 静态输出目录（与源码或项目根目录重叠的路径会被拒绝） |
| `basePath` | `string` | `"/"` | 子路径部署前缀（例如 `"/independoc/"`） |
| `lang` | `string` | `"en"` | `<html lang="...">` 属性值 |
| `onBrokenLinks` | `"error" \| "warn" \| "ignore"` | `"warn"` | 检测到损坏链接、锚点或导航链接时的处理策略 |
| `includeDrafts` | `boolean` | `false` | 是否包含 `draft: true` 的草稿文档 |
| `search.mode` | `"simple" \| "sharded"` | `"simple"` | 静态全文搜索索引的传输方式 |
| `sidebar.initialState` | `"expanded" \| "collapsed"` | `"expanded"` | 侧边栏分类的初始状态；设为 `"collapsed"` 时默认仅显示顶级分类 |
| `nav` | `Array<{ label, href }>` | `[]` | 顶部导航栏链接列表 |
| `redirects` | `Object<string, string>` | `{}` | 从旧路径到新路径的静态跳转。生成考虑 `basePath` 的跳转页面，并在 JavaScript 可用时保留 `#fragment`。拒绝链式跳转、外部 URL 以及带 query/fragment 的路径 |
| `footer` | `string \| false \| null` | `""` | 正文最底部显示的可选页脚文本（默认隐藏；仅在传入非空字符串时显示，可用 `""`、`false` 或 `null` 在全局或单语言下关闭） |
| `bottomLink` | `{ label, href } \| null` | `null` | 分页导航下方显示的可选底部链接 |
| `customCss` | `string` | `""` | 额外加载的自定义样式路径（如 `static/` 下的文件） |
| `customScripts` | `string[]` | `[]` | 用于注册自定义 Web Components 的 ESM 脚本路径数组 |

## Frontmatter 字段

在 Markdown 文件开头通过 `---` 区块配置单页元数据（支持 `# ...` 行内注释）。

```yaml showLineNumbers
---
title: 页面标题
sidebar_label: 侧边栏简短名称
sidebar_position: 1
description: 显示在搜索结果和 meta description 中的摘要
slug: /custom-url/
tags: [指南, 架构]
image: /og-image.svg
custom_edit_url: https://github.com/stakme/independoc/edit/main/docs/example.md
draft: false # 设为 true 时从正式构建中排除
sidebar_hidden: false
---
```

若 `slug` 中包含 `.` 或 `..` 路径段，或者不同文件映射到相同的路由/输出路径（包括 `static/` 与 `docs/` 同名资源冲突），构建会在写入磁盘前报错中止。

## 侧边栏初始状态

```json
{
  "sidebar": {
    "initialState": "collapsed"
  }
}
```

`sidebar.initialState` 的默认值为 `"expanded"`，会按各 `_category.json` 中的 `collapsed` 配置展开未折叠的分类。设为 `"collapsed"` 后，无论单个 `_category.json` 如何配置，所有分类默认都处于折叠状态，初始仅显示顶级分类。包含当前页面的分类也不会自动展开，读者可按需逐层打开。

## 分类配置（`_category.json`）

在 `docs/` 子目录中放置 `_category.json` 可自定义侧边栏分类显示。

```json title="i18n/zh/docs/guides/_category.json"
{
  "label": "使用指南",
  "position": 1,
  "collapsed": false
}
```

## 阅读与运维体验配置

```json
{
  "breadcrumbs": true,
  "editBaseUrl": "https://github.com/stakme/independoc/edit/main/docs/",
  "showLastUpdated": true
}
```

| 配置项 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `breadcrumbs` | `boolean` | `true` | 根据侧边栏层级自动生成面包屑导航 |
| `editBaseUrl` | `string` | `""` | 显示“编辑此页”链接；可在 Frontmatter 中用 `custom_edit_url` 单独覆盖或设为 `null` 隐藏 |
| `showLastUpdated` | `boolean` | `false` | 优先通过 `git log -1 --format=%cI` 获取最后更新时间，非 Git 目录自动回退到文件 `mtime` |

右侧本页目录（ToC）会自动通过 `IntersectionObserver` 跟随滚动高亮当前章节。

## 标签配置

```json
{
  "tags": {
    "enabled": true,
    "baseRoute": "/tags/"
  }
}
```

当文档包含 Frontmatter `tags` 时，会自动生成页内标签徽章、`/tags/` 标签总览页与 `/tags/<slug>/` 标签文章列表页。标签经过 `slugify()` 规范化，原生支持中文与日文标签，并支持在搜索框中使用 `tag:<关键词>` 进行筛选。

| 配置项 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `tags.enabled` | `boolean` | `true` | 是否生成标签页与标签徽章。也可以直接设置 `tags: false` 禁用 |
| `tags.baseRoute` | `string` | `"/tags/"` | 标签总览页与单个标签页的基础路径 |

## 静态全文搜索

```json
{
  "search": { "mode": "sharded" }
}
```

- **`simple`（默认）** — 打开搜索时，会一次下载当前语言与版本的 `search-index.json`。适合文档量较小的网站。
- **`sharded`** — 打开搜索时只下载 `search-manifest.json`。输入后按需获取匹配的索引分片，排序后最多再获取12条文档数据。同一搜索对话框内会复用已下载的数据。搜索文件会生成在各语言与版本目录下，因此请完整部署构建输出。

在8页真实文档中，首次标识符搜索的传输量约为38 kB（`simple`）和135 kB（`sharded`）。在日英混排的1万页合成文档中，罕见标识符在 `simple` 下约需8.0 MB、1次请求，而在 `sharded` 下约为87 kB、8次请求。高频词在分片后仍约需695 kB、16次请求，单字符约需138 kB、14次请求；站点总生成体积约从69 MB增加到123 MB。

小型网站可以使用 `simple`。较大的网站应根据读者常用查询比较传输量、请求数与托管容量。分片目标为未压缩64 KiB；单个高频词超出目标时会单独成为一个文件。可在仓库根目录运行 `node scripts/benchmark-search.js` 重新测量。

## SEO 与 AI 代理输出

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

| 配置项 | 说明 |
|---|---|
| `siteUrl` | `http:` / `https:` 站点源地址，用于生成绝对路径的 `canonical`、`og:url` 与 `sitemap.xml` |
| `seo.ogImage` | 全站默认 OGP 分享图（可在单页 Frontmatter 用 `image` 覆盖） |
| `seo.twitterCard` | `twitter:card` meta 标签的值，默认为 `"summary_large_image"` |
| `seo.sitemap` | 设为 `false` 可关闭 `sitemap.xml` 生成 |
| `llmsTxt.enabled` | 生成 `llms.txt` 文档索引 |
| `llmsTxt.full` | 同时生成包含全站 Markdown 正文的 `llms-full.txt` |

若自动生成的文件与 `static/` 下同名文件冲突，构建会提前报错。

## 多语言支持（i18n）

本官方网站自身即使用日语（`ja`）、英语（`en`）与中文（`zh`）三语配置构建。

```json showLineNumbers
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

| 配置项 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `i18n.defaultLocale` | `string` | `lang` | 默认语言。`prefixDefaultLocale` 为 `false` 时输出在 `/` 下 |
| `i18n.locales` | `string[]` | `[]` | 要生成的语言列表，必须包含 `defaultLocale` |
| `i18n.prefixDefaultLocale` | `boolean` | `false` | 设为 `true` 时，默认语言也输出到 `/<locale>/`，并在 `/` 生成语言自动跳转页 |
| `i18n.fallbackToDefault` | `boolean` | `true` | 用默认语言生成缺失的同路径翻译页，并附加未翻译提示与 `data-fallback-locale` |
| `i18n.browserLanguageBanner` | `boolean` | `false` | 当浏览器优先语言匹配其他翻译页时，只显示一次语言提示条。关闭时不输出提示条数据 |
| `i18n.localeConfigs` | `object` | `{}` | 各语言的覆盖配置 |

`browserLanguageBanner` 不会根据页面正文或 `Accept-Language` 推测当前页面语言。它会将浏览器 `navigator.languages` 与构建时嵌入各HTML的当前语言及翻译页URL进行比较。不会强制重定向或改写URL；显示一次后会记录在 `localStorage` 中，用户手动使用语言切换器后也会抑制提示条。如果当前页面没有对应翻译，提示条不会显示，也不会转而链接到该语言首页。

`localeConfigs.<locale>` 支持以下配置项。

| 配置项 | 说明 |
|---|---|
| `label` | 语言切换器中的显示名称，默认为语言代码 |
| `htmlLang` | 该语言的 `<html lang="...">`。默认语言继承 `lang`，其他语言默认使用语言代码 |
| `dir` | `"ltr"` 或 `"rtl"`，默认为 `"ltr"` |
| `docsDir` | 翻译 Markdown 根目录。默认语言使用 `docsDir`，其他语言默认使用 `i18n/<locale>/docs` |
| `title` / `tagline` | 按语言覆盖站点标题与描述 |
| `nav` | 按语言覆盖导航链接 |
| `footer` | 按语言覆盖页脚文本。`false` / `null` 可只关闭该语言的页脚 |
| `messages` | 覆盖搜索、复制、404等界面文案 |
| `editBaseUrl` | 按语言覆盖“编辑此页”链接 |
| `versionDocsDirs` / `versionEditBaseUrls` | 按版本覆盖翻译目录与编辑链接 |

每种语言拥有独立的搜索索引（`/search-index.json`、`/en/search-index.json`、`/zh/search-index.json`），并自动生成语言切换器与 `hreflang` 标签。语言代码不能包含 `../` 或 `/`。

## 文档版本管理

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

`latest` 版本输出在根路径 `/`，`current` 与历史版本输出在 `/<path>/` 下。每个版本均具备独立的侧边栏、上下页导航与搜索索引，并自动提供版本切换下拉菜单与旧版本/未发布提示横幅。

## 页面底部链接与移动端导航

```json
{
  "bottomLink": {
    "label": "GitHub — stakme/independoc",
    "href": "https://github.com/stakme/independoc"
  }
}
```

配置 `bottomLink` 后，每个页面分页导航下方都会渲染该链接。在宽度不超过 820px 的屏幕上，顶部 `nav` 链接会自动折叠进汉堡菜单打开的侧边栏顶部。
