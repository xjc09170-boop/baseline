// 遥操原型演示。选中的场景静止展示，只有主动点击操作时才模拟设备回报。
(() => {
  const byId = id => document.getElementById(id);
  const battery = byId('topBatRobotFront'), group = battery.parentElement.parentElement;
  const dock = byId('topDockBtn'), home = byId('topChargeBtn');
  const initialPower = parseInt(battery.textContent,10) || 78;
  const taskLock = '巡检任务执行中，请先取消原任务';
  const busy = '正在对接充电桩，请等待进桩完成';
  const onDock = '设备已在充电桩上';
  const idle = '设备待机', moving = '单点导航执行中';
  // 按钮动作由操作来源和阶段决定，不能仅依赖充电状态码。
  const scenes = [
    ['设备待机及手动操作', [
      [idle,65,'','enter','return'],
      ['手动进桩中',65,'进桩中','cancelDock',null,'正在手动进桩'],
      ['手动返航导航中',65,'返航中',null,'cancelReturn','正在返航，请先取消返航'],
      ['手动返航到达后自动进桩',65,'进桩中','cancelDock',null,busy],
      ['手动进桩或手动返航后充电中',65,'充电中','exit',null,onDock],
      ['手动退桩中',65,'退桩中','cancelExit',null,'设备正在退桩'],
      ['电量充满，仍在桩上',100,'','exit',null,onDock]
    ]],
    ['任务执行过程中', [
      ['正常执行巡检任务',65,'',null,null,taskLock],
      [moving,65,'',null,null,moving+'，请先取消导航'],
      ['巡检途中低电量返航',20,'返航中',null,null,taskLock],
      ['巡检途中低电量自动进桩',18,'进桩中',null,null,taskLock],
      ['巡检途中低电量充电',45,'充电中',null,null,'低电量回充中，达到恢复阈值后继续原任务。如需手动退桩，请先取消原任务'],
      ['达到任务恢复执行阈值，自动退桩',80,'退桩中',null,null,'正在自动退桩，即将恢复原任务']
    ]],
    ['全部任务结束后', [
      ['全部任务结束后自动返航',45,'返航中',null,null,'任务结束后自动返航，不支持手动取消'],
      ['全部任务结束后自动进桩',44,'进桩中',null,null,busy],
      ['全部任务结束后充电',55,'充电中','exit',null,onDock]
    ]],
    ['设备异常及特殊状态', [
      ['充电异常',65,'充电异常',null,null,'设备充电异常，请检查设备及充电桩'],
      ['在桩未充',65,'在桩未充','exit',null,'设备已在桩，未正常充电，请检查充电桩'],
      ['设备离线',null,'',null,null,'设备未连接，请先恢复连接'],
      ['设备在线，电量和充电状态均未知',null,'',null,null,'当前状态未知，进桩和退桩权限待确认']
    ]]
  ];
  const rows = scenes.flatMap(([,items])=>items);
  const names = {enter:'进桩',exit:'退桩',cancelDock:'取消进桩',cancelExit:'取消退桩',return:'返航充电',cancelReturn:'取消返航'};
  const colors = {'充电中':'#34d399','已充满':'#34d399','充电异常':'#fb7185','在桩未充':'#fbbf24','状态未知':'#94a3b8'};
  const initialMap=window.teleopSiteMap.isLocated()?'ready':'lost';
  let mapMode=initialMap, id=state.deviceConnected?1:19, previousDock=5;
  let power=initialPower, timer, pending='', preview=false;
  const hasStation=()=>['ready','lost'].includes(mapMode);
  const needsStation=new Set([3,4,10,11,14,15]);
  const extra=dock.cloneNode(false);
  extra.id='unknownExitBtn'; extra.hidden=true; dock.after(extra);
  group.classList.add('chargeBattery');
  group.insertAdjacentHTML('beforeend','<span id="chargeLabel" role="status"></span>');
  group.insertAdjacentHTML('afterend','<button id="chargePicker" type="button" aria-expanded="false" popovertarget="chargeMenu" title="切换设备状态（仅原型演示）">状态演示 ▾</button>');
  const label=byId('chargeLabel'), picker=byId('chargePicker');
  const menu=document.createElement('div');
  menu.id='chargeMenu'; menu.setAttribute('popover','auto');
  let index=0;
  menu.innerHTML='<div class="chargeHead"><strong>设备状态演示</strong><button type="button" data-reset>恢复默认</button></div>'+
    '<label class="mapCondition">激活地图与定位<select id="chargeMap"><option value="ready">有充电桩 · 定位成功</option><option value="lost">有充电桩 · 定位失败</option><option value="empty">激活地图未配置充电桩</option><option value="none">无激活地图</option></select></label>'+
    scenes.map(([name,items])=>'<h4>'+name+'</h4><section>'+items.map(([title])=>
      '<button type="button" data-scene="'+(++index)+'"><small>'+String(index).padStart(2,'0')+'</small>'+title+'</button>'
    ).join('')+'</section>').join('')+'<footer>选择地图条件，再选择场景。置灰场景在当前地图条件下不适用。</footer>';
  document.body.append(menu);
  menu.addEventListener('toggle',()=>{
    picker.setAttribute('aria-expanded',menu.matches(':popover-open'));
    menu.style.left=Math.max(8,Math.min(picker.getBoundingClientRect().left-90,innerWidth-menu.offsetWidth-12))+'px';
  });
  const navigating=()=>window.teleopSiteMap?.isNavigating();
  function button(btn,action,fallback,reason) {
    const sending=action && pending===action;
    const text=sending?(pending.startsWith('cancel')?'取消中…':'发送中…'):(names[action]||fallback);
    btn.disabled=!!pending||!action;
    btn.title=pending?'正在等待设备响应':action?text:reason;
    const icon=text.startsWith('取消')?'x':text.startsWith('退')?'arrow-up':btn===home?'battery-charging':'arrow-down';
    btn.innerHTML='<iconify-icon aria-hidden="true" icon="lucide:'+icon+'"></iconify-icon>'+text;
    btn.onclick=action?()=>run(action):null;
  }
  function render() {
    const current=!state.deviceConnected?19:navigating()?9:id;
    byId('chargeMap').value=mapMode;
    byId('chargeMap').disabled=!!pending||navigating();
    byId('topMapBtn').disabled=mapMode==='none';
    byId('topMapBtn').title=mapMode==='none'?'无激活地图':'打开现场地图（可拖动）';
    const [title,,status,blue,green,reason]=rows[current-1];
    const level=current>=19?null:power;
    battery.textContent=level==null?'--':level+'%';
    const fill=group.querySelector('svg rect:last-child');
    fill.setAttribute('width',22*(level||0)/100);
    const tint=level==null?'#94a3b8':level<=20?'#fbbf24':'#34d399';
    battery.style.color=tint;fill.setAttribute('fill',tint);
    label.textContent=status;label.style.color=colors[status]||'#60a5fa';
    label.title=current===16?'任务结束后回充，收到新任务可直接结束充电':current===12||current===18||current===17?reason:title;
    picker.textContent=preview?'状态演示 '+String(current).padStart(2,'0')+' ▾':'状态演示 ▾';
    picker.title='当前场景 · '+title+'（仅原型演示）';
    menu.querySelectorAll('[data-scene]').forEach(el=>{
      const num=Number(el.dataset.scene);
      el.setAttribute('aria-pressed',num===current);
      el.disabled=!hasStation()&&needsStation.has(num);
    });
    button(dock,blue,[12,13].includes(current)?'退桩':'进桩',reason);
    extra.hidden=current!==20;
    button(extra,null,'退桩',reason);
    home.hidden=!hasStation();
    const lost=mapMode==='lost'&&green==='return';
    button(home,lost?null:green,'返航充电',lost?'设备定位失败，请先重定位':reason);
    if(home.hidden){home.disabled=true;home.onclick=null;}
  }
  byId('chargeMap').onchange=e=>{
    mapMode=e.target.value;
    preview=true;
    if(!hasStation()&&needsStation.has(id)){
      stop();id=1;power=65;showToast('当前地图条件不适用，已切换到待机演示');
    }
    if(mapMode==='none')closeMapFloating();
    window.teleopSiteMap.setLocated(mapMode!=='lost');
    render();
  };
  function stop(){ clearTimeout(timer); pending=''; }
  function select(next,reset=false) {
    menu.hidePopover();
    if(navigating())return showToast('请等待单点导航结束或先取消导航');
    stop();
    window.teleopSiteMap?.cancel();
    preview=!reset;
    if(reset){
      const connected=previewConnection ?? state.deviceConnected;
      mapMode=initialMap;window.teleopSiteMap.setLocated(mapMode!=='lost');next=connected?1:19;
    }
    id=next;previousDock=5;
    power=reset?initialPower:rows[id-1][1];
    if((id!==19)!==state.deviceConnected)setDeviceConnected(id!==19,true);
    if(reset)previewConnection=null;
    render();
  }
  menu.onclick=e=>{
    const b=e.target.closest('button');
    if(b)select(Number(b.dataset.scene),b.hasAttribute('data-reset'));
  };
  function go(next,delay,after){
    id=next;render();
    if(after)timer=setTimeout(after,delay);
  }
  function run(action){
    if(pending||navigating()||!guardPanel())return;
    stop();pending=action;render();
    const standby=()=>go(1);
    const arrived=()=>{go(5);showToast('设备已进桩，正在充电');};
    timer=setTimeout(()=>{
      pending='';
      if(action==='cancelDock'||action==='cancelReturn'){
        standby();showToast(action==='cancelDock'?'已取消进桩':'已取消返航');
      }else if(action==='cancelExit'){
        go(previousDock);showToast('已取消退桩');
      }else if(action==='exit'){
        previousDock=id;
        go(6,2400,()=>{standby();showToast('设备已退桩');});
      }else if(action==='enter'){
        go(2,4500,arrived);
      }else{
        go(3,5000,()=>go(4,2400,arrived));
      }
    },550);
  }
  window.chargingDemo={
    render,previewing:()=>preview,
    relocated(){if(mapMode==='lost')mapMode='ready';render();},
    blocksNavigation:()=>!!pending||id!==1||mapMode==='none',
    connectionChanged(){
      stop();preview=false;
      id=state.deviceConnected?1:19;power=initialPower;render();
    }
  };
  render();
})();
