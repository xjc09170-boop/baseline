/* Explicit prototype fixtures shared by results, statistics and active monitor. */
(function(){
  window.addPointRecognitionDemoData=function(record,task={}){
    if(record._pointRecognitionDemo||record.rId==='R01'||! /^(R\d+|RC|DEMO)/.test(record.rId||''))return;
    ensureTaskPointDemoSnapshot(record);
    if(!record.nodes?.length)return;
    const nodes=record.nodes,generated=nodes[0].pointName.startsWith('巡检点位 ');
    record.alerts=record.alerts||[];record.recognitions=record.recognitions||[];
    const start=new Date((record.start||'2026-10-28 10:00:00').replace(' ','T')).getTime();
    const end=/^\d{4}-/.test(record.end||'')?new Date(record.end.replace(' ','T')).getTime():start+600000;
    const time=index=>new Date(start+Math.max(0,end-start)*(index+1)/(nodes.length+1)).toLocaleString('sv-SE');
    nodes.forEach((node,index)=>{
      node.pointId=node.pointId||record.rId+'-P'+(index+1);
      if(!generated&&(index===0||index===nodes.length-1))return;
      const done=['success','warning','done','completed'].includes(node.status);
      const failure=['fail','failed','failure'].includes(node.status);
      const active=['进行中','暂停中'].includes(record.status)&&index===(record.successPoints||0);
      const result=done?'success':failure?'failed':active?(record.status==='暂停中'?'paused':'running'):'pending';
      // Generated nodes already have an instrument action; identify it explicitly.
      const existing=(node.atPoint||[]).find(a=>a.text==='仪表识别');
      const gauge=existing||{text:'仪表读数识别'};
      Object.assign(gauge,{algorithm:'gauge',actionId:node.pointId+'-gauge',result});
      node.atPoint=node.atPoint||[];if(!existing)node.atPoint.push(gauge);
      const actions=[gauge];
      if(index===1){const thermal={text:'仪器温度识别',algorithm:'thermal',actionId:node.pointId+'-thermal',result};node.atPoint.push(thermal);actions.push(thermal);}
      if(index===2){const helmet={text:'安全帽识别',algorithm:'helmet',actionId:node.pointId+'-helmet',result};node.atPoint.push(helmet);actions.push(helmet);}
      actions.forEach(action=>{
        if(!done)return;
        // Leave one completed action without response to demonstrate the distinct empty state.
        if(generated&&index===nodes.length-1)return;
        const existingAlert=record.alerts.find(a=>a.algorithm===action.algorithm&&(!a.recordId||a.recordId!==record.rId));
        if(existingAlert){Object.assign(existingAlert,{recordId:record.rId,pointId:node.pointId,pointName:node.pointName,actionId:action.actionId});return;}
        const abnormal=action.algorithm==='thermal'&&record.round===2;
        const value=action.algorithm==='thermal'?(abnormal?83.6:52.3+index/10):7.6+(index%4)/10;
        const reading=action.algorithm==='helmet'?undefined:{value:Number(value.toFixed(1)),unit:action.algorithm==='thermal'?'°C':'MPa',thresholdMin:0,thresholdMax:action.algorithm==='thermal'?70:10};
        if (action.algorithm === 'thermal') reading.hotspot = {x:0.57,y:0.48,value:reading.value};
        const source={id:'POINT-DEMO-'+record.rId+'-'+index+'-'+action.algorithm,recordId:record.rId,pointId:node.pointId,pointName:node.pointName,actionId:action.actionId,algorithm:action.algorithm,subType:action.algorithm==='helmet'?'helmet_on':action.algorithm==='thermal'?(abnormal?'temp_high':'temp_normal'):'pressure_normal',type:action.algorithm==='helmet'?'人员已佩戴安全帽':action.algorithm==='thermal'?(abnormal?'仪器温度过高':'温度正常'):'压力正常',reading,level:abnormal?'警告':'正常',time:time(index),device:task.device||'四足机器狗-Dog01',mapName:task.mapName||'一号厂区总平图',taskName:task.name||'',taskId:task.id||'',img:action.algorithm==='helmet'?'https://images.unsplash.com/photo-1581094794329-c8112a89af12?auto=format&fit=crop&q=80&w=600&h=400':'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&q=80&w=600&h=400'};
        if(abnormal){source.status='待处理';record.alerts.push(source);}else record.recognitions.push(source);
      });
    });
    record._pointRecognitionDemo=true;
  };
})();
