---
title: 自定义 Web Components 指南
sidebar_label: 自定义 Web Components
sidebar_position: 4
description: 使用单个原生 JS 文件在 Markdown 中嵌入自定义交互组件的步骤
tags: [web-components, 指南]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/zh/docs/guides/04-custom-components.md
---

# 自定义 Web Components 指南

在 `independoc` 中，可以直接使用浏览器标准的 Custom Elements，在 Markdown 中嵌入自定义交互组件。

## 添加步骤

### 1. 在 `static/` 下放置 Custom Element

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

### 2. 在 `independoc.config.json` 中注册脚本

```json title="independoc.config.json" {2}
{
  "customScripts": ["/hello-counter.js"]
}
```

### 3. 在 Markdown 中使用

```markdown
<hello-counter start="1" label="点击次数" reset-label="重置">
  <p>在禁用 JavaScript 的环境中，这段回退文本会原样显示。</p>
</hello-counter>
```

## 示例（`<hello-counter>`）

本站点已注册 `static/hello-counter.js`，下方为运行示例。

<hello-counter start="1" label="点击次数" reset-label="重置">
  <p>在禁用 JavaScript 的环境中，这段回退文本会原样显示。</p>
</hello-counter>

在自定义元素内部放置普通文本或静态表格作为回退内容，可确保禁用 JS 的浏览器、爬虫以及本地全文搜索索引都能读取对应信息。可在 [No-JS 实时预览（自定义 Web Components）](https://independoc.stak.me/no-js/zh/guides/custom-components/) 中直接查看上述回退效果。
