/* Shared map files and device-specific configuration. No map version model. */
(function ensureRandomUUID() {
  try {
    var c = typeof crypto !== 'undefined' ? crypto : (typeof window !== 'undefined' ? window.crypto : null);
    if (c && typeof c.randomUUID === 'function') return;
    var polyfill = function randomUUID() {
      if (c && typeof c.getRandomValues === 'function') {
        var bytes = new Uint8Array(16);
        c.getRandomValues(bytes);
        bytes[6] = (bytes[6] & 0x0f) | 0x40;
        bytes[8] = (bytes[8] & 0x3f) | 0x80;
        var hex = Array.from(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
        return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
      }
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (ch) {
        var r = (Math.random() * 16) | 0;
        return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
      });
    };
    if (c) {
      try { c.randomUUID = polyfill; } catch (_) {
        try { Object.defineProperty(c, 'randomUUID', { value: polyfill, configurable: true }); } catch (__) {}
      }
    }
  } catch (_) {}
})();
(() => {
  const devices=[{id:'R001',name:'智能巡检机器人01',online:true},{id:'R002',name:'变电站巡检狗 #2',online:true},{id:'R003',name:'安防巡逻车 A3',online:false},{id:'R004',name:'通用机器人 04',online:true}];
  let db;const store={packages:[],bindings:[],devices};const busy=new Set();
  const mappingInProgress=['starting','mapping','stopping','uploading'];
  const mappingReplies={
    starting:{next:'mapping',error:'设备离线，启动建图失败'},
    stopping:{next:'pending-upload',error:'设备离线，建图中断'}
  };
  const mappingCommands=new Set(),mappingReplyTimers=new Set();
  const now=()=>new Date().toLocaleString('sv-SE'),clone=v=>structuredClone(v);
  function raster(){const width=560,height=360,pixels=new Uint8Array(width*height).fill(254);for(let y=24;y<336;y++)for(let x=24;x<536;x++){if(x<28||x>531||y<28||y>331||(x>278&&x<283&&y<240)||(y>170&&y<175&&x<200))pixels[y*width+x]=0;if(x>400&&x<490&&y>270&&y<315)pixels[y*width+x]=205;}return {width,height,maxValue:255,pixels};}
  function pgmFile(map,name){return new File([`P5\n${map.width} ${map.height}\n255\n`,map.pixels],name,{type:'application/octet-stream'});}
  function sampleFiles(map,stem){return {yaml:new File([`image: ${stem}.pgm\nresolution: 0.05\norigin: [0, 0, 0]\nnegate: 0\noccupied_thresh: 0.65\nfree_thresh: 0.196\n`],stem+'.yaml'),pgm:pgmFile(map,stem+'.pgm'),pcd:new File(['# .PCD v0.7\nVERSION 0.7\nFIELDS x y z\nSIZE 4 4 4\nTYPE F F F\nCOUNT 1 1 1\nWIDTH 4\nHEIGHT 1\nVIEWPOINT 0 0 0 1 0 0 0\nPOINTS 4\nDATA ascii\n0 0 0\n28 0 0\n28 18 0\n0 18 0\n'],stem+'.pcd')};}
  function txWrite(entries,deletes=[]){return new Promise((resolve,reject)=>{const names=[...new Set([...entries.map(e=>e[0]),...deletes.map(e=>e[0])])],tx=db.transaction(names,'readwrite');entries.forEach(([name,value])=>tx.objectStore(name).put(clone(value)));deletes.forEach(([name,id])=>tx.objectStore(name).delete(id));tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(new Error('保存失败'));});}
  function read(name){return new Promise((resolve,reject)=>{const req=db.transaction(name,'readonly').objectStore(name).getAll();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
  async function refresh(){[store.packages,store.bindings]=await Promise.all([read('packages'),read('bindings')]);window.dispatchEvent(new Event('map-resources-change'));}
  const getPackage=id=>store.packages.find(p=>p.id===id),getBinding=id=>store.bindings.find(b=>b.id===id),device=id=>devices.find(d=>d.id===id),packageBindings=id=>store.bindings.filter(b=>b.packageId===id);
  const tasks=b=>(b?.tasks||[]).map(t=>typeof t==='string'?{name:t,status:'pending'}:t),running=b=>tasks(b).filter(t=>t.status==='running'||t.status==='paused');
  const packageTasks=id=>packageBindings(id).flatMap(tasks).filter((t,i,a)=>a.findIndex(o=>o.name===t.name)===i),packageRunning=id=>packageBindings(id).flatMap(running);
  async function legacy(){try{if(!indexedDB.databases||!(await indexedDB.databases()).some(d=>d.name==='patrol-map-delivery-prototype-v1'))return [];return await new Promise(resolve=>{const req=indexedDB.open('patrol-map-delivery-prototype-v1');req.onerror=()=>resolve([]);req.onsuccess=()=>{const old=req.result;if(!old.objectStoreNames.contains('maps')){old.close();return resolve([]);}const q=old.transaction('maps').objectStore('maps').getAll();q.onsuccess=()=>{old.close();resolve(q.result.filter(p=>p.name&&!p.deleted&&p.mappingStatus==='completed'));};q.onerror=()=>{old.close();resolve([]);};};});}catch{return [];}}
  async function importPreviousSplit(){
    try{
      if(!indexedDB.databases||!(await indexedDB.databases()).some(d=>d.name==='patrol-map-resource-split-v1'))return false;
      const previous=await new Promise((resolve,reject)=>{
        const req=indexedDB.open('patrol-map-resource-split-v1');req.onerror=()=>reject(req.error);req.onsuccess=()=>{
          const old=req.result;if(!['packages','bindings','meta'].every(name=>old.objectStoreNames.contains(name))){old.close();return resolve(null);}
          const result={},tx=old.transaction(['packages','bindings','meta'],'readonly');for(const name of ['packages','bindings','meta']){const request=tx.objectStore(name).getAll();request.onsuccess=()=>result[name]=request.result;}
          tx.oncomplete=()=>{old.close();resolve(result);};tx.onerror=()=>{old.close();reject(tx.error);};
        };
      });
      if(!previous?.meta?.some(m=>m.id==='initialized'))return false;
      await txWrite(Object.entries(previous).flatMap(([name,items])=>items.map(item=>[name,item])));return true;
    }catch{return false;}
  }
  async function seed(){
    const old=await legacy(),packages=[];
    for(const [id,name,stem,oldId] of [['pkg-a','A区配电房完整地图包','area-a',1],['pkg-d','D区室外特巡地图包','area-d',4],['pkg-e','E区仓储巡检地图包','area-e',5]]){const previous=old.find(p=>p.id===oldId),map=previous?.repairRaster||raster();packages.push({id,name:previous?.name||name,raster:map,files:previous?.uploadFiles||sampleFiles(map,stem),resolution:.05,origin:[0,0,0],stamp:crypto.randomUUID(),time:previous?.time||'2026-10-26 09:00:00'});}
    for(const previous of old.filter(p=>![1,4,5].includes(p.id))){const map=previous.repairRaster||raster();packages.push({id:'legacy-'+previous.id,name:previous.name,raster:map,files:previous.uploadFiles||sampleFiles(map,'map-'+previous.id),resolution:.05,origin:[0,0,0],stamp:crypto.randomUUID(),time:previous.time||now()});}
    const bindings=[
      {id:'bind-a1',packageId:'pkg-a',deviceId:'R001',active:true,tasks:[{name:'A区配电房日常巡检',status:'pending'},{name:'A区配电房夜间巡逻',status:'pending'}],chargePoints:[{id:'charge-a1',name:'A1充电桩',x:130,y:270,heading:0}]},
      {id:'bind-a2',packageId:'pkg-a',deviceId:'R002',active:false,tasks:[],chargePoints:[]},
      {id:'bind-d3',packageId:'pkg-d',deviceId:'R003',source:'device',mappingStatus:'completed',active:true,tasks:[],chargePoints:[]},
      {id:'bind-e2',packageId:'pkg-e',deviceId:'R002',active:true,tasks:[{name:'E区仓储日常巡检',status:'running'},{name:'E区仓储夜间巡逻',status:'pending'}],chargePoints:[]},
      {id:'bind-d4',packageId:'pkg-d',deviceId:'R004',active:false,tasks:[],chargePoints:[]}
    ].map(b=>{const p=packages.find(p=>p.id===b.packageId);return {source:'upload',mappingStatus:null,...b,received:true,deliveredRaster:clone(p.raster),deliveredFiles:clone(p.files),mapStamp:p.stamp,resolution:p.resolution,origin:clone(p.origin),deliveryStatus:'success',time:'2026-10-26 09:00:00'};});
    await txWrite([...packages.map(p=>['packages',p]),...bindings.map(b=>['bindings',b]),['meta',{id:'initialized',value:true}]]);
  }
  async function migrate(){
    const meta=await read('meta');if(meta.some(m=>m.id==='simple-maps-20261026'))return;
    const packages=await read('packages'),bindings=await read('bindings');
    for(const p of packages){p.stamp||=crypto.randomUUID();delete p.version;}
    for(const b of bindings){const p=packages.find(p=>p.id===b.packageId);b.received??=Boolean(b.deliveredRaster);b.source||=b.id==='bind-d3'?'device':'upload';b.mappingStatus=b.source==='device'?(b.mappingStatus||'completed'):null;b.mapStamp||=p?.stamp;b.syncPending??=false;delete b.installedVersion;if(b.deliveryStatus==='sending'){b.deliveryStatus=b.autoSync?'waiting':'failed';b.deliveryError='上次下发未完成，请重试。';}}
    const entries=[...packages.map(p=>['packages',p]),...bindings.map(b=>['bindings',b])];
    for(const [id,name,deviceId,mappingStatus,mappingError] of [['demo-building','B区变压器建图','R004','mapping',''],['demo-unmapped','C区控制室建图','R001','unmapped',''],['demo-failed','F区室外道路建图','R003','failed','设备离线，建图中断']]){
      if(bindings.some(b=>b.id===id))continue;const packageId='draft-'+id,map=raster();entries.push(['packages',{id:packageId,name,mappingDraft:true,raster:map,files:sampleFiles(map,id),resolution:.05,origin:[0,0,0],stamp:crypto.randomUUID(),time:now()}],['bindings',{id,packageId,deviceId,source:'device',mappingStatus,mappingError,received:false,active:false,tasks:[],chargePoints:[],deliveryStatus:'pending',time:now()}]);
    }
    entries.push(['meta',{id:'simple-maps-20261026',value:true}]);await txWrite(entries);
  }
  async function migrateManualDispatch(){
    if((await read('meta')).some(m=>m.id==='manual-dispatch-20261027'))return;
    const records=await read('bindings');await txWrite([...records.map(b=>['bindings',{...b,autoSync:false,syncPending:false,deliveryStatus:['waiting','sending'].includes(b.deliveryStatus)?(b.received?'success':'pending'):b.deliveryStatus,deliveryError:['waiting','sending'].includes(b.deliveryStatus)?'':b.deliveryError}]),['meta',{id:'manual-dispatch-20261027',value:true}]]);
  }
  async function addPendingDispatchExample(){
    const marker='pending-dispatch-example-20261027';if((await read('meta')).some(m=>m.id===marker))return;
    const map=raster(),p={id:'demo-pending-dispatch-package',name:'G区办公楼地图包',raster:map,files:sampleFiles(map,'area-g'),resolution:.05,origin:[0,0,0],stamp:crypto.randomUUID(),time:now()};
    const b={id:'demo-pending-dispatch-binding',packageId:p.id,deviceId:'R001',source:'upload',mappingStatus:null,received:true,deliveredRaster:clone(map),deliveredFiles:clone(p.files),mapStamp:p.stamp,resolution:p.resolution,origin:clone(p.origin),active:false,tasks:[{name:'G区办公楼日常巡检',status:'pending'},{name:'G区办公楼夜间巡逻',status:'pending'}],chargePoints:[],deliveryStatus:'success',time:now()};
    await txWrite([['packages',p],['bindings',b],['meta',{id:marker,value:true}]]);
  }
  async function addFailedUploadExample(){
    const marker='failed-mapping-upload-example';
    if((await read('meta')).some(item=>item.id===marker))return;
    const map=raster(),time=now();
    const p={id:'demo-failed-upload-package',name:'H区巡检通道地图',mappingDraft:true,raster:map,
      files:sampleFiles(map,'area-h'),resolution:.05,origin:[0,0,0],stamp:crypto.randomUUID(),time};
    const b={id:'demo-failed-mapping-upload',packageId:p.id,deviceId:'R001',source:'device',
      mappingStatus:'upload-failed',mappingError:'上传中断',uploadedSlices:3,totalSlices:9,
      received:false,active:false,tasks:[],chargePoints:[],deliveryStatus:'pending',time};
    await txWrite([['packages',p],['bindings',b],['meta',{id:marker,value:true}]]);
  }
  async function migrateFailedUploads(){
    const bindings=await read('bindings');
    const entries=bindings.filter(b=>b.source==='device'&&b.mappingStatus==='failed'&&b.uploadFailed)
      .map(binding=>{
        const next={...binding,mappingStatus:'upload-failed'};
        delete next.uploadFailed;
        if(next.mappingError==='上传失败')next.mappingError='';
        return ['bindings',next];
      });
    if(entries.length)await txWrite(entries);
  }
  const ready=new Promise((resolve,reject)=>{const req=indexedDB.open('patrol-map-resource-device-bound-20261026',1);req.onupgradeneeded=()=>{for(const name of ['packages','bindings','meta'])req.result.createObjectStore(name,{keyPath:'id'});};req.onerror=()=>reject(new Error('浏览器存储不可用，请允许本站点使用本地存储。'));req.onsuccess=async()=>{try{db=req.result;if(!(await read('meta')).length&&!(await importPreviousSplit()))await seed();await migrate();await migrateManualDispatch();await addPendingDispatchExample();await addFailedUploadExample();await migrateFailedUploads();await separateDeviceMaps();const interrupted=(await read('bindings')).filter(b=>b.deliveryStatus==='sending');if(interrupted.length)await txWrite(interrupted.map(b=>['bindings',{...b,deliveryStatus:'failed',deliveryError:'上次下发未完成，请重试。'}]));const unordered=(await read('bindings')).filter(b=>!b.orderTime);if(unordered.length)await txWrite(unordered.map(b=>['bindings',{...b,orderTime:b.time||now()}]));await refresh();resolve();store.bindings.forEach(scheduleMappingReply);resumeMappingUploads();}catch(e){reject(e);}};});
  async function addPackage(data){if(store.packages.some(p=>isLibraryPackage(p)&&p.name===data.name))throw new Error('地图包名称已存在，请更换名称。');const p={...data,id:crypto.randomUUID(),stamp:crypto.randomUUID(),time:now()};await txWrite([['packages',p]]);await refresh();return p;}
  async function saveRaster(id,map){
    const p=getPackage(id);if(!p)throw new Error('地图包不存在。');
    if(!map||!(map.pixels instanceof Uint8Array)||map.pixels.length!==map.width*map.height||map.width!==p.raster.width||map.height!==p.raster.height)throw new Error('地图数据或尺寸不正确。');
    const next={...p,raster:clone(map),files:{...p.files,pgm:pgmFile(map,p.files.pgm.name)},stamp:crypto.randomUUID(),time:now()};
    await txWrite([['packages',next]]);await refresh();return next;
  }
  const getBindingMap = b => {
    const map = getPackage(b?.packageId) || b?.mapInfo;
    return map && b.name ? {...map,name:b.name} : map;
  };
  const isLibraryPackage = p => Boolean(p && !p.mappingDraft && !p.deviceOnly);
  function validateMapName(value) {
    const name = value.trim();
    if (!name || name.length > 80) throw new Error('请输入 1–80 个字符的名称。');
    return name;
  }
  async function renamePackage(id,value) {
    const p = getPackage(id),name = validateMapName(value);
    if (!isLibraryPackage(p)) throw new Error('地图包不存在。');
    if (p.name === name) return;
    if (store.packages.some(other => other.id !== id && isLibraryPackage(other) && other.name === name)) {
      throw new Error('地图包名称已存在，请更换名称。');
    }
    const links = packageBindings(id);
    if ([...deliveries.values()].includes(id) || links.some(b => busy.has(b.id) || b.deliveryStatus === 'sending')) throw new Error('地图包正在下发，请稍后修改名称。');
    const snapshots = links.filter(b => !b.name).map(b => ['bindings',{...b,name:p.name}]);
    await txWrite([['packages',{...p,name,time:now()}],...snapshots]);
    await refresh();
  }
  async function renameDeviceMap(id,value) {
    const b = getBinding(id),name = validateMapName(value);
    if (!b) throw new Error('设备地图记录不存在。');
    if (busy.has(id) || mappingInProgress.includes(b.mappingStatus)) throw new Error('地图正在处理，请稍后修改名称。');
    if (getBindingMap(b)?.name === name) return;
    if (store.bindings.some(other => other.id !== id && other.deviceId === b.deviceId && getBindingMap(other)?.name === name)) {
      throw new Error('该设备已有同名地图。');
    }
    await txWrite([['bindings',{...b,name,time:now()}]]);
    await refresh();
  }
  async function separateDeviceMaps() {
    const marker = 'device-maps-separated';
    if ((await read('meta')).some(item => item.id === marker)) return;
    const bindings = await read('bindings');
    const packages = await read('packages');
    const entries = [];
    for (const p of packages) {
      const linked = bindings.filter(b => b.packageId === p.id);
      if (!linked.length || !linked.every(b => b.source === 'device')) continue;
      entries.push(['packages', {...p, deviceOnly:true, files:{pgm:p.files.pgm}}]);
    }
    for (const b of bindings.filter(b => b.source === 'device' && b.deliveredFiles)) {
      entries.push(['bindings', {...b, deliveredFiles:{pgm:b.deliveredFiles.pgm}}]);
    }
    await txWrite([...entries, ['meta', {id:marker, value:true}]]);
  }
  async function removePackage(id) {
    const p = getPackage(id);
    if (!isLibraryPackage(p)) throw new Error('地图包不存在。');
    const links = packageBindings(id);
    if ([...deliveries.values()].includes(id) || links.some(b => busy.has(b.id) || b.deliveryStatus === 'sending')) throw new Error('地图包正在下发，请稍后删除。');
    const entries = links.map(b => ['bindings', {...b, packageId:null,
      mapInfo:{name:p.name, resolution:b.resolution??p.resolution, origin:b.origin??p.origin, raster:b.deliveredRaster}
    }]);
    await txWrite(entries, [['packages',id]]);
    await refresh();
  }
  async function saveDeviceRaster(id,map,file) {
    const b = getBinding(id);
    const current = b?.deliveredRaster;
    if (!b?.received || !current) throw new Error('请先完成地图上传或下发。');
    if (!device(b.deviceId)?.online) throw new Error('设备离线，无法修改设备地图。');
    if (busy.has(id)) throw new Error('地图正在下发，请稍后修改。');
    if (blockingReason(b)) throw new Error(blockingReason(b));
    if (!map || !(map.pixels instanceof Uint8Array) || map.width !== current.width ||
        map.height !== current.height || map.pixels.length !== map.width * map.height) {
      throw new Error('PGM 尺寸须与当前设备地图一致。');
    }
    const name = b.deliveredFiles?.pgm?.name || 'device-map.pgm';
    const pgm = file ? new File([file], name, {type:file.type}) : pgmFile(map,name);
    await txWrite([['bindings', {...b, deliveredRaster:clone(map), deliveredFiles:{...b.deliveredFiles,pgm}, time:now()}]]);
    await refresh();
  }
  function importDeviceMapReason(id) {
    const b = getBinding(id);
    if (!b) return '设备地图记录不存在';
    if (b.source === 'upload') return '此地图由地图包管理下发';
    if (isLibraryPackage(getPackage(b.packageId)) || store.packages.some(p => isLibraryPackage(p) && p.sourceBindingId === id)) {
      return '此地图已添加到地图包管理';
    }
    if (b.mappingStatus !== 'completed' || !b.deliveredFiles?.pgm) return '请先完成设备建图和 PGM 上传';
    if (!device(b.deviceId)?.online) return '设备离线';
    return '';
  }
  async function importDeviceMap(id,name) {
    const reason = importDeviceMapReason(id);
    if (reason) throw new Error(reason);
    await new Promise(resolve => setTimeout(resolve,900));
    const updatedReason = importDeviceMapReason(id);
    if (updatedReason) throw new Error(updatedReason);
    const b = getBinding(id);
    const pgm = b.deliveredFiles.pgm;
    const raster = b.deliveredRaster;
    const resolution = b.resolution ?? getBindingMap(b).resolution;
    const origin = b.origin ?? getBindingMap(b).origin;
    // Prototype: simulate the PCD and YAML returned by the online device.
    const {pcd} = sampleFiles(raster,pgm.name.replace(/\.pgm$/i,''));
    const yaml = new File([`image: ${pgm.name}
resolution: ${resolution}
origin: [${origin.join(', ')}]
`],pgm.name.replace(/\.pgm$/i,'.yaml'));
    return addPackage({name,files:{pgm,pcd,yaml},raster,resolution,origin,sourceBindingId:id});
  }
  function mapInUse(b){return running(b).length>0||Boolean(b?.active&&deviceRunning(b.deviceId).length);}
  function blockingReason(b){return mapInUse(b)?'当前地图正被运行中或暂停中的任务使用，请在任务结束后操作。':'';}
  const deviceRunning=deviceId=>store.bindings.filter(b=>b.deviceId===deviceId).flatMap(running);
  const deliveries=new Map();

  function deliveryTarget(packageId,deviceId){
    const copies=store.bindings.filter(b=>b.packageId===packageId&&b.deviceId===deviceId&&b.source==='upload'&&b.received);
    return copies.find(b=>b.active)||copies.sort((a,b)=>String(b.time).localeCompare(String(a.time)))[0];
  }

  function overwriteReason(p,b){
    if(!b)return '';
    if(mapInUse(b))return '该地图正被运行中或暂停中的任务使用，请在任务结束后再覆盖';
    const map=b.deliveredRaster;
    if(!p.files?.pgm||!b.deliveredFiles?.pgm||!map||
       p.raster?.width!==map.width||p.raster?.height!==map.height||
       p.resolution!==b.resolution||JSON.stringify(p.origin)!==JSON.stringify(b.origin)){
      return '地图参数不一致，无法仅覆盖 PGM';
    }
    return '';
  }

  function deliveryReason(packageId,deviceId){
    const d=device(deviceId),p=getPackage(packageId);
    if(!d||!isLibraryPackage(p))return '设备或地图包不存在。';
    if(!d.online)return '设备离线';
    if(deliveries.has(deviceId))return '设备正在接收地图';
    return overwriteReason(p,deliveryTarget(packageId,deviceId));
  }

  function firstDeliveryName(p,deviceId){
    const names=new Set(store.bindings.filter(b=>b.deviceId===deviceId).map(b=>getBindingMap(b)?.name));
    if(!names.has(p.name))return p.name;
    for(let n=2;;n++){
      const suffix=`（${n}）`;
      const name=p.name.slice(0,80-suffix.length)+suffix;
      if(!names.has(name))return name;
    }
  }

  async function dispatchMapPackage(packageId,deviceId){
    const reason=deliveryReason(packageId,deviceId);
    if(reason)throw new Error(reason);
    const p=getPackage(packageId);
    const existing=deliveryTarget(packageId,deviceId);
    const retry=store.bindings.find(b=>b.packageId===packageId&&b.deviceId===deviceId&&!b.received&&!b.active&&!tasks(b).length);
    const b=existing||retry||{
      id:crypto.randomUUID(),packageId,deviceId,name:firstDeliveryName(p,deviceId),
      source:'upload',mappingStatus:null,received:false,active:false,tasks:[],chargePoints:[]
    };
    deliveries.set(deviceId,packageId);
    busy.add(b.id);
    try{
      if(!existing){
        await txWrite([['bindings',{...b,deliveryStatus:'sending',deliveryError:'',time:now()}]]);
        await refresh();
      }
      await new Promise(resolve=>setTimeout(resolve,1200));
      const current=getBinding(b.id);
      if(!current)throw new Error('设备地图记录不存在。');
      const failure=!device(deviceId)?.online?'设备离线，请重新下发。':overwriteReason(p,existing?current:null);
      if(failure){
        if(!existing){
          await txWrite([['bindings',{...current,deliveryStatus:'failed',deliveryError:failure,time:now()}]]);
          await refresh();
        }
        throw new Error(failure);
      }
      const updated=existing
        // Keep the PGM filename referenced by the installed YAML.
        ? {deliveredFiles:{...current.deliveredFiles,pgm:new File([p.files.pgm],current.deliveredFiles.pgm.name,{type:p.files.pgm.type})}}
        : {active:false,deliveredFiles:clone(p.files),resolution:p.resolution,origin:clone(p.origin)};
      await txWrite([['bindings',{...current,...updated,received:true,deliveredRaster:clone(p.raster),
        mapStamp:p.stamp,deliveryStatus:'success',deliveryError:'',time:now()}]]);
      await refresh();
      return {overwritten:Boolean(existing)};
    }finally{
      busy.delete(b.id);
      deliveries.delete(deviceId);
      window.dispatchEvent(new Event('map-resources-change'));
    }
  }
  function activationReason(b){
    if(!b)return '设备地图不存在';if(b.active)return '当前地图已激活';if(!device(b.deviceId).online)return '设备离线';
    const current=store.bindings.find(other=>other.deviceId===b.deviceId&&other.active);
    if(current&&running(current).length)return `当前激活地图“${getBindingMap(current)?.name||'当前地图'}”有任务正在执行，请等待任务结束后再切换激活。`;
    if(b.deliveryStatus!=='success'||!b.received)return '请先完成地图下发';if(busy.has(b.id))return '地图正在下发';
    if(deviceRunning(b.deviceId).length)return '设备有关联任务正在执行，请等待任务结束后再切换激活。';return '';
  }
  async function activate(id){const b=getBinding(id),reason=activationReason(b);if(reason)throw new Error(reason);await txWrite(store.bindings.filter(other=>other.deviceId===b.deviceId).map(other=>['bindings',{...other,active:other.id===id,time:other.id===id?now():other.time}]));await refresh();}
  async function savePoints(id,chargePoints){const b=getBinding(id);if(!b)throw new Error('设备地图记录不存在。');if(blockingReason(b))throw new Error(blockingReason(b));if(busy.has(id))throw new Error('地图正在同步，请稍后保存配置。');if(!b.received)throw new Error('请先完成建图或下发地图，再配置点位。');await txWrite([['bindings',{...b,chargePoints:clone(chargePoints),time:now()}]]);await refresh();}
  async function createMapping(name,deviceId,mappingSize){if(!name.trim()||!device(deviceId))throw new Error('请输入地图名称并选择设备。');if(!['small','medium','large'].includes(mappingSize))throw new Error('请选择建图大小。');if(store.bindings.some(b=>b.deviceId===deviceId&&getBindingMap(b)?.name===name.trim()))throw new Error('该设备已有同名地图。');const map=raster(),packageId=crypto.randomUUID(),p={id:packageId,name:name.trim(),mappingDraft:true,deviceOnly:true,raster:map,files:{pgm:pgmFile(map,'map-'+Date.now()+'.pgm')},resolution:.05,origin:[0,0,0],stamp:crypto.randomUUID(),time:now()},b={id:crypto.randomUUID(),packageId,deviceId,mappingSize,orderTime:now(),source:'device',mappingStatus:'unmapped',received:false,active:false,tasks:[],chargePoints:[],deliveryStatus:'pending',time:now()};await txWrite([['packages',p],['bindings',b]]);await refresh();return b;}
  async function startMapping(id){
    const b=getBinding(id);
    if(!b||b.source!=='device'||!['unmapped','failed'].includes(b.mappingStatus))throw new Error('当前记录无法启动建图。');
    if(!device(b.deviceId).online)throw new Error('设备离线，无法启动建图。');
    if(store.bindings.some(other=>other.deviceId===b.deviceId&&(running(other).length||mappingInProgress.includes(other.mappingStatus))))throw new Error('设备正在执行任务或建图，请稍后操作。');
    await sendMappingCommand(b,'starting');
  }
  async function sendMappingCommand(b,status){
    if(mappingCommands.has(b.deviceId))throw new Error('建图指令正在发送，请稍候。');
    mappingCommands.add(b.deviceId);
    try{
      const replyAt=Date.now()+1800;
      await txWrite([['bindings',{...b,mappingStatus:status,mappingReplyAt:replyAt,mappingError:'',time:now()}]]);
      await refresh();
      scheduleMappingReply(getBinding(b.id));
    }finally{
      mappingCommands.delete(b.deviceId);
    }
  }
  // The prototype simulates device acknowledgements and resumes pending replies after reload.
  function scheduleMappingReply(b){
    if(!b||!mappingReplies[b.mappingStatus]||mappingReplyTimers.has(b.id))return;
    const {id,mappingStatus,mappingReplyAt}=b;
    mappingReplyTimers.add(id);
    setTimeout(async()=>{
      try{
        const current=getBinding(id);
        if(current?.mappingStatus!==mappingStatus||current.mappingReplyAt!==mappingReplyAt)return;
        const next={...current,time:now()};
        delete next.mappingReplyAt;
        const reply=mappingReplies[mappingStatus];
        next.mappingStatus=device(current.deviceId).online?reply.next:'failed';
        next.mappingError=next.mappingStatus==='failed'?reply.error:'';
        await txWrite([['bindings',next]]);
        await refresh();
      }catch(error){
        console.error(error);
      }finally{
        mappingReplyTimers.delete(id);
      }
    },Math.max(0,(mappingReplyAt||Date.now())-Date.now()));
  }
  // Prototype upload simulation: persist the slice count and resume after refresh.
  const mappingUploads=new Set();
  function resumeMappingUploads(){for(const b of store.bindings.filter(b=>b.mappingStatus==='uploading'))void uploadMappingSlices(b.id).catch(console.error);}
  async function uploadMappingSlices(id){
    if(mappingUploads.has(id))return;mappingUploads.add(id);
    try{
      while(getBinding(id)?.mappingStatus==='uploading'){
        await new Promise(resolve=>setTimeout(resolve,1100));
        const b=getBinding(id),p=getPackage(b?.packageId);if(!b||b.mappingStatus!=='uploading')return;
        if(!device(b.deviceId).online){
          await txWrite([['bindings',{...b,mappingStatus:'upload-failed',mappingError:'设备离线，上传中断',time:now()}]]);
          await refresh();
          return;
        }
        const uploadedSlices=Math.min(b.totalSlices,(b.uploadedSlices||0)+1);
        if(uploadedSlices<b.totalSlices){await txWrite([['bindings',{...b,uploadedSlices}]]);}
        else{await txWrite([['packages',{...p,mappingDraft:false,deviceOnly:true,files:{pgm:p.files.pgm},time:now()}],['bindings',{...b,uploadedSlices,mappingStatus:'completed',mappingError:'',received:true,deliveredRaster:clone(p.raster),deliveredFiles:{pgm:clone(p.files.pgm)},mapStamp:p.stamp,resolution:p.resolution,origin:clone(p.origin),deliveryStatus:'success',time:now()}]]);}
        await refresh();
      }
    }finally{mappingUploads.delete(id);}
  }
  async function finishMapping(id){
    const b=getBinding(id);if(!b||b.mappingStatus!=='mapping')throw new Error('当前记录未在建图。');
    if(!device(b.deviceId).online){await txWrite([['bindings',{...b,mappingStatus:'failed',mappingError:'设备离线，建图中断',time:now()}]]);await refresh();throw new Error('设备离线，建图失败。');}
    await sendMappingCommand(b,'stopping');
  }
  async function startMappingUpload(id){
    const b=getBinding(id);
    if(!b||b.source!=='device'||!['pending-upload','upload-failed'].includes(b.mappingStatus)||mappingUploads.has(id))throw new Error('当前记录无法上传地图。');
    if(!device(b.deviceId).online)throw new Error('设备离线，无法上传地图。');
    await txWrite([['bindings',{...b,mappingStatus:'uploading',uploadedSlices:0,totalSlices:b.totalSlices||9,mappingError:'',time:now()}]]);await refresh();
    void uploadMappingSlices(id).catch(console.error);
  }
  function deletionReason(b){
    if(!b)return '设备地图不存在。';if(!device(b.deviceId)?.online)return '设备离线，无法删除设备地图。';if(b.active)return '当前地图已激活，请先激活设备的其他地图后再删除。';
    if(tasks(b).length)return '该地图有关联任务，请先解除任务关联后再删除。';
    if(busy.has(b.id)||b.deliveryStatus==='sending'||mappingInProgress.includes(b.mappingStatus))return '地图正在建图、下发或同步，请等待完成后再删除。';
    return '';
  }
  async function deleteDeviceMap(id){
    const b=getBinding(id);const reason=deletionReason(b);if(reason)throw new Error(reason);
    await txWrite([],[['bindings',id],...((getPackage(b.packageId)?.mappingDraft||getPackage(b.packageId)?.deviceOnly)&&packageBindings(b.packageId).length===1?[['packages',b.packageId]]:[])]);await refresh();
  }
  function localizationFor(b){
    if(b?.localization)return clone(b.localization);const map=b?.deliveredRaster||getBindingMap(b)?.raster;
    return {status:b?.id==='bind-e2'?'failed':'success',point:map?{x:map.width*.34,y:map.height*.72}:null,heading:0};
  }
  const relocating=new Set();
  async function relocate(id,pose){
    const b=getBinding(id),d=device(b?.deviceId),map=b?.deliveredRaster;
    if(!b?.active||!d?.online||!b.received)throw new Error('仅在线设备当前激活的地图可重定位。');
    if(busy.has(id)||relocating.has(id))throw new Error('地图正在处理，请稍后重定位。');
    const x=Math.floor(pose?.x),y=Math.floor(pose?.y);
    if(!map||x<0||y<0||x>=map.width||y>=map.height||!Number.isFinite(pose?.x)||!Number.isFinite(pose?.y)||!Number.isFinite(pose?.heading)||map.pixels[y*map.width+x]<=230)throw new Error('请选择地图内的可通行位置，并确定朝向。');
    relocating.add(id);
    try{
      await new Promise(resolve=>setTimeout(resolve,900));const current=getBinding(id);
      const success=Boolean(current?.active&&d.online&&!d.localizationFailure&&current.mapStamp===b.mapStamp);
      const localization={status:success?'success':'failed',point:success?{x:pose.x,y:pose.y}:localizationFor(current||b).point,heading:success?((pose.heading%360)+360)%360:localizationFor(current||b).heading,time:new Date().toISOString()};
      if(current){await txWrite([['bindings',{...current,localization}]]);await refresh();}return localization;
    }finally{relocating.delete(id);}
  }
  Object.assign(store,{ready,refresh,getPackage,getBindingMap,isLibraryPackage,renamePackage,renameDeviceMap,saveDeviceRaster,importDeviceMapReason,importDeviceMap,getBinding,device,packageBindings,tasks,running,packageTasks,packageRunning,addPackage,saveRaster,removePackage,dispatchMapPackage,activationReason,activate,savePoints,blockingReason,busy,pgmFile,deviceRunning,deliveryReason,createMapping,startMapping,finishMapping,startMappingUpload,deletionReason,deleteDeviceMap,localizationFor,relocate,relocating,deliveryTarget});window.MapResourceStore=store;
})();
