/* Device map and relocation prototype. No commands are sent to real hardware. */
window.DeviceMapPanel=(()=>{
  let current=null,serial=0;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const $=id=>document.getElementById(id);
  const mapOf=()=>current?.bot.maps.find(m=>m.id===current.preview);
  const isActive=()=>current?.preview===current?.bot.activeMapId&&Boolean(mapOf());
  const svgIcon='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="6"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/></svg>';
  function render(bot){
    serial++;current={bot,preview:bot.activeMapId||bot.maps[0]?.id||null,step:'idle',point:null,angle:null};
    const host=$('deviceMapPanel');
    host.innerHTML=`<div class="device-map-workspace"><section class="device-map-view" aria-label="地图预览"><header><div><strong id="devicePreviewName"></strong><span id="devicePreviewBadge"></span></div><span id="deviceLocalization" role="status" aria-live="polite"></span></header><div class="device-map-canvas" id="deviceMapCanvas"><svg id="deviceFloorMap" viewBox="0 0 560 360" role="img" aria-label="设备地图，重定位时先选位置，再选择朝向" tabindex="0"><defs><pattern id="mapUnknown" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#d8dade"/><path d="m0 6 6-6" stroke="#bec3cb" stroke-width="1"/></pattern></defs><rect width="560" height="360" fill="#eef0f3"/><g id="deviceFloorLayout"><path d="M35 30H525V330H35Z" fill="white" stroke="#343b46" stroke-width="5"/><path d="M280 30V145m0 65v120M35 175h155m60 0h30M390 30v100h135M390 235h135" fill="none" stroke="#343b46" stroke-width="5"/><rect x="425" y="270" width="65" height="40" fill="url(#mapUnknown)"/><rect x="75" y="65" width="65" height="50" fill="#d4d8df" stroke="#a3aab5"/><rect x="175" y="65" width="65" height="50" fill="#d4d8df" stroke="#a3aab5"/><rect x="335" y="270" width="38" height="30" fill="#d4d8df" stroke="#a3aab5"/></g><g id="deviceRobotPose"></g><g id="deviceTargetPose"></g></svg><div class="device-map-empty-state" id="deviceMapEmpty" hidden>设备暂无地图，请先下发并激活地图。</div><span class="device-map-instruction" id="deviceRelocateHint" hidden></span><button type="button" class="btn-primary" id="deviceRelocate">${svgIcon}重定位</button></div><div class="device-relocate-controls" id="deviceRelocateControls" hidden><span id="deviceRelocateStep"></span><button type="button" class="btn-secondary" id="deviceRelocateReset">重新选点</button><button type="button" class="btn-secondary" id="deviceRelocateCancel">取消</button><button type="button" class="btn-primary" id="deviceRelocateConfirm" disabled>确认重定位</button></div><p class="device-map-feedback" id="deviceRelocateResult" role="status" aria-live="polite"></p></section><aside class="device-map-library" aria-label="设备地图列表"><h5>设备地图 <span>${bot.maps.length}</span></h5><div id="deviceMapRows"></div></aside></div><p class="device-map-note">原型演示 · 不连接真实设备。重定位仅作用于当前激活地图。</p>`;
    $('deviceRelocate').onclick=begin;
    $('deviceRelocateCancel').onclick=cancel;
    $('deviceRelocateReset').onclick=()=>{current.step='point';current.point=null;current.angle=null;update();};
    $('deviceRelocateConfirm').onclick=commit;
    const svg=$('deviceFloorMap');
    svg.addEventListener('pointerdown',pick);
    svg.addEventListener('pointermove',event=>{if(current.step==='heading'){const p=point(event);if(p&&Math.hypot(p.x-current.point.x,p.y-current.point.y)>8){current.angle=Math.atan2(p.y-current.point.y,p.x-current.point.x);pose('deviceTargetPose',current.point,current.angle,'#165dff');}}});
    svg.addEventListener('keydown',e=>{if(e.key==='Escape'&&current.step!=='idle'&&current.step!=='submitting'){e.preventDefault();cancel();}});
    update();
  }
  function location(){
    const b=current.bot;
    if(b.localization?.mapId===b.activeMapId)return b.localization;
    if(b.localization===null||!b.activeMapId)return {status:'unknown'};
    return {status:b.status==='online'?'success':'failed',point:{x:190,y:250},angle:-Math.PI/2};
  }
  function update(){
    if(!current)return;const b=current.bot,m=mapOf(),loc=location(),editing=current.step!=='idle',busy=current.step==='submitting';
    if(m?.previewUrl)$('deviceFloorLayout').innerHTML='<image href="'+m.previewUrl+'" x="0" y="0" width="560" height="360" preserveAspectRatio="none"/>';
    $('devicePreviewName').textContent=m?.name||'暂无地图';
    $('devicePreviewBadge').textContent=m?(isActive()?'当前激活':'预览 · 未激活'):'';
    $('devicePreviewBadge').className=isActive()?'active':'';
    $('deviceLocalization').textContent='当前定位：'+(busy?'重定位中…':loc.status==='success'?'成功':loc.status==='failed'?'失败':'未定位');
    $('deviceLocalization').className=busy?'pending':loc.status;
    $('deviceFloorMap').toggleAttribute('hidden',!m);$('deviceMapEmpty').hidden=Boolean(m);
    $('deviceRelocate').hidden=editing;
    $('deviceRelocate').disabled=!isActive()||b.status==='offline';
    $('deviceRelocate').title=!isActive()?'请先激活此地图':b.status==='offline'?'设备离线，无法重定位':'在地图上选择位置和朝向';
    $('deviceRelocateControls').hidden=!editing;
    $('deviceRelocateHint').hidden=!editing;
    const text={point:'① 在地图可通行位置点击选点',heading:'② 移动鼠标调整朝向，再次点击确定',review:'③ 核对位置与朝向，确认重定位',submitting:'正在重定位，请稍候…'}[current.step]||'';
    $('deviceRelocateHint').textContent=text;$('deviceRelocateStep').textContent=text;
    $('deviceRelocateConfirm').disabled=current.step!=='review';
    $('deviceRelocateCancel').disabled=$('deviceRelocateReset').disabled=busy;
    $('deviceFloorMap').classList.toggle('is-relocating',editing&&!busy);
    $('deviceMapRows').replaceChildren();
    if(!b.maps.length)$('deviceMapRows').textContent='暂无地图';
    for(const map of b.maps){
      const row=document.createElement('div');row.className='device-map-item'+(map.id===current.preview?' selected':'');
      const preview=document.createElement('button');preview.type='button';preview.className='device-map-preview-button';preview.disabled=editing;preview.setAttribute('aria-pressed',String(map.id===current.preview));
      preview.innerHTML=`<strong>${esc(map.name)}</strong><small>${map.id===b.activeMapId?'已激活 · 当前使用':'未激活'} · ${esc(map.size||'—')}</small>`;
      preview.onclick=()=>{current.preview=map.id;current.step='idle';current.point=null;$('deviceRelocateResult').textContent='';update();};row.append(preview);
      if(map.id!==b.activeMapId){const activate=document.createElement('button');activate.type='button';activate.className='device-map-activate';activate.textContent='激活';activate.disabled=editing||b.status==='offline'||Boolean(window.MapResourceStore?.getBinding(map.id)&&MapResourceStore.activationReason(MapResourceStore.getBinding(map.id)));activate.title=window.MapResourceStore?.getBinding(map.id)?MapResourceStore.activationReason(MapResourceStore.getBinding(map.id)):'';activate.onclick=()=>window.setActiveMap(b.id,map.id);row.append(activate);}
      $('deviceMapRows').append(row);
    }
    const showPose=isActive()&&loc.status==='success';
    pose('deviceRobotPose',showPose?(loc.point||{x:190,y:250}):null,loc.angle||0,'#16833e');
    pose('deviceTargetPose',current.point,current.angle??0,'#165dff');
  }
  function pose(id,p,angle,color){
    $(id).innerHTML=p?`<g transform="translate(${p.x} ${p.y}) rotate(${angle*180/Math.PI})"><circle r="13" fill="white" stroke="${color}" stroke-width="2"/><path d="M-5-6 9 0-5 6Z" fill="${color}"/><path d="M16 0H39m-6-5 6 5-6 5" fill="none" stroke="${color}" stroke-width="2.5"/></g>`:'';
  }
  function point(event){
    const svg=$('deviceFloorMap'),ctm=svg.getScreenCTM();if(!ctm)return null;
    const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(ctm.inverse());
    return p.x>=0&&p.x<=560&&p.y>=0&&p.y<=360?{x:p.x,y:p.y}:null;
  }
  function traversable(p){
    const raster=mapOf()?.rawRaster;if(raster){const x=Math.floor(p.x/560*raster.width),y=Math.floor(p.y/360*raster.height);return x>=0&&y>=0&&x<raster.width&&y<raster.height&&raster.pixels[y*raster.width+x]>230;}
    if(p.x<42||p.x>518||p.y<37||p.y>323)return false;
    if(Math.abs(p.x-280)<8&&(p.y<150||p.y>205))return false;
    if(Math.abs(p.y-175)<8&&(p.x<195||p.x>245&&p.x<285))return false;
    if(Math.abs(p.x-390)<8&&p.y<135||Math.abs(p.y-130)<8&&p.x>385||Math.abs(p.y-235)<8&&p.x>385)return false;
    return ![{x:70,y:60,w:75,h:60},{x:170,y:60,w:75,h:60},{x:330,y:265,w:48,h:40},{x:420,y:265,w:75,h:50}].some(r=>p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h);
  }
  function begin(){
    if(!isActive()||current.bot.status==='offline')return;
    current.step='point';current.point=null;current.angle=null;$('deviceRelocateResult').textContent='';update();$('deviceFloorMap').focus();
  }
  function pick(event){
    if(event.button!==0||!['point','heading','review'].includes(current.step))return;
    event.preventDefault();const p=point(event);if(!p)return;
    if(current.step==='point'){
      if(!traversable(p)){$('deviceRelocateResult').textContent='请选择可通行位置，避开墙体、障碍物与未知区域。';return;}
      current.point=p;current.angle=null;current.step='heading';$('deviceRelocateResult').textContent='';
    }else if(current.step==='heading'){
      if(Math.hypot(p.x-current.point.x,p.y-current.point.y)<8){$('deviceRelocateResult').textContent='请在距离选点稍远的位置点击，以确定朝向。';return;}
      current.angle=Math.atan2(p.y-current.point.y,p.x-current.point.x);current.step='review';
    }else return;
    update();
  }
  function cancel(){if(current.step==='submitting')return;current.step='idle';current.point=null;current.angle=null;$('deviceRelocateResult').textContent='';update();}
  function commit(){
    if(current.step!=='review'||!isActive())return;
    const session=current,ticket=serial,mapId=session.bot.activeMapId;
    current.step='submitting';update();
    setTimeout(()=>{
      if(current!==session||ticket!==serial||$('editModal').classList.contains('hidden')||session.bot.activeMapId!==mapId)return;
      const success=session.bot.status==='online';
      session.bot.localization={status:success?'success':'failed',mapId,point:{...session.point},angle:session.angle};
      session.step='idle';session.point=null;session.angle=null;update();
      $('deviceRelocateResult').textContent=success?'重定位成功，已更新设备位置与朝向。':'重定位失败：设备定位匹配异常，请重新选点后重试。';
      $('deviceRelocateResult').className='device-map-feedback '+(success?'success':'failed');
    },1000);
  }
  return {render};
})();
