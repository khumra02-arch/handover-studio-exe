/* Visual template designer: drag / resize / snap, layers, properties, undo / redo. */
(function (root) {
  'use strict';
  const { t, icon, $, $$, esc, html, toast, modal, confirmBox, readImageFile, pickFile, debounce } = root.UI;
  const C = root.Core;
  const R = root.Render;
  const St = root.Store;
  const { S } = St;
  const MM = R.MM;

  const D = { tpl: null, saved: '', sel: [], zoom: 1, snap: true, grid: true, undo: [], redo: [], preview: false, tab: 'element', left: 'add', scale: true, clip: null, lastKey: '', lastT: 0 };
  let el$ = null; // view root
  const sizeOf = () => C.slipSize(D.tpl);
  const byId = (id) => D.tpl.elements.find((e) => e.id === id);
  const selEls = () => D.sel.map(byId).filter(Boolean);
  const dirty = () => JSON.stringify(D.tpl) !== D.saved;

  const TYPES = [
    ['text', 'Text', 'text'], ['field', 'Field line', 'field'], ['date', 'Date', 'calendar'], ['table', 'Table', 'table'],
    ['image', 'Logo / image', 'image'], ['serial', 'Serial no.', 'serial'], ['qr', 'QR code', 'qr'], ['barcode', 'Barcode', 'barcode'],
    ['uid', 'Unique ID', 'uid'], ['rect', 'Box', 'rect'], ['line', 'Line', 'line'],
  ];
  const TOKENS = ['{serial}', '{uid}', '{date}', '{company}', '{companyEn}', '{page}', '{pages}', '{city}'];
  const COLOR_TOKENS = ['primary', 'accent', 'text', 'muted', 'line', 'tint', 'white'];

  /* ---------- property schema ---------- */
  const W_OPTS = [['400', 'Regular'], ['600', 'Semi-bold'], ['700', 'Bold'], ['800', 'Extra bold']];
  const DASH = [['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted']];
  const DIRS = [['auto', 'Auto'], ['rtl', 'Right to left'], ['ltr', 'Left to right']];
  const FONTS = Object.keys(R.FONTS).map((f) => [f, f]);
  const SCHEMA = {
    text: [
      { k: 'text', l: 'Text', type: 'area', tokens: true }, { k: 'size', l: 'Size (pt)', type: 'num', min: 4, max: 80, step: 0.5 }, { k: 'weight', l: 'Weight', type: 'select', o: W_OPTS, num: true },
      { k: 'color', l: 'Colour', type: 'color' }, { k: 'align', l: 'Align', type: 'seg', o: [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']] }, { k: 'valign', l: 'Vertical', type: 'seg', o: [['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']] },
      { k: 'dir', l: 'Direction', type: 'select', o: DIRS }, { k: 'font', l: 'Font', type: 'select', o: [['', 'Template font']].concat(FONTS) },
      { k: 'bg', l: 'Background', type: 'color', none: true }, { k: 'radius', l: 'Corner radius', type: 'num', min: 0, max: 20, step: 0.5 }, { k: 'border', l: 'Border', type: 'color', none: true }, { k: 'pad', l: 'Side padding', type: 'num', min: 0, max: 20, step: 0.5 },
    ],
    field: [
      { k: 'label', l: 'Label', type: 'text' }, { k: 'value', l: 'Default value', type: 'text' }, { k: 'size', l: 'Size (pt)', type: 'num', min: 4, max: 40, step: 0.5 }, { k: 'weight', l: 'Weight', type: 'select', o: W_OPTS, num: true },
      { k: 'color', l: 'Label colour', type: 'color' }, { k: 'line', l: 'Line style', type: 'select', o: DASH.concat([['none', 'None']]) }, { k: 'lineColor', l: 'Line colour', type: 'color' }, { k: 'dir', l: 'Direction', type: 'select', o: DIRS }, { k: 'labelW', l: 'Fixed label width (mm)', type: 'num', min: 0, max: 200, step: 1 },
    ],
    date: [
      { k: 'label', l: 'Label', type: 'text' }, { k: 'size', l: 'Size (pt)', type: 'num', min: 4, max: 40, step: 0.5 }, { k: 'weight', l: 'Weight', type: 'select', o: W_OPTS, num: true },
      { k: 'color', l: 'Colour', type: 'color' }, { k: 'line', l: 'Line style', type: 'select', o: DASH }, { k: 'dir', l: 'Direction', type: 'select', o: DIRS },
    ],
    image: [
      { k: 'src', l: 'Image', type: 'imgsrc' }, { k: 'fit', l: 'Fit', type: 'select', o: [['contain', 'Contain'], ['cover', 'Cover'], ['fill', 'Stretch']] }, { k: 'opacity', l: 'Opacity', type: 'num', min: 0, max: 1, step: 0.05 }, { k: 'radius', l: 'Corner radius', type: 'num', min: 0, max: 20, step: 0.5 },
    ],
    qr: [
      { k: 'data', l: 'Encodes', type: 'text', tokens: true }, { k: 'color', l: 'Colour', type: 'color' }, { k: 'bg', l: 'Background', type: 'color', none: true }, { k: 'pad', l: 'Padding (mm)', type: 'num', min: 0, max: 5, step: 0.2 }, { k: 'radius', l: 'Corner radius', type: 'num', min: 0, max: 10, step: 0.5 }, { k: 'border', l: 'Border', type: 'color', none: true },
    ],
    barcode: [
      { k: 'data', l: 'Encodes', type: 'text', tokens: true }, { k: 'color', l: 'Colour', type: 'color' }, { k: 'showText', l: 'Show text below', type: 'bool' }, { k: 'size', l: 'Text size (pt)', type: 'num', min: 4, max: 14, step: 0.5 },
    ],
    serial: [
      { k: 'style', l: 'Style', type: 'select', o: [['badge', 'Badge'], ['boxed', 'Outlined box'], ['plain', 'Plain text']] }, { k: 'label', l: 'Small label', type: 'text' }, { k: 'size', l: 'Size (pt)', type: 'num', min: 5, max: 60, step: 0.5 },
      { k: 'weight', l: 'Weight', type: 'select', o: W_OPTS, num: true }, { k: 'color', l: 'Colour', type: 'color' }, { k: 'bg', l: 'Background', type: 'color', none: true }, { k: 'border', l: 'Border colour', type: 'color' }, { k: 'radius', l: 'Corner radius', type: 'num', min: 0, max: 20, step: 0.5 }, { k: 'dir', l: 'Label side', type: 'select', o: [['ltr', 'Label after number'], ['rtl', 'Label before number']] },
    ],
    uid: [
      { k: 'label', l: 'Prefix text', type: 'text' }, { k: 'size', l: 'Size (pt)', type: 'num', min: 4, max: 20, step: 0.5 }, { k: 'weight', l: 'Weight', type: 'select', o: W_OPTS, num: true }, { k: 'color', l: 'Colour', type: 'color' }, { k: 'align', l: 'Align', type: 'seg', o: [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']] },
    ],
    rect: [
      { k: 'fill', l: 'Fill', type: 'color', none: true }, { k: 'fill2', l: 'Gradient to', type: 'color', none: true }, { k: 'angle', l: 'Gradient angle', type: 'num', min: 0, max: 360, step: 5 }, { k: 'stroke', l: 'Border', type: 'color', none: true }, { k: 'strokeW', l: 'Border width (mm)', type: 'num', min: 0.1, max: 3, step: 0.1 },
      { k: 'dash', l: 'Border style', type: 'select', o: DASH }, { k: 'radius', l: 'Corner radius', type: 'num', min: 0, max: 30, step: 0.5 }, { k: 'shadow', l: 'Soft shadow', type: 'bool' },
    ],
    line: [
      { k: 'stroke', l: 'Colour', type: 'color' }, { k: 'strokeW', l: 'Thickness (mm)', type: 'num', min: 0.1, max: 4, step: 0.1 }, { k: 'dash', l: 'Style', type: 'select', o: DASH }, { k: 'vertical', l: 'Vertical', type: 'bool' },
    ],
    table: [
      { k: 'rows', l: 'Rows', type: 'num', min: 1, max: 60, step: 1 }, { k: 'headerH', l: 'Header height (mm)', type: 'num', min: 3, max: 30, step: 0.5 }, { k: 'size', l: 'Cell text (pt)', type: 'num', min: 4, max: 20, step: 0.5 }, { k: 'headerSize', l: 'Header text (pt)', type: 'num', min: 4, max: 20, step: 0.5 },
      { k: 'headerBg', l: 'Header colour', type: 'color' }, { k: 'headerColor', l: 'Header text colour', type: 'color' }, { k: 'zebra', l: 'Alternate row shading', type: 'bool' }, { k: 'border', l: 'Grid colour', type: 'color' }, { k: 'borderW', l: 'Grid width (mm)', type: 'num', min: 0.05, max: 1, step: 0.05 },
      { k: 'radius', l: 'Corner radius', type: 'num', min: 0, max: 10, step: 0.5 }, { k: 'dir', l: 'Direction', type: 'select', o: DIRS }, { k: 'startNo', l: 'First row number', type: 'num', min: 0, max: 999, step: 1 },
      { k: 'totalRow', l: 'Total row', type: 'bool' }, { k: 'totalLabel', l: 'Total label', type: 'text', when: (e) => e.totalRow }, { k: 'totalSpan', l: 'Label spans columns', type: 'num', min: 1, max: 12, step: 1, when: (e) => e.totalRow }, { k: 'totalH', l: 'Total row height (mm)', type: 'num', min: 3, max: 20, step: 0.5, when: (e) => e.totalRow },
    ],
  };

  const DEFAULTS = (type, s) => ({
    text: { w: 50, h: 7, text: 'Text', size: 10, weight: 600, align: 'center', color: '$text' },
    field: { w: 80, h: 6, label: 'Label :', size: 9, weight: 700, line: 'dotted' },
    date: { w: 60, h: 6, label: 'Date :', size: 9, weight: 700 },
    table: { w: s.w - 6, h: Math.min(50, s.h - 20), rows: 5, headerH: 6, totalRow: false, size: 9, headerSize: 8, headerBg: '$primary', headerColor: '$white', zebra: true, border: '$line', borderW: 0.2, radius: 1.5, cols: [{ title: 'No.', w: 8, kind: 'index' }, { title: 'Description', w: 40 }, { title: 'Qty', w: 14 }] },
    image: { w: 28, h: 12, src: 'logo', fit: 'contain' },
    serial: { w: 42, h: 10, style: 'boxed', size: 11, label: 'No.', color: '$primary', bg: '$white', border: '$primary', radius: 1.5 },
    qr: { w: 14, h: 14, data: '{uid}', color: '$primary', pad: 0 },
    barcode: { w: 50, h: 9, data: '{serial}', color: '#111111', size: 6, showText: true },
    uid: { w: 55, h: 4, label: 'UID  ', size: 6.5, weight: 700, color: '$primary', align: 'left' },
    rect: { w: 60, h: 20, fill: '$tint', stroke: '$line', strokeW: 0.3, radius: 1.5 },
    line: { w: 80, h: 2, stroke: '$line', strokeW: 0.3 },
  }[type]);

  /* ---------- undo ---------- */
  function pushUndo() { D.undo.push(JSON.stringify(D.tpl)); if (D.undo.length > 100) D.undo.shift(); D.redo = []; updateToolbar(); }
  function touch(key) {
    const now = Date.now();
    if (key !== D.lastKey || now - D.lastT > 700) pushUndo();
    D.lastKey = key; D.lastT = now;
  }
  function restore(json) {
    D.tpl = JSON.parse(json);
    D.sel = D.sel.filter((id) => byId(id));
    redrawAll();
  }
  function undo() { if (!D.undo.length) return; D.redo.push(JSON.stringify(D.tpl)); restore(D.undo.pop()); D.lastKey = ''; }
  function redo() { if (!D.redo.length) return; D.undo.push(JSON.stringify(D.tpl)); restore(D.redo.pop()); D.lastKey = ''; }

  /* ---------- rendering ---------- */
  function sampleCtx() {
    const seq = St.seqById(D.tpl.sequenceId);
    const base = seq ? C.effectiveNext(seq) : 1;
    return { seq, base };
  }
  function designCtx(i) {
    const { seq, base } = sampleCtx();
    const serial = seq ? C.formatSerial(seq, base + (i || 0)) : 'K2026/0001';
    return St.ctx({ serial, uid: (D.tpl.uidPrefix || 'HS') + '-A1B2-C3D4-E', design: true, noGuides: true, fillDate: false, dateObj: new Date() });
  }

  function layoutStage() {
    const s = sizeOf();
    const stage = $('.dz-stage', el$);
    const w = s.w * MM * D.zoom, h = s.h * MM * D.zoom;
    stage.style.width = Math.round(w + 120) + 'px';
    stage.style.height = Math.round(h + 120) + 'px';
    const wrap = $('.dz-slipwrap', stage);
    wrap.style.cssText = `left:60px;top:60px;width:${s.w}mm;height:${s.h}mm;transform:scale(${D.zoom});transform-origin:0 0;--inv:${1 / D.zoom};`;
    $('.dz-zoom', el$).textContent = Math.round(D.zoom * 100) + '%';
  }

  function drawSlip() {
    if (D.preview) { drawPagePreview(); return; }
    const s = sizeOf();
    const wrap = $('.dz-slipwrap', el$);
    const grid = D.grid ? `<div class="dz-gridl" style="background-size:5mm 5mm;"></div>` : '';
    $('.dz-slip', wrap).innerHTML = R.slipHTML(D.tpl, designCtx()) + grid;
    drawOverlay();
  }

  function drawPagePreview() {
    const per = D.tpl.grid.cols * D.tpl.grid.rows;
    const ctxs = Array.from({ length: per }, (_, i) => Object.assign(designCtx(i), { uid: (D.tpl.uidPrefix || 'HS') + '-A1B2-C3D' + (i % 10) + '-E', design: false, noGuides: false, fillDate: true }));
    const ps = C.pageSize(D.tpl.page);
    const cont = $('.dz-center', el$);
    const k = Math.min((cont.clientWidth - 60) / (ps.w * MM), (cont.clientHeight - 60) / (ps.h * MM), 2);
    const slips = ctxs.map((c) => ({ serial: c.serial, uid: c.uid }));
    const page = R.pageHTML(D.tpl, slips, St.ctx({ fillDate: true }), 1, 1);
    $('.dz-stage', el$).style.cssText = `width:${Math.round(ps.w * MM * k + 60)}px;height:${Math.round(ps.h * MM * k + 60)}px;`;
    const wrap = $('.dz-slipwrap', el$);
    wrap.style.cssText = `left:30px;top:30px;width:${ps.w}mm;height:${ps.h}mm;transform:scale(${k});transform-origin:0 0;box-shadow:0 6px 30px rgba(20,30,60,.18);`;
    $('.dz-slip', wrap).innerHTML = page;
    $('.dz-overlay', wrap).innerHTML = '';
    $('.dz-zoom', el$).textContent = Math.round(k * 100) + '%';
  }

  function drawOverlay(guides) {
    const ov = $('.dz-overlay', el$);
    let h = '';
    selEls().forEach((e, i, arr) => {
      const single = arr.length === 1 && !e.locked;
      h += `<div class="dz-sel ${e.locked ? 'locked' : ''}" style="left:${e.x}mm;top:${e.y}mm;width:${e.w}mm;height:${e.h}mm;${e.rot ? `transform:rotate(${e.rot}deg);` : ''}">`;
      if (single) h += ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((d) => `<i class="hnd ${d}" data-h="${d}"></i>`).join('');
      h += '</div>';
    });
    (guides || []).forEach((g) => {
      h += g.axis === 'x' ? `<div class="dz-guide v" style="left:${g.pos}mm"></div>` : `<div class="dz-guide h" style="top:${g.pos}mm"></div>`;
    });
    ov.innerHTML = h;
  }

  function redrawAll() {
    if (!D.tpl) return;
    layoutStage();
    drawSlip();
    drawLayers();
    drawProps();
    updateToolbar();
  }

  function updateToolbar() {
    const u = $('[data-act=undo]', el$), r = $('[data-act=redo]', el$);
    if (u) u.disabled = !D.undo.length;
    if (r) r.disabled = !D.redo.length;
    const sv = $('[data-act=save]', el$);
    if (sv) sv.classList.toggle('dirty', dirty());
    const info = $('.dz-info', el$);
    if (info) { const s = sizeOf(); info.textContent = `${s.w.toFixed(1)} × ${s.h.toFixed(1)} mm`; }
  }

  /* ---------- selection & hit testing ---------- */
  function select(ids, add) {
    D.sel = add ? Array.from(new Set(D.sel.concat(ids))) : ids;
    drawOverlay(); drawLayers(); drawProps();
  }
  function pointMM(e) {
    const r = $('.dz-slipwrap', el$).getBoundingClientRect();
    return { x: (e.clientX - r.left) / (MM * D.zoom), y: (e.clientY - r.top) / (MM * D.zoom) };
  }
  function pick(e) {
    const hits = document.elementsFromPoint(e.clientX, e.clientY);
    for (const n of hits) {
      const x = n.closest && n.closest('.dz-slip .sp-el[data-id]');
      if (x) { const el = byId(x.dataset.id); if (el && !el.locked && el.visible !== false) return el; }
    }
    return null;
  }

  /* ---------- pointer interaction ---------- */
  let drag = null;
  function snapAxis(vals, cands, thr) {
    // vals: moving positions [a,b,c]; returns {delta,pos} of best candidate within threshold
    let best = null;
    vals.forEach((v) => cands.forEach((c) => { const d = c - v; if (Math.abs(d) <= thr && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, pos: c }; }));
    return best;
  }
  function candidates(excl) {
    const s = sizeOf();
    const cx = [0, s.w / 2, s.w], cy = [0, s.h / 2, s.h];
    D.tpl.elements.forEach((e) => { if (excl.includes(e.id) || e.visible === false) return; cx.push(e.x, e.x + e.w / 2, e.x + e.w); cy.push(e.y, e.y + e.h / 2, e.y + e.h); });
    return { cx, cy };
  }

  function onDown(e) {
    if (D.preview || e.button !== 0) return;
    const hnd = e.target.closest('.hnd');
    const p = pointMM(e);
    $('.dz-slipwrap', el$).setPointerCapture(e.pointerId);
    if (hnd) {
      const el = selEls()[0];
      drag = { mode: 'resize', dir: hnd.dataset.h, start: p, orig: { x: el.x, y: el.y, w: el.w, h: el.h }, id: el.id, moved: false, cand: candidates([el.id]) };
      return;
    }
    const hit = pick(e);
    if (!hit) { if (!e.shiftKey) select([]); drag = null; return; }
    if (e.shiftKey) { if (D.sel.includes(hit.id)) select(D.sel.filter((i) => i !== hit.id)); else select([hit.id], true); }
    else if (!D.sel.includes(hit.id)) select([hit.id]);
    drag = { mode: 'move', start: p, orig: new Map(selEls().map((x) => [x.id, { x: x.x, y: x.y }])), moved: false, cand: candidates(D.sel) };
  }

  function onMove(e) {
    if (!drag) return;
    const p = pointMM(e);
    let dx = p.x - drag.start.x, dy = p.y - drag.start.y;
    if (!drag.moved) { if (Math.hypot(dx, dy) * MM * D.zoom < 3) return; drag.moved = true; pushUndo(); D.lastKey = ''; }
    const thr = 5 / (MM * D.zoom);
    const step = D.snap ? 0.5 : 0.1;
    const guides = [];
    if (drag.mode === 'move') {
      const els = selEls();
      let bx = Infinity, by = Infinity, bx2 = -Infinity, by2 = -Infinity;
      els.forEach((x) => { const o = drag.orig.get(x.id); bx = Math.min(bx, o.x + dx); by = Math.min(by, o.y + dy); bx2 = Math.max(bx2, o.x + dx + x.w); by2 = Math.max(by2, o.y + dy + x.h); });
      if (D.snap && !e.altKey) {
        const sx = snapAxis([bx, (bx + bx2) / 2, bx2], drag.cand.cx, thr), sy = snapAxis([by, (by + by2) / 2, by2], drag.cand.cy, thr);
        if (sx) { dx += sx.d; guides.push({ axis: 'x', pos: sx.pos }); } else dx = Math.round((bx + dx - (bx)) / step) * step + (Math.round(bx / step) * step - bx);
        if (sy) { dy += sy.d; guides.push({ axis: 'y', pos: sy.pos }); } else dy = Math.round((bx * 0 + dy) / step) * step + (Math.round(by / step) * step - by);
      }
      els.forEach((x) => { const o = drag.orig.get(x.id); x.x = C.round(o.x + dx, 2); x.y = C.round(o.y + dy, 2); });
    } else {
      const el = byId(drag.id), o = drag.orig, d = drag.dir;
      let x1 = o.x, y1 = o.y, x2 = o.x + o.w, y2 = o.y + o.h;
      if (d.includes('w')) x1 += dx; if (d.includes('e')) x2 += dx;
      if (d.includes('n')) y1 += dy; if (d.includes('s')) y2 += dy;
      if (D.snap && !e.altKey) {
        const sx = snapAxis([d.includes('w') ? x1 : x2], drag.cand.cx, thr), sy = snapAxis([d.includes('n') ? y1 : y2], drag.cand.cy, thr);
        const rs = (v) => Math.round(v / step) * step;
        if (d.includes('w') || d.includes('e')) { const dv = sx ? sx.d : null; if (d.includes('w')) x1 = dv != null ? x1 + dv : rs(x1); else x2 = dv != null ? x2 + dv : rs(x2); if (sx) guides.push({ axis: 'x', pos: sx.pos }); }
        if (d.includes('n') || d.includes('s')) { const dv = sy ? sy.d : null; if (d.includes('n')) y1 = dv != null ? y1 + dv : rs(y1); else y2 = dv != null ? y2 + dv : rs(y2); if (sy) guides.push({ axis: 'y', pos: sy.pos }); }
      }
      const min = 1.5;
      if (x2 - x1 < min) { if (d.includes('w')) x1 = x2 - min; else x2 = x1 + min; }
      if (y2 - y1 < min) { if (d.includes('n')) y1 = y2 - min; else y2 = y1 + min; }
      if (el.type === 'qr') { const sz = Math.max(x2 - x1, y2 - y1); if (d.includes('w')) x1 = x2 - sz; else x2 = x1 + sz; if (d.includes('n')) y1 = y2 - sz; else y2 = y1 + sz; }
      el.x = C.round(x1, 2); el.y = C.round(y1, 2); el.w = C.round(x2 - x1, 2); el.h = C.round(y2 - y1, 2);
    }
    drawSlip(); drawOverlay(guides); syncGeom();
  }
  function onUp() { if (drag && drag.moved) { drawOverlay(); drawProps(); } drag = null; }

  function syncGeom() {
    const e = selEls()[0];
    if (!e || D.sel.length !== 1) return;
    ['x', 'y', 'w', 'h'].forEach((k) => { const i = $(`[data-k="${k}"]`, el$); if (i && document.activeElement !== i) i.value = e[k]; });
  }

  /* ---------- element operations ---------- */
  function nextZ() { return D.tpl.elements.reduce((m, e) => Math.max(m, e.z || 0), 0) + 1; }
  function addElement(type, extra) {
    pushUndo();
    const s = sizeOf();
    const def = Object.assign({}, C.deepClone(DEFAULTS(type, s)), extra || {});
    const el = Object.assign({ id: 'e' + C.uuid().slice(0, 6), type, z: nextZ(), x: 0, y: 0 }, def);
    el.x = C.round(Math.max(0, (s.w - el.w) / 2), 1); el.y = C.round(Math.max(0, (s.h - el.h) / 2), 1);
    if (D.tpl.rtl === false && (type === 'field' || type === 'date' || type === 'text')) el.dir = 'ltr';
    D.tpl.elements.push(el);
    D.sel = [el.id];
    redrawAll();
  }
  function removeSel() { if (!D.sel.length) return; pushUndo(); D.tpl.elements = D.tpl.elements.filter((e) => !D.sel.includes(e.id)); D.sel = []; redrawAll(); }
  function dupSel(offset) {
    const src = selEls(); if (!src.length) return;
    pushUndo();
    const ids = src.map((e) => { const c = C.deepClone(e); c.id = 'e' + C.uuid().slice(0, 6); c.x = C.round(c.x + (offset == null ? 3 : offset), 2); c.y = C.round(c.y + (offset == null ? 3 : offset), 2); c.z = nextZ(); if (c.name) c.name += ' ' + t('copy'); D.tpl.elements.push(c); return c.id; });
    D.sel = ids; redrawAll();
  }
  function align(how) {
    const els = selEls(); if (!els.length) return;
    pushUndo();
    const s = sizeOf();
    let b = { x1: 0, y1: 0, x2: s.w, y2: s.h };
    if (els.length > 1) b = { x1: Math.min(...els.map((e) => e.x)), y1: Math.min(...els.map((e) => e.y)), x2: Math.max(...els.map((e) => e.x + e.w)), y2: Math.max(...els.map((e) => e.y + e.h)) };
    els.forEach((e) => {
      if (how === 'l') e.x = b.x1; if (how === 'c') e.x = C.round((b.x1 + b.x2) / 2 - e.w / 2, 2); if (how === 'r') e.x = C.round(b.x2 - e.w, 2);
      if (how === 't') e.y = b.y1; if (how === 'm') e.y = C.round((b.y1 + b.y2) / 2 - e.h / 2, 2); if (how === 'b') e.y = C.round(b.y2 - e.h, 2);
    });
    redrawAll();
  }
  function order(dir) {
    const els = selEls(); if (!els.length) return;
    pushUndo();
    const zs = D.tpl.elements.map((e) => e.z || 0);
    if (dir === 'front') els.forEach((e) => (e.z = Math.max(...zs) + 1));
    if (dir === 'back') { const m = Math.min(...zs); els.forEach((e) => (e.z = m - 1)); }
    // normalise
    D.tpl.elements.sort((a, b) => (a.z || 0) - (b.z || 0)).forEach((e, i) => (e.z = i + 1));
    redrawAll();
  }
  function step(id, dir) {
    pushUndo();
    const arr = D.tpl.elements.slice().sort((a, b) => (a.z || 0) - (b.z || 0));
    const i = arr.findIndex((e) => e.id === id), j = i + dir;
    if (j < 0 || j >= arr.length) return;
    const z = arr[i].z; arr[i].z = arr[j].z; arr[j].z = z;
    if (arr[i].z === arr[j].z) { arr[j].z = z + dir * 0.5; }
    D.tpl.elements.sort((a, b) => (a.z || 0) - (b.z || 0)).forEach((e, k) => (e.z = k + 1));
    redrawAll();
  }

  /* ---------- left panel: add + layers ---------- */
  const labelOf = (e) => e.name || (e.type === 'text' ? String(e.text || '').slice(0, 22) : e.type === 'field' || e.type === 'date' ? String(e.label || '') : t(TYPES.find((x) => x[0] === e.type)[1]));
  function drawLayers() {
    const box = $('#dz-layers', el$); if (!box) return;
    const arr = D.tpl.elements.slice().sort((a, b) => (b.z || 0) - (a.z || 0));
    box.innerHTML = arr.map((e) => `<div class="layer ${D.sel.includes(e.id) ? 'on' : ''}" data-id="${esc(e.id)}">
      <span class="lt">${icon((TYPES.find((x) => x[0] === e.type) || [0, 0, 'rect'])[2], 15)}</span><span class="ln">${esc(labelOf(e))}</span>
      <button class="icon-btn xs" data-lv="${esc(e.id)}" title="${esc(t('Show / hide'))}">${icon(e.visible === false ? 'eyeoff' : 'eye', 14)}</button>
      <button class="icon-btn xs" data-lk="${esc(e.id)}" title="${esc(t('Lock'))}">${icon(e.locked ? 'lock' : 'unlock', 14)}</button>
      <button class="icon-btn xs" data-lu="${esc(e.id)}">${icon('up', 14)}</button><button class="icon-btn xs" data-ld="${esc(e.id)}">${icon('down', 14)}</button></div>`).join('');
  }

  /* ---------- right panel ---------- */
  function colorHex(v) {
    const pal = R.palette(D.tpl);
    const c = R.col(pal, v, '#000000');
    return /^#[0-9a-f]{6}$/i.test(c) ? c : /^#[0-9a-f]{3}$/i.test(c) ? '#' + c.slice(1).split('').map((x) => x + x).join('') : '#000000';
  }
  function colorCtl(key, val, none, attrPrefix) {
    const pal = R.palette(D.tpl);
    const a = attrPrefix || 'k';
    return `<div class="colorctl">${COLOR_TOKENS.map((tk) => `<button type="button" class="sw ${val === '$' + tk ? 'on' : ''}" data-cv="$${tk}" data-ck="${key}" data-ca="${a}" style="background:${pal[tk]}" title="${esc(tk)}"></button>`).join('')}
      ${none ? `<button type="button" class="sw none ${val === 'none' || val === '' || val == null ? 'on' : ''}" data-cv="none" data-ck="${key}" data-ca="${a}" title="${esc(t('None'))}"></button>` : ''}
      <input type="color" class="cpick" value="${colorHex(val)}" data-${a}="${key}" data-color="1"></div>`;
  }
  function ctl(e, d) {
    const v = e[d.k];
    let c = '';
    switch (d.type) {
      case 'text': c = `<input data-k="${d.k}" value="${esc(v == null ? '' : v)}">`; break;
      case 'area': c = `<textarea data-k="${d.k}" rows="2">${esc(v == null ? '' : v)}</textarea>`; break;
      case 'num': c = `<input type="number" data-k="${d.k}" data-num="1" value="${v == null ? '' : v}" min="${d.min}" max="${d.max}" step="${d.step || 1}">`; break;
      case 'bool': c = `<label class="chk"><input type="checkbox" data-k="${d.k}" data-bool="1" ${v ? 'checked' : ''}> ${esc(t('Yes'))}</label>`; break;
      case 'select': c = `<select data-k="${d.k}" ${d.num ? 'data-num="1"' : ''}>${d.o.map(([val, lab]) => `<option value="${esc(val)}" ${String(v == null ? (d.k === 'dir' ? 'auto' : '') : v) === val ? 'selected' : ''}>${esc(t(lab))}</option>`).join('')}</select>`; break;
      case 'seg': c = `<div class="seg">${d.o.map(([val, lab]) => `<button type="button" data-sk="${d.k}" data-sv="${val}" class="${(v || d.o[1][0]) === val ? 'on' : ''}">${esc(t(lab))}</button>`).join('')}</div>`; break;
      case 'color': c = colorCtl(d.k, v, d.none); break;
      case 'imgsrc': c = `<select data-k="src"><option value="logo" ${!v || v === 'logo' ? 'selected' : ''}>${esc(t('Company logo mark'))}</option><option value="logo-full" ${v === 'logo-full' ? 'selected' : ''}>${esc(t('Full letterhead'))}</option>${v && v !== 'logo' && v !== 'logo-full' ? `<option value="${esc(v)}" selected>${esc(t('Custom image'))}</option>` : ''}</select><button class="btn sm" data-act="upimg" type="button">${icon('upload', 14)}${esc(t('Upload image'))}</button>`; break;
    }
    const tok = d.tokens ? `<div class="toks">${TOKENS.map((k) => `<button type="button" class="chip xs" data-tok="${k}" data-tk="${d.k}">${k}</button>`).join('')}</div>` : '';
    return `<div class="pf ${d.type === 'bool' ? 'inl' : ''}"><label>${esc(t(d.l))}</label>${c}${tok}</div>`;
  }
  function colsEditor(e) {
    return `<div class="pgroup"><h5>${esc(t('Columns'))}</h5><div class="cols">${(e.cols || []).map((c, i) => `<div class="colrow" data-ci="${i}">
      <input class="ct" data-cf="title" value="${esc(String(c.title).replace(/\n/g, ' ⏎ '))}" title="${esc(t('Use ⏎ for a line break'))}"><input class="cw" type="number" data-cf="w" value="${c.w}" min="1" step="1" title="${esc(t('Relative width'))}">
      <select data-cf="kind"><option value="" ${!c.kind ? 'selected' : ''}>${esc(t('Blank'))}</option><option value="index" ${c.kind === 'index' ? 'selected' : ''}>${esc(t('Auto no.'))}</option></select>
      <button class="icon-btn xs" data-cm="${i}:-1">${icon('up', 13)}</button><button class="icon-btn xs" data-cm="${i}:1">${icon('down', 13)}</button><button class="icon-btn xs danger" data-cd="${i}">${icon('x', 13)}</button></div>`).join('')}</div>
      <button class="btn sm" data-act="addcol">${icon('plus', 14)}${esc(t('Add column'))}</button></div>`;
  }

  function drawProps() {
    const box = $('#dz-props', el$); if (!box) return;
    $$('.dz-rtabs button', el$).forEach((b) => b.classList.toggle('on', b.dataset.tab === D.tab));
    if (D.tab === 'template') { box.innerHTML = templatePanel(); return; }
    const els = selEls();
    if (!els.length) { box.innerHTML = `<div class="empty small"><p>${esc(t('Select an element on the canvas, or add one from the left.'))}</p><p class="fine">${esc(t('Tips: drag to move · drag handles to resize · arrows nudge · Shift+click multi-select · Ctrl+D duplicate.'))}</p></div>`; return; }
    if (els.length > 1) {
      box.innerHTML = `<div class="pgroup"><h5>${esc(t('{n} elements selected', { n: els.length }))}</h5>${alignBar()}
        <div class="row"><button class="btn sm" data-act="dup">${icon('copy', 14)}${esc(t('Duplicate'))}</button><button class="btn sm danger" data-act="del">${icon('trash', 14)}${esc(t('Delete'))}</button></div></div>`;
      return;
    }
    const e = els[0];
    const def = SCHEMA[e.type] || [];
    box.innerHTML = `<div class="pgroup"><h5>${icon((TYPES.find((x) => x[0] === e.type) || [0, 0, 'rect'])[2], 15)} ${esc(t(TYPES.find((x) => x[0] === e.type)[1]))}</h5>
      <div class="pf"><label>${esc(t('Layer name'))}</label><input data-k="name" value="${esc(e.name || '')}" placeholder="${esc(labelOf(Object.assign({}, e, { name: '' })))}"></div>
      <div class="geo">${['x', 'y', 'w', 'h'].map((k) => `<label><span>${k.toUpperCase()}</span><input type="number" step="0.5" data-k="${k}" data-num="1" value="${C.round(e[k], 2)}"></label>`).join('')}<label><span>∠</span><input type="number" step="1" data-k="rot" data-num="1" value="${e.rot || 0}"></label></div>
      ${alignBar()}
      <div class="row"><button class="btn sm" data-act="dup">${icon('copy', 14)}${esc(t('Duplicate'))}</button><button class="btn sm" data-act="front">${icon('front', 14)}</button><button class="btn sm" data-act="back">${icon('back', 14)}</button><button class="btn sm danger" data-act="del">${icon('trash', 14)}</button></div></div>
      <div class="pgroup"><h5>${esc(t('Appearance'))}</h5>${def.filter((d) => !d.when || d.when(e)).map((d) => ctl(e, d)).join('')}</div>
      ${e.type === 'table' ? colsEditor(e) : ''}`;
  }
  function alignBar() {
    return `<div class="alignbar">${[['l', 'alignL'], ['c', 'alignC'], ['r', 'alignR'], ['t', 'alignT'], ['m', 'alignM'], ['b', 'alignB']].map(([k, ic]) => `<button class="icon-btn" data-al="${k}" title="${esc(t('Align'))}">${icon(ic, 16)}</button>`).join('')}</div>`;
  }

  function templatePanel() {
    const tp = D.tpl;
    const seqs = S.sequences.map((s) => `<option value="${esc(s.id)}" ${s.id === tp.sequenceId ? 'selected' : ''}>${esc(s.name)} (${esc(s.prefix)}…)</option>`).join('');
    const num = (path, label, min, max, step) => `<div class="pf"><label>${esc(t(label))}</label><input type="number" data-t="${path}" data-num="1" min="${min}" max="${max}" step="${step || 1}" value="${path.split('.').reduce((o, k) => o[k], tp)}"></div>`;
    const sel = (path, label, opts) => `<div class="pf"><label>${esc(t(label))}</label><select data-t="${path}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(path.split('.').reduce((o, k) => (o == null ? o : o[k]), tp)) === String(v) ? 'selected' : ''}>${esc(t(l))}</option>`).join('')}</select></div>`;
    const tcolor = (k, l) => `<div class="pf"><label>${esc(t(l))}</label><input type="color" class="cpick wide" data-t="theme.${k}" data-color="1" value="${colorHex(tp.theme[k] || '#000000')}"></div>`;
    const wm = tp.watermark || {};
    const s = sizeOf();
    return `<div class="pgroup"><h5>${esc(t('General'))}</h5>
      <div class="pf"><label>${esc(t('Template name'))}</label><input data-t="name" value="${esc(tp.name)}"></div>
      <div class="pf"><label>${esc(t('Description'))}</label><input data-t="description" value="${esc(tp.description || '')}"></div>
      ${sel('rtl', 'Default direction', [[true, 'Right to left (Arabic)'], [false, 'Left to right']])}</div>
    <div class="pgroup"><h5>${esc(t('Page & layout'))}</h5>
      ${sel('page.size', 'Paper', Object.keys(C.PAPERS).map((k) => [k, k]))}
      ${sel('page.orientation', 'Orientation', [['portrait', 'Portrait'], ['landscape', 'Landscape']])}
      <div class="two">${num('grid.cols', 'Slips across', 1, 8)}${num('grid.rows', 'Slips down', 1, 12)}</div>
      <div class="two">${num('page.margin', 'Margin (mm)', 0, 30, 0.5)}${num('grid.gap', 'Gap (mm)', 0, 30, 0.5)}</div>
      ${sel('grid.cut', 'Cut guides', [['dashed', 'Dashed'], ['solid', 'Solid'], ['none', 'None']])}
      ${sel('grid.flow', 'Slip order', [['ltr', 'Left to right'], ['rtl', 'Right to left']])}
      <label class="chk"><input type="checkbox" id="dz-scale" ${D.scale ? 'checked' : ''}> ${esc(t('Scale the design when the slip size changes'))}</label>
      <p class="fine">${esc(t('Each slip is {w} × {h} mm', { w: s.w.toFixed(1), h: s.h.toFixed(1) }))} · ${tp.grid.cols * tp.grid.rows} ${esc(t('per page'))}</p></div>
    <div class="pgroup"><h5>${esc(t('Serial numbers'))}</h5>
      <div class="pf"><label>${esc(t('Sequence'))}</label><select data-t="sequenceId">${seqs}</select></div>
      <div class="row"><button class="btn sm" data-act="newseq">${icon('plus', 14)}${esc(t('New'))}</button><button class="btn sm" data-act="editseq">${icon('edit', 14)}${esc(t('Edit'))}</button></div>
      <div class="pf"><label>${esc(t('Unique ID prefix'))}</label><input class="mono" dir="ltr" maxlength="6" data-t="uidPrefix" value="${esc(tp.uidPrefix || 'HS')}"></div></div>
    <div class="pgroup"><h5>${esc(t('Theme'))}</h5>
      <div class="themes">${[['#1d3f8a', '#2f8fe0', 'Ocean'], ['#0f5c4d', '#2bb38b', 'Forest'], ['#7a1f3d', '#d6456f', 'Berry'], ['#3b3b98', '#6c63ff', 'Indigo'], ['#9a4a00', '#f08a24', 'Amber'], ['#222b38', '#5b6b82', 'Slate']].map(([p, a, n]) => `<button class="theme" data-pa="${p}|${a}" title="${n}" style="background:linear-gradient(120deg,${p},${a})"></button>`).join('')}</div>
      <div class="three">${tcolor('primary', 'Primary')}${tcolor('accent', 'Accent')}${tcolor('text', 'Text')}</div>
      ${sel('theme.font', 'Font', FONTS)}</div>
    <div class="pgroup"><h5>${esc(t('Watermark'))}</h5>
      ${sel('watermark.mode', 'Type', [['logo', 'Company logo'], ['text', 'Text'], ['none', 'None']])}
      ${wm.mode === 'text' ? `<div class="pf"><label>${esc(t('Text'))}</label><input data-t="watermark.text" value="${esc(wm.text || '')}" placeholder="{company}"></div>` : ''}
      ${wm.mode === 'logo' ? sel('watermark.source', 'Image', [['mark', 'Logo mark'], ['full', 'Full letterhead']]) : ''}
      <div class="pf"><label>${esc(t('Opacity'))}</label><input type="range" min="2" max="40" data-t="watermark.opacity" data-pct="1" value="${Math.round((wm.opacity || 0.07) * 100)}"></div>
      <div class="pf"><label>${esc(t('Rotation'))}</label><input type="range" min="-60" max="60" data-t="watermark.rotation" data-num="1" value="${wm.rotation || 0}"></div>
      <div class="pf"><label>${esc(t('Size'))}</label><input type="range" min="15" max="100" data-t="watermark.size" data-num="1" value="${wm.size || 55}"></div>
      <label class="chk"><input type="checkbox" data-t="watermark.tile" data-bool="1" ${wm.tile ? 'checked' : ''}> ${esc(t('Repeat as a tiled pattern'))}</label>
      <label class="chk"><input type="checkbox" data-t="watermark.grayscale" data-bool="1" ${wm.grayscale ? 'checked' : ''}> ${esc(t('Grayscale'))}</label></div>`;
  }

  /* ---------- panel events ---------- */
  function setPath(o, path, val) {
    const ks = path.split('.'); const last = ks.pop();
    const tgt = ks.reduce((a, k) => { if (a[k] == null) a[k] = {}; return a[k]; }, o);
    tgt[last] = val;
  }
  function parse(inp) {
    if (inp.dataset.bool) return inp.checked;
    if (inp.dataset.pct) return +inp.value / 100;
    if (inp.dataset.num) { if (inp.value === '') return undefined; const n = parseFloat(inp.value); return isNaN(n) ? undefined : n; }
    let v = inp.value;
    if (v === 'true') return true; if (v === 'false') return false;
    return v;
  }
  function applyElProp(k, val, structural) {
    touch('el:' + D.sel.join(',') + ':' + k);
    selEls().forEach((e) => { if (val === undefined || val === '') delete e[k]; else e[k] = val; });
    drawSlip();
    if (structural) drawProps(); else syncGeom();
    drawLayers(); updateToolbar();
  }
  function applyTplProp(path, val) {
    touch('tpl:' + path);
    const before = sizeOf();
    setPath(D.tpl, path, val);
    const after = sizeOf();
    if (D.scale && (before.w !== after.w || before.h !== after.h)) {
      const kx = after.w / before.w, ky = after.h / before.h;
      D.tpl.elements.forEach((e) => { e.x = C.round(e.x * kx, 2); e.w = C.round(e.w * kx, 2); e.y = C.round(e.y * ky, 2); e.h = C.round(e.h * ky, 2); });
    }
    if (path === 'name') { const ni = $('.dz-name', el$); if (ni && ni !== document.activeElement) ni.value = val; }
    redrawAfterTpl(path);
  }
  function redrawAfterTpl(path) {
    if (/^(page|grid)\./.test(path)) fit();
    layoutStage(); drawSlip(); drawLayers(); updateToolbar();
    if (!/^(name|description|uidPrefix|watermark\.(opacity|rotation|size)|theme\.(primary|accent|text))$/.test(path)) drawProps();
  }

  function bindPanels() {
    const right = $('.dz-right', el$);
    right.addEventListener('input', (e) => {
      const i = e.target;
      if (i.dataset.k) { const v = parse(i); applyElProp(i.dataset.k, v, i.tagName === 'SELECT' || i.type === 'checkbox'); }
      else if (i.dataset.t) { const v = parse(i); applyTplProp(i.dataset.t, i.type === 'range' || i.type === 'color' ? v : v); }
      else if (i.dataset.cf) {
        const row = i.closest('[data-ci]'); const c = selEls()[0].cols[+row.dataset.ci]; touch('col');
        c[i.dataset.cf] = i.dataset.cf === 'w' ? Math.max(1, parseFloat(i.value) || 1) : i.dataset.cf === 'title' ? i.value.replace(/\s*⏎\s*/g, '\n') : i.value;
        if (i.dataset.cf === 'kind' && !i.value) delete c.kind;
        drawSlip();
      } else if (i.id === 'dz-scale') D.scale = i.checked;
      if (i.dataset.color) { /* colour pickers use input event */ }
    });
    right.addEventListener('change', (e) => { const i = e.target; if (i.dataset.t && (i.tagName === 'SELECT' || i.type === 'checkbox')) drawProps(); });
    right.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const d = b.dataset;
      if (d.cv != null) { // colour swatch
        const v = d.cv === 'none' ? 'none' : d.cv;
        if (d.ca === 'k') applyElProp(d.ck, v, true);
        return;
      }
      if (d.sk) return applyElProp(d.sk, d.sv, true);
      if (d.tok) {
        const ta = $(`[data-k="${d.tk}"]`, right); const p = ta.selectionStart == null ? ta.value.length : ta.selectionStart;
        ta.value = ta.value.slice(0, p) + d.tok + ta.value.slice(p); ta.dispatchEvent(new Event('input', { bubbles: true })); ta.focus(); return;
      }
      if (d.al) return align(d.al);
      if (d.pa) { const [p, a] = d.pa.split('|'); pushUndo(); D.tpl.theme.primary = p; D.tpl.theme.accent = a; return redrawAll(); }
      if (d.cm) { const [i, dir] = d.cm.split(':').map(Number); const cols = selEls()[0].cols; const j = i + dir; if (j >= 0 && j < cols.length) { pushUndo(); [cols[i], cols[j]] = [cols[j], cols[i]]; drawSlip(); drawProps(); } return; }
      if (d.cd != null) { const cols = selEls()[0].cols; if (cols.length > 1) { pushUndo(); cols.splice(+d.cd, 1); drawSlip(); drawProps(); } return; }
      switch (d.act) {
        case 'addcol': pushUndo(); selEls()[0].cols.push({ title: t('Column'), w: 14 }); drawSlip(); drawProps(); break;
        case 'dup': dupSel(); break;
        case 'del': removeSel(); break;
        case 'front': order('front'); break;
        case 'back': order('back'); break;
        case 'upimg': { const f = await pickFile('image/*'); if (f) { try { const url = await readImageFile(f, 1400); applyElProp('src', url, true); } catch (er) { toast(t('Could not read that image.'), 'error'); } } break; }
        case 'newseq': { const used = S.sequences.map((s) => (s.prefix || '')[0]); const l = 'KLMNPQRSTUVWXYZ'.split('').find((x) => !used.includes(x)) || 'N'; const r = await root.Seq.edit(null, { name: D.tpl.name, prefix: l + '{YYYY}/' }); if (r) { pushUndo(); D.tpl.sequenceId = r.id; redrawAll(); } break; }
        case 'editseq': { const sq = St.seqById(D.tpl.sequenceId); if (sq) { await root.Seq.edit(sq); redrawAll(); } break; }
      }
    });
    // native colour pickers fire "input" with data-k / data-t - handled above; make data-color for elements too
    right.addEventListener('input', (e) => {
      const i = e.target;
      if (i.dataset.color && i.dataset.k) applyElProp(i.dataset.k, i.value, false);
    });
  }

  /* ---------- keyboard ---------- */
  function onKey(e) {
    if (!el$ || !document.body.contains(el$) || document.querySelector('.modal-back')) return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
    else if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
    else if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); dupSel(); }
    else if (mod && e.key.toLowerCase() === 'a') { e.preventDefault(); select(D.tpl.elements.filter((x) => !x.locked).map((x) => x.id)); }
    else if (mod && e.key.toLowerCase() === 'c') { D.clip = selEls().map((x) => C.deepClone(x)); }
    else if (mod && e.key.toLowerCase() === 'v' && D.clip) { e.preventDefault(); pushUndo(); const ids = D.clip.map((c) => { const n = C.deepClone(c); n.id = 'e' + C.uuid().slice(0, 6); n.x += 3; n.y += 3; n.z = nextZ(); D.tpl.elements.push(n); return n.id; }); D.sel = ids; redrawAll(); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeSel(); }
    else if (e.key === 'Escape') select([]);
    else if (e.key.startsWith('Arrow') && D.sel.length) {
      e.preventDefault();
      const stp = e.shiftKey ? 2 : e.altKey ? 0.1 : 0.5;
      touch('nudge');
      selEls().forEach((x) => { if (e.key === 'ArrowLeft') x.x = C.round(x.x - stp, 2); if (e.key === 'ArrowRight') x.x = C.round(x.x + stp, 2); if (e.key === 'ArrowUp') x.y = C.round(x.y - stp, 2); if (e.key === 'ArrowDown') x.y = C.round(x.y + stp, 2); });
      drawSlip(); syncGeom(); updateToolbar();
    }
  }

  /* ---------- zoom ---------- */
  function fit() {
    const c = $('.dz-center', el$); const s = sizeOf();
    D.zoom = Math.max(0.3, Math.min(3, Math.min((c.clientWidth - 90) / (s.w * MM), (c.clientHeight - 90) / (s.h * MM))));
    D.zoom = Math.round(D.zoom * 20) / 20;
  }
  function setZoom(z) { D.zoom = Math.max(0.25, Math.min(4, z)); D.preview = false; redrawAll(); }

  /* ---------- save ---------- */
  async function save() {
    const tp = C.deepClone(D.tpl);
    if (!tp.name || !tp.name.trim()) { toast(t('Please enter a name.'), 'error'); return false; }
    if (tp.builtin) tp.builtinEdited = true;
    await St.saveTemplate(tp);
    D.saved = JSON.stringify(D.tpl);
    updateToolbar();
    toast(t('Template saved.'), 'ok');
    return true;
  }
  async function saveCopy() {
    const r = await modal({ title: t('Save as a new template'), body: `<div class="form"><label>${esc(t('Template name'))}<input id="sc-name" value="${esc(D.tpl.name + ' ' + t('(copy)'))}"></label><label class="chk"><input type="checkbox" id="sc-seq" checked> ${esc(t('Give the copy its own new serial sequence'))}</label></div>`,
      buttons: [{ label: t('Cancel'), value: null }, { label: t('Save copy'), primary: true, collect: (w) => ({ name: $('#sc-name', w).value.trim(), seq: $('#sc-seq', w).checked }) }] });
    if (!r || !r.name) return;
    const tp = C.deepClone(D.tpl);
    tp.id = 'tpl-' + C.uuid(); tp.name = r.name; tp.builtin = false; tp.style = 'custom';
    if (r.seq) {
      const base = St.seqById(tp.sequenceId);
      const used = S.sequences.map((s) => (s.prefix || '')[0]);
      const l = 'KLMNPQRSTUVWXYZ'.split('').find((x) => !used.includes(x)) || 'N';
      const sq = St.newSequence(r.name, l + '{YYYY}/');
      if (base) sq.digits = base.digits;
      await St.saveSequence(sq); tp.sequenceId = sq.id;
    }
    await St.saveTemplate(tp);
    toast(t('Saved as a new template.'), 'ok');
    D.saved = JSON.stringify(D.tpl); // original stays as is
    root.App.go('/designer/' + encodeURIComponent(tp.id));
  }
  async function samplePdf() {
    const per = D.tpl.grid.cols * D.tpl.grid.rows;
    const slips = Array.from({ length: per }, (_, i) => ({ serial: designCtx(i).serial, uid: (D.tpl.uidPrefix || 'HS') + '-SAMP-LE00-0' }));
    const doc = R.documentHTML(D.tpl, slips, St.ctx({ fillDate: true }), { fontCss: S.fontCss, title: D.tpl.name });
    const ps = C.pageSize(D.tpl.page);
    const res = await root.api.print({ html: doc.html, mode: 'pdf', defaultName: D.tpl.name.replace(/[\\/:*?"<>|]+/g, '-') + ' sample.pdf', paper: { w: ps.w, h: ps.h } });
    if (res && res.ok) toast(t('Sample PDF saved (no numbers were used).'), 'ok'); else if (res && res.error) toast(res.error, 'error');
  }

  /* ---------- view ---------- */
  function render(el, params) {
    const tp = St.tplById(params[0]);
    if (!tp) { el.innerHTML = `<div class="empty"><h3>${esc(t('Template not found'))}</h3><a class="btn" href="#/templates">${esc(t('Back to templates'))}</a></div>`; return; }
    D.tpl = C.deepClone(tp);
    D.tpl.elements.forEach((e, i) => { if (e.z == null) e.z = i + 1; });
    D.saved = JSON.stringify(D.tpl);
    D.sel = []; D.undo = []; D.redo = []; D.preview = false; D.tab = 'element'; D.left = 'add'; D.lastKey = '';
    el$ = el;
    el.innerHTML = `<div class="dz">
      <header class="dz-top">
        <a class="icon-btn" href="#/templates" title="${esc(t('Back'))}">${icon('templates')}</a>
        <input class="dz-name" value="${esc(D.tpl.name)}" aria-label="${esc(t('Template name'))}">
        <span class="dz-info"></span>
        <div class="sep"></div>
        <button class="icon-btn" data-act="undo" title="${esc(t('Undo'))} (Ctrl+Z)">${icon('undo')}</button><button class="icon-btn" data-act="redo" title="${esc(t('Redo'))} (Ctrl+Y)">${icon('redo')}</button>
        <div class="sep"></div>
        <button class="icon-btn" data-act="zout">${icon('zoomOut')}</button><span class="dz-zoom">100%</span><button class="icon-btn" data-act="zin">${icon('zoomIn')}</button><button class="icon-btn" data-act="fit" title="${esc(t('Fit'))}">${icon('fit')}</button>
        <button class="icon-btn tog ${D.snap ? 'on' : ''}" data-act="snap" title="${esc(t('Snap'))}">${icon('hash')}</button><button class="icon-btn tog ${D.grid ? 'on' : ''}" data-act="grid" title="${esc(t('Grid'))}">${icon('grid')}</button>
        <button class="btn sm tog" data-act="preview">${icon('pages', 15)}${esc(t('Page preview'))}</button>
        <div class="grow"></div>
        <button class="btn sm" data-act="sample">${icon('download', 15)}${esc(t('Sample PDF'))}</button>
        <button class="btn sm" data-act="copy">${icon('copy', 15)}${esc(t('Save as…'))}</button>
        <button class="btn primary sm" data-act="save">${icon('save', 15)}${esc(t('Save'))}</button>
      </header>
      <aside class="dz-left"><div class="dz-ltabs"><button data-lt="add" class="on">${esc(t('Add'))}</button><button data-lt="layers">${esc(t('Layers'))}</button></div>
        <div id="dz-add" class="addgrid">${TYPES.map(([k, l, ic]) => `<button class="addbtn" data-add="${k}">${icon(ic, 20)}<span>${esc(t(l))}</span></button>`).join('')}</div>
        <div id="dz-layers" class="layers" hidden></div></aside>
      <main class="dz-center"><div class="dz-stage"><div class="dz-slipwrap"><div class="dz-slip"></div><div class="dz-overlay"></div></div></div></main>
      <aside class="dz-right"><div class="dz-rtabs"><button data-tab="element" class="on">${esc(t('Element'))}</button><button data-tab="template">${esc(t('Template'))}</button></div><div id="dz-props"></div></aside></div>`;

    const wrap = $('.dz-slipwrap', el);
    wrap.addEventListener('pointerdown', onDown);
    wrap.addEventListener('pointermove', onMove);
    wrap.addEventListener('pointerup', onUp);
    wrap.addEventListener('pointercancel', onUp);
    $('.dz-center', el).addEventListener('pointerdown', (e) => { if (e.target.classList.contains('dz-center') || e.target.classList.contains('dz-stage')) select([]); });
    $('.dz-center', el).addEventListener('wheel', (e) => { if (e.ctrlKey) { e.preventDefault(); setZoom(D.zoom * (e.deltaY < 0 ? 1.1 : 0.9)); } }, { passive: false });
    bindPanels();
    $('.dz-name', el).addEventListener('input', (e) => { touch('name'); D.tpl.name = e.target.value; updateToolbar(); });

    el.addEventListener('click', async (e) => {
      const b = e.target.closest('button, .layer'); if (!b || !el.contains(b)) return;
      const d = b.dataset;
      if (d.add) return addElement(d.add);
      if (d.lt) { $$('[data-lt]', el).forEach((x) => x.classList.toggle('on', x === b)); $('#dz-add', el).hidden = d.lt !== 'add'; $('#dz-layers', el).hidden = d.lt !== 'layers'; if (d.lt === 'layers') drawLayers(); return; }
      if (d.tab) { D.tab = d.tab; return drawProps(); }
      if (d.lv) { pushUndo(); const x = byId(d.lv); x.visible = x.visible === false ? true : false; return redrawAll(); }
      if (d.lk) { pushUndo(); const x = byId(d.lk); x.locked = !x.locked; D.sel = D.sel.filter((i) => i !== x.id || !x.locked); return redrawAll(); }
      if (d.lu) return step(d.lu, 1);
      if (d.ld) return step(d.ld, -1);
      if (b.classList.contains('layer')) { const id = d.id; return select(e.shiftKey ? [id] : [id], e.shiftKey); }
      switch (d.act) {
        case 'undo': undo(); break; case 'redo': redo(); break;
        case 'zin': setZoom(D.zoom * 1.15); break; case 'zout': setZoom(D.zoom / 1.15); break;
        case 'fit': D.preview = false; fit(); redrawAll(); break;
        case 'snap': D.snap = !D.snap; b.classList.toggle('on', D.snap); break;
        case 'grid': D.grid = !D.grid; b.classList.toggle('on', D.grid); drawSlip(); break;
        case 'preview': D.preview = !D.preview; b.classList.toggle('on', D.preview); if (D.preview) drawPagePreview(); else { layoutStage(); drawSlip(); } break;
        case 'save': save(); break;
        case 'copy': saveCopy(); break;
        case 'sample': samplePdf(); break;
      }
    });
    document.addEventListener('keydown', onKey);
    const onResize = debounce(() => { if (!D.preview) layoutStage(); else drawPagePreview(); }, 100);
    window.addEventListener('resize', onResize);

    requestAnimationFrame(() => { fit(); redrawAll(); });
    return () => { document.removeEventListener('keydown', onKey); window.removeEventListener('resize', onResize); el$ = null; };
  }

  root.App.register('designer', {
    render,
    isDirty: () => !!(el$ && D.tpl && dirty()),
    beforeLeave: async () => {
      if (!(el$ && D.tpl && dirty())) return true;
      const r = await modal({ title: t('Unsaved changes'), body: `<p class="muted-p">${esc(t('Save your changes to this template before leaving?'))}</p>`, buttons: [{ label: t('Cancel'), value: 'cancel' }, { label: t('Discard'), value: 'discard', danger: true }, { label: t('Save'), value: 'save', primary: true }] });
      if (r === 'save') return await save();
      return r === 'discard';
    },
  });
  root.Designer = { D };
})(window);
