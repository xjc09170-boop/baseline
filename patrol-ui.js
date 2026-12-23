/* Normalize component presentation without moving Vue-owned DOM or changing actions. */
(function ensureRandomUUID() {
  try {
    var c = typeof crypto !== 'undefined' ? crypto : (typeof window !== 'undefined' ? window.crypto : null);
    if (c && typeof c.randomUUID === 'function') return;
    var polyfill = function randomUUID() {
      if (c && typeof c.getRandomValues === 'function') {
        var bytes = new Uint8Array(16);
        c.getRandomValues(bytes);
        bytes[6] = (bytes[6] & 0x0f) | 0x40;
        bytes[8] = (bytes[8] & 0x3f) | 0x80;
        var hex = Array.from(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
        return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
      }
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (ch) {
        var r = (Math.random() * 16) | 0;
        return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
      });
    };
    if (c) {
      try { c.randomUUID = polyfill; } catch (_) {
        try { Object.defineProperty(c, 'randomUUID', { value: polyfill, configurable: true }); } catch (__) {}
      }
    }
  } catch (_) {}
})();
(function(){
  const FALLBACK_IMG_SVG = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200">' +
    '<rect width="320" height="200" fill="#F1F5F9"/>' +
    '<g stroke="#94A3B8" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round" transform="translate(136,68)">' +
    '<rect x="4" y="4" width="40" height="32" rx="4"/>' +
    '<circle cx="16" cy="16" r="3.5"/>' +
    '<path d="m4 30 12-10 8 7 6-5 14 12"/>' +
    '</g>' +
    '<text x="160" y="132" text-anchor="middle" fill="#64748B" font-family="-apple-system,PingFang SC,sans-serif" font-size="12">暂无抓拍图</text>' +
    '</svg>'
  );

  const paths = {
    search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
    reset:'<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',
    edit:'<path d="m15 4 5 5M4 20l5-1L20 8a2 2 0 0 0-5-5L4 14z"/>',
    trash:'<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
    eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    close:'<path d="m6 6 12 12M6 18 18 6"/>',
    download:'<path d="M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5"/>',
    upload:'<path d="M12 16V3m-4 4 4-4 4 4M4 16v5h16v-5"/>',
    save:'<path d="M4 3h13l4 4v14H3V3h1M7 3v6h10V3M7 21v-8h10v8"/>',
    settings:'<path d="m9 3-1 3-3 1-2 3 2 2-1 3 3 3 3-1 2 2 3-2 1-3 3-1-1-4-3-1-1-3z"/><circle cx="11" cy="11" r="3"/>',
    play:'<path d="m7 4 13 8-13 8z"/>',
    pause:'<path d="M8 4v16M16 4v16"/>',
    stop:'<rect x="5" y="5" width="14" height="14" rx="1"/>',
    left:'<path d="m15 5-7 7 7 7"/>',
    right:'<path d="m9 5 7 7-7 7"/>',
    image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 6-6 4 4 3-3 5 5"/>',
    copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    check:'<path d="M5 13l4 4L19 7"/>',
    ban:'<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
    file:'<path d="M6 2h9l5 5v15H6zM14 2v6h6M9 13h6m-6 4h6"/>',
    map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>',
    video:'<rect x="3" y="5" width="14" height="14" rx="2"/><path d="m17 10 4-2v8l-4-2z"/>',
    bell:'<path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    shield:'<path d="M12 3 4 7v5c0 5 3.5 8.5 8 10 4.5-1.5 8-5 8-10V7l-8-4z"/>',
    link:'<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6M10 14 21 3"/>'
  };

  const aliases = {
    search:['fa-search','fa-magnifying-glass'],
    reset:['fa-refresh','fa-rotate-left','fa-undo','fa-arrows-rotate'],
    plus:['fa-plus'],
    edit:['fa-pencil','fa-pencil-square-o','fa-pen','fa-pen-to-square','fa-edit'],
    trash:['fa-trash','fa-trash-o','fa-trash-can'],
    eye:['fa-eye'],
    close:['fa-times','fa-close','fa-xmark'],
    download:['fa-download'],
    upload:['fa-upload'],
    save:['fa-save','fa-floppy-o','fa-floppy-disk'],
    left:['fa-angle-left','fa-chevron-left'],
    right:['fa-angle-right','fa-chevron-right'],
    image:['fa-picture-o','fa-image'],
    copy:['fa-copy','fa-clone','fa-files-o'],
    check:['fa-check','fa-check-circle','fa-circle-check'],
    ban:['fa-ban','fa-times-circle'],
    file:['fa-file-text-o','fa-file-lines','fa-file-pdf-o'],
    map:['fa-map','fa-map-o','fa-map-marker'],
    video:['fa-video-camera','fa-video'],
    bell:['fa-bell','fa-bell-o'],
    user:['fa-user','fa-user-o'],
    shield:['fa-shield','fa-shield-halved'],
    link:['fa-external-link','fa-up-right-from-square']
  };

  const icons = {};
  Object.entries(paths).forEach(([name, path]) => {
    icons[name] = 'url("data:image/svg+xml,' + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`
    ) + '")';
  });

  function applyImageFallback(img) {
    if (!img || img.dataset.puiFallbackApplied === '1') return;
    img.dataset.puiFallbackApplied = '1';
    img.src = FALLBACK_IMG_SVG;
    img.classList.add('pui-img-fallback');
  }

  document.addEventListener('error', function(e) {
    if (e.target && e.target.tagName === 'IMG') {
      applyImageFallback(e.target);
    }
  }, true);

  function enhanceClearableInputs() {
    const filterInputs = document.querySelectorAll(
      '.unified-filter-card input[type="text"], .unified-filter-card input[type="search"], ' +
      '.user-filter-card input[type="text"], .resource-filter input[type="text"]'
    );
    filterInputs.forEach(input => {
      if (input.readOnly || input.disabled || input.dataset.puiClearBound === '1') return;
      if (input.closest('.combo-filter, .unified-date-range, .date-range')) return;
      const wrap = input.parentElement;
      if (!wrap) return;
      const pos = getComputedStyle(wrap).position;
      if (pos === 'static') wrap.style.position = 'relative';
      input.dataset.puiClearBound = '1';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pui-clear-btn';
      btn.setAttribute('aria-label', '清空输入');
      btn.innerHTML = '&times;';
      btn.hidden = !input.value;

      const sync = () => {
        const hasVal = Boolean(input.value && input.value.length > 0);
        btn.hidden = !hasVal;
        input.classList.toggle('pui-has-clear', hasVal);
      };
      input.addEventListener('input', sync);
      input.addEventListener('change', sync);
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        input.value = '';
        sync();
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        input.focus();
      });
      wrap.appendChild(btn);
      sync();
    });
  }

  function classifyModalSize(dialog, originalMax) {
    if (dialog.dataset.puiSize) return;
    const px = parseFloat(originalMax);
    if (!Number.isFinite(px) || px <= 0) return;
    if (px <= 480) dialog.dataset.puiSize = 'sm';
    else if (px <= 680) dialog.dataset.puiSize = 'md';
    else if (px <= 960) dialog.dataset.puiSize = 'lg';
    else dialog.dataset.puiSize = 'xl';
  }

  function normalize() {
    const page = document.body.dataset.patrolUi;

    // 1. Broken image fallback pass
    document.querySelectorAll('img').forEach(img => {
      if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) {
        applyImageFallback(img);
      }
    });

    // 2. Data tables & icon actions
    document.querySelectorAll('.unified-data-table,.user-data-table').forEach(table => {
      const scroll = table.parentElement;
      if (scroll && !scroll.closest('.pui-dialog') && !scroll.classList.contains('data-panel') && !scroll.classList.contains('data-panel-scroll') && !scroll.closest('.config-settings-panel')) {
        scroll.classList.add('pui-table-surface');
      }
      table.querySelectorAll('button').forEach(button => {
        if (button.querySelector('i,svg') && !(button.textContent || '').trim() && !button.matches('.switch,.switch-sm,[role="switch"]')) {
          button.classList.add('pui-icon-action');
          if (!button.getAttribute('aria-label') && button.title) button.setAttribute('aria-label', button.title);
          if (/删除/.test(button.title)) button.classList.add('pui-danger');
        }
      });
    });

    // 3. Buttons normalization
    const buttonSelector = '.btn-primary,.btn-secondary,.btn-default,.btn-outline,.btn-add,.map-primary-action,.map-dialog-primary,.map-dialog-secondary,.template-create-btn,.dt-btn:not(.dt-icon),.btn-small,.btn-small-danger';
    document.querySelectorAll(buttonSelector).forEach(button => {
      if (!button.matches('button,a,input[type="button"],input[type="submit"]') || button.classList.contains('pui-icon-action')) return;
      button.classList.add('pui-button');
      button.classList.remove('pui-primary','pui-secondary','pui-danger');
      if (button.matches('.btn-primary,.btn-add,.map-primary-action,.map-dialog-primary,.template-create-btn,.primary')) button.classList.add('pui-primary');
      else if (button.matches('.btn-small-danger') || /^(删除|确认删除)$/.test(button.textContent.trim())) button.classList.add('pui-danger');
      else button.classList.add('pui-secondary');
    });

    // 4. Unified SVG icon replacement
    if (page !== 'remote') {
      document.querySelectorAll('i').forEach(icon => {
        if (icon.closest('.patrol-global-sidebar,.app-sidebar') || icon.classList.contains('pui-glyph')) return;
        const extraAliases = { settings:['fa-cog','fa-gear'], play:['fa-play'], pause:['fa-pause'], stop:['fa-stop'] };
        const match = Object.keys(paths).find(name => (aliases[name] || extraAliases[name] || []).some(alias => icon.classList.contains(alias)));
        if (!match) return;
        icon.classList.add('pui-glyph');
        icon.style.setProperty('--pui-icon', icons[match]);
        if (icon.closest('button') && icon.parentElement.textContent.trim()) icon.setAttribute('aria-hidden', 'true');
      });
    }

    // 5. Filter leading/trailing icon padding + clearable inputs
    document.querySelectorAll('.unified-filter-card input,.user-filter-card input').forEach(input => {
      const wrap = input.parentElement;
      if (!wrap || input.type === 'checkbox' || input.type === 'radio') return;
      const icon = [...wrap.children].find(el => el.matches('i,svg') && getComputedStyle(el).position === 'absolute');
      if (icon) {
        const css = getComputedStyle(icon);
        input.classList.add(css.left !== 'auto' && parseFloat(css.left) < 40 ? 'pui-has-leading-icon' : 'pui-has-trailing-icon');
      }
    });
    enhanceClearableInputs();

    // 6. Modals, 4-tier sizing & Right-Side Drawer for read-only log detail
    const candidates = document.querySelectorAll('.modal-overlay,.dt-overlay,div.fixed.inset-0,section.fixed.inset-0');
    candidates.forEach(overlay => {
      if (overlay.id === 'alertModal' && page !== 'remote') return;
      if (!overlay.classList.contains('pui-overlay')) {
        const layer = parseInt(getComputedStyle(overlay).zIndex) || 50;
        overlay.style.setProperty('--pui-modal-layer', String(1400 + Math.min(layer, 400)));
        overlay.classList.add('pui-overlay');
      }
      const dialog = [...overlay.children].find(el => el.matches('div,section') && !el.classList.contains('absolute') && !el.classList.contains('hidden'));
      if (!dialog) return;
      if (!dialog.classList.contains('pui-dialog')) {
        const originalMax = getComputedStyle(dialog).maxWidth;
        if (originalMax && originalMax !== 'none') {
          dialog.style.setProperty('--pui-dialog-max', originalMax);
          classifyModalSize(dialog, originalMax);
        }
      }
      dialog.classList.add('pui-dialog');
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');

      const heading = dialog.querySelector('h2,h3');
      if (heading) {
        if (!heading.id) heading.id = 'pui-dialog-title-' + (++normalize.id);
        dialog.setAttribute('aria-labelledby', heading.id);
      }
      if (overlay.classList.contains('dt-overlay') || overlay.id === 'report-modal') return;
      const children = [...dialog.children];
      const header = children.find(el => el.matches('.modal-header') || (el.querySelector('h2,h3') && !el.matches('form')));
      if (header) header.classList.add('pui-modal-header');
      const footer = children.find(el => el.matches('.modal-footer') || (el !== header && /border-t/.test(el.className) && el.querySelector('button')));
      if (footer) footer.classList.add('pui-modal-footer');
      dialog.querySelectorAll('button').forEach(button => {
        const label = button.textContent.trim();
        if (!/^(取消|关闭|保存|确认|提交|创建|下载|删除)/.test(label) || button.closest('table') || button.classList.contains('pui-icon-action') || button.matches('.action-btn-edit, .action-btn-save, .action-btn-delete')) return;
        button.classList.add('pui-button');
        button.classList.remove('pui-primary','pui-secondary','pui-danger');
        if (/^(删除|确认删除)/.test(label)) button.classList.add('pui-danger');
        else if (/^(保存|确认|提交|创建|下载)/.test(label)) button.classList.add('pui-primary');
        else button.classList.add('pui-secondary');
      });
      children.forEach(el => {
        if (el !== header && el !== footer && (el.matches('.modal-body') || /overflow-(y-)?auto/.test(el.className))) {
          el.classList.add('pui-modal-body');
        }
      });
    });
  }

  normalize.id = 0;
  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; normalize(); });
  }
  function start() {
    normalize();
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  /* ========================================================================
     Global Non-Blocking Notification & Dialog API: window.PatrolUI
     Replaces native window.alert / confirm / prompt across all modules.
     ======================================================================== */
  let toastStack = null;
  function ensureToastStack() {
    if (toastStack && document.body.contains(toastStack)) return toastStack;
    toastStack = document.createElement('div');
    toastStack.className = 'pui-toast-stack';
    toastStack.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastStack);
    return toastStack;
  }

  function inferToastType(msg, explicitType) {
    if (explicitType) return explicitType;
    const s = String(msg || '');
    if (/(成功|已保存|已更新|已删除|已清空|已导出|已标记|已完成|已下发|已启用|已复制)/.test(s)) return 'success';
    if (/(失败|错误|无法|无效|异常|不能为空|请先|请输入|请选择|冲突|不可)/.test(s)) return 'warning';
    return 'info';
  }

  function showToast(message, type, duration) {
    const stack = ensureToastStack();
    const kind = inferToastType(message, type);
    const el = document.createElement('div');
    el.className = `pui-toast pui-toast--${kind}`;
    const dot = document.createElement('span');
    dot.className = 'pui-toast-dot';
    const text = document.createElement('span');
    text.className = 'pui-toast-msg';
    text.textContent = String(message || '');
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'pui-toast-close';
    closeBtn.setAttribute('aria-label', '关闭提示');
    closeBtn.innerHTML = '&times;';
    el.append(dot, text, closeBtn);
    stack.appendChild(el);
    let timer = null;
    const dismiss = () => {
      if (timer) clearTimeout(timer);
      el.classList.add('is-leaving');
      setTimeout(() => el.remove(), 180);
    };
    closeBtn.addEventListener('click', dismiss);
    timer = setTimeout(dismiss, duration || 3200);
    return dismiss;
  }

  function openConfirm(message, options) {
    const opts = options || {};
    const msg = String(message || '');
    const isDanger = opts.danger !== undefined ? opts.danger : /(删除|永久|清空|急停|取消|解除|移除|断开|警告)/.test(msg);
    const title = opts.title || (isDanger ? '操作确认' : '提示确认');
    const okText = opts.confirmText || (/(删除)/.test(msg) ? '确认删除' : '确定');
    const cancelText = opts.cancelText || '取消';

    return new Promise(resolve => {
      const overlay = document.createElement('div');
      overlay.className = 'pui-sys-overlay';
      overlay.innerHTML =
        `<div class="pui-sys-dialog" role="alertdialog" aria-modal="true">` +
          `<div class="pui-sys-header"><h3>${title}</h3><button type="button" class="pui-sys-close" aria-label="关闭">&times;</button></div>` +
          `<div class="pui-sys-body"><p class="pui-sys-message"></p></div>` +
          `<div class="pui-sys-footer">` +
            `<button type="button" class="pui-button pui-secondary" data-act="cancel">${cancelText}</button>` +
            `<button type="button" class="pui-button ${isDanger ? 'pui-danger-solid' : 'pui-primary'}" data-act="ok">${okText}</button>` +
          `</div>` +
        `</div>`;
      overlay.querySelector('.pui-sys-message').textContent = msg;
      document.body.appendChild(overlay);

      const finish = (val) => {
        document.removeEventListener('keydown', onKey);
        overlay.remove();
        resolve(val);
      };
      const onKey = (e) => {
        if (e.key === 'Escape') finish(false);
        else if (e.key === 'Enter') finish(true);
      };
      document.addEventListener('keydown', onKey);
      overlay.addEventListener('click', (e) => { if (e.target === overlay) finish(false); });
      overlay.querySelector('.pui-sys-close').addEventListener('click', () => finish(false));
      overlay.querySelector('[data-act="cancel"]').addEventListener('click', () => finish(false));
      overlay.querySelector('[data-act="ok"]').addEventListener('click', () => finish(true));
      overlay.querySelector('[data-act="ok"]').focus();
    });
  }

  function openPrompt(message, defaultValue, options) {
    const opts = options || {};
    const title = opts.title || '输入信息';
    return new Promise(resolve => {
      const overlay = document.createElement('div');
      overlay.className = 'pui-sys-overlay';
      overlay.innerHTML =
        `<div class="pui-sys-dialog" role="dialog" aria-modal="true">` +
          `<div class="pui-sys-header"><h3>${title}</h3><button type="button" class="pui-sys-close" aria-label="关闭">&times;</button></div>` +
          `<div class="pui-sys-body">` +
            `<label class="pui-sys-prompt-label"></label>` +
            `<input type="text" class="pui-sys-prompt-input" />` +
          `</div>` +
          `<div class="pui-sys-footer">` +
            `<button type="button" class="pui-button pui-secondary" data-act="cancel">取消</button>` +
            `<button type="button" class="pui-button pui-primary" data-act="ok">确定</button>` +
          `</div>` +
        `</div>`;
      overlay.querySelector('.pui-sys-prompt-label').textContent = String(message || '');
      const input = overlay.querySelector('.pui-sys-prompt-input');
      input.value = defaultValue != null ? String(defaultValue) : '';
      document.body.appendChild(overlay);

      const finish = (val) => {
        document.removeEventListener('keydown', onKey);
        overlay.remove();
        resolve(val);
      };
      const onKey = (e) => {
        if (e.key === 'Escape') finish(null);
        else if (e.key === 'Enter') finish(input.value);
      };
      document.addEventListener('keydown', onKey);
      overlay.addEventListener('click', (e) => { if (e.target === overlay) finish(null); });
      overlay.querySelector('.pui-sys-close').addEventListener('click', () => finish(null));
      overlay.querySelector('[data-act="cancel"]').addEventListener('click', () => finish(null));
      overlay.querySelector('[data-act="ok"]').addEventListener('click', () => finish(input.value));
      input.focus();
      input.select();
    });
  }

  window.PatrolUI = {
    toast: showToast,
    alert: (msg, type) => showToast(msg, type),
    confirm: openConfirm,
    prompt: openPrompt
  };

  // Upgrade any remaining native window.alert() calls to non-blocking top-right toasts
  window.alert = function(msg) { showToast(msg); };
})();
