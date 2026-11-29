/* Example user-defined zero-dependency Web Component: <site-dep-compare> */

const METRICS = {
  packages: {
    label: '推移依存 npm パッケージ数（目安）',
    note: 'npm install 不要な nulldepdoc はランタイム・開発ともに 0 パッケージです。',
    items: [
      { name: 'nulldepdoc (案 1)', value: 0, display: '0 パッケージ', pct: 2, highlight: true },
      { name: '@mdx-js/mdx 単体', value: 112, display: '約 112〜114 パッケージ', pct: 18 },
      { name: 'Docusaurus (classic)', value: 1000, display: '1,000+ パッケージ', pct: 100 },
    ],
  },
  install: {
    label: 'CI ビルドに必要な npm install ステップ',
    note: 'レジストリ通信や postinstall スクリプト実行を丸ごと省けます。',
    items: [
      { name: 'nulldepdoc (案 1)', value: 0, display: '不要（0 秒）', pct: 2, highlight: true },
      { name: '一般的な JS SSG', value: 1, display: 'npm ci / キャッシュ管理が必要', pct: 100 },
    ],
  },
};

class SiteDepCompare extends HTMLElement {
  connectedCallback() {
    if (this._initialized) return;
    this._initialized = true;
    this._mode = 'packages';
    this._render();
  }

  _render() {
    const metric = METRICS[this._mode];
    this.innerHTML = '';

    const head = document.createElement('div');
    head.className = 'sdc-head';

    const title = document.createElement('div');
    title.className = 'sdc-title';
    title.textContent = metric.label;

    const controls = document.createElement('div');
    controls.className = 'sdc-controls';

    const btnPkg = this._makeButton('packages', '依存パッケージ数');
    const btnCi = this._makeButton('install', 'CI インストール');
    controls.append(btnPkg, btnCi);
    head.append(title, controls);

    const rows = document.createElement('div');
    rows.className = 'sdc-rows';
    for (const item of metric.items) {
      const row = document.createElement('div');
      row.className = 'sdc-row';

      const label = document.createElement('div');
      label.className = 'sdc-row__label';

      const name = document.createElement('span');
      name.className = 'sdc-row__name';
      name.textContent = item.name;

      const val = document.createElement('span');
      val.className = 'sdc-row__value';
      val.textContent = item.display;

      label.append(name, val);

      const track = document.createElement('div');
      track.className = 'sdc-bar-track';

      const fill = document.createElement('div');
      fill.className = item.highlight ? 'sdc-bar-fill sdc-bar-fill--zero' : 'sdc-bar-fill';
      fill.style.width = `${item.pct}%`;

      track.appendChild(fill);
      row.append(label, track);
      rows.appendChild(row);
    }

    const note = document.createElement('div');
    note.className = 'sdc-note';
    note.textContent = metric.note;

    this.append(head, rows, note);
  }

  _makeButton(mode, text) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sdc-btn';
    btn.textContent = text;
    btn.setAttribute('aria-pressed', String(this._mode === mode));
    btn.addEventListener('click', () => {
      if (this._mode === mode) return;
      this._mode = mode;
      this._render();
    });
    return btn;
  }
}

if (!customElements.get('site-dep-compare')) {
  customElements.define('site-dep-compare', SiteDepCompare);
}
