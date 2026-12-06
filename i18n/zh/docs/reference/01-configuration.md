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

```json title="independoc.config.json" {9,11,12} showLineNumbers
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
| `seo.sitemap` | 设为 `false` 可关闭 `sitemap.xml` 生成 |
| `llmsTxt.enabled` | 生成 `llms.txt` 文档索引 |
| `llmsTxt.full` | 同时生成包含全站 Markdown 正文的 `llms-full.txt` |

若自动生成的文件与 `static/` 下同名文件冲突，构建会提前报错。

## 多语言支持（i18n）

本官方网站自身即使用日语（`ja`）、英语（`en`）与中文（`zh`）三语配置构建。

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

- 默认语言（`defaultLocale`）默认输出在 `/` 下，其余语言输出在 `/<locale>/` 下。
- 设置 `prefixDefaultLocale: true` 时，所有语言都会加上 `/<locale>/` 前缀，并在 `/` 生成语言自动跳转页。
- 设置 `fallbackToDefault: true` 时，未翻译的页面会自动回退到默认语言并显示未翻译提示横幅。
- 设置 `browserLanguageBanner: true` 时，如果浏览器语言与当前页面语言不同，会显示一次指向匹配语言页面的提示条。不会强制重定向；显示一次后会记录在 `localStorage` 中，之后不再显示。默认关闭，关闭时不会输出提示条数据。
- 每种语言拥有独立的搜索索引（`/search-index.json`、`/en/search-index.json`、`/zh/search-index.json`），并自动生成语言切换器与 `hreflang` 标签。
- 可通过 `localeConfigs.<locale>.messages` 自定义各语言界面文案。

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
