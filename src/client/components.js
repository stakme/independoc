/* independoc built-in Web Components — zero dependencies, standard Custom Elements */

const TAB_SYNC_EVENT = 'independoc:tab-sync';

class NdTabs extends HTMLElement {
  connectedCallback() {
    if (!this._initialized) {
      this._initialized = true;
      this._initDom();
    }
    this._attachSync();
    this._attachScrollHints();
  }

  disconnectedCallback() {
    this._detachSync();
    this._detachScrollHints();
  }

  _initDom() {
    const tabs = Array.from(this.children).filter((el) => el.tagName === 'ND-TAB');
    if (tabs.length === 0) return;

    const header = document.createElement('div');
    header.className = 'nd-tabs__header';

    const bar = document.createElement('div');
    bar.className = 'nd-tabs__bar';
    bar.setAttribute('role', 'tablist');
    header.appendChild(bar);

    this._header = header;
    this._bar = bar;
    this._tabs = tabs;
    this._buttons = [];
    this._selectedIndex = 0;

    const uid = Math.random().toString(36).slice(2, 8);

    tabs.forEach((panel, index) => {
      const label = panel.getAttribute('label') || `Tab ${index + 1}`;
      const value = panel.getAttribute('value') || label;
      const tabId = `nd-tab-${uid}-${index}`;
      const panelId = `nd-panel-${uid}-${index}`;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nd-tabs__btn';
      btn.id = tabId;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-controls', panelId);
      btn.dataset.value = value;
      btn.textContent = label;

      panel.id = panelId;
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tabId);

      btn.addEventListener('click', () => this.select(index, true));
      btn.addEventListener('keydown', (e) => this._onKeyDown(e, index));

      bar.appendChild(btn);
      this._buttons.push(btn);
    });

    this.prepend(header);

    let initialIndex = tabs.findIndex((t) => t.hasAttribute('default'));
    if (initialIndex < 0) initialIndex = 0;

    const groupId = this.getAttribute('group-id') || '';
    if (groupId) {
      const savedIndex = this._findSavedIndex(groupId);
      if (savedIndex >= 0) initialIndex = savedIndex;
    }

