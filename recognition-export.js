/* Offline XLSX writer with real embedded PNG thumbnails & automatic dual-spectrum (IR + Visible) side-by-side stitching. */
(function () {
  const encoder = new TextEncoder();
  const xml = v => String(v ?? '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));

  const crcTable = Array.from({ length: 256 }, (_, n) => {
    for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  });
  function crc(bytes) {
    let n = 0xffffffff;
    for (const b of bytes) n = crcTable[(n ^ b) & 255] ^ (n >>> 8);
    return (n ^ 0xffffffff) >>> 0;
  }
  function zipHeader(length, values) {
    const bytes = new Uint8Array(length);
    const view = new DataView(bytes.buffer);
    for (const [offset, value, size] of values) {
      size === 2 ? view.setUint16(offset, value, true) : view.setUint32(offset, value, true);
    }
    return bytes;
  }
  function zip(files) {
    const chunks = [];
    const central = [];
    let offset = 0;
    let centralSize = 0;
    for (const [path, body] of Object.entries(files)) {
      const name = encoder.encode(path);
      const data = body instanceof Uint8Array ? body : encoder.encode(body);
      const checksum = crc(data);
      chunks.push(
        zipHeader(30, [
          [0, 0x04034b50, 4], [4, 20, 2], [6, 0x800, 2],
          [14, checksum, 4], [18, data.length, 4], [22, data.length, 4], [26, name.length, 2]
        ]),
        name,
        data
      );
      const dir = zipHeader(46, [
        [0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x800, 2],
        [16, checksum, 4], [20, data.length, 4], [24, data.length, 4], [28, name.length, 2], [42, offset, 4]
      ]);
      central.push(dir, name);
      centralSize += dir.length + name.length;
      offset += 30 + name.length + data.length;
    }
    return new Blob(
      [
        ...chunks,
        ...central,
        zipHeader(22, [
          [0, 0x06054b50, 4], [8, central.length / 2, 2], [10, central.length / 2, 2],
          [12, centralSize, 4], [16, offset, 4]
        ])
      ],
      { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }
    );
  }

  function colLetter(index) {
    let s = '';
    for (let n = index + 1; n; n = Math.floor((n - 1) / 26)) {
      s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
    }
    return s;
  }

  function loadImage(src) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function drawCover(ctx, img, x, y, w, h) {
    const iw = img.naturalWidth || img.width || 1;
    const ih = img.naturalHeight || img.height || 1;
    const scale = Math.max(w / iw, h / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    ctx.restore();
  }

  function drawCornerBadge(ctx, text, x, y, dotColor) {
    ctx.save();
    ctx.font = 'bold 11px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    const tw = ctx.measureText(text).width;
    const bw = tw + 20;
    const bh = 18;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(x, y, bw, bh);
    ctx.beginPath();
    ctx.arc(x + 8, y + bh / 2, 3, 0, Math.PI * 2);
    ctx.fillStyle = dotColor;
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + 15, y + bh / 2 + 0.5);
    ctx.restore();
  }

  async function canvasToPngBytes(canvas) {
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const b64 = dataUrl.split(',')[1];
      if (!b64) return null;
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return bytes;
    } catch {
      return null;
    }
  }

  // Render either a side-by-side stitched dual-spectrum image (IR + Visible) or single capture as PNG bytes
  async function renderRecordImagePng(record) {
    const irSrc = record.irImg || '';
    const vlSrc = record.visibleImg || '';
    if (irSrc && vlSrc) {
      const [irImg, vlImg] = await Promise.all([loadImage(irSrc), loadImage(vlSrc)]);
      if (irImg && vlImg) {
        const w = 360, h = 112, gap = 4, half = (w - gap) / 2;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        drawCover(ctx, irImg, 0, 0, half, h);
        drawCornerBadge(ctx, '红外', 4, 4, '#FB923C');
        drawCover(ctx, vlImg, half + gap, 0, half, h);
        drawCornerBadge(ctx, '可见光', half + gap + 4, 4, '#38BDF8');
        return canvasToPngBytes(canvas);
      }
    }
    const singleSrc = record.img || record.originalImg || irSrc || vlSrc;
    if (!singleSrc) return null;
    const singleImg = await loadImage(singleSrc);
    if (!singleImg) return null;
    const w = 210, h = 112;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#F1F5F9';
    ctx.fillRect(0, 0, w, h);
    drawCover(ctx, singleImg, 0, 0, w, h);
    return canvasToPngBytes(canvas);
  }

  function formatReadingText(r) {
    const val = r.maxTemp ?? r.reading?.maxTemp ?? r.reading?.value;
    if (val == null || val === '') return '';
    const unit = r.reading?.unit || (r.algorithm === 'thermal' ? '°C' : '');
    const base = `${val}${unit ? ' ' + unit : ''}`;
    const min = r.reading?.thresholdMin;
    const max = r.reading?.thresholdMax;
    if (min != null || max != null) {
      return `${base}（阈值 ${min ?? '—'}~${max ?? '—'}${unit ? ' ' + unit : ''}）`;
    }
    return base;
  }

  function build(items, isAlert, { algorithmName, resultLabel, statusLabel }) {
    const headers = isAlert
      ? ['图片', '告警类型', '告警级别', '读数', '状态', '发生时间', '设备名称', '任务名称', '关联点位']
      : ['图片', '算法类型', '识别结果', '读数', '状态', '发生时间', '设备名称', '任务名称', '关联点位'];

    const rows = items.map(r => {
      const readingText = formatReadingText(r);
      const statusText = typeof statusLabel === 'function' ? statusLabel(r) : (r.status || '');
      const pointText = r.pointName || (r.pointId ? '未提供点位名称' : '未关联点位');
      const imgFallback = (r.irImg && r.visibleImg)
        ? '红外+可见光双图'
        : (r.originalImg || r.img ? '' : '无图');
      if (isAlert) {
        return [
          imgFallback,
          r.type || algorithmName(r.algorithm),
          r.level || '',
          readingText,
          statusText,
          r.time || '',
          r.device || '',
          r.taskName || '',
          pointText
        ];
      }
      return [
        imgFallback,
        algorithmName(r.algorithm),
        typeof resultLabel === 'function' ? resultLabel(r) : (r.status || '正常'),
        readingText,
        statusText,
        r.time || '',
        r.device || '',
        r.taskName || '',
        pointText
      ];
    });
    return { headers, rows };
  }

  async function buildWithImages(items, isAlert, helpers) {
    const { headers, rows } = build(items, isAlert, helpers);
    const images = await Promise.all(items.map(r => renderRecordImagePng(r)));
    // Clear placeholder text when PNG image successfully embeds in Column A
    images.forEach((png, idx) => {
      if (png) rows[idx][0] = '';
    });
    return { headers, rows, images };
  }

  function workbook(headers, rows, sheetName, images) {
    const colWidths = [34, 16, 12, 24, 12, 22, 22, 22, 22];
    const last = colLetter(headers.length - 1) + (rows.length + 1);
    const imgList = Array.isArray(images) ? images : [];
    const embedded = [];

    const rowXml = [headers, ...rows].map((row, i) => {
      const hasImg = i > 0 && Boolean(imgList[i - 1]);
      if (hasImg) embedded.push({ rowIdx: i, png: imgList[i - 1] });
      const rowAttrs = i === 0
        ? `r="1" ht="28" customHeight="1"`
        : hasImg
          ? `r="${i + 1}" ht="72" customHeight="1"`
          : `r="${i + 1}" ht="24" customHeight="1"`;
      const cells = row.map((value, j) =>
        `<c r="${colLetter(j)}${i + 1}" s="${i ? 0 : 1}" t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`
      ).join('');
      return `<row ${rowAttrs}>${cells}</row>`;
    }).join('');

    const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const hasDrawings = embedded.length > 0;

    const files = {
      '[Content_Types].xml':
        declaration +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        (hasDrawings ? '<Default Extension="png" ContentType="image/png"/>' : '') +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        (hasDrawings ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : '') +
        '</Types>',
      '_rels/.rels':
        declaration +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        '</Relationships>',
      'xl/workbook.xml':
        declaration +
        `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
        `<sheets><sheet name="${xml(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      'xl/_rels/workbook.xml.rels':
        declaration +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
        '</Relationships>',
      'xl/styles.xml':
        declaration +
        '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        '<fonts count="2"><font><sz val="11"/><name val="Microsoft YaHei"/></font><font><b/><sz val="11"/><name val="Microsoft YaHei"/></font></fonts>' +
        '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF2F5FA"/><bgColor indexed="64"/></patternFill></fill></fills>' +
        '<borders count="1"><border/></borders>' +
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
        '<cellXfs count="2">' +
        '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
        '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
        '</cellXfs>' +
        '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
        '</styleSheet>',
      'xl/worksheets/sheet1.xml':
        declaration +
        `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
        `<dimension ref="A1:${last}"/>` +
        `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
        `<sheetFormatPr defaultRowHeight="24"/>` +
        `<cols>${headers.map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="${colWidths[i] || 20}" customWidth="1"/>`).join('')}</cols>` +
        `<sheetData>${rowXml}</sheetData>` +
        `<autoFilter ref="A1:${last}"/>` +
        (hasDrawings ? '<drawing r:id="rId1"/>' : '') +
        `</worksheet>`
    };

    if (hasDrawings) {
      files['xl/worksheets/_rels/sheet1.xml.rels'] =
        declaration +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>' +
        '</Relationships>';

      const drawingRels = [];
      const anchors = [];
      embedded.forEach((item, idx) => {
        const imgNum = idx + 1;
        const rId = `rId${imgNum}`;
        files[`xl/media/image${imgNum}.png`] = item.png;
        drawingRels.push(
          `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image${imgNum}.png"/>`
        );
        anchors.push(
          `<xdr:twoCellAnchor editAs="oneCell">` +
          `<xdr:from><xdr:col>0</xdr:col><xdr:colOff>45720</xdr:colOff><xdr:row>${item.rowIdx}</xdr:row><xdr:rowOff>38100</xdr:rowOff></xdr:from>` +
          `<xdr:to><xdr:col>1</xdr:col><xdr:colOff>-45720</xdr:colOff><xdr:row>${item.rowIdx + 1}</xdr:row><xdr:rowOff>-38100</xdr:rowOff></xdr:to>` +
          `<xdr:pic>` +
          `<xdr:nvPicPr><xdr:cNvPr id="${imgNum + 1}" name="Picture ${imgNum}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>` +
          `<xdr:blipFill><a:blip r:embed="${rId}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>` +
          `<xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr>` +
          `</xdr:pic><xdr:clientData/></xdr:twoCellAnchor>`
        );
      });

      files['xl/drawings/_rels/drawing1.xml.rels'] =
        declaration +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${drawingRels.join('')}</Relationships>`;

      files['xl/drawings/drawing1.xml'] =
        declaration +
        `<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
        anchors.join('') +
        `</xdr:wsDr>`;
    }

    return zip(files);
  }

  function download(headers, rows, name, images) {
    const blob = workbook(headers, rows, name, images);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name + '_' + new Date().toLocaleDateString('sv-SE') + '.xlsx';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  window.RecognitionExport = { workbook, build, buildWithImages, download };
})();
