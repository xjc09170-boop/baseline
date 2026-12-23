/* Prototype-only map transfer. Receiving a map does not change device binding or activation. */
(() => {
  let draft=null, returnFocus=null;
  const esc=value=>String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const glyph=(path,size=16)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  function close(){
    if(draft?.sending)return;
    const mapId=draft?.mapId;
    document.getElementById('mapDistributionModal')?.remove();draft=null;
    (returnFocus?.isConnected ? returnFocus : document.querySelector(`button[onclick="openMapDistribution(${mapId})"]`))?.focus();
  }
  function renderDevices(){
    const list=document.getElementById('mdDeviceList');
    const term=document.getElementById('mdSearch').value.trim().toLowerCase();
    const devices=mockRobots.filter(r=>(r.name+' '+r.id).toLowerCase().includes(term));
    list.innerHTML=devices.map(r=>{
      const online=r.status==='Online',received=getMapDistributedDeviceIds(mockFiles.find(f=>f.id===draft.mapId)).includes(r.id);
      return `<label class="md-device"><input type="radio" name="mapTargetDevice" value="${esc(r.id)}" ${draft.target===r.id?'checked':''} ${online?'':'disabled'}><div class="md-device-info"><div class="md-device-name">${esc(r.name)}</div><div class="md-muted">${esc(r.id)}${received?' · 已下发此地图':''}</div></div><span class="${online?'md-online':'md-muted'}">${online?'在线':'离线 · 暂不可下发'}</span></label>`;
    }).join('')||'<div class="md-empty">没有匹配的设备，请调整搜索条件</div>';
  }
  window.openMapDistribution=function(mapId){
    const file=mockFiles.find(f=>f.id===mapId);
    if(!file || file.mappingStatus!=='completed'){showToast('仅建图完成的地图可下发','warning');return;}
    if(document.getElementById('mapDistributionModal'))return;
    returnFocus=document.activeElement;draft={mapId,target:null,sending:false};
    const overlay=document.createElement('div');overlay.id='mapDistributionModal';overlay.className='modal-overlay';
    overlay.innerHTML=`<section class="md-dialog" role="dialog" aria-modal="true" aria-labelledby="mdTitle" aria-describedby="mdNote"><header class="md-header"><h2 id="mdTitle">下发地图</h2><button class="md-close" type="button" aria-label="关闭下发地图">${glyph('<path d="m6 6 12 12M6 18 18 6"/>')}</button></header><div class="md-body"><div class="md-summary"><span class="md-map-icon">${glyph('<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2V5ZM9 3v16M15 5v16"/>',20)}</span><div><div class="md-map-name">${esc(file.name)}</div><div class="md-muted">建图完成 · ${esc(file.size)}</div></div></div><p id="mdNote" class="md-note">选择接收地图的设备。下发仅传输地图，不自动激活或切换设备当前地图。</p><label class="md-label" for="mdSearch">目标设备</label><div class="md-search">${glyph('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',14)}<input id="mdSearch" type="search" placeholder="搜索设备名称或编号" autocomplete="off"></div><div id="mdDeviceList" class="md-device-list" role="group" aria-label="选择目标设备"></div><div id="mdSelection" class="md-selection" aria-live="polite">请选择一台在线设备</div></div><footer class="md-footer"><button type="button" class="pui-button pui-secondary md-cancel">取消</button><button id="mdSubmit" type="button" class="pui-button pui-primary" disabled>${glyph('<path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/>')}确认下发</button></footer></section>`;
    document.body.append(overlay);renderDevices();
    overlay.querySelector('.md-close').onclick=close;overlay.querySelector('.md-cancel').onclick=close;
    document.getElementById('mdSearch').addEventListener('input',renderDevices);
    overlay.addEventListener('change',event=>{
      if(event.target.name!=='mapTargetDevice')return;
      draft.target=event.target.value;const robot=mockRobots.find(r=>r.id===draft.target);
      document.getElementById('mdSelection').textContent=`已选择：${robot.name}（${robot.id}）`;
      document.getElementById('mdSubmit').disabled=false;
    });
    document.getElementById('mdSubmit').onclick=send;
    overlay.addEventListener('keydown',event=>{
      if(event.key==='Escape'){event.preventDefault();close();}
      if(event.key==='Tab'){
        const controls=[...overlay.querySelectorAll('button:not(:disabled),input:not(:disabled)')].filter(e=>e.getClientRects().length);
        const first=controls[0],last=controls.at(-1);
        if(event.shiftKey && document.activeElement===first){event.preventDefault();last?.focus();}
        else if(!event.shiftKey && document.activeElement===last){event.preventDefault();first?.focus();}
      }
    });
    document.getElementById('mdSearch').focus();
  };
  function send(){
    const file=mockFiles.find(f=>f.id===draft?.mapId),robot=mockRobots.find(r=>r.id===draft?.target);
    if(!file || !robot || draft.sending)return;
    if(robot.status!=='Online'){showToast('目标设备已离线，请重新选择','warning');draft.target=null;renderDevices();document.getElementById('mdSubmit').disabled=true;document.getElementById('mdSelection').textContent='设备已离线，请重新选择';return;}
    draft.sending=true;
    const overlay=document.getElementById('mapDistributionModal'),body=overlay.querySelector('.md-body');
    overlay.querySelectorAll('button').forEach(b=>b.disabled=true);
    body.innerHTML=`<div class="md-result" role="status"><h3>地图下发中</h3><p class="md-muted">正在向 ${esc(robot.name)}（${esc(robot.id)}）传输地图</p><div class="md-progress" aria-hidden="true"><span></span></div><p class="md-muted">请稍候，正在等待设备接收结果…</p></div>`;
    setTimeout(()=>{
      if(!draft)return;
      draft.sending=false;
      if(robot.status!=='Online'){
        body.innerHTML='<div class="md-result" role="alert"><h3>下发失败</h3><p class="md-muted">设备连接已断开，请确认设备在线后重试。</p></div>';
      }else{
        file.receivedDeviceIds=[...new Set([...getMapDistributedDeviceIds(file),robot.id])];
        filterFiles();
        body.innerHTML=`<div class="md-result" role="status"><span class="md-result-icon">${glyph('<path d="m5 12 4 4L19 6"/>',24)}</span><h3>地图下发成功</h3><p class="md-muted">${esc(file.name)}</p><p class="md-muted">已下发至 ${esc(robot.name)}（${esc(robot.id)}）</p><p class="md-note" style="margin:16px 0 0">设备当前激活地图保持不变</p></div>`;
      }
      overlay.querySelector('.md-close').disabled=false;
      overlay.querySelector('.md-footer').innerHTML='<button type="button" class="pui-button pui-secondary md-again">继续下发</button><button type="button" class="pui-button pui-primary md-done">完成</button>';
      overlay.querySelector('.md-done').onclick=close;
      overlay.querySelector('.md-again').onclick=()=>{const id=file.id;close();window.openMapDistribution(id);};
      overlay.querySelector('.md-done').focus();
    },1100);
  }
})();
