(function(){
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let tip,anchor,pinned=false,timer,recognitionHandler;
  function ensure(){
    if(tip)return;
    tip=document.createElement('section');tip.id='task-point-tooltip';tip.className='task-point-tooltip';tip.hidden=true;
    document.body.appendChild(tip);
    tip.addEventListener('mouseenter',()=>clearTimeout(timer));
    tip.addEventListener('mouseleave',scheduleClose);
    tip.addEventListener('click',event=>{event.stopPropagation();if(event.target.closest('[data-close-point-tooltip]'))close();const link=event.target.closest('[data-point-recognition]');if(link&&recognitionHandler){const handler=recognitionHandler;close();handler(link.dataset.pointRecognition);}});
    document.addEventListener('click',event=>{if(!tip.contains(event.target)&&!anchor?.contains(event.target))close();});
    document.addEventListener('keydown',event=>{if(event.key==='Escape')close();});
    window.addEventListener('resize',close);
    document.addEventListener('scroll',event=>{if(!tip.contains(event.target))close();},true);
  }
  function close(){if(tip)tip.hidden=true;anchor?.removeAttribute('aria-describedby');pinned=false;clearTimeout(timer);}
  function scheduleClose(){clearTimeout(timer);if(!pinned)timer=setTimeout(close,220);}
  function state(action,record){
    const raw=action.executionStatus||action.result||action.status;
    if(['success','completed','已完成'].includes(raw))return ['已完成','done'];
    if(['fail','failed','failure','执行失败'].includes(raw))return ['执行失败','failed'];
    if(['running','executing','执行中'].includes(raw))return ['执行中','running'];
    if(['paused','暂停中'].includes(raw))return ['暂停中','paused'];
    if(['cancelled','interrupted','已中断'].includes(raw))return ['已中断','pending'];
    if(['skipped','未执行'].includes(raw))return ['未执行','pending'];
    if(['pending','waiting','待执行'].includes(raw))return [['已取消','异常中止'].includes(record.status)?'未执行':'待执行','pending'];
    return ['未记录','pending'];
  }
  function open(element,getData,pin){
    ensure();clearTimeout(timer);if(pinned&&!pin)return;
    anchor?.removeAttribute('aria-describedby');anchor=element;pinned=!!pin;
    const {node,record,dark,onRecognition}=getData();const actions=node.atPoint||[];recognitionHandler=onRecognition;
    tip.className='task-point-tooltip'+(dark?' dark':'');
    tip.setAttribute('role',pinned?'dialog':'tooltip');tip.setAttribute('aria-label',node.pointName+'的动作执行情况');
    tip.innerHTML=`<header><strong>${escape(node.pointName)}</strong><button type="button" data-close-point-tooltip title="关闭" aria-label="关闭点位动作">×</button></header><div class="point-action-list">${actions.length?`<table><thead><tr><th>配置动作</th><th>执行情况</th></tr></thead><tbody>${actions.map((action,index)=>{const [label,kind]=state(action,record);return `<tr><td>${escape(action.name||action.text||'未命名动作')}</td><td><span class="point-action-state ${kind}">${label}</span>${onRecognition&&window.PointRecognition?.isRecognition(action)?`<br><button class="point-recognition-link" data-point-recognition="${escape(PointRecognition.actionKey(action,index))}">查看识别结果</button>`:''}</td></tr>`;}).join('')}</tbody></table>`:'<p class="point-action-empty">未提供本轮点位动作配置及执行记录。</p>'}</div><footer>${record.status==='已取消'?'任务已取消，剩余动作不再执行。':record.status==='异常中止'?'任务已中止，剩余动作不再执行。':'本轮点位动作记录，不含路段动作。'}${pinned?'':' 点击点位可固定展示。'}</footer>`;
    tip.hidden=false;element.setAttribute('aria-describedby',tip.id);
    const box=element.getBoundingClientRect(),bounds=tip.getBoundingClientRect();
    tip.style.left=Math.max(12,Math.min(window.innerWidth-bounds.width-12,box.left+box.width/2-bounds.width/2))+'px';
    const top=box.top-bounds.height-12;
    tip.style.top=Math.max(12,Math.min(window.innerHeight-bounds.height-12,top>=12?top:box.bottom+12))+'px';
  }
  window.bindTaskPointTooltip=function(element,getData){
    element.setAttribute('tabindex','0');element.setAttribute('role','button');
    element.addEventListener('mouseenter',()=>open(element,getData,false));
    element.addEventListener('mouseleave',scheduleClose);
    element.addEventListener('focus',()=>open(element,getData,false));
    element.addEventListener('blur',scheduleClose);
    element.addEventListener('click',event=>{event.stopPropagation();open(element,getData,true);});
    element.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();open(element,getData,true);}});
  };
  window.closeTaskPointTooltip=close;
  window.taskPointActionState=state;
  window.ensureTaskPointDemoSnapshot=function(record){
    if(record.nodes?.length||!record.totalPoints||! /^(R\d+|RC|DEMO)/.test(record.rId||''))return;
    record.nodes=Array.from({length:record.totalPoints},(_,index)=>{
      const completed=index<(record.successPoints||0), failed=record.status==='异常中止'&&index===record.successPoints;
      const active=['进行中','暂停中'].includes(record.status)&&index===record.successPoints;
      const row=Math.floor(index/6),col=index%6;
      return {pointName:'巡检点位 '+(index+1),status:completed?'success':failed?'failed':'pending',coord:{x:10+(row%2?5-col:col)*16,y:12+row*70/Math.max(1,Math.ceil(record.totalPoints/6)-1)},atPoint:[{text:'云台转向',result:completed||active?'success':'pending'},{text:'拍照',result:completed?'success':failed?'failed':active?(record.status==='暂停中'?'paused':'running'):'pending'},{text:'仪表识别',result:completed?'success':'pending'}],transit:[]};
    });
  };
  window.syncTaskPointActions=function(record){
    (record.nodes||[]).forEach(node=>(node.atPoint||[]).forEach(action=>{
      if(record.status==='暂停中'&&action.result==='running')action.result='paused';
      if(record.status==='进行中'&&action.result==='paused')action.result='running';
      if(['已取消','异常中止'].includes(record.status)&&['running','paused'].includes(action.result))action.result='interrupted';
    }));
  };
})();
