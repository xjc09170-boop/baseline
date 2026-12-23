/* Shared search/dropdown controls and recognition cards for task results and monitoring. */
(function(){
  const e=value=>PointRecognition.escape(value);
  let openCombo=null,serial=0;
  function closeCombo(){if(openCombo){const current=openCombo;openCombo=null;current.close();}}
  document.addEventListener('keydown',event=>{if(event.key==='Tab')document.body.dataset.recognitionInput='keyboard';},true);
  document.addEventListener('pointerdown',event=>{document.body.dataset.recognitionInput='pointer';if(openCombo&&!openCombo.root.contains(event.target)&&!openCombo.panel.contains(event.target))closeCombo();},true);
  document.addEventListener('scroll',event=>{if(openCombo&&!openCombo.panel.contains(event.target))closeCombo();},true);
  window.addEventListener('resize',closeCombo);
  function combo(root,{label,options,value,onChange}){
    const id='recognition-combo-'+(++serial),items=[{value:'',label:'全部'+label},...options];
    root.innerHTML=`<span class="rr-combo-label">${e(label)}</span><div class="rr-combo-input"><input id="${id}" role="combobox" aria-label="搜索或选择${e(label)}" aria-autocomplete="list" aria-expanded="false" aria-controls="${id}-options" autocomplete="off" placeholder="搜索或选择${e(label)}"><button type="button" class="rr-combo-clear" aria-label="清除${e(label)}" title="清除${e(label)}" ${value?'':'hidden'}>×</button><button type="button" class="rr-combo-arrow" aria-label="展开${e(label)}选项" tabindex="-1">⌄</button></div>`;
    const input=root.querySelector('input'),clear=root.querySelector('.rr-combo-clear'),arrow=root.querySelector('.rr-combo-arrow');
    const selectedLabel=()=>items.find(item=>item.value===value)?.label||'全部'+label;
    input.value=selectedLabel();
    const panel=document.createElement('div');panel.className='rr-combo-panel';panel.id=id+'-options';panel.setAttribute('role','listbox');panel.setAttribute('aria-label',label+'选项');
    let filtered=items,active=-1;
    function render(query=''){
      filtered=items.filter(item=>item.label.toLowerCase().includes(query.trim().toLowerCase()));active=-1;
      panel.innerHTML=filtered.length?filtered.map((item,index)=>`<button type="button" role="option" id="${id}-option-${index}" data-combo-option="${index}" aria-selected="${item.value===value}" class="rr-combo-option ${item.value===value?'selected':''}" tabindex="-1">${e(item.label)}${item.value===value?'<span aria-hidden="true">✓</span>':''}</button>`).join(''):'<div class="rr-combo-empty">无匹配'+e(label)+'</div>';
      input.removeAttribute('aria-activedescendant');
      const b=input.getBoundingClientRect(),height=Math.min(260,panel.scrollHeight||260),below=window.innerHeight-b.bottom-8;
      panel.style.width=Math.min(Math.max(b.width,190),window.innerWidth-24)+'px';panel.style.left=Math.max(12,Math.min(b.left,window.innerWidth-parseFloat(panel.style.width)-12))+'px';
      panel.style.top=(below>=height?b.bottom+5:Math.max(8,b.top-height-5))+'px';panel.style.maxHeight=Math.min(260,Math.max(below,b.top-12))+'px';
    }
    function open(){
      if(openCombo?.root!==root){closeCombo();document.body.appendChild(panel);openCombo={root,panel,close:()=>{panel.remove();input.value=selectedLabel();input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');}};}
      input.setAttribute('aria-expanded','true');render();
    }
    function choose(item){if(!item)return;value=item.value;closeCombo();onChange(item.value);}
    input.addEventListener('focus',()=>{input.value='';open();});
    input.addEventListener('click',()=>{if(openCombo?.root!==root)open();});
    input.addEventListener('input',()=>{if(openCombo?.root!==root)open();render(input.value);});
    input.addEventListener('keydown',event=>{
      if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeCombo();}
      else if(event.key==='Tab')closeCombo();
      else if(['ArrowDown','ArrowUp'].includes(event.key)){
        event.preventDefault();if(openCombo?.root!==root)open();if(!filtered.length)return;
        active=active<0?(event.key==='ArrowDown'?0:filtered.length-1):(active+(event.key==='ArrowDown'?1:-1)+filtered.length)%filtered.length;
        panel.querySelectorAll('[role="option"]').forEach((el,i)=>el.classList.toggle('active',i===active));
        input.setAttribute('aria-activedescendant',id+'-option-'+active);panel.querySelectorAll('[role="option"]')[active]?.scrollIntoView({block:'nearest'});
      }else if(event.key==='Enter'&&openCombo?.root===root){event.preventDefault();if(active>=0)choose(filtered[active]);else if(filtered.length===1)choose(filtered[0]);}
    });
    arrow.onclick=()=>{if(openCombo?.root===root)closeCombo();else{input.focus();open();}};
    clear.onclick=()=>choose(items[0]);
    panel.addEventListener('pointerdown',event=>event.preventDefault());
    panel.addEventListener('click',event=>{const option=event.target.closest('[data-combo-option]');if(option)choose(filtered[Number(option.dataset.comboOption)]);});
  }
  function controls(container,{record,point,action,onPoint,onAction,onReset}){
    closeCombo();container.classList.add('point-recognition-controls');
    container.innerHTML='<div class="rr-combo" data-combo-point></div><div class="rr-combo" data-combo-action></div><button type="button" class="point-recognition-reset" data-rec-reset><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 10a9 9 0 1 1 2.6 8.4M3 4v6h6"/></svg>重置</button>';
    combo(container.querySelector('[data-combo-point]'),{label:'点位',options:PointRecognition.points(record).map(p=>({value:p.id,label:p.node.pointName})),value:point,onChange:onPoint});
    combo(container.querySelector('[data-combo-action]'),{label:'动作',options:PointRecognition.actionOptions(record),value:action,onChange:onAction});
    container.querySelector('[data-rec-reset]').onclick=onReset;
  }
  function normalize(record){return [...(record.alerts||[]).map(r=>({...r,type:'alert',title:r.type,_source:r})),...(record.recognitions||[]).map(r=>({...r,type:'normal',title:r.type,_source:r}))].sort((a,b)=>String(b.time||'').localeCompare(String(a.time||'')));}
  function location(item,record){return PointRecognition.associatedPointName(item,record)||'未关联点位';}
  function cards(items,record){return items.map((item,index)=>{
    const isAlert=item.type==='alert',label=isAlert?(item.level||'告警'):'正常',image=item.img||item.originalImg||'';
    const algorithmName=PointRecognition.algorithmNames[item.algorithm]||item.algorithm||'识别结果';
    return `<button type="button" class="rr-record" data-rec-record="${index}" aria-label="查看${e(algorithmName)}详情"><span class="rr-record-image">${image?`<img src="${e(image)}" alt="${e(algorithmName)}抓拍" loading="lazy">`:''}<span class="rr-image-empty" ${image?'hidden':''}>暂无图片</span></span><span class="rr-record-copy"><span class="rr-record-heading"><strong>${e(algorithmName)}</strong><span class="rr-record-tag ${isAlert?'alert':'normal'}">${e(label)}</span></span><span class="rr-record-point">${e(location(item,record))}</span>${item.reading&&item.reading.value!=null?`<span class="rr-record-reading">读数 <b>${e(item.reading.value)} ${e(item.reading.unit||'')}</b> · 阈值 [${e(item.reading.thresholdMin??'—')} ~ ${e(item.reading.thresholdMax??'—')}] ${e(item.reading.unit||'')}</span>`:''}<span class="rr-record-time">${e(item.time||'—')} · ${e(item.device||'—')}</span></span><span class="rr-record-chevron" aria-hidden="true">›</span></button>`;
  }).join('');}
  function mountCards(container,items,record,onOpen){
    container.innerHTML=cards(items,record);container.onclick=event=>{const button=event.target.closest('[data-rec-record]');if(button)onOpen(Number(button.dataset.recRecord));};
    container.querySelectorAll('img').forEach(img=>img.addEventListener('error',()=>{img.hidden=true;img.nextElementSibling.hidden=false;},{once:true}));
  }
  function showDetail(item,record,task){
    closeCombo();if(!document.body.dataset.recognitionInput)document.body.dataset.recognitionInput='pointer';const dialog=document.createElement('dialog');dialog.className='rr-detail';const label=item.type==='alert'?'任务告警详情':'巡检识别详情';
    const pointName = PointRecognition.associatedPointName(item, record);
    const fields = item.type === 'alert'
      ? [['告警类型',item.title||'告警'],['发生时间',item.time||'—'],['发现设备',item.device||task.device||'—']]
      : [['识别类型',PointRecognition.algorithmNames[item.algorithm]||item.algorithm||'—'],['识别结果','正常'],['识别时间',item.time||'—'],['设备',item.device||task.device||'—']];
    fields.push(['关联任务',task.name||'—']);
    if (pointName || item.type !== 'alert') fields.push(['关联点位',pointName||'—']);
    fields.push(['关联地图',item.mapName||task.mapName||'—'],['执行轮次',record.round?'第 '+record.round+' / '+record.plannedRounds+' 轮':'单次执行']);
    const image=item.originalImg||item.img||'';
    dialog.innerHTML=`<header><h2>${label}</h2><button type="button" data-detail-close aria-label="关闭">×</button></header><div class="rr-detail-content"><h3>${e(item.title||'识别结果')}</h3><div class="rr-detail-grid"><div class="rr-detail-photo">${image?`<img src="${e(image)}" alt="现场抓拍">`:''}<span ${image?'hidden':''}>暂无现场抓拍</span></div><div><dl class="al-fields">${fields.map(([k,v])=>`<div><dt>${e(k)}</dt><dd>${e(v)}</dd></div>`).join('')}</dl>${item.reading?`<p class="rr-detail-reading">当次读数 <strong>${e(item.reading.value??'—')} ${e(item.reading.unit||'')}</strong><br>阈值 ${e(item.reading.thresholdMin??'—')} ~ ${e(item.reading.thresholdMax??'—')} ${e(item.reading.unit||'')}</p>`:''}</div></div></div><footer><button type="button" data-detail-close class="point-recognition-reset">关闭</button></footer>`;
    if(item.type==='alert' && window.AlertLinkageUI){
      const grid = dialog.querySelector('.rr-detail-grid');
      const [photo, info] = grid.children;
      const lower = document.createElement('div');
      lower.className = 'al-lower';
      lower.innerHTML = window.AlertLinkageUI.detail(item) + window.AlertLinkageUI.map(item);
      photo.classList.add('al-capture');
      grid.className = 'al-layout al-columns';
      grid.replaceChildren(photo, lower);
      const header = dialog.querySelector('header');
      window.AlertLinkageUI.moveToHeader(info, header);
      header.querySelector('.al-head-info').prepend(dialog.querySelector('.rr-detail-content > h3'));
    }
    const trigger=document.activeElement;dialog.addEventListener('close',()=>{dialog.remove();if(trigger?.isConnected)trigger.focus();},{once:true});dialog.querySelectorAll('[data-detail-close]').forEach(button=>button.onclick=()=>dialog.close());
    const img=dialog.querySelector('img');if(img)img.addEventListener('error',()=>{img.hidden=true;img.nextElementSibling.hidden=false;},{once:true});document.body.appendChild(dialog);dialog.showModal();
  }
  window.RecognitionRecordsUI={controls,cards,mountCards,normalize,showDetail,closeCombo};
})();
