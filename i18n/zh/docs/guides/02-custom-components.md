---
title: 自定义 Web Components 指南
sidebar_position: 2
description: 仅用一个原生 JS 文件，在 Markdown 中嵌入团队自定义交互组件的步骤
tags: [web-components, 指南]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/zh/docs/guides/02-custom-components.md
---

# 自定义 Web Components 指南

使用 `independoc`，您可以直接通过浏览器标准的 Custom Elements，在 Markdown 中嵌入团队专属的交互式组件。

## 3 步添加自定义组件

<nd-steps>

1. **在 `static/` 下放置原生 JS Custom Element**

   按照 HTML 规范，自定义元素标签名必须包含连字符（`-`）。

   ```js title="static/hello-counter.js" {1,9,20,33} showLineNumbers
   class HelloCounter extends HTMLElement {
     connectedCallback() {
       if (this._initialized) return;
       this._initialized = true;

       const initial = Number(this.getAttribute('start') || 0);
       let count = Number.isFinite(initial) ? initial : 0;
       const label = this.getAttribute('label') || 'Clicks';
       const resetLabel = this.getAttribute('reset-label') || 'Reset';

       this.innerHTML = '';

       const wrap = document.createElement('div');
       wrap.className = 'hc-wrap';

       const btn = document.createElement('button');
       btn.type = 'button';
       btn.className = 'nd-icon-btn hc-btn';

       const resetBtn = document.createElement('button');
       resetBtn.type = 'button';
       resetBtn.className = 'nd-icon-btn hc-reset';
       resetBtn.textContent = resetLabel;

       const update = () => {
         btn.textContent = `${label}: ${count}`;
       };

       btn.addEventListener('click', () => {
         count += 1;
         update();
       });
       resetBtn.addEventListener('click', () => {
         count = Number.isFinite(initial) ? initial : 0;
         update();
       });

       update();
       wrap.append(btn, resetBtn);
       this.append(wrap);
     }
   }

   if (!customElements.get('hello-counter')) {
     customElements.define('hello-counter', HelloCounter);
   }
   ```

2. **在 `independoc.config.json` 中注册脚本**

   ```json title="independoc.config.json" {2}
   {
     "customScripts": ["/hello-counter.js"]
   }
   ```

3. **直接在 Markdown 中使用**

   ```markdown
   <hello-counter start="1" label="点击次数" reset-label="重置">
     <p>在禁用 JavaScript 的环境中，这段回退文本会原样显示。</p>
   </hello-counter>
   ```

</nd-steps>

## 在线演示（`<hello-counter>`）

本官方文档站点已注册 `static/hello-counter.js`，下方即为实际运行的自定义组件。您可以点击按钮测试计数与重置效果。

<hello-counter start="1" label="点击次数" reset-label="重置">
  <p>在禁用 JavaScript 的环境中，这段回退文本会原样显示。</p>
</hello-counter>

:::tip[渐进增强小技巧]
在自定义元素标签内部编写普通文本或静态表格作为回退内容，可以确保无 JS 浏览器、搜索引擎爬虫以及本地全文搜索索引都能正常获取其中的信息。
:::
