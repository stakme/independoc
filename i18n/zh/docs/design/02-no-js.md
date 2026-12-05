---
title: 无 JavaScript 表现
sidebar_position: 2
description: 禁用 JavaScript 时的页面行为、纯 CSS 组件回退以及零脚本 /no-js/ 实时预览
tags: [架构, no-js]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/zh/docs/design/02-no-js.md
---

# 无 JavaScript 表现

`independoc` 采用渐进增强设计。文章正文、导航、语法高亮、本页目录与提示框都在构建时输出为静态 HTML 和 CSS，即使在禁用 JavaScript 的浏览器中也能完整阅读。

## 实时预览（`/no-js/` 镜像）

点击下方卡片，即可在浏览器中直接查看同一套文档以 **0 个 `.js` 文件、0 个 `<script>` 标签且启用 `Content-Security-Policy: script-src 'none'`** 方式发布的 `/no-js/` 版本。

<nd-card-grid cols="2">
  <nd-card title="首页（No-JS）" href="https://independoc.stak.me/no-js/zh/">
    查看侧边栏折叠分组、语言切换菜单、跟随系统深色模式以及基础阅读排版。
  </nd-card>
  <nd-card title="内置组件（No-JS）" href="https://independoc.stak.me/no-js/zh/guides/components/">
    查看在没有 `components.js` 时 `<nd-tabs>`、`<nd-callout>`、`<nd-details>`、`<nd-steps>` 等组件的纯 CSS 渲染效果。
  </nd-card>
  <nd-card title="自定义 Web Components（No-JS）" href="https://independoc.stak.me/no-js/zh/guides/custom-components/">
    查看 `<hello-counter>` 在缺少自定义脚本时直接展示内部回退 HTML 的效果。
  </nd-card>
  <nd-card title="Markdown 支持（No-JS）" href="https://independoc.stak.me/no-js/zh/guides/markdown/">
    查看构建时静态语法高亮、表格、`:::` 提示框以及原生 HTML `<details>` 的表现。
  </nd-card>
</nd-card-grid>

## 纯 HTML / CSS 与 JavaScript 增强对比

| 功能 | 无 JavaScript（仅 HTML / CSS） | 启用 JavaScript 后的增强 |
|---|---|---|
| 正文、标题、目录、面包屑、标签 | 构建时生成静态 HTML（目录 `#anchor` 跳转原生可用） | 通过 `IntersectionObserver` 跟随滚动高亮当前章节 |
| 侧边栏分组与语言/版本切换器 | 原生 `<details>` / `<summary>` 与普通 `<a href>` 链接 | 点击外部或按 `Esc` 键自动关闭弹出菜单 |
| 移动端侧边抽屉 | 隐藏复选框 + `<label>` + CSS 开关与遮罩关闭 | 按 `Esc` 键关闭 |
| 深色模式 | 通过 `@media (prefers-color-scheme: dark)` 自动跟随系统外观 | 顶部按钮手动切换并保存到 `localStorage` |
| 语法高亮与 `:::` 提示框 | 构建时生成词法高亮标签并由 CSS 着色 | 代码块右上角显示复制按钮并支持剪贴板复制 |
| 内置组件（`<nd-*>`） | `<nd-badge>`、`<nd-card-grid>`、`<nd-steps>`、`<nd-file-tree>` 样式完全一致；`<nd-tab>` / `<nd-callout>` / `<nd-details>` 通过 CSS `attr(...)` 展示标题并展开内容 | 选项卡交互切换、跨实例同步及 `<nd-details>` 折叠控制 |
| 自定义 Web Components | 显示元素内部编写的静态回退内容 | 通过 `customScripts` 升级为交互式 Custom Elements |
| 本地全文搜索 | 通过 `<noscript>` 与 `data-no-js="true"` 隐藏搜索按钮，不显示无效控件 | `⌘K` / `Ctrl+K` 唤醒 `<dialog>` 搜索框 |

## `/no-js/` 实时预览构建方式

在 GitHub Pages 构建脚本（`scripts/build-pages.js`）中，会先向 `dist/` 输出标准站点，再使用同一份 Markdown 源码以 `/no-js/` 为基路径构建 `dist/no-js/`，并执行以下处理：

1. 删除 `dist/no-js/` 下的全部 `.js` / `.mjs` 文件以及搜索索引 JSON 文件。
2. 移除每个 HTML 页面中的 `<script>` 标签和 `<dialog id="nd-search-dialog">` 元素。
3. 为 `<html>` 添加 `data-no-js="true"`，并注入 `<meta http-equiv="Content-Security-Policy" content="script-src 'none'">` 与 `<meta name="robots" content="noindex">`。
4. 在每篇文章顶部插入提示横幅，方便一键跳转回标准站点对应的同一页面。

结合 `<noscript>` 与 `html[data-no-js="true"]` CSS 规则，搜索、手动主题切换和代码复制按钮在无 JS 环境下会自动隐藏，避免出现无法点击的空控件。
