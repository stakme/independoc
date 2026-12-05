---
title: Markdown 支持
sidebar_position: 2
description: independoc 支持的 Markdown 语法、无外部依赖的语法高亮与 CSS 机制，以及与完整 CommonMark/GFM 的差异
tags: [markdown, 代码高亮]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/zh/docs/guides/02-markdown.md
---

# Markdown 支持

本页介绍在 `independoc` 中编写常见 Markdown 时的实际渲染效果，以及语法高亮与样式（CSS）的实现原理和外部依赖情况。

`independoc` 不依赖第三方 Markdown 解析库，而是使用内置解析器在构建时将 CommonMark 核心语法、GFM（表格、删除线、任务列表）和提示框（`:::` Admonitions）转换为静态 HTML。选项卡、卡片网格等 UI 组件请参阅 [内置组件](./03-components.md)。

## 标题、目录与锚点

支持 `#` 到 `######` 的 ATX 标题语法。

- 若正文以 `# 标题`（H1）开头，则直接作为页面主标题使用；若省略 H1，构建器会自动将 Frontmatter 中的 `title` 插入为 `<h1>`。
- 每个标题都会自动生成兼容 Unicode 的锚点 ID（经过 NFKC 规范化，保留中文与日文字符，标题重复时自动附加 `-1`、`-2`）以及 `#` 锚点链接。
- `##`（H2）与 `###`（H3）标题会自动汇集到右侧“本页目录”中，并随页面滚动高亮当前位置。

````markdown
# 页面标题

## 章节标题

### 子章节
````

## 段落、换行与行内语法

空行分隔段落；行尾添加两个以上空格或反斜杠 `\` 会生成显式换行（`<br>`）。

`snake_case_name` 或 `foo__bar` 等标识符内部的 `_` / `__` 会检查词边界，不会被误解析为斜体或粗体。

````markdown
这是一个普通段落。在行尾加上 `\` 就会\
在这里强制换行。

支持 **粗体**、__粗体__、*斜体*、_斜体_、***粗斜体***、~~删除线~~、
`行内代码`、`` `包含反引号的代码` `` 以及反斜杠转义（\*保留符号\*）。

标识符如 `snake_case_name` 或 foo_bar_baz 不会被转换成斜体。
````

**渲染效果:**

这是一个普通段落。在行尾加上 `\` 就会\
在这里强制换行。

支持 **粗体**、__粗体__、*斜体*、_斜体_、***粗斜体***、~~删除线~~、
`行内代码`、`` `包含反引号的代码` `` 以及反斜杠转义（\*保留符号\*）。

标识符如 `snake_case_name` 或 foo_bar_baz 不会被转换成斜体。

## 链接与图片

- **相对 `.md` 链接**：如 `[快速开始](./01-getting-started.md)` 的链接会在构建时移除数字前缀并结合 `basePath` 与语言前缀自动重写。开启 `independoc check` 或 `onBrokenLinks: "error"` 可检测损坏的内部链接与标题锚点。
- **外部链接**：`http://` 与 `https://` 链接会自动添加 `target="_blank" rel="noopener noreferrer"`。
- **自动链接**：用尖括号包裹的 HTTP/HTTPS 地址（例如 `<https://github.com/stakme/independoc>`）会自动渲染为外部链接（未加 `<...>` 的裸 URL 以及 `<mailto:...>` 不会自动转为链接）。
- **图片**：`![替代文本](路径 "标题")` 会输出带 `loading="lazy"` 的 `<img>` 标签；`docs/` 下的相对资源或 `static/` 下的绝对路径（如 `/og-image.svg`）都会自动拼接 `basePath`。
- **URL 过滤**：构建时会拦截并清除 `javascript:`、`vbscript:`、`data:text/html`、`data:image/svg+xml` 等危险协议。

````markdown
- 相对文档链接：[内置组件](./03-components.md)
- 自动链接：<https://github.com/stakme/independoc>
- 图片：![independoc OGP 图片](/og-image.svg "independoc")
````

**渲染效果:**

- 相对文档链接：[内置组件](./03-components.md)
- 自动链接：<https://github.com/stakme/independoc>
- 图片：

![independoc OGP 图片](/og-image.svg "independoc")

## 列表与任务列表

