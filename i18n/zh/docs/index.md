---
title: independoc
description: 无外部依赖的静态文档站点生成器
tags: [概览, 零依赖]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/zh/docs/index.md
---

# independoc

`independoc` 是基于 Node.js 22 及以上标准 API 与 Web 标准（HTML / CSS / Web Components）运行的静态文档站点生成器。`package.json` 中的 `dependencies` 和 `devDependencies` 均为 0。

本站自身即由 `independoc` 构建，包含多语言切换（日本語 / English / 中文）、`⌘K`（`Ctrl+K`）本地全文搜索、深色模式、[标签页](/tags/) 与 [llms.txt](/llms.txt)。

<div id="零依赖在当下的价值"></div>

<div id="日常用-markdown有需要就写-html"></div>

## 设计原则

- **无外部包依赖**：构建、开发服务器、测试与浏览器端资源均仅依赖标准能力与内置实现，减少因依赖升级或破坏性变更带来的维护负担，便于长期以相同方式重新构建。
- **日常用 Markdown，按需使用 HTML / Web Components**：常规文档内容用 Markdown 编写，仅在需要额外排版或交互 UI 时直接编写标准 HTML 或 Web Components。使用 AI 编写和维护文档时，也无需额外学习专用模板语法。

详细说明见 [零依赖设计](./guides/01-zero-dependency-design.md)。

<div id="核心特性"></div>

## 主要功能

| 功能 | 说明 |
|---|---|
| Markdown + HTML | 内置 CommonMark 核心、GFM、Admonitions 解析器，支持原生 HTML 与 Web Components |
| 内置组件 | `<nd-tabs>`、`<nd-callout>`、`<nd-card-grid>`、`<nd-steps>`、`<nd-file-tree>`、`<nd-details>`、`<nd-badge>`（仅在使用对应元素的页面加载 `components.js`） |
| 语法高亮 | 构建时静态词法高亮、行高亮、行号与 diff 展示 |
| 多语言支持（i18n） | 分语言构建、语言切换器、`hreflang` 标签、独立搜索索引 |
| 本地搜索与标签 | 构建时静态 JSON 索引（`simple` / `sharded`）、`<dialog>` 搜索框、CJK 2-gram、`tag:` 筛选与 `/tags/` 页面 |
| 导航与运维辅助 | 基于目录结构的自动侧边栏、面包屑、目录滚动联动、编辑链接、最后更新时间与版本管理 |
| SEO 与 AI 输出 | `sitemap.xml`、canonical / OGP 元标签、`llms.txt` 与 `llms-full.txt` |
| 链接检查与开发服务器 | 内部链接与标题锚点校验，以及 `node:http` + `fs.watch` + SSE 自动刷新 |

<div id="文档导览"></div>

## 文档目录

- [快速开始](./01-getting-started.md) — 运行要求、`init` / `serve` / `build` / `check` 命令与目录规则
- [Markdown 语法与组件示例](./02-markdown-and-components.md) — 支持的 Markdown 语法与内置 Web Components 示例
- [配置参考](./03-configuration.md) — `independoc.config.json`、Frontmatter、多语言、标签、SEO 与版本管理配置
- [CLI 与 API](./04-cli-and-api.md) — 命令行选项、版本快照与 Node.js ESM API
- [零依赖设计](./guides/01-zero-dependency-design.md) — 无外部依赖结构以及构建与开发服务器说明
- [自定义 Web Components 指南](./guides/02-custom-components.md) — 使用单个原生 JS 文件添加自定义元素的步骤与示例
- [部署到 GitHub Pages 与静态托管平台](./guides/03-deployment.md) — GitHub Actions 与常见静态托管配置
