// Batch identity is captured for each launch; round results remain independent records.
function addCycleDemoData(tasks) {
  const first = tasks[0];
  for (let round = 1; round <= 3; round++) {
    const start = `2023-10-25 ${String(8 + Math.floor((round - 1) / 2)).padStart(2, '0')}:${round % 2 ? '00' : '30'}:00`;
    const end = start.slice(0, 14) + (round % 2 ? '25' : '55') + ':00';
    first.records.push({ rId:`RC3-${round}`, batchId:'1025-001', round, plannedRounds:3, start, end, duration:'25分00秒', status:'已完成', totalPoints:24, successPoints:24, failPoints:0, nodes:[], alerts:[], recognitions:[] });
  }
  const sampleAlert = first.records.find(record => record.alerts?.length)?.alerts[0];
  if (sampleAlert) first.records.filter(record => record.batchId === '1025-001' && record.round <= 2).forEach(record => {
    record.alerts = [{ ...sampleAlert, id:'AC3-' + record.round, time:record.start, status:record.round === 1 ? '待处理' : '正报' }];
  });
  const second = tasks[1];
  for (let round = 1; round <= 12; round++) {
    const hour = String(5 + Math.floor((round - 1) / 2)).padStart(2, '0');
    const minute = round % 2 ? '00' : '30';
    const last = round === 12;
    second.records.push({ rId:`RC12-${round}`, batchId:'1025-002', round, plannedRounds:12, start:`2023-10-25 ${hour}:${minute}:00`, end:last ? '-' : `2023-10-25 ${hour}:${round % 2 ? '25' : '55'}:00`, duration:last ? '15分00秒 (持续)' : '25分00秒', status:last ? '进行中' : '已完成', totalPoints:12, successPoints:last ? 6 : 12, failPoints:0, nodes:[], alerts:[], recognitions:[] });
  }
  for (let round = 1; round <= 4; round++) {
    const failed = round === 4;
    const hour = String(6 + Math.floor((round - 1) / 2)).padStart(2, '0');
    second.records.push({ rId:`RCSTOP-${round}`, batchId:'1024-003', round, plannedRounds:12, start:`2023-10-24 ${hour}:${round % 2 ? '00' : '30'}:00`, end:`2023-10-24 ${hour}:${round % 2 ? '25' : failed ? '42' : '55'}:00`, duration:failed ? '12分00秒' : '25分00秒', status:failed ? '异常中止' : '已完成', reason:failed ? '定位异常，整个循环已中止，后续轮次不再执行。' : '', totalPoints:12, successPoints:failed ? 5 : 12, failPoints:failed ? 7 : 0, nodes:[], alerts:[], recognitions:[] });
  }
  for (let round = 1; round <= 3; round++) {
    const paused = round === 3;
    first.records.push({ rId:`RCPAUSE-${round}`, batchId:'1025-004', round, plannedRounds:6, start:`2023-10-25 ${round + 12}:00:00`, end:paused ? '-' : `2023-10-25 ${round + 12}:25:00`, duration:paused ? '10分00秒' : '25分00秒', status:paused ? '暂停中' : '已完成', totalPoints:24, successPoints:paused ? 8 : 24, failPoints:0, nodes:[], alerts:[], recognitions:[] });
  }

  tasks.forEach(task => task.records.forEach(ensureTaskPointDemoSnapshot));

}

function cycleRecordMarkup(rec) {
  return rec.batchId ? `<div class="cycle-info"><button type="button" class="cycle-batch-link" onclick="openCycleBatch('${rec.taskId}', '${rec.batchId}')" aria-label="查看批次 ${rec.batchId} 的全部轮次">批次 ${rec.batchId}</button><span class="cycle-round">循环 ${rec.plannedRounds} 轮</span></div>` : '<div class="cycle-single">单次执行</div>';
}

function summarizeCycleRecords(records, planned) {
  const completed = records.filter(r => r.status === '已完成').length;
  const abnormal = records.filter(r => ['异常中止', '执行失败'].includes(r.status)).length;
  const cancelled = records.filter(r => r.status === '已取消').length;
  const status = abnormal ? '异常中止' : cancelled ? '已取消' : records.some(r => r.status === '进行中') ? '进行中' : records.some(r => r.status === '暂停中') ? '暂停中' : completed === planned ? '已完成' : '待执行';
  return { completed, abnormal, cancelled, status };
}

