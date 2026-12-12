---
title: CLI 与 API
sidebar_position: 2
description: independoc 命令行工具选项列表与 Node.js ESM 编程 API
tags: [cli, api, 版本管理]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/zh/docs/reference/02-cli-and-api.md
---

# CLI 与 API

`independoc` 既可以作为命令行工具直接运行，也可以作为 Node.js（ESM）模块在脚本中调用。

## CLI 命令一览

```bash
independoc <command> [options]
```

| 命令 | 说明 |
|---|---|
| `build` | 生成静态文档站点（`HTML` / `CSS` / `JS` / 搜索索引 / `sitemap.xml` / `llms.txt` / `404.html`） |
| `serve` | 启动支持文件监听与 SSE 实时重载的本地预览服务器 |
| `check` | 不输出文件，校验 Markdown、重复路由、内部链接、锚点与导航配置 |
| `init [dir]` | 生成最小化的 `independoc.config.json` 与示例 `docs/` 目录 |
| `version <name>` | 将当前 `docsDir` 快照复制到 `versioned_docs/<name>/` |

### 常用选项

| 选项 | 默认值 | 说明 |
|---|---|---|
| `-c, --config <path>` | `independoc.config.json` | 配置文件路径 |
| `-d, --docs <dir>` | `docs` | 源 Markdown 目录 |
| `-o, --out <dir>` | `dist` | 输出静态站点目录 |
| `-b, --base <path>` | `/` | 子路径部署前缀（例如 `/independoc/`） |
| `--site-url <url>` | 配置值 | 用于 canonical、sitemap 与 llms URL 的绝对站点源地址 |
| `-p, --port <number>` | `3000` | `serve` 监听端口 |
| `--host <address>` | `127.0.0.1` | `serve` 绑定地址（支持 `::1` 等 IPv6） |
| `--include-drafts` | `false` | 包含标记为 `draft: true` 的草稿页面 |
| `--strict-links` | `false` | 发现损坏链接或锚点时直接以错误退出 |
| `--write-link-manifest <file>` | — | 在 `build` 时将公开页面路径和标题 ID 保存为 JSON |
| `--against <file>` | — | 在 `check` 时检查上次发布的 URL |
| `-v, --version` | — | 显示版本号 |
| `-h, --help` | — | 显示帮助信息 |

## 检查已发布的链接

修改标题后，即使站内链接全部有效，指向 `/guide/#install` 的外部书签也可能失效。

1. 构建发布版本时生成 JSON，发布成功后将其保存在 Git 或 CI 构建产物中。请放在每次构建都会替换的 `dist/` 目录之外。
2. 下次修改时，使用上次发布的文件进行检查。如果是有意删除，请确认差异，并在下次发布成功后更新基准文件。

```bash
independoc build --strict-links --write-link-manifest public-links.json
```

```bash
independoc check --against public-links.json
```

检查失败时，每个缺失的页面显示一行旧 URL。如果只是标题消失，则显示带片段的旧 URL。配置了 `redirects` 时，只要目标页正文保留相同的 ID 即可通过。

路径区分语言和版本，并包含标签页和重定向来源。报告只添加一次原来的 `basePath`。JSON 不包含正文、模板 ID 或草稿，即使指定了 `--include-drafts` 也会排除草稿。检查不会写入文件，也不会发送外部请求。

## 编程 API（ESM）

可在自定义构建脚本或 CI 流程中直接导入调用。

```js title="scripts/build-docs.mjs" {4,8} showLineNumbers
import { buildSite, startDevServer, renderMarkdown } from 'independoc';

// 1. 静态构建
const result = await buildSite({
  cwd: process.cwd(),
  overrides: {
    basePath: '/independoc/',
    onBrokenLinks: 'error',
  },
});
console.log(`${result.pageCount} pages built in ${result.durationMs}ms`);

// 2. 单独渲染 Markdown
const { html, headings, customElements } = renderMarkdown('# 你好\n\n<nd-badge>Zero Dep</nd-badge>');
console.log({ headings, customElements, htmlLength: html.length });
```

### 导出函数列表

- `buildSite(options)` — 静态站点构建（传入 `write: false` 可仅执行校验）
- `startDevServer(options)` — 启动开发预览服务器（返回 `{ server, url, port, close }`）
- `loadConfig(options)` / `normalizeBasePath(raw)` / `withBasePath(href, basePath)` — 配置与 URL 工具
- `parseFrontmatter(source)` — Frontmatter 解析
- `renderMarkdown(markdown, options)` / `sanitizeUrl(url)` / `slugify(text)` / `parseLineRanges(raw)` — Markdown 渲染
- `highlightCode(code, lang)` / `highlightCodeLines(code, lang)` — 构建时语法高亮
- `discoverDocs(docsDirAbs, options)` — 文档扫描与侧边栏构建
- `buildSearchIndex(pages, options)` / `htmlToPlainText(html)` — 搜索索引生成
- `checkLinks(params)` / `createLinkResolver(params)` — 内部链接与锚点校验
- `normalizeI18nConfig(config)` / `normalizeVersionsConfig(config)` / `createBuildContexts(config)` — 多语言与版本上下文解析
- `buildSitemapXml(pages, config)` / `buildLlmsTxt(contextResults, config)` / `buildLlmsFullTxt(contextResults, config)` — SEO 与 LLM 文件生成

## 版本快照命令

```bash
independoc version v1
```

该命令会将当前 `docsDir` 递归复制到 `versioned_docs/<name>/`，并打印可添加到 `independoc.config.json` 的示例片段。若目标目录已存在或版本名不安全（如 `../foo`），命令会安全拒绝且不覆盖任何已有文件。
