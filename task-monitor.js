/* Task mode layered onto an unchanged copy of the original remote-control cockpit. */
(function(){
  const contextKey='patrol-task-monitor-context-v1', updatesKey='patrol-task-monitor-updates-v1';
  let context;
  try{context=JSON.parse(sessionStorage.getItem(contextKey));}catch(_){}
  if(!context?.task?.id||!context?.record?.rId)context={task:{id:'DEMO',name:'一号厂区综合安全巡检',device:'四足机器狗-Dog01',mapName:'一号厂区总平图'},record:{rId:'DEMO-R1',status:'进行中',round:1,plannedRounds:3,totalPoints:6,successPoints:2,nodes:[],alerts:[],recognitions:[]}};
  const record=context.record;
  ensureTaskPointDemoSnapshot(record);
  addPointRecognitionDemoData(record,context.task);
  const mode={manual:false,moved:false,ready:true,robot:null,...context.taskControl};
  if(record.status!=='暂停中')mode.manual=false;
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
  function returnToResults(){if(mode.manual){showToast('请先结束人工介入');return;}save();window.location.href='任务结果.html'+(context.resultReturnQuery||'');}
  const header=document.querySelector('body > div > header');
  header.classList.add('task-monitor-topbar');
  el('exitBtn').insertAdjacentHTML('afterend','<section class="task-monitor-strip"><div class="task-monitor-meta"><div class="task-monitor-title-row"><strong id="tm-name"></strong><span id="tm-status" class="task-monitor-state"></span></div><span id="tm-meta"></span></div><div id="tm-actions" class="task-monitor-actions"></div></section>');
  el('topControlMode')?.parentElement?.parentElement?.classList.add('task-monitor-top-secondary');
  [...header.children].filter(node=>node.classList.contains('h-7')).forEach(node=>node.style.display='none');
  el('exitBtn').innerHTML='<iconify-icon icon="lucide:arrow-left"></iconify-icon>返回任务结果';
  el('exitBtn').title='返回任务结果';el('exitBtn').onclick=returnToResults;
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
  if(network){network.classList.add('task-monitor-network');deviceGroup.appendChild(network);}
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
  document.body.insertAdjacentHTML('beforeend','<dialog id="tm-recovery" class="task-monitor-recovery"><form method="dialog"><h2>任务恢复检查</h2><p>人工移动后需确认定位及恢复路径。本原型通过勾选模拟设备检查结果。</p><label><input type="checkbox" id="tm-location-ok"> 定位正常</label><label><input type="checkbox" id="tm-path-ok"> 恢复路径可达</label><div><button value="cancel" class="task-monitor-button">暂不恢复</button><button value="check" class="task-monitor-button">确认检查结果</button></div></form></dialog>');
  async function taskAction(action){
    if(action==='results'){returnToResults();return;}
    if(action==='pause'&&record.status==='进行中'){record.status='暂停中';record.pauseReason='操作员暂停任务';}
    else if(action==='manual'&&record.status==='暂停中'){mode.manual=true;window.setTaskConsoleOpen?.(true);}
    else if(action==='end-manual'&&mode.manual){mode.manual=false;mode.ready=!mode.moved;record.pauseReason='人工介入结束，任务保持暂停';}
    else if(action==='resume'&&record.status==='暂停中'&&!mode.manual&&mode.ready){record.status='进行中';mode.moved=false;record.pauseReason='';}
    else if(action==='check'&&!mode.manual&&record.status==='暂停中'){el('tm-location-ok').checked=false;el('tm-path-ok').checked=false;el('tm-recovery').showModal();return;}
    else if(action==='cancel'&&active()){
      if(!(await PatrolUI.confirm('取消本次任务执行？当前轮次停止，后续轮次不再执行，已产生结果保留。')))return;
      record.status='已取消';record.end=new Date().toLocaleString('sv-SE',{hour12:false});mode.manual=false;
    }else return;
    syncTaskPointActions(record);save();renderTaskMode();
  }
  function actionButton(action,label,danger,disabled){
    const icons={pause:'<path d="M8 4v16M16 4v16"/>',resume:'<path d="m7 4 13 8-13 8z"/>',cancel:'<rect x="5" y="5" width="14" height="14" rx="1"/>'};
    return `<button class="task-monitor-button ${icons[action]?'task-monitor-icon':''} ${danger?'task-monitor-danger':''}" data-tm-action="${action}" title="${label}" aria-label="${label}" ${disabled?'disabled':''}>${icons[action]?`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[action]}</svg>`:label}</button>`;
  }
  function lockPeripherals(){
    const panel=document.querySelector('.periph-panel');
    const tab=el('periphTabSelect').value||'ptz';
    const widths={ptz:260,combo:280,gas:280,watergun:300};
    el('consolePanel').dataset.peripheral=tab;
    const layer=panel.closest('.tm-control-overlay');
    if(layer)layer.style.setProperty('--tm-control-width',((widths[tab]||300)+(mode.manual?234:0))+'px');

    const locked=record.status==='进行中'||!active();
    panel.classList.toggle('task-monitor-periph-locked',locked);
    panel.querySelectorAll('.periph-content button,.periph-content input,.periph-content select').forEach(button=>{button.disabled=locked;});
    let hint=el('tm-peripheral-lock');if(!hint){panel.querySelector('.periph-header').insertAdjacentHTML('beforeend','<span id="tm-peripheral-lock" class="task-monitor-lock"></span>');hint=el('tm-peripheral-lock');}
    const label=!active()?'任务已结束':record.status==='进行中'?'任务使用中':'可人工操作';if(hint.textContent!==label)hint.textContent=label;
  }
  function renderTaskMode(){
    closeTaskPointTooltip();
    document.body.classList.toggle('task-monitor-manual',mode.manual);
    el('consolePanel').querySelector('.panel-head span').textContent='控制台';
    el('tm-name').textContent=context.task.name;
    el('tm-meta').textContent=(record.batchId?'批次 '+record.batchId+' · 第 '+record.round+' / '+record.plannedRounds+' 轮':'单次执行')+' · 点位 '+(record.successPoints||0)+' / '+(record.totalPoints||0);
    el('tm-name').title=context.task.name+' · '+context.task.device+' · '+context.task.mapName;
    el('tm-meta').title=el('tm-meta').textContent+' · '+context.task.mapName;
    el('tm-status').textContent=record.status;el('tm-status').setAttribute('role','status');el('tm-status').classList.toggle('paused',record.status==='暂停中');

    el('tm-actions').innerHTML=record.status==='进行中'?actionButton('pause','暂停任务')+actionButton('cancel','取消任务',true):record.status==='暂停中'?mode.manual?actionButton('end-manual','结束介入')+actionButton('cancel','取消任务',true):(!mode.ready?actionButton('check','恢复检查'):'')+actionButton('resume','继续任务',false,!mode.ready)+actionButton('manual','人工介入')+actionButton('cancel','取消任务',true):actionButton('results','查看执行结果');
    ['topControlMode','topGait'].forEach(id=>{const n=el(id);if(n)n.parentElement.style.display=mode.manual?'':'none';});
    lockPeripherals();renderTaskMap();renderTaskRecords();
    if(typeof updateDirectionPanelPos==='function')requestAnimationFrame(updateDirectionPanelPos);
  }
  el('tm-actions').addEventListener('click',event=>{const button=event.target.closest('[data-tm-action]');if(button&&!button.disabled)taskAction(button.dataset.tmAction);});
  el('tm-recovery').addEventListener('close',()=>{
    if(el('tm-recovery').returnValue!=='check')return;
    mode.ready=el('tm-location-ok').checked&&el('tm-path-ok').checked;
    if(mode.ready){mode.moved=false;record.pauseReason='恢复检查通过，等待继续任务';}
    syncTaskPointActions(record);save();renderTaskMode();showToast(mode.ready?'演示检查通过，可以继续任务':'检查未通过，任务保持暂停');
  });
  // Preserve the original controls and handlers, adding task ownership guards.
  window.guardPanel=function(){if(!state.deviceConnected){showToast('设备未连接');return false;}return active();};
  ['moveCommand','selectPosture','selectSpeed','selectControlMode','remoteCharge'].forEach(name=>{
    const original=window[name];if(typeof original!=='function')return;
    window[name]=function(...args){
      if(!mode.manual||record.status!=='暂停中'){showToast('请先暂停任务并进入人工介入');return;}
      if(!state.deviceConnected){showToast('设备未连接');return;}
      const moving=['moveCommand','selectPosture','remoteCharge'].includes(name);
      if(moving){mode.moved=true;mode.ready=false;if(mode.robot){const d={forward:[0,-6],back:[0,6],'left-strafe':[-6,0],'right-strafe':[6,0]}[args[0]];if(d){mode.robot.x=Math.max(5,Math.min(95,mode.robot.x+d[0]));mode.robot.y=Math.max(5,Math.min(90,mode.robot.y+d[1]));}}save();renderTaskMap();}
      return original.apply(this,args);
    };
  });
  document.addEventListener('keydown',event=>{if(!mode.manual&&/^[wasdqex]$/i.test(event.key)&&!['INPUT','TEXTAREA','SELECT'].includes(event.target.tagName)){event.preventDefault();event.stopImmediatePropagation();}},true);
  document.querySelector('.periph-panel').addEventListener('click',event=>{if((record.status==='进行中'||!active())&&event.target.closest('.periph-content')){event.preventDefault();event.stopImmediatePropagation();showToast('任务使用中，请暂停后操作外设');}},true);
  const originalPeriphTab=window.selectPeriphTab;
  window.selectPeriphTab=function(value){
    const result=originalPeriphTab?.call(this,value);
    lockPeripherals();
    return result;
  };
  new MutationObserver(lockPeripherals).observe(document.querySelector('.periph-panel'),{childList:true,subtree:true});
  function taskPoints(){
    const count=Math.min(40,Math.max(record.totalPoints||0,record.nodes?.length||0,6));
    return Array.from({length:count},(_,i)=>{const n=record.nodes?.[i],row=Math.floor(i/6),col=i%6;return {index:i,name:n?.pointName||'任务点位 '+(i+1),status:n?.status==='failed'?'failed':i<(record.successPoints||0)?'done':'pending',x:n?.coord?.x??(10+(row%2?5-col:col)*16),y:n?.coord?.y??(12+row*70/Math.max(1,Math.ceil(count/6)-1)),example:!n?.coord};});
  }
  function renderTaskMap(){
    const points=taskPoints(),color={done:'#34d399',pending:'#7f95ae',failed:'#fb7185'};
    if(!mode.moved||!mode.robot){const p=points[Math.min(record.successPoints||0,points.length-1)]||points[points.length-1];mode.robot={x:p.x+2,y:p.y+2};}
    const html=`<div class="task-monitor-map"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-label="任务点位与设备位置"><path d="M${points.map(p=>p.x+','+p.y).join(' L')}" stroke="#52789c" stroke-width=".5" stroke-dasharray="1 1" fill="none"/>${points.map(p=>`<g data-tm-point="${p.index}" role="button" tabindex="0" aria-label="${esc(p.name)}"><circle cx="${p.x}" cy="${p.y}" r="1.8" fill="${color[p.status]}"/><text x="${p.x}" y="${p.y-3}" fill="#c9e3ff" font-size="2.6" text-anchor="middle">${p.index+1}</text><title>${esc(p.name)}</title></g>`).join('')}<path d="M${mode.robot.x} ${mode.robot.y-2} l2 2 -2 2 -2 -2Z" fill="#60b9ff" stroke="#d0e9ff" stroke-width=".4"/></svg><div class="task-monitor-map-legend"><span style="color:#34d399">● 已完成</span><span>● 未执行</span><span style="color:#fb7185">● 失败</span><span style="color:#60b9ff">◆ 设备位置</span></div><p class="task-monitor-point">${points.some(p=>p.example)?'缺失坐标以演示布局补齐；设备位置为演示。':'设备位置为演示。'}点击点位查看结果。</p></div>`;
    const body=document.querySelector('#mapFloatingPanel .map-floating-body');body.innerHTML=html;
    body.querySelectorAll('[data-tm-point]').forEach(element=>{const point=points[Number(element.dataset.tmPoint)];bindTaskPointTooltip(element,()=>({node:record.nodes?.[point.index]||{pointName:point.name,atPoint:[]},record,dark:false,onRecognition:actionId=>focusMonitorRecognition(PointRecognition.pointKey(record.nodes[point.index],point.index),actionId)}));});
  }
  let recognitionPoint='',recognitionAction='',recognitionType='all';
  function focusMonitorRecognition(pointId,actionId=''){recognitionPoint=pointId;recognitionAction=PointRecognition.resolveAction(record,pointId,actionId);recognitionType='all';renderTaskRecords();}
  function renderTaskRecords(){
    const scoped=RecognitionRecordsUI.normalize(record).filter(r=>PointRecognition.matches(r,record,recognitionPoint,recognitionAction));
    const items=scoped.filter(r=>recognitionType==='all'||r.type===recognitionType);
    const alerts=scoped.filter(r=>r.type==='alert').length,normal=scoped.length-alerts;
    for(const id of ['alertList','alertFloatingBody']){
      const root=el(id);root.innerHTML=`<div class="rr-summary"><span>共 ${scoped.length} 条 · 告警 ${alerts} · 正常 ${normal}</span><div class="rr-result-types">${[['all','全部'],['alert','告警'],['normal','正常']].map(([type,label])=>`<button type="button" data-rec-type="${type}" class="${type===recognitionType?'active':''}">${label}</button>`).join('')}</div></div><div data-rec-controls></div>${PointRecognition.statusHtml(record,recognitionPoint,recognitionAction)}<div data-rec-cards></div>`;
      RecognitionRecordsUI.controls(root.querySelector('[data-rec-controls]'),{record,point:recognitionPoint,action:recognitionAction,onPoint:value=>{recognitionPoint=value;renderTaskRecords();},onAction:value=>{recognitionAction=value;renderTaskRecords();},onReset:()=>focusMonitorRecognition('')});
      root.querySelectorAll('[data-rec-type]').forEach(button=>button.onclick=()=>{recognitionType=button.dataset.recType;renderTaskRecords();});
      const cards=root.querySelector('[data-rec-cards]');
      if(items.length)RecognitionRecordsUI.mountCards(cards,items,record,index=>RecognitionRecordsUI.showDetail(items[index],record,context.task));
      else cards.innerHTML='<div class="rr-records-empty">暂无符合条件的识别记录<br>可调整筛选或点击重置查看全部记录。</div>';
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
    records.querySelector('.alert-header span').textContent='本轮识别记录';
    const detach=records.querySelector('.alert-detach-btn');if(detach)detach.style.display='none';
    el('consolePanel').querySelector('.panel-head span').textContent='控制台';
    // Keep both control states outside video layout: one absolute overlay layer.
    const controlLayer=document.createElement('div');controlLayer.className='tm-control-overlay';
    left.appendChild(controlLayer);
    controlLayer.appendChild(el('consolePanel'));
    controlLayer.appendChild(el('consolePullHandle'));
    el('consoleHideBtn').style.display='';
    el('consolePullHandle').style.display='';
    el('consolePullHandle').querySelector('span').textContent='控制台';
    el('consolePullHandle').title='展开控制台';
    el('consolePullHandle').setAttribute('aria-label','展开控制台');
    el('consolePullHandle').setAttribute('role','button');
    el('consolePullHandle').setAttribute('tabindex','0');
    let consoleOpen=false;
    window.setTaskConsoleOpen=function(open){
      consoleOpen=!!open;
      controlLayer.classList.toggle('is-open',consoleOpen);
      el('directionPanel').inert=!consoleOpen||!mode.manual;
      el('consolePanel').classList.toggle('floating-panel-hidden',!consoleOpen);
      left.classList.toggle('console-hidden',!consoleOpen);
      el('consolePullHandle').classList.toggle('hidden',consoleOpen);
      el('consolePullHandle').setAttribute('aria-expanded',String(consoleOpen));
      el('consolePullHandle').setAttribute('aria-controls','consolePanel');
      el('consolePanel').setAttribute('aria-hidden',String(!consoleOpen));
      el('consolePanel').inert=!consoleOpen;
    };
    window.toggleConsole=()=>window.setTaskConsoleOpen(!consoleOpen);
    el('consoleHideBtn').onclick=()=>window.setTaskConsoleOpen(false);
    el('consoleHideBtn').title='收起控制台';
    el('consolePullHandle').onclick=()=>window.setTaskConsoleOpen(true);
    el('consolePullHandle').addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();window.setTaskConsoleOpen(true);}});
    window.setTaskConsoleOpen(mode.manual);
    controlLayer.insertBefore(el('directionPanel'),el('consolePanel'));
    el('directionPanel').setAttribute('aria-label','本体方向控制');
    window.updateDirectionPanelPos=()=>{};
    const mapHead=el('mapFloatingHead');
    mapHead.title='任务地图';mapHead.style.cursor='default';
    mapHead.addEventListener('mousedown',event=>event.stopImmediatePropagation(),true);
    const expand=mapHead.querySelector('.map-floating-close');
    expand.setAttribute('role','button');expand.setAttribute('tabindex','0');
    expand.removeAttribute('onclick');
    function sizeMap(expanded){
      closeTaskPointTooltip();
      el('mapFloatingPanel').classList.toggle('tm-map-expanded',expanded);
      expand.innerHTML='<iconify-icon icon="lucide:'+ (expanded?'minimize-2':'maximize-2') +'"></iconify-icon>';
      expand.title=expanded?'还原地图':'放大地图';expand.setAttribute('aria-label',expand.title);
    }
    expand.addEventListener('click',()=>sizeMap(!el('mapFloatingPanel').classList.contains('tm-map-expanded')));
    expand.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();expand.click();}});
    window.openMapFloating=()=>sizeMap(true);
    window.closeMapFloating=()=>sizeMap(false);
    el('topMapBtn').title='放大地图';el('topMapBtn').setAttribute('aria-label','放大地图');
    document.addEventListener('keydown',event=>{if(event.key==='Escape')sizeMap(false);});
    sizeMap(false);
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
  window.addEventListener('beforeunload',event=>{if(mode.manual){event.preventDefault();event.returnValue='';}});
  renderTaskMode();
})();
