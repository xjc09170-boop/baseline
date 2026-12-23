/* Local prototype: repair saves update a map and queue sync for its received devices. */
(() => {
  const jobs=new Map();let db=null,activationSaving=false,activationReady=false,activeMaps={};
  const types={R001:'云深处 M20',R002:'云深处 X30',R003:'智元 D1MAX',R004:'智元 D1PRO'};
  const now=()=>new Date().toLocaleString('sv-SE');
  function dimensions(file){
    const width=Number(file.mapWidthMeters),height=Number(file.mapHeightMeters);
    return width>0&&height>0&&Number.isFinite(width)&&Number.isFinite(height)?`${Number(width.toFixed(2))} × ${Number(height.toFixed(2))} 米`:'—';
  }
  function ensure(file){
    file.mapFormat ||= file.source==='R003'?'SLAM-GRID-B':'SLAM-GRID-A';
    file.contentRevision ||= file.mapVersion || 1;
    if(file.time)file.time=formatMapDate(file.time);
    if(!Array.isArray(file.deliveryRecords))file.deliveryRecords=(file.mappingStatus==='completed'&&file.fault!=='sync_failed'?file.distributedTo||[]:[]).map(deviceId=>({deviceId,received:true,status:'success',time:file.time,reason:'',progress:100,attempts:1}));
    for(const entry of file.deliveryRecords)if(entry.received===undefined){entry.received=entry.receivedVersion!=null&&entry.receivedVersion===(file.mapVersion||1);if(!entry.received&&entry.status==='success'){entry.status='failed';entry.reason='设备尚未接收此地图，请重新下发。';}}
    for(const entry of file.deliveryRecords)if(entry.received&&entry.receivedRevision===undefined)entry.receivedRevision=file.contentRevision;
    return file;
  }
  function write(file){
    if(!db)return Promise.reject(new Error('浏览器存储不可用，无法保存，请检查存储权限后重试。'));
    const clean=Object.fromEntries(Object.entries(file).filter(([key])=>!key.startsWith('_')));
    return new Promise((resolve,reject)=>{const tx=db.transaction('maps','readwrite');tx.objectStore('maps').put(structuredClone(clean));tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(new Error('保存失败，可能是浏览器存储空间不足。'));});
  }
  function emit(){window.dispatchEvent(new Event('map-delivery-change'));if(typeof deviceFilterPicker!=='undefined'&&deviceFilterPicker)filterFiles();}
  async function persist(file){try{await write(file);}catch(error){showToast(error.message,'warning');}}
  const ready=new Promise(resolve=>{
    try{const req=indexedDB.open('patrol-map-delivery-prototype-v1',1);req.onupgradeneeded=()=>req.result.createObjectStore('maps',{keyPath:'id'});req.onerror=()=>{mockFiles.forEach(ensure);resolve();};
      req.onsuccess=()=>{db=req.result;const read=db.transaction('maps','readonly').objectStore('maps').getAll();read.onsuccess=()=>{
        for(const saved of read.result){if(saved.id==='__active_maps__'){activeMaps=saved.activeMaps||{};continue;}const file=mockFiles.find(f=>f.id===saved.id);if(saved.deleted){mockFiles=mockFiles.filter(f=>f.id!==saved.id);continue;}if(file)Object.assign(file,saved);else if(saved.name)mockFiles.unshift(saved);}
        mockFiles.forEach(file=>{ensure(file);for(const entry of file.deliveryRecords){if(!(entry.deviceId in activeMaps)&&entry.received&&(entry.active||entry.activeVersion||(file.activated&&(file.distributedTo||[]).includes(entry.deviceId))))activeMaps[entry.deviceId]=file.id;if(['queued','transferring','verifying'].includes(entry.status)){entry.status=entry.autoSync?'waiting':'failed';entry.reason=entry.autoSync?'等待重新同步':'上次页面关闭时下发未完成，请重试。';}}});activationReady=true;emit();resolve();queueMicrotask(resumeAutoSync);
      };read.onerror=()=>resolve();};
    }catch{mockFiles.forEach(ensure);resolve();}
  });
  const record=(file,id)=>ensure(file).deliveryRecords.find(r=>r.deviceId===id);
  function eligibility(file,robot){
    if(file._deleting)return {allowed:false,reason:'地图正在删除，暂不可下发'};
    if(file._repairSaving)return {allowed:false,reason:'地图正在保存，请稍候'};
    if(file.mappingStatus!=='completed')return {allowed:false,reason:'地图尚未生成完成'};
    if(jobs.has(file.id+':'+robot.id))return {allowed:false,reason:'正在下发，请等待结果'};
    const entry=record(file,robot.id);
    if(entry?.received&&entry.receivedRevision===file.contentRevision)return {allowed:false,reason:'已接收最新地图，无需重复下发'};
    if(robot.status!=='Online')return {allowed:false,reason:'设备离线，暂不可下发'};
    if(file.mapFormat!==(robot.id==='R003'?'SLAM-GRID-B':'SLAM-GRID-A'))return {allowed:false,reason:'地图格式不兼容'};
    return {allowed:true,reason:'可下发'};
  }
  const isActive=(file,deviceId)=>activeMaps[deviceId]===file.id;
  const hasAnyActivation=file=>Object.values(activeMaps).includes(file.id)||(!activationReady&&Boolean(file.activated||(file.deliveryRecords||[]).some(r=>r.active||r.activeVersion)));
  function label(file,entry){
    if(!entry)return {text:'未下发',tone:'neutral'};
    if(entry.status==='failed'&&entry.attempts>0)return {text:'同步失败',tone:'danger'};
    if(['waiting','queued','transferring','verifying'].includes(entry.status)||(entry.received&&entry.receivedRevision<file.contentRevision))return {text:'同步未完成',tone:'warning'};
    if(entry.received)return isActive(file,entry.deviceId)?{text:'已激活',tone:'blue'}:{text:'已接收',tone:'success'};
    return {text:'未下发',tone:'neutral'};
  }
  function activationEligibility(file,robot){
    if(file._deleting)return {allowed:false,reason:'地图正在删除，暂不可激活'};
    const entry=record(file,robot.id);
    if(activationSaving)return {allowed:false,reason:'正在处理激活，请稍候'};
    if(file._repairSaving)return {allowed:false,reason:'地图正在保存，请稍候'};
    if(robot.status!=='Online')return {allowed:false,reason:'设备离线，暂不可激活'};
    if(file.mappingStatus!=='completed'||!entry?.received)return {allowed:false,reason:'请先下发并接收地图'};
    if(entry.receivedRevision!==file.contentRevision||entry.status!=='success'||jobs.has(file.id+':'+robot.id))return {allowed:false,reason:'请先完成最新地图同步'};
    if(isActive(file,robot.id))return {allowed:false,reason:'此地图已激活'};
    return {allowed:true,reason:''};
  }
  async function activate(file,robot){
    await ready;const check=activationEligibility(file,robot);if(!check.allowed)throw new Error(check.reason);
    activationSaving=true;
    try{const next={...activeMaps,[robot.id]:file.id};await write({id:'__active_maps__',activeMaps:next});activeMaps=next;emit();return true;}finally{activationSaving=false;emit();}
  }
  function start(file,robot){
    const check=eligibility(file,robot);if(!check.allowed)throw new Error(check.reason);
    let entry=record(file,robot.id);if(!entry){entry={deviceId:robot.id,received:false,attempts:0};file.deliveryRecords.push(entry);}
    Object.assign(entry,{status:'queued',progress:0,reason:'',time:now(),attempts:entry.attempts+1});
    const key=file.id+':'+robot.id,revision=file.contentRevision;jobs.set(key,{payload:file.repairRaster?structuredClone(file.repairRaster):file.uploadFiles||file.uploadFile||null});persist(file);emit();
    const fail=()=>{entry.status='failed';entry.reason='设备连接已断开，未收到接收校验回执。请恢复连接后重试。';entry.time=now();jobs.delete(key);persist(file);emit();};
    const phase=(status,progress)=>{if(robot.status!=='Online'){fail();return false;}entry.status=status;entry.progress=progress;persist(file);emit();return true;};
    setTimeout(()=>{if(!phase('transferring',45))return;setTimeout(()=>{if(!phase('verifying',90))return;setTimeout(()=>{
      if(robot.status!=='Online'){fail();return;}Object.assign(entry,{status:'success',progress:100,received:true,receivedRevision:revision,time:now(),reason:''});jobs.delete(key);persist(file);emit();showToast(`${robot.name} ${entry.autoSync?'地图已同步':'已接收地图'}`);
    },850);},1000);},350);return entry;
  }
  const uniqueName=base=>{let name=base,n=2;while(mockFiles.some(f=>f.name===name))name=base+'-'+n++;return name;};
  const nextId=()=>Math.max(Date.now(),...mockFiles.map(f=>Number(f.id)+1));
  async function create(data){await ready;const file=ensure({id:nextId(),source:'local',mappingStatus:'completed',size:'—',time:new Date().toLocaleDateString('sv-SE'),chargePoints:[],standbyPoints:[],fences:[],erasers:[],...data,deliveryRecords:[],distributedTo:[],activated:false});await write(file);mockFiles.unshift(file);emit();return file;}
  const associatedTasks=file=>(file.associatedTasks||[]).map(task=>typeof task==='string'?{name:task,status:'pending'}:task).filter(task=>task?.name);
  const runningTasks=file=>associatedTasks(file).filter(task=>task.status==='running');
  const taskSummary=file=>{
    const tasks=associatedTasks(file),running=runningTasks(file);
    return running.length?`已关联 ${tasks.length} 个任务 · ${running.length} 个正在执行`:tasks.length?`已关联 ${tasks.length} 个任务 · 均未执行`:'未关联任务';
  };
  function repairBlockReason(file){
    const tasks=runningTasks(file);
    return tasks.length?`当前地图关联的任务「${tasks.map(task=>task.name).join('、')}」正在执行，请在任务结束后修图。`:'';
  }
  async function saveRepair(file,raster){
    const blocked=repairBlockReason(file);
    if(blocked)throw new Error('当前地图关联的任务正在执行，暂时无法保存，请在任务结束后重试。');
    if(file._deleting)throw new Error('地图正在删除，无法保存修图。');
    if(file._repairSaving)throw new Error('正在保存，请稍候。');
    if(activationSaving)throw new Error('地图正在激活，请稍后保存。');
    if([...jobs.keys()].some(key=>key.startsWith(file.id+':')))throw new Error('地图正在下发或同步，请等待完成后再保存修图。');
    if(!raster||!Number.isInteger(raster.width)||!Number.isInteger(raster.height)||raster.width<1||raster.height<1||raster.width*raster.height>16000000||!(raster.pixels instanceof Uint8Array)||raster.pixels.length!==raster.width*raster.height||!Number.isInteger(raster.maxValue)||raster.maxValue<1||raster.maxValue>255)throw new Error('地图数据校验失败，请检查底图后重试。');
    const original=file.repairRaster||{width:560,height:360};if(raster.width!==original.width||raster.height!==original.height)throw new Error(`修图须保持原图尺寸 ${original.width} × ${original.height} px，避免点位坐标错位。`);
    ensure(file);file._repairSaving=true;
    try{
      const receipts=structuredClone(file.deliveryRecords);
      for(const entry of receipts)if(entry.received){entry.status='waiting';entry.autoSync=true;entry.reason=mockRobots.find(r=>r.id===entry.deviceId)?.status==='Online'?'等待自动同步':'设备离线，上线后自动同步';entry.progress=0;}
      const candidate={...file,contentRevision:file.contentRevision+1,repairRaster:structuredClone(raster),size:(raster.pixels.length/1048576).toFixed(2)+' MB',time:new Date().toLocaleDateString('sv-SE'),deliveryRecords:receipts};
      await write(candidate);Object.assign(file,candidate);
    }finally{delete file._repairSaving;}
    emit();resumeAutoSync();return file;
  }
  function resumeAutoSync(){
    if(!db)return;
    for(const file of mockFiles)for(const entry of ensure(file).deliveryRecords){
      if(!entry.autoSync||entry.status!=='waiting'||file._repairSaving)continue;
      const robot=mockRobots.find(r=>r.id===entry.deviceId);if(!robot||robot.status!=='Online')continue;
      const check=eligibility(file,robot);
      if(check.allowed)start(file,robot);else if(!jobs.has(file.id+':'+robot.id)&&entry.reason!==check.reason){entry.reason=check.reason;persist(file);emit();}
    }
  }
  setInterval(resumeAutoSync,1500);
  async function remove(file){
    await ready;
    if(hasAnyActivation(file))throw new Error('该地图仍有设备激活使用，无法删除。请先将相关设备切换至其他地图。');
    if(activationSaving||file._deleting||[...jobs.keys()].some(k=>k.startsWith(file.id+':'))||file.taskReferenceCount>0)throw new Error('地图正在处理或有关联任务，暂不可删除。');
    file._deleting=true;try{await write({id:file.id,deleted:true});mockFiles=mockFiles.filter(f=>f.id!==file.id);emit();}finally{delete file._deleting;}
  }
  window.MapDeliveryModel={associatedTasks,runningTasks,taskSummary,repairBlockReason,ready,ensure,record,eligibility,label,start,saveRepair,create,persist,remove,uniqueName,dimensions,resumeAutoSync,isActive,hasAnyActivation,activationEligibility,activate,currentActiveName:deviceId=>mockFiles.find(f=>f.id===activeMaps[deviceId])?.name||'无',hasPending:file=>[...jobs.keys()].some(k=>k.startsWith(file.id+':')),type:robot=>types[robot.id]||'其他设备',emit};
  const mapFileKinds=['pcd','pgm','yaml'];
  const fileInput=kind=>document.getElementById('map'+kind[0].toUpperCase()+kind.slice(1)+'File');
  function validateMapFile(kind,required=false){
    const input=fileInput(kind),file=input.files[0];
    const message=!file?(required?'请选择 '+kind.toUpperCase()+' 文件':''):!file.name.toLowerCase().endsWith('.'+kind)?'请选择 .'+kind+' 文件':file.size===0?'文件不能为空':'';
    document.getElementById(input.id+'Error').textContent=message;
    input.setAttribute('aria-invalid',String(Boolean(message)));
    input.setAttribute('aria-describedby',input.id+'Error');
    return !message;
  }
  window.openUploadLocalModal=()=>openCreateMapModal('local');
  window.handleMapFileSelect=(input,kind)=>{
    const file=input.files[0],name=document.getElementById(input.id+'Name');
    name.textContent=file?file.name:'未选择文件';name.title=file?file.name:'';
    input.closest('.map-file-row').classList.toggle('has-file',Boolean(file));
    validateMapFile(kind);
  };
  window.proceedLocalUpload=async button=>{
    const name=document.getElementById('newMapName').value.trim();
    if(!name){document.getElementById('newMapName').focus();return showToast('请输入地图名称','warning');}
    const checks=mapFileKinds.map(kind=>validateMapFile(kind,true));
    if(checks.includes(false)){fileInput(mapFileKinds[checks.indexOf(false)]).focus();return showToast('请完整选择有效的 PCD、PGM 和 YAML 文件','warning');}
    if(mockFiles.some(f=>f.name===name))return showToast('地图名称已存在，请使用不同名称','warning');
    const uploadFiles=Object.fromEntries(mapFileKinds.map(kind=>[kind,fileInput(kind).files[0]]));
    const original=button.innerHTML;button.disabled=true;button.textContent='上传中…';
    const controls=[...document.querySelectorAll('#createMapModal input')];controls.forEach(input=>input.disabled=true);
    try{await create({name,size:(Object.values(uploadFiles).reduce((sum,file)=>sum+file.size,0)/1048576).toFixed(2)+' MB',uploadFiles,mapFormat:'SLAM-GRID-A'});closeCreateMapModal();document.getElementById('newMapName').value='';mapFileKinds.forEach(kind=>{const input=fileInput(kind);input.value='';handleMapFileSelect(input,kind);});showToast('已新增地图，可选择设备下发（原型演示）');}catch(error){showToast(error.message,'error');}finally{button.disabled=false;button.innerHTML=original;controls.forEach(input=>input.disabled=false);}
  };
})();
