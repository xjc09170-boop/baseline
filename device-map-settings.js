/* Preserve the former map configuration layout and point placement flow. */
window.openDeviceMapSettings=function({store:S,bindingId:id,modal,confirmAction,toast,mapView,mountMapName,repair,upload,download,importPackage}){
  const b=S.getBinding(id),p=S.getBindingMap(b),device=S.device(b?.deviceId);if(!b||!p)return;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const svg=(paths,size=15)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  const icons={gear:svg('<path d="M18.93 9.13L19.34 10.44L21.90 10.61L21.90 13.39L19.34 13.56L18.93 14.87L18.93 14.87L18.29 16.08L19.99 18.02L18.02 19.99L16.08 18.29L14.87 18.93L14.87 18.93L13.56 19.34L13.39 21.90L10.61 21.90L10.44 19.34L9.13 18.93L9.13 18.93L7.92 18.29L5.98 19.99L4.01 18.02L5.71 16.08L5.07 14.87L5.07 14.87L4.66 13.56L2.10 13.39L2.10 10.61L4.66 10.44L5.07 9.13L5.07 9.13L5.71 7.92L4.01 5.98L5.98 4.01L7.92 5.71L9.13 5.07L9.13 5.07L10.44 4.66L10.61 2.10L13.39 2.10L13.56 4.66L14.87 5.07L14.87 5.07L16.08 5.71L18.02 4.01L19.99 5.98L18.29 7.92L18.93 9.13Z"/><circle cx="12" cy="12" r="3"/>',18),charge:svg('<path d="M8 3v6m8-6v6M6 9h12v3a6 6 0 0 1-12 0V9Zm6 9v4"/>'),pin:svg('<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2"/>'),edit:svg('<path d="m4 16-1 5 5-1L21 7l-4-4L4 16Zm10-10 4 4"/>',12),trash:svg('<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',14),save:svg('<path d="M4 3h13l4 4v14H3V3Zm3 0v6h10V3M7 21v-8h10v8"/>'),download:svg('<path d="M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6"/>')};
  let chargePoints=structuredClone(b.chargePoints||[]),placing=false,anchor=null,saving=false,activationBusy=false;
  let map=b.deliveredRaster||p.raster;
  const locked=Boolean(S.blockingReason(b))||!b.received;
  const taskCount=S.tasks(b).length,runningCount=S.running(b).length;
  const d=modal('地图详情',{wide:true,right:`<button type="button" class="device-map-import" data-import-package>添加到地图包管理</button><button class="primary" data-activate-map>激活</button><span class="settings-task-summary">关联任务 ${taskCount} · 正在执行 <span class="${runningCount?'amber':''}">${runningCount}</span></span>`});
  d.classList.add('device-settings-dialog');d.querySelector('h2').insertAdjacentHTML('afterbegin',icons.gear);
  d.querySelector('.resource-dialog-body').className='legacy-settings-body';d.querySelector('.resource-dialog-footer').remove();
  const width=(map.width*(b.resolution||p.resolution)).toFixed(1),height=(map.height*(b.resolution||p.resolution)).toFixed(1);
  d.querySelector('.legacy-settings-body').innerHTML=`<section class="legacy-map-area"><canvas id="viewMapCanvas" tabindex="0" aria-label="设备二维地图"></canvas><div class="legacy-map-zoom"><button data-zoom-in aria-label="放大">＋</button><button data-zoom-out aria-label="缩小">−</button></div><div class="legacy-placement-hint" role="status" hidden></div></section><aside class="legacy-settings-sidebar"><div class="legacy-settings-scroll"><section class="legacy-config-section"><h3>基础信息配置</h3><div class="legacy-label">地图名称<div class="device-map-name"></div></div><div class="legacy-info-grid"><div><span>地图大小</span><strong>${width} × ${height} 米</strong></div><div><span>关联设备</span><strong title="${esc(device.name)}">${esc(device.name)}</strong></div><div><span>激活状态</span><strong data-map-active-info>${b.active?'已激活':'未激活'}</strong></div><div style="grid-column:1 / -1"><span>最后编辑时间</span><strong data-map-edit-time>${esc(String(b.time||'—').replace('T',' ').slice(0,19))}</strong></div></div></section><section class="legacy-config-section"><h3>充电桩点位</h3><p id="pointTypeHint" class="legacy-point-hint">点击地图上的充电桩可调整朝向。</p><button id="startPlaceBtn" class="legacy-place-button" ${locked?'disabled':''}>${icons.pin}在地图上打点</button><ul id="chargePointsList" class="legacy-point-list"></ul></section><p class="form-error" role="alert">${esc(S.blockingReason(b)||(!b.received?'请先完成建图，或在地图包管理中下发地图，再配置点位。':''))}</p></div></aside>`;
  const canvas=d.querySelector('canvas'),hint=d.querySelector('.legacy-placement-hint');
  const allPoints=()=>chargePoints;
  const eligible=()=>{const record=S.getBinding(id);return Boolean(S.device(record?.deviceId)?.online&&record?.active&&record?.received);};
  let localization=S.localizationFor(b),relocateStep='idle',relocatePoint=null,relocateBusy=false;
  const view=mapView(canvas,map,()=>[...allPoints().map((point,index)=>({...point,number:index+1})).filter(point=>point.id!==anchor?.id),...(eligible()&&localization.status==='success'&&localization.point?[{...localization.point,heading:localization.heading,type:'robot'}]:[])],pick);
  d.querySelector('[data-zoom-in]').onclick=view.zoomIn;d.querySelector('[data-zoom-out]').onclick=view.zoomOut;
  async function savePointChange(change,message){
    if(locked||saving)return;
    const previous=structuredClone(chargePoints);
    saving=true;
    const errorHint=d.querySelector('.form-error');
    try{
      change();
      await S.savePoints(id,chargePoints);
      errorHint.textContent='';
      toast(message);
    }catch(error){
      chargePoints=previous;
      errorHint.textContent=error.message;
      toast(error.message,true);
    }finally{
      saving=false;
      renderLists();
      relocationUI();
      view.draw();
    }
  }
  function stopPlacing(){placing=false;anchor=null;view.setPlacing(false);view.setGhost(null);hint.hidden=true;d.querySelector('#startPlaceBtn').classList.remove('is-placing');}
  function valid(point){const x=Math.floor(point.x),y=Math.floor(point.y);return x>=0&&y>=0&&x<map.width&&y<map.height&&map.pixels[y*map.width+x]>230;}
  function conflict(point){return allPoints().some(pt=>Math.hypot(point.x-pt.x,point.y-pt.y)<8);}
  function previewHeading(){
    hint.textContent='移动鼠标调整朝向，再点击确认。Esc 取消。';
    view.setGhost(anchor);
  }
  function beginHeadingEdit(id){
    if(locked||saving||placing||relocateStep!=='idle')return false;
    const index=chargePoints.findIndex(point=>point.id===id);
    if(index<0)return false;
    placing=true;
    anchor={...chargePoints[index],number:index+1};
    view.setPlacing(true,'click');
    hint.hidden=false;
    previewHeading();
    canvas.focus();
    return true;
  }
  function pick(event,point,scale=1){
    if(relocateStep!=='idle'){relocationPick(event,point);return true;}
    if(event==='select'){
      if(locked||saving)return false;
      const hit=allPoints().find(pt=>{
        const dx=(point.x-pt.x)*scale,dy=(point.y-pt.y)*scale;
        if(Math.hypot(dx,dy)<=12)return true;
        const angle=((pt.heading||0)-90)*Math.PI/180;
        const forward=dx*Math.cos(angle)+dy*Math.sin(angle);
        const sideways=-dx*Math.sin(angle)+dy*Math.cos(angle);
        return forward>0&&forward<=22&&Math.abs(sideways)<=(22-forward)*0.5;
      });
      return hit ? beginHeadingEdit(hit.id) : false;
    }
    if(!placing||saving)return;
    if(!anchor){
      if(event!=='click')return;
      if(!valid(point)){toast('请选择地图内的可通行位置',true);return;}
      if(conflict(point)){toast('该位置已有点位，请选择其他位置',true);return;}
      anchor={x:point.x,y:point.y,heading:0,number:chargePoints.length+1};
      previewHeading();
      return;
    }
    if(event!=='move'&&event!=='click')return;
    const dx=point.x-anchor.x,dy=point.y-anchor.y;
    if(Math.hypot(dx,dy)*scale<=2){
      if(event==='click')toast('请将鼠标移离点位后再点击，以确定朝向。',true);
      return;
    }
    const heading=(Math.atan2(dx,-dy)*180/Math.PI+360)%360;
    if(event==='move'){
      anchor.heading=heading;
      view.setGhost(anchor);
      return;
    }
    const {id:pointId,x,y}=anchor;
    stopPlacing();
    if(pointId){
      void savePointChange(()=>{chargePoints.find(pt=>pt.id===pointId).heading=heading;},'朝向已保存');
      return;
    }
    const pt={x,y,heading,id:crypto.randomUUID(),name:'充电点'+(chargePoints.length+1)};
    void savePointChange(()=>chargePoints.push(pt),'充电桩点位已保存');
  }
  async function rename(id){
    const pt=chargePoints.find(pt=>pt.id===id);
    if(!pt||locked||saving)return;
    if(placing)stopPlacing();
    const name=(await PatrolUI.prompt('请输入新的充电点名称：',pt.name))?.trim();
    if(name&&name!==pt.name)void savePointChange(()=>{pt.name=name;},'充电桩名称已保存');
  }
  function remove(id){
    if(placing)stopPlacing();
    void savePointChange(()=>{chargePoints=chargePoints.filter(pt=>pt.id!==id);},'充电桩点位已删除');
  }
  function renderLists(){
    const render=(pt,index)=>`<li class="legacy-point-card"><span class="legacy-point-icon device-point-number">${index+1}</span><div class="legacy-point-copy"><button class="legacy-point-name" data-edit-heading="${esc(pt.id)}" title="调整朝向" ${locked?'disabled':''}>${esc(pt.name)}</button><small>朝向 ${Math.round(pt.heading)}°</small></div><button class="legacy-icon-button" title="编辑名称" data-rename="${esc(pt.id)}" ${locked?'disabled':''}>${icons.edit}</button><button class="legacy-icon-button" title="删除" data-remove="${esc(pt.id)}" ${locked?'disabled':''}>${icons.trash}</button></li>`;
    d.querySelector('#chargePointsList').innerHTML=chargePoints.map(render).join('')||'<li class="legacy-empty-point">暂无充电桩点位</li>';
    d.querySelectorAll('[data-edit-heading]').forEach(button=>button.onclick=()=>beginHeadingEdit(button.dataset.editHeading));d.querySelectorAll('[data-rename]').forEach(button=>button.onclick=()=>rename(button.dataset.rename));d.querySelectorAll('[data-remove]').forEach(button=>button.onclick=()=>remove(button.dataset.remove));
  }
  d.querySelector('#startPlaceBtn').onclick=()=>{
    if(relocateBusy||saving)return;
    if(placing&&!anchor?.id){stopPlacing();return;}
    stopPlacing();cancelRelocation();
    placing=true;view.setPlacing(true,'click');hint.hidden=false;hint.textContent='点击地图确定充电桩位置。Esc 取消。';d.querySelector('#startPlaceBtn').classList.add('is-placing');canvas.focus();
  };
  const refreshName=mountMapName(d.querySelector('.device-map-name'),'设备地图名称',
    ()=>S.getBindingMap(S.getBinding(id)||b).name,name=>S.renameDeviceMap(id,name));
  function activationUI(){
    const current=S.getBinding(id);if(!current)return;
    refreshName();
    const button=d.querySelector('[data-activate-map]'),reason=S.activationReason(current);
    d.querySelector('[data-map-active-info]').textContent=current.active?'已激活':'未激活';d.querySelector('[data-map-edit-time]').textContent=String(current.time||'—').replace('T',' ').slice(0,19);
    const offline=!S.device(current.deviceId)?.online;
    button.hidden=current.active;
    button.disabled=offline||activationBusy||saving||relocateBusy;
    button.title=offline?'设备离线':'';
    button.textContent=activationBusy?'正在激活…':'激活';

    const fileEditReason=offline?'设备离线':S.blockingReason(current)||(!current.received?'请先完成地图上传或下发':'');
    for(const fileButton of [repairButton,uploadButton]){
      fileButton.disabled=Boolean(fileEditReason)||saving;
      fileButton.title=fileEditReason;
    }
    if(importButton){
      const syncReason=S.importDeviceMapReason(id);
      importButton.disabled=Boolean(syncReason);
      importButton.title=syncReason;
    }
  }
  d.querySelector('[data-activate-map]').onclick=async()=>{
    if(activationBusy)return;const current=S.getBinding(id),reason=S.activationReason(current);if(reason){await confirmAction('暂无法激活地图',reason,{confirm:'我知道了',cancel:null});return;}
    activationBusy=true;activationUI();
    try{if(await confirmAction('确认激活地图？',`将“${device.name}”当前使用的地图切换为“${S.getBindingMap(current).name}”。`,{confirm:'确认激活'})){await S.activate(id);toast('地图已激活');}}
    catch(e){toast(e.message,true);}finally{activationBusy=false;activationUI();}
  };
  async function close(){if(saving||relocateBusy||activationBusy)return false;window.removeEventListener('map-resources-change',onMapChange);view.destroy();d.close();d.remove();return true;}
  const mapActions=document.createElement('section');
  mapActions.className='legacy-config-section';
  mapActions.innerHTML=`<h3>地图文件</h3><div class="legacy-point-types device-map-file-actions"><button data-repair>修图</button><button data-upload>上传地图</button><button data-download>下载地图</button></div>`;
  d.querySelector('.legacy-settings-scroll').insertBefore(mapActions,d.querySelectorAll('.legacy-config-section')[1]);
  const repairButton=mapActions.querySelector('[data-repair]');
  const uploadButton=mapActions.querySelector('[data-upload]');
  repairButton.onclick=async()=>{if(await close())repair();};
  const filePicker=document.createElement('input');
  filePicker.type='file';
  filePicker.accept='.pgm';
  filePicker.hidden=true;
  mapActions.append(filePicker);
  uploadButton.onclick=()=>{filePicker.value='';filePicker.click();};
  filePicker.onchange=async()=>{
    const file=filePicker.files[0];
    if(!file||saving)return;
    saving=true;
    activationUI();
    try{
      await upload(file);
      map=S.getBinding(id).deliveredRaster;
      view.setRaster(map);
      toast('设备地图已更新');
    }catch(error){
      toast(error.message,true);
    }finally{
      saving=false;
      activationUI();
    }
  };
  const downloadButton=mapActions.querySelector('[data-download]');
  downloadButton.disabled=!b.deliveredFiles?.pgm;
  downloadButton.onclick=download;
  const importButton=d.querySelector('[data-import-package]');
  if(importButton)importButton.onclick=importPackage;
  d.setClose(close);d.addEventListener('keydown',e=>{if(e.key==='Escape'&&relocateStep!=='idle'&&!relocateBusy){e.preventDefault();e.stopPropagation();cancelRelocation();return;}if(e.key==='Escape'&&placing){e.preventDefault();e.stopPropagation();stopPlacing();}});
  const area=d.querySelector('.legacy-map-area');
  area.insertAdjacentHTML('beforeend',`<span class="map-localization-state" role="status" aria-live="polite" hidden></span><button class="primary map-relocate-button" data-relocate hidden>${icons.pin}重定位</button><div class="map-relocate-controls" hidden><span class="map-relocate-step"></span><div><button data-reset-relocate>重新选点</button><button data-cancel-relocate>取消</button><button class="primary" data-confirm-relocate disabled>确认重定位</button></div></div>`);
  const relocateButton=area.querySelector('[data-relocate]'),status=area.querySelector('.map-localization-state'),controls=area.querySelector('.map-relocate-controls'),confirm=area.querySelector('[data-confirm-relocate]');
  function relocationUI(){
    activationUI();
    const available=eligible();status.hidden=!available;status.textContent='当前定位：'+(localization.status==='success'?'成功':'失败');status.classList.toggle('failed',localization.status!=='success');
    relocateButton.hidden=!available||relocateStep!=='idle';controls.hidden=relocateStep==='idle';
    area.querySelector('.map-relocate-step').textContent={point:'① 点击地图上的可通行位置',heading:'② 移动鼠标确定朝向，再次点击确认',review:'③ 核对位置与朝向，确认重定位',submitting:'正在重定位，请稍候…'}[relocateStep]||'';
    confirm.disabled=relocateStep!=='review';controls.querySelectorAll('[data-reset-relocate],[data-cancel-relocate]').forEach(btn=>btn.disabled=relocateBusy);
    d.querySelectorAll('[data-type],#startPlaceBtn').forEach(btn=>btn.disabled=locked||relocateBusy||relocateStep!=='idle');
    d.querySelector('.close-button').disabled=relocateBusy;area.querySelector('.legacy-map-zoom').hidden=relocateStep!=='idle';
    view.draw();
  }
  function cancelRelocation(){if(relocateBusy)return;relocateStep='idle';relocatePoint=null;view.setPlacing(false);view.setGhost(null);relocationUI();}
  function beginRelocation(){
    if(!eligible())return toast('仅在线设备当前激活的地图可重定位',true);
    stopPlacing();relocateStep='point';relocatePoint=null;view.setPlacing(true,'click');view.setGhost(null);relocationUI();canvas.focus();
  }
  function relocationPick(event,point){
    if(relocateBusy||event==='select')return;
    if(relocateStep==='point'&&event==='click'){
      if(!valid(point))return toast('请选择地图内的可通行位置',true);
      relocatePoint={x:point.x,y:point.y,heading:0,type:'relocation'};relocateStep='heading';view.setGhost(relocatePoint);relocationUI();return;
    }
    if(relocateStep==='heading'&&['move','click'].includes(event)){
      const distance=Math.hypot(point.x-relocatePoint.x,point.y-relocatePoint.y);
      if(distance>4)relocatePoint.heading=(Math.atan2(point.x-relocatePoint.x,relocatePoint.y-point.y)*180/Math.PI+360)%360;
      view.setGhost(relocatePoint);
      if(event==='click'){if(distance<=4)return toast('请在距离选点稍远的位置点击，以确定朝向',true);relocateStep='review';relocationUI();}
    }
  }
  relocateButton.onclick=beginRelocation;area.querySelector('[data-reset-relocate]').onclick=beginRelocation;area.querySelector('[data-cancel-relocate]').onclick=cancelRelocation;
  confirm.onclick=async()=>{
    if(relocateStep!=='review'||!relocatePoint)return;
    relocateBusy=true;relocateStep='submitting';relocationUI();
    try{localization=await S.relocate(id,relocatePoint);toast(localization.status==='success'?'重定位成功，已更新设备位置与朝向':'重定位失败，请重新选择位置与朝向',localization.status!=='success');}
    catch(e){toast(e.message,true);localization=S.localizationFor(S.getBinding(id)||b);}
    finally{relocateBusy=false;cancelRelocation();}
  };
  function onMapChange(){if(!d.isConnected)return;const current=S.getBinding(id);if(!current)return;localization=S.localizationFor(current);if(!eligible()&&relocateStep!=='idle'&&!relocateBusy)cancelRelocation();else relocationUI();}
  window.addEventListener('map-resources-change',onMapChange);
  relocationUI();renderLists();
};
