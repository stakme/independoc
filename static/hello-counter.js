/* Example user-defined zero-dependency Web Component: <hello-counter> */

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