支持无序列表（`-` / `*` / `+`）、有序列表（`1.` / `1)`，非 `1` 起始时保留 `start` 属性）、多级嵌套列表、列表项内嵌套代码块，以及 GFM 任务列表（`- [x]` / `- [ ]`）。

````markdown
1. 有序列表第 1 项

   ```bash
   npx independoc check
   ```

2. 有序列表第 2 项
   - 嵌套无序列表 A
   - 嵌套无序列表 B

- [x] 仅使用 Node.js 标准 API 完成构建与预览
- [ ] 待确认事项（渲染为只读复选框）
````

**渲染效果:**

1. 有序列表第 1 项

   ```bash
   npx independoc check
   ```

2. 有序列表第 2 项
   - 嵌套无序列表 A
   - 嵌套无序列表 B

- [x] 仅使用 Node.js 标准 API 完成构建与预览
- [ ] 待确认事项（渲染为只读复选框）

## 引用与分隔线

支持 `>` 引用块（内部可继续嵌套 Markdown）以及 `---` / `***` / `___` 分隔线（`<hr>`）。

````markdown
> 引用块内部同样可以使用 **粗体** 和 `行内代码`。

---
````

**渲染效果:**

> 引用块内部同样可以使用 **粗体** 和 `行内代码`。

---

## 表格（GFM）

支持管道符表格与列对齐语法（`:---` 左对齐、`:---:` 居中、`---:` 右对齐）。表格外层会自动包裹横向滚动容器（`.nd-table-wrap`），单元格内支持行内格式化以及 `\|` 转义。

````markdown
| 功能 | 外部依赖 | 浏览器端 JS |
|:---|---:|:---:|
| Markdown → HTML | 0 | 无需 |
| 语法高亮 | 0 | 无需（构建时生成） |
| 搜索、主题切换与复制 | 0 | 原生 JS |
````

**渲染效果:**

| 功能 | 外部依赖 | 浏览器端 JS |
|:---|---:|:---:|
| Markdown → HTML | 0 | 无需 |
| 语法高亮 | 0 | 无需（构建时生成） |
| 搜索、主题切换与复制 | 0 | 原生 JS |

## 提示框（`:::` Admonitions）

`:::` 语法会在构建时编译为静态 `<aside class="nd-callout nd-callout--<type>">` HTML 元素（无需任何客户端 JS）。

- 支持 6 种类型：`:::note`、`:::tip`、`:::info`、`:::warning`、`:::caution`、`:::danger`。
- 可通过 `:::tip[自定义标题]` 或 `:::tip 自定义标题` 指定标题；省略标题时会显示对应语言的默认名称（中文下为 `备注` / `提示` / `信息` / `警告` / `注意` / `危险`，也可通过 `messages` 覆盖）。
- 内部支持代码块、列表等嵌套 Markdown；使用 4 个及以上冒号（`::::`）还可以嵌套提示框。

````markdown
:::note[Note — 补充说明]
支持 `:::note`、`:::tip`、`:::info`、`:::warning`、`:::caution`、`:::danger` 共 6 种类型。
:::

:::tip
省略标题时，会显示当前语言对应的默认类型名称。
:::
````

**渲染效果:**

:::note[Note — 补充说明]
支持 `:::note`、`:::tip`、`:::info`、`:::warning`、`:::caution`、`:::danger` 共 6 种类型。
:::

:::tip
省略标题时，会显示当前语言对应的默认类型名称。
:::

:::warning[Warning — 链接校验]
配置 `onBrokenLinks: "error"`（或传入 `--strict-links`）后，若存在损坏的内部链接或标题锚点，构建会失败。
:::

## 代码块与语法高亮

使用 ```` ``` ```` 或 `~~~` 包裹的围栏代码块支持在起始行配置以下选项：

- **语言标识**：例如 ```` ```js ```` 或 ```` ```bash ````，将在构建时生成高亮标记。
- **`title="..."`**：在代码块顶部栏显示自定义标题（如文件名，省略时显示语言名称）。
- **指定行高亮（`{1,3-5}`）**：高亮从 1 开始的指定行号或行号范围。
- **行号显示（`showLineNumbers` / `showLineNumbers=10`）**：通过 CSS 在左侧显示行号（`=10` 可设置起始行号）。
- **行尾装饰标记**：在行尾添加 `// [!code highlight]`、`// [!code ++]` 或 `// [!code --]`，可为该行加上高亮、新增或删除样式，标记本身会从输出 HTML 中移除（同时支持 `#`、`/* ... */` 与 `<!-- ... -->` 注释风格）。
- **diff 高亮（`diff` / `diff-<lang>`）**：突出显示行首的 `+`、`-` 和 `@@`；写成 `diff-js` 等形式时，还会在行内容上同时应用对应语言的高亮。

