---
title: Markdown 语法与组件示例
sidebar_position: 2
description: 支持的 Markdown 语法、标准 HTML 以及内置 Web Components 示例
tags: [markdown, web-components, 代码高亮]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/zh/docs/02-markdown-and-components.md
---

<div id="markdown-与-html-web-components"></div>

# Markdown 语法与组件示例

本页汇总 `independoc` 支持的 Markdown 语法以及内置 Web Components 的显示示例。

常规内容使用 Markdown（CommonMark 核心、GFM 与 Admonitions）编写，需要额外 UI 时可直接在 Markdown 中编写标准 HTML 或 Web Components。

## 提示框（Admonitions）

`:::` 语法在构建时转换为静态 `<aside>` HTML（无需客户端 JavaScript）。

:::note[Note — 补充说明]
支持 6 种类型：`:::note`、`:::tip`、`:::info`、`:::warning`、`:::caution`、`:::danger`。
:::

:::tip[Tip — 提示]
省略自定义标题时，会显示默认类型名称（如 `Note`、`Tip`）。
:::

:::warning[Warning — 链接校验]
配置 `onBrokenLinks: "error"`（或传入 `--strict-links`）后，若存在损坏的内部链接或标题锚点，构建会失败。
:::

<div id="选项卡组件nd-tabs"></div>

## 选项卡（`<nd-tabs>`）

`<nd-tabs>` 和 `<nd-tab>` 内部可直接嵌套标准 Markdown（代码块、列表、链接等）。指定 `group-id` 后，相同分组的选项卡状态会通过 `localStorage` 在页内及跨页同步。

<nd-tabs group-id="lang">
  <nd-tab label="JavaScript" value="javascript">
    ```js title="build.mjs" showLineNumbers
    import { buildSite } from 'independoc';

    const result = await buildSite({
      cwd: process.cwd(),
      overrides: { onBrokenLinks: 'error' }, // [!code highlight]
    });
    console.log(`Built ${result.pageCount} pages in ${result.durationMs}ms`);
    ```
  </nd-tab>
  <nd-tab label="JSON 配置" value="json">
    ```json title="independoc.config.json" showLineNumbers
    {
      "title": "Team Docs",
      "docsDir": "docs",
      "outDir": "dist",
      "lang": "zh-CN",
      "onBrokenLinks": "error"
    }
    ```
  </nd-tab>
  <nd-tab label="CLI" value="cli">
    ```bash
    npx independoc check
    npx independoc build --base /team-docs/
    ```
  </nd-tab>
</nd-tabs>

## 提示框组件、徽章与折叠面板

- **行内徽章（`<nd-badge>`）**：<nd-badge>Default</nd-badge> <nd-badge variant="success">Stable</nd-badge> <nd-badge variant="warn">Experimental</nd-badge> <nd-badge variant="danger">Breaking</nd-badge>
- **组件形式提示框（`<nd-callout>`）**：

<nd-callout type="info" title="按需加载脚本">
  内置的 `components.js` 仅在包含 `<nd-*>` 元素的页面加载。纯文本 Markdown 页面不会加载该脚本。
</nd-callout>

- **折叠详情（`<nd-details>` 或原生 `<details>`）**：

<nd-details summary="点击展开详细说明">
  组件会渲染为原生 HTML `<details>` 元素，内部嵌套 `<nd-tabs>` 时同样支持分组同步。
</nd-details>

## 语法高亮与代码块行装饰

围栏代码块（```` ```lang title="文件名" ````）在构建时输出静态 HTML（无需客户端高亮 JS）。

支持语言：`js` / `ts` / `json` / `bash` / `html` / `css` / `go` / `rust` / `python` / `yaml` / `markdown` / `diff` / `diff-<lang>`

- `{1,3-5}`：高亮指定行号或行号范围（从 1 开始）
- `showLineNumbers` / `showLineNumbers=10`：通过 CSS 渲染行号（点击复制时不包含行号）
- `// [!code highlight]` / `// [!code ++]` / `// [!code --]`：行尾标记用于高亮、新增或删除装饰（标记本身不会出现在输出中）
- `diff` / `diff-<lang>`：对行首 `+` / `-` / `@@` 进行 diff 样式高亮（复制时忽略删除行）

<div id="实际效果行号行高亮与增删标记"></div>

### 示例：行号、行高亮与增删标记

```js title="src/example.js" {1,4} showLineNumbers=10
export function greet(name) {
  const oldPrefix = 'Hi'; // [!code --]
  const prefix = 'Hello'; // [!code ++]
  return `${prefix}, ${name}!`;
}
```

<div id="实际效果diff-代码块"></div>

### 示例：`diff` 代码块

```diff title="independoc.config.json"
@@ -5,3 +5,4 @@
   "lang": "zh-CN",
-  "onBrokenLinks": "warn"
+  "onBrokenLinks": "error",
+  "showLastUpdated": true
```

## 卡片网格（`<nd-card-grid>` / `<nd-card>`）

用于展示链接或静态卡片的网格组件。`href` 会在构建时解析为页面链接并过滤 `javascript:` 等危险协议；`cols` 支持 `2` / `3` / `4`，省略时自动适配。

<nd-card-grid cols="2">
  <nd-card title="快速开始" href="./01-getting-started.md">
    运行要求、基本命令与目录结构说明。
  </nd-card>
  <nd-card title="配置参考" href="./03-configuration.md">
    `independoc.config.json` 与 Frontmatter 选项说明。
  </nd-card>
</nd-card-grid>

## 步骤列表（`<nd-steps>`）

通过 CSS 将有序列表渲染为带序号与竖线的步骤布局（无需客户端 JS）。

<nd-steps>

1. 初始化文档项目。

   ```bash
   npx independoc init ./my-docs
   ```

2. 启动本地开发服务器。

   ```bash
   npx independoc serve
   ```

</nd-steps>

## 文件树（`<nd-file-tree>`）

将嵌套 Markdown 列表渲染为等宽目录树；禁用 JavaScript 时仍可作为标准列表阅读。

<nd-file-tree>
- docs/
  - **index.md** 首页
  - guides/
    - `_category.json`
    - 01-zero-dependency-design.md
- independoc.config.json
</nd-file-tree>

## GFM 表格与任务列表

| 功能 | 外部 npm 包 | 浏览器端 JS |
|---|---:|---|
| Markdown → HTML | 0 | 无需 |
| 语法高亮与行装饰 | 0 | 无需（构建时生成） |
| 移动端侧边栏与语言/版本切换 | 0 | 无需（纯 HTML/CSS） |
| 选项卡、搜索、主题切换、目录滚动联动 | 0 | 原生 JS |

- [x] 仅使用 Node.js 标准 API 完成构建、预览与测试
- [x] 拦截危险 URL 协议（`javascript:`、`vbscript:`、`data:text/html`）
- [x] 支持中日文标题锚点生成与 2-gram 本地全文搜索

添加自定义交互组件的步骤见 [自定义 Web Components 指南](./guides/02-custom-components.md)。