function getTaskLaunches() {
  const launches = [], groups = new Map();
  allRecords.forEach(rec => {
    if (!rec.batchId) { launches.push(rec); return; }
    const key = rec.taskId + ':' + rec.batchId;
    if (!groups.has(key)) { const launch = { ...rec, batchRecords:[] }; groups.set(key, launch); launches.push(launch); }
    groups.get(key).batchRecords.push(rec);
  });
  launches.forEach(launch => {
    if (!launch.batchRecords) return;
    const rounds = launch.batchRecords.sort((a,b) => a.round - b.round);
    const summary = summarizeCycleRecords(rounds, launch.plannedRounds);
    Object.assign(launch, summary, { start:rounds[0].start, alerts:rounds.flatMap(r => r.alerts || []), reason:rounds.find(r => r.status === '异常中止')?.reason || '' });
    launch.end = ['进行中','暂停中','待执行'].includes(summary.status) ? '-' : [...rounds].map(r => r.end).filter(time => /^\d{4}-/.test(time)).sort().pop() || '-';
  });
  return launches.sort((a,b) => new Date(b.start.replace(/-/g,'/')) - new Date(a.start.replace(/-/g,'/')));
}

function viewTaskLaunch(taskId, recordId, batchId) {
  if (batchId) openCycleBatch(taskId, batchId);
  else goToDetails(taskId, recordId);
}

let cycleListRecords = null;
let cycleListPage = 1;
function renderCycleListPage(page) {
  cycleListPage = Math.max(1, Math.min(page, Math.ceil(cycleListRecords.length / 10) || 1));
  renderTaskList(cycleListRecords, cycleListPage);
}
function cycleListPagination(records, page) {
  cycleListRecords = records;
  cycleListPage = page;
  const pages = Math.ceil(records.length / 10) || 1;
  const pager = document.querySelector('#page-list .unified-pagination-controls');
  pager.innerHTML = `<button class="unified-page-btn" ${page <= 1 ? 'disabled' : ''} onclick="renderCycleListPage(${page - 1})" aria-label="上一页">‹</button>${Array.from({length:pages}, (_, index) => `<button class="unified-page-btn ${index + 1 === page ? 'active' : ''}" ${index + 1 === page ? 'aria-current="page"' : ''} onclick="renderCycleListPage(${index + 1})">${index + 1}</button>`).join('')}<button class="unified-page-btn" ${page >= pages ? 'disabled' : ''} onclick="renderCycleListPage(${page + 1})" aria-label="下一页">›</button>`;
}