### 示例：行号、行高亮与增删标记

写法示例（配置了 `title`、行号、指定行高亮，并在第 2 行和第 3 行末尾分别加上 `// [!code --]` 与 `// [!code ++]`）：

````markdown
```js title="src/example.js" {1,4} showLineNumbers=10
export function greet(name) {
  const oldPrefix = 'Hi';   // 行尾加 // [!code --] 可标记为删除行
  const prefix = 'Hello';   // 行尾加 // [!code ++] 可标记为新增行
  return `${prefix}, ${name}!`;
}
```
````

实际渲染效果:

```js title="src/example.js" {1,4} showLineNumbers=10
export function greet(name) {
  const oldPrefix = 'Hi'; // [!code --]
  const prefix = 'Hello'; // [!code ++]
  return `${prefix}, ${name}!`;
}
```

### 示例：`diff` 代码块

````markdown
```diff title="independoc.config.json"
@@ -5,3 +5,4 @@
   "lang": "zh-CN",
-  "onBrokenLinks": "warn"
+  "onBrokenLinks": "error",
+  "showLastUpdated": true
```
````

实际渲染效果:

```diff title="independoc.config.json"
@@ -5,3 +5,4 @@
   "lang": "zh-CN",
-  "onBrokenLinks": "warn"
+  "onBrokenLinks": "error",
+  "showLastUpdated": true
```

### 语法高亮原理（无外部依赖、CSS 与自定义）

在使用时，代码着色背后的实现方式如下：

- **无任何外部库依赖**：`independoc` 不依赖 Prism、highlight.js、Shiki 等第三方 npm 包，也不从外部 CDN 加载脚本。高亮功能由内置的零依赖正则分词器（`src/highlight.js`）实现，仅使用 JavaScript 标准粘连正则（`y` 标志）进行词法切分。
- **构建时生成静态 HTML**：在构建或开发服务器渲染阶段，受支持的语言会被直接分词为 `<pre><code>` 内的静态 `<span class="hl-*">` 元素（例如 `<span class="hl-kw">export</span>`）。浏览器端不会执行任何语法高亮 JS（仅代码块复制按钮由 `assets/site.js` 驱动）。
- **CSS 来自内置主题 `assets/theme.css`**：不会从外部域名加载样式表。每次构建都会输出随包附带的 `assets/theme.css`，其中通过 CSS 自定义属性（`--hl-*`）为 `.hl-*` 类同时定义了浅色和深色模式配色（`:root[data-theme="dark"]` 与 `@media (prefers-color-scheme: dark)`）。

以下为配色类与 CSS 变量对照表。若需调整配色，可通过 `independoc.config.json` 中的 `customCss` 覆盖这些变量：

| 词法类型 / 装饰 | CSS 类名 | CSS 自定义变量 | 常见匹配内容 |
|---|---|---|---|
| 关键字 | `.hl-kw` | `--hl-kw` | 语言关键字、CSS `@` 规则、Markdown 标题 |
| 字符串 | `.hl-str` | `--hl-str` | 字符串字面量、Markdown 行内代码 |
| 数字 | `.hl-num` | `--hl-num` | 数字字面量、CSS 十六进制颜色与带单位数值 |
| 注释 | `.hl-com` | `--hl-com` | 单行注释、块注释、HTML 注释 |
| 函数 / 选项 | `.hl-fn` | `--hl-fn` | 函数调用名、Shell `--option` 参数 |
| 标签 | `.hl-tag` | `--hl-tag` | HTML / XML / 自定义元素标签 |
| 属性 / 键名 | `.hl-attr` | `--hl-attr` | HTML 属性、JSON / YAML 键、CSS 属性、Shell 变量 |
| diff / 行状态 | `.hl-add` / `.hl-del` / `.hl-meta` / `.nd-code__line--*` | — | diff 的 `+` / `-` / `@@`、`[!code ...]` 装饰与 `{1,3-5}` 行高亮 |

