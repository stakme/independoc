---
title: 内置组件
sidebar_position: 3
description: independoc 内置 Web Components（<nd-tabs>、<nd-callout>、<nd-badge>、<nd-details>、<nd-card-grid>、<nd-steps>、<nd-file-tree>）的用法说明与展示示例
tags: [web-components, 组件]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/zh/docs/guides/03-components.md
---

# 内置组件

本页介绍 `independoc` 提供的内置 Web Components（`<nd-*>` 元素）的规格与展示示例。标准 Markdown 语法、提示框（`:::`）以及语法高亮与 CSS 机制请参阅 [Markdown 支持](./02-markdown.md)。

## 内置组件的工作方式

`independoc` 不额外发明模板语法，而是允许在 Markdown 中直接编写浏览器标准的 Custom Elements（`<nd-*>`）。

- **按需加载脚本**：内置的 `assets/components.js` 只会在实际包含 `<nd-*>` 元素的 HTML 页面中引入；纯 Markdown 页面不会加载该脚本。
- **样式随 `assets/theme.css` 打包输出**：组件样式包含在构建输出的 `assets/theme.css` 中（自动适配浅色与深色模式，无需任何外部 CDN）。
- **支持嵌套 Markdown**：多行自定义元素块（起始标签独占一行）会自动去除公共缩进并解析内部的完整 Markdown（代码块、列表、链接等）；单行写法则会解析行内 Markdown。

### 组件一览

| 组件 | 用途 | 主要属性 | 禁用 JavaScript 时的表现 |
|---|---|---|---|
| `<nd-tabs>` / `<nd-tab>` | 选项卡切换 | `group-id` / `label`, `value`, `default` | 按顺序展开全部面板，并通过纯 CSS 显示 `label` 标题 |
| `<nd-callout>` | 组件形式提示框 | `type`, `title` | 纯 CSS 显示边框、背景色与 `title` 属性标题 |
| `<nd-badge>` | 行内徽章 | `variant` | 完全一致（纯 CSS 实现） |
| `<nd-details>` | 折叠面板 | `summary`, `open` | 通过纯 CSS 显示 `summary` 标题并展开内部内容 |
| `<nd-card-grid>` / `<nd-card>` | 卡片网格 | `cols` / `title`, `href` | 完全一致（构建时生成静态 HTML + CSS） |
| `<nd-steps>` | 步骤列表 | — | 完全一致（纯 CSS 计数器实现） |
| `<nd-file-tree>` | 目录文件树 | — | 完全一致（纯 CSS 实现，也可作为标准列表阅读） |

