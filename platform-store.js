/* ==========================================================================
   巡检智控平台 · 跨模块共享数据与状态总线 (window.PatrolStore)
   打通设备目录、遥操机型路由、告警审核持久化、存储配额与通用 CSV 导出
   ========================================================================== */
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
(function () {
  const STORAGE_KEY = 'patrol-platform-store-v1';

  const DEFAULT_STATE = {
    devices: [
      { id: 'DEV-01', name: '巡检机器人01', model: '四足巡检机器人', status: 'online', activeMap: 'A区配电室地图' },
      { id: 'DEV-02', name: '巡检狗-A1', model: '四足巡检机器人', status: 'online', activeMap: 'B区厂房一楼' },
      { id: 'DEV-03', name: '安防车-C', model: '轮式安防巡检车', status: 'online', activeMap: '园区外围主干道' },
      { id: 'DEV-04', name: 'D2MAX-01', model: 'D2MAX 重载巡检机器人', status: 'online', activeMap: 'E区仓储中心' }
    ],
    alarmReviews: {},
    storageQuota: {
      totalGB: 2048,
      usedGB: 684.5,
      retentionDays: 30
    },
    linkageRules: [
      { id: 5, ruleName: '核心区夜间防入侵策略', targetTypeId: 'algo_intrusion', status: 'active' },
      { id: 6, ruleName: '常规防火预警联动', targetTypeId: 'algo_fire', status: 'inactive' }
    ],
    updatedAt: null
  };

  function readState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return JSON.parse(JSON.stringify(DEFAULT_STATE));
      const parsed = JSON.parse(raw);
      return {
        devices: Array.isArray(parsed.devices) && parsed.devices.length ? parsed.devices : DEFAULT_STATE.devices,
        alarmReviews: parsed.alarmReviews && typeof parsed.alarmReviews === 'object' ? parsed.alarmReviews : {},
        storageQuota: Object.assign({}, DEFAULT_STATE.storageQuota, parsed.storageQuota || {}),
        linkageRules: Array.isArray(parsed.linkageRules) ? parsed.linkageRules : DEFAULT_STATE.linkageRules,
        updatedAt: parsed.updatedAt || null
      };
    } catch (e) {
      return JSON.parse(JSON.stringify(DEFAULT_STATE));
    }
  }

  function writeState(state) {
    state.updatedAt = new Date().toISOString();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      window.dispatchEvent(new CustomEvent('patrol-store-change', { detail: state }));
    } catch (e) { /* quota fallback */ }
    return state;
  }

  function getTeleopUrl(deviceName, model) {
    const label = `${deviceName || ''} ${model || ''}`.toUpperCase();
    const base = label.includes('D2MAX') ? '遥操页面（D2MAX）.html' : '遥操页面.html';
    if (!deviceName) return base;
    return `${base}?device=${encodeURIComponent(deviceName)}`;
  }

  function setAlarmReview(alarmId, status) {
    const state = readState();
    state.alarmReviews[String(alarmId)] = status;
    return writeState(state);
  }

  function getAlarmReviews() {
    return readState().alarmReviews;
  }

  function updateStorageQuota(patch) {
    const state = readState();
    state.storageQuota = Object.assign({}, state.storageQuota, patch || {});
    return writeState(state);
  }

  function getStorageQuota() {
    return readState().storageQuota;
  }

  function upsertDevice(device) {
    if (!device || !device.name) return readState();
    const state = readState();
    const idx = state.devices.findIndex(d => d.id === device.id || d.name === device.name);
    if (idx >= 0) state.devices[idx] = Object.assign({}, state.devices[idx], device);
    else state.devices.push(device);
    return writeState(state);
  }

  function exportCSV(filename, headers, rows) {
    const escapeCell = (val) => {
      const s = String(val == null ? '' : val).replace(/\r?\n/g, ' ');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [
      headers.map(escapeCell).join(','),
      ...rows.map(r => r.map(escapeCell).join(','))
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 200);
  }

  const ALGO_ID_BRIDGE = {
    fire: 'algo_fire',
    smoke: 'algo_smoke',
    helmet: 'algo_helmet',
    face: 'algo_face',
    plate: 'algo_vehicle',
    intrusion: 'algo_intrusion'
  };

  function getLinkageRules() {
    return readState().linkageRules || [];
  }

  function setLinkageRules(rules) {
    const state = readState();
    state.linkageRules = Array.isArray(rules) ? rules.map(r => ({
      id: r.id,
      ruleName: r.ruleName,
      targetTypeId: r.targetTypeId,
      status: r.status,
      deviceIds: r.deviceIds || []
    })) : [];
    return writeState(state);
  }

  function getAlgorithmLinkageStatus(algoId) {
    const targetId = ALGO_ID_BRIDGE[algoId] || algoId;
    const rules = getLinkageRules().filter(r => r.targetTypeId === targetId);
    if (!rules.length) return { configured: false, active: false, rule: null };
    const activeRule = rules.find(r => r.status === 'active');
    return { configured: true, active: Boolean(activeRule), rule: activeRule || rules[0] };
  }

  window.PatrolStore = {
    getState: readState,
    getDevices: () => readState().devices,
    upsertDevice,
    getTeleopUrl,
    setAlarmReview,
    getAlarmReviews,
    getStorageQuota,
    updateStorageQuota,
    getLinkageRules,
    setLinkageRules,
    getAlgorithmLinkageStatus,
    exportCSV
  };

  // Enhance device-management teleop entry links to pass ?device=... and route D2MAX automatically
  document.addEventListener('click', function (e) {
    const link = e.target.closest('a[href="遥操页面.html"]');
    if (!link) return;
    const row = link.closest('tr, .robot-card, .card-item');
    if (!row) return;
    const text = row.textContent || '';
    const titleEl = row.querySelector('strong, .font-semibold, .font-bold, h3, h4');
    const deviceName = titleEl ? titleEl.textContent.trim() : '';
    link.setAttribute('href', getTeleopUrl(deviceName, text));
  }, true);
})();
