/* Point/action associations are scoped to an execution record, never inferred from names or time. */
(function(){
  const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const pointKey=(node,index)=>String(node.pointId||node.id||'point-'+index);
  const actionKey=(action,index)=>String(action.actionId||action.id||'action-'+index);
  const isRecognition=action=>action.recognition!==false&&Boolean(action.algorithm||action.recognition||/识别|触发告警/.test(action.name||action.text||''));
  function points(record){return (record.nodes||[]).map((node,index)=>({node,id:pointKey(node,index),actions:(node.atPoint||[]).map((action,i)=>({action,id:actionKey(action,i)})).filter(x=>isRecognition(x.action))})).filter(p=>p.actions.length);}
  function linked(item,record){return (!item.recordId||item.recordId===record.rId)&&points(record).some(p=>String(item.pointId)===p.id&&p.actions.some(a=>String(item.actionId)===a.id));}
  function associatedPointName(item, record) {
    if (item.recordId && item.recordId !== record.rId) return '';
    const point = item.pointId && record.nodes?.find((node, index) => pointKey(node, index) === String(item.pointId));
    return item.pointName || point?.pointName || '';
  }
  const algorithmNames={helmet:'安全帽识别',uniform:'反光衣识别',door:'卷帘门识别',gauge:'仪表读数',thermal:'仪器温度识别',fire:'烟火识别',face:'人脸识别',plate:'车牌识别'};
  const actionType=action=>action.algorithm?'algo:'+action.algorithm:'name:'+(action.name||action.text||'识别动作');
  function resolveAction(record,point,id){
    if(!id||id.startsWith('algo:')||id.startsWith('name:'))return id;
    const a=points(record).filter(p=>!point||p.id===point).flatMap(p=>p.actions).find(a=>a.id===id);
    return a?actionType(a.action):id;
  }
  function actionOptions(record){
    const options=new Map();
    points(record).forEach(p=>p.actions.forEach(a=>options.set(actionType(a.action),algorithmNames[a.action.algorithm]||a.action.name||a.action.text||'识别动作')));
    [...(record.alerts||[]),...(record.recognitions||[])].forEach(r=>{if(r.algorithm)options.set('algo:'+r.algorithm,algorithmNames[r.algorithm]||r.algorithm);});
    return [...options].map(([value,label])=>({value,label}));
  }
  function matches(item,record,point,action){
    if(!point&&!action)return true;
    if(item.recordId&&item.recordId!==record.rId)return false;
    if(point&&(!linked(item,record)||String(item.pointId)!==point))return false;
    if(!action)return true;
    if(action.startsWith('algo:'))return item.algorithm===action.slice(5);
    if(action.startsWith('name:')){const p=points(record).find(p=>p.id===String(item.pointId)),a=p?.actions.find(a=>a.id===String(item.actionId));return !!a&&actionType(a.action)===action;}
    return String(item.actionId)===action;
  }
  function statusHtml(record,point,action){
    if(!point)return '';
    const p=points(record).find(p=>p.id===point);if(!p)return '';
    return '<div class="point-recognition-actions">'+p.actions.filter(a=>!action||a.id===action||actionType(a.action)===action).map(a=>{
      const [label,kind]=taskPointActionState(a.action,record);
      const count=[...(record.alerts||[]),...(record.recognitions||[])].filter(r=>matches(r,record,point,a.id)).length;
      const outcome=count?count+' 条识别记录':label==='已完成'?'已完成，但无返回结果':label==='执行失败'?'执行失败，未返回结果':label==='已中断'?'已中断':label==='未执行'?'未执行':label==='暂停中'?'暂停中':label==='执行中'?'执行中':label==='待执行'?'待执行':'未提供执行状态';
      return `<div><span>${escape(a.action.name||a.action.text||'识别动作')}</span><span class="point-action-state ${kind}">${label}</span><small>${outcome}</small></div>`;
    }).join('')+'</div>';
  }
  window.PointRecognition={escape,pointKey,actionKey,isRecognition,points,linked,associatedPointName,matches,statusHtml,algorithmNames,actionType,actionOptions,resolveAction};
})();
