(() => {
  let state=null;
  function finishClose(){
    if(!state)return;
    const previous=state;state=null;
    window.removeEventListener('message',onMessage);
    previous.overlay.remove();
    const settings=document.getElementById('mapSettingsModal');
    settings.inert=false;settings.removeAttribute('aria-hidden');
    previous.trigger?.focus();
  }
  function requestClose(){
    if(!state || state.confirming || state.saving)return;
    if(!state.dirty){finishClose();return;}
    state.confirming=true;
    const layer=document.createElement('div');layer.className='repair-confirm-layer';
    layer.innerHTML='<section class="repair-confirm" role="alertdialog" aria-modal="true" aria-labelledby="repairDiscardTitle" aria-describedby="repairDiscardText"><h3 id="repairDiscardTitle">放弃未保存的修改？</h3><p id="repairDiscardText">关闭后，本次未保存到平台的修图内容将丢失。导出文件不等于保存到平台。</p><div class="repair-confirm-actions"><button type="button" class="pui-button pui-secondary" data-return>返回修图</button><button type="button" class="pui-button pui-danger" data-discard>放弃修改并关闭</button></div></section>';
    state.overlay.querySelector('.repair-dialog').append(layer);
    state.frame.inert=true;state.overlay.querySelector('.repair-close').disabled=true;
    const cancel=()=>{layer.remove();state.confirming=false;state.frame.inert=false;state.overlay.querySelector('.repair-close').disabled=false;state.frame.contentWindow.postMessage({type:'patrol-repair:focus'},'*');};
    layer.querySelector('[data-return]').onclick=cancel;layer.querySelector('[data-discard]').onclick=finishClose;
    layer.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();cancel();}if(event.key==='Tab'){event.preventDefault();const buttons=[...layer.querySelectorAll('button')];buttons[document.activeElement===buttons[0]?1:0].focus();}});
    layer.querySelector('[data-return]').focus();
  }
  function confirmTaskSave(active){
    const tasks=MapDeliveryModel.associatedTasks(active.file).map(task=>task.name);
    if(!tasks.length)return Promise.resolve(true);
    return new Promise(resolve=>{
      active.confirming=true;
      active.overlay.querySelector('.repair-save-state').textContent='等待保存确认';
      const layer=document.createElement('div');layer.className='repair-confirm-layer';
      layer.innerHTML='<section class="repair-confirm" role="alertdialog" aria-modal="true" aria-labelledby="repairSaveTitle" aria-describedby="repairSaveText"><h3 id="repairSaveTitle">确认保存地图修改？</h3><p id="repairSaveText">当前地图已关联以下任务。保存后，关联任务将使用修改后的地图，是否继续保存？</p><ul class="repair-task-list" aria-label="关联任务"></ul><div class="repair-confirm-actions"><button type="button" class="pui-button pui-secondary" data-return>返回编辑</button><button type="button" class="pui-button pui-primary" data-save>确认保存</button></div></section>';
      for(const name of tasks){const item=document.createElement('li');item.textContent=name;layer.querySelector('ul').append(item);}
      active.overlay.querySelector('.repair-dialog').append(layer);active.frame.inert=true;
      const done=confirmed=>{layer.remove();active.confirming=false;active.frame.inert=false;resolve(confirmed);};
      layer.querySelector('[data-return]').onclick=()=>done(false);
      layer.querySelector('[data-save]').onclick=()=>done(true);
      layer.addEventListener('keydown',event=>{
        if(event.key==='Escape'){event.preventDefault();event.stopPropagation();done(false);}
        if(event.key==='Tab'){event.preventDefault();const buttons=[...layer.querySelectorAll('button')];buttons[document.activeElement===buttons[0]?1:0].focus();}
      });
      layer.querySelector('[data-return]').focus();
    });
  }
  async function onMessage(event){
    if(!state || event.source!==state.frame.contentWindow)return;
    if(event.data?.type==='patrol-repair:ready')state.frame.contentWindow.postMessage({type:'patrol-repair:init',name:state.file.name,raster:state.file.repairRaster||null},'*');
    if(event.data?.type==='patrol-repair:save'){
      if(state.saving)return;const active=state;active.saving=true;active.overlay.querySelector('.repair-close').disabled=true;
      try{
        active.file=mockFiles.find(file=>file.id===active.file.id)||active.file;
        if(MapDeliveryModel.runningTasks(active.file).length)throw new Error('当前地图关联的任务正在执行，暂时无法保存，请在任务结束后重试。');
        if(!(await confirmTaskSave(active))){
          active.frame.contentWindow.postMessage({type:'patrol-repair:saved',cancelled:true,requestId:event.data.requestId},'*');
          active.frame.contentWindow.postMessage({type:'patrol-repair:focus'},'*');
          return;
        }
        active.overlay.querySelector('.repair-save-state').textContent='正在保存…';
        const saved=await MapDeliveryModel.saveRepair(active.file,event.data.raster);
        active.file=saved;active.dirty=false;
        active.overlay.querySelector('.repair-context').textContent=saved.name;
        active.frame.contentWindow.postMessage({type:'patrol-repair:saved',ok:true,name:saved.name,requestId:event.data.requestId},'*');
        document.getElementById('settingTime').textContent=formatMapDate(saved.time);
        const count=saved.deliveryRecords.filter(r=>r.received).length;
        showToast(count?`地图已保存，将自动同步至 ${count} 台已下发设备`:'地图已保存，暂无已下发设备');
      }catch(error){active.frame.contentWindow.postMessage({type:'patrol-repair:saved',ok:false,error:error.message,requestId:event.data.requestId},'*');}
      finally{active.saving=false;active.overlay.querySelector('.repair-close').disabled=false;active.frame.contentWindow.postMessage({type:'patrol-repair:focus'},'*');}
    }
    if(event.data?.type==='patrol-repair:dirty'){
      state.dirty=Boolean(event.data.dirty);
      const badge=state.overlay.querySelector('.repair-save-state');
      badge.textContent=event.data.statusText||(state.dirty?'有未保存修改':'无未保存修改');
      badge.classList.toggle('dirty',state.dirty);
    }
    if(event.data?.type==='patrol-repair:close')requestClose();
    if(event.data?.type==='patrol-repair:focus-close')state.overlay.querySelector('.repair-close').focus();
  }
  window.renderMapRepairTaskState=function(file){
    const notice=document.getElementById('mapTaskRepairNotice'),button=document.getElementById('mapRepairEntry');
    if(!notice||!button)return;
    const tasks=MapDeliveryModel.associatedTasks(file),running=MapDeliveryModel.runningTasks(file);
    notice.replaceChildren();
    const linked=document.createElement('span');linked.append('关联任务 ');
    const total=document.createElement('strong');total.textContent=tasks.length;linked.append(total);notice.append(linked);
    const divider=document.createElement('span');divider.className='map-task-divider';divider.textContent='·';divider.setAttribute('aria-hidden','true');notice.append(divider);
    const executing=document.createElement('span');executing.append('正在执行 ');
    const count=document.createElement('strong');count.textContent=running.length;count.className=running.length?'map-task-running-count':'';executing.append(count);notice.append(executing);
    button.disabled=Boolean(running.length);button.title=running.length?MapDeliveryModel.repairBlockReason(file):'打开地图修图';
  };
  window.addEventListener('map-delivery-change',()=>{if(typeof currentMapId!=='undefined'){const file=mockFiles.find(item=>item.id===currentMapId);if(file)renderMapRepairTaskState(file);}});
  window.openMapRepair=async function(mapId){
    await MapDeliveryModel.ready;
    if(state)return;
    const file=mockFiles.find(f=>f.id===mapId);
    if(!file || file.mappingStatus!=='completed'){showToast('仅建图完成的地图可修图','warning');return;}
    MapDeliveryModel.ensure(file);
    const blocked=MapDeliveryModel.repairBlockReason(file);
    if(blocked){renderMapRepairTaskState(file);showToast(blocked,'warning');return;}
    const overlay=document.createElement('div');overlay.id='mapRepairOverlay';
    overlay.innerHTML='<section class="repair-dialog" role="dialog" aria-modal="true" aria-labelledby="mapRepairTitle"><header class="repair-header"><div class="repair-title"><h2 id="mapRepairTitle">地图修图</h2><span class="repair-context"></span></div><span class="repair-save-state" role="status" aria-live="polite">无未保存修改</span><button type="button" class="repair-close" aria-label="关闭地图修图"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg></button></header><iframe title="地图修图工作区"></iframe></section>';
    overlay.querySelector('.repair-context').textContent=file.name;
    const frame=overlay.querySelector('iframe');
    state={overlay,frame,file,trigger:document.activeElement,dirty:false,confirming:false,saving:false};
    document.getElementById('mapSettingsModal').inert=true;
    document.getElementById('mapSettingsModal').setAttribute('aria-hidden','true');
    window.addEventListener('message',onMessage);
    frame.src='map-repair.html?name='+encodeURIComponent(file.name)+'&ui=auto-sync';
    document.body.append(overlay);
    overlay.querySelector('.repair-close').onclick=requestClose;
    overlay.addEventListener('keydown',event=>{
      if(state.confirming)return;
      if(event.key==='Escape'){event.preventDefault();requestClose();}
      if(event.key==='Tab' && event.target.matches('.repair-close')){event.preventDefault();frame.contentWindow.postMessage({type:'patrol-repair:focus'},'*');}
    });
    overlay.querySelector('.repair-close').focus();
  };
})();
