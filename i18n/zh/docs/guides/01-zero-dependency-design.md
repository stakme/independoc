---
title: 零依赖设计理念
sidebar_position: 1
description: 基于纯 Node.js 与 Web Components 实现完全零外部依赖的架构设计与安全考量
tags: [架构, 零依赖]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/zh/docs/guides/01-zero-dependency-design.md
---

# 零依赖设计理念

`independoc` 旨在帮助团队和开源项目长期稳定地维护技术文档，免受外部 npm 依赖频繁升级与供应链风险的困扰。

## 1. 在三个层面坚持“真正的零依赖”

不通过预打包隐藏依赖，也不引入外部 CDN，而是在以下三个层面全部保持外部包依赖为 **0**：

- **构建阶段**：仅使用 Node.js 22+ 标准模块（`node:fs`、`node:path`、`node:util`、`node:child_process`），无需 `npm install`。
- **开发与测试阶段**：基于 `node:http` + `fs.watch` + SSE 的开发服务器，以及 `node --test` 自动化测试，`devDependencies` 同样为 **0**。
- **浏览器交付阶段**：不依赖外部字体、外部 CDN 或前端框架，仅靠静态 HTML 与 CSS 即可完整呈现正文与导航。

## 2. 为什么选择 Web Components 而不是 React / MDX

引入 JSX 或 MDX 通常意味着需要整套编译器与打包工具链；而技术文档中常见的交互元素（提示框、选项卡、卡片、步骤列表、文件树、折叠面板、小型交互演示）完全可以通过 **Markdown 内嵌标准 HTML 与浏览器原生 Web Components（Custom Elements）** 简洁实现。

- 可在 `<nd-tabs>`、`<nd-card-grid>`、`<nd-callout>` 等标签内直接嵌套标准 Markdown
- `components.js` 仅在页面包含 `<nd-*>` 元素时自动加载
- 团队自定义组件只需在 `static/` 下添加一个原生 JS 文件（参见 [自定义 Web Components 指南](./02-custom-components.md)）

## 3. 禁用 JavaScript 依然可用的渐进增强

- **正文、标题、目录、语法高亮、提示框、面包屑与标签页**：全部在构建阶段输出为静态 HTML。
- **侧边栏分类折叠与语言/版本切换器**：采用原生 `<details>` / `<summary>` 与普通 `<a href>` 链接实现。
- **移动端抽屉导航**：基于隐藏复选框、`<label>` 与 CSS 实现，在窄屏环境下即便关闭 JavaScript 也能自由浏览全站。

## 4. 构建与开发服务器安全防护

- **源码目录保护**：当 `outDir` 与项目根目录、任意语言/版本的 `docsDir`、`staticDir` 或配置文件重叠（包含符号链接真实路径）时，构建前直接拒绝执行。
- **产物路径冲突检测**：写入前统一校验输出清单，防止重复路由或文件/目录同名冲突。
- **原子暂存替换**：先输出到临时目录，全部完成后再原子替换目标目录，构建失败不会破坏已有产物。
- **开发服务器加固**：默认本地回环绑定时校验 `Host` 请求头（防范 DNS 重绑定），并防止目录穿越与本地绝对路径泄露。