let cycleDrawerState = null;
let cycleReturnFocus = null;
function openCycleBatch(taskId, batchId, recordId) {
  cycleReturnFocus = document.activeElement;
  const batchRecords = mockTasks.find(task => task.id === taskId).records.filter(record => record.batchId === batchId).sort((a,b) => a.round - b.round);
  const currentIndex = recordId ? batchRecords.findIndex(record => record.rId === recordId) : batchRecords.findIndex(record => ['进行中', '暂停中'].includes(record.status));
  cycleDrawerState = { taskId, batchId, recordId, page:Math.floor(Math.max(0, currentIndex) / 10) + 1 };
  if (!document.getElementById('cycle-overlay')) {
    document.body.insertAdjacentHTML('beforeend', '<div id="cycle-overlay" class="cycle-overlay" hidden><section class="cycle-drawer" role="dialog" aria-modal="true" aria-labelledby="cycle-drawer-title"><header class="cycle-drawer-header"><div class="cycle-header-copy"><h2 id="cycle-drawer-title">本次循环执行</h2><div id="cycle-drawer-overview" class="cycle-overview"></div></div><button type="button" class="cycle-close" onclick="closeCycleBatch()" aria-label="关闭循环记录">×</button></header><div id="cycle-drawer-body" class="cycle-drawer-body"></div><footer id="cycle-drawer-footer" class="cycle-drawer-footer"></footer></section></div>');
    document.getElementById('cycle-overlay').addEventListener('click', event => { if (event.target.id === 'cycle-overlay') closeCycleBatch(); });
    document.getElementById('cycle-overlay').addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.stopPropagation(); closeCycleBatch(); }
      if (event.key === 'Tab') {
        const focusable = [...document.getElementById('cycle-overlay').querySelectorAll('button:not(:disabled), [href]')];
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    });
  }
  renderCycleBatch();
  document.getElementById('cycle-overlay').hidden = false;
  document.querySelector('#cycle-overlay .cycle-close').focus();
}
function renderCycleBatch() {
  const s = cycleDrawerState;
  const task = mockTasks.find(task => task.id === s.taskId);
  const records = task.records.filter(record => record.batchId === s.batchId).sort((a,b) => a.round - b.round);
  const planned = records[0].plannedRounds;
  const { completed, abnormal, status } = summarizeCycleRecords(records, planned);
  const pages = Math.ceil(records.length / 10) || 1;
  const rows = records.slice((s.page - 1) * 10, s.page * 10);
  const alerts = records.reduce((total, r) => total + (r.alerts || []).length, 0);
  const latest = records[records.length - 1];
  const remaining = Math.max(0, planned - records.length);
  const finish = ['进行中','暂停中','待执行'].includes(status) ? '-' : taskEndText(latest.end);
  document.getElementById('cycle-drawer-overview').innerHTML = `
    <div class="cycle-header-line"><span class="cycle-header-task" title="${task.name}">${task.name}</span>${getStatusTag(status)}<span>已完成 ${completed} / ${planned} 轮</span><span>告警 ${alerts} 条</span>${status === '异常中止' || status === '已取消' ? `<span>剩余 ${remaining} 轮未执行</span>` : ''}</div>
    <div class="cycle-header-meta"><span>批次 ${s.batchId}</span><span>${task.device}</span><span>${task.mapName}</span></div>
    <div class="cycle-header-meta"><span>开始 ${records[0].start}</span><span>结束 ${finish}</span></div>
    ${status === '异常中止' ? `<p class="cycle-header-reason">${latest.reason || '执行异常，后续轮次不再执行。'}</p>` : ''}`;
  document.getElementById('cycle-drawer-body').innerHTML = `
    <div class="cycle-rounds-heading"><h3>各轮执行结果</h3><span class="cycle-caption">暂停、继续和取消均作用于整个循环</span></div>
    <div class="cycle-table-wrap"><table class="cycle-table"><colgroup><col style="width:12%"><col style="width:30%"><col style="width:16%"><col style="width:12%"><col style="width:30%"></colgroup><thead><tr><th>轮次</th><th>开始 / 结束时间</th><th>执行状态</th><th>告警</th><th>操作</th></tr></thead><tbody>${rows.map(r => `<tr class="${r.rId === s.recordId || ['进行中','暂停中'].includes(r.status) ? 'cycle-current' : ''}"><td>第 ${r.round} 轮</td><td class="cycle-time">${r.start}<br><span class="cycle-caption">${taskEndText(r.end)}</span></td><td>${getStatusTag(r.status)}</td><td>${(r.alerts || []).length} 条</td><td><div class="cycle-row-actions">${cycleIconButton('eye', '查看结果', `viewCycleResult('${task.id}', '${r.rId}')`)}${['进行中','暂停中'].includes(r.status) ? cycleIconButton(r.status === '进行中' ? 'pause' : 'play', r.status === '进行中' ? '暂停循环' : '继续循环', `controlCycleBatch('${task.id}', '${s.batchId}', '${r.status === '进行中' ? 'pause' : 'resume'}')`) + cycleIconButton('stop', '取消循环', `controlCycleBatch('${task.id}', '${s.batchId}', 'cancel')`, true) : ''}</div></td></tr>`).join('')}</tbody></table></div>`;

  document.getElementById('cycle-drawer-footer').innerHTML = `<span class="cycle-caption">共 ${records.length} 条执行记录</span><div class="cycle-pages"><button type="button" aria-label="循环记录上一页" ${s.page === 1 ? 'disabled' : ''} onclick="changeCycleBatchPage(-1)">‹</button><span>${s.page} / ${pages}</span><button type="button" aria-label="循环记录下一页" ${s.page === pages ? 'disabled' : ''} onclick="changeCycleBatchPage(1)">›</button></div>`;
}
function changeCycleBatchPage(delta) { cycleDrawerState.page += delta; renderCycleBatch(); document.querySelector('#cycle-overlay .cycle-close').focus(); }
function closeCycleBatch() { document.getElementById('cycle-overlay').hidden = true; if(cycleReturnFocus?.isConnected) cycleReturnFocus.focus(); }
function viewCycleResult(taskId, recordId) { closeCycleBatch(); goToDetails(taskId, recordId); }
function renderCycleDetails(taskId, record) {
  const name = document.getElementById('dt-task-name');
  let info = document.getElementById('dt-cycle-info');
  if (!info) { name.insertAdjacentHTML('afterend', '<div id="dt-cycle-info"></div>'); info = document.getElementById('dt-cycle-info'); }
  info.innerHTML = record.batchId ? `<div class="cycle-info"><span class="cycle-round">第 ${record.round} / ${record.plannedRounds} 轮</span><button type="button" class="cycle-batch-link" onclick="openCycleBatch('${taskId}', '${record.batchId}', '${record.rId}')" aria-label="查看同批次记录">批次 ${record.batchId} · 查看同批次记录</button></div>` : '<span class="cycle-single">单次执行</span>';
  name.title = name.innerText + (record.batchId ? ` · 批次 ${record.batchId} · 第 ${record.round} / ${record.plannedRounds} 轮` : '');
}

