function initializeTaskResultsLinks(){
  const params=new URLSearchParams(location.search);
  const taskId=params.get('taskId'),task=mockTasks.find(t=>t.id===taskId);
  if(params.get('fromStats')==='1'){
    const banner=document.createElement('div');banner.id='stats-result-context';
    banner.style.cssText='display:flex;align-items:center;gap:16px;padding:10px 14px;margin-bottom:12px;border:1px solid #c9dcff;background:#f0f5ff;border-radius:8px;font-size:12px;color:#173b7a;flex:none';
    const back=document.createElement('a');back.textContent='← 返回任务统计';
    const query=new URLSearchParams({taskId:params.has('statsTaskId')?(params.get('statsTaskId')||''):(taskId||''),start:params.get('start')||'',end:params.get('end')||'',device:params.get('device')||''});
    back.href='任务统计.html?'+query;banner.appendChild(back);
    const text=document.createElement('span');text.textContent=(task?.name||'全部任务')+' · 按统计范围查看执行批次';banner.appendChild(text);
    document.getElementById('page-list').prepend(banner);
  }
  if(task)document.getElementById('searchInput').value=task.name;
  if(params.get('start'))document.getElementById('startDateInput').value=params.get('start');
  if(params.get('end'))document.getElementById('endDateInput').value=params.get('end');
  if(params.get('device'))document.getElementById('deviceFilterInput').value=params.get('device');
  filterRecords();
  const roundId=params.get('roundId');
  if(task&&roundId&&task.records.some(r=>r.rId===roundId))goToDetails(task.id,roundId);
}
