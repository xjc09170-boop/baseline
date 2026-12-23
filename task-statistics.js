prepareTaskResultDemoData();
applyTaskMonitorUpdates(mockTasks);
const allRecords=mockTasks.flatMap(task=>task.records.map(record=>({taskId:task.id,taskName:task.name,device:task.device,mapName:task.mapName,...record})));
(function(){
  const el=id=>document.getElementById(id),escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let filters,rows=[],page=1,detailPage=1,detailEntries=[],detailMetric='',detailRow;
  // Native dialog autofocus/restoration can mark pointer clicks as focus-visible.
  // Track input modality without blurring focus or disrupting nested dialogs.
  document.body.dataset.statsInput='pointer';
  document.addEventListener('pointerdown',()=>{document.body.dataset.statsInput='pointer';},true);
  document.addEventListener('keydown',event=>{if(event.key==='Tab')document.body.dataset.statsInput='keyboard';},true);
  const selectedTasks=new Set();
  const eyeIcon='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const metricNames={actual:'实际执行轮次',success:'成功轮次',failed:'失败轮次',cancelled:'取消轮次',running:'进行中轮次',paused:'暂停中轮次',alerts:'关联告警'};
  const statusSets={success:['已完成'],failed:['异常中止','执行失败'],cancelled:['已取消'],running:['进行中'],paused:['暂停中']};
  const executedTaskIds=taskStatsExecutedTaskIds(getTaskLaunches());
  const eligibleTasks=mockTasks.filter(task=>executedTaskIds.has(task.id));
  eligibleTasks.forEach(task=>el('stats-task').add(new Option(task.name+'（'+task.id+'）',task.id)));
  [...new Set(eligibleTasks.map(task=>task.device))].forEach(device=>el('stats-device').add(new Option(device,device)));
  const params=new URLSearchParams(location.search),range=taskStatsRange(7);
  el('stats-task').value=params.get('taskId')||'';el('stats-device').value=params.get('device')||'';
  el('stats-start').value=params.get('start')||range.start;el('stats-end').value=params.get('end')||range.end;
  function query(){
    const start=el('stats-start').value,end=el('stats-end').value;
    if(!start||!end||start>end){el('stats-filter-error').textContent='请选择有效区间，开始日期不能晚于结束日期。';el('stats-filter-error').hidden=false;return false;}
    el('stats-filter-error').hidden=true;
    filters={taskId:el('stats-task').value,device:el('stats-device').value,start,end};
    rows=buildTaskStatistics(mockTasks,getTaskLaunches(),filters);page=1;selectedTasks.clear();
    history.replaceState(null,'','任务统计.html?'+new URLSearchParams(filters));
    document.querySelectorAll('[data-days]').forEach(button=>{const r=taskStatsRange(Number(button.dataset.days));button.classList.toggle('active',start===r.start&&end===r.end);});
    render();return true;
  }
  function number(row,metric,value,kind=''){return value?`<button class="stats-number ${kind}" data-task="${escape(row.task.id)}" data-metric="${metric}" aria-label="查看${escape(row.task.name)}${metricNames[metric]||'执行批次'}明细">${value}</button>`:'<span class="stats-zero">0</span>';}
  function resultsUrl(row,roundId){return '任务结果.html?'+new URLSearchParams({view:'records',fromStats:'1',...filters,statsTaskId:filters.taskId||'',taskId:row.task.id,...(roundId?{roundId}:{})});}
  function renderOverview(){
    const totals={tasks:rows.filter(row=>row.actual>0).length};
    for(const [name,key] of Object.entries({batches:'batchCount',actual:'actual',success:'success',failed:'failed'}))totals[name]=rows.reduce((sum,row)=>sum+row[key],0);
    totals.alerts=new Set(rows.flatMap(row=>row.alerts.map((entry,index)=>entry.alert.id||row.task.id+':'+entry.record.rId+':'+index))).size;
    for(const [name,value] of Object.entries(totals))el('stats-total-'+name).textContent=value.toLocaleString('zh-CN');
  }
  function render(){
    renderOverview();
    el('stats-table-body').innerHTML=rows.slice((page-1)*10,page*10).map(row=>`<tr><td class="stats-check-cell"><input type="checkbox" data-select-task="${escape(row.task.id)}" aria-label="选择${escape(row.task.name)}" ${selectedTasks.has(row.task.id)?'checked':''}></td><td><span class="stats-task-name" title="${escape(row.task.name)}">${escape(row.task.name)}</span><span class="stats-subtitle">${escape(row.task.id)} · ${escape(row.task.device)}</span></td><td>${row.batchCount?`<a class="stats-link" href="${escape(resultsUrl(row))}">${row.batchCount}</a>`:'<span class="stats-zero">0</span>'}</td><td title="计划 ${row.planned} 轮，尚未启动 ${row.unstarted} 轮">${number(row,'actual',row.actual)}<span class="stats-subtitle">未执行 ${row.unstarted}</span></td><td>${number(row,'success',row.success,'success')}</td><td>${number(row,'failed',row.failed,'failed')}</td><td>${number(row,'cancelled',row.cancelled)}</td><td><div class="stats-unfinished"><span>进行 ${number(row,'running',row.running)}</span><span>暂停 ${number(row,'paused',row.paused)}</span></div></td><td>${number(row,'alerts',row.alerts.length)}</td><td>${row.batchCount?`<a class="stats-link" href="${escape(resultsUrl(row))}">查看记录</a>`:'<span class="stats-zero">暂无执行</span>'}</td></tr>`).join('')||'<tr><td class="stats-empty" colspan="10">暂无符合条件的已执行任务，请调整筛选条件。</td></tr>';
    el('stats-count').textContent='共 '+rows.length+' 个任务模版';
    const pages=Math.ceil(rows.length/10)||1;
    el('stats-pages').innerHTML=`<button class="stats-page-button" data-page="${page-1}" ${page===1?'disabled':''} aria-label="上一页">‹</button>${Array.from({length:pages},(_,i)=>`<button class="stats-page-button ${i+1===page?'active':''}" ${i+1===page?'aria-current="page"':''} data-page="${i+1}">${i+1}</button>`).join('')}<button class="stats-page-button" data-page="${page+1}" ${page===pages?'disabled':''} aria-label="下一页">›</button>`;
    updateSelection();
  }
  function updateSelection(){
    const visible=rows.slice((page-1)*10,page*10),chosen=visible.filter(r=>selectedTasks.has(r.task.id)).length;
    const selectPage=el('stats-select-page');selectPage.checked=visible.length>0&&chosen===visible.length;selectPage.indeterminate=chosen>0&&chosen<visible.length;selectPage.disabled=!visible.length;
    document.querySelectorAll('[data-select-task]').forEach(input=>{input.checked=selectedTasks.has(input.dataset.selectTask);});
    el('stats-selected-count').textContent='已选 '+selectedTasks.size+' 项';
    el('stats-select-filtered').hidden=!selectedTasks.size||selectedTasks.size===rows.length;
    el('stats-clear-selection').hidden=!selectedTasks.size;
    el('stats-export').disabled=!selectedTasks.size;
    el('stats-export').textContent=selectedTasks.size?'导出选中任务（'+selectedTasks.size+'）':'导出选中任务';
  }
  function openDetails(taskId,metric){
    detailRow=rows.find(row=>row.task.id===taskId);detailMetric=metric;detailPage=1;
    detailEntries=metric==='alerts'?detailRow.alerts:detailRow.rounds.filter(r=>!statusSets[metric]||statusSets[metric].includes(r.status));
    detailEntries.sort((a,b)=>String(b.start||b.record.start).localeCompare(String(a.start||a.record.start)));
    renderDetails();el('stats-detail-dialog').showModal();
  }
  function renderDetails(){
    el('stats-detail-title').textContent=metricNames[detailMetric]+'明细';
    el('stats-detail-subtitle').textContent=detailRow.task.name+' · '+filters.start+' 至 '+filters.end+' · 共 '+detailEntries.length+' 条';
    const entries=detailEntries.slice((detailPage-1)*10,detailPage*10);
    const columns=detailMetric==='alerts'?'<th>告警事件</th><th>级别</th><th>处理状态</th><th>执行批次</th><th>操作</th>':'<th>执行批次</th><th>开始时间</th><th>结束时间</th><th>执行状态</th><th>告警数</th><th>操作</th>';
    const body=entries.map((item,index)=>{
      const r=detailMetric==='alerts'?item.record:item;
      const batch=r.batchId||'单次执行',round=r.batchId?'第 '+r.round+' / '+r.plannedRounds+' 轮':'单次执行';
      const link=detailMetric==='alerts'?`<button class="stats-icon-action" data-alert-detail="${(detailPage-1)*10+index}" title="查看告警详情" aria-label="查看告警详情">${eyeIcon}</button>`:`<a class="stats-icon-action" href="${escape(resultsUrl(detailRow,r.rId))}" title="查看轮次结果" aria-label="查看轮次结果">${eyeIcon}</a>`;
      return detailMetric==='alerts'?`<tr><td><strong class="stats-detail-event">${escape(item.alert.type||'识别告警')}</strong><span class="stats-subtitle">${escape(item.alert.time||'-')}</span></td><td>${getLevelTag(item.alert.level||'-')}</td><td>${getStatusTag(item.alert.status||'待处理')}</td><td class="stats-batch-cell">${escape(batch)}<span class="stats-subtitle">${round}</span></td><td>${link}</td></tr>`:`<tr><td class="stats-batch-cell">${escape(batch)}<span class="stats-subtitle">${round}</span></td><td class="stats-detail-time">${escape(r.start)}</td><td class="stats-detail-time">${escape(taskEndText(r.end))}</td><td>${getStatusTag(r.status)}</td><td>${new Set((r.alerts||[]).map((a,i)=>a.id||i)).size}</td><td>${link}</td></tr>`;
    }).join('');
    const widths=detailMetric==='alerts'?[28,12,14,36,10]:[24,21,21,14,10,10];
    el('stats-detail-content').innerHTML='<table class="stats-detail-table"><colgroup>'+widths.map(width=>'<col style="width:'+width+'%">').join('')+'</colgroup><thead><tr>'+columns+'</tr></thead><tbody>'+body+'</tbody></table>';
    const pages=Math.ceil(detailEntries.length/10)||1;
    el('stats-detail-pages').innerHTML=`<span>共 ${detailEntries.length} 条</span><div><button class="stats-page-button" data-detail-page="${detailPage-1}" ${detailPage===1?'disabled':''} aria-label="明细上一页">‹</button><span>${detailPage} / ${pages}</span><button class="stats-page-button" data-detail-page="${detailPage+1}" ${detailPage===pages?'disabled':''} aria-label="明细下一页">›</button></div>`;
  }
  function openAlertDetail(index){
    const item=detailEntries[index];if(detailMetric!=='alerts'||!item?.alert)return;
    const alert=item.alert,record=item.record,task=detailRow.task;
    const image=alert.originalImg||alert.img||'';
    const map=alert.mapName||alert.map||task.mapName||'-';
    const device=alert.device||item.device||task.device||'-';
    const fields=[['告警类型',alert.type||'-'],['告警级别',alert.level||'-'],['当前状态',alert.status||'待处理'],['发生时间',alert.time||'-'],['发现设备',device],['关联任务',task.name]];
    const point = alert.pointId && record.nodes?.find(node => node.pointId === alert.pointId);
    const pointName = alert.pointName || point?.pointName;
    if (pointName) fields.push(['关联点位', pointName]);
    fields.push(['关联地图',map],['执行轮次',record.batchId?'第 '+record.round+' / '+record.plannedRounds+' 轮':'单次执行']);
    const x=Number(alert.grid?.x),y=Number(alert.grid?.y),hasCoord=alert.grid&&Number.isFinite(x)&&Number.isFinite(y);
    el('stats-alert-content').innerHTML=`<div class="stats-alert-event"><strong>${escape(alert.type||'AI告警')}</strong>${getLevelTag(alert.level||'-')}<span class="stats-alert-id">告警 ID：${escape(alert.id||'-')}</span></div><div class="stats-alert-grid"><section class="stats-alert-photo"><div class="stats-alert-image-wrap">${image?`<img id="stats-alert-image" src="${escape(image)}" alt="${escape(alert.type||'告警')}现场抓拍">`:''}<div id="stats-alert-no-image" class="stats-alert-no-image" ${image?'hidden':''}><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 6-6 4 4 3-3 5 5"/></svg><span>暂无现场抓拍图片</span></div><span class="stats-alert-photo-label">${escape(device)}</span></div></section><div class="stats-alert-info-col"><section class="stats-alert-info"><h3>基本信息</h3><dl class="al-fields">${fields.map(([label,value])=>`<div><dt>${label}</dt><dd>${label==='当前状态'?getStatusTag(value):escape(value)}</dd></div>`).join('')}</dl>${alert.reading?`<div class="stats-alert-reading"><span>当次读数</span><strong>${escape(alert.reading.value??'-')} ${escape(alert.reading.unit||'')}</strong><span>阈值 ${escape(alert.reading.thresholdMin??'-')} ～ ${escape(alert.reading.thresholdMax??'-')}</span></div>`:''}</section><section class="stats-alert-map-section"><h3>定位地图<span>${escape(map)}</span></h3><div class="stats-alert-map">${hasCoord?`<span class="stats-alert-map-pin" style="left:${Math.max(5,Math.min(95,x))}%;top:${Math.max(8,Math.min(92,y))}%"></span>`:'<span class="stats-alert-map-empty">该告警未提供定位坐标</span>'}</div></section></div></div>`;
    const content = el('stats-alert-content');
    const grid = content.querySelector('.stats-alert-grid');
    const info = grid.querySelector('.stats-alert-info');
    const photo = grid.querySelector('.stats-alert-photo');
    const mapCard = grid.querySelector('.stats-alert-map-section');
    grid.className = 'al-layout al-columns';
    photo.classList.add('al-capture');
    const lower = document.createElement('div');
    lower.className = 'al-lower';
    lower.innerHTML = AlertLinkageUI.detail(alert);
    lower.append(mapCard);
    grid.replaceChildren(photo, lower);
    const header = el('stats-alert-dialog').querySelector('header');
    AlertLinkageUI.moveToHeader(info, header);
    header.querySelector('.al-head-info').prepend(content.querySelector('.stats-alert-event'));
    const img=el('stats-alert-image');if(img)img.addEventListener('error',()=>{img.hidden=true;el('stats-alert-no-image').hidden=false;});
    el('stats-alert-dialog').showModal();
  }
  function exportStatistics(){
    const exportRows=rows.filter(r=>selectedTasks.has(r.task.id));if(!exportRows.length)return;
    const cell=value=>{let str=String(value??'');if(/^\s*[=+@-]/.test(str))str="'"+str;return '"'+str.replaceAll('"','""')+'"';};
    const head=['任务ID','任务名称','执行设备','开始日期','结束日期','执行批次','计划轮数','实际执行轮数','成功轮数','失败轮数','取消轮数','进行中轮数','暂停中轮数','未执行轮数','告警数'];
    const lines=[head,...exportRows.map(r=>[r.task.id,r.task.name,r.task.device,filters.start,filters.end,r.batchCount,r.planned,r.actual,r.success,r.failed,r.cancelled,r.running,r.paused,r.unstarted,r.alerts.length])];
    const blob=new Blob(['\uFEFF'+lines.map(line=>line.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='任务统计_'+filters.start+'_'+filters.end+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  el('stats-filters').addEventListener('submit',event=>{event.preventDefault();query();});
  document.querySelectorAll('[data-days]').forEach(button=>button.addEventListener('click',()=>{const r=taskStatsRange(Number(button.dataset.days));el('stats-start').value=r.start;el('stats-end').value=r.end;query();}));
  el('stats-reset').onclick=()=>{el('stats-task').value='';el('stats-device').value='';const r=taskStatsRange(7);el('stats-start').value=r.start;el('stats-end').value=r.end;query();};
  el('stats-table-body').addEventListener('change',event=>{
    const input=event.target.closest('[data-select-task]');if(!input)return;
    input.checked?selectedTasks.add(input.dataset.selectTask):selectedTasks.delete(input.dataset.selectTask);updateSelection();
  });
  el('stats-select-page').addEventListener('change',()=>{rows.slice((page-1)*10,page*10).forEach(row=>el('stats-select-page').checked?selectedTasks.add(row.task.id):selectedTasks.delete(row.task.id));updateSelection();});
  el('stats-select-filtered').onclick=()=>{rows.forEach(row=>selectedTasks.add(row.task.id));updateSelection();};
  el('stats-clear-selection').onclick=()=>{selectedTasks.clear();updateSelection();};
  el('stats-detail-content').addEventListener('click',event=>{const button=event.target.closest('[data-alert-detail]');if(button)openAlertDetail(Number(button.dataset.alertDetail));});
  el('stats-alert-close').onclick=el('stats-alert-dismiss').onclick=()=>el('stats-alert-dialog').close();
  el('stats-table-body').addEventListener('click',event=>{const button=event.target.closest('[data-metric]');if(button)openDetails(button.dataset.task,button.dataset.metric);});
  el('stats-pages').addEventListener('click',event=>{const button=event.target.closest('[data-page]');if(button&&!button.disabled){page=Number(button.dataset.page);render();}});
  el('stats-detail-pages').addEventListener('click',event=>{const button=event.target.closest('[data-detail-page]');if(button&&!button.disabled){detailPage=Number(button.dataset.detailPage);renderDetails();}});
  el('stats-detail-close').onclick=()=>el('stats-detail-dialog').close();el('stats-export').onclick=exportStatistics;
  ['stats-detail-dialog','stats-alert-dialog'].forEach(id=>el(id).addEventListener('click',event=>{if(event.target===el(id)){const box=el(id).getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)el(id).close();}}));
  query();
})();
