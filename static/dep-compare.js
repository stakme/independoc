/* Example user-defined zero-dependency Web Component: <site-dep-compare> */

const METRICS = {
  packages: {
    label: '推移依存 npm パッケージ数（目安・線形スケール）',
    note: 'npm install 不要な nulldepdoc はランタイム・開発ともに 0 パッケージです。バー長は最大値 1,000 を基準とした件数比で表しています。',
    maxValue: 1000,
    items: [
      { name: 'nulldepdoc (案 1)', value: 0, display: '0 パッケージ', isZero: true },
      { name: '@mdx-js/mdx 単体', value: 112, display: '約 112〜114 パッケージ', isZero: false },
      { name: 'Docusaurus (classic)', value: 1000, display: '1,000+ パッケージ', isZero: false },
    ],
  },
  install: {
    label: 'CI ビルドに必要な npm install ステップ数',
    note: 'レジストリ通信や postinstall スクリプト実行を丸ごと省けます。',
    maxValue: 1,
    items: [
      { name: 'nulldepdoc (案 1)', value: 0, display: '0 回（不要）', isZero: true },
      { name: '一般的な JS SSG', value: 1, display: '1 回（npm ci / キャッシュ管理）', isZero: false },
    ],
  },
};

class SiteDepCompare extends HTMLElement {
  connectedCallback() {
    if (this._initialized) return;
    this._initialized = true;
    this._mode = 'packages';

    this.innerHTML = '';

    const head = document.createElement('div');
    head.className = 'sdc-head';

    this._titleEl = document.createElement('div');
    this._titleEl.className = 'sdc-title';

    const controls = document.createElement('div');
    controls.className = 'sdc-controls';

    // Create buttons once so toggling modes preserves keyboard focus
    this._buttons = [
      this._makeButton('packages', '依存パッケージ数'),
      this._makeButton('install', 'CI インストール'),
    ];
    controls.append(...this._buttons);
    head.append(this._titleEl, controls);

    this._rowsEl = document.createElement('div');
    this._rowsEl.className = 'sdc-rows';

    this._noteEl = document.createElement('div');
    this._noteEl.className = 'sdc-note';

    this.append(head, this._rowsEl, this._noteEl);
    this._updateView();
  }

  _makeButton(mode, text) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sdc-btn';
    btn.dataset.mode = mode;
    btn.textContent = text;
    btn.addEventListener('click', () => {
      if (this._mode === mode) return;
      this._mode = mode;
      this._updateView();
    });
    return btn;
  }

  _updateView() {
    const metric = METRICS[this._mode];
    this._titleEl.textContent = metric.label;
    this._noteEl.textContent = metric.note;

    for (const btn of this._buttons) {
      btn.setAttribute('aria-pressed', String(btn.dataset.mode === this._mode));
    }

    const scaleMax = metric.maxValue || Math.max(...metric.items.map((i) => i.value), 1);
    const fragment = document.createDocumentFragment();

    for (const item of metric.items) {
      const row = document.createElement('div');
      row.className = 'sdc-row';

      const label = document.createElement('div');
      label.className = 'sdc-row__label';

      const name = document.createElement('span');
      name.className = 'sdc-row__name';
      name.textContent = item.name;

      const valWrap = document.createElement('span');
      valWrap.className = 'sdc-row__value';
      if (item.isZero) {
        const pill = document.createElement('span');
        pill.className = 'sdc-zero-pill';
        pill.textContent = 'ZERO';
        valWrap.append(pill, document.createTextNode(` ${item.display}`));
      } else {
        valWrap.textContent = item.display;
      }

      label.append(name, valWrap);

      const track = document.createElement('div');
      track.className = 'sdc-bar-track';

      const pct = Math.max(0, Math.min(100, (item.value / scaleMax) * 100));
      const fill = document.createElement('div');
      fill.className = 'sdc-bar-fill';
      fill.style.width = `${pct}%`;

      track.appendChild(fill);
      row.append(label, track);
      fragment.appendChild(row);
    }

    this._rowsEl.replaceChildren(fragment);
  }
}

if (!customElements.get('site-dep-compare')) {
  customElements.define('site-dep-compare', SiteDepCompare);
}
