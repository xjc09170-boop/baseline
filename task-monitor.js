/* Task mode layered onto an unchanged copy of the original remote-control cockpit. */
(function(){
  const contextKey='patrol-task-monitor-context-v1', updatesKey='patrol-task-monitor-updates-v1';
  let context;
  try{context=JSON.parse(sessionStorage.getItem(contextKey));}catch(_){}
  const statusParamMap={running:'进行中',paused:'暂停中',completed:'已完成',done:'已完成',cancelled:'已取消',aborted:'异常中止','进行中':'进行中','暂停中':'暂停中','已完成':'已完成','已取消':'已取消','异常中止':'异常中止'};
  const initialParamStatus=statusParamMap[new URLSearchParams(location.search).get('status')||''];
  if(!context?.task?.id||!context?.record?.rId||initialParamStatus)context={task:context?.task?.id?context.task:{id:'DEMO',name:'一号厂区综合安全巡检',device:'四足机器狗-Dog01',mapName:'一号厂区总平图'},record:context?.record?.rId?context.record:{rId:'DEMO-R1',status:'进行中',round:1,plannedRounds:3,totalPoints:6,successPoints:2,nodes:[],alerts:[],recognitions:[]}};
  const record=context.record;
  ensureTaskPointDemoSnapshot(record);
  addPointRecognitionDemoData(record,context.task);
  // Ensure live monitor demo includes an alarm record with linkage execution so both alert & normal detail states are visible.
  if(context.task.id==='DEMO'&&!(record.alerts||[]).length&&record.nodes?.length){
    const n=record.nodes[1]||record.nodes[0];
    record.alerts=record.alerts||[];
    record.alerts.push({
      id:'DEMO-ALERT-1',recordId:record.rId,pointId:n.pointId||record.rId+'-P2',pointName:n.pointName||'巡检点位 2',
      actionId:(n.pointId||record.rId+'-P2')+'-thermal',algorithm:'thermal',subType:'temp_high',
      type:'仪器温度过高',level:'警告',status:'待处理',time:'2026-10-28 10:03:05',
      device:context.task.device||'四足机器狗-Dog01',mapName:context.task.mapName||'一号厂区总平图',
      taskName:context.task.name||'一号厂区综合安全巡检',
      reading:{value:83.6,unit:'°C',thresholdMin:0,thresholdMax:70,hotspot:{x:0.57,y:0.48,value:83.6}},
      img:'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&q=80&w=600&h=400',
      linkageExecution:{actions:[{name:'红蓝灯警示',status:'success'},{name:'语音喊话播报',status:'success'}]}
    });
  }
  const mode={robot:null,...context.taskControl,manual:false,moved:false,ready:true};
  const el=id=>document.getElementById(id);
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const active=()=>['进行中','暂停中'].includes(record.status);
  function save(){
    try{
      context.taskControl=mode;
      sessionStorage.setItem(contextKey,JSON.stringify(context));
      const updates=JSON.parse(sessionStorage.getItem(updatesKey)||'{}');
      updates[context.task.id+':'+record.rId]={taskId:context.task.id,rId:record.rId,status:record.status,end:record.end||'-',pauseReason:record.pauseReason||''};
      sessionStorage.setItem(updatesKey,JSON.stringify(updates));
    }catch(_){showToast('演示状态保存失败');}
  }
  function returnToResults(openDetail=false){
    save();
    if(openDetail){
      const q=new URLSearchParams({openTask:context.task.id,openRecord:record.rId});
      window.location.href='任务结果.html?'+q.toString();
      return;
    }
    window.location.href='任务结果.html'+(context.resultReturnQuery||'');
  }
  function applyDemoStatus(nextStatus,silent=false){
    const total=Math.max(record.totalPoints||0,record.nodes?.length||0,6);
    const now=new Date().toLocaleString('sv-SE',{hour12:false});
    record.status=nextStatus;
    (record.nodes||[]).forEach(n=>{if(n.status==='failed')n.status='done';});
    if(nextStatus==='已完成'){
      record.successPoints=total;record.end=now;record.reason='';record.pauseReason='';
    }else if(nextStatus==='异常中止'){
      record.successPoints=Math.min(3,Math.max(1,total-1));
      if(record.nodes?.[record.successPoints])record.nodes[record.successPoints].status='failed';
      record.end=now;record.reason='定位异常，任务已中止';record.pauseReason='';
    }else if(nextStatus==='已取消'){
      record.successPoints=Math.min(2,total);record.end=now;record.reason='操作员手动取消任务';record.pauseReason='';
    }else if(nextStatus==='暂停中'){
      record.successPoints=Math.min(2,total);record.end='-';record.reason='';record.pauseReason='操作员暂停任务';
    }else{
      record.successPoints=Math.min(2,total);record.end='-';record.reason='';record.pauseReason='';
    }
    mode.robot=null;
    syncTaskPointActions(record);
    save();
    if(!silent){renderTaskMode();showToast('已切换演示状态：'+nextStatus);}
  }
  if(initialParamStatus)applyDemoStatus(initialParamStatus,true);
  const header=document.querySelector('body > div > header');
  header.classList.add('task-monitor-topbar');
  el('exitBtn').insertAdjacentHTML('afterend','<section class="task-monitor-strip"><div class="task-monitor-meta"><div class="task-monitor-title-row"><strong id="tm-name"></strong><span id="tm-status" class="task-monitor-state"></span></div><span id="tm-meta"></span></div><div id="tm-actions" class="task-monitor-actions"></div></section>');
  el('topControlMode')?.parentElement?.parentElement?.classList.add('task-monitor-top-secondary');
  [...header.children].filter(node=>node.classList.contains('h-7')).forEach(node=>node.style.display='none');
  el('exitBtn').innerHTML='<iconify-icon icon="lucide:arrow-left"></iconify-icon>返回任务结果';
  el('exitBtn').title='返回任务结果';el('exitBtn').onclick=()=>returnToResults(false);
  el('tm-status').title='点击切换演示任务状态（进行中 / 暂停中 / 已完成 / 异常中止 / 已取消）';
  el('tm-status').onclick=()=>{
    const seq=['进行中','暂停中','已完成','异常中止','已取消'];
    const next=seq[(seq.indexOf(record.status)+1)%seq.length];
    applyDemoStatus(next);
  };
  // Keep original telemetry nodes and handlers; only regroup their presentation.
  const tools=header.querySelector(':scope > .ml-auto');
  const network=el('topNet').closest('div.flex.items-center.gap-4');
  const battery=header.querySelector('[data-telemetry-svg]')?.parentElement;
  const deviceGroup=document.createElement('div');
  deviceGroup.className='task-monitor-device-group';
  deviceGroup.setAttribute('aria-label','设备与网络信息');
  header.insertBefore(deviceGroup,tools);
  deviceGroup.appendChild(el('deviceStatusBtn'));
  if(battery){battery.classList.add('task-monitor-battery');deviceGroup.appendChild(battery);}
  if(network){
    network.classList.add('task-monitor-network');
    el('topLatency')?.closest('.flex.items-center')?.classList.add('tm-hidden-telemetry');
    el('topDownSpeed')?.closest('.flex.flex-col')?.classList.add('tm-hidden-telemetry');
    deviceGroup.appendChild(network);
  }
  tools.classList.add('task-monitor-tools');
  tools.setAttribute('aria-label','画面与设备工具');
  el('exitBtn').innerHTML='<iconify-icon icon="lucide:arrow-left"></iconify-icon>';
  el('exitBtn').setAttribute('aria-label','返回任务结果');
  tools.querySelectorAll('button').forEach(button=>{
    const icon=button.querySelector('iconify-icon');
    if(!icon)return;
    if(button.id==='hardEmergencyBtn'||button.getAttribute('onclick')==='emergencyStop()')return;
    const label=button.title||button.textContent.trim()||'全屏';
    button.replaceChildren(icon);
    button.classList.add('task-monitor-tool-icon');
    button.setAttribute('aria-label',label);button.title=label;
  });

  el('currentDeviceName').textContent=context.task.device;
  el('currentDeviceName').title=context.task.device;
  el('consolePanel').classList.remove('floating-panel-hidden');document.querySelector('.left-col').classList.remove('console-hidden');el('consolePullHandle').classList.add('hidden');
  el('consolePanel').querySelector('.panel-head span').textContent='控制台';
  document.querySelector('.alert-header span').textContent='本轮识别情况';
  async function taskAction(action){
    if(action==='results'){returnToResults(true);return;}
    if(action==='pause'&&record.status==='进行中'){record.status='暂停中';record.pauseReason='操作员暂停任务';}
    else if(action==='resume'&&record.status==='暂停中'){record.status='进行中';record.pauseReason='';}
    else if(action==='cancel'&&active()){
      if(!(await PatrolUI.confirm('取消本次任务执行？当前轮次停止，后续轮次不再执行，已产生结果保留。')))return;
      record.status='已取消';record.end=new Date().toLocaleString('sv-SE',{hour12:false});record.reason='操作员手动取消任务';
    }else return;
    syncTaskPointActions(record);save();renderTaskMode();
  }
  function actionButton(action,label,danger,disabled){
    const icons={
      pause:'<path d="M8 4v16M16 4v16"/>',
      resume:'<path d="m7 4 13 8-13 8z"/>',
      cancel:'<rect x="5" y="5" width="14" height="14" rx="2"/>',
      results:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/>'
    };
    const iconSvg=icons[action]?`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[action]}</svg>`:'';
    return `<button class="task-monitor-button ${danger?'task-monitor-danger':''}" data-tm-action="${action}" title="${label}" aria-label="${label}" ${disabled?'disabled':''}>${iconSvg}<span>${label}</span></button>`;
  }
  function renderTaskMode(){
    closeTaskPointTooltip();
    document.body.classList.remove('task-monitor-manual');
    el('tm-name').textContent=context.task.name;
    const baseMeta=(record.batchId?'批次 '+record.batchId+' · 第 '+record.round+' / '+record.plannedRounds+' 轮':'单次执行')+' · 点位 '+(record.successPoints||0)+' / '+(record.totalPoints||0);
    const endClock=record.end&&record.end!=='-'?formatClockOnly(record.end):'';
    const metaEl=el('tm-meta');
    if(record.status==='已完成'){
      metaEl.innerHTML=`${esc(baseMeta)}${endClock?` · <span class="tm-meta-done">已于 ${esc(endClock)} 完成</span>`:''}`;
    }else if(record.status==='异常中止'){
      metaEl.innerHTML=`${esc(baseMeta)} · <span class="tm-meta-aborted">${esc(record.reason||'执行异常，任务已中止')}</span>`;
    }else if(record.status==='已取消'){
      metaEl.innerHTML=`${esc(baseMeta)}${endClock?` · 已于 ${esc(endClock)} 取消`:' · 已取消'}`;
    }else{
      metaEl.textContent=baseMeta;
    }
    el('tm-name').title=context.task.name+' · '+context.task.device+' · '+context.task.mapName;
    metaEl.title=metaEl.textContent+' · '+context.task.mapName;
    const stEl=el('tm-status');
    stEl.textContent=record.status;
    stEl.setAttribute('role','status');
    stEl.classList.toggle('paused',record.status==='暂停中');
    stEl.classList.toggle('completed',record.status==='已完成');
    stEl.classList.toggle('cancelled',record.status==='已取消');
    stEl.classList.toggle('aborted',record.status==='异常中止');

    el('tm-actions').innerHTML=record.status==='进行中'?actionButton('pause','暂停任务')+actionButton('cancel','取消任务',true):record.status==='暂停中'?actionButton('resume','继续任务')+actionButton('cancel','取消任务',true):actionButton('results','查看执行结果');
    ['topControlMode','topGait'].forEach(id=>{const n=el(id);if(n)n.parentElement.style.display='none';});
    renderTaskMap();renderTaskRecords();
  }
  el('tm-actions').addEventListener('click',event=>{const button=event.target.closest('[data-tm-action]');if(button&&!button.disabled)taskAction(button.dataset.tmAction);});
  // Block remote body driving commands in monitoring view.
  window.guardPanel=function(){if(!state.deviceConnected){showToast('设备未连接');return false;}return active();};
  ['moveCommand','selectPosture','selectSpeed','selectControlMode','remoteCharge'].forEach(name=>{
    const original=window[name];if(typeof original!=='function')return;
    window[name]=function(){return;};
  });
  document.addEventListener('keydown',event=>{if(/^[wasdqex]$/i.test(event.key)&&!['INPUT','TEXTAREA','SELECT'].includes(event.target.tagName)){event.preventDefault();event.stopImmediatePropagation();}},true);
  function taskPoints(){
    const count=Math.min(40,Math.max(record.totalPoints||0,record.nodes?.length||0,6));
    return Array.from({length:count},(_,i)=>{const n=record.nodes?.[i],row=Math.floor(i/6),col=i%6;return {index:i,name:n?.pointName||'任务点位 '+(i+1),status:n?.status==='failed'?'failed':i<(record.successPoints||0)?'done':'pending',x:n?.coord?.x??(10+(row%2?5-col:col)*16),y:n?.coord?.y??(12+row*70/Math.max(1,Math.ceil(count/6)-1)),example:!n?.coord};});
  }
  function renderTaskMap(){
    const points=taskPoints(),color={done:'#34d399',pending:'#7f95ae',failed:'#fb7185'};
    if(!mode.moved||!mode.robot){const p=points[Math.min(record.successPoints||0,points.length-1)]||points[points.length-1];mode.robot={x:p.x+2,y:p.y+2};}
    const html=`<div class="task-monitor-map"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-label="任务点位与设备位置"><path d="M${points.map(p=>p.x+','+p.y).join(' L')}" stroke="#52789c" stroke-width=".5" stroke-dasharray="1 1" fill="none"/>${points.map(p=>`<g data-tm-point="${p.index}" role="button" tabindex="0" aria-label="${esc(p.name)}"><circle cx="${p.x}" cy="${p.y}" r="1.8" fill="${color[p.status]}"/><text x="${p.x}" y="${p.y-3}" fill="#c9e3ff" font-size="2.6" text-anchor="middle">${p.index+1}</text><title>${esc(p.name)}</title></g>`).join('')}<path d="M${mode.robot.x} ${mode.robot.y-2} l2 2 -2 2 -2 -2Z" fill="#60b9ff" stroke="#d0e9ff" stroke-width=".4"/></svg><div class="task-monitor-map-legend"><span style="color:#34d399">● 已完成</span><span>● 未执行</span><span style="color:#fb7185">● 失败</span><span style="color:#60b9ff">◆ 设备位置</span></div><p class="task-monitor-point"></p></div>`;
    const body=document.querySelector('#mapFloatingPanel .map-floating-body');body.innerHTML=html;
    body.querySelectorAll('[data-tm-point]').forEach(element=>{const point=points[Number(element.dataset.tmPoint)];bindTaskPointTooltip(element,()=>({node:record.nodes?.[point.index]||{pointName:point.name,atPoint:[]},record,dark:false,onRecognition:actionId=>focusMonitorRecognition(PointRecognition.pointKey(record.nodes[point.index],point.index),actionId)}));});
  }
  let recognitionPoint='',recognitionAction='',recognitionType='all';
  function focusMonitorRecognition(pointId,actionId=''){recognitionPoint=pointId;recognitionAction=PointRecognition.resolveAction(record,pointId,actionId);recognitionType='all';renderTaskRecords();}
  function formatClockOnly(timeStr){
    const s=String(timeStr||'').trim();
    if(!s)return '—';
    const parts=s.split(/\s+/);
    return parts.length>1?parts[parts.length-1]:s;
  }
  function showMonitorRecordDetail(item){
    RecognitionRecordsUI.closeCombo();
    if(!window.AlertLinkageUI?.alarmDetail){RecognitionRecordsUI.showDetail(item,record,context.task);return;}
    const existing=document.getElementById('tm-alarm-detail-overlay');
    if(existing)existing.remove();
    const isAlert=item.type==='alert';
    const pointName=PointRecognition.associatedPointName(item,record);
    const pointObj=taskPoints().find(p=>String(item.pointId)===PointRecognition.pointKey(record.nodes?.[p.index]||{},p.index)||(pointName&&p.name===pointName));
    const grid=item.grid||(pointObj?{x:pointObj.x,y:pointObj.y}:undefined);
    const trigger=document.activeElement;
    const overlay=document.createElement('div');
    overlay.id='tm-alarm-detail-overlay';
    overlay.className='al-alarm-overlay';
    const dialog=document.createElement('div');
    dialog.className='al-alarm-dialog';
    dialog.setAttribute('role','dialog');
    dialog.setAttribute('aria-modal','true');
    dialog.setAttribute('aria-labelledby','al-alarm-title');
    dialog.tabIndex=-1;
    overlay.appendChild(dialog);
    function buildModel(){
      const src=item._source||item;
      return {
        ...src,
        ...item,
        status:src.status??item.status,
        closedReason:src.closedReason??item.closedReason,
        confirmedAt:src.confirmedAt??item.confirmedAt,
        device:item.device||context.task.device||'—',
        taskName:item.taskName||context.task.name||'—',
        pointName:pointName||item.pointName||'',
        mapName:item.mapName||context.task.mapName||'—',
        grid
      };
    }
    function paint(){
      const model=buildModel();
      const handled=['正报','已确认','误报','误报关闭'].includes(model.status)||model.closedReason==='false_alarm'||Boolean(model.confirmedAt);
      if(!isAlert&&!model.linkageExecution)model.linkageExecution={actions:[]};
      dialog.innerHTML=AlertLinkageUI.alarmDetail(model,{
        algorithmName:PointRecognition.algorithmNames[model.algorithm]||model.algorithm,
        recognition:!isAlert,
        alwaysShowLinkage:true,
        canHandle:isAlert&&!handled
      });
    }
    function close(){
      document.removeEventListener('keydown',onKey);
      overlay.remove();
      if(trigger?.isConnected)trigger.focus();
    }
    function onKey(event){if(event.key==='Escape'){event.stopPropagation();close();}}
    overlay.addEventListener('click',event=>{
      if(event.target===overlay){close();return;}
      const btn=event.target.closest('[data-alarm-action]');
      if(!btn)return;
      const action=btn.dataset.alarmAction;
      if(action==='close'){close();return;}
      if(action==='download'){AlertLinkageUI.downloadCapture(buildModel());return;}
      if(action==='confirm'||action==='false'){
        const src=item._source||item;
        if(action==='confirm'){
          src.status='正报';item.status='正报';
          src.confirmedAt=new Date().toLocaleString('sv-SE',{hour12:false});
          showToast('已标记为正报');
        }else{
          src.status='误报';item.status='误报';
          src.closedReason='false_alarm';
          showToast('已标记为误报');
        }
        save();paint();renderTaskRecords();
      }
    });
    document.addEventListener('keydown',onKey);
    paint();
    document.body.appendChild(overlay);
    dialog.focus();
  }
  function renderMonitorCards(container,items){
    container.innerHTML=items.map((item,index)=>{
      const isAlert=item.type==='alert',label=isAlert?(item.level||'告警'):'正常',image=item.img||item.originalImg||'';
      const algorithmName=PointRecognition.algorithmNames[item.algorithm]||item.algorithm||'识别结果';
      const pointName=PointRecognition.associatedPointName(item,record)||'未关联点位';
      const fullTime=item.time||'—',clockTime=formatClockOnly(fullTime);
      const readingHtml=item.reading&&item.reading.value!=null
        ? `<span class="tm-rec-reading"><b>${esc(item.reading.value)} ${esc(item.reading.unit||'')}</b><span class="tm-rec-sep">·</span><span>阈值 ${esc(item.reading.thresholdMin??'—')} ~ ${esc(item.reading.thresholdMax??'—')} ${esc(item.reading.unit||'')}</span></span>`
        : `<span class="tm-rec-reading"><span>${esc(item.title||algorithmName)}</span></span>`;
      return `<button type="button" class="tm-rec-card ${isAlert?'is-alert':''}" data-rec-record="${index}" aria-label="查看${esc(algorithmName)}详情"><span class="tm-rec-thumb">${image?`<img src="${esc(image)}" alt="${esc(algorithmName)}抓拍" loading="lazy">`:''}<span class="tm-rec-thumb-empty" ${image?'hidden':''}>无图</span></span><span class="tm-rec-body"><span class="tm-rec-top"><strong class="tm-rec-title">${esc(algorithmName)}</strong><span class="tm-rec-tag ${isAlert?'is-alert':'is-normal'}">${esc(label)}</span><time class="tm-rec-time" title="${esc(fullTime)}">${esc(clockTime)}</time></span><span class="tm-rec-point">${esc(pointName)}</span>${readingHtml}</span><span class="tm-rec-arrow" aria-hidden="true">›</span></button>`;
    }).join('');
    container.onclick=event=>{const button=event.target.closest('[data-rec-record]');if(button)showMonitorRecordDetail(items[Number(button.dataset.recRecord)]);};
    container.querySelectorAll('img').forEach(img=>img.addEventListener('error',()=>{img.hidden=true;if(img.nextElementSibling)img.nextElementSibling.hidden=false;},{once:true}));
  }
  function renderTaskRecords(){
    const scoped=RecognitionRecordsUI.normalize(record).filter(r=>PointRecognition.matches(r,record,recognitionPoint,recognitionAction));
    const items=scoped.filter(r=>recognitionType==='all'||r.type===recognitionType);
    const alerts=scoped.filter(r=>r.type==='alert').length,normal=scoped.length-alerts;
    const hasFilter=Boolean(recognitionPoint||recognitionAction);
    const headerTabs=el('tmRecHeaderTabs');
    if(headerTabs){
      headerTabs.innerHTML=[['all','全部',scoped.length],['alert','告警',alerts],['normal','正常',normal]].map(([type,label,count])=>`<button type="button" data-rec-type="${type}" class="tm-rec-seg-btn ${type===recognitionType?'is-active':''} ${type==='alert'&&count>0?'has-alert':''}">${label}<span class="tm-rec-seg-num">${count}</span></button>`).join('');
      headerTabs.querySelectorAll('[data-rec-type]').forEach(button=>button.onclick=()=>{recognitionType=button.dataset.recType;renderTaskRecords();});
    }
    const filterHost=el('tmRecFilterHost');
    if(filterHost){
      filterHost.innerHTML=`<div data-rec-controls></div>${PointRecognition.statusHtml(record,recognitionPoint,recognitionAction)}`;
      const ctrl=filterHost.querySelector('[data-rec-controls]');
      RecognitionRecordsUI.controls(ctrl,{record,point:recognitionPoint,action:recognitionAction,onPoint:value=>{recognitionPoint=value;renderTaskRecords();},onAction:value=>{recognitionAction=value;renderTaskRecords();},onReset:()=>focusMonitorRecognition('')});
      ctrl.querySelectorAll('.rr-combo-arrow').forEach(btn=>{btn.innerHTML='<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';});
      const resetBtn=ctrl.querySelector('[data-rec-reset]');
      if(resetBtn)resetBtn.hidden=!hasFilter;
    }
    const listRoot=el('alertList');
    if(listRoot){
      if(items.length)renderMonitorCards(listRoot,items);
      else listRoot.innerHTML='<div class="rr-records-empty">暂无符合条件的识别记录</div>';
    }
  }
  document.querySelector('#mapFloatingPanel .map-floating-body').addEventListener('click',event=>{const pointEl=event.target.closest('[data-tm-point]');if(!pointEl)return;const p=taskPoints()[pointEl.dataset.tmPoint];document.querySelector('#mapFloatingPanel .task-monitor-point').textContent=p.name+' · '+({done:'已完成',pending:'未执行',failed:'执行失败'}[p.status]);});
  function installPersistentWorkspace(){
    document.body.classList.add('task-monitor-layout','task-monitor-light');
    document.body.dataset.uiTheme='light';
    el('periphGas').setAttribute('tabindex','0');
    el('periphGas').setAttribute('role','region');
    el('periphGas').setAttribute('aria-label','气体传感器读数，可上下滚动');
    const left=document.querySelector('.left-col'),right=document.querySelector('.right-col');
    const deck=document.createElement('div');deck.className='tm-video-deck';deck.setAttribute('aria-label','实时视频');
    left.insertBefore(deck,el('videoSection1'));
    [1,2,3].forEach(number=>deck.appendChild(el('videoSection'+number)));
    const mapSlot=document.createElement('section');mapSlot.className='tm-map-slot';
    right.appendChild(mapSlot);mapSlot.appendChild(el('mapFloatingPanel'));
    el('mapFloatingPanel').classList.add('tm-map-persistent');
    el('mapFloatingPanel').classList.remove('hidden');
    const records=document.querySelector('#consolePanel .alert-panel');
    records.classList.add('tm-persistent-records');right.appendChild(records);
    const recHeader=records.querySelector('.alert-header');
    const recIcon=recHeader.querySelector('iconify-icon');
    if(recIcon)recIcon.setAttribute('icon','lucide:scan-search');
    recHeader.querySelector('span').textContent='本轮识别记录';
    const detach=recHeader.querySelector('.alert-detach-btn');if(detach)detach.style.display='none';
    recHeader.insertAdjacentHTML('beforeend','<div id="tmRecHeaderTabs" class="tm-rec-seg" role="tablist" aria-label="识别记录筛选"></div>');
    recHeader.insertAdjacentHTML('afterend','<div id="tmRecFilterHost" class="tm-rec-filter-host"></div>');
    el('consolePanel').querySelector('.panel-head span').textContent='控制台';
    // Keep console overlay hidden & inert in task monitoring view.
    const controlLayer=document.createElement('div');controlLayer.className='tm-control-overlay tm-control-removed';
    controlLayer.hidden=true;controlLayer.inert=true;
    left.appendChild(controlLayer);
    controlLayer.appendChild(el('directionPanel'));
    controlLayer.appendChild(el('consolePanel'));
    controlLayer.appendChild(el('consolePullHandle'));
    window.setTaskConsoleOpen=()=>{};
    window.toggleConsole=()=>{};
    window.updateDirectionPanelPos=()=>{};
    const mapHead=el('mapFloatingHead');
    mapHead.title='任务地图';mapHead.style.cursor='default';
    mapHead.addEventListener('mousedown',event=>event.stopImmediatePropagation(),true);
    const expand=mapHead.querySelector('.map-floating-close');
    if(expand)expand.remove();
    window.openMapFloating=()=>{};
    window.closeMapFloating=()=>{};
    // Camera count controls only the left video deck; the map and results stay visible.
    window.applyViewMode=function(){
      const count=[1,2,3].includes(state.viewCount)?state.viewCount:1;
      document.body.classList.remove('view-mode-1','view-mode-2','view-mode-3');
      document.body.classList.add('view-mode-'+count);
      document.querySelector('.cockpit-grid').style.removeProperty('grid-template-columns');
      right.style.removeProperty('display');right.style.removeProperty('grid-template-rows');
      [1,2,3].forEach(number=>el('videoSection'+number).style.removeProperty('display'));
      deck.dataset.count=String(count);el('viewCountSelect').value=String(count);
      document.querySelector('.cockpit-grid').style.setProperty('grid-template-columns','minmax(0,7fr) minmax(0,3fr)','important');
      layoutTaskCameras();
    };
    function layoutTaskCameras(){
      const bounds=deck.getBoundingClientRect();
      if(!bounds.width||!bounds.height)return;
      const rectangles=window.taskCameraLayout(bounds.width,bounds.height,state.viewCount);
      [1,2,3].forEach((number,index)=>{
        const frame=el('videoSection'+number),rect=rectangles[index];
        if(!rect)return;
        for(const [property,value] of Object.entries(rect))frame.style.setProperty(property,value+'px','important');
        frame.classList.toggle('tm-camera-compact',rect.width<390);
      });
    }
    new ResizeObserver(layoutTaskCameras).observe(deck);

    state.viewCount=1;window.applyViewMode();
  }
  window.taskCameraLayout=function(width,height,count){
    const gap=10;
    if(count===1)return [{left:0,top:0,width,height}];
    if(count===2){
      const w=(width-gap)/2;
      return [{left:0,top:0,width:w,height},{left:w+gap,top:0,width:w,height}];
    }
    const mainWidth=(width-gap)*2/3,sideWidth=width-mainWidth-gap,sideHeight=(height-gap)/2;
    return [{left:0,top:0,width:mainWidth,height},{left:mainWidth+gap,top:0,width:sideWidth,height:sideHeight},{left:mainWidth+gap,top:sideHeight+gap,width:sideWidth,height:sideHeight}];
  };
  installPersistentWorkspace();
  window.exitConsole=returnToResults;
  renderTaskMode();
})();
