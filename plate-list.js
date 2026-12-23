(() => {
  const project = decodeURIComponent(location.pathname).includes('/卧龙工厂巡检平台项目/') ? 'wolong' : 'baseline';
  const key = 'patrol-registered-plates:' + project;
  const sample = '浙BA1234';
  const localLabels = {manual:'手动新增', imported:'批量导入'};
  const feeds = {
    gate: {name:'园区车辆系统 · 园区登记车辆', rows:[['浙BA1234','园区通行车辆'], ['浙BF8261','日常通行车辆']]},
    warehouse: {name:'园区车辆系统 · 仓储登记车辆', rows:[['浙BD12345','仓储配送车辆']]},
    unavailable: {name:'示例数据源 · 连接失败'}
  };
  const normalize = value => String(value ?? '').normalize('NFKC').toUpperCase().replace(/[\s·•]/g, '');
  const isValid = value => /^[\u3400-\u9fff][A-Z][A-Z0-9]{4,5}[A-Z0-9\u3400-\u9fff]$/.test(value);
  const display = code => code.slice(0, 2) + '·' + code.slice(2);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const defaultLibrary = 'default';
  const prototypeOperator = 'admin_01';
  const dateInShanghai = () => new Date().toLocaleDateString('sv-SE', {timeZone:'Asia/Shanghai'});
  const libraryListHead = `<tr>
    <th width="60">序号</th><th width="280">车牌库</th><th width="120">车牌数量</th>
    <th>已下发设备</th><th>说明</th><th width="200">维护信息</th><th width="180">操作</th>
  </tr>`;
  const initial = () => ({entries:[{code:sample, local:{kind:'manual', note:'园区已登记车辆'}, feeds:{}}], sync:{}});
  function read() {
    const raw = localStorage.getItem(key);
    const state = raw ? JSON.parse(raw) : initial();
    if (state.libraries) return state;
    const {entries, sync, deviceDeliveries = {}} = state;
    return {
      libraries:[{id:defaultLibrary, name:'园区车牌库', note:'', entries, sync}],
      deviceDeliveries:Object.fromEntries(Object.entries(deviceDeliveries).map(([id, delivery]) =>
        [id, {...delivery, libraryId:defaultLibrary}]))
    };
  }
  function save(state) {
    localStorage.setItem(key, JSON.stringify(state));
  }
  function libraryStore(id) {
    const readLibrary = () => read().libraries.find(library => library.id === id);
    return {
      read:readLibrary,
      save(library, contentsChanged = false) {
        const state = read();
        const index = state.libraries.findIndex(item => item.id === id);
        if (index < 0) throw new Error('车牌库已删除');
        state.libraries[index] = {...library, updatedAt:dateInShanghai()};
        if (contentsChanged) markLibraryForRedistribution(state.deviceDeliveries, id);
        save(state);
      }
    };
  }

  function setLocal(entries, code, kind, note) {
    const existing = entries.find(row => row.code === code);
    if (existing) existing.local = {kind, note};
    else entries.unshift({code, local:{kind, note}, feeds:{}});
  }
  function releaseLocal(entries, code) {
    const entry = entries.find(row => row.code === code);
    if (entry) entry.local = null;
    return entries.filter(row => row.local || Object.keys(row.feeds).length);
  }
  function preview(rows, entries) {
    const known = new Set(entries.map(row => row.code));
    return rows.slice(1).flatMap((row, i) => {
      const code = normalize(row[0]), note = String(row[1] ?? '').trim();
      if (!code && !note) return [];
      const reason = !isValid(code) ? '车牌号格式有误' : known.has(code) ? '车牌已存在或在文件中重复' : '';
      if (!reason) known.add(code);
      return [{line:i + 2, code, note, reason, status:!reason ? '可导入' : isValid(code) ? '重复' : '格式有误'}];
    });
  }
  function applyFeed(state, source) {
    const entries = new Map(state.entries.map(row => [row.code, row]));
    const seen = new Set();
    const summary = {added:0, existing:0, failed:0};
    for (const [value, note] of feeds[source].rows) {
      const code = normalize(value);
      if (!isValid(code)) {
        summary.failed++;
        continue;
      }
      if (seen.has(code)) continue;
      seen.add(code);
      const existing = entries.get(code);
      if (existing) {
        if (!Object.hasOwn(existing.feeds, source)) existing.feeds[source] = note;
        summary.existing++;
      } else {
        state.entries.unshift({code, local:null, feeds:{[source]:note}});
        summary.added++;
      }
    }
    return summary;
  }

  function countSummary(items) {
    return `<dl class="plate-counts">${items.map(([label, count]) => `<div><dt>${label}</dt><dd>${Number.isInteger(count) ? count : '—'}</dd></div>`).join('')}</dl>`;
  }

  function sourceNames(row) {
    return [localLabels[row.local?.kind], ...Object.keys(row.feeds).map(id => feeds[id].name)].filter(Boolean);
  }
  function openDelivery(id, devices, update, deviceId) {
    const state = read();
    const library = state.libraries.find(item => item.id === id);
    if (!library) return;
    const targets = devices.filter(device => !deviceId || device.id === deviceId);
    const markup = renderDistributionForm({
      libraryName:library.name, count:library.entries.length, unit:'条车牌',
      offlineNote:'离线设备暂时无法下发，请在设备恢复在线后重试。',
      devices:targets.map(device => {
        const binding = state.deviceDeliveries[device.id];
        const same = binding?.libraryId === id;
        const online = device.online !== false;
        return {
          device, value:device.id, status:same ? 'current' : binding ? 'other' : 'unbound',
          checked:online && deviceId === device.id, disabled:!online
        };
      })
    });
    const {dialog, content, action, setError} = openDialog(`下发车牌库: ${library.name}`, markup, '确认下发', true);
    const selected = () => [...content.querySelectorAll('.dist-device-cb:checked:not(:disabled)')];
    bindDistributionSelection(content, options => {action.disabled = !options.length;});
    action.onclick = () => {
      const latest = read();
      const current = latest.libraries.find(item => item.id === id);
      if (!current) return setError('车牌库已删除。');
      const appliedAt = Date.now();
      const plateNumbers = current.entries.map(row => row.code);
      for (const input of selected()) {
        latest.deviceDeliveries[input.value] = {libraryId:id, plateNumbers, appliedAt, distributedBy:prototypeOperator};
      }
      try {
        save(latest);
        dialog.close();
        update();
        showToast('车牌库已下发');
      } catch {setError('下发失败，请重试。');}
    };
  }

  function render(toolbar, body, head, pagination, tab, switchTab, devices) {
    const showDevices = tab === 'devices';
    toolbar.style.display = '';
    toolbar.innerHTML = `<div class="segment-control module-tabs" role="group" aria-label="车牌库功能切换">
      <button type="button" class="segment-btn ${showDevices ? '' : 'active'}" aria-pressed="${!showDevices}" data-library-tab><i class="fa fa-address-book-o" aria-hidden="true"></i> 库管理</button>
      <button type="button" class="segment-btn ${showDevices ? 'active' : ''}" aria-pressed="${showDevices}" data-device-tab><i class="fa fa-television" aria-hidden="true"></i> 设备查询</button>
    </div><div data-plate-controls></div>`;
    for (const [selector, nextTab] of [['[data-library-tab]', 'libraries'], ['[data-device-tab]', 'devices']]) {
      toolbar.querySelector(selector).onclick = () => {
        if (tab === nextTab) return;
        switchTab(nextTab);
        toolbar.querySelector(selector).focus();
      };
    }
    const controls = toolbar.querySelector('[data-plate-controls]');
    const prefix = 'plate-detail:';
    const library = read().libraries.find(item => prefix + item.id === tab);
    if (showDevices) {
      renderDevices(controls, body, head, pagination, devices, id => switchTab(prefix + id));
    } else if (library) {
      renderLibrary(controls, body, head, pagination, libraryStore(library.id),
        () => switchTab('libraries'));
    } else {
      renderLibraries(controls, body, head, pagination, devices, id => switchTab(prefix + id));
    }
  }

  function filterForm(id, label, placeholder, actions = '') {
    return `<form class="filter-area">
      <div class="filter-item"><label for="${id}">${label}</label><input type="text" id="${id}" placeholder="${placeholder}"></div>
      <button type="submit" class="btn btn-primary"><i class="fa fa-search"></i> 搜索</button>
      <button type="reset" class="btn btn-default"><i class="fa fa-refresh"></i> 重置</button>
      <div class="actions-right">${actions}</div>
    </form>`;
  }

  function listPage(rows, pagination, page, navigate) {
    const pageSize = 10;
    const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
    const current = Math.min(totalPages, page);
    const start = (current - 1) * pageSize;
    pagination.innerHTML = renderPaginationHTML(null, rows.length, totalPages, current);
    pagination.querySelectorAll('[data-page]:not(:disabled)').forEach(button => {
      button.onclick = () => navigate(Number(button.dataset.page));
    });
    return {items:rows.slice(start, start + pageSize), page:current, start};
  }

  function renderLibraries(controls, body, head, pagination, devices, enter) {
    controls.innerHTML = filterForm('plate-library-search', '检索库', '搜索库名...',
      '<button type="button" class="btn btn-add" data-add-library><i class="fa fa-plus"></i> 新建车牌库</button>');
    head.innerHTML = libraryListHead;
    const form = controls.querySelector('form');
    let query = '', page = 1;
    function update() {
      const {libraries, deviceDeliveries} = read();
      const rows = libraries.filter(library => library.name.toLowerCase().includes(query));
      const shown = listPage(rows, pagination, page, next => {page = next; update();});
      page = shown.page;
      body.innerHTML = shown.items.map((library, index) => {
        const assigned = devices.filter(device => deviceDeliveries[device.id]?.libraryId === library.id);
            const deviceTags = assigned.map(device =>
          `<span class="tag device-tag" title="${esc(device.serial)}">${esc(device.name)}</span>`
        ).join('');
        const created = [library.createdBy, library.createdAt].filter(Boolean).join(' · ');
        return `<tr data-library="${esc(library.id)}">
          <td style="color:#6b7280;">${shown.start + index + 1}</td>
          <td><div class="lib-cell-name">
            <span class="lib-icon"><i class="fa fa-address-book-o"></i></span>
            <div style="min-width:0;">
              <div style="font-weight:600; color:#111827;">${esc(library.name)}</div>
              <div class="meta">ID: ${esc(library.id)}</div>
            </div>
          </div></td>
          <td><span class="lib-chip"><i class="fa fa-car"></i> ${library.entries.length} 条</span></td>
          <td>${deviceTags ? `<div style="display:flex;flex-wrap:wrap;gap:4px;">${deviceTags}</div>` : '<span style="color:#9ca3af; font-size:12px;">未下发</span>'}</td>
          <td style="color:#4b5563; font-size:13px;">${esc(library.note || '—')}</td>
          <td style="font-size:12px; color:#6b7280;">
            <div>创建: ${esc(created || '—')}</div>
            <div>更新: ${esc(library.updatedAt || '—')}</div>
          </td>
          <td><div class="action-group">
            <button type="button" class="action-btn edit" data-enter-library title="进入车牌库" aria-label="进入车牌库"><i class="fa fa-sign-in"></i></button>
            <button type="button" class="action-btn" data-edit-library title="编辑" aria-label="编辑"><i class="fa fa-pencil"></i></button>
            <button type="button" class="action-btn" data-send-library title="下发" aria-label="下发"><i class="fa fa-paper-plane"></i></button>
            <button type="button" class="action-btn danger" data-delete-library title="${assigned.length ? '请先在设备查询解除下发' : '删除'}" aria-label="删除" ${assigned.length ? 'disabled' : ''}><i class="fa fa-trash-o"></i></button>
          </div></td></tr>`;
      }).join('') || `<tr><td colspan="7" style="text-align:center; padding:40px; color:#9ca3af;">${query ? '暂无匹配的车牌库' : '暂无车牌库，点击右上角「新建车牌库」开始'}</td></tr>`;
    }
    form.onsubmit = event => {event.preventDefault(); query = form.querySelector('input').value.trim().toLowerCase(); page = 1; update();};
    form.onreset = () => {query = ''; page = 1; update();};
    controls.querySelector('[data-add-library]').onclick = () => editLibrary(null, update);
    body.onclick = event => {
      const id = event.target.closest('[data-library]')?.dataset.library;
      const library = read().libraries.find(item => item.id === id);
      if (!library) return;
      if (event.target.closest('[data-enter-library]')) enter(id);
      if (event.target.closest('[data-edit-library]')) editLibrary(library, update);
      if (event.target.closest('[data-send-library]')) openDelivery(id, devices, update);
      if (event.target.closest('[data-delete-library]')) {
        const {dialog, action, setError} = openDialog('删除车牌库',
          `<p>确认删除「${esc(library.name)}」及库内 ${library.entries.length} 条车牌？</p>`, '删除');
        action.onclick = () => {
          const state = read();
          if (Object.values(state.deviceDeliveries).some(delivery => delivery.libraryId === id)) {
            return setError('请先在设备查询解除该库的下发。');
          }
          state.libraries = state.libraries.filter(item => item.id !== id);
          save(state);
          dialog.close();
          update();
        };
      }
    };
    update();
  }

  function editLibrary(library, update) {
    const {dialog, content, action, setError} = openDialog(library ? '编辑车牌库' : '新建车牌库',
      '<form><label>库名称<input name="name" maxlength="50" required></label><label>说明<textarea name="note" rows="3" maxlength="200"></textarea></label></form>', '保存');
    const form = content.querySelector('form');
    form.elements.name.value = library?.name || '';
    form.elements.note.value = library?.note || '';
    action.onclick = () => form.requestSubmit();
    form.onsubmit = event => {
      event.preventDefault();
      const name = form.elements.name.value.trim();
      const note = form.elements.note.value.trim();
      const state = read();
      if (!name) return setError('请输入库名称。');
      if (state.libraries.some(item => item.id !== library?.id && item.name.toLowerCase() === name.toLowerCase())) {
        return setError('车牌库名称已存在。');
      }
      const current = state.libraries.find(item => item.id === library?.id);
      if (library && !current) return setError('车牌库已删除。');
      const today = dateInShanghai();
      if (current) Object.assign(current, {name, note, updatedAt:today});
      else state.libraries.unshift({
        id:'plate_' + crypto.randomUUID().slice(0, 12), name, note, entries:[], sync:{},
        createdBy:prototypeOperator, createdAt:today, updatedAt:today
      });
      save(state);
      dialog.close();
      update();
    };
  }

  function renderLibrary(toolbar, body, head, pagination, store, back) {
    const {read, save} = store;
    toolbar.innerHTML = filterForm('plate-search', '车牌号', '输入车牌号...',
      `<button type="button" class="btn btn-default" data-import>批量导入</button>
      <button type="button" class="btn btn-default" data-sync>第三方同步</button>
      <button type="button" class="btn btn-add" data-new><i class="fa fa-plus"></i> 录入新车牌</button>`);
    showLibraryBreadcrumb('车牌库', read().name, 'fa-address-book-o', back);
    head.innerHTML = '<tr><th width="180">车牌号</th><th width="260">来源</th><th>备注</th><th width="160">操作</th></tr>';
    const form = toolbar.querySelector('form');
    const search = toolbar.querySelector('#plate-search');
    let query = '', page = 1;
    function update() {
      const state = read();
      const rows = state.entries.filter(row => row.code.includes(query));
      const shown = listPage(rows, pagination, page, next => {page = next; update();});
      page = shown.page;
      body.innerHTML = shown.items.map(row => `
        <tr data-plate="${esc(row.code)}"><td><b>${esc(display(row.code))}</b></td>
        <td>${sourceNames(row).map(name => `<span class="tag type-tag">${esc(name)}</span>`).join(' ')}</td>
        <td style="color:#4b5563;">${esc(row.local?.note || Object.values(row.feeds)[0] || '—')}</td>
        <td><div class="action-group">
          <button type="button" class="action-btn edit" data-plate-edit aria-label="编辑" title="${row.local ? '编辑' : '在第三方系统中维护'}" ${row.local ? '' : 'disabled'}><i class="fa fa-pencil"></i></button>
          <button type="button" class="action-btn danger" data-plate-delete aria-label="删除" title="删除"><i class="fa fa-trash-o"></i></button>
        </div></td></tr>`).join('') || '<tr><td colspan="4" style="text-align:center; padding:40px; color:#9ca3af;">暂无匹配的车牌</td></tr>';
    }
    form.onsubmit = event => {event.preventDefault(); query = normalize(search.value); page = 1; update();};
    form.onreset = () => {query = ''; page = 1; update();};
    toolbar.querySelector('[data-new]').onclick = () => openEditor(null, update, store);
    toolbar.querySelector('[data-import]').onclick = () => openImport(update, store);
    toolbar.querySelector('[data-sync]').onclick = () => openSync(update, store);
    body.onclick = event => {
      const code = event.target.closest('[data-plate]')?.dataset.plate;
      if (!code) return;
      if (event.target.closest('[data-plate-edit]')) openEditor(read().entries.find(row => row.code === code), update, store);
      if (event.target.closest('[data-plate-delete]')) {
        const row = read().entries.find(item => item.code === code);
        if (!row) return;
        const {dialog, action, setError} = openDialog('删除车牌', `<p>确认从平台车牌库删除 ${esc(display(code))}？请重新下发车牌库，使移除在设备端生效。</p>`, '删除');
        action.onclick = () => {
          try {
            const state = read();
            const remaining = state.entries.filter(entry => entry.code !== code);
            save({...state, entries:remaining}, remaining.length !== state.entries.length);
            dialog.close();
            update();
          } catch {setError('删除失败，请重试。');}
        };
      }
    };
    update();
  }

  function renderDevices(controls, body, head, pagination, devices, enter) {
    controls.innerHTML = filterForm('plate-device-search', '检索设备/库', '设备名、序列号或库名...');
    head.innerHTML = `<tr>
      <th width="60">序号</th><th width="220">设备</th><th width="200">序列号</th>
      <th width="280">当前启用的车牌库</th><th width="180">最后下发时间</th><th width="140">最后下发人</th><th width="140">操作</th>
    </tr>`;
    const form = controls.querySelector('form');
    const search = controls.querySelector('input');
    const dateTime = new Intl.DateTimeFormat('zh-CN', {
      timeZone:'Asia/Shanghai', dateStyle:'short', timeStyle:'short'
    });
    let query = '', page = 1;

    function update() {
      const {libraries, deviceDeliveries} = read();
      const rows = devices.map(device => {
        const delivery = deviceDeliveries[device.id];
        return {device, delivery, library:libraries.find(item => item.id === delivery?.libraryId)};
      }).filter(({device, library}) => [device.name, device.serial, library?.name || '']
        .some(value => value.toLowerCase().includes(query)));
      const shown = listPage(rows, pagination, page, next => {page = next; update();});
      page = shown.page;
      body.innerHTML = shown.items.map(({device, delivery, library}, index) => {
        const online = device.online !== false;
        const onlineBadge = `<span class="device-online-tag ${online ? 'online' : 'offline'}" style="margin-left:6px;"><i class="fa ${online ? 'fa-circle' : 'fa-circle-o'}" style="font-size:7px;"></i>${online ? '在线' : '离线'}</span>`;
        const libCell = library
          ? `<button type="button" class="lib-chip plate-library-link" data-open-library title="进入车牌库"><i class="fa fa-address-book-o"></i> ${esc(library.name)}</button>`
          : '<span class="lib-status none"><i class="fa fa-exclamation-circle"></i> 未下发</span>';
        return `<tr data-device="${esc(device.id)}">
          <td style="color:#6b7280;">${shown.start + index + 1}</td><td><b>${esc(device.name)}</b>${onlineBadge}</td>
          <td style="font-family:ui-monospace,monospace; font-size:12px; color:#6b7280;">${esc(device.serial)}</td>
          <td>${libCell}${library && delivery.needsRedistribution ? libraryUpdatedBadge : ''}</td>
          <td style="font-size:12px; color:#4b5563;">${delivery ? esc(dateTime.format(delivery.appliedAt)) : '—'}</td>
          <td style="font-size:12px; color:#4b5563;">${esc(delivery?.distributedBy || '—')}</td>
          <td>${library ? `<div class="action-group">
            ${delivery.needsRedistribution ? `<button type="button" class="action-btn" data-send title="${online ? '重新下发' : '设备离线，上线后可重新下发'}" aria-label="重新下发" ${online ? '' : 'disabled'}><i class="fa fa-paper-plane"></i></button>` : ''}
            <button type="button" class="action-btn danger" data-release title="解除下发" aria-label="解除下发" ${online ? '' : 'disabled'}><i class="fa fa-unlink"></i></button>
          </div>` : '<span style="color:#9ca3af; font-size:12px;">—</span>'}</td>
        </tr>`;
      }).join('') || '<tr><td colspan="7" style="text-align:center; padding:40px; color:#9ca3af;">暂无匹配的设备</td></tr>';
    }

    form.onsubmit = event => {
      event.preventDefault();
      query = search.value.trim().toLowerCase();
      page = 1;
      update();
    };
    form.onreset = () => {query = ''; page = 1; update();};
    body.onclick = event => {
      const id = event.target.closest('[data-device]')?.dataset.device;
      const device = devices.find(item => item.id === id);
      if (!device) return;
      const delivery = read().deviceDeliveries[id];
      if (!delivery) return;
      if (event.target.closest('[data-open-library]')) return enter(delivery.libraryId);
      if (device.online === false) return;
      if (delivery.needsRedistribution && event.target.closest('[data-send]')) openDelivery(delivery.libraryId, devices, update, id);
      if (event.target.closest('[data-release]')) {
        const {dialog, action, setError} = openDialog('解除下发',
          `<p>确认清除「${esc(device.name)}」上的车牌库？</p>`, '确认解除');
        action.onclick = () => {
          const state = read();
          if (state.deviceDeliveries[id]?.libraryId !== delivery.libraryId) return setError('设备使用的车牌库已变化。');
          try {
            delete state.deviceDeliveries[id];
            save(state);
            dialog.close();
            update();
          } catch {setError('解除失败，请重试。');}
        };
      }
    };
    update();
  }

  function openDialog(title, markup, buttonLabel, distribution = false) {
    const dialog = document.createElement('dialog');
    dialog.className = distribution ? 'modal-content plate-distribution-dialog' : 'plate-dialog';
    dialog.setAttribute('aria-labelledby', 'plate-dialog-title');
    const errorMarkup = '<p class="plate-error" role="alert" hidden></p>';
    const footerButtons = `<button type="button" class="btn btn-default" data-close>取消</button><button type="button" class="btn btn-primary" data-action>${esc(buttonLabel)}</button>`;
    dialog.innerHTML = distribution ? `
      <header class="modal-header"><h3 id="plate-dialog-title" tabindex="-1" autofocus>${esc(title)}</h3><button type="button" class="plate-distribution-close" data-close aria-label="关闭"><i class="fa fa-times" aria-hidden="true"></i></button></header>
      <div class="modal-body">${markup}${errorMarkup}</div>
      <footer class="modal-footer">${footerButtons}</footer>` : `
      <header><h2 id="plate-dialog-title" tabindex="-1" autofocus>${esc(title)}</h2><button type="button" data-close aria-label="关闭">×</button></header>
      <div class="plate-dialog-content">${markup}${errorMarkup}</div>
      <footer class="plate-actions">${footerButtons}</footer>`;
    const opener = document.activeElement;
    dialog.addEventListener('close', () => {dialog.remove(); if (opener?.isConnected) opener.focus();});
    dialog.querySelectorAll('[data-close]').forEach(button => button.onclick = () => dialog.close());
    document.body.appendChild(dialog);
    dialog.showModal();
    const error = dialog.querySelector('.plate-error');
    return {
      dialog, content:dialog.querySelector(distribution ? '.modal-body' : '.plate-dialog-content'), action:dialog.querySelector('[data-action]'),
      setError(message) {error.hidden = !message; error.textContent = message;}
    };
  }

  function openEditor(row, update, {read, save}) {
    const {dialog, content, action, setError} = openDialog(row ? '编辑车牌' : '新增车牌',
      '<form><label>车牌号<input name="code" maxlength="20" placeholder="例如 浙B·A1234" required></label><label>备注<textarea name="note" rows="3" maxlength="200" placeholder="请输入备注（选填）"></textarea></label></form>', '保存');
    const form = content.querySelector('form');
    const codeInput = form.elements.namedItem('code'), noteInput = form.elements.namedItem('note');
    codeInput.value = row ? display(row.code) : '';
    noteInput.value = row?.local?.note || '';
    codeInput.readOnly = Boolean(row && Object.keys(row.feeds).length);
    if (codeInput.readOnly) codeInput.title = '该车牌同时关联第三方来源，可编辑本地备注';
    action.onclick = () => form.requestSubmit();
    form.onsubmit = event => {
      event.preventDefault();
      const code = normalize(codeInput.value);
      if (!isValid(code)) return setError('请输入完整的车牌号，例如浙B·A1234。');
      try {
        const state = read();
        if (code !== row?.code && state.entries.some(item => item.code === code)) return setError('该车牌已登记。');
        if (row && row.code !== code) state.entries = releaseLocal(state.entries, row.code);
        setLocal(state.entries, code, row?.local?.kind || 'manual', noteInput.value.trim());
        save(state, code !== row?.code);
        dialog.close();
        update();
      } catch {setError('保存失败，请重试。');}
    };
  }

  function openImport(update, {read, save}) {
    const {dialog, content, action, setError} = openDialog('批量导入车牌', `
      <div class="plate-transfer-intro">
        <p>车牌号必填，备注选填。</p>
        <button type="button" class="btn btn-default" data-template><i class="fa fa-download" aria-hidden="true"></i> 下载 Excel 模板</button>
      </div>
      <div class="plate-file">
        <span class="plate-file-icon" aria-hidden="true"><i class="fa fa-file-excel-o"></i></span>
        <div class="plate-file-info">
          <strong data-file-name>上传车牌名单</strong>
          <span data-file-hint>支持 .xlsx 和 .csv</span>
        </div>
        <button type="button" class="btn btn-default" data-pick-file>选择文件</button>
        <input type="file" accept=".xlsx,.csv" aria-label="选择车牌文件" hidden>
      </div>
      <div class="plate-import-preview" data-checks hidden>
        <div data-summary role="status"></div>
        <div data-preview class="plate-preview"></div>
      </div>`, '确认导入');
    dialog.classList.add('plate-dialog--transfer');
    const fileInput = content.querySelector('input[type="file"]');
    const fileName = content.querySelector('[data-file-name]'), fileHint = content.querySelector('[data-file-hint]');
    const checks = content.querySelector('[data-checks]');
    const summary = content.querySelector('[data-summary]'), details = content.querySelector('[data-preview]');
    let rows = [], revision = 0;
    action.disabled = true;
    const pickFile = content.querySelector('[data-pick-file]');
    pickFile.onclick = () => fileInput.click();
    content.querySelector('[data-template]').onclick = () => {
      if (!window.XLSX) return setError('Excel 组件未加载，请刷新后重试。');
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['车牌号','备注']]), '园区车牌库');
      XLSX.writeFile(workbook, '园区车牌导入模板.xlsx');
    };
    function showPreview(items) {
      const counts = Object.fromEntries(['可导入','重复','格式有误'].map(status => [status, items.filter(item => item.status === status).length]));
      checks.hidden = !items.length;
      summary.innerHTML = countSummary(Object.entries(counts));
      details.innerHTML = items.length ? `<table><thead><tr><th>行号</th><th>车牌号</th><th>检查结果</th></tr></thead><tbody>${items.map(item =>
        `<tr><td>${item.line}</td><td>${esc(item.code || '—')}</td><td>${esc(item.reason || item.status)}</td></tr>`
      ).join('')}</tbody></table>` : '';
      action.disabled = !counts.可导入;
    }
    fileInput.onchange = async () => {
      const turn = ++revision;
      const file = fileInput.files[0];
      rows = [];
      action.disabled = true;
      checks.hidden = true;
      details.innerHTML = '';
      setError('');
      fileName.textContent = file?.name || '上传车牌名单';
      fileName.title = file?.name || '';
      fileHint.textContent = file ? '导入前检查车牌格式和重复项' : '支持 .xlsx 和 .csv';
      pickFile.textContent = file ? '更换文件' : '选择文件';
      if (!file) return;
      try {
        const bytes = await file.arrayBuffer();
        if (turn !== revision || !dialog.open) return;
        if (!window.XLSX) return setError('Excel 组件未加载，请刷新后重试。');
        const workbook = XLSX.read(bytes, {type:'array', raw:true});
        const values = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], {header:1, defval:''});
        if (String(values[0]?.[0] ?? '').trim().replace(/^\uFEFF/, '') !== '车牌号') {
          return setError('首列标题须为「车牌号」，请使用导入模板。');
        }
        rows = values;
        showPreview(preview(rows, read().entries));
        if (!details.innerHTML) setError('文件中没有可预检的车牌。');
      } catch {if (turn === revision) setError('无法读取文件，请检查文件格式。');}
    };
    action.onclick = () => {
      try {
        const state = read();
        const items = preview(rows, state.entries);
        const valid = items.filter(item => !item.reason);
        if (!valid.length) {showPreview(items); return setError('当前没有可导入的车牌。');}
        valid.forEach(item => setLocal(state.entries, item.code, 'imported', item.note));
        save(state, true);
        dialog.close();
        update();
        showToast(`已导入 ${valid.length} 条车牌`);
      } catch {setError('导入失败，请重试。');}
    };
  }

  function openSync(update, {read, save}) {
    const {dialog, content, action, setError} = openDialog('第三方车牌同步', `
      <label class="plate-sync-field">第三方车牌库
        <span class="plate-feed-select">
          <select data-feed>${Object.entries(feeds).map(([id, feed]) =>
            `<option value="${id}">${esc(feed.name)}</option>`).join('')}</select>
          <i class="fa fa-chevron-down" aria-hidden="true"></i>
        </span>
      </label>
      <p class="plate-sync-help">同步所选库的全部车牌。已有车牌保留原备注，并补充来源。</p>
      <section class="plate-sync-result" data-result aria-live="polite"></section>`, '立即同步');
    dialog.classList.add('plate-dialog--transfer');
    const select = content.querySelector('[data-feed]'), result = content.querySelector('[data-result]');
    function showLast() {
      const saved = read().sync[select.value];
      // 旧原型只保存摘要文本，保留成功或失败状态。
      const record = typeof saved === 'string'
        ? {status:saved.includes('同步失败') ? 'failed' : 'success'}
        : saved;
      if (!record) {
        result.innerHTML = '<strong>最近一次同步</strong><p>暂无同步记录</p>';
        return;
      }
      const labels = {success:'最近一次同步成功', partial:'部分车牌同步失败', failed:'最近一次同步失败'};
      result.innerHTML = `<strong class="plate-sync-state" data-state="${record.status}">${labels[record.status]}</strong>
        ${record.status === 'failed' ? '<p>无法连接第三方车牌库，请重试。</p>'
          : countSummary([['新增',record.added],['已存在',record.existing],['失败',record.failed]])}`;
    }
    select.onchange = () => {setError(''); showLast();};
    action.onclick = () => {
      setError('');
      try {
        const state = read(), source = select.value;
        if (!feeds[source].rows) {
          state.sync[source] = {status:'failed'};
          save(state);
          showLast();
          return;
        }
        const counts = applyFeed(state, source);
        state.sync[source] = {status:counts.failed ? 'partial' : 'success', ...counts};
        save(state, counts.added > 0);
        showLast();
        update();
      } catch {setError('同步结果保存失败，请重试。');}
    };
    showLast();
  }

  window.PlateList = {render};
})();
