// 固定显示区间，与任务回充配置独立。
window.BatteryDisplay = (() => {
  const palette = {red:'#F87171',yellow:'#FBBF24',green:'#34D399',gray:'#94A3B8',blue:'#60A5FA',orange:'#FB923C'};
  const statuses = {'返航中':palette.blue,'进桩中':palette.blue,'退桩中':palette.blue,'充电中':palette.green,'充电异常':palette.red,'在桩未充':palette.orange};
  function level(value) {
    const n = typeof value==='string' && /^\d+(?:\.\d+)?%?$/.test(value.trim()) ? Number(value.trim().replace('%','')) : value;
    const valid=Number.isFinite(n)&&n>=0&&n<=100;
    return {text:valid?n+'%':'--',pct:valid?n:0,color:!valid?palette.gray:n<=20?palette.red:n<50?palette.yellow:palette.green};
  }
  function bind(el) {
    if(!el)return;
    const svg=el.parentElement.parentElement.querySelector('svg[data-telemetry-svg]');
    function paint(){
      const {color,pct,text}=level(el.textContent);
      if(el.textContent!==text)el.textContent=text;
      el.style.setProperty('color',color,'important');
      if(!svg)return;
      const [frame,tip,bar]=svg.querySelectorAll('rect');
      frame.setAttribute('stroke',color);
      tip.setAttribute('fill',color);
      bar.setAttribute('fill',color);
      bar.setAttribute('width',22*pct/100);
    }
    new MutationObserver(paint).observe(el,{childList:true,characterData:true,subtree:true});
    paint();
  }
  document.addEventListener('DOMContentLoaded',()=>['topBatRobotFront','topBatRobotRear','topBatVR'].forEach(id=>bind(document.getElementById(id))));
  return {level,statuses,palette};
})();