可以直接打开 [No-JS 实时预览（内置组件）](https://independoc.stak.me/no-js/zh/guides/components/)，查看本页在完全禁用 JavaScript 时的实际渲染效果。

## 选项卡（`<nd-tabs>` / `<nd-tab>`）

`<nd-tabs>` 与 `<nd-tab>` 内部可直接嵌套标准 Markdown（代码块、列表、链接等）。

- `<nd-tabs group-id="...">`：指定 `group-id` 后，相同分组的选项卡选择状态会在页面内及跨页面同步，并保存至 `localStorage`（键名为 `nd-tab:<group-id>`）。
- `<nd-tab label="..." value="..." default>`：`label` 为选项卡标题，`value` 为同步标识值（省略时取 `label`），`default` 指定默认选中项。
- 支持键盘导航（`←` / `→` / `Home` / `End`），并在标签宽度超出容器时自动显示左右滚动按钮（`‹` / `›`）。

````markdown
<nd-tabs group-id="lang">
  <nd-tab label="JavaScript" value="javascript" default>
    ```js title="build.mjs" showLineNumbers
    import { buildSite } from 'independoc';

    const result = await buildSite({
      cwd: process.cwd(),
      overrides: { onBrokenLinks: 'error' },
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
````

**渲染效果:**

<nd-tabs group-id="lang">
  <nd-tab label="JavaScript" value="javascript" default>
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

## 提示框组件（`<nd-callout>`）

以 HTML / Web Components 形式编写的提示框组件。

- `type`：`note`（默认）、`tip`、`info`、`warning`、`caution`、`danger`
- `title`：标题文本（省略时显示 `Note`、`Tip` 等英文默认标题）

如果希望在构建时直接输出静态 `<aside>` HTML、使用对应语言默认标题且不依赖任何 JS，请改用 [Markdown 支持中的 `:::` 提示框](./02-markdown.md#提示框-admonitions)。

```markdown
<nd-callout type="info" title="按需加载脚本">
  内置的 `components.js` 仅在包含 `<nd-*>` 元素的页面加载。纯文本 Markdown 页面不会加载该脚本。
</nd-callout>
```

**渲染效果:**

<nd-callout type="info" title="按需加载脚本">
  内置的 `components.js` 仅在包含 `<nd-*>` 元素的页面加载。纯文本 Markdown 页面不会加载该脚本。
</nd-callout>

## 行内徽章（`<nd-badge>`）

可嵌入段落或列表中的行内状态徽章，完全通过 CSS 渲染。

- `variant`：省略为默认样式，或指定 `success`、`warn`、`danger`

```markdown
<nd-badge>Default</nd-badge>
<nd-badge variant="success">Stable</nd-badge>
<nd-badge variant="warn">Experimental</nd-badge>
<nd-badge variant="danger">Breaking</nd-badge>
```

**渲染效果:**

<nd-badge>Default</nd-badge> <nd-badge variant="success">Stable</nd-badge> <nd-badge variant="warn">Experimental</nd-badge> <nd-badge variant="danger">Breaking</nd-badge>

## 折叠面板（`<nd-details>`）

封装原生 HTML `<details>` / `<summary>` 元素的折叠组件。

- `summary`：折叠栏标题文本（省略时默认为 `"Details"`）
- `open`：布尔属性，指定后默认展开

内部嵌套 `<nd-tabs>` 或代码块时，分组同步等功能依然正常工作。如果希望无需客户端 JS 实现折叠，也可直接编写原生 HTML `<details><summary>...</summary></details>`。

```markdown
<nd-details summary="点击展开详细说明">
  组件会渲染为原生 HTML `<details>` 元素，内部嵌套 `<nd-tabs>` 时同样支持分组同步。
</nd-details>
```

**渲染效果:**

<nd-details summary="点击展开详细说明">
  组件会渲染为原生 HTML `<details>` 元素，内部嵌套 `<nd-tabs>` 时同样支持分组同步。
</nd-details>

## 卡片网格（`<nd-card-grid>` / `<nd-card>`）

用于展示带链接或静态卡片的响应式网格组件。标题与链接在构建时展开为静态 HTML，并通过 CSS Grid 排版（无需客户端 JS）。

- `<nd-card-grid cols="...">`：支持指定 `2` / `3` / `4` 列，省略时自动适配（`auto-fit`）。
- `<nd-card title="..." href="...">`：`href` 支持相对 `.md` 路径（如 `./02-markdown.md`），在构建时解析为最终 URL 并纳入 `independoc check` 校验，同时过滤 `javascript:` 等危险协议。

```markdown
<nd-card-grid cols="2">
  <nd-card title="Markdown 支持" href="./02-markdown.md">
    支持的 Markdown 语法以及语法高亮与 CSS 机制说明。
  </nd-card>
  <nd-card title="配置参考" href="../reference/01-configuration.md">
    `independoc.config.json` 与 Frontmatter 选项说明。
  </nd-card>
</nd-card-grid>
```

**渲染效果:**

<nd-card-grid cols="2">
  <nd-card title="Markdown 支持" href="./02-markdown.md">
    支持的 Markdown 语法以及语法高亮与 CSS 机制说明。
  </nd-card>
  <nd-card title="配置参考" href="../reference/01-configuration.md">
    `independoc.config.json` 与 Frontmatter 选项说明。
  </nd-card>
</nd-card-grid>

## 步骤列表（`<nd-steps>`）

通过 CSS 计数器将内部的有序列表（`1.`、`2.` …）渲染为带序号圆标和竖线的步骤布局（无需客户端 JS）。

````markdown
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
````

**渲染效果:**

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

将嵌套的无序 Markdown 列表渲染为等宽字体的目录树；即使在禁用 JavaScript 的环境中，也依然可以作为标准列表正常阅读。

```markdown
<nd-file-tree>
- docs/
  - **index.md** 首页
  - guides/
    - `_category.json`
    - 01-getting-started.md
  - design/
    - `_category.json`
    - 01-zero-dependency.md
- independoc.config.json
</nd-file-tree>
```

**渲染效果:**

<nd-file-tree>
- docs/
  - **index.md** 首页
  - guides/
    - `_category.json`
    - 01-getting-started.md
  - design/
    - `_category.json`
    - 01-zero-dependency.md
- independoc.config.json
</nd-file-tree>

## 添加自定义 Web Components

如果需要在内置组件之外添加自定义交互 UI，只需将原生 JS 编写的 Custom Element 放入 `static/` 并在 `customScripts` 中注册即可。详细步骤与示例见 [自定义 Web Components 指南](./04-custom-components.md)。
