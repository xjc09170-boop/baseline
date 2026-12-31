/* Algorithm selection and ROI settings for the current point action. */
(function(){
  const $=id=>document.getElementById(id),e=value=>escapeHtml(String(value??'')),copy=value=>JSON.parse(JSON.stringify(value));
  let dialogSnapshot=null,roiSuspended=false;
  let roiBefore=null,roiReady=false;
  function algoName(id){return ALGORITHM_LIBRARY.find(a=>a.id===id)?.name||id;}
  function openAlgorithms(){
    if(!isAtPtzPoint())return;
    let dialog=$('olAlgorithmPicker');
    if(!dialog){dialog=document.createElement('dialog');dialog.id='olAlgorithmPicker';dialog.className='ol-dialog ol-picker';dialog.innerHTML='<header class="ol-global-picker-header"><div><h2><i class="fa fa-brain" aria-hidden="true"></i> AI 识别算法配置</h2><p>可多选算法，所选算法共用当前动作的云台朝向和倍率。</p></div><button type="button" onclick="ObservationLinkage.cancelAlgorithms()" aria-label="关闭">×</button></header><div class="ol-global-picker-filter"><div class="ol-global-picker-search"><i class="fa fa-search" aria-hidden="true"></i><input type="search" id="olPickerSearch" placeholder="搜索算法名称或描述..." aria-label="搜索算法" oninput="ObservationLinkage.filterPicker(this.value)"></div></div><div id="olAlgorithmOptions" class="ol-picker-options"></div><footer><p id="ol-dialog-error" role="alert"></p><button type="button" onclick="ObservationLinkage.cancelAlgorithms()">取消</button><button type="button" class="primary" onclick="ObservationLinkage.closeLinkage(true)">确认选择</button></footer>';dialog.addEventListener('cancel',event=>{event.preventDefault();cancelAlgorithms();});document.body.appendChild(dialog);}
    dialogSnapshot=copy(ptzAlgoChecked);
    $('olPickerSearch').value='';$('ol-dialog-error').textContent='';renderPicker();dialog.showModal();
  }
  function renderPicker(){
    const selected=ALGORITHM_LIBRARY.filter(algo=>Object.hasOwn(ptzAlgoChecked,algo.id));
    const available=ALGORITHM_LIBRARY.filter(algo=>!Object.hasOwn(ptzAlgoChecked,algo.id));
    $('olAlgorithmOptions').innerHTML=`
      <section class="ol-global-picker-section">
        <div class="ol-global-picker-label"><strong>已选择 <span>(${selected.length})</span></strong></div>
        <div class="ol-global-picker-grid">${selected.map(selectedCard).join('')||'<p class="ol-global-picker-empty">暂未选择算法</p>'}</div>
      </section>
      <section class="ol-global-picker-section">
        <div class="ol-global-picker-label"><strong>待选择 <span>(${available.length})</span></strong></div>
        <div class="ol-global-picker-grid">${available.map(algo=>`
          <label class="ol-global-row algo-row-available" data-algorithm-name="${e(algo.name)}" data-algorithm-desc="${e(algo.desc)}">
            <input type="checkbox" aria-label="选择${e(algo.name)}" onchange="ObservationLinkage.toggleAlgorithm('${algo.id}',true)">
            <div><strong>${e(algo.name)}</strong><p>${e(algo.desc)}</p></div>
          </label>`).join('')}
          <p class="ol-global-picker-empty" id="olPickerNoMatch" hidden>没有匹配的算法</p>
        </div>
      </section>`;
    filterPicker($('olPickerSearch').value||'');
  }
  function selectedCard(algo){
    const id=algo.id,value=ptzAlgoChecked[id];
    const unit=id==='thermal'?'（℃）':'';
    const thresholds=['gauge','thermal'].includes(id)?`<div class="ol-thresholds" aria-label="告警阈值${unit}">
      <label>下限<input type="number" step="any" placeholder="—" aria-label="下限${unit}" value="${e(value.thresholdMin??'')}" onchange="ObservationLinkage.range('${id}','thresholdMin',this.value)"></label>
      <label>上限<input type="number" step="any" placeholder="—" aria-label="上限${unit}" value="${e(value.thresholdMax??'')}" onchange="ObservationLinkage.range('${id}','thresholdMax',this.value)"></label>
    </div>`:'';
    const roi=id==='gauge'?`<button type="button" class="ol-roi-draw ${value.roi?'is-configured':''}" title="${value.roi?'编辑已配置的 ROI':'配置必填的 ROI'}" onclick="ObservationLinkage.startRoi('${id}')"><i class="fa ${value.roi?'fa-check':'fa-crop'}" aria-hidden="true"></i> ROI</button>`:'';
    return `<div class="ol-global-row ol-selected-card">
      <input type="checkbox" checked aria-label="取消选择${e(algo.name)}" onchange="ObservationLinkage.toggleAlgorithm('${id}',false)">
      <div><strong>${e(algo.name)}</strong><p>${e(algo.desc)}</p>
        ${thresholds||roi?`<div class="ol-card-settings">${thresholds}${roi}</div>`:''}
      </div>
    </div>`;
  }

  function filterPicker(value){
    const query=value.trim().toLowerCase();let count=0;
    document.querySelectorAll('#olAlgorithmOptions [data-algorithm-name]').forEach(row=>{
      row.hidden=!(row.dataset.algorithmName+' '+row.dataset.algorithmDesc).toLowerCase().includes(query);
      if(!row.hidden)count++;
    });
    $('olPickerNoMatch').hidden=count>0;
  }
  function toggleAlgorithm(id,selected){
    if(selected)ptzAlgoChecked[id]||={};
    else delete ptzAlgoChecked[id];
    $('ol-dialog-error').textContent='';
    renderPicker();
  }
  function cancelAlgorithms(){closeLinkage(false);}
  function openLinkage(){openAlgorithms();}
  function renderSummary(){
    const ids=Object.keys(ptzAlgoChecked),chips=$('ptzAlgoSummaryChips');
    $('ptzAlgoSummaryEmpty').classList.toggle('hidden',ids.length>0);$('ptzAlgoSummaryCount').textContent='('+ids.length+' 个)';
    chips.innerHTML=ids.map((id,index)=>{const a=ptzAlgoChecked[id],roiHint=a.roi?'ROI已标记':(id==='gauge'?'ROI待标记':'');return `<div class="ol-algo-chip"><button type="button" class="ol-algo-edit" onclick="ObservationLinkage.openLinkage('${id}')" title="配置${e(algoName(id))}"><span class="ol-number">${index+1}</span><span><strong>${e(algoName(id))}</strong>${roiHint?`<small>${roiHint}</small>`:''}</span></button><div class="ol-chip-tools"><button type="button" onclick="ObservationLinkage.moveDraft('${id}',-1)" ${index===0?'disabled':''} title="上移">↑</button><button type="button" onclick="ObservationLinkage.moveDraft('${id}',1)" ${index===ids.length-1?'disabled':''} title="下移">↓</button><button type="button" onclick="ObservationLinkage.removeDraft('${id}')" title="移除${e(algoName(id))}">×</button></div></div>`;}).join('');
  }
  function removeDraft(id){delete ptzAlgoChecked[id];if(ptzRoiAlgorithm===id)exitRoiDrawMode();render();renderRoiOverlay();}
  function range(id,key,value){if(value==='')delete ptzAlgoChecked[id][key];else ptzAlgoChecked[id][key]=Number(value);}
  function roiBar(){
    let bar=$('olRoiConfirmBar');if(!bar){bar=document.createElement('div');bar.id='olRoiConfirmBar';bar.className='ol-roi-toolbar';($('roiDrawLayer').parentElement||document.body).appendChild(bar);}
    bar.hidden=false;bar.innerHTML=`<span><strong>${e(algoName(ptzRoiAlgorithm))} · ROI</strong><small>${roiReady?'框选完成，确认后应用到当前算法':'请在画面拖拽框选区域'}</small></span><button type="button" onclick="ObservationLinkage.redrawRoi()">重画</button><button type="button" class="primary" onclick="ObservationLinkage.confirmRoi()" ${roiReady?'':'disabled'}>确认</button><button type="button" onclick="ObservationLinkage.cancelRoiEdit()">取消</button>`;
  }
  function startRoi(id){if(id!=='gauge'||!ptzAlgoChecked[id])return;ptzRoiAlgorithm=id;roiBefore=ptzAlgoChecked[id].roi?copy(ptzAlgoChecked[id].roi):null;roiReady=false;roiSuspended=true;$('olAlgorithmPicker').close();renderRoiOverlay();enterRoiDrawMode();$('roiModeHint').classList.add('hidden');roiBar();}
  function roiFinished(valid=true){if(!roiSuspended)return;roiReady=valid;roiBar();}
  function redrawRoi(){roiReady=false;exitRoiDrawMode();enterRoiDrawMode();$('roiModeHint').classList.add('hidden');roiBar();}
  function returnFromRoi(){roiSuspended=false;exitRoiDrawMode();$('olRoiConfirmBar').hidden=true;renderPicker();$('olAlgorithmPicker').showModal();}
  function confirmRoi(){if(!roiSuspended||!roiReady)return;returnFromRoi();}
  function cancelRoiEdit(){if(!roiSuspended)return;if(roiBefore)ptzAlgoChecked[ptzRoiAlgorithm].roi=copy(roiBefore);else delete ptzAlgoChecked[ptzRoiAlgorithm].roi;renderRoiOverlay();returnFromRoi();}
  function cancelPending(){if(dialogSnapshot){roiSuspended=false;exitRoiDrawMode();if($('olRoiConfirmBar'))$('olRoiConfirmBar').hidden=true;closeLinkage(false);}}
  function clearRoi(id){delete ptzAlgoChecked[id].roi;render();renderRoiOverlay();}
  function closeLinkage(save){
    if(dialogSnapshot===null)return;
    if(save){
      if(!isAtPtzPoint())return;
      const error=validateDraft('algorithm');
      if(error){$('ol-dialog-error').textContent=error;return;}
    }else{
      resetPtzAlgoChecked();
      Object.assign(ptzAlgoChecked,dialogSnapshot);
    }
    dialogSnapshot=null;
    $('olAlgorithmPicker').close();
    renderPtzAlgoReadonlySummary();
    renderRoiOverlay();
  }
  function cleanLegacyLinkage(p){
    if(!p)return;
    delete p.observationMode;
    if(p.observationExecution)delete p.observationExecution.waitForLinkage;
    if(!p.observations)return;
    for(const obs of p.observations){
      delete obs.waitForLinkage;
      if(obs.action==='algorithm')obs.executionMode='parallel';
      for(const algorithm of obs.algorithms||[])delete algorithm.linkage;
    }
  }
  function render(){renderSummary();}

  function moveDraft(id,delta){const entries=Object.entries(ptzAlgoChecked),i=entries.findIndex(([key])=>key===id),j=i+delta;if(i<0||j<0||j>=entries.length)return;[entries[i],entries[j]]=[entries[j],entries[i]];Object.keys(ptzAlgoChecked).forEach(key=>delete ptzAlgoChecked[key]);entries.forEach(([key,value])=>ptzAlgoChecked[key]=value);renderPtzAlgoReadonlySummary();}
  function validAlgo(a){
    const name=algoName(a.id);
    if(a.thresholdMin!=null&&a.thresholdMax!=null&&a.thresholdMin>a.thresholdMax)return name+'阈值下限不能大于上限。';
    return '';
  }
  function validateDraft(type){
    if(roiSuspended)return '请先完成或取消当前算法的 ROI 标记。';
    if(type!=='algorithm')return '';
    if(!Object.keys(ptzAlgoChecked).length)return '请至少选择一个识别算法。';
    if(ptzAlgoChecked.gauge&&!ptzAlgoChecked.gauge.roi)return '仪表读数必须标记 ROI 区域。';
    for(const [id,value] of Object.entries(ptzAlgoChecked)){const error=validAlgo({id,...value});if(error)return error;}
    return '';
  }
  function validatePoint(p){
    cleanLegacyLinkage(p);
    for(const obs of p?.observations||[]){
      if(obs.action!=='algorithm')continue;
      if(!obs.algorithms?.length)return '请至少选择一个识别算法。';
      for(const a of obs.algorithms){const error=validAlgo(a);if(error)return error;if(a.id==='gauge'&&!a.roi)return '仪表读数必须配置 ROI。';}
    }
    return '';
  }
  window.ObservationLinkage={render,cancelPending,openAlgorithms,filterPicker,cancelAlgorithms,toggleAlgorithm,removeDraft,range,startRoi,roiFinished,redrawRoi,confirmRoi,cancelRoiEdit,clearRoi,openLinkage,closeLinkage,moveDraft,validateDraft,validatePoint};
})();
