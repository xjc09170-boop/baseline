/* Narrow message bridge; never receives or executes instructions from the host. */
(() => {
  window.repairConfirm=message=>new Promise(resolve=>{
    const dialog=document.createElement('dialog');dialog.className='repair-local-confirm';dialog.setAttribute('aria-labelledby','repairLocalTitle');
    dialog.innerHTML='<h2 id="repairLocalTitle">确认操作</h2><p></p><div class="repair-local-actions"><button type="button" data-cancel>取消</button><button type="button" class="primary" data-confirm>确认</button></div>';
    dialog.querySelector('p').textContent=message;
    const done=value=>{dialog.close();dialog.remove();resolve(value);};
    dialog.querySelector('[data-cancel]').onclick=()=>done(false);dialog.querySelector('[data-confirm]').onclick=()=>done(true);
    dialog.addEventListener('cancel',event=>{event.preventDefault();done(false);});
    document.body.append(dialog);dialog.showModal();dialog.querySelector('[data-cancel]').focus();
  });
  document.addEventListener('keydown',event=>{
    if(document.querySelector('dialog[open]'))return;
    if(event.key==='Escape' && document.activeElement?.id!=='canvas') {
      event.preventDefault();parent.postMessage({type:'patrol-repair:close'},'*');
    }
    if(event.key==='Tab') {
      const items=[...document.querySelectorAll('button:not(:disabled),input:not([hidden]),select:not(:disabled),summary,canvas')].filter(e=>e.getClientRects().length);
      if((event.shiftKey && document.activeElement===items[0]) || (!event.shiftKey && document.activeElement===items.at(-1))) {
        event.preventDefault();parent.postMessage({type:'patrol-repair:focus-close'},'*');
      }
    }
  });
})();
