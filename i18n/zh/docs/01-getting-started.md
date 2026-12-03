---
title: 快速开始
sidebar_position: 1
description: 使用 independoc 快速搭建零依赖文档站点的最短步骤
tags: [快速开始, cli]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/zh/docs/01-getting-started.md
---

# 快速开始

只要安装了 **Node.js 22.0.0 及以上版本**（推荐 Node.js 22 / 24 LTS），即可通过 npm（`npx independoc`）或直接克隆仓库来初始化、预览和构建文档站点。`independoc` 本身的外部依赖为 **0**。

## 快速上手步骤

<nd-steps>

1. 确认 Node.js 版本。

   ```bash
   node --version
   # 需为 v22.x.x 及以上
   ```

2. 初始化新的文档项目模板。

   ```bash
   npx independoc init ./my-docs
   cd my-docs
   ```

3. 启动带实时重载的本地开发服务器。

   ```bash
   npx independoc serve --port 3000
   ```

4. 校验内部链接并构建静态站点。

   ```bash
   npx independoc check
   npx independoc build --strict-links
   ```

</nd-steps>

:::tip[本地安装或直接运行仓库]
如需在项目中固定版本，可执行 `npm install -D independoc`（由于依赖为 0，仅会安装本体）。如果您直接克隆了 `independoc` 仓库，则无需执行 `npm install`，可直接运行 `node ./bin/independoc.js ...`、`npm run serve` 或 `npm run build`。
:::

## 核心工作流

<nd-tabs group-id="workflow">
  <nd-tab label="初始化（init）" value="init">
    几秒钟内生成最小化的文档项目脚手架。

    ```bash
    npx independoc init ./my-docs
    cd my-docs
    ```

    命令会创建 `independoc.config.json`、`docs/index.md` 和 `docs/01-getting-started.md`。若要预览或构建本仓库自身的官方文档，可在仓库根目录直接运行 `npm run serve` 或 `npm run build`。
  </nd-tab>
  <nd-tab label="本地预览（serve）" value="serve">
    启动具备文件监听和 SSE（Server-Sent Events）自动刷新功能的本地预览服务器。

    ```bash
    npx independoc serve --port 3000
    ```

    默认仅绑定到 `127.0.0.1`，并启用 `Host` 请求头校验以防范 DNS 重绑定攻击。
  </nd-tab>
  <nd-tab label="静态构建（build）" value="build">
    将 `docs/`（以及配置后的 `i18n/` 与 `versioned_docs/`）中的 Markdown 与 `static/` 静态资源构建输出到 `dist/`。

    ```bash
    npx independoc build --strict-links
    ```

    构建产物会先写入临时暂存目录，全部成功后再原子替换目标目录，避免构建失败破坏已有 `dist/`。
  </nd-tab>
  <nd-tab label="链接检查（check）" value="check">
    在不写入文件的情况下，统一检查 Markdown 语法、重复路由、内部链接、标题锚点与导航链接。

    ```bash
    npx independoc check
    ```
  </nd-tab>
</nd-tabs>

## 目录结构与 URL 规则

`docs/` 下的目录和文件会自动映射为侧边栏层级和简洁 URL（以 `/` 结尾）。如需多语言文档，请添加 `i18n/<locale>/docs/`，并在 `i18n.locales` 与 `i18n.localeConfigs` 中登记该语言。

<nd-file-tree>
- docs/
  - **index.md** → `/`
  - 01-getting-started.md → `/getting-started/`
  - 02-markdown-and-components.md → `/markdown-and-components/`
  - 03-configuration.md → `/configuration/`
  - guides/
    - `_category.json` 分类显示名称、排序及默认折叠状态
    - 01-zero-dependency-design.md → `/guides/zero-dependency-design/`
    - 03-deployment.md → `/guides/deployment/`
- i18n/
  - en/
    - docs/ → `/en/...`
  - zh/
    - docs/ → `/zh/...`
- static/ 原样复制的静态资源
- **independoc.config.json** 站点配置文件
</nd-file-tree>

- **自动移除数字前缀**：`01-getting-started.md` 中的 `01-` 用于排序，并会自动从最终 URL 中移除。
- **索引页**：`index.md`（或 `README.md`）对应所在目录的根 URL。
- **相对 `.md` 链接重写**：诸如 `[配置参考](./03-configuration.md)` 的相对链接会在构建时自动转换为包含 `basePath` 与语言前缀的最终 URL。
- **草稿排除**：Frontmatter 中设置了 `draft: true` 的文档不会出现在正式构建、搜索索引及 `llms.txt` 中（仅在传入 `--include-drafts` 时包含）。

继续阅读 [Markdown 与 HTML / Web Components](./02-markdown-and-components.md)。