    this.select(initialIndex, false);
  }

  _attachScrollHints() {
    const bar = this._bar;
    if (!bar) return;
    if (!this._scrollHandler) {
      this._scrollHandler = () => this._updateScrollFades();
    }
    if (!this._scrollAttached) {
      bar.addEventListener('scroll', this._scrollHandler, { passive: true });
      if (typeof ResizeObserver === 'function') {
        this._resizeObserver = new ResizeObserver(this._scrollHandler);
        this._resizeObserver.observe(bar);
      } else {
        window.addEventListener('resize', this._scrollHandler, { passive: true });
      }
      this._scrollAttached = true;
    }
    this._updateScrollFades();
    if (typeof requestAnimationFrame === 'function') {
      if (this._rafId != null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(this._rafId);
      }
      this._rafId = requestAnimationFrame(() => {
        this._rafId = null;
        if (!this._scrollAttached) return;
        this._ensureTabVisible(this._buttons?.[this._selectedIndex], false);
        this._updateScrollFades();
      });
    }
  }

  _detachScrollHints() {
    if (this._rafId != null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    if (!this._scrollAttached) return;
    if (this._bar && this._scrollHandler) {
      this._bar.removeEventListener('scroll', this._scrollHandler);
    }
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    } else if (this._scrollHandler) {
      window.removeEventListener('resize', this._scrollHandler);
    }
    this._scrollAttached = false;
  }

  _updateScrollFades() {
    const header = this._header;
    const bar = this._bar;
    if (!header || !bar) return;
    const maxScroll = bar.scrollWidth - bar.clientWidth;
    header.dataset.fadeLeft = String(bar.scrollLeft > 2);
    header.dataset.fadeRight = String(maxScroll - bar.scrollLeft > 2);
  }

  _ensureTabVisible(btn, smooth = false) {
    const bar = this._bar;
    if (!bar || !btn || bar.scrollWidth <= bar.clientWidth) return;
    const pad = 28;
    const btnLeft = btn.offsetLeft;
    const btnRight = btnLeft + btn.offsetWidth;
    const viewLeft = bar.scrollLeft;
    const viewRight = viewLeft + bar.clientWidth;
    let target = null;
    if (btnLeft < viewLeft + pad) {
      target = Math.max(0, btnLeft - pad);
    } else if (btnRight > viewRight - pad) {
      target = btnRight - bar.clientWidth + pad;
    }
    if (target !== null) {
      if (smooth && typeof bar.scrollTo === 'function') {
        bar.scrollTo({ left: target, behavior: 'smooth' });
      } else {
        bar.scrollLeft = target;
      }
    }
  }

  _findSavedIndex(groupId) {
    try {
      const saved = localStorage.getItem(`nd-tab:${groupId}`);
      if (saved && this._buttons) {
        return this._buttons.findIndex((b) => b.dataset.value === saved);
      }
    } catch {
      // Ignore storage errors in restricted environments
    }
    return -1;
  }

  _attachSync() {
    const groupId = this.getAttribute('group-id') || '';
    if (!groupId || !this._buttons || this._buttons.length === 0) return;

    // Re-sync in case a tab selection happened while this element was temporarily detached
    const savedIndex = this._findSavedIndex(groupId);
    if (savedIndex >= 0) {
      this.select(savedIndex, false);
    }

    if (!this._syncHandler) {
      this._syncHandler = (e) => {
        if (e.detail?.groupId !== groupId || e.detail?.source === this) return;
        const found = this._buttons.findIndex((b) => b.dataset.value === e.detail.value);
        if (found >= 0) this.select(found, false);
      };
    }
    if (!this._syncAttached) {
      window.addEventListener(TAB_SYNC_EVENT, this._syncHandler);
      this._syncAttached = true;
    }
  }

  _detachSync() {
    if (this._syncHandler && this._syncAttached) {
      window.removeEventListener(TAB_SYNC_EVENT, this._syncHandler);
      this._syncAttached = false;
    }
  }

  select(index, broadcast) {
    if (!this._tabs || !this._buttons) return;
    this._selectedIndex = index;
    this._tabs.forEach((panel, i) => {
      const active = i === index;
      const btn = this._buttons[i];
      btn.setAttribute('aria-selected', String(active));
      btn.tabIndex = active ? 0 : -1;
      panel.hidden = !active;
    });
    this._ensureTabVisible(this._buttons[index], Boolean(broadcast));
    this._updateScrollFades();

    const groupId = this.getAttribute('group-id');
    if (broadcast && groupId) {
      const value = this._buttons[index]?.dataset.value;
      if (value) {
        try {
          localStorage.setItem(`nd-tab:${groupId}`, value);
        } catch {
          // Ignore storage errors
        }
        window.dispatchEvent(
          new CustomEvent(TAB_SYNC_EVENT, { detail: { groupId, value, source: this } }),
        );
      }
    }
  }

  _onKeyDown(e, index) {
    const count = this._buttons.length;
    let next = null;
    if (e.key === 'ArrowRight') next = (index + 1) % count;
    else if (e.key === 'ArrowLeft') next = (index - 1 + count) % count;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = count - 1;
    if (next !== null) {
      e.preventDefault();
      this.select(next, true);
      this._buttons[next].focus();
    }
  }
}

class NdCallout extends HTMLElement {
  connectedCallback() {
    if (this._initialized) return;
    this._initialized = true;

    const type = (this.getAttribute('type') || 'note').toLowerCase();
    const defaultTitles = {
      note: 'Note',
      tip: 'Tip',
      info: 'Info',
      warning: 'Warning',
      caution: 'Caution',
      danger: 'Danger',
    };
    const titleText = this.getAttribute('title') || defaultTitles[type] || 'Note';

    const titleEl = document.createElement('div');
    titleEl.className = 'nd-callout__title';
    titleEl.textContent = titleText;

    const bodyEl = document.createElement('div');
    bodyEl.className = 'nd-callout__body';
    while (this.firstChild) {
      bodyEl.appendChild(this.firstChild);
    }

    this.append(titleEl, bodyEl);
  }
}

class NdDetails extends HTMLElement {
  connectedCallback() {
    if (this._initialized) return;
    this._initialized = true;

    const summaryText = this.getAttribute('summary') || 'Details';
    const open = this.hasAttribute('open');
    const details = document.createElement('details');
    if (open) details.open = true;

    const summary = document.createElement('summary');
    summary.textContent = summaryText;
    details.appendChild(summary);

    while (this.firstChild) {
      details.appendChild(this.firstChild);
    }

    this.style.padding = '0';
    this.style.border = '0';
    this.style.background = 'transparent';
    this.appendChild(details);
  }
}


class NdCard extends HTMLElement {}
class NdSteps extends HTMLElement {}
class NdFileTree extends HTMLElement {}

if (!customElements.get('nd-tabs')) customElements.define('nd-tabs', NdTabs);
if (!customElements.get('nd-callout')) customElements.define('nd-callout', NdCallout);
if (!customElements.get('nd-details')) customElements.define('nd-details', NdDetails);
if (!customElements.get('nd-card')) customElements.define('nd-card', NdCard);
if (!customElements.get('nd-steps')) customElements.define('nd-steps', NdSteps);
if (!customElements.get('nd-file-tree')) customElements.define('nd-file-tree', NdFileTree);
