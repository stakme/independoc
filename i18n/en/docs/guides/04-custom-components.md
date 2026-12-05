---
title: Custom Web Components Guide
sidebar_label: Custom Web Components
sidebar_position: 4
description: How to embed interactive custom components in Markdown with a single vanilla JS file
tags: [web-components, guide]
custom_edit_url: https://github.com/stakme/independoc/edit/main/i18n/en/docs/guides/04-custom-components.md
---

# Custom Web Components Guide

With `independoc`, you can embed custom interactive UI components directly in Markdown using standard browser Custom Elements.

## Steps

### 1. Place a Custom Element in `static/`

Custom element tag names must contain a hyphen (`-`) per the HTML specification.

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

### 2. Register it in `independoc.config.json`

```json title="independoc.config.json" {2}
{
  "customScripts": ["/hello-counter.js"]
}
```

### 3. Use it in Markdown

```markdown
<hello-counter start="1" label="Clicks" reset-label="Reset">
  <p>When JavaScript is disabled, this fallback text is displayed as-is.</p>
</hello-counter>
```

## Example (`<hello-counter>`)

This site loads `static/hello-counter.js` and renders the element below.

<hello-counter start="1" label="Clicks" reset-label="Reset">
  <p>When JavaScript is disabled, this fallback text is displayed as-is.</p>
</hello-counter>

Including plain text or a static table inside your custom element as fallback content keeps that content available to browsers without JavaScript, crawlers, and the local full-text search index. You can inspect this fallback directly in the [No-JS Live Preview (Custom Web Components)](https://independoc.stak.me/no-js/en/guides/custom-components/).