function taskEndText(value) { return /^\d{4}-/.test(value || '') ? value : '-'; }
function formatTaskTime(value) {
  const time = taskEndText(value);
  if (time === '-') return '-';
  const [date, clock] = time.split(' ');
  return `<span class="task-date">${date}</span><span class="task-clock">${clock || ''}</span>`;
}

async function controlCycleBatch(taskId, batchId, action) {
  const task = mockTasks.find(t => t.id === taskId);
  const record = task?.records.find(r => r.batchId === batchId && ['进行中','暂停中'].includes(r.status));
  if (!record || !['pause','resume','cancel'].includes(action)) return;
  if (action === 'pause' && record.status !== '进行中') return;
  if (action === 'resume' && record.status !== '暂停中') return;
  if (action === 'cancel' && !(await PatrolUI.confirm('确认取消本次循环？当前轮次将停止，剩余轮次不再执行，已产生的结果将保留。'))) return;
  record.status = action === 'pause' ? '暂停中' : action === 'resume' ? '进行中' : '已取消';
  syncTaskPointActions(record);
  if (action === 'cancel') record.end = new Date().toLocaleString('sv-SE', {hour12:false}).replace(',', '');
  const flat = allRecords.find(r => r.taskId === taskId && r.rId === record.rId);
  if (flat) Object.assign(flat, record);
  filterRecords();
  if (cycleDrawerState?.taskId === taskId && cycleDrawerState.batchId === batchId) renderCycleBatch();
  if (currentRecordData === record) goToDetails(taskId, record.rId);
  showToast(action === 'pause' ? '本次循环已暂停' : action === 'resume' ? '本次循环已继续执行' : '本次循环已取消');
}

function cycleIconButton(icon, label, action, danger = false) {
  const paths = {
    eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    pause:'<path d="M8 4v16M16 4v16"/>',
    play:'<path d="m7 4 13 8-13 8z"/>',
    stop:'<rect x="5" y="5" width="14" height="14" rx="1"/>'
  };
  return `<button type="button" class="unified-action-btn${danger ? ' danger' : ''}" title="${label}" aria-label="${label}" onclick="${action}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[icon]}</svg></button>`;
}


function openTaskMonitor(task, record) {
  try {
    sessionStorage.setItem('patrol-task-monitor-context-v1', JSON.stringify({
      task:{id:task.id,name:task.name,device:task.device,mapName:task.mapName},
      record:record,
      resultReturnQuery:location.search
    }));
  } catch (_) { showToast('无法保存任务上下文，请检查浏览器存储设置', 'error'); return; }
  window.location.href='任务监控详情.html';
}
function applyTaskMonitorUpdates(tasks) {
  try {
    const updates=JSON.parse(sessionStorage.getItem('patrol-task-monitor-updates-v1')||'{}');
    Object.values(updates).forEach(update=>{
      const record=tasks.find(task=>task.id===update.taskId)?.records.find(record=>record.rId===update.rId);
      if(record&&['进行中','暂停中','已取消'].includes(update.status)){
        record.status=update.status;record.end=update.end;record.pauseReason=update.pauseReason;
        syncTaskPointActions(record);
      }
    });
  } catch (_) { /* Original demonstration data remains usable without storage. */ }
}
