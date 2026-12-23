(function () {
  const svgPaths = {
    dashboard: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    device: '<rect x="4" y="6" width="16" height="12" rx="3"/><path d="M9 18v2m6-2v2M8 11h.01M16 11h.01M9 15h6M12 6V3"/>',
    map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>',
    template: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-13 4h2m4 0h2m-8 4h2"/>',
    result: '<path d="M6 2h9l5 5v15H6zM14 2v6h6M9 13h6m-6 4h6"/>',
    recognition: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    alert: '<path d="M12 3 2.8 20h18.4z"/><path d="M12 9v4m0 3h.01"/>',
    inspect: '<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4M11 8v6M8 11h6"/>',
    machine: '<rect x="4" y="5" width="16" height="14" rx="3"/><path d="M9 19v2m6-2v2M8 10h.01M16 10h.01M9 14h6M12 5V2"/>',
    audio: '<path d="M9 18V5l10-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="16" r="3"/>',
    return: '<path d="M9 7 4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 6 6"/>',
    video: '<rect x="3" y="5" width="14" height="14" rx="2"/><path d="m17 10 4-2v8l-4-2z"/>',
    config: '<path d="M4 6h10M18 6h2M4 12h2m4 0h10M4 18h10m4 0h2"/><circle cx="16" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="16" cy="18" r="2"/>',
    user: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0m2-13v6m3-3h-6"/>',
    log: '<path d="M6 2h12v20H6zM9 7h6m-6 5h6m-6 5h4"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2V0m0 24v-2M2 12H0m24 0h-2"/>',
    person: '<circle cx="12" cy="8" r="4"/><path d="M4 22a8 8 0 0 1 16 0"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>'
  };
  const icon = name => `<svg class="patrol-svg-icon" viewBox="0 0 24 24" aria-hidden="true">${svgPaths[name]}</svg>`;
  const page = document.body.dataset.patrolPage === 'video' ? 'result' : document.body.dataset.patrolPage;
  const routes = [
    { group: '运行指挥', items: [{ id:'dashboard', label:'指挥大屏', icon:'dashboard', href:null }] },
    { group: '巡检资源', items: [
      { id:'device', label:'设备管理', icon:'device', href:'设备管理-侧边导航统一版.html' },
      { id:'map', label:'地图管理', icon:'map', href:'地图管理.html' },
      { id:'template', label:'任务模板', icon:'template', href:'任务模版.html' }
    ]},
    { group: '结果中心', items: [
      { id:'result', label:'任务结果', icon:'result', href:'任务统计.html', children:[
        { id:'stats', label:'任务统计', icon:'dashboard', href:'任务统计.html' },
        { id:'records', label:'执行记录', icon:'result', href:'任务结果.html?view=records' },
        { id:'video', label:'视频存储', icon:'video', href:'视频存储.html' }
      ]},
      { id:'recognition', label:'识别中心', icon:'recognition', href:'识别中心.html', children: [
        { id:'task', label:'AI 告警', icon:'alert' },
        { id:'normal', label:'识别记录', icon:'inspect' },
        { id:'device', label:'设备告警', icon:'machine' }
      ]}
    ]},
    { group: '系统管理', items: [
      { id:'config', label:'配置中心', icon:'config', href:'配置中心.html', children: [
        { id:'config', label:'告警联动规则', icon:'config' },
        { id:'plate-list', label:'车牌库', icon:'inspect' },
        { id:'person', label:'人员名单库', icon:'user' },
        { id:'alert-level', label:'告警级别设置', icon:'alert' },
        { id:'preset-voice', label:'预置语音', icon:'audio' },
        { id:'device-return', label:'设备返航', icon:'return' }
      ]},
      { id:'user', label:'用户管理', icon:'user', href:'用户管理.html', children: [
        { id:'tenants', label:'租户管理', icon:'config', role:'平台超管' },
        { id:'platformUsers', label:'平台用户管理', icon:'person', role:'平台超管' },
        { id:'org', label:'组织架构与员工', icon:'user', role:'租户管理员' },
        { id:'roles', label:'角色与权限体系', icon:'config', role:'租户管理员' }
      ]},
      { id:'log', label:'日志管理', icon:'log', href:'日志管理.html', children: [
        { id:'business', label:'业务流转日志', icon:'result' },
        { id:'remote', label:'遥控指令日志', icon:'device' },
        { id:'audit', label:'系统操作与审计日志', icon:'log' },
        { id:'charging', label:'充电日志', icon:'return' },
        { id:'account', label:'账号登录日志', icon:'person' }
      ]}
    ]}
  ];
  const requestedView = new URLSearchParams(window.location.search).get('view');
  const recognitionView = ['task', 'normal', 'device'].includes(requestedView) ? requestedView : 'task';
  const requestedConfigView = requestedView || window.location.hash.replace('#', '');
  const configView = ['plate-list', 'person', 'alert-level', 'config', 'preset-voice', 'device-return'].includes(requestedConfigView) ? requestedConfigView : 'config';
  const currentGroup = routes.find(group => group.items.some(item => item.id === page));
  const current = currentGroup && currentGroup.items.find(item => item.id === page);
  const userView = ['tenants', 'platformUsers', 'org', 'roles'].includes(requestedView) ? requestedView : 'tenants';
  const logView = ['remote', 'business', 'audit', 'charging', 'account'].includes(requestedView) ? requestedView : 'business';
  const resultView = document.body.dataset.resultView || (document.body.dataset.patrolPage === 'video' ? 'video' : 'records');
  const activeChildId = page === 'result' ? resultView : page === 'recognition' ? recognitionView : page === 'config' ? configView : page === 'user' ? userView : page === 'log' ? logView : null;
  const activeChild = activeChildId && current && current.children ? current.children.find(child => child.id === activeChildId) : null;
  const sep = '<span class="patrol-breadcrumb-sep" aria-hidden="true">/</span>';
  const breadcrumb = activeChild ? `${currentGroup.group}${sep}${current.label}${sep}<strong>${activeChild.label}</strong>` : `${currentGroup ? currentGroup.group : '平台导航'}${sep}<strong>${current ? current.label : ''}</strong>`;
  const renderNavItem = item => {
    if (!item.href) return `<div class="patrol-link disabled" title="${item.label}（暂无对应原型）" aria-disabled="true">${icon(item.icon)}<span>${item.label}</span></div>`;
    return `<a class="patrol-link${item.id === page ? ' active' : ''}" href="${item.href}" title="${item.label}"${item.id === page ? ' aria-current="page"' : ''}>${icon(item.icon)}<span>${item.label}</span></a>`;
  };
  const childHref = child => child.href || `${current.href}?view=${child.id}`;
  function renderModuleTabs(view, role) {
    const tabs = document.getElementById('patrolModuleTabs');
    if (!tabs) return;
    const children = current.children.filter(child => !child.role || child.role === role);
    const active = children.find(child => child.id === view) || children[0];
    tabs.innerHTML = children.map(child =>
      `<a href="${childHref(child)}" data-module-view="${child.id}"${child === active ? ' aria-current="page"' : ''}>${child.label}</a>`
    ).join('');
    document.querySelector('.patrol-breadcrumb').innerHTML =
      `${currentGroup.group}${sep}${current.label}${sep}<strong>${active.label}</strong>`;
  }
  const nav = routes.map(group => `<section class="patrol-group"><p class="patrol-group-title">${group.group}</p>${group.items.map(renderNavItem).join('')}</section>`).join('');
  if (localStorage.getItem('patrol-sidebar-collapsed') === '1') document.body.classList.add('patrol-sidebar-collapsed');
  document.body.insertAdjacentHTML('afterbegin', `<aside class="patrol-global-sidebar"><div class="patrol-brand"><div class="patrol-brand-mark">${icon('target')}</div><div class="patrol-brand-copy"><div class="patrol-brand-name">巡检智控平台</div><div class="patrol-brand-en">PATROL COMMAND</div></div></div><nav class="patrol-nav" aria-label="平台主导航">${nav}</nav><div class="patrol-sidebar-footer"><div class="patrol-avatar">${icon('person')}</div><div class="patrol-user-copy"><div class="patrol-user-name">系统管理员</div><div class="patrol-user-role">平台运维中心</div></div></div></aside><header class="patrol-global-topbar"><div class="patrol-topbar-left"><button class="patrol-sidebar-toggle" id="patrolSidebarToggle" title="收起或展开侧栏" aria-label="收起或展开侧栏">${icon('menu')}</button><div class="patrol-breadcrumb">${breadcrumb}</div></div></header>`);
  document.getElementById('patrolSidebarToggle').addEventListener('click', function () {
    document.body.classList.toggle('patrol-sidebar-collapsed');
    localStorage.setItem('patrol-sidebar-collapsed', document.body.classList.contains('patrol-sidebar-collapsed') ? '1' : '0');
  });
  if (current?.children) {
    document.body.classList.add('patrol-has-module-tabs');
    document.querySelector('.patrol-global-topbar').insertAdjacentHTML('afterend',
      `<nav id="patrolModuleTabs" class="patrol-module-tabs" aria-label="${current.label}页签"></nav>`);
    renderModuleTabs(activeChildId, activeChild?.role);
    if (page === 'user') {
      window.addEventListener('patrol-user-view', event => {
        renderModuleTabs(event.detail.view, event.detail.role);
      });
    }
  }

  function normalizePaginationSurfaces() {
    const movablePages = ['device', 'map', 'template', 'result'];
    document.querySelectorAll('.unified-pagination').forEach(pagination => {
      pagination.classList.add('patrol-separated-pagination');
      const host = pagination.parentElement;
      if (!host) return;
      if (movablePages.includes(page) && host.querySelector('table')) {
        host.insertAdjacentElement('afterend', pagination);
        return;
      }
      if (page === 'recognition' && host.classList.contains('data-panel')) {
        host.classList.add('patrol-pagination-host');
        Array.from(host.children).forEach(child => {
          if (child !== pagination) child.classList.add('patrol-list-surface');
        });
      }
    });
  }
  normalizePaginationSurfaces();
})();
