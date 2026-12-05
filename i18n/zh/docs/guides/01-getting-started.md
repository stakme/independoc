---
title: 快速开始
sidebar_position: 1
description: independoc 的运行要求、基本命令、目录结构与 URL 规则
tags: [快速开始, cli]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/zh/docs/guides/01-getting-started.md
---

# 快速开始

需要 **Node.js 22.0.0 及以上版本**（推荐 Node.js 22 / 24 LTS）。可通过 npm（`npx independoc`）或直接克隆仓库来创建、预览和构建文档站点。

## 初始化与构建步骤

1. 确认 Node.js 版本。

   ```bash
   node --version
   # 需为 v22.x.x 及以上
   ```

2. 初始化新的文档项目。

   ```bash
   npx independoc init ./my-docs
   cd my-docs
   ```

3. 启动本地开发服务器进行预览。

   ```bash
   npx independoc serve --port 3000
   ```

4. 校验内部链接并构建静态站点。

   ```bash
   npx independoc check
   npx independoc build --strict-links
   ```

如需在项目中固定版本，可执行 `npm install -D independoc`（无外部依赖，仅安装本体）。如果直接克隆了 `independoc` 仓库，无需执行 `npm install`，可直接运行 `node ./bin/independoc.js ...`、`npm run serve` 或 `npm run build`。

## 基本命令

### 初始化（`init`）

创建最小化的文档项目结构。

```bash
npx independoc init ./my-docs
cd my-docs
```

命令会生成 `independoc.config.json`、`docs/index.md` 和 `docs/01-getting-started.md`。若要预览或构建本仓库自身的官方文档，可在仓库根目录运行 `npm run serve` 或 `npm run build`。

### 本地预览（`serve`）

启动支持文件监听和 SSE（Server-Sent Events）自动刷新的本地开发服务器。

```bash
npx independoc serve --port 3000
```

默认绑定到 `127.0.0.1`，并校验 `Host` 请求头以防范 DNS 重绑定。

### 静态构建（`build`）

将 `docs/`（以及配置后的 `i18n/` 与 `versioned_docs/`）中的 Markdown 与 `static/` 静态资源输出到 `dist/`。

```bash
npx independoc build --strict-links
```

产物会先写入临时目录，构建完成后再替换目标目录，避免失败时破坏已有 `dist/`。

### 链接检查（`check`）

在不写入文件的情况下，检查 Markdown 语法、重复路由、内部链接、标题锚点与导航链接。

```bash
npx independoc check
```

## 目录结构与 URL 规则

`docs/` 下的目录和文件会自动映射为侧边栏层级和末尾带 `/` 的 URL。如需多语言文档，请添加 `i18n/<locale>/docs/`，并在 `i18n.locales` 与 `i18n.localeConfigs` 中注册该语言。

```text
docs/
  index.md                          -> /
  guides/
    _category.json                  # 分类名称、排序及默认折叠状态
    01-getting-started.md           -> /guides/getting-started/
    02-markdown.md                  -> /guides/markdown/
    03-components.md                -> /guides/components/
  reference/
    _category.json
    01-configuration.md             -> /reference/configuration/
    02-cli-and-api.md               -> /reference/cli-and-api/
  design/
    _category.json
    01-zero-dependency.md           -> /design/zero-dependency/
i18n/
  en/docs/                          -> /en/...
  zh/docs/                          -> /zh/...
static/                             # 原样复制的静态资源
independoc.config.json              # 站点配置
```

- **移除数字前缀**：`01-getting-started.md` 中的 `01-` 用于排序，并会从最终 URL 中移除。
- **索引页**：`index.md`（或 `README.md`）对应所在目录的根 URL。
- **相对 `.md` 链接重写**：诸如 `[配置参考](../reference/01-configuration.md)` 的相对链接会在构建时转换为包含 `basePath` 与语言前缀的 URL。
- **草稿排除**：Frontmatter 中设置 `draft: true` 的页面不会出现在正式构建、搜索索引及 `llms.txt` 中（仅在传入 `--include-drafts` 时包含）。

支持的 Markdown 语法与语法高亮说明见 [Markdown 支持](./02-markdown.md)，内置 `<nd-*>` 组件见 [内置组件](./03-components.md)。
