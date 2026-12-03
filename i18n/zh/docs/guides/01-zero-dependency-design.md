---
title: 零依赖设计理念
sidebar_position: 1
description: 零外部依赖在当下的价值，以及 AI 时代“基本用 Markdown、有需要就写 HTML / Web Components”的设计思路
tags: [架构, 零依赖]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/zh/docs/guides/01-zero-dependency-design.md
---

# 零依赖设计理念

`independoc` 围绕两个核心判断来设计：**外部依赖为零的长期价值**，以及 **AI 时代文档写作方式的变化**。

## 1. 零依赖在当下的价值

在长期维护技术文档的过程中，真正的负担往往不是写文档本身，而是维护文档工具链。依赖树庞大的工具，常常会在您只想修改一行文字时，带来安全告警、主版本破坏性升级和供应链审查成本。

`independoc` 坚持 **`dependencies: 0` 与 `devDependencies: 0`**，只依靠 Node.js 标准 API 和浏览器标准（HTML / CSS / Web Components）运行。

- 有意识地克制复杂度，只依赖稳定的标准技术
- 即使几年后再打开仓库，也能直接稳定构建
- 把精力留给文档内容本身，而不是工具链维护

这种有所取舍的简洁设计，正是它能够长期稳定且好用的原因。

## 2. 基本用 Markdown，有需要就写 HTML / Web Components

过去，因为手写原生 HTML 或 Web Components 比较繁琐，文档工具往往会发明各种专用扩展语法和编译器。

但在今天，撰写与整理文档本身正越来越多地成为 **AI 的工作**。由 AI 来生成或维护标记时，直接写出标准 HTML 或 Web Components 并不会带来负担，也无需再学习额外的模板语法——浏览器本身就原生支持 HTML。

- **日常用 Markdown**：标题、段落、列表、代码块、表格和提示框保持 Markdown 的简洁可读
- **有需要就写 HTML / Web Components**：需要选项卡、卡片、步骤列表、折叠面板、自定义排版或交互界面时，直接嵌入标准 HTML 或 Web Components（`<nd-tabs>`、`<nd-card-grid>` 等）
- 内置的 `components.js` 仅在包含 `<nd-*>` 元素的页面自动加载，团队自定义组件也只需在 `static/` 下放一个原生 JS 文件（参见 [自定义 Web Components 指南](./02-custom-components.md)）

## 3. 在三个层面坚持“真正的零依赖”

不通过预打包隐藏依赖，也不引入外部 CDN，而是在以下三个层面全部保持外部包依赖为 **0**：

- **构建阶段**：仅使用 Node.js 22+ 标准模块（`node:fs`、`node:path`、`node:util`、`node:child_process`）。
- **开发与测试阶段**：基于 `node:http` + `fs.watch` + SSE 的开发服务器，以及 `node --test` 自动化测试，`devDependencies` 同样为 **0**。
- **浏览器交付阶段**：不依赖外部字体、外部 CDN 或外部前端框架，仅靠静态 HTML 与 CSS 即可完整呈现正文与导航。

## 4. 禁用 JavaScript 依然可用的渐进增强

- **正文、标题、目录、语法高亮、提示框、面包屑与标签页**：全部在构建阶段输出为静态 HTML。
- **侧边栏分类折叠与语言/版本切换器**：采用原生 `<details>` / `<summary>` 与普通 `<a href>` 链接实现。
- **移动端抽屉导航**：基于隐藏复选框、`<label>` 与 CSS 实现，在窄屏环境下即便关闭 JavaScript 也能自由浏览全站。

## 5. 构建与开发服务器安全防护

- **源码目录保护**：当 `outDir` 与项目根目录、任意语言/版本的 `docsDir`、`staticDir` 或配置文件重叠（包含符号链接真实路径）时，构建前直接拒绝执行。
- **产物路径冲突检测**：写入前统一校验输出清单，防止重复路由或文件/目录同名冲突。
- **原子暂存替换**：先输出到临时目录，全部完成后再原子替换目标目录，构建失败不会破坏已有产物。
- **开发服务器加固**：默认本地回环绑定时校验 `Host` 请求头（防范 DNS 重绑定），并防止目录穿越与本地绝对路径泄露。
