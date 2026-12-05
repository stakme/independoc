---
title: 零依赖设计
sidebar_position: 1
description: 无外部依赖架构以及 Markdown 与 HTML / Web Components 的分工
tags: [架构, 零依赖]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/zh/docs/guides/01-zero-dependency-design.md
---

<div id="零依赖设计理念"></div>

# 零依赖设计

`independoc` 采用无外部包依赖的架构，并以 Markdown 为主、按需直接使用标准 HTML 与 Web Components。

<div id="1-零依赖在当下的价值"></div>

## 1. 不引入外部包依赖的原因

当文档工具链依赖大量外部包时，即使只是修改少量文档内容，也经常需要处理依赖更新、主版本破坏性变更或安全告警。

`independoc` 将 `dependencies` 和 `devDependencies` 均保持为 0，仅依赖 Node.js 标准 API 与浏览器标准（HTML / CSS / Web Components）。

- 将功能范围限定在标准技术可覆盖的部分
- 便于多年后仍以相同命令稳定重新构建
- 减少工具链自身的依赖维护成本

<div id="2-基本用-markdown有需要就写-html-web-components"></div>

## 2. Markdown 与 HTML / Web Components 的分工

以往文档工具常为了避免手写 HTML 或 Web Components，而设计专用扩展语法或模板编译器。

随着越来越多文档由 AI 编写和更新，直接生成标准 HTML 或 Web Components 并不复杂，也减少了引入专用模板语法的必要。

- **Markdown**：用于标题、段落、列表、代码块、表格和提示框等常规内容
- **HTML / Web Components**：仅在需要选项卡、卡片、步骤列表、折叠面板或交互界面时直接编写
- 内置的 `components.js` 仅在包含 `<nd-*>` 元素的页面加载；自定义元素也只需在 `static/` 放置单个原生 JS 文件（见 [自定义 Web Components 指南](./02-custom-components.md)）

<div id="3-在三个层面坚持真正的零依赖"></div>

## 3. 各层实现方式

不通过预打包隐藏依赖，也不引入外部 CDN：

- **构建阶段**：仅使用 Node.js 22+ 标准模块（`node:fs`、`node:path`、`node:util`、`node:child_process`）。
- **开发与测试阶段**：使用基于 `node:http` + `fs.watch` + SSE 的开发服务器和 `node --test`。`devDependencies` 为 0。
- **浏览器交付阶段**：不使用外部字体、外部 CDN 或前端框架。正文和导航均以静态 HTML 与 CSS 输出。

<div id="4-禁用-javascript-依然可用的渐进增强"></div>

## 4. 禁用 JavaScript 时的行为

- **正文、标题、目录、语法高亮、提示框、面包屑与标签页**：在构建时生成静态 HTML。
- **侧边栏分类折叠与语言/版本切换器**：使用原生 `<details>` / `<summary>` 和普通 `<a href>` 链接。
- **移动端抽屉导航**：通过隐藏复选框、`<label>` 与 CSS 实现。

<div id="5-构建与开发服务器安全防护"></div>

## 5. 构建与开发服务器安全措施

- **输出目录检查**：当 `outDir` 与项目根目录、任意语言/版本的 `docsDir`、`staticDir` 或配置文件重叠（包含符号链接真实路径）时，写入前报错中止。
- **输出路径冲突检测**：写入前统一校验输出清单，防止重复路由或文件/目录冲突。
- **临时目录替换**：先写入临时目录，构建完成后再替换目标目录，失败时不覆盖已有输出。
- **开发服务器限制**：默认本地回环绑定时校验 `Host` 请求头（防范 DNS 重绑定），阻止目录穿越，并不在错误响应中返回本地绝对路径。
