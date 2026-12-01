---
title: independoc
description: 完全零依赖的静态文档站点生成器，基于 Node.js 标准 API 与 Web Components 构建
tags: [概览, 零依赖]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/zh/docs/index.md
---

# independoc

<div class="site-hero">
  <span class="site-hero__eyebrow">0 npm dependencies · Node.js 22+ · Web Standards</span>
  <p class="site-hero__title">完全零依赖的静态文档站点生成器</p>
  <p class="site-hero__lead">
    仅依赖 Node.js 标准 API 与浏览器原生的 Web Components，无需 <code>npm install</code>，也无需频繁维护外部依赖。
  </p>
  <div class="site-hero__actions">
    <a class="site-btn site-btn--primary" href="getting-started/">快速开始 →</a>
    <a class="site-btn" href="markdown-and-components/">语法与组件</a>
    <a class="site-btn" href="guides/deployment/">部署到 GitHub Pages</a>
  </div>
</div>

:::tip[本站本身即由 independoc 构建]
您当前浏览的官方文档站点正是使用外部依赖为 0 的 `independoc` 构建而成。您可以在右上角体验多语言切换（日本語 / English / 中文），按 `⌘K`（或 `Ctrl+K`）体验支持 `tag:` 筛选与中文 2-gram 的本地全文搜索，切换深色模式，或访问 [标签页](/tags/) 与 [llms.txt](/llms.txt)。
:::

## 为什么选择零依赖？

`independoc` 坚持 **`dependencies: 0` 与 `devDependencies: 0`** 的完全零依赖设计。克隆仓库后无需执行 `npm install` 即可直接构建、预览和运行测试，在长期维护技术文档时将依赖升级负担与供应链风险降到最低。

## 核心特性

| 功能 | 实现方式 | 外部 npm 依赖 |
|---|---|---:|
| **Markdown → HTML** | 内置 CommonMark 核心 + GFM + Admonitions 解析器 | **0** |
| **组件嵌入** | 标准 Web Components（`<nd-tabs>`、`<nd-card-grid>`、`<nd-steps>`、`<nd-file-tree>` 等）与自定义元素 | **0** |
| **语法高亮** | 构建时词法高亮、行高亮、行号与 diff 展示（零客户端 JS） | **0** |
| **多语言支持（i18n）** | 分语言构建、语言切换器、`hreflang` 元数据、独立搜索索引 | **0** |
| **本地搜索与标签** | 构建时静态 JSON 索引、原生 `<dialog>`、CJK 2-gram、`tag:` 搜索与静态 `/tags/` 页面 | **0** |
| **阅读与运维体验** | 自动侧边栏、面包屑导航、目录滚动高亮、编辑链接、最后更新时间与版本管理 | **0** |
| **SEO 与 AI 代理输出** | 自动生成 `sitemap.xml`、canonical / OGP 元标签、`llms.txt` 与 `llms-full.txt` | **0** |
| **链接检查与开发服务器** | 内部链接/锚点校验，以及 `node:http` + `fs.watch` + SSE 实时重载 | **0** |

## 文档导览

<nd-card-grid cols="2">
  <nd-card title="1. 快速开始" href="./01-getting-started.md">
    了解 `init` / `serve` / `build` / `check` 基本命令以及目录路由规则。
  </nd-card>
  <nd-card title="2. Markdown 与 Web Components" href="./02-markdown-and-components.md">
    掌握提示框、选项卡、卡片、步骤列表、文件树及代码块行装饰写法。
  </nd-card>
  <nd-card title="3. 配置参考" href="./03-configuration.md">
    完整介绍 `independoc.config.json`、多语言、标签、SEO、版本管理与 Frontmatter。
  </nd-card>
  <nd-card title="4. CLI 与 API" href="./04-cli-and-api.md">
    查看所有命令行选项、版本快照命令以及 Node.js ESM 编程 API。
  </nd-card>
  <nd-card title="5. 自定义 Web Components 指南" href="./guides/02-custom-components.md">
    无需 React 或打包工具，仅用一个原生 JS 文件为文档添加交互式组件。
  </nd-card>
  <nd-card title="6. GitHub Pages 部署指南" href="./guides/03-deployment.md">
    无需 `npm install` 的 GitHub Actions 自动部署流程与其他静态托管方式。
  </nd-card>
</nd-card-grid>
