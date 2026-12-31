(() => {
  const labels = { idle:'未触发联动', running:'联动执行中', success:'联动成功', partial:'部分失败', failed:'联动失败', unknown:'暂无联动记录', timeout:'超时', pending:'待执行' };
  const actionResults = { success:'成功', failed:'失败', timeout:'失败' };
  const algorithmNames = { helmet:'安全帽识别', uniform:'反光衣识别', door:'卷帘门识别', gauge:'仪表读数', thermal:'温度上报', fire:'烟火识别', face:'人脸识别', plate:'车牌识别' };
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function status(record) {
    if (!record) return 'unknown';
    const actions = record.actions || [];
    if (!actions.length) return 'idle';
    if (actions.some(action => ['pending','running'].includes(action.status))) return 'running';
    const successes = actions.filter(action => action.status === 'success').length;
    return successes === actions.length ? 'success' : successes ? 'partial' : 'failed';
  }
  function badge(key, label = labels[key]) {
    return `<span class="al-badge al-${escape(key)}">${escape(label)}</span>`;
  }
  function execution(alert) { return alert.linkageExecution ?? alert._source?.linkageExecution; }
  function tag(alert) { return badge(status(execution(alert))); }
  function detail(alert) {
    const record = execution(alert);
    const actions = (record?.actions || []).filter(action => Object.hasOwn(actionResults, action.status));
    return `<section class="al-panel"><header><strong>联动执行</strong></header>
      ${actions.length ? `<ul aria-label="动作与执行状态">${actions.map(action =>
        `<li><strong>${escape(action.name)}</strong>${badge(action.status === 'success' ? 'success' : 'failed', actionResults[action.status])}</li>`).join('')}</ul>` :
        `<p>${labels[record && !record.actions?.length ? 'idle' : 'unknown']}</p>`}
    </section>`;
  }
  function map(alert) {
    const x = alert.grid?.x, y = alert.grid?.y;
    const hasPosition = Number.isFinite(x) && Number.isFinite(y);
    const marker = hasPosition
      ? `<span class="al-map-pin" style="left:${Math.max(0,Math.min(100,x))}%;top:${Math.max(0,Math.min(100,y))}%"></span>`
      : '<span class="al-map-empty">暂无定位坐标</span>';
    return `<section class="al-map-card"><strong>定位地图</strong><div class="al-map-view">${marker}</div></section>`;
  }
  function thermalHotspot(record) {
    const hotspot = record.reading?.hotspot;
    if (record.algorithm !== 'thermal' || !hotspot) return '';
    const { x, y, value } = hotspot;
    const inFrame = coordinate => Number.isFinite(coordinate) && coordinate >= 0 && coordinate <= 1;
    if (!inFrame(x) || !inFrame(y)) return '';
    const temperature = Number.isFinite(value)
      ? `${value} ${hotspot.unit || record.reading.unit || ''}`.trim() : '';
    return `<al-thermal-hotspot data-x="${x}" data-y="${y}" hidden>
      <span class="al-thermal-dot" role="img" aria-label="最高温点"></span>
      ${temperature ? `<span class="al-thermal-label">${escape(temperature)}</span>` : ''}
    </al-thermal-hotspot>`;
  }
  class ThermalHotspot extends HTMLElement {
    connectedCallback() {
      this.image = this.closest('.al-thermal-capture')?.querySelector('img');
      if (!this.image) return;
      this.position = () => {
        const img = this.image;
        const scale = Math.min(img.offsetWidth / img.naturalWidth, img.offsetHeight / img.naturalHeight);
        this.hidden = !img.complete || !Number.isFinite(scale) || scale <= 0;
        if (this.hidden) return;
        const width = img.naturalWidth * scale;
        const height = img.naturalHeight * scale;
        const left = img.offsetLeft + (img.offsetWidth - width) / 2;
        const top = img.offsetTop + (img.offsetHeight - height) / 2;
        const x = left + Number(this.dataset.x) * width;
        const y = top + Number(this.dataset.y) * height;
        const dot = this.querySelector('.al-thermal-dot');
        dot.style.left = x + 'px';
        dot.style.top = y + 'px';
        const label = this.querySelector('.al-thermal-label');
        if (!label) return;
        const horizontalGap = 11;
        const right = left + width;
        const bottom = top + height;
        const preferredLeft = x + horizontalGap + label.offsetWidth <= right
          ? x + horizontalGap : x - horizontalGap - label.offsetWidth;
        label.style.left = Math.max(left, preferredLeft) + 'px';
        label.style.top = Math.max(top, Math.min(y - label.offsetHeight / 2, bottom - label.offsetHeight)) + 'px';
      };
      this.image.addEventListener('load', this.position);
      this.image.addEventListener('error', this.position);
      this.observer = new ResizeObserver(this.position);
      this.observer.observe(this.image);
      this.position();
    }
    disconnectedCallback() {
      this.observer?.disconnect();
      this.image?.removeEventListener('load', this.position);
      this.image?.removeEventListener('error', this.position);
    }
  }
  customElements.define('al-thermal-hotspot', ThermalHotspot);
  function alarmDetail(alert, { algorithmName, canHandle, recognition = false, alwaysShowLinkage = false } = {}) {
    const isPoint = Boolean(alert.pointId || alert.pointName);
    const title = algorithmName || algorithmNames[alert.algorithm] || alert.algorithm || (recognition ? '识别详情' : '告警详情');
    const type = alert.title || alert.type;
    const statusText = alert.closedReason === 'false_alarm' || ['误报关闭', '误报'].includes(alert.status) ? '误报'
      : alert.confirmedAt || ['已确认', '正报'].includes(alert.status) ? '正报' : alert.status || '待处理';
    const grade = { 紧急:'failed', 警告:'timeout', 提示:'running' }[alert.level] || 'unknown';
    const image = alert.originalImg || alert.img || alert.irImg;
    const irImg = alert.irImg || (alert.algorithm === 'thermal' ? image : '');
    const visibleImg = alert.visibleImg || '';
    const hasDualSpectrum = Boolean(irImg && visibleImg);
    const reading = recognition && alert.algorithm === 'door' ? null : alert.reading;
    const maxTemp = alert.maxTemp ?? reading?.maxTemp ?? (alert.algorithm === 'thermal' ? reading?.value : null);
    const badges = recognition ? badge('success', '正常') : [
      alert.level ? badge(grade, alert.level) : '',
      badge({正报:'success', 误报:'unknown'}[statusText] || 'timeout', statusText)
    ].join('');
    const fields = [
      type && type !== title && [recognition ? '识别类型' : '告警类型', type],
      maxTemp != null && ['最高温度', `${maxTemp} ${reading?.unit || '°C'}`.trim(), 'max-temp'],
      [recognition ? '识别时间' : '发生时间', alert.time, 'time'],
      ['发现设备', alert.device],
      ['关联任务', alert.taskName],
      alert.pointName && ['关联点位', alert.pointName],
      ['关联地图', alert.mapName || alert.map],
      alert.plateNumber && ['车牌号', alert.plateNumber],
      reading?.value != null && maxTemp == null && ['当次读数', `${reading.value} ${reading.unit || ''}`.trim()],
      reading?.value != null && (reading.thresholdMin != null || reading.thresholdMax != null)
        && ['阈值范围', `${reading.thresholdMin ?? '—'}～${reading.thresholdMax ?? '—'} ${reading.unit || ''}`.trim()]
    ].filter(Boolean);
    const photoHtml = hasDualSpectrum
      ? `<div class="al-dual-col">
          <div class="al-alarm-photo al-dual-photo">
            <figure class="al-dual-pane al-thermal-capture" data-zoom="1">
              <figcaption class="al-dual-tag al-dual-tag--ir"><span class="al-dual-dot"></span>红外图</figcaption>
              <img src="${escape(irImg)}" alt="红外热成像抓拍">${thermalHotspot(alert)}
              <div class="al-dual-zoom" aria-label="缩放红外图">
                <button type="button" data-dual-zoom="-0.25" aria-label="缩小">−</button>
                <span class="al-dual-zoom-val">100%</span>
                <button type="button" data-dual-zoom="0.25" aria-label="放大">+</button>
              </div>
            </figure>
            <figure class="al-dual-pane" data-zoom="1">
              <figcaption class="al-dual-tag al-dual-tag--vl"><span class="al-dual-dot"></span>可见光图</figcaption>
              <img src="${escape(visibleImg)}" alt="可见光现场抓拍">
              <div class="al-dual-zoom" aria-label="缩放可见光图">
                <button type="button" data-dual-zoom="-0.25" aria-label="缩小">−</button>
                <span class="al-dual-zoom-val">100%</span>
                <button type="button" data-dual-zoom="0.25" aria-label="放大">+</button>
              </div>
            </figure>
          </div>
          <div class="al-dual-caption">红外热成像与可见光同步抓拍（支持按钮或滚轮缩放）</div>
        </div>`
      : `<div class="al-alarm-photo al-thermal-capture"><span>暂无现场抓拍</span>${image ? `<img src="${escape(image)}" alt="${recognition ? '识别抓拍' : '告警抓拍'}">${thermalHotspot(alert)}` : ''}</div>`;
    const showLinkage = !recognition || alwaysShowLinkage;
    return `<header class="al-alarm-header">
      <div class="al-alarm-heading"><h2 id="al-alarm-title">${escape(title)}</h2>
        ${badges}
        <button type="button" class="al-alarm-close" data-alarm-action="close" aria-label="关闭">×</button>
      </div>
      <dl class="al-alarm-fields">${fields.map(([label, value, kind]) => `<div${kind === 'time' ? ' class="al-alarm-time"' : kind === 'max-temp' ? ' class="al-alarm-max-temp"' : ''}><dt>${label}</dt><dd title="${escape(value || '—')}">${escape(value || '—')}</dd></div>`).join('')}</dl>
    </header>
    <div class="al-alarm-body">
      ${photoHtml}
      <div class="al-alarm-side${showLinkage ? '' : ' al-alarm-side-map-only'}">${showLinkage ? detail(alert) : ''}${map(isPoint ? alert : {})}</div>
    </div>
    <footer class="al-alarm-footer">
      <button type="button" class="al-alarm-button primary" data-alarm-action="download"${image ? '' : ' disabled title="该记录暂无可下载的抓拍图片"'}>下载图片</button>
      ${canHandle ? '<button type="button" class="al-alarm-button success" data-alarm-action="confirm">正报</button><button type="button" class="al-alarm-button" data-alarm-action="false">误报</button>' : ''}
    </footer>`;
  }
  async function downloadCapture(alert) {
    const url = alert.originalImg || alert.img;
    if (!url) return false;
    const device = (alert.device || 'alert').replace(/[\\/:*?"<>|]/g, '_');
    const time = (alert.time || '').replace(/[\s:]/g, '-');
    const ext = url.match(/\.(jpg|jpeg|png|gif|webp)(\?|$)/i)?.[1] || 'jpg';
    try {
      const response = await fetch(url, { mode:'cors' });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const objectUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = `${device}_${time}_${alert.id}.${ext}`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      return true;
    } catch (_) {
      window.open(url, '_blank', 'noopener');
      return false;
    }
  }
  function moveToHeader(info, header) {
    if (!info) return;
    let container = header.querySelector('.al-head-info');
    if (!container) {
      container = document.createElement('div');
      container.className = 'al-head-info';
      header.append(container);
    }
    container.replaceChildren(info);
  }
  document.addEventListener('click', event => {
    const zoomBtn = event.target.closest?.('[data-dual-zoom]');
    if (!zoomBtn) return;
    event.stopPropagation();
    const pane = zoomBtn.closest('.al-dual-pane');
    if (!pane) return;
    const cur = parseFloat(pane.dataset.zoom || '1') || 1;
    const next = Math.min(3, Math.max(1, +(cur + parseFloat(zoomBtn.dataset.dualZoom)).toFixed(2)));
    pane.dataset.zoom = String(next);
    const img = pane.querySelector('img');
    if (img) img.style.transform = `scale(${next})`;
    const val = pane.querySelector('.al-dual-zoom-val');
    if (val) val.textContent = `${Math.round(next * 100)}%`;
  });
  document.addEventListener('wheel', event => {
    const pane = event.target.closest?.('.al-dual-pane');
    if (!pane) return;
    event.preventDefault();
    const cur = parseFloat(pane.dataset.zoom || '1') || 1;
    const delta = event.deltaY < 0 ? 0.2 : -0.2;
    const next = Math.min(3, Math.max(1, +(cur + delta).toFixed(2)));
    pane.dataset.zoom = String(next);
    const img = pane.querySelector('img');
    if (img) img.style.transform = `scale(${next})`;
    const val = pane.querySelector('.al-dual-zoom-val');
    if (val) val.textContent = `${Math.round(next * 100)}%`;
  }, { passive: false });
  document.addEventListener('error', event => {
    if (event.target.matches?.('.al-thermal-capture > img')) event.target.hidden = true;
  }, true);
  window.AlertLinkageUI = { status, tag, detail, map, alarmDetail, downloadCapture, moveToHeader, thermalHotspot };
})();
