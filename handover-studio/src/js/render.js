/* Slip / page renderer. Produces HTML strings (mm based) used by the designer canvas,
   previews, thumbnails and the print documents - one engine so what you see is what prints. */
(function (root) {
  'use strict';
  const C = root.Core;
  const esc = C.esc;
  const MM = 96 / 25.4; // px per mm

  const FONTS = {
    Cairo: "'Cairo','Segoe UI',Tahoma,Arial,sans-serif",
    Tahoma: "Tahoma,'Segoe UI',Arial,sans-serif",
    Arial: "Arial,'Segoe UI',Tahoma,sans-serif",
    'Segoe UI': "'Segoe UI',Tahoma,Arial,sans-serif",
    'Times New Roman': "'Times New Roman','Traditional Arabic',serif",
    Consolas: "Consolas,'Courier New',monospace",
  };

  /* ---------- colours ---------- */
  function hexToRgb(h) {
    h = String(h || '').replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return isNaN(n) ? [0, 0, 0] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(a, b, t) {
    const A = hexToRgb(a), B = hexToRgb(b);
    return '#' + A.map((v, i) => Math.round(v * (1 - t) + B[i] * t).toString(16).padStart(2, '0')).join('');
  }
  function palette(tpl) {
    const t = (tpl && tpl.theme) || {};
    const primary = t.primary || '#1f3a6e';
    return {
      primary,
      accent: t.accent || '#2e86de',
      text: t.text || '#16202e',
      muted: t.muted || '#6b778c',
      line: t.line || mix(primary, '#ffffff', 0.7),
      tint: mix(primary, '#ffffff', 0.92),
      white: '#ffffff',
      black: '#000000',
      paper: t.paper || '#ffffff',
    };
  }
  function col(pal, v, fallback) {
    if (v == null || v === '') return fallback || 'transparent';
    if (v === 'none' || v === 'transparent') return 'transparent';
    if (v[0] === '$') return pal[v.slice(1)] || fallback || '#000';
    return v;
  }

  /* ---------- QR (qrcode-generator) ---------- */
  const qrCache = new Map();
  function qrSvg(text, fg, bg) {
    const key = text + '|' + fg + '|' + bg;
    if (qrCache.has(key)) return qrCache.get(key);
    let svg;
    try {
      const qr = root.qrcode(0, 'M');
      qr.addData(String(text));
      qr.make();
      const n = qr.getModuleCount();
      let d = '';
      for (let r = 0; r < n; r++)
        for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" preserveAspectRatio="xMidYMid meet" shape-rendering="crispEdges" style="width:100%;height:100%;display:block;background:${bg}"><path fill="${fg}" d="${d}"/></svg>`;
    } catch (e) {
      svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><text x="1" y="6" font-size="3">QR?</text></svg>';
    }
    if (qrCache.size > 600) qrCache.clear();
    qrCache.set(key, svg);
    return svg;
  }

  /* ---------- Code 128 (subset B) ---------- */
  const C128 = ('212222,222122,222221,121223,121322,131222,122213,122312,132212,221213,221312,231212,112232,122132,122231,113222,123122,123221,223211,221132,' +
    '221231,213212,223112,312131,311222,321122,321221,312212,322112,322211,212123,212321,232121,111323,131123,131321,112313,132113,132311,211313,' +
    '231113,231311,112133,112331,132131,113123,113321,133121,313121,211331,231131,213113,213311,213131,311123,311321,331121,312113,312311,332111,' +
    '314111,221411,431111,111224,111422,121124,121421,141122,141221,112214,112412,122114,122411,142112,142211,241211,221114,413111,241112,134111,' +
    '111242,121142,121241,114212,124112,124211,411212,421112,421211,212141,214121,412121,111143,111341,131141,114113,114311,411113,411311,113141,' +
    '114131,311141,411131,211412,211214,211232,2331112').split(',');
  function code128(text) {
    const vals = [104];
    for (const ch of String(text)) {
      const c = ch.charCodeAt(0);
      vals.push(c >= 32 && c <= 126 ? c - 32 : 0);
    }
    let sum = 104;
    for (let i = 1; i < vals.length; i++) sum += vals[i] * i;
    vals.push(sum % 103, 106);
    let x = 10, rects = '';
    vals.forEach((v) => {
      const p = C128[v];
      for (let i = 0; i < p.length; i++) {
        const w = +p[i];
        if (i % 2 === 0) rects += `<rect x="${x}" y="0" width="${w}" height="1"/>`;
        x += w;
      }
    });
    return { width: x + 10, rects };
  }
  function barcodeSvg(text, fg) {
    const b = code128(text);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${b.width} 1" preserveAspectRatio="none" shape-rendering="crispEdges" style="width:100%;height:100%;display:block"><g fill="${fg}">${b.rects}</g></svg>`;
  }

  /* ---------- tokens ---------- */
  function tokens(str, ctx) {
    const co = ctx.company || {};
    return String(str == null ? '' : str).replace(/\{(serial|uid|date|page|pages|slip|company|companyEn|tagline|city)\}/g, (m, k) => {
      switch (k) {
        case 'serial': return ctx.serial || '';
        case 'uid': return ctx.uid || '';
        case 'date': return ctx.dateText || '';
        case 'page': return ctx.page != null ? ctx.page : '';
        case 'pages': return ctx.pages != null ? ctx.pages : '';
        case 'slip': return ctx.slipNo != null ? ctx.slipNo : '';
        case 'company': return co.name || '';
        case 'companyEn': return co.nameEn || '';
        case 'tagline': return co.tagline || '';
        case 'city': return co.city || '';
      }
      return m;
    });
  }
  const multiline = (s) => esc(s).replace(/\n/g, '<br>');

  /* ---------- elements ---------- */
  function imgSrc(el, ctx) {
    const a = ctx.assets || {};
    if (!el.src || el.src === 'logo') return a.logoMark || a.logo || '';
    if (el.src === 'logo-full') return a.logoFull || a.logo || '';
    return el.src;
  }

  function renderElement(tpl, el, ctx, pal) {
    if (el.visible === false && !ctx.design) return '';
    const dirDefault = tpl.rtl ? 'rtl' : 'ltr';
    const dir = el.dir && el.dir !== 'auto' ? el.dir : dirDefault;
    const rot = el.rot ? `transform:rotate(${el.rot}deg);` : '';
    let box = `left:${C.round(el.x, 3)}mm;top:${C.round(el.y, 3)}mm;width:${C.round(el.w, 3)}mm;height:${C.round(el.h, 3)}mm;z-index:${(el.z || 0) + 2};${rot}`;
    if (el.visible === false) box += 'opacity:.2;';
    const attrs = `class="sp-el sp-${el.type}" data-id="${esc(el.id)}"`;
    const font = el.font && FONTS[el.font] ? `font-family:${FONTS[el.font]};` : '';
    const size = el.size ? `font-size:${el.size}pt;` : '';
    const weight = el.weight ? `font-weight:${el.weight};` : '';
    const color = `color:${col(pal, el.color, pal.text)};`;
    const jc = { left: 'flex-start', center: 'center', right: 'flex-end' };
    const ai = { top: 'flex-start', middle: 'center', bottom: 'flex-end' };

    switch (el.type) {
      case 'text': {
        const bg = el.bg ? `background:${col(pal, el.bg)};` : '';
        const br = el.radius ? `border-radius:${el.radius}mm;` : '';
        const bd = el.border ? `border:${el.borderW || 0.25}mm solid ${col(pal, el.border)};` : '';
        const ls = el.letterSpacing ? `letter-spacing:${el.letterSpacing}pt;` : '';
        const it = el.italic ? 'font-style:italic;' : '';
        const pd = el.pad != null ? `padding:0 ${el.pad}mm;` : '';
        const al = el.align || 'center';
        return `<div ${attrs} style="${box}display:flex;align-items:${ai[el.valign || 'middle']};direction:${dir};${font}${size}${weight}${color}${bg}${br}${bd}${ls}${it}${pd}line-height:1.2;"><div style="width:100%;text-align:${al};">${multiline(tokens(el.text, ctx))}</div></div>`;
      }
      case 'field': {
        const lineCol = col(pal, el.lineColor, pal.muted);
        const ln = el.line && el.line !== 'none' ? `border-bottom:${el.lineW || 0.25}mm ${el.line} ${lineCol};` : '';
        const prefill = ctx.prefill && ctx.prefill[el.id] != null && ctx.prefill[el.id] !== '' ? ctx.prefill[el.id] : el.value || '';
        const lw = el.labelW ? `width:${el.labelW}mm;` : '';
        return `<div ${attrs} style="${box}display:flex;align-items:flex-end;direction:${dir};${font}${size}${weight}${color}line-height:1.2;"><span style="white-space:nowrap;${lw}${el.labelW ? 'flex:none;' : ''}padding-bottom:.3mm;color:${col(pal, el.labelColor, pal.text)};">${esc(tokens(el.label, ctx))}</span><span style="flex:1;min-width:4mm;margin:0 1.5mm;height:${el.lineH || 100}%;${ln}text-align:center;overflow:hidden;white-space:nowrap;padding-bottom:.2mm;font-weight:600;display:flex;align-items:flex-end;justify-content:center;">${esc(tokens(prefill, ctx))}</span></div>`;
      }
      case 'date': {
        const lineCol = col(pal, el.lineColor, pal.muted);
        const seg = (t, w) => `<span style="display:inline-block;width:${w}mm;text-align:center;border-bottom:.25mm ${el.line || 'dotted'} ${lineCol};height:1.25em;vertical-align:bottom;font-weight:600;">${esc(t)}</span>`;
        let d = '', m = '', y = '';
        const f = ctx.dateParts;
        if (f) { d = f[0]; m = f[1]; y = f[2]; }
        return `<div ${attrs} style="${box}display:flex;align-items:flex-end;direction:${dir};${font}${size}${weight}${color}line-height:1.2;"><span style="white-space:nowrap;padding-bottom:.3mm;">${esc(el.label)}</span><span style="margin:0 1.5mm;white-space:nowrap;direction:ltr;">${seg(d, 8)} / ${seg(m, 8)} / ${seg(y, 12)}</span></div>`;
      }
      case 'table': return renderTable(tpl, el, ctx, pal, box, attrs, dir);
      case 'image': {
        const src = imgSrc(el, ctx);
        const op = el.opacity != null ? `opacity:${el.opacity};` : '';
        const br = el.radius ? `border-radius:${el.radius}mm;` : '';
        return `<div ${attrs} style="${box}${op}${br}overflow:hidden;">${src ? `<img src="${esc(src)}" style="width:100%;height:100%;object-fit:${el.fit || 'contain'};display:block;">` : ''}</div>`;
      }
      case 'qr': {
        const text = tokens(el.data || '{uid}', ctx) || 'EMPTY';
        const pad = el.pad != null ? el.pad : 0.8;
        const bd = el.border ? `border:.25mm solid ${col(pal, el.border)};` : '';
        return `<div ${attrs} style="${box}background:${col(pal, el.bg, '#fff')};padding:${pad}mm;${bd}border-radius:${el.radius || 0}mm;">${qrSvg(text, col(pal, el.color, '#000'), col(pal, el.bg, '#fff'))}</div>`;
      }
      case 'barcode': {
        const text = tokens(el.data || '{serial}', ctx) || '0';
        const cap = el.showText !== false ? `<div style="font-size:${el.size || 6}pt;text-align:center;line-height:1.1;font-family:Consolas,monospace;letter-spacing:.2pt;padding-top:.4mm;color:${col(pal, el.color, '#000')}">${esc(text)}</div>` : '';
        return `<div ${attrs} style="${box}display:flex;flex-direction:column;background:${col(pal, el.bg, 'transparent')};"><div style="flex:1;min-height:0;">${barcodeSvg(text, col(pal, el.color, '#000'))}</div>${cap}</div>`;
      }
      case 'serial': {
        const style = el.style || 'badge';
        const bg = style === 'plain' ? 'transparent' : col(pal, el.bg, '#fff');
        const bd = style === 'boxed' ? `border:${el.borderW || 0.4}mm solid ${col(pal, el.border, pal.primary)};` : '';
        const br = style === 'plain' ? '' : `border-radius:${el.radius != null ? el.radius : 2}mm;`;
        const lab = el.label ? `<span style="font-size:${(el.size || 11) * 0.62}pt;font-weight:600;opacity:.8;white-space:nowrap;margin:0 1.2mm;">${esc(el.label)}</span>` : '';
        const dirS = el.dir === 'rtl' ? 'rtl' : 'ltr';
        return `<div ${attrs} style="${box}display:flex;align-items:center;justify-content:center;direction:${dirS};background:${bg};${bd}${br}${font}${color}"><span style="direction:ltr;unicode-bidi:isolate;font-size:${el.size || 11}pt;font-weight:${el.weight || 800};letter-spacing:.3pt;font-variant-numeric:tabular-nums;white-space:nowrap;">${esc(ctx.serial || '')}</span>${lab}</div>`;
      }
      case 'uid': {
        return `<div ${attrs} style="${box}display:flex;align-items:center;justify-content:${jc[el.align || 'left']};direction:ltr;font-family:Consolas,'Courier New',monospace;font-size:${el.size || 6}pt;${weight}${color}letter-spacing:.3pt;white-space:nowrap;">${esc(el.label || '')}${esc(ctx.uid || '')}</div>`;
      }
      case 'rect': {
        const fill = col(pal, el.fill);
        const bd = el.stroke && el.stroke !== 'none' ? `border:${el.strokeW || 0.3}mm ${el.dash || 'solid'} ${col(pal, el.stroke)};` : '';
        const br = `border-radius:${el.radius || 0}mm;`;
        const sh = el.shadow ? 'box-shadow:0 .4mm 1mm rgba(0,0,0,.18);' : '';
        const gr = el.fill2 ? `background:linear-gradient(${el.angle != null ? el.angle : 90}deg,${fill},${col(pal, el.fill2)});` : `background:${fill};`;
        return `<div ${attrs} style="${box}${gr}${bd}${br}${sh}"></div>`;
      }
      case 'line': {
        const c = col(pal, el.stroke, pal.line);
        const w = el.strokeW || 0.3;
        const st = el.dash || 'solid';
        const inner = el.vertical
          ? `position:absolute;left:50%;top:0;bottom:0;border-left:${w}mm ${st} ${c};`
          : `position:absolute;top:50%;left:0;right:0;border-top:${w}mm ${st} ${c};`;
        return `<div ${attrs} style="${box}"><div style="${inner}"></div></div>`;
      }
    }
    return '';
  }

  function renderTable(tpl, el, ctx, pal, box, attrs, dir) {
    const cols = el.cols || [];
    const totalW = cols.reduce((s, c) => s + (+c.w || 1), 0) || 1;
    const headerH = el.headerH != null ? el.headerH : 6;
    const totalH = el.totalRow ? (el.totalH != null ? el.totalH : 6) : 0;
    const rows = Math.max(1, +el.rows || 1);
    const rowH = Math.max(2, (el.h - headerH - totalH) / rows);
    const bcol = col(pal, el.border, pal.line);
    const bw = el.borderW != null ? el.borderW : 0.2;
    const fs = el.size || 8;
    const hfs = el.headerSize || fs;
    const hbg = col(pal, el.headerBg, pal.primary);
    const hcol = col(pal, el.headerColor, '#fff');
    const zebra = el.zebra ? col(pal, el.zebraColor, pal.tint) : null;
    const cell = `border:${bw}mm solid ${bcol};padding:0 .8mm;overflow:hidden;line-height:1.1;`;
    let h = `<div ${attrs} style="${box}direction:${dir};border-radius:${el.radius || 0}mm;overflow:hidden;font-size:${fs}pt;color:${pal.text};"><table style="width:100%;height:100%;border-collapse:collapse;table-layout:fixed;"><colgroup>`;
    cols.forEach((c) => (h += `<col style="width:${((+c.w || 1) / totalW) * 100}%">`));
    h += '</colgroup><thead><tr style="height:' + headerH + 'mm;">';
    cols.forEach((c) => (h += `<th style="${cell}background:${hbg};color:${hcol};font-size:${hfs}pt;font-weight:700;line-height:1.1;text-align:center;">${multiline(c.title)}</th>`));
    h += '</tr></thead><tbody>';
    const start = el.startNo != null ? +el.startNo : 1;
    for (let r = 0; r < rows; r++) {
      const bg = zebra && r % 2 === 1 ? `background:${zebra};` : '';
      h += `<tr style="height:${rowH}mm;">`;
      cols.forEach((c) => {
        const txt = c.kind === 'index' ? start + r : '';
        h += `<td style="${cell}${bg}text-align:${c.align || 'center'};${c.kind === 'index' ? `color:${pal.muted};font-weight:700;` : ''}">${txt}</td>`;
      });
      h += '</tr>';
    }
    if (el.totalRow) {
      const span = Math.min(Math.max(1, +el.totalSpan || 1), cols.length);
      h += `<tr style="height:${totalH}mm;"><td colspan="${span}" style="${cell}background:${col(pal, el.totalBg, pal.tint)};font-weight:700;text-align:center;font-size:${hfs}pt;color:${col(pal, el.totalColor, pal.primary)};">${esc(el.totalLabel || '')}</td>`;
      for (let i = span; i < cols.length; i++) h += `<td style="${cell}background:${col(pal, el.totalBg, pal.tint)};"></td>`;
      h += '</tr>';
    }
    return h + '</tbody></table></div>';
  }

  /* ---------- watermark ---------- */
  function watermarkHTML(tpl, ctx, pal) {
    const wm = tpl.watermark;
    if (!wm || wm.mode === 'none' || ctx.noWatermark) return '';
    const a = ctx.assets || {};
    const src = wm.mode === 'logo' ? (wm.source === 'full' ? a.logoFull : a.logoMark) || a.logo : null;
    const text = wm.mode === 'text' ? tokens(wm.text || '{company}', ctx) : null;
    if (!src && !text) return '';
    const op = wm.opacity != null ? wm.opacity : 0.08;
    const rot = wm.rotation != null ? wm.rotation : -25;
    const gray = wm.grayscale ? 'filter:grayscale(1);' : '';
    const size = wm.size || 55;
    if (!wm.tile) {
      const inner = src
        ? `<img src="${esc(src)}" style="width:${size}%;${gray}">`
        : `<div style="font-size:${size / 4}mm;font-weight:800;color:${col(pal, wm.color, pal.primary)};white-space:nowrap;">${esc(text)}</div>`;
      return `<div class="sp-wm" style="opacity:${op};display:flex;align-items:center;justify-content:center;"><div style="transform:rotate(${rot}deg);display:flex;justify-content:center;width:100%;">${inner}</div></div>`;
    }
    const tile = Math.max(10, size * 0.6); // tile image width in mm
    const cell = tile * 1.7;
    let svg;
    if (src) svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cell}mm" height="${cell}mm" viewBox="0 0 ${cell} ${cell}"><image href="${src}" x="${(cell - tile) / 2}" y="${(cell - tile / 2) / 2 - tile / 4}" width="${tile}" height="${tile / 2}" preserveAspectRatio="xMidYMid meet"/></svg>`;
    else svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cell}mm" height="${cell / 3}mm" viewBox="0 0 ${cell} ${cell / 3}"><text x="50%" y="55%" text-anchor="middle" font-family="Cairo,Tahoma,Arial" font-weight="800" font-size="${tile / 6}" fill="${col(pal, wm.color, pal.primary)}">${esc(text)}</text></svg>`;
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    return `<div class="sp-wm" style="opacity:${op};${gray}"><div style="position:absolute;left:-60%;top:-60%;width:220%;height:220%;transform:rotate(${rot}deg);background:url('${url}') repeat;background-size:${cell}mm auto;"></div></div>`;
  }

  /* ---------- slip / page ---------- */
  function elementsSorted(tpl) {
    return (tpl.elements || []).slice().sort((a, b) => (a.z || 0) - (b.z || 0));
  }
  function slipHTML(tpl, ctx) {
    ctx = Object.assign({ company: {}, assets: {} }, ctx);
    const pal = palette(tpl);
    const s = C.slipSize(tpl);
    if (ctx.fillDate && !ctx.dateParts) {
      const d = ctx.dateObj || new Date();
      ctx.dateParts = [C.pad(d.getDate(), 2), C.pad(d.getMonth() + 1, 2), String(d.getFullYear())];
      ctx.dateText = C.fmtDate(d);
    } else if (!ctx.dateText) ctx.dateText = C.fmtDate(ctx.dateObj || new Date());
    const cut = ctx.noGuides ? 'none' : tpl.grid.cut || 'dashed';
    const font = FONTS[(tpl.theme && tpl.theme.font) || 'Cairo'] || FONTS.Cairo;
    let h = `<div class="sp-slip cut-${cut}" style="width:${s.w}mm;height:${s.h}mm;background:${palette(tpl).paper};font-family:${font};" data-slip="${ctx.slipNo || ''}">`;
    h += watermarkHTML(tpl, ctx, pal);
    elementsSorted(tpl).forEach((el) => (h += renderElement(tpl, el, ctx, pal)));
    return h + '</div>';
  }

  function pageHTML(tpl, slips, ctx, pageNo, pages) {
    const ps = C.pageSize(tpl.page);
    const s = C.slipSize(tpl);
    const g = tpl.grid;
    let h = `<section class="sp-page" style="width:${ps.w}mm;height:${ps.h}mm;padding:${tpl.page.margin}mm;"><div class="sp-grid" style="display:grid;direction:${g.flow === 'rtl' ? 'rtl' : 'ltr'};grid-template-columns:repeat(${g.cols},${s.w}mm);grid-template-rows:repeat(${g.rows},${s.h}mm);gap:${g.gap}mm;">`;
    slips.forEach((sl, i) => {
      h += slipHTML(tpl, Object.assign({}, ctx, sl, { page: pageNo, pages, slipNo: (pageNo - 1) * g.cols * g.rows + i + 1 }));
    });
    return h + '</div></section>';
  }

  /* Split a flat list of slips ({serial, uid}) into pages. */
  function paginate(tpl, slips, ctx) {
    const per = tpl.grid.cols * tpl.grid.rows;
    const pages = Math.max(1, Math.ceil(slips.length / per));
    let h = '';
    for (let p = 0; p < pages; p++) h += pageHTML(tpl, slips.slice(p * per, p * per + per), ctx, p + 1, pages);
    return { html: h, pages };
  }

  const CSS = `
.sp-page{position:relative;background:#fff;box-sizing:border-box;overflow:hidden;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
.sp-slip{position:relative;overflow:hidden;box-sizing:border-box;}
.sp-slip.cut-dashed::after,.sp-slip.cut-solid::after{content:'';position:absolute;inset:0;pointer-events:none;z-index:200;border:.25mm dashed #8a94a6;}
.sp-slip.cut-solid::after{border-style:solid;border-color:#b6bdca;}
.sp-el{position:absolute;box-sizing:border-box;}
.sp-wm{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:1;}
.sp-wm img{display:block;}
.sp-slip table td,.sp-slip table th{box-sizing:border-box;}
`;

  function fontFaceCSS(fonts) {
    return fonts || '';
  }

  /* Complete HTML document for printing / PDF. */
  function documentHTML(tpl, slips, ctx, opts) {
    opts = opts || {};
    const ps = C.pageSize(tpl.page);
    const orient = tpl.page.orientation === 'landscape' ? 'landscape' : 'portrait';
    const size = tpl.page.size && tpl.page.size !== 'Custom' ? tpl.page.size : `${ps.w}mm ${ps.h}mm`;
    const pg = paginate(tpl, slips, ctx);
    return {
      pages: pg.pages,
      html: `<!doctype html><html><head><meta charset="utf-8"><title>${esc(opts.title || tpl.name)}</title><style>${opts.fontCss || ''}
@page{size:${ps.w}mm ${ps.h}mm;margin:0;}
html,body{margin:0;padding:0;background:#fff;}
${CSS}
.sp-page{page-break-after:always;break-after:page;}
.sp-page:last-child{page-break-after:auto;break-after:auto;}
</style></head><body>${pg.html}</body></html>`,
    };
  }

  /* Scaled thumbnail of a rendered slip for galleries. */
  function thumb(tpl, ctx, widthPx) {
    const s = C.slipSize(tpl);
    const k = widthPx / (s.w * MM);
    const h = slipHTML(tpl, Object.assign({ noGuides: true }, ctx));
    return `<div class="sp-thumb" style="width:${widthPx}px;height:${Math.round(s.h * MM * k)}px;overflow:hidden;position:relative;"><div style="transform:scale(${k});transform-origin:0 0;width:${s.w}mm;height:${s.h}mm;position:absolute;left:0;top:0;">${h}</div></div>`;
  }

  root.Render = { MM, FONTS, CSS, palette, col, mix, tokens, slipHTML, pageHTML, paginate, documentHTML, thumb, qrSvg, code128, renderElement, fontFaceCSS };
})(typeof self !== 'undefined' ? self : this);
