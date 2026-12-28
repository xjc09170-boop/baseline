// 遥操原型演示。选中的场景静止展示，只有主动点击操作时才模拟设备回报。
(() => {
  const byId = id => document.getElementById(id);
  const battery = byId('topBatRobotFront'), group = battery.parentElement.parentElement;
  const dock = byId('topDockBtn'), home = byId('topChargeBtn');
  const initialPower = parseInt(battery.textContent,10) || 78;
  const noMap = '未配置地图', noStation = '地图未配置充电桩';
  const taskLock = '巡检任务执行中，请先取消原任务';
  const busy = '正在对接充电桩，请等待进桩完成';
  const onDock = '设备已在充电桩上';
  const inMotion = '设备正在退桩，请等待退桩完成';
  const idle = '设备待机', moving = '单点导航执行中';
  // 按钮动作由操作来源和阶段决定，不能仅依赖充电状态码。
  const scenes = [
    ['常规操作', [
      [idle,65,'','enter','return'],
      ['手动进桩中',65,'进桩中','cancelDock',null,'正在手动进桩'],
      ['手动返航导航中',65,'返航中',null,'cancelReturn','正在返航，请先取消返航'],
      ['返航后自动进桩',65,'进桩中',null,null,busy],
      ['正常充电中',65,'充电中','exit',null,onDock],
      ['正在退桩',65,'退桩中',null,null,inMotion],
      ['充电异常',65,'充电异常',null,null,'设备充电异常，请检查设备及充电桩'],
      ['在桩未充',65,'在桩未充','exit',null,'设备已在桩，未正常充电，请检查充电桩'],
      ['已充满，仍在桩上',100,'已充满','exit',null,onDock]
    ]],
    ['任务与自主回充', [
      ['巡检任务执行中',65,'',null,null,taskLock],
      [moving,65,'',null,null,moving+'，请先取消导航'],
      ['巡检途中低电量返航',20,'返航中',null,null,taskLock],
      ['巡检途中低电量自动进桩',18,'进桩中',null,null,taskLock],
      ['巡检途中低电量充电',45,'充电中',null,null,'低电量回充中，达到恢复阈值后继续原任务。如需手动退桩，请先取消原任务'],
      ['恢复任务前自动退桩',80,'退桩中',null,null,taskLock],
      ['任务结束后自动返航',45,'返航中',null,'cancelReturn','任务已结束，正在返航'],
      ['任务结束后自动进桩',44,'进桩中',null,null,busy],
      ['任务结束后充电',55,'充电中','exit',null,onDock]
    ]],
    ['地图与连接', [
      ['无地图 · 待机',65,'','enter',null,noMap],
      ['无地图 · 充电中',65,'充电中','exit',null,noMap],
      [noStation,65,'','enter',null,noStation],
      ['定位失败',65,'','enter',null,'设备定位失败，请先重定位'],
      ['设备离线',null,'',null,null,'设备未连接，请先恢复连接'],
      ['充电状态获取失败',65,'状态未知',null,null,'无法确认设备充电状态，请等待状态同步']
    ]]
  ];
  const rows = scenes.flatMap(([,items])=>items);
  const names = {enter:'进桩',exit:'退桩',cancelDock:'取消进桩',return:'返航充电',cancelReturn:'取消返航'};
  const colors = {'充电中':'#34d399','已充满':'#34d399','充电异常':'#fb7185','在桩未充':'#fbbf24','状态未知':'#94a3b8'};
  let id = state.deviceConnected ? (location.search.includes('localization=failed')?22:1) : 23;
  let origin = id, power = initialPower, timer, pending = '', preview = false;
  group.classList.add('chargeBattery');
  group.insertAdjacentHTML('beforeend','<span id="chargeLabel" role="status"></span>');
  group.insertAdjacentHTML('afterend','<button id="chargePicker" type="button" aria-expanded="false" popovertarget="chargeMenu" title="切换设备状态（仅原型演示）">状态演示 ▾</button>');
  const label=byId('chargeLabel'), picker=byId('chargePicker');
  const menu=document.createElement('div');
  menu.id='chargeMenu'; menu.setAttribute('popover','auto');
  let index=0;
  menu.innerHTML='<div class="chargeHead"><strong>设备状态演示</strong><button type="button" data-reset>恢复默认</button></div>'+
    scenes.map(([name,items])=>'<h4>'+name+'</h4><section>'+items.map(([title])=>
      '<button type="button" data-scene="'+(++index)+'"><small>'+String(index).padStart(2,'0')+'</small>'+title+'</button>'
    ).join('')+'</section>').join('')+'<footer>仅用于原型预览。选择场景后保持当前状态，点击可用按钮可模拟操作流程。</footer>';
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
    const current=!state.deviceConnected?23:navigating()?11:id;
    const [title,,status,blue,green,reason]=rows[current-1];
    const level=current===23?null:power;
    battery.textContent=(level??'--')+'%';
    const fill=group.querySelector('svg rect:last-child');
    fill.setAttribute('width',22*(level||0)/100);
    const tint=level<=20?'#fbbf24':'#34d399';
    battery.style.color=tint;fill.setAttribute('fill',tint);
    label.textContent=status;label.style.color=colors[status]||'#60a5fa';
    label.title=current===18?'任务结束后回充，收到新任务可直接结束充电':current===14||current===8||current===7?reason:title;
    picker.textContent=preview?'状态演示 '+String(current).padStart(2,'0')+' ▾':'状态演示 ▾';
    picker.title='当前场景 · '+title+'（仅原型演示）';
    menu.querySelectorAll('[data-scene]').forEach(el=>el.setAttribute('aria-pressed',Number(el.dataset.scene)===current));
    // 无法确认是否在桩时使用禁用的进桩按钮，等待状态同步。
    const fallback=current===14?'退桩':
      ['进桩中','退桩中'].includes(status)?status:'进桩';
    button(dock,blue,fallback,reason);
    home.hidden=[19,20,21].includes(origin);
    if(!home.hidden)button(home,origin===22?null:green,'返航充电',origin===22?'设备定位失败，请先重定位':reason);
    else home.disabled=true;
  }
  function stop(){ clearTimeout(timer); pending=''; }
  function select(next,reset=false) {
    menu.hidePopover();
    if(navigating())return showToast('请等待单点导航结束或先取消导航');
    stop();
    window.teleopSiteMap?.cancel();
    preview=!reset;
    if(reset){
      const connected=previewConnection ?? state.deviceConnected;
      next=connected?(new URLSearchParams(location.search).get('localization')==='failed'?22:1):23;
    }
    origin=id=next;
    power=reset?initialPower:rows[id-1][1];
    if((id!==23)!==state.deviceConnected)setDeviceConnected(id!==23,true);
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
    const standby=()=>go(origin===20?19:[19,21,22].includes(origin)?origin:1);
    const arrived=()=>{go([19,20].includes(origin)?20:5);showToast('设备已进桩，正在充电');};
    timer=setTimeout(()=>{
      pending='';
      if(action==='cancelDock'||action==='cancelReturn'){
        standby();showToast(action==='cancelDock'?'已取消进桩':'已取消返航');
      }else if(action==='exit'){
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
    blocksNavigation:()=>!!pending||![1,22].includes(id),
    connectionChanged(){
      stop();preview=false;
      id=origin=state.deviceConnected?1:23;power=initialPower;render();
    }
  };
  render();
})();
