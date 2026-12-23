/* Device details consume received device-map records, not the package master. */
(() => {
  const S=MapResourceStore;
  const images=new Map();
  function preview(map,key){
    if(!map)return null;if(images.has(key))return images.get(key);
    const canvas=document.createElement('canvas');canvas.width=map.width;canvas.height=map.height;const ctx=canvas.getContext('2d'),image=ctx.createImageData(map.width,map.height);
    for(let i=0;i<map.pixels.length;i++){image.data[i*4]=image.data[i*4+1]=image.data[i*4+2]=map.pixels[i];image.data[i*4+3]=255;}ctx.putImageData(image,0,0);const url=canvas.toDataURL();images.set(key,url);return url;
  }
  function sync(){
    for(const bot of robotsData){
      const deviceId='R'+String(bot.id).padStart(3,'0'),records=S.bindings.filter(b=>b.deviceId===deviceId&&b.received),previous=bot.activeMapId;
      bot.maps=records.map(b=>{const p=S.getBindingMap(b);return {id:b.id,name:p?.name||'设备地图',status:'synced',size:((b.deliveredRaster?.pixels.length||0)/1024).toFixed(1)+' KB',chargers:(b.chargePoints||[]).length,rawRaster:b.deliveredRaster,previewUrl:preview(b.deliveredRaster,b.id+':'+(b.mapStamp||b.time))};});
      bot.activeMapId=records.find(b=>b.active)?.id||null;
      bot.currentTask=records.flatMap(S.running).map(t=>t.name).join('、')||'空闲中';
      if(previous!==bot.activeMapId)bot.localization=null;
      const active=records.find(record=>record.active);
      if(active?.localization&&bot._mapLocalizationTime!==active.localization.time){const pose=active.localization,raster=active.deliveredRaster;bot.localization={status:pose.status,mapId:active.id,point:pose.point?{x:pose.point.x/raster.width*560,y:pose.point.y/raster.height*360}:null,angle:(pose.heading-90)*Math.PI/180};bot._mapLocalizationTime=pose.time;}
      if(!hasCharger(bot))bot.autoRecharge=false;
    }
    if(typeof currentView!=='undefined'){if(currentView==='list')renderTable();else renderGrid();}
    const edit=document.getElementById('editModal');if(edit&&!edit.classList.contains('hidden')){const bot=robotsData.find(b=>b.id===Number(document.getElementById('editRobotId').value));if(bot)DeviceMapPanel.render(bot);}
  }
  window.setActiveMap=async(botId,mapId)=>{
    try{await S.ready;await S.activate(mapId);deviceTypeNotice('已激活地图：'+S.getBindingMap(S.getBinding(mapId)).name);}catch(e){deviceTypeNotice(e.message);}
  };
  window.addEventListener('map-resources-change',sync);
  window.addEventListener('focus',()=>{if(S.refresh)S.refresh().catch(()=>{});});
  S.ready.then(sync).catch(e=>deviceTypeNotice(e.message));
})();
