// Shared data preparation and counting rules for the local prototype.
function prepareTaskResultDemoData(){
  if(mockTasks[0]._prepared)return;
  addCycleDemoData(mockTasks);
  function shift(value){
    if(Array.isArray(value)){value.forEach((v,i)=>value[i]=shift(v));return value;}
    if(value&&typeof value==='object'){Object.keys(value).forEach(k=>value[k]=shift(value[k]));return value;}
    return taskResultDemoTimestamp(value);
  }
  shift(mockTasks);
  const example=mockTasks[0].records.find(r=>r.alerts?.length)?.alerts[0];
  for(const task of mockTasks.slice(0,2))for(const days of [2,3,5,8,12,18,25])for(const hour of task.id==='T01'?[10,16]:[6]){
    const date=new Date(Date.parse(TASK_STATS_DEMO_TODAY+'T12:00:00Z')-days*86400000).toISOString().slice(0,10);
    const planned=task.id==='T01'?3:12,batchId=date.replaceAll('-','')+'-'+task.id+'-'+hour;
    for(let round=1;round<=planned;round++){
      const failure=task.id==='T01'&&days===5&&hour===10&&round===2;
      const cancel=task.id==='T01'&&days===8&&hour===16&&round===2;
      const minute=(round-1)*30,startHour=hour+Math.floor(minute/60),startMinute=minute%60;
      const clock=m=>String(m).padStart(2,'0');
      const rec={rId:`RC-H-${task.id}-${days}-${hour}-${round}`,batchId,round,plannedRounds:planned,start:`${date} ${clock(startHour)}:${clock(startMinute)}:00`,end:`${date} ${clock(startHour)}:${clock(startMinute+20)}:00`,duration:'20分00秒',status:failure?'异常中止':cancel?'已取消':'已完成',totalPoints:task.points,successPoints:failure||cancel?5:task.points,failPoints:failure?task.points-5:0,nodes:[],alerts:[],recognitions:[]};
      if(example&&round===1&&days%3===0)rec.alerts=[{...example,id:'STAT-'+rec.rId,time:rec.start,device:task.device,taskName:task.name}];
      ensureTaskPointDemoSnapshot(rec);task.records.push(rec);
      if(failure||cancel)break;
    }
  }
  mockTasks.push({id:'T03',name:'仓储区域安全巡检',device:'四足机器狗-Dog01',mapName:'仓储区地图',points:8,records:[]});
  mockTasks.forEach(task=>task.records.forEach(record=>addPointRecognitionDemoData(record,task)));
  mockTasks[0]._prepared=true;
}
function taskStatsRange(days,end=TASK_STATS_DEMO_TODAY){
  return {start:new Date(Date.parse(end+'T12:00:00Z')-(days-1)*86400000).toISOString().slice(0,10),end};
}
function taskStatsLaunchesInRange(launches,filters){
  return launches.filter(r=>(!filters.start||r.start.slice(0,10)>=filters.start)&&(!filters.end||r.start.slice(0,10)<=filters.end)&&(!filters.taskId||r.taskId===filters.taskId)&&(!filters.device||r.device===filters.device));
}
function taskStatsRounds(launches){return launches.flatMap(r=>r.batchRecords||[r]).filter(r=>!['待执行','未执行'].includes(r.status));}
function taskStatsAlertEntries(launches){
  const entries=new Map();
  launches.forEach(launch=>(launch.batchRecords||[launch]).forEach(record=>(record.alerts||[]).forEach((alert,index)=>{
    const key=alert.id||launch.taskId+':'+record.rId+':'+index;
    if(!entries.has(key))entries.set(key,{alert,record,taskId:launch.taskId,taskName:launch.taskName,device:launch.device,batchId:launch.batchId});
  })));
  return [...entries.values()];
}
function taskStatsExecutedTaskIds(launches){
  return new Set(launches.filter(launch=>taskStatsRounds([launch]).length>0).map(launch=>launch.taskId));
}
function buildTaskStatistics(tasks,launches,filters){
  const executedIds=taskStatsExecutedTaskIds(launches);
  const range=taskStatsLaunchesInRange(launches,filters);
  return tasks.filter(task=>executedIds.has(task.id)&&(!filters.taskId||task.id===filters.taskId)).map(task=>{
    const batches=range.filter(r=>r.taskId===task.id),rounds=taskStatsRounds(batches),count=status=>rounds.filter(r=>r.status===status).length;
    const planned=batches.reduce((sum,b)=>sum+(b.plannedRounds||1),0);
    return {task,batches,rounds,batchCount:batches.length,planned,actual:rounds.length,success:count('已完成'),failed:count('异常中止')+count('执行失败'),cancelled:count('已取消'),running:count('进行中'),paused:count('暂停中'),unstarted:Math.max(0,planned-rounds.length),alerts:taskStatsAlertEntries(batches)};
  }).filter(row=>!filters.device||row.batches.length||row.task.device===filters.device).sort((a,b)=>b.batchCount-a.batchCount||a.task.id.localeCompare(b.task.id));
}
