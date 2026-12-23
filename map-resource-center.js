(() => {
  'use strict';
  const S=MapResourceStore;
  let isPackage=false;
  const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const mapIcon='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/></svg>';
  const outlineIcon=paths=>`<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  const operationIcons={
    repair:'<path d="m4 16-1 5 5-1L21 7l-4-4L4 16Zm10-10 4 4"/>',
    'download-package':'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
    'delete-package':'<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
    'binding-detail':'<path d="M18.93 9.13L19.34 10.44L21.90 10.61L21.90 13.39L19.34 13.56L18.93 14.87L18.93 14.87L18.29 16.08L19.99 18.02L18.02 19.99L16.08 18.29L14.87 18.93L14.87 18.93L13.56 19.34L13.39 21.90L10.61 21.90L10.44 19.34L9.13 18.93L9.13 18.93L7.92 18.29L5.98 19.99L4.01 18.02L5.71 16.08L5.07 14.87L5.07 14.87L4.66 13.56L2.10 13.39L2.10 10.61L4.66 10.44L5.07 9.13L5.07 9.13L5.71 7.92L4.01 5.98L5.98 4.01L7.92 5.71L9.13 5.07L9.13 5.07L10.44 4.66L10.61 2.10L13.39 2.10L13.56 4.66L14.87 5.07L14.87 5.07L16.08 5.71L18.02 4.01L19.99 5.98L18.29 7.92L18.93 9.13Z"/><circle cx="12" cy="12" r="3"/>',
    deliver:'<path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/>',
    dispatch:'<path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/>',
    'delete-device-map':'<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
    activate:'<path d="M5 21V3m0 1h14l-3 5 3 5H5"/>',
    'start-mapping':'<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4Z"/>',
    'upload-mapping':'<path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/>',
    'retry-mapping-upload':'<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>',
    'finish-mapping':'<rect x="5" y="5" width="14" height="14" rx="2"/>',
  };
  operationIcons['package-settings']=operationIcons['binding-detail'];
  const searchIcon=outlineIcon('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>');
  const resetIcon=outlineIcon('<path d="M3 10a9 9 0 1 1 2.6 8.4M3 4v6h6"/>');
  const caretIcon=outlineIcon('<path d="m6 9 6 6 6-6"/>');
  const plusIcon=outlineIcon('<path d="M12 5v14M5 12h14"/>');
  function decorateOperations(){
    document.querySelectorAll('#resourceTable .row-actions').forEach(group=>{
      group.classList.add('unified-actions');
      group.querySelectorAll('button[data-action]').forEach(button=>{
        const label=button.textContent.trim(),reason=button.title;
        button.setAttribute('aria-label',label);if(button.dataset.action==='activate'&&!reason)button.removeAttribute('title');else button.title=reason&&reason!==label?`${label}（${reason}）`:label;
        button.classList.remove('text-button');button.classList.add('pui-icon-action');if(button.classList.contains('danger'))button.classList.add('pui-danger');
        button.innerHTML=outlineIcon(operationIcons[button.dataset.action]);
      });
    });
  }
  let toastTimer;function toast(message,error=false){clearTimeout(toastTimer);const e=$('resourceToast');e.textContent=message;e.className=error?'error':'';e.hidden=false;toastTimer=setTimeout(()=>e.hidden=true,4500);}
  const date=value=>String(value||'—').replace('T',' ').slice(0,19);
  const size=files=>{const n=Object.values(files||{}).reduce((sum,f)=>sum+(f?.size||0),0);return n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(2)+' MB';};
  function modal(title,{wide=false,editor=false,caption='',right=''}={}){
    const dialog=document.createElement('dialog');dialog.className='resource-dialog'+(wide?' wide':'')+(editor?' editor-dialog':'');
    const id='title-'+crypto.randomUUID();dialog.setAttribute('aria-labelledby',id);
    dialog.innerHTML=`<header class="resource-dialog-header"><h2 id="${id}">${esc(title)}</h2>${caption?`<span class="header-caption">${esc(caption)}</span>`:''}<div class="header-right">${right}<button class="close-button" type="button" aria-label="关闭">×</button></div></header><div class="resource-dialog-body"></div><footer class="resource-dialog-footer"></footer>`;
    const trigger=document.activeElement;let onclose=()=>{dialog.close();dialog.remove();if(trigger?.isConnected)trigger.focus();};
    dialog.closeResource=()=>onclose();dialog.setClose=callback=>onclose=callback;
    dialog.querySelector('.close-button').onclick=()=>onclose();dialog.addEventListener('cancel',e=>{e.preventDefault();onclose();});
    document.body.append(dialog);dialog.showModal();return dialog;
  }
  function closeModal(d){d.close();d.remove();}
  async function confirmAction(title,text,{confirm='确认',cancel='取消',danger=false,tasks=[]}={}){
    const d=modal(title);d.querySelector('.resource-dialog-body').innerHTML=`<p class="confirm-text">${esc(text)}</p>${tasks.length?`<ul class="task-list">${tasks.map(t=>`<li>${esc(t.name||t)}</li>`).join('')}</ul>`:''}<p class="form-error"></p>`;
    d.querySelector('footer').innerHTML=`${cancel===null?'':`<button data-cancel>${esc(cancel)}</button>`}<button class="${danger?'danger':'primary'}" data-confirm>${esc(confirm)}</button>`;
    return new Promise(resolve=>{const done=v=>{closeModal(d);resolve(v);};d.setClose(()=>done(false));const back=d.querySelector('[data-cancel]');if(back)back.onclick=()=>done(false);d.querySelector('[data-confirm]').onclick=()=>done(true);(back||d.querySelector('[data-confirm]')).focus();});
  }
  function taskSummary(b){const t=S.tasks(b),r=S.running(b);return `关联任务 ${t.length}<span class="muted"> · </span>正在执行 <span class="${r.length?'amber':''}">${r.length}</span>`;}
  function nameCell(p,sub,action,id){return `<div class="resource-name"><span class="map-symbol" aria-hidden="true">${mapIcon}</span><div class="resource-name-copy"><button class="resource-name-button" data-action="${action}" data-id="${esc(id)}" title="${esc(p?.name||'地图包已删除')}">${esc(p?.name||'地图包已删除')}</button>${sub?`<span class="subline">${sub}</span>`:''}</div></div>`;}
  const mappingLabels={
    unmapped:'未建图',
    starting:'启动中',
    mapping:'建图中',
    stopping:'结束建图中',
    'pending-upload':'待上传',
    uploading:'上传中',
    completed:'上传成功',
    failed:'建图失败',
    'upload-failed':'上传失败'
  };
  const mappingOptions=Object.entries(mappingLabels).map(([status,label])=>`<option value="${status}">${label}</option>`).join('');
  function mappingLabel(b){
    return b.source==='device'?(mappingLabels[b.mappingStatus]||mappingLabels.unmapped):'-';
  }
  function render(){
    const q=$('mapSearch').value.trim().toLowerCase(),deviceFilter=$('deviceFilter')?.value||'',activeFilter=$('activeFilter')?.value||'',mappingFilter=$('mappingFilter')?.value||'';
    let rows=isPackage?S.packages.filter(p=>S.isLibraryPackage(p)&&p.name.toLowerCase().includes(q)):S.bindings.filter(b=>(S.getBindingMap(b)?.name||'').toLowerCase().includes(q)&&(!deviceFilter||b.deviceId===deviceFilter)&&(!activeFilter||String(b.active)===activeFilter)&&(!mappingFilter||(b.source==='device'&&(b.mappingStatus||'unmapped')===mappingFilter)));
    rows=rows.slice().sort((a,b)=>date(isPackage?b.time:(b.orderTime||b.time)).localeCompare(date(isPackage?a.time:(a.orderTime||a.time))));
    $('resourceTable').querySelector('tbody').innerHTML=rows.map(item=>{
      if(isPackage){return `<tr data-package-id="${esc(item.id)}"><td>${nameCell(item,'','package-detail',item.id)}</td><td class="resource-time muted">${date(item.time)}</td><td><div class="row-actions"><button class="text-button" data-action="dispatch" data-id="${esc(item.id)}">下发地图</button><button class="text-button" data-action="package-settings" data-id="${esc(item.id)}">设置</button><button class="text-button" data-action="download-package" data-id="${esc(item.id)}">下载</button><button class="text-button danger" data-action="delete-package" data-id="${esc(item.id)}">删除</button></div></td></tr>`;}
      const p=S.getBindingMap(item),d=S.device(item.deviceId);
      const mapping=item.mappingStatus==='uploading'?`<div class="mapping-upload" title="已上传 ${item.uploadedSlices||0} 个切片，共 ${item.totalSlices} 个"><span>上传中 <b>${item.uploadedSlices||0}/${item.totalSlices}</b></span><progress max="${item.totalSlices}" value="${item.uploadedSlices||0}" aria-label="切片上传进度"></progress></div>`:item.source==='device'?`<span class="badge ${['failed','upload-failed'].includes(item.mappingStatus)?'red':['starting','mapping','stopping','completed'].includes(item.mappingStatus)?'blue':''}">${mappingLabel(item)}</span>`:'<span class="muted">-</span>';
      const fault=item.mappingError||(['failed','waiting'].includes(item.deliveryStatus)?item.deliveryError:'');
      const retryUpload=item.mappingStatus==='upload-failed';
      const mapActions=retryUpload?`<button class="text-button" data-action="retry-mapping-upload" data-id="${esc(item.id)}" ${!d.online?'disabled title="设备离线"':''}>重新上传</button>`:item.source==='device'&&['unmapped','failed'].includes(item.mappingStatus)?`<button class="text-button" data-action="start-mapping" data-id="${esc(item.id)}" ${!d.online?'disabled title="设备离线"':''}>${item.mappingStatus==='failed'?'重新建图':'启动建图'}</button>`:item.mappingStatus==='mapping'?`<button class="text-button" data-action="finish-mapping" data-id="${esc(item.id)}" ${!d.online?'disabled title="设备离线"':''}>结束建图</button>`:item.mappingStatus==='pending-upload'?`<button class="text-button" data-action="upload-mapping" data-id="${esc(item.id)}" ${!d.online?'disabled title="设备离线"':''}>上传地图</button>`:['starting','stopping','uploading'].includes(item.mappingStatus)?'':`<button class="text-button" data-action="binding-detail" data-id="${esc(item.id)}">配置</button><button class="text-button" data-action="activate" data-id="${esc(item.id)}" ${!d.online?'disabled title="设备离线"':item.active?'disabled':''}>激活</button>`;
      const deleteReason=d.online?S.deletionReason(item):'';
      const deleteButton=d.online?`<button class="text-button danger" data-action="delete-device-map" data-id="${esc(item.id)}" ${deleteReason?`disabled title="${esc(deleteReason)}"`:''}>删除</button>`:'';
      return `<tr data-binding-id="${esc(item.id)}"><td>${nameCell(p,taskSummary(item),p?.mappingDraft?'mapping-info':'binding-detail',item.id)}</td><td>${esc(d.name)}</td><td>${mapping}</td><td><span class="state ${d.online?'online':''}">${d.online?'在线':'离线'}</span></td><td><span class="badge ${item.active?'blue':''}">${item.active?'已激活':'未激活'}</span></td><td class="resource-time muted">${date(item.time)}</td><td><span class="${fault?'map-fault':'muted'}" title="${esc(fault)}">${esc(fault||'-')}</span></td><td><div class="row-actions">${mapActions}${deleteButton}</div></td></tr>`;
    }).join('');
    decorateOperations();
    document.querySelector('.resource-empty').hidden=Boolean(rows.length);$('resourceCount').textContent=`共 ${rows.length} ${isPackage?'个地图包':'条设备地图记录'}`;
  }
  function setup(){
    const fields=$('filterFields');fields.innerHTML=`<div class="resource-filter-field standard-filter-field filter-wide"><label for="mapSearch" class="form-label">${isPackage?'地图包名称':'地图名称'}</label><div class="unified-search-field"><span class="unified-leading-icon">${searchIcon}</span><input id="mapSearch" class="form-input pui-has-leading-icon" type="search" placeholder="${isPackage?'搜索地图包名称':'搜索地图名称'}"></div></div>${isPackage?'':`<div class="resource-filter-field standard-filter-field"><label for="deviceFilter" class="form-label">关联设备</label><div class="unified-select-field"><select id="deviceFilter" class="form-select pui-has-trailing-icon"><option value="">全部设备</option>${S.devices.map(d=>`<option value="${d.id}">${esc(d.name)}</option>`).join('')}</select><span class="unified-select-arrow">${caretIcon}</span></div></div><div class="resource-filter-field standard-filter-field filter-compact"><label for="mappingFilter" class="form-label">建图状态</label><div class="unified-select-field"><select id="mappingFilter" class="form-select pui-has-trailing-icon"><option value="">全部状态</option>${mappingOptions}</select><span class="unified-select-arrow">${caretIcon}</span></div></div><div class="resource-filter-field standard-filter-field filter-compact"><label for="activeFilter" class="form-label">激活状态</label><div class="unified-select-field"><select id="activeFilter" class="form-select pui-has-trailing-icon"><option value="">全部状态</option><option value="true">已激活</option><option value="false">未激活</option></select><span class="unified-select-arrow">${caretIcon}</span></div></div>`}<div class="standard-filter-actions"><button id="searchResources" class="filter-action filter-search pui-button pui-primary">${searchIcon}搜索</button><button id="resetResources" class="filter-action filter-reset pui-button pui-secondary">${resetIcon}重置</button></div>`;
    $('searchResources').onclick=render;$('mapSearch').onkeydown=e=>{if(e.key==='Enter')render();};$('resetResources').onclick=()=>{fields.querySelectorAll('input,select').forEach(i=>i.value='');render();};
    $('createResource').innerHTML=plusIcon+(isPackage?'上传地图包':'新建建图任务');$('createResource').onclick=isPackage?uploadPackage:addBinding;
    const headers=isPackage?['地图包名称','最后编辑时间','操作']:['地图名称','关联设备','建图状态','设备状态','激活状态','最后编辑时间','异常','操作'];
    const widths=isPackage?[52,26,22]:[21,14,9,8,8,13,9,18];
    $('resourceTable').querySelector('colgroup').innerHTML=widths.map(w=>`<col style="width:${w}%">`).join('');
    $('resourceTable').querySelector('thead').innerHTML='<tr>'+headers.map(h=>`<th scope="col">${h}</th>`).join('')+'</tr>';
    $('resourceTable').onclick=async e=>{const b=e.target.closest('[data-action]');if(!b||b.disabled)return;try{await action(b.dataset.action,b.dataset.id);}catch(err){toast(err.message,true);}};
    render();
  }
  function setupTabs(){
    const tabs=Array.from($('mapResourceTabs').querySelectorAll('[role="tab"]'));
    function selectTab(tab){
      isPackage=tab.id==='mapPackagesTab';
      for(const item of tabs){
        const selected=item===tab;
        item.setAttribute('aria-selected',String(selected));
        item.tabIndex=selected?0:-1;
      }
      $('mapResourcePanel').setAttribute('aria-labelledby',tab.id);
      setup();
      document.querySelector('.resource-table-scroll').scrollTop=0;
    }

    for(const [index,tab] of tabs.entries()){
      tab.disabled=false;
      tab.onclick=()=>{
        if(tab.getAttribute('aria-selected')!=='true')selectTab(tab);
      };
      tab.onkeydown=event=>{
        const next={ArrowLeft:tabs[(index+tabs.length-1)%tabs.length],ArrowRight:tabs[(index+1)%tabs.length],Home:tabs[0],End:tabs.at(-1)}[event.key];
        if(!next)return;
        event.preventDefault();
        next.click();
        next.focus();
      };
    }
    selectTab(tabs[0]);
  }
  async function action(kind,id){
    if(kind==='package-detail'||kind==='package-settings')return packageDetail(id);
    if(kind==='binding-detail')return bindingDetail(id);
    if(kind==='mapping-info'){const record=S.getBinding(id);return toast(mappingLabel(record)+(record.mappingError?'：'+record.mappingError:''));}
    if(kind==='start-mapping'){await S.startMapping(id);toast('已发送启动建图指令');return;}
    if(kind==='upload-mapping'||kind==='retry-mapping-upload'){await S.startMappingUpload(id);toast('正在上传地图切片');return;}
    if(kind==='finish-mapping'){if(await confirmAction('结束建图？','设备确认建图完成后，地图将进入待上传状态。',{confirm:'结束建图'})){await S.finishMapping(id);toast('已发送结束建图指令');}return;}
    if(kind==='dispatch')return dispatchPackage(id);
    if(kind==='delete-device-map'){const b=S.getBinding(id);if(await confirmAction('删除设备地图？',`确认删除设备“${S.device(b.deviceId).name}”上的地图“${S.getBindingMap(b).name}”？该设备在此地图上的充电桩配置将一并删除。`,{confirm:'删除',danger:true})){await S.deleteDeviceMap(id);toast('设备地图已删除');}return;}
    if(kind==='repair')return openRepair(id);
    if(kind==='download-package')return downloadPackage(S.getPackage(id));
    if(kind==='delete-package'){const p=S.getPackage(id);if(await confirmAction('删除地图包？',`确认删除“${p.name}”及其文件？`,{confirm:'删除',danger:true})){await S.removePackage(id);toast('地图包已删除');}return;}
    const b=S.getBinding(id),p=S.getBindingMap(b),d=S.device(b.deviceId);
    if(kind==='activate'){const reason=S.activationReason(b);if(reason){await confirmAction('暂无法激活地图',reason,{confirm:'我知道了',cancel:null});return;}if(await confirmAction('确认激活地图？',`将“${d.name}”当前使用的地图切换为“${p.name}”。`,{confirm:'确认激活'})){await S.activate(id);toast('地图已激活');}return;}
  }

  async function addBinding(){
    const d=modal('新建建图任务');d.querySelector('.resource-dialog-body').innerHTML=`<label class="form-field">地图名称<input id="mappingName" placeholder="请输入地图名称" maxlength="80"></label><label class="form-field">关联设备<select id="bindingDevice"><option value="">请选择设备</option>${S.devices.map(robot=>`<option value="${robot.id}">${esc(robot.name)}（${robot.online?'在线':'离线'}）</option>`).join('')}</select></label><label class="form-field">建图大小<select id="mappingSize" required><option value="">请选择建图大小</option><option value="small">小图（1万㎡以下）</option><option value="medium">中图（1–2万㎡）</option><option value="large">大图（2–4万㎡）</option></select></label><p class="form-error" role="alert"></p>`;
    d.querySelector('footer').innerHTML='<button data-cancel>取消</button><button class="primary" data-create>创建建图任务</button>';
    d.querySelector('[data-cancel]').onclick=()=>d.closeResource();const submit=d.querySelector('[data-create]');
    submit.onclick=async()=>{try{submit.disabled=true;await S.createMapping($('mappingName').value.trim(),$('bindingDevice').value,$('mappingSize').value);closeModal(d);toast('建图任务已创建，可启动建图');}catch(e){d.querySelector('.form-error').textContent=e.message;}finally{submit.disabled=false;}};
  }
  function dispatchPackage(id){
    const p=S.getPackage(id);if(!S.isLibraryPackage(p))return;
    const d=modal('下发地图',{caption:p.name});d.classList.add('package-dispatch-dialog');let target='',sending=false;
    function binding(deviceId){return S.deliveryTarget(id,deviceId);}
    function reason(deviceId){return S.deliveryReason(id,deviceId);}
    d.querySelector('.resource-dialog-body').innerHTML='<p class="form-note">首次下发完整地图包，设备地图默认未激活。再次下发只覆盖已有地图的 PGM。</p><div class="package-dispatch-devices" role="radiogroup" aria-label="选择接收设备"></div><p class="form-error" role="alert"></p>';
    d.querySelector('footer').innerHTML='<button data-cancel>取消</button><button class="primary" data-send disabled>确认下发</button>';
    const send=d.querySelector('[data-send]'),list=d.querySelector('.package-dispatch-devices');
    function updateSelection(){
      const existing=target?binding(target):null;
      send.disabled=sending||!target||Boolean(reason(target));
      send.textContent=sending?'正在下发…':existing?'覆盖 PGM':'确认下发';
    }
    function update(){
      if(!d.isConnected)return;
      list.innerHTML=S.devices.map(robot=>{
        const why=reason(robot.id),existing=binding(robot.id);
        const hint=why||(existing?'将覆盖原地图':'');
        return `<label class="package-dispatch-device"><input type="radio" name="dispatchDevice" value="${robot.id}" ${target===robot.id?'checked':''} ${why||sending?'disabled':''}><span><strong>${esc(robot.name)}</strong><small>${robot.online?'在线':'离线'}${hint?' · '+esc(hint):''}</small></span></label>`;
      }).join('');
      updateSelection();
    }
    list.onchange=e=>{
      if(e.target.type!=='radio')return;
      target=e.target.value;
      d.querySelector('.form-error').textContent='';
      updateSelection();
    };
    const close=()=>{if(sending)return;window.removeEventListener('map-resources-change',update);closeModal(d);};d.setClose(close);d.querySelector('[data-cancel]').onclick=close;
    send.onclick=async()=>{
      if(!target||sending)return;const why=reason(target);if(why){d.querySelector('.form-error').textContent=why;update();return;}
      sending=true;send.disabled=true;d.querySelector('.close-button').disabled=d.querySelector('[data-cancel]').disabled=true;update();
      try{
        const existing=binding(target);
        if(existing){
          const name=S.getBindingMap(existing).name;
          const approved=await confirmAction('确认覆盖地图？',
            `本次将覆盖「${name}」在设备端的 PGM。平台保存的充电桩点位和任务点位会保留。下发完成后，请自行确认这些点位在新版地图上仍可到达，再执行任务。`,
            {confirm:'确认覆盖并下发'});
          if(!approved)return;
          if(binding(target)?.id!==existing.id)throw new Error('覆盖目标已变化，请重新确认。');
        }
        const result=await S.dispatchMapPackage(id,target);
        sending=false;close();toast(result.overwritten?'设备地图 PGM 已更新':'地图下发成功，设备地图为未激活状态');
      }catch(e){d.querySelector('.form-error').textContent=e.message;}
      finally{sending=false;if(d.isConnected){d.querySelector('.close-button').disabled=d.querySelector('[data-cancel]').disabled=false;update();}}
    };
    window.addEventListener('map-resources-change',update);update();
  }
  function parsePgm(buffer){
    const bytes=new Uint8Array(buffer);let at=0;
    function token(){while(at<bytes.length){if(bytes[at]===35){while(at<bytes.length&&bytes[at]!==10)at++;}else if(bytes[at]<=32)at++;else break;}const start=at;while(at<bytes.length&&bytes[at]>32&&bytes[at]!==35)at++;return new TextDecoder().decode(bytes.subarray(start,at));}
    const magic=token(),width=Number(token()),height=Number(token()),maxValue=Number(token());
    if(!['P2','P5'].includes(magic)||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>16000000||!Number.isInteger(maxValue)||maxValue<1||maxValue>255)throw new Error('PGM 文件格式无效，支持最大灰度 255、最多 1600 万像素的 P2 / P5 地图。');
    const pixels=new Uint8Array(width*height);
    if(magic==='P5'){if(bytes[at]===13&&bytes[at+1]===10)at+=2;else if(bytes[at]<=32)at++;else throw new Error('PGM 文件头不完整。');if(bytes.length-at<pixels.length)throw new Error('PGM 像素数据不完整。');pixels.set(bytes.subarray(at,at+pixels.length));}
    else for(let i=0;i<pixels.length;i++){const t=token(),n=Number(t);if(!t||!Number.isInteger(n)||n<0||n>maxValue)throw new Error('PGM 像素数据无效。');pixels[i]=n;}
    for(let i=0;i<pixels.length;i++){if(pixels[i]>maxValue)throw new Error('PGM 像素值超出范围。');pixels[i]=Math.round(pixels[i]*255/maxValue);}
    return {width,height,maxValue:255,pixels};
  }
  function uploadPackage(){
    const d=modal('上传地图包');const files={};
    d.querySelector('.resource-dialog-body').innerHTML=`<label class="form-field">地图包名称<input id="packageName" maxlength="80" placeholder="请输入地图包名称"></label><p class="form-note">选择同一地图包的 YAML 配置、PGM 栅格地图和 PCD 点云文件。</p>${['yaml','pgm','pcd'].map(ext=>`<div class="upload-slot"><strong>${ext.toUpperCase()}</strong><label>选择文件<input type="file" accept=".${ext}" data-file="${ext}" aria-label="选择 ${ext.toUpperCase()} 文件"></label><span data-filename="${ext}">未选择文件</span></div>`).join('')}<p class="form-error" role="alert"></p>`;
    d.querySelector('footer').innerHTML='<button data-cancel>取消</button><button class="primary" data-upload>上传地图包</button>';
    d.querySelector('[data-cancel]').onclick=()=>d.closeResource();d.querySelectorAll('[data-file]').forEach(input=>input.onchange=()=>{const f=input.files[0];if(!f)return;files[input.dataset.file]=f;d.querySelector(`[data-filename="${input.dataset.file}"]`).textContent=f.name;if(!$('packageName').value)$('packageName').value=f.name.replace(/\.[^.]+$/,'');});
    const submit=d.querySelector('[data-upload]');submit.onclick=async()=>{
      try{
        const name=$('packageName').value.trim();if(!name)throw new Error('请输入地图包名称。');
        for(const ext of ['yaml','pgm','pcd']){if(!files[ext])throw new Error('请选择 '+ext.toUpperCase()+' 文件。');if(!files[ext].name.toLowerCase().endsWith('.'+ext))throw new Error('请选择正确的 '+ext.toUpperCase()+' 文件。');if(!files[ext].size)throw new Error(ext.toUpperCase()+' 文件内容为空。');}
        submit.disabled=true;submit.textContent='正在校验并上传…';
        const text=await files.yaml.text(),res=text.match(/^\s*resolution\s*:\s*([\d.eE+-]+)/m),origin=text.match(/^\s*origin\s*:\s*\[([^\]]+)\]/m),image=text.match(/^\s*image\s*:\s*(.+)$/m);
        const resolution=Number(res?.[1]),coords=origin?.[1].split(',').map(Number);
        if(!resolution||resolution<0||!Number.isFinite(resolution)||!coords||coords.length!==3||!coords.every(Number.isFinite))throw new Error('YAML 需包含有效的 resolution 和 origin: [x, y, yaw]。');
        const imageName=image?.[1].split('#')[0].trim().replace(/^['"]|['"]$/g,'').replace(/\\/g,'/').split('/').at(-1);
        if(imageName!==files.pgm.name)throw new Error('YAML 中 image 指向的文件名需与所选 PGM 文件一致。');
        const pcd=await files.pcd.slice(0,16384).text();if(!/^\s*FIELDS\s+.+/m.test(pcd)||!/^\s*DATA\s+(ascii|binary|binary_compressed)\s*$/m.test(pcd))throw new Error('PCD 文件头无效，请检查点云文件。');
        const map=parsePgm(await files.pgm.arrayBuffer());await S.addPackage({name,files,raster:map,resolution,origin:coords});closeModal(d);toast('地图包上传成功，可在地图包管理中选择设备下发');
      }catch(e){d.querySelector('.form-error').textContent=e.message;}finally{submit.disabled=false;submit.textContent='上传地图包';}
    };
  }
  function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);}
  async function downloadPackage(p){
    if(!p)throw new Error('地图包不存在');
    // Store-only ZIP keeps all three original files together without a network dependency.
    const locals=[],centrals=[];let offset=0;const encoder=new TextEncoder();
    const crcTable=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;crcTable[n]=c>>>0;}
    for(const f of Object.values(p.files)){
      const bytes=new Uint8Array(await f.arrayBuffer()),name=encoder.encode(f.name);let crc=0xffffffff;for(const b of bytes)crc=crcTable[(crc^b)&255]^(crc>>>8);crc=(crc^0xffffffff)>>>0;
      const local=new Uint8Array(30+name.length),v=new DataView(local.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x0800,true);v.setUint32(14,crc,true);v.setUint32(18,bytes.length,true);v.setUint32(22,bytes.length,true);v.setUint16(26,name.length,true);local.set(name,30);locals.push(local,bytes);
      const central=new Uint8Array(46+name.length),c=new DataView(central.buffer);c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint32(16,crc,true);c.setUint32(20,bytes.length,true);c.setUint32(24,bytes.length,true);c.setUint16(28,name.length,true);c.setUint32(42,offset,true);central.set(name,46);centrals.push(central);offset+=local.length+bytes.length;
    }
    const end=new Uint8Array(22),view=new DataView(end.buffer),centralSize=centrals.reduce((sum,c)=>sum+c.length,0);view.setUint32(0,0x06054b50,true);view.setUint16(8,centrals.length,true);view.setUint16(10,centrals.length,true);view.setUint32(12,centralSize,true);view.setUint32(16,offset,true);
    download(new Blob([...locals,...centrals,end],{type:'application/zip'}),p.name+'.zip');toast('地图包已开始下载');
  }
  function mapView(canvas,map,points=()=>[],onPick=null){
    const ctx=canvas.getContext('2d'),image=document.createElement('canvas');image.width=map.width;image.height=map.height;
    const ic=image.getContext('2d');
    function paintRaster(){
      const data=ic.createImageData(map.width,map.height);
      for(let i=0;i<map.pixels.length;i++){
        data.data[i*4]=data.data[i*4+1]=data.data[i*4+2]=map.pixels[i];
        data.data[i*4+3]=255;
      }
      ic.putImageData(data,0,0);
    }
    paintRaster();
    let zoom=1,ox=0,oy=0,scale=1,drag=null,placing=false,ghost=null,placementMode='click',pointerHeld=false;
    const screen=e=>{const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};};
    function fit(){zoom=1;ox=0;oy=0;draw();}
    function position(e){const p=screen(e),w=canvas.clientWidth,h=canvas.clientHeight;return {x:(p.x-(w-map.width*scale)/2-ox)/scale,y:(p.y-(h-map.height*scale)/2-oy)/scale};}
    function draw(){
      const w=canvas.clientWidth,h=canvas.clientHeight,dpr=devicePixelRatio||1;if(!w||!h)return;canvas.width=Math.max(1,w*dpr);canvas.height=Math.max(1,h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#f3f5f8';ctx.fillRect(0,0,w,h);scale=Math.min(Math.max(1,w-44)/map.width,Math.max(1,h-44)/map.height)*zoom;
      ctx.translate((w-map.width*scale)/2+ox,(h-map.height*scale)/2+oy);ctx.scale(scale,scale);ctx.imageSmoothingEnabled=false;ctx.drawImage(image,0,0);
      for(const point of [...points(),...(ghost?[{...ghost,type:ghost.type||'ghost'}]:[])]){
        if(point.number!=null){
          ctx.save();
          ctx.translate(point.x,point.y);
          ctx.scale(1/scale,1/scale);
          ctx.rotate(((point.heading||0)-90)*Math.PI/180);
          ctx.fillStyle='#2284e8';
          ctx.beginPath();
          ctx.arc(0,0,11,0.58,2*Math.PI-0.58);
          ctx.lineTo(22,0);
          ctx.closePath();
          ctx.fill();
          ctx.rotate(-((point.heading||0)-90)*Math.PI/180);
          ctx.fillStyle='#fff';
          ctx.font='bold 12px system-ui';
          ctx.textAlign='center';
          ctx.textBaseline='middle';
          ctx.fillText(String(point.number),0,0);
          ctx.restore();
          continue;
        }
        const color=point.type==='robot'?'#16833e':point.type==='relocation'?'#165dff':point.type==='ghost'?'#667085':'#d48806';
        ctx.save();ctx.translate(point.x,point.y);ctx.rotate(((point.heading||0)-90)*Math.PI/180);ctx.lineWidth=2/scale;ctx.strokeStyle='white';ctx.fillStyle=color;ctx.beginPath();ctx.arc(0,0,8/scale,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(12/scale,0);ctx.lineTo(22/scale,0);ctx.lineTo(18/scale,-4/scale);ctx.moveTo(22/scale,0);ctx.lineTo(18/scale,4/scale);ctx.strokeStyle=color;ctx.stroke();ctx.restore();
      }
    }
    const resize=new ResizeObserver(draw);resize.observe(canvas);
    canvas.onwheel=e=>{e.preventDefault();zoom=Math.max(.5,Math.min(6,zoom*(e.deltaY<0?1.12:.89)));draw();};
    canvas.onpointerdown=e=>{if(placing){pointerHeld=true;canvas.setPointerCapture(e.pointerId);onPick?.(placementMode==='drag'?'down':'click',position(e),scale);return;}if(onPick?.('select',position(e),scale))return;drag={x:e.clientX,y:e.clientY,ox,oy};canvas.setPointerCapture(e.pointerId);};
    canvas.onpointermove=e=>{if(placing){onPick?.('move',position(e),scale);return;}if(drag){ox=drag.ox+e.clientX-drag.x;oy=drag.oy+e.clientY-drag.y;draw();}};
    canvas.onpointerup=e=>{if(placing&&placementMode==='drag'&&pointerHeld)onPick?.('up',position(e));pointerHeld=false;drag=null;};canvas.onpointercancel=()=>{pointerHeld=false;drag=null;};
    return {draw,fit,setRaster:next=>{map=next;paintRaster();draw();},zoomIn:()=>{zoom=Math.min(6,zoom*1.2);draw();},zoomOut:()=>{zoom=Math.max(.5,zoom/1.2);draw();},setPlacing:(v,kind='click')=>{placing=v;placementMode=kind;canvas.style.cursor=v?'crosshair':'grab';},setGhost:p=>{ghost=p;draw();},destroy:()=>resize.disconnect()};
  }
  function detailMarkup(hint){return `<div class="detail-layout"><div class="detail-map"><div class="map-toolbar"><button data-zoom-in aria-label="放大地图">＋</button><button data-zoom-out aria-label="缩小地图">−</button><button data-fit>适应窗口</button></div><canvas tabindex="0" aria-label="二维地图预览"></canvas><div class="map-hint">${esc(hint)}</div></div></div>`;}
  function setupMapControls(d,view){d.querySelector('[data-zoom-in]').onclick=view.zoomIn;d.querySelector('[data-zoom-out]').onclick=view.zoomOut;d.querySelector('[data-fit]').onclick=view.fit;}
  function kv(label,value){return `<dl class="detail-kv"><dt>${esc(label)}</dt><dd>${esc(value)}</dd></dl>`;}
  function mountMapName(container,label,readName,onSave){
    container.innerHTML=`<input type="text" maxlength="80" aria-label="${esc(label)}" readonly><button type="button" class="map-name-edit" title="编辑名称" aria-label="编辑${esc(label)}">${outlineIcon(operationIcons.repair)}</button>`;
    const input=container.querySelector('input'),button=container.querySelector('button');
    let saving=false;
    function refresh(){
      if(!input.readOnly||saving)return;
      input.value=readName();
      input.title=input.value;
    }
    function edit(){
      if(saving||!input.readOnly)return;
      input.readOnly=false;
      input.focus();
      input.select();
    }
    async function commit(){
      if(saving||input.readOnly)return;
      const name=input.value.trim();
      saving=true;
      button.disabled=true;
      input.readOnly=true;
      try{
        if(name!==readName()){await onSave(name);toast('名称已保存');}
      }catch(error){toast(error.message,true);}
      finally{saving=false;button.disabled=false;refresh();}
    }
    button.onclick=edit;
    input.onclick=edit;
    input.onblur=commit;
    input.onkeydown=event=>{
      if(event.isComposing)return;
      if(input.readOnly&&event.key==='Enter'){event.preventDefault();edit();return;}
      if(input.readOnly||!['Enter','Escape'].includes(event.key))return;
      event.preventDefault();
      event.stopPropagation();
      if(event.key==='Escape'){input.readOnly=true;refresh();}
      input.blur();
    };
    refresh();
    return refresh;
  }
  async function packageDetail(id){
    const p=S.getPackage(id);
    if(!S.isLibraryPackage(p))throw new Error('地图包不存在或已删除。');
    const d=modal('地图包设置',{wide:true});
    d.classList.add('package-settings-dialog');
    const header=d.querySelector('.resource-dialog-header');
    header.querySelector('.header-right').insertAdjacentHTML('beforebegin','<div class="package-map-name"></div><div class="package-map-fields" aria-label="地图基础信息"></div>');
    const body=d.querySelector('.resource-dialog-body');
    body.innerHTML=detailMarkup('正在加载地图预览…');
    const canvas=body.querySelector('canvas');
    const toolbar=body.querySelector('.map-toolbar');
    const hint=body.querySelector('.map-hint');
    toolbar.hidden=true;
    d.querySelector('footer').innerHTML='<button data-dispatch>下发地图</button><button data-download>下载地图包</button><button class="primary" data-repair disabled>修图</button>';
    const repair=d.querySelector('[data-repair]');
    let raster=p.raster,view;
    const refreshName=mountMapName(header.querySelector('.package-map-name'),'地图包名称',
      ()=> (S.getPackage(id)||p).name,name=>S.renamePackage(id,name));
    function renderInfo(){
      const current=S.getPackage(id)||p;
      const resolution=Number(current.resolution);
      const dimensions=raster
        ? (resolution>0 ? `${(raster.width*resolution).toFixed(1)} × ${(raster.height*resolution).toFixed(1)} 米` : `${raster.width} × ${raster.height} 像素`)
        : '—';
      refreshName();
      header.querySelector('.package-map-fields').innerHTML=
        kv('地图大小',dimensions)+
        kv('文件大小',current.files?size(current.files):'—')+kv('最后编辑时间',date(current.time));
    }
    function close(){
      window.removeEventListener('map-resources-change',renderInfo);
      view?.destroy();
      closeModal(d);
    }
    d.setClose(close);
    d.querySelector('[data-dispatch]').onclick=()=>{close();dispatchPackage(id);};
    d.querySelector('[data-download]').onclick=()=>downloadPackage(S.getPackage(id)).catch(e=>toast(e.message,true));
    repair.onclick=()=>{close();openRepair(id);};
    renderInfo();
    window.addEventListener('map-resources-change',renderInfo);
    try{
      if(!raster?.pixels?.length){
        const pgm=p.files?.pgm;
        if(!pgm)throw new Error('地图包缺少 PGM 文件');
        raster=parsePgm(await pgm.arrayBuffer());
      }
      if(!d.isConnected)return;
      renderInfo();
      view=mapView(canvas,raster);
      setupMapControls(d,view);
      view.fit();
      toolbar.hidden=false;
      hint.textContent='滚轮缩放 · 拖动移动地图';
      repair.disabled=!p.raster?.pixels?.length;
      if(repair.disabled)repair.title='该地图包缺少可编辑的地图数据';
    }catch(error){
      if(!d.isConnected)return;
      canvas.hidden=true;
      hint.textContent='预览不可用 · '+error.message;
      hint.classList.add('map-preview-message');
    }
  }
  function bindingDetail(id){
    const b=S.getBinding(id);if(!b)return;
    openDeviceMapSettings({store:S,bindingId:id,modal,confirmAction,toast,mapView,mountMapName,
      repair:()=>openRepair(id,true),
      upload:file=>uploadDevicePgm(id,file),
      download:()=>{const file=S.getBinding(id)?.deliveredFiles?.pgm;if(file)download(file,file.name);},
      importPackage:()=>importDevicePackage(id)
    });
  }
  async function uploadDevicePgm(id,file){
    if(!file.name.toLowerCase().endsWith('.pgm'))throw new Error('请选择 PGM 文件。');
    await S.saveDeviceRaster(id,parsePgm(await file.arrayBuffer()),file);
  }
  function importDevicePackage(id){
    const b=S.getBinding(id),source=S.getBindingMap(b),reason=S.importDeviceMapReason(id);
    if(reason)return toast(reason,true);
    const d=modal('添加到地图包管理');
    d.querySelector('.resource-dialog-body').innerHTML=`<label class="form-field">地图包名称<input maxlength="80" value="${esc(source.name)}"></label>${kv('来源设备',S.device(b.deviceId).name)}<p class="form-note">沿用当前 PGM，从设备获取 PCD 和 YAML，生成一份独立地图包。</p><p class="form-error" role="alert"></p>`;
    d.querySelector('footer').innerHTML='<button data-cancel>取消</button><button class="primary" data-import>同步并添加</button>';
    const button=d.querySelector('[data-import]');
    const cancel=d.querySelector('[data-cancel]');
    const closeButton=d.querySelector('.close-button');
    d.setClose(()=>{if(!button.disabled)closeModal(d);});
    cancel.onclick=()=>d.closeResource();
    button.onclick=async()=>{
      const name=d.querySelector('input').value.trim();
      if(!name){d.querySelector('.form-error').textContent='请输入地图包名称。';return;}
      button.disabled=cancel.disabled=closeButton.disabled=true;button.textContent='正在同步文件…';
      try{await S.importDeviceMap(id,name);closeModal(d);toast('地图包已添加');}
      catch(e){d.querySelector('.form-error').textContent=e.message;}
      finally{button.disabled=cancel.disabled=closeButton.disabled=false;button.textContent='同步并添加';}
    };
  }
  async function openRepair(id,deviceMap=false){
    const b=deviceMap?S.getBinding(id):null;
    let p=deviceMap?{...S.getBindingMap(b),raster:b?.deliveredRaster}:S.getPackage(id);
    if(!p?.raster)return;
    const d=modal(deviceMap?'设备地图修图':'地图包修图',{editor:true,caption:p.name,right:'<span id="packageRepairState">无未保存修改</span>'});
    const body=d.querySelector('.resource-dialog-body');body.className='editor-body';body.innerHTML='<iframe title="地图包修图工作区"></iframe>';d.querySelector('footer').remove();
    const frame=body.querySelector('iframe');let dirty=false,saving=false;const post=data=>frame.contentWindow.postMessage(data,'*');
    function finish(){window.removeEventListener('message',onMessage);closeModal(d);}
    async function close(){if(saving)return;if(dirty&&!(await confirmAction('放弃未保存的地图修改？','关闭后，本次未保存的修图内容将丢失。',{confirm:'放弃修改并关闭',danger:true})))return;finish();}
    async function onMessage(event){
      if(event.source!==frame.contentWindow)return;const data=event.data;
      if(data?.type==='patrol-repair:ready')post({type:'patrol-repair:init',name:p.name,raster:p.raster});
      if(data?.type==='patrol-repair:dirty'){dirty=data.dirty;if(!saving)$('packageRepairState').textContent=data.statusText||'无未保存修改';}
      if(data?.type==='patrol-repair:close')close();
      if(data?.type==='patrol-repair:focus-close')d.querySelector('.close-button').focus();
      if(data?.type==='patrol-repair:save'){
        if(saving)return;saving=true;d.querySelector('.close-button').disabled=true;
        try{
          $('packageRepairState').textContent='正在保存…';if(deviceMap){await S.saveDeviceRaster(id,data.raster);p.raster=data.raster;}else p=await S.saveRaster(id,data.raster);dirty=false;post({type:'patrol-repair:saved',ok:true,name:p.name,requestId:data.requestId});toast(deviceMap?'设备地图修图已保存':'地图包修图已保存');
        }catch(e){post({type:'patrol-repair:saved',ok:false,error:e.message,requestId:data.requestId});}
        finally{saving=false;d.querySelector('.close-button').disabled=false;post({type:'patrol-repair:focus'});}
      }
    }
    window.addEventListener('message',onMessage);d.setClose(close);frame.src='map-repair.html?ui=package&name='+encodeURIComponent(p.name)+(deviceMap?'&scope=device':'');
  }
  window.addEventListener('focus',()=>S.ready.then(()=>S.refresh()).catch(()=>{}));
  S.ready.then(()=>{
    setupTabs();
    window.addEventListener('map-resources-change',render);
    const packageId=new URLSearchParams(location.search).get('package');
    const packageName=packageId&&S.getPackage(packageId)?.name;
    if(packageName){
      $('mapSearch').value=packageName;
      render();
    }
  }).catch(e=>toast(e.message,true));
})();
