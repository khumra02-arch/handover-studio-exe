/* Built-in templates, rebuilt from the four original Word forms, in a modern and a classic style. */
(function (root) {
  'use strict';

  function maker() {
    let n = 0;
    const E = (type, p) => Object.assign({ id: 'e' + ++n, type, z: n, x: 0, y: 0, w: 10, h: 5 }, p);
    return E;
  }

  const WM = { mode: 'logo', source: 'mark', opacity: 0.07, rotation: -18, size: 62, tile: false, grayscale: false };

  /* ---------- shared blocks ---------- */
  function header(E, W, o) {
    const els = [];
    const h = o.h || 15;
    if (o.classic) {
      els.push(E('image', { x: 2, y: 1.2, w: 30, h: h - 2.4, src: 'logo', fit: 'contain', name: 'Logo' }));
      els.push(E('text', { x: 34, y: 0.8, w: W - 80, h: h * 0.52, text: o.title, size: o.titleSize || 13, weight: 800, color: '$primary', align: 'center', name: 'Title' }));
      if (o.subtitle) els.push(E('text', { x: 34, y: h * 0.52, w: W - 80, h: h * 0.38, text: o.subtitle, size: o.subSize || 9, weight: 600, color: '$muted', align: 'center', name: 'Subtitle' }));
      els.push(E('line', { x: 2, y: h - 0.2, w: W - 4, h: 1, stroke: '$primary', strokeW: 0.4, name: 'Header line' }));
      els.push(E('serial', { x: W - 44, y: 1.6, w: 42, h: h - 3.6, style: 'boxed', size: 11, label: o.serialLabel, color: '$primary', bg: '$white', border: '$primary', radius: 1.5, name: 'Serial number' }));
      return els;
    }
    els.push(E('rect', { x: 0, y: 0, w: W, h: h, fill: '$primary', fill2: '$accent', angle: 100, name: 'Header band' }));
    els.push(E('rect', { x: 2, y: 1.6, w: 30, h: h - 3.2, fill: '$white', radius: 1.6, name: 'Logo card' }));
    els.push(E('image', { x: 3, y: 2, w: 28, h: h - 4, src: 'logo', fit: 'contain', name: 'Logo' }));
    els.push(E('text', { x: 35, y: 0.6, w: W - 82, h: o.subtitle ? h * 0.56 : h - 1.2, text: o.title, size: o.titleSize || 13, weight: 800, color: '$white', align: 'center', name: 'Title' }));
    if (o.subtitle) els.push(E('text', { x: 35, y: h * 0.56, w: W - 82, h: h * 0.38, text: o.subtitle, size: o.subSize || 9, weight: 600, color: '#dce8ff', align: 'center', name: 'Subtitle' }));
    els.push(E('serial', { x: W - 45, y: 1.7, w: 43, h: h - 3.4, style: 'badge', size: 11, label: o.serialLabel, color: '$primary', bg: '$white', radius: 1.6, name: 'Serial number' }));
    return els;
  }

  function footer(E, W, H, o) {
    const els = [];
    const fh = o.footerH || 15;
    const y0 = H - fh;
    els.push(E('line', { x: 3, y: y0 - 0.5, w: W - 6, h: 1, stroke: '$line', strokeW: 0.25, dash: 'solid', name: 'Footer line' }));
    const q = fh - 2.6;
    els.push(E('qr', { x: 3, y: y0 + 1, w: q, h: q, data: '{uid}', color: '$primary', pad: 0, name: 'QR code' }));
    els.push(E('barcode', { x: W / 2 - 28, y: y0 + 1.2, w: 56, h: fh - 3.2, data: '{serial}', color: '#111111', size: 6, showText: true, name: 'Barcode' }));
    els.push(E('uid', { x: W - 64, y: y0 + 1.2, w: 61, h: (fh - 3) / 2, label: 'UID  ', align: 'right', size: 6.5, weight: 700, color: '$primary', name: 'Unique ID' }));
    els.push(E('text', { x: W - 64, y: y0 + 1.2 + (fh - 3) / 2, w: 61, h: (fh - 3) / 2, text: o.footNote || 'Printed {date}', size: 6, color: '$muted', align: 'right', dir: 'ltr', name: 'Footer note' }));
    return els;
  }

  function sigRow(E, W, y, left, right, rtl) {
    const half = (W - 9) / 2;
    const opt = { h: 5.8, size: 8.5, weight: 700, line: 'dotted', color: '$text', dir: rtl ? 'rtl' : 'ltr' };
    return [
      E('field', Object.assign({ x: W / 2 + 1.5, y, w: half, label: right, name: 'Signature 1' }, opt)),
      E('field', Object.assign({ x: 3, y, w: half, label: left, name: 'Signature 2' }, opt)),
    ];
  }

  const tableStyle = (classic) =>
    classic
      ? { headerBg: '#e6eaf2', headerColor: '$text', zebra: false, border: '#8892a6', borderW: 0.22, radius: 0 }
      : { headerBg: '$primary', headerColor: '$white', zebra: true, border: '$line', borderW: 0.2, radius: 1.6 };

  const baseTheme = { primary: '#1d3f8a', accent: '#2f8fe0', text: '#16202e', muted: '#6b778c', font: 'Cairo' };

  /* ---------- 1. Warehouse -> Makkah, Dukan Shop 6 (portrait, 3 per page) ---------- */
  function makkah(classic) {
    const E = maker();
    const W = 194, H = 91.667;
    const els = header(E, W, { classic, title: '{company}', subtitle: 'من المستودع إلى مكة - دكان محل 6', serialLabel: 'رقم' });
    els.push(E('field', { x: W / 2 + 1.5, y: 17.5, w: W / 2 - 4.5, h: 6, label: 'اسم السائق :', size: 9, weight: 700, line: 'dotted', name: 'Driver name' }));
    els.push(E('date', { x: 3, y: 17.5, w: W / 2 - 4.5, h: 6, label: 'التاريخ :', size: 9, weight: 700, name: 'Date' }));
    const fh = 15;
    const sy = H - fh - 7.2;
    els.push(
      E('table', Object.assign({
        x: 3, y: 25, w: W - 6, h: sy - 1.5 - 25, rows: 5, headerH: 5.6, totalRow: true, totalH: 5.6, totalLabel: 'إجمالي الكراتين', totalSpan: 3, size: 9, headerSize: 8,
        cols: [
          { title: 'الرقم', w: 7, kind: 'index' },
          { title: 'طلب / زبون / موقع', w: 40 },
          { title: 'رقم الطلب / رقم عرض السعر', w: 30 },
          { title: 'عدد الكراتين', w: 13 },
        ], name: 'Orders table',
      }, tableStyle(classic)))
    );
    els.push(...sigRow(E, W, sy, 'توقيع السائق :', 'توقيع المُسلِّم (أمين المستودع) :', true));
    els.push(...footer(E, W, H, { footerH: fh }));
    return {
      page: { size: 'A4', orientation: 'portrait', margin: 8 },
      grid: { cols: 1, rows: 3, gap: 3, cut: 'dashed', flow: 'ltr' },
      elements: els,
    };
  }

  /* ---------- 2. Delivery handover (landscape, 2 per page, 15 rows) ---------- */
  function handover(classic) {
    const E = maker();
    const W = 138.5, H = 196;
    const hh = 17;
    const els = header(E, W, { classic, h: hh, title: '{company}', subtitle: 'نموذج تسليم وتوصيل البضائع', serialLabel: 'رقم', titleSize: 11, subSize: 8.5 });
    els.push(E('field', { x: W / 2 + 1.5, y: hh + 3, w: W / 2 - 4.5, h: 6, label: 'اسم السائق :', size: 9, weight: 700, line: 'dotted', name: 'Driver name' }));
    els.push(E('date', { x: 3, y: hh + 3, w: W / 2 - 4.5, h: 6, label: 'التاريخ :', size: 9, weight: 700, name: 'Date' }));
    const fh = 15;
    const sy = H - fh - 7.2;
    const ty = hh + 12;
    els.push(
      E('table', Object.assign({
        x: 3, y: ty, w: W - 6, h: sy - 1.5 - ty, rows: 15, headerH: 9, totalRow: true, totalH: 6.5, totalLabel: 'إجمالي الكراتين', totalSpan: 3, size: 9, headerSize: 7.5,
        cols: [
          { title: 'الرقم', w: 7, kind: 'index' },
          { title: 'طلب / زبون / موقع', w: 36 },
          { title: 'رقم الطلب /\nرقم عرض السعر', w: 21 },
          { title: 'عدد\nالكراتين', w: 12 },
          { title: 'التوقيع', w: 18 },
        ], name: 'Orders table',
      }, tableStyle(classic)))
    );
    els.push(...sigRow(E, W, sy, 'توقيع السائق :', 'توقيع المُسلِّم (أمين المستودع) :', true));
    els.push(...footer(E, W, H, { footerH: fh }));
    return {
      page: { size: 'A4', orientation: 'landscape', margin: 7 },
      grid: { cols: 2, rows: 1, gap: 6, cut: 'dashed', flow: 'rtl' },
      elements: els,
    };
  }

  /* ---------- 3. Delivery slip (portrait, 2 per page) ---------- */
  function slips(classic) {
    const E = maker();
    const W = 194, H = 137.5;
    const els = header(E, W, { classic, title: 'إيصال تسليم', subtitle: '{company}', serialLabel: 'رقم', titleSize: 14 });
    const colW = W / 2 - 6;
    const xr = W / 2 + 3, xl = 3;
    const y0 = 21, pitch = 12.5;
    const f = (x, i, label, extra) => E('field', Object.assign({ x, y: y0 + i * pitch, w: colW, h: 7, label, size: 9.5, weight: 700, line: 'dotted' }, extra || {}));
    els.push(f(xr, 0, 'اسم السائق :', { name: 'Driver name' }));
    els.push(f(xr, 1, 'رقم المركبة :', { name: 'Vehicle no.' }));
    els.push(E('date', { x: xr, y: y0 + 2 * pitch, w: colW, h: 7, label: 'التاريخ :', size: 9.5, weight: 700, name: 'Date' }));
    els.push(f(xr, 3, 'اسم المستلم :', { name: 'Receiver' }));
    els.push(f(xr, 4, 'رقم الجوال :', { name: 'Receiver phone' }));
    els.push(f(xl, 0, 'اسم المرسل :', { name: 'Sender' }));
    els.push(f(xl, 1, 'رقم الجوال :', { name: 'Sender phone' }));
    els.push(f(xl, 2, 'المُخرِج :', { name: 'Issued by' }));
    els.push(f(xl, 3, 'عدد الكراتين :', { name: 'Cartons' }));
    els.push(f(xl, 4, 'رقم الفاتورة :', { name: 'Invoice no.' }));
    els.push(E('line', { x: W / 2, y: 21, w: 1, h: 60, vertical: true, stroke: '$line', strokeW: 0.25, dash: 'dashed', name: 'Divider' }));
    const fh = 15;
    const sy = H - fh - 7.2;
    els.push(E('rect', { x: 3, y: y0 + 5 * pitch + 1, w: W - 6, h: sy - (y0 + 5 * pitch + 1) - 3, fill: classic ? 'none' : '$tint', stroke: classic ? '#8892a6' : '$line', strokeW: 0.25, dash: 'dashed', radius: classic ? 0 : 1.6, name: 'Notes box' }));
    els.push(E('text', { x: W - 30, y: y0 + 5 * pitch + 1.5, w: 26, h: 5, text: 'ملاحظات', size: 8, weight: 700, color: '$muted', align: 'right', name: 'Notes label' }));
    els.push(...sigRow(E, W, sy, 'توقيع السائق :', 'توقيع المستلم :', true));
    els.push(...footer(E, W, H, { footerH: fh }));
    return {
      page: { size: 'A4', orientation: 'portrait', margin: 8 },
      grid: { cols: 1, rows: 2, gap: 6, cut: 'dashed', flow: 'ltr' },
      elements: els,
    };
  }

  /* ---------- 4. Factory -> Warehouse (portrait, 3 per page, EN/AR) ---------- */
  function factory(classic) {
    const E = maker();
    const W = 194, H = 91.667;
    const hh = 11.5;
    const fh = 11.5;
    const els = header(E, W, { classic, h: hh, title: 'FROM FACTORY TO WAREHOUSE', subtitle: 'من المصنع إلى المستودع', serialLabel: 'No.', titleSize: 11.5, subSize: 8 });
    els.push(E('date', { x: 3, y: hh + 1.6, w: 95, h: 5.5, label: 'Date:', size: 8.5, weight: 700, dir: 'ltr', name: 'Date' }));
    els.push(E('field', { x: 102, y: hh + 1.6, w: 89, h: 5.5, label: 'Order No:', size: 8.5, weight: 700, line: 'dotted', dir: 'ltr', name: 'Order no.' }));
    const sy = H - fh - 6.5;
    const ty = hh + 8.4;
    els.push(
      E('table', Object.assign({
        x: 3, y: ty, w: W - 6, h: sy - 1.2 - ty, rows: 10, headerH: 4.8, totalRow: false, size: 8.5, headerSize: 8, dir: 'ltr',
        cols: [
          { title: 'S.No', w: 8, kind: 'index' },
          { title: 'Item No', w: 58 },
          { title: 'CTN', w: 17 },
          { title: 'PCS', w: 17 },
        ], name: 'Items table',
      }, tableStyle(classic)))
    );
    els.push(...sigRow(E, W, sy, 'Signature / التوقيع :', 'Warehouse keeper / أمين المستودع :', false));
    els.push(...footer(E, W, H, { footerH: fh }));
    return {
      page: { size: 'A4', orientation: 'portrait', margin: 8 },
      grid: { cols: 1, rows: 3, gap: 3, cut: 'dashed', flow: 'ltr' },
      rtl: false,
      elements: els,
    };
  }

  const DEFS = [
    { key: 'makkah', build: makkah, name: 'Makkah - Dukan Shop 6 (3 per page)', nameAr: 'من المستودع إلى مكة - دكان محل 6', rtl: true, seq: { name: 'Makkah Dukan Shop 6', prefix: 'MK{YYYY}/', digits: 4 }, uidPrefix: 'MK' },
    { key: 'handover', build: handover, name: 'Delivery Handover - Landscape (2 per page)', nameAr: 'نموذج تسليم - عرضي', rtl: true, seq: { name: 'Delivery Handover', prefix: 'DH{YYYY}/', digits: 4 }, uidPrefix: 'DH' },
    { key: 'slips', build: slips, name: 'Delivery Slip (2 per page)', nameAr: 'إيصال تسليم', rtl: true, seq: { name: 'Delivery Slips', prefix: 'SL{YYYY}/', digits: 4 }, uidPrefix: 'SL' },
    { key: 'factory', build: factory, name: 'Factory to Warehouse (3 per page)', nameAr: 'من المصنع إلى المستودع', rtl: false, seq: { name: 'Factory to Warehouse', prefix: 'FW{YYYY}/', digits: 4 }, uidPrefix: 'FW' },
  ];

  /* Build full template + sequence records. */
  function install(Core) {
    const now = new Date().toISOString();
    const sequences = [];
    const templates = [];
    DEFS.forEach((d) => {
      const seqId = 'seq-' + d.key;
      sequences.push(Object.assign({ id: seqId, start: 1, next: 1, step: 1, suffix: '', reset: 'yearly', periodKey: Core.periodKey('yearly'), createdAt: now, updatedAt: now }, d.seq));
      [false, true].forEach((classic) => {
        const b = d.build(classic);
        templates.push(Object.assign({
          id: 'tpl-' + d.key + (classic ? '-classic' : ''),
          name: d.name + (classic ? ' - Classic' : ''),
          nameAr: d.nameAr,
          description: classic ? 'Faithful to the original Word form: plain header and light grey table.' : 'Modern style: brand header, serial badge, QR code and barcode.',
          style: classic ? 'classic' : 'modern',
          builtin: true,
          rtl: d.rtl,
          theme: Object.assign({}, baseTheme),
          watermark: Object.assign({}, WM),
          sequenceId: seqId,
          uidPrefix: d.uidPrefix,
          createdAt: now,
          updatedAt: now,
        }, b));
      });
    });
    return { sequences, templates };
  }

  /* Blank starter used by "New template". */
  function blank(Core, opts) {
    opts = opts || {};
    const E = maker();
    const cols = opts.cols || 1, rows = opts.rows || 2;
    const tpl = {
      id: 'tpl-' + Core.uuid(),
      name: opts.name || 'New template',
      nameAr: '',
      description: '',
      style: 'custom',
      builtin: false,
      rtl: opts.rtl !== false,
      theme: Object.assign({}, baseTheme),
      watermark: Object.assign({}, WM),
      page: { size: opts.size || 'A4', orientation: opts.orientation || 'portrait', margin: 8 },
      grid: { cols, rows, gap: 4, cut: 'dashed', flow: opts.rtl === false ? 'ltr' : 'rtl' },
      sequenceId: opts.sequenceId || null,
      uidPrefix: opts.uidPrefix || 'HS',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const s = Core.slipSize(tpl);
    tpl.elements = header(E, s.w, { title: '{company}', subtitle: opts.name || 'New template', serialLabel: opts.rtl === false ? 'No.' : 'رقم' }).concat(footer(E, s.w, s.h, {}));
    return tpl;
  }

  root.Presets = { DEFS, install, blank, WM, baseTheme, header, footer, maker };
})(typeof self !== 'undefined' ? self : this);
