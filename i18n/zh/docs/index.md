---
title: independoc
description: 完全零依赖的静态文档站点生成器：日常用 Markdown，需要更多表现力时直接使用标准 HTML 与 Web Components
tags: [概览, 零依赖]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/zh/docs/index.md
---

# independoc

<div class="site-hero">
  <span class="site-hero__eyebrow">0 npm dependencies · Node.js 22+ · Markdown + HTML</span>
  <p class="site-hero__title">完全零依赖的静态文档站点生成器</p>
  <p class="site-hero__lead">
    仅依赖 Node.js 标准 API 与 Web 标准。日常用 Markdown 写作，需要更丰富的表现力时直接编写标准 HTML 或 Web Components，以极低成本长期维护文档站点。
  </p>
  <div class="site-hero__actions">
    <a class="site-btn site-btn--primary" href="getting-started/">快速开始 →</a>
    <a class="site-btn" href="guides/zero-dependency-design/">了解设计理念</a>
    <a class="site-btn" href="markdown-and-components/">语法与 HTML / 组件</a>
  </div>
</div>

:::tip[本站本身即由 independoc 构建]
您当前浏览的官方文档站点正是使用外部依赖为 0 的 `independoc` 构建而成。您可以在右上角体验多语言切换（日本語 / English / 中文），按 `⌘K`（或 `Ctrl+K`）体验支持 `tag:` 筛选与中文 2-gram 的本地全文搜索，切换深色模式，或访问 [标签页](/tags/) 与 [llms.txt](/llms.txt)。
:::

## 零依赖在当下的价值

`independoc` 坚持 **`dependencies: 0` 与 `devDependencies: 0`** 的完全零依赖设计。

在现代软件项目中，仅仅为了维护文档站点，往往就要不断处理与文档内容无关的依赖升级、破坏性变更以及供应链安全告警。`independoc` 不引入任何外部包，只使用 Node.js 标准 API 和浏览器原生标准，主动在功能复杂度上做出取舍。正是这种克制与简洁，让文档站点即便几年后再次打开，也能开箱即用、稳定构建。

## 日常用 Markdown，有需要就写 HTML

过去，为了避免手写 HTML 或 Web Components 的繁琐，文档工具常常会设计各种专用扩展语法与编译器。但在今天，编写和维护文档本身已经越来越多地由 AI 来承担。

如果由 AI 来编写标记，直接输出标准 HTML 或 Web Components 并不构成负担。**日常内容用 Markdown，需要更丰富交互或排版时直接使用标准 HTML 与 Web Components** —— 这种简单的组合已经足够实用。详情请参阅 [零依赖设计理念](./guides/01-zero-dependency-design.md)。

## 核心特性

| 功能 | 实现方式 | 外部 npm 依赖 |
|---|---|---:|
| **Markdown + HTML** | 内置 CommonMark 核心 + GFM + Admonitions 解析器 + 原生 HTML / Web Components | **0** |
| **内置组件** | 标准 Web Components（`<nd-tabs>`、`<nd-card-grid>`、`<nd-steps>`、`<nd-file-tree>` 等）与自定义元素 | **0** |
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
  <nd-card title="2. Markdown 与 HTML / 组件" href="./02-markdown-and-components.md">
    掌握提示框、选项卡、卡片、步骤列表、文件树、原生 HTML 及代码块行装饰写法。
  </nd-card>
  <nd-card title="3. 配置参考" href="./03-configuration.md">
    完整介绍 `independoc.config.json`、多语言、标签、SEO、版本管理与 Frontmatter。
  </nd-card>
  <nd-card title="4. CLI 与 API" href="./04-cli-and-api.md">
    查看所有命令行选项、版本快照命令以及 Node.js ESM 编程 API。
  </nd-card>
  <nd-card title="5. 零依赖设计理念" href="./guides/01-zero-dependency-design.md">
    零依赖在现代开发中的意义，以及 AI 时代“基本用 Markdown、有需要就写 HTML”的设计思路。
  </nd-card>
  <nd-card title="6. 自定义 Web Components 指南" href="./guides/02-custom-components.md">
    仅用一个原生 JS 文件为文档添加团队专属交互组件与在线演示。
  </nd-card>
</nd-card-grid>
