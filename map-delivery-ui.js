/* Distribution, activation and retry in one dialog. Device receipts are simulated. */
(() => {
  let state=null;const model=()=>MapDeliveryModel;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icon=(path,size=16)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  const send=()=>icon('<path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/>');
  function close(){if(!state)return true;if(state.confirmSaving)return false;finishConfirmation(false);const old=state;state=null;old.overlay.remove();window.removeEventListener('map-delivery-change',update);(old.trigger?.isConnected?old.trigger:document.querySelector(`button[onclick="openMapDistribution(${old.file.id})"]`))?.focus();return true;}
  window.openMapDistribution=async id=>{
    await model().ready;if(state&&!close())return;const file=mockFiles.find(f=>f.id===id);if(!file||file.mappingStatus!=='completed')return showToast('仅建图完成的地图可下发','warning');
    const overlay=document.createElement('div');overlay.id='mapDistributionModal';overlay.className='modal-overlay';
    overlay.innerHTML=`<section class="md-dialog" role="dialog" aria-modal="true" aria-labelledby="mdTitle"><header class="md-header"><h2 id="mdTitle">下发与激活</h2><button type="button" class="md-close" aria-label="关闭下发与激活弹窗">${icon('<path d="m6 6 12 12M6 18 18 6"/>')}</button></header><div class="md-body"><div class="md-summary"><span class="md-map-icon">${icon('<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2V5ZM9 3v16M15 5v16"/>',20)}</span><div><div class="md-map-name">${esc(file.name)}</div><div class="md-muted">已接收的地图可在此激活，下发不会自动切换设备当前地图。</div></div></div><label class="md-label" for="mdSearch">选择设备</label><div class="md-search">${icon('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',14)}<input id="mdSearch" type="search" placeholder="搜索设备名称、编号或类型" autocomplete="off"></div><div class="md-device-table"><div class="md-device-table-head" aria-hidden="true"><span>设备信息</span><span>地图状态</span><span class="md-operation-heading">操作</span></div><div id="mdDeviceList" class="md-device-list" role="group" aria-label="目标设备"></div></div><div id="mdSelection" class="md-selection" role="status" aria-live="polite"></div></div><footer class="md-footer"><span class="md-demo-note">原型演示 · 不连接真实设备</span><button type="button" class="pui-button pui-secondary" id="mdClose">关闭</button><button type="button" class="pui-button pui-primary" id="mdSubmit" disabled>${send()}确认下发</button></footer></section>`;
    state={file,overlay,selected:new Set(),trigger:document.activeElement,confirmTarget:null,confirmLayer:null,confirmSaving:false};document.body.append(overlay);
    overlay.querySelector('.md-close').onclick=close;overlay.querySelector('#mdClose').onclick=close;overlay.querySelector('#mdSearch').oninput=render;
    overlay.querySelector('#mdSubmit').onclick=()=>{const selected=[...state.selected];state.selected.clear();for(const id of selected)start(id);render();overlay.querySelector('#mdClose').focus();};
    overlay.querySelector('#mdDeviceList').onchange=e=>{if(!e.target.matches('input[type=checkbox]'))return;e.target.checked?state.selected.add(e.target.value):state.selected.delete(e.target.value);selection();};
    overlay.querySelector('#mdDeviceList').onclick=e=>{const retry=e.target.closest('[data-retry]'),activate=e.target.closest('[data-activate]');if(retry)start(retry.dataset.retry);if(activate)confirmActivation(activate.dataset.activate);};
    overlay.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close();}if(e.key==='Tab'){const nodes=[...overlay.querySelectorAll('button:not(:disabled),input:not(:disabled)')].filter(n=>n.getClientRects().length);if(e.shiftKey&&document.activeElement===nodes[0]){e.preventDefault();nodes.at(-1)?.focus();}else if(!e.shiftKey&&document.activeElement===nodes.at(-1)){e.preventDefault();nodes[0]?.focus();}}});
    window.addEventListener('map-delivery-change',update);render();overlay.querySelector('#mdSearch').focus();
  };
  function start(id){const robot=mockRobots.find(r=>r.id===id);if(!robot)return;try{model().start(state.file,robot);}catch(error){showToast(error.message,'warning');}}
  function selection(){
    if(!state)return;const {file,selected,overlay}=state;
    for(const id of selected){const robot=mockRobots.find(r=>r.id===id);if(!robot||!model().eligibility(file,robot).allowed)selected.delete(id);}
    const pending=file.deliveryRecords.filter(r=>['queued','transferring','verifying'].includes(r.status)).length,waiting=file.deliveryRecords.filter(r=>r.status==='waiting').length,failed=file.deliveryRecords.filter(r=>r.status==='failed'&&r.attempts>0).length;
    overlay.querySelector('#mdSelection').textContent=[`已选 ${selected.size} 台`,pending+waiting?`同步未完成 ${pending+waiting} 台，关闭弹窗后继续`:null,failed?`同步失败 ${failed} 台，可重试`:null].filter(Boolean).join(' · ');
    const button=overlay.querySelector('#mdSubmit');button.disabled=!selected.size;button.innerHTML=send()+`确认下发${selected.size?'（'+selected.size+'）':''}`;
  }
  function render(){
    if(!state)return;const {file,overlay,selected}=state,term=overlay.querySelector('#mdSearch').value.trim().toLowerCase();
    overlay.querySelector('#mdDeviceList').innerHTML=mockRobots.filter(r=>(r.name+' '+r.id+' '+model().type(r)).toLowerCase().includes(term)).map(robot=>{
      const check=model().eligibility(file,robot),entry=model().record(file,robot.id),status=model().label(file,entry),activation=model().activationEligibility(file,robot);
      const unavailable=!check.allowed&&!['已接收','已激活','同步未完成','同步失败'].includes(status.text)?check.reason:'';
      const reason=status.text==='同步失败'?'<span class="md-failure-reason">'+esc(entry.reason)+'</span>':entry?.status==='waiting'?'<span class="md-muted md-device-sub">'+esc(entry.reason)+'</span>':'';
      let action='';
      if(status.text==='同步失败')action='<button type="button" class="pui-button pui-secondary md-small" data-retry="'+esc(robot.id)+'" title="'+esc(check.allowed?'重新下发地图':check.reason)+'" '+(check.allowed?'':'disabled')+'>'+icon('<path d="M3 10a9 9 0 1 1 2.6 8.4M3 4v6h6"/>',14)+'重试</button>';
      if(status.text==='已接收')action='<button type="button" class="pui-button pui-secondary md-small" data-activate="'+esc(robot.id)+'" title="'+esc(activation.allowed?'激活此地图':activation.reason)+'" '+(activation.allowed?'':'disabled')+'>'+icon('<path d="M5 21V3m0 1h14l-3 5 3 5H5"/>',14)+'激活</button>';
      return '<div class="md-device '+(status.text==='已激活'?'is-map-active':'')+'" data-device-id="'+esc(robot.id)+'"><label class="md-device-choice"><input type="checkbox" aria-label="选择'+esc(robot.name)+'" value="'+esc(robot.id)+'" '+(selected.has(robot.id)&&check.allowed?'checked ':'')+(check.allowed?'':'disabled')+'><span class="md-device-info"><span class="md-device-name">'+esc(robot.name)+'</span><span class="md-muted md-device-sub">'+esc(robot.id)+' · '+esc(model().type(robot))+' · '+(robot.status==='Online'?'在线':'离线')+(unavailable?' · '+esc(unavailable):'')+'</span>'+reason+'</span></label><div class="md-device-state"><span class="md-badge '+status.tone+'">'+esc(status.text)+'</span></div><div class="md-device-operation">'+(action||'<span class="md-operation-empty" aria-hidden="true">—</span>')+'</div></div>';

    }).join('')||'<div class="md-empty">没有匹配的设备</div>';selection();
  }
  function confirmActivation(deviceId){
    if(!state||state.confirmLayer)return;
    const robot=mockRobots.find(r=>r.id===deviceId),check=model().activationEligibility(state.file,robot);
    if(!check.allowed)return showToast(check.reason,'warning');
    const layer=document.createElement('div');layer.id='mdActivationConfirm';
    layer.innerHTML='<section class="md-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="mdActivateTitle" aria-describedby="mdActivateMessage"><header class="md-confirm-header"><h3 id="mdActivateTitle">确认激活地图？</h3><button type="button" class="md-confirm-close" id="mdActivateClose" aria-label="关闭激活确认">'+icon('<path d="m6 6 12 12M6 18 18 6"/>')+'</button></header><div class="md-confirm-body"><p id="mdActivateMessage"></p><p class="md-confirm-note">激活后将切换设备当前使用的地图，请确认设备可安全切换。</p></div><footer class="md-confirm-footer"><button type="button" class="pui-button pui-secondary" id="mdActivateCancel">取消</button><button type="button" class="pui-button pui-primary" id="mdActivateCommit">确认激活</button></footer></section>';
    layer.querySelector('#mdActivateMessage').textContent='将 '+robot.name+' 的当前地图从“'+model().currentActiveName(deviceId)+'”切换为“'+state.file.name+'”。';
    state.confirmTarget=deviceId;state.confirmLayer=layer;state.overlay.inert=true;state.overlay.setAttribute('aria-hidden','true');document.body.append(layer);
    layer.querySelector('#mdActivateCancel').onclick=cancelActivation;layer.querySelector('#mdActivateClose').onclick=cancelActivation;layer.querySelector('#mdActivateCommit').onclick=commitActivation;
    layer.addEventListener('keydown',event=>{
      if(event.key==='Escape'){event.preventDefault();event.stopPropagation();cancelActivation();}
      if(event.key==='Tab'){const items=[...layer.querySelectorAll('button:not(:disabled)')];if(!items.length){event.preventDefault();return;}if(event.shiftKey&&document.activeElement===items[0]){event.preventDefault();items.at(-1).focus();}else if(!event.shiftKey&&document.activeElement===items.at(-1)){event.preventDefault();items[0].focus();}}
    });
    layer.querySelector('#mdActivateCancel').focus();
  }
  function finishConfirmation(restoreFocus=true){
    if(!state)return;const id=state.confirmTarget;state.confirmLayer?.remove();state.confirmLayer=null;state.confirmTarget=null;state.overlay.inert=false;state.overlay.removeAttribute('aria-hidden');
    if(restoreFocus)([...state.overlay.querySelectorAll('[data-activate]')].find(n=>n.dataset.activate===id&&!n.disabled)||state.overlay.querySelector('#mdClose')).focus();
  }
  function cancelActivation(){if(!state||state.confirmSaving)return;finishConfirmation();}
  async function commitActivation(){
    if(!state?.confirmTarget||state.confirmSaving)return;
    const current=state,layer=current.confirmLayer,robot=mockRobots.find(r=>r.id===current.confirmTarget),button=layer.querySelector('#mdActivateCommit');current.confirmSaving=true;
    layer.querySelectorAll('button').forEach(n=>n.disabled=true);button.textContent='正在激活…';
    try{await model().activate(current.file,robot);showToast(robot.name+' 已激活地图：'+current.file.name);if(state===current)finishConfirmation();}catch(error){showToast(error.message,'warning');}
    finally{current.confirmSaving=false;if(state===current&&current.confirmLayer===layer){layer.querySelectorAll('button').forEach(n=>n.disabled=false);button.textContent='确认激活';button.focus();}}
  }
  function update(){
    if(!state)return;const active=document.activeElement,kind=active?.matches('input[type=checkbox]')?'input':active?.matches('[data-retry]')?'retry':active?.matches('[data-activate]')?'activate':null,key=kind==='input'?active.value:kind?active.dataset[kind]:null;
    render();if(kind){const candidate=[...state.overlay.querySelectorAll(kind==='input'?'input[type=checkbox]':'[data-'+kind+']')].find(n=>(kind==='input'?n.value:n.dataset[kind])===key&&!n.disabled);(candidate||state.overlay.querySelector('#mdClose')).focus();}
  }

})();