```css title="static/site-custom.css"
:root {
  --hl-kw: #6d28d9;
  --hl-str: #047857;
  --nd-code-bg: #f8fafc;
}
```

#### 支持语言与未支持语言的处理

- **JavaScript / TypeScript**：`js`、`mjs`、`cjs`、`javascript`、`ts`、`mts`、`typescript`、`jsx`、`tsx`
- **JSON**：`json`、`jsonc`
- **Shell**：`bash`、`sh`、`shell`、`zsh`
- **HTML / XML / SVG**：`html`、`xml`、`svg`
- **CSS**：`css`
- **Go**：`go`、`golang`
- **Rust**：`rust`、`rs`
- **Python**：`py`、`python`
- **YAML**：`yml`、`yaml`
- **Markdown**：`md`、`markdown`
- **Diff**：`diff`、`diff-<lang>`（例如 `diff-js`、`diff-json`）

如果指定了未收录的语言或省略了语言标识，构建器不会报错，也不会向外部请求语法文件，而是直接进行 HTML 转义并渲染为带标题栏和复制按钮的等宽代码块。由于采用轻量级正则分词器而非完整的 AST 或 TextMate 语法引擎，它以较小的实现覆盖常见词法标记，以保持零依赖和快速构建。

#### 行号与复制按钮行为

- `showLineNumbers` 渲染的行号通过 CSS `::before`（`content: attr(data-line)` 与 `user-select: none`）实现，因此拖选文本或点击复制按钮时不会带出行号。
- 对于 `diff` / `diff-<lang>` 以及带有 `// [!code --]` 的代码块，点击复制时会自动过滤删除行（`.nd-code__line--del`）、`@@` 区块头（`.nd-code__line--meta`）以及行首的 `+` / `-` 前缀（`.nd-code__diff-prefix`）。

## 直接编写 HTML 与内置组件

可以在 Markdown 中直接编写 `<kbd>`、`<details>`、`<table>` 或 `<!-- HTML 注释 -->` 等标准 HTML 元素。`<details>` 块内部同样会解析嵌套的 Markdown 语法。

```markdown
按 <kbd>⌘K</kbd> 或 <kbd>Ctrl+K</kbd> 可打开本地搜索框。

<details>
<summary>原生 HTML details 也可直接使用</summary>

内部可以正常书写 **Markdown** 与代码块。

</details>
```

**渲染效果:**

按 <kbd>⌘K</kbd> 或 <kbd>Ctrl+K</kbd> 可打开本地搜索框。

<details>
<summary>原生 HTML details 也可直接使用</summary>

内部可以正常书写 **Markdown** 与代码块。

</details>

关于选项卡、提示框组件、卡片网格、步骤列表、文件树等内置 Web Components（`<nd-*>`），请参阅 [内置组件](./03-components.md)。

## 与完整 CommonMark / GFM 的差异及未支持语法

为了在零依赖前提下保持解析器轻量可控，以下语法在 `independoc` 中未实现或行为有所不同：

| 语法 | 常见 Markdown 行为 | `independoc` 中的行为 | 替代写法 |
|---|---|---|---|
| 4 个空格缩进代码块 | 解析为代码块 | 按普通段落文本处理 | 使用围栏代码块（```` ``` ```` 或 `~~~`） |
| Setext 标题（下一行写 `===` / `---`） | 解析为标题 | 不识别为标题（`---` 会渲染为 `<hr>`） | 使用 ATX 标题（`#` ～ `######`） |
| 引用式链接（`[text][id]`、`[id]: url`） | 解析为链接 | 保持为普通文本 | 使用行内链接 `[text](url)` |
| 不带 `<...>` 的裸 URL（`https://example.com`） | 部分解析器自动转为链接 | 保持为普通文本 | 写成 `<https://example.com>` 或 `[label](url)` |
| 脚注（`[^1]`） | 生成脚注链接 | 保持为普通文本 | 使用行内说明、提示框（Admonitions）或 `<details>` |
| LaTeX 数学公式（`$...$` / `$$...$$`） | 部分工具渲染为公式 | 保持为普通文本 | 如有需要可通过 `customScripts` 引入客户端渲染脚本 |
