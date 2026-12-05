---
title: 独自 Web Components の作り方
sidebar_label: 独自 Web Components
sidebar_position: 4
description: バニラ JS 1 ファイルで独自の対話コンポーネントを Markdown に埋め込む手順
tags: [web-components, guide]
---

# 独自 Web Components の作り方

`independoc` では、ブラウザ標準の Custom Elements を使って、独自のインタラクティブなコンポーネントを Markdown 内にそのまま埋め込めます。

## 追加手順

### 1. `static/` に Custom Element を配置する

タグ名にはハイフン（`-`）を含めます（HTML 標準仕様）。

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

### 2. `independoc.config.json` に登録する

```json title="independoc.config.json" {2}
{
  "customScripts": ["/hello-counter.js"]
}
```

### 3. Markdown に記述する

```markdown
<hello-counter start="1" label="クリック回数" reset-label="リセット">
  <p>JavaScript が無効な環境では、このフォールバック説明文が表示されます。</p>
</hello-counter>
```

## 動作例（`<hello-counter>`）

このサイトでも `static/hello-counter.js` を読み込んでおり、以下の要素が動作します。

<hello-counter start="1" label="クリック回数" reset-label="リセット">
  <p>JavaScript が無効な環境では、このフォールバック説明文が表示されます。</p>
</hello-counter>

カスタム要素の内側に通常のテキストや表をフォールバックとして書いておくと、JavaScript が無効なブラウザ、クローラー、ローカル全文検索インデックスにも内容が含まれます。実際のフォールバック表示は [No-JS プレビュー（独自 Web Components）](https://independoc.stak.me/no-js/guides/custom-components/) で確認できます。
