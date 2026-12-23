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
  'use strict';
  if(parent!==window)document.body.classList.add('embedded');
  const {RasterEditor, encodePgm} = MapRasterCore;
  const $ = id => document.getElementById(id);
  const canvas=$('canvas'), viewport=$('viewport'), ctx=canvas.getContext('2d');
  const raster=document.createElement('canvas'), rasterCtx=raster.getContext('2d');
  const names={pan:'移动',erase:'擦除',line:'直线',brush:'自由线',polygon:'多边形'};
  const icons={pan:'hand',erase:'erase',line:'line',brush:'pen',polygon:'polygon'};
  let editor, original, regions=[], selected=null, draft=[], gesture=null, hover=null;
  let fitted=true;
  let tool='pan', scale=1, offset={x:0,y:0}, space=false, frame=0, timer;
  const packageMode=new URLSearchParams(location.search).get('ui')==='package';
  const deviceMap = new URLSearchParams(location.search).get('scope') === 'device';
  if(packageMode){$('save').lastChild.textContent='保存到平台';document.querySelector('.local-note').textContent=deviceMap?'修图保存后更新当前设备地图的 PGM。':'修图保存后更新平台地图包。';}
  let name=new URLSearchParams(location.search).get('name')||'一楼 · 地图修图预览';
  let history=[], future=[], revision=0, nextRevision=0, savedRevision=0, saving=false, pendingSave=null;
  let composed, image, newRegionType='free';
  const clone=value=>structuredClone(value);
  const selectedRegion=()=>regions.find(r=>r.id===selected);
  const value=(id,fallback)=>{const e=$(id),n=e.value===''?fallback:Number(e.value);return Math.max(Number(e.min),Math.min(Number(e.max),Math.round(Number.isFinite(n)?n:fallback)));};
  const screen=e=>{const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};};
  const mapPoint=p=>({x:(p.x-offset.x)/scale,y:(p.y-offset.y)/scale});
  const inside=p=>p.x>=0&&p.y>=0&&p.x<editor.map.width&&p.y<editor.map.height;
  const clamp=p=>({x:Math.max(0,Math.min(editor.map.width-.001,p.x)),y:Math.max(0,Math.min(editor.map.height-.001,p.y))});
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function notify(text){clearTimeout(timer);$('toast').textContent=text;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,4000);}
  function update(){
    const incomplete=draft.length>0, dirty=revision!==savedRevision||incomplete||Boolean(gesture&&!gesture.pan);
    $('undo').disabled=!history.length&&!incomplete;$('redo').disabled=!future.length||incomplete;
    $('save').disabled=revision===savedRevision||incomplete||saving;
    $('exportPgm').disabled=$('exportPng').disabled=incomplete;
    $('status').classList.toggle('dirty',dirty);
    $('status').querySelector('span').textContent=saving?'正在保存…':incomplete?'多边形尚未闭合':dirty?'有未保存修改':'无未保存修改';
    $('dimensions').textContent=`${editor.map.width} × ${editor.map.height} px`;
    $('zoom').textContent=`${Math.round(scale*100)}%`;
    $('finishPolygon').hidden=!incomplete;$('finishPolygon').disabled=draft.length<3;
    $('cancelPolygon').hidden=!incomplete;
    $('continuePolygon').hidden=!selectedRegion();
    $('polygonType').disabled=false;$('polygonType').hidden=Boolean(selectedRegion());
    $('polygonType').value=selectedRegion()?.type||newRegionType;
    $('toolLabel').textContent=tool==='polygon'?(selectedRegion()?'编辑区域 · '+selectedRegion().name:incomplete?`多边形 · 已添加 ${draft.length} 个顶点`:'多边形 · 点击地图绘制'):names[tool];
    parent.postMessage({type:'patrol-repair:dirty',dirty,saving,statusText:$('status').querySelector('span').textContent},'*');cursor();
  }
  // Tile patches keep raster strokes and region operations in one bounded history.
  function record(beforeRegions=regions){
    const patches=[...editor.pending.values()].map(p=>({...p,after:editor.copy(p)}));editor.pending.clear();
    const before=clone(beforeRegions), after=clone(regions);
    if(!patches.length&&JSON.stringify(before)===JSON.stringify(after))return;
    const bytes=patches.reduce((n,p)=>n+p.before.length+p.after.length,0)+JSON.stringify([before,after]).length*2;
    history.push({patches,before,after,from:revision,to:++nextRevision,bytes});future=[];revision=nextRevision;
    let total=history.reduce((n,a)=>n+a.bytes,0);
    while(history.length>1&&(total>32*1024*1024||history.length>80))total-=history.shift().bytes;
  }
  function regionAction(action){const before=clone(regions);action();record(before);renderRegions();refresh();}
  function polygonValid(points){
    if(points.length<3)return false;
    let area=0;for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];if(distance(a,b)<.1)return false;area+=a.x*b.y-b.x*a.y;}
    if(Math.abs(area)<1)return false;
    const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    const on=(a,b,c)=>Math.abs(cross(a,b,c))<1e-7&&c.x>=Math.min(a.x,b.x)-1e-7&&c.x<=Math.max(a.x,b.x)+1e-7&&c.y>=Math.min(a.y,b.y)-1e-7&&c.y<=Math.max(a.y,b.y)+1e-7;
    const intersects=(a,b,c,d)=>cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);
    for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
      if(j===i+1||i===0&&j===points.length-1)continue;
      if(intersects(points[i],points[(i+1)%points.length],points[j],points[(j+1)%points.length]))return false;
    }
    return true;
  }
  function fillPolygon(pixels,points,gray){
    // Pixel-center scan conversion, without antialiasing or intermediate grays.
    const w=editor.map.width,h=editor.map.height;
    const top=Math.max(0,Math.floor(Math.min(...points.map(p=>p.y))));
    const bottom=Math.min(h-1,Math.ceil(Math.max(...points.map(p=>p.y))));
    for(let y=top;y<=bottom;y++){
      const scan=y+.5,xs=[];
      for(let i=0,j=points.length-1;i<points.length;j=i++){
        const a=points[j],b=points[i];
        if((a.y>scan)!==(b.y>scan))xs.push(a.x+(scan-a.y)*(b.x-a.x)/(b.y-a.y));
      }
      xs.sort((a,b)=>a-b);
      for(let k=0;k+1<xs.length;k+=2){const start=Math.max(0,Math.ceil(xs[k]-.5)),end=Math.min(w,Math.ceil(xs[k+1]-.5));if(end>start)pixels.fill(gray,y*w+start,y*w+end);}
    }
  }
  function refresh(){
    composed=editor.map.pixels.slice();
    for(const region of regions)fillPolygon(composed,region.points,region.type==='free'?255:0);
    for(let i=0;i<composed.length;i++){const g=Math.round(composed[i]*255/editor.map.maxValue);image.data[i*4]=image.data[i*4+1]=image.data[i*4+2]=g;image.data[i*4+3]=255;}
    rasterCtx.putImageData(image,0,0);update();schedule();
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(draw);}
  function outline(points,color,closed,handles=false){
    if(!points.length)return;ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=1.5/scale;ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);for(const p of points.slice(1))ctx.lineTo(p.x,p.y);if(closed)ctx.closePath();ctx.stroke();
    if(handles)for(const [i,p] of points.entries()){ctx.beginPath();ctx.arc(p.x,p.y,(i===0&&!closed?5:4)/scale,0,Math.PI*2);ctx.fillStyle='white';ctx.fill();ctx.stroke();}
  }
  function draw(){
    frame=0;const w=viewport.clientWidth,h=viewport.clientHeight,dpr=devicePixelRatio||1;
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);ctx.save();ctx.translate(offset.x,offset.y);ctx.scale(scale,scale);ctx.imageSmoothingEnabled=false;ctx.drawImage(raster,0,0);
    for(const r of regions)outline(r.points,r.id===selected?'#165dff':r.type==='free'?'#16833e':'#d92d20',true,r.id===selected);
    if(draft.length){outline(draft,'#165dff',false,true);if(hover){const p=clamp(mapPoint(hover));ctx.setLineDash([5/scale,4/scale]);outline([draft.at(-1),p,draft[0]],'#165dff',false);ctx.setLineDash([]);}}
    if(gesture&&!gesture.pan&&gesture.kind==='stroke'&&tool==='line'){const g=gesture.value*255/editor.map.maxValue;ctx.strokeStyle=`rgb(${g},${g},${g})`;ctx.lineWidth=gesture.width;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(gesture.start.x,gesture.start.y);ctx.lineTo(gesture.current.x,gesture.current.y);ctx.stroke();}
    ctx.restore();
  }
  function fit(){fitted=true;scale=Math.min(viewport.clientWidth/editor.map.width,viewport.clientHeight/editor.map.height)*.9;offset={x:(viewport.clientWidth-editor.map.width*scale)/2,y:(viewport.clientHeight-editor.map.height*scale)/2};update();schedule();}
  function cursor(){
    const diameter=value('eraseSize',8)*scale;
    $('range').hidden=!(hover&&tool==='erase'&&!space&&!gesture?.pan);
    if(!$('range').hidden)Object.assign($('range').style,{left:hover.x+'px',top:hover.y+'px',width:diameter+'px',height:diameter+'px'});
    canvas.style.cursor=gesture?.pan?'grabbing':tool==='pan'||space?'grab':'crosshair';
  }
  function setTool(next){
    if(draft.length&&next!==tool){notify('请先完成或取消当前多边形');return false;}
    finish(null,true);tool=next;selected=null;
    for(const b of document.querySelectorAll('[data-tool]')){b.classList.toggle('selected',b.dataset.tool===tool);b.setAttribute('aria-pressed',String(b.dataset.tool===tool));}
    $('settings').hidden=tool==='pan';$('eraseCard').hidden=tool!=='erase';$('drawCard').hidden=tool!=='line'&&tool!=='brush';$('polygonCard').hidden=tool!=='polygon';
    $('toolLabel').textContent=names[tool];$('toolIcon').setAttribute('href','#i-'+icons[tool]);renderRegions();update();schedule();return true;
  }
  function renderRegions(){
    $('regionCount').textContent=regions.length;$('regionList').replaceChildren();
    if(!regions.length){const empty=document.createElement('div');empty.className='region-empty';empty.textContent='选择「多边形」后，在地图上逐点绘制区域。闭合后可直接继续绘制下一个。';$('regionList').append(empty);}
    for(const r of regions){
      const row=document.createElement('button');row.className='region-row';row.setAttribute('aria-pressed',String(r.id===selected));row.dataset.regionId=r.id;
      const dot=document.createElement('span');dot.className='region-dot'+(r.type==='blocked'?' blocked':'');dot.setAttribute('aria-hidden','true');
      const text=document.createElement('span'),title=document.createElement('strong'),detail=document.createElement('small');title.textContent=r.name;title.title=r.name;detail.textContent=`${r.type==='free'?'可通行区域':'禁止通行区域'} · ${r.points.length} 个顶点`;text.append(title,detail);row.append(dot,text);
      row.onclick=()=>{if(!setTool('polygon'))return;selected=r.id;renderRegions();update();schedule();};$('regionList').append(row);
    }
    const r=selectedRegion();$('regionEditor').hidden=!r;if(r){$('regionName').value=r.name;$('regionType').value=r.type;}
  }
  function cancelDraft(){draft=[];update();schedule();}
  function completePolygon(){
    if(draft.length<3){notify('至少需要 3 个顶点才能形成区域');return;}
    if(!polygonValid(draft)){notify('区域边线不能相交，且必须具有有效面积；可按 Backspace 撤回顶点');return;}
    const type=$('polygonType').value,label=type==='free'?'可通行区域':'禁止通行区域';let n=1;while(regions.some(r=>r.name===label+' '+n))n++;
    regionAction(()=>{const r={id:crypto.randomUUID(),name:label+' '+n,type,points:clone(draft)};regions.push(r);selected=null;draft=[];});canvas.focus();notify('区域已添加，可直接绘制下一个；点击列表可编辑已有区域');
  }
  function paint(a,b){editor.stroke(a.x,a.y,b.x,b.y,gesture.width,gesture.value);refresh();}
  function move(e){
    hover=screen(e);cursor();if(!gesture||gesture.id!==e.pointerId){if(draft.length)schedule();return;}
    const p=gesture.pan?hover:clamp(mapPoint(hover));gesture.current=p;
    if(gesture.pan){fitted=false;offset.x+=p.x-gesture.last.x;offset.y+=p.y-gesture.last.y;}
    else if(gesture.kind==='vertex'){const r=selectedRegion();r.points[gesture.index]=p;refresh();}
    else if(tool!=='line')paint(gesture.last,p);
    gesture.last=p;schedule();
  }
  function finish(e,cancel=false){
    if(!gesture||(e&&e.pointerId!==gesture.id))return;
    if(e&&!cancel)move(e);const g=gesture;
    if(!g.pan){
      if(g.kind==='vertex'){
        if(cancel||!polygonValid(selectedRegion().points)){regions=g.before;if(!cancel)notify('轮廓无效，已恢复；边线不能相交或重叠');}else record(g.before);
      }else if(cancel)editor.cancel();else {if(tool==='line')paint(g.start,g.current);record();}
    }
    gesture=null;if(canvas.hasPointerCapture(g.id))canvas.releasePointerCapture(g.id);renderRegions();refresh();
  }
  canvas.addEventListener('pointerdown',e=>{
    if(gesture||(e.button!==0&&e.button!==1))return;
    const s=screen(e),pan=tool==='pan'||space||e.button===1,p=pan?s:mapPoint(s);
    if(!pan&&!inside(p))return;e.preventDefault();canvas.focus();hover=s;
    if(!pan&&tool==='polygon'){
      const r=selectedRegion();
      if(r){const index=r.points.findIndex(v=>distance(v,p)*scale<10);if(index<0){notify('拖动顶点修改轮廓，或点击工具栏「继续绘制」添加区域');return;}gesture={id:e.pointerId,pan:false,kind:'vertex',index,before:clone(regions),last:p,current:p};}
      else {if(draft.length>=3&&distance(p,draft[0])*scale<10){completePolygon();return;}if(draft.length&&distance(p,draft.at(-1))*scale<4)return;draft.push(p);update();schedule();return;}
    }else gesture={id:e.pointerId,pan,kind:'stroke',start:p,last:p,current:p,width:tool==='erase'?value('eraseSize',8):value('lineWidth',2),value:tool==='erase'?255:0};
    canvas.setPointerCapture(e.pointerId);if(!pan&&gesture.kind==='stroke'&&tool!=='line')paint(p,p);update();schedule();
  });
  canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',e=>finish(e));canvas.addEventListener('pointercancel',e=>finish(e,true));canvas.addEventListener('lostpointercapture',e=>finish(e,true));canvas.addEventListener('pointerleave',()=>{hover=null;cursor();schedule();});canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('wheel',e=>{e.preventDefault();if(gesture)return;fitted=false;const p=screen(e),m=mapPoint(p);scale=Math.max(.01,Math.min(40,scale*Math.exp(-e.deltaY*.001)));offset={x:p.x-m.x*scale,y:p.y-m.y*scale};update();schedule();},{passive:false});
  function travel(redo=false){
    finish(null,true);if(draft.length){if(!redo){draft.pop();update();schedule();}return;}
    const a=(redo?future:history).pop();if(!a)return;
    for(const p of a.patches)editor.write(p,redo?p.after:p.before);regions=clone(redo?a.after:a.before);revision=redo?a.to:a.from;(redo?history:future).push(a);if(!selectedRegion())selected=null;renderRegions();refresh();
  }
  for(const b of document.querySelectorAll('[data-tool]'))b.onclick=()=>setTool(b.dataset.tool);
  $('undo').onclick=()=>travel();$('redo').onclick=()=>travel(true);$('fit').onclick=fit;
  $('finishPolygon').onclick=completePolygon;$('cancelPolygon').onclick=cancelDraft;
  $('continuePolygon').onclick=()=>{finish(null,true);selected=null;renderRegions();update();schedule();canvas.focus();};
  $('doneRegion').onclick=$('continuePolygon').onclick;
  $('regionName').onchange=()=>{const r=selectedRegion();if(!r)return;const n=$('regionName').value.trim();if(!n){$('regionName').value=r.name;$('regionType').value=r.type;notify('区域名称不能为空');return;}if(regions.some(other=>other.id!==r.id&&other.name===n)){$('regionName').value=r.name;$('regionType').value=r.type;notify('区域名称已存在');return;}regionAction(()=>r.name=n);};
  $('regionType').onchange=()=>{const r=selectedRegion(),type=$('regionType').value;if(r)regionAction(()=>r.type=type);};
  $('polygonType').onchange=()=>{const type=$('polygonType').value,r=selectedRegion();if(r)regionAction(()=>r.type=type);else {newRegionType=type;update();schedule();}};
  $('deleteRegion').onclick=async()=>{const r=selectedRegion();if(!r)return;if(await repairConfirm(`删除「${r.name}」？其覆盖位置将恢复为下层区域或底图，可通过撤销找回。`))regionAction(()=>{regions=regions.filter(item=>item.id!==r.id);selected=null;});};
  $('restore').onclick=async()=>{finish(null,true);if(await repairConfirm('恢复进入编辑器时的原图和区域？当前修改可以通过撤销找回。')){draft=[];const before=clone(regions);for(let i=0;i<original.pixels.length;i++)if(editor.map.pixels[i]!==original.pixels[i]){editor.capture(i%editor.map.width,Math.floor(i/editor.map.width));editor.map.pixels[i]=original.pixels[i];}regions=clone(original.regions);selected=null;record(before);renderRegions();refresh();}};
  for(const id of ['eraseSize','lineWidth']){$(id).addEventListener('input',update);$(id).addEventListener('change',()=>{$(id).value=value(id,id==='eraseSize'?8:id==='lineWidth'?2:0);update();});}
  function install(map,newName){
    finish(null,true);const pixels=new Uint8Array(map.basePixels||map.pixels);
    // Normalize legacy PGM ranges so free regions always write the exact value 255.
    if(map.maxValue!==255)for(let i=0;i<pixels.length;i++)pixels[i]=Math.round(pixels[i]*255/map.maxValue);
    editor=new RasterEditor({width:map.width,height:map.height,maxValue:255,pixels});regions=clone(map.regions||[]);original={pixels:pixels.slice(),regions:clone(regions)};
    history=[];future=[];revision=nextRevision=savedRevision=0;draft=[];selected=null;
    raster.width=map.width;raster.height=map.height;image=new ImageData(map.width,map.height);name=newName;$('mapName').textContent=name;renderRegions();refresh();fit();
  }
  function payload(){return {width:editor.map.width,height:editor.map.height,maxValue:255,pixels:composed.slice(),basePixels:editor.map.pixels.slice(),regions:clone(regions)};}
  async function download(format){
    finish();if(draft.length){notify('请先完成或取消当前多边形');return;}
    try{const blob=format==='pgm'?encodePgm(payload()):await new Promise((resolve,reject)=>raster.toBlob(b=>b?resolve(b):reject(new Error()),'image/png'));
      const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name.replace(/\.(pgm|png)$/i,'').replace(/[<>:"/\\|?*]/g,'_')+'-edited.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);notify('已生成 '+format.toUpperCase()+' 文件，已包含绘制的区域');
    }catch{notify('导出失败，请重试');}
  }
  $('exportPgm').onclick=()=>download('pgm');$('exportPng').onclick=()=>download('png');
  $('save').onclick=async()=>{
    finish();if(saving||draft.length||revision===savedRevision)return;
    if(parent===window){notify('请从地图管理的修图入口进入后保存到平台');return;}
    saving=true;pendingSave=crypto.randomUUID();document.querySelector('.panel').inert=true;update();parent.postMessage({type:'patrol-repair:save',requestId:pendingSave,raster:payload()},'*');
  };
  $('theme').onclick=()=>document.body.classList.toggle('dark');
  window.addEventListener('keydown',e=>{
    if(['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName)||document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'&&(draft.length||gesture)){e.preventDefault();e.stopImmediatePropagation();if(gesture)finish(null,true);else cancelDraft();return;}
    if(document.activeElement!==canvas)return;
    if(e.code==='Space'){e.preventDefault();space=true;cursor();}
    if(e.key==='Enter'&&draft.length){e.preventDefault();completePolygon();}
    if(e.key==='Backspace'&&draft.length){e.preventDefault();draft.pop();update();schedule();}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();travel(e.shiftKey);}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();travel(true);}
  },true);
  window.addEventListener('keyup',e=>{if(e.code==='Space'){space=false;cursor();}});
  window.addEventListener('blur',()=>{space=false;hover=null;finish(null,true);cursor();});
  window.addEventListener('beforeunload',e=>{if(revision!==savedRevision||draft.length){e.preventDefault();e.returnValue='';}});
  let previousSize={width:viewport.clientWidth,height:viewport.clientHeight};new ResizeObserver(()=>{const w=viewport.clientWidth,h=viewport.clientHeight;offset.x+=(w-previousSize.width)/2;offset.y+=(h-previousSize.height)/2;previousSize={width:w,height:h};if(fitted)fit();else schedule();}).observe(viewport);
  const width=560,height=360,pixels=new Uint8Array(width*height).fill(254);
  for(let y=24;y<336;y++)for(let x=24;x<536;x++){if(x<28||x>531||y<28||y>331||(x>278&&x<283&&y<240)||(y>170&&y<175&&x<200))pixels[y*width+x]=0;if(x>400&&x<490&&y>270&&y<315)pixels[y*width+x]=205;}
  install({width,height,maxValue:255,pixels},name);setTool('pan');
  window.addEventListener('message',event=>{
    if(event.source!==parent)return;const data=event.data;
    if(data?.type==='patrol-repair:focus')canvas.focus();
    if(data?.type==='patrol-repair:init'){if(data.raster)install(data.raster,data.name);else if(data.name){name=data.name;$('mapName').textContent=name;}update();}
    if(data?.type==='patrol-repair:saved'&&data.requestId===pendingSave){saving=false;pendingSave=null;document.querySelector('.panel').inert=false;if(data.ok){name=data.name;savedRevision=revision;notify(deviceMap?'设备地图已保存':'地图包已保存');}else if(!data.cancelled)notify(data.error||'保存失败，请重试');update();}
  });
  parent.postMessage({type:'patrol-repair:ready'},'*');
})();
