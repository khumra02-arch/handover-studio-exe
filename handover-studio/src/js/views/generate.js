/* Generate & print numbered batches. */
(function (root) {
  'use strict';
  const { t, icon, $, $$, esc, html, toast, modal, confirmBox } = root.UI;
  const C = root.Core;
  const R = root.Render;
  const St = root.Store;
  const { S } = St;

  const G = { tplId: null, pages: 1, fill: 'today', customDate: '', prefill: {}, watermark: true, guides: true, note: '', slips: null, key: '', reprint: null, busy: false };

  function ctxFor(tpl) {
    const d = G.fill === 'custom' && G.customDate ? new Date(G.customDate + 'T12:00:00') : new Date();
    return St.ctx({ fillDate: G.fill !== 'none', dateObj: d, prefill: G.prefill, noWatermark: !G.watermark, noGuides: !G.guides });
  }
  function currentSlips(tpl) {
    if (G.reprint) return G.reprint.slips;
    const per = tpl.grid.cols * tpl.grid.rows;
    const count = Math.max(1, G.pages) * per;
    const seq = St.seqById(tpl.sequenceId);
    const start = seq ? C.effectiveNext(seq) : 0;
    const key = [tpl.id, count, start, tpl.uidPrefix, seq ? seq.prefix + seq.digits + seq.suffix : ''].join('|');
    if (G.key !== key || !G.slips) { G.slips = St.reserve(tpl, count); G.key = key; }
    return G.slips;
  }

  function previewPages(tpl, slips, wrap) {
    const per = tpl.grid.cols * tpl.grid.rows;
    const ps = C.pageSize(tpl.page);
    const maxPages = 6;
    const total = Math.ceil(slips.length / per);
    const avail = Math.max(300, wrap.clientWidth - 48);
    const k = Math.min(1.25, avail / (ps.w * R.MM));
    const ctx = ctxFor(tpl);
    let out = '';
    for (let p = 0; p < Math.min(total, maxPages); p++) {
      const ph = R.pageHTML(tpl, slips.slice(p * per, p * per + per), ctx, p + 1, total);
      out += `<div class="pv-page" style="width:${Math.round(ps.w * R.MM * k)}px;height:${Math.round(ps.h * R.MM * k)}px;"><div style="transform:scale(${k});transform-origin:0 0;width:${ps.w}mm;height:${ps.h}mm;">${ph}</div><span class="pv-no">${p + 1} / ${total}</span></div>`;
    }
    if (total > maxPages) out += `<p class="muted-p center">${esc(t('Previewing the first {a} of {b} pages. Everything is printed.', { a: maxPages, b: total }))}</p>`;
    wrap.innerHTML = out;
  }

  async function run(tpl, mode) {
    if (G.busy) return;
    const slips = currentSlips(tpl);
    G.busy = true;
    const btns = $$('.gen-actions .btn');
    btns.forEach((b) => (b.disabled = true));
    $('#gen-busy').hidden = false;
    try {
      await new Promise((r) => setTimeout(r, 30)); // let the busy overlay paint
      const ctx = ctxFor(tpl);
      const doc = R.documentHTML(tpl, slips, ctx, { fontCss: S.fontCss, title: tpl.name });
      const ps = C.pageSize(tpl.page);
      const safe = (s) => String(s).replace(/[\\/:*?"<>|]+/g, '-');
      const name = `${safe(tpl.name)} ${safe(slips[0].serial || 'batch')}${slips.length > 1 ? ' to ' + safe(slips[slips.length - 1].serial) : ''}.pdf`;
      const res = await root.api.print({ html: doc.html, mode, defaultName: name, paper: { w: ps.w, h: ps.h } });
      if (res && res.ok) {
        if (G.reprint) {
          const b = S.history.batches.find((x) => x.id === G.reprint.id);
          b.reprints = (b.reprints || 0) + 1;
          b.lastReprint = new Date().toISOString();
          await St.save('history');
          toast(t('Reprinted {n} slips (same numbers).', { n: slips.length }), 'ok');
        } else {
          const batch = await St.commitBatch({ tpl, slips, mode, note: G.note, pages: doc.pages, fillDate: G.fill !== 'none' });
          toast(t('Done. Issued {a} → {b}', { a: batch.from, b: batch.to }), 'ok');
          G.slips = null; G.note = '';
        }
        if (res.path && root.api.isElectron) {
          const open = await confirmBox(t('PDF saved'), res.path, t('Show in folder'));
          if (open) root.api.reveal(res.path);
        }
        refresh();
      } else if (res && res.error) toast(res.error, 'error');
    } catch (e) {
      console.error(e);
      toast(String(e.message || e), 'error');
    } finally {
      G.busy = false;
      $$('.gen-actions .btn').forEach((b) => (b.disabled = false));
      const bz = $('#gen-busy'); if (bz) bz.hidden = true;
    }
  }

  let refresh = () => {};

  function render(el, params) {
    // route: /generate[/tplId[/reprint/batchId]]
    G.reprint = null;
    if (params[0] && St.tplById(params[0])) { G.tplId = params[0]; G.slips = null; }
    if (params[1] === 'reprint' && params[2]) {
      const b = S.history.batches.find((x) => x.id === params[2]);
      if (b && St.tplById(b.templateId)) { G.reprint = b; G.tplId = b.templateId; }
    }
    if (!G.tplId || !St.tplById(G.tplId)) G.tplId = S.templates[0] && S.templates[0].id;
    if (!G.tplId) { el.innerHTML = `<div class="empty"><h3>${esc(t('No templates yet.'))}</h3><a class="btn primary" href="#/templates">${esc(t('Create one'))}</a></div>`; return; }
    if (S.settings.defaults && !G.initDone) { G.fill = S.settings.defaults.fillDate || 'today'; G.initDone = true; }

    el.innerHTML = `<header class="page-h"><div><h1>${esc(G.reprint ? t('Reprint batch') : t('Generate & Print'))}</h1><p class="sub" id="gen-sub"></p></div></header>
      <div class="gen"><aside class="gen-form card" id="gen-form"></aside>
      <section class="gen-prev" id="gen-prev"><div class="pv-wrap" id="pv"></div></section></div>
      <div class="busy" id="gen-busy" hidden><div class="spin"></div><span>${esc(t('Preparing slips…'))}</span></div>`;

    const form = $('#gen-form', el);
    const pv = $('#pv', el);

    refresh = function () {
      const tpl = St.tplById(G.tplId);
      const seq = St.seqById(tpl.sequenceId);
      const per = tpl.grid.cols * tpl.grid.rows;
      const slips = currentSlips(tpl);
      const total = slips.length;
      const pages = Math.ceil(total / per);
      const fields = tpl.elements.filter((e) => e.type === 'field');
      $('#gen-sub', el).textContent = G.reprint
        ? t('Batch {a} → {b}: the same serial numbers and IDs are printed again.', { a: G.reprint.from, b: G.reprint.to })
        : t('Pick a template and how many pages. Serial numbers continue automatically.');
      form.innerHTML = `
        <label class="lbl">${esc(t('Template'))}
          <select id="g-tpl" ${G.reprint ? 'disabled' : ''}>${S.templates.map((x) => `<option value="${esc(x.id)}" ${x.id === G.tplId ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
        <div class="seqbox">
          <div><span class="hint">${esc(t('Serial sequence'))}</span><b>${esc(seq ? seq.name : t('No sequence'))}</b></div>
          <div class="serials mono" dir="ltr"><span>${esc(slips[0].serial || '—')}</span><i>→</i><span>${esc(slips[total - 1].serial || '—')}</span></div>
          ${G.reprint ? '' : `<button class="btn sm" id="g-seq">${icon('edit', 14)}${esc(t('Edit'))}</button>`}
        </div>
        ${G.reprint ? '' : `<label class="lbl">${esc(t('Pages to print'))}
          <div class="stepper"><button class="icon-btn" id="g-minus">−</button><input id="g-pages" type="number" min="1" max="1000" value="${G.pages}"><button class="icon-btn" id="g-plus">+</button></div>
          <div class="chips">${[1, 2, 5, 10, 20, 50].map((n) => `<button class="chip ${G.pages === n ? 'on' : ''}" data-n="${n}">${n}</button>`).join('')}</div></label>`}
        <div class="sumline"><b>${total.toLocaleString()}</b> ${esc(t('slips'))} · <b>${pages}</b> ${esc(t('pages'))} · ${per} ${esc(t('per page'))}</div>
        <div class="lbl">${esc(t('Date on the slips'))}
          <div class="seg" id="g-fill">
            <button data-v="today" class="${G.fill === 'today' ? 'on' : ''}">${esc(t('Today'))}</button>
            <button data-v="custom" class="${G.fill === 'custom' ? 'on' : ''}">${esc(t('Pick date'))}</button>
            <button data-v="none" class="${G.fill === 'none' ? 'on' : ''}">${esc(t('Leave blank'))}</button></div>
          ${G.fill === 'custom' ? `<input type="date" id="g-date" value="${esc(G.customDate || new Date().toISOString().slice(0, 10))}">` : ''}</div>
        ${fields.length ? `<details class="fold"><summary>${esc(t('Pre-fill fields (optional)'))}</summary>${fields.map((f) => `<label class="lbl sm">${esc(f.label.replace(/[:：]\s*$/, ''))}<input data-pf="${esc(f.id)}" value="${esc(G.prefill[f.id] || '')}" placeholder="${esc(t('left blank for handwriting'))}"></label>`).join('')}</details>` : ''}
        <div class="checks">
          <label class="chk"><input type="checkbox" id="g-wm" ${G.watermark ? 'checked' : ''}> ${esc(t('Logo watermark'))}</label>
          <label class="chk"><input type="checkbox" id="g-guides" ${G.guides ? 'checked' : ''}> ${esc(t('Cut guides'))}</label></div>
        ${G.reprint ? '' : `<label class="lbl">${esc(t('Note for the history (optional)'))}<input id="g-note" value="${esc(G.note)}" placeholder="${esc(t('e.g. Driver Ahmed, Makkah run'))}"></label>`}
        <div class="gen-actions">
          <button class="btn primary lg" id="g-print">${icon('print', 18)}${esc(t('Print'))}</button>
          <button class="btn lg" id="g-pdf">${icon('download', 18)}${esc(t('Save as PDF'))}</button></div>
        <p class="fine">${esc(G.reprint ? t('Reprints do not use new numbers.') : t('Numbers are only used once the print or PDF succeeds.'))}</p>`;

      // events
      const sel = $('#g-tpl', form);
      if (sel) sel.onchange = () => { G.tplId = sel.value; G.slips = null; G.prefill = {}; refresh(); };
      const gseq = $('#g-seq', form);
      if (gseq) gseq.onclick = async () => { const r = await root.Seq.edit(seq || null); if (r) { G.slips = null; refresh(); } };
      const setPages = (n) => { G.pages = Math.max(1, Math.min(1000, n || 1)); refresh(); };
      const pg = $('#g-pages', form);
      if (pg) {
        pg.onchange = () => setPages(parseInt(pg.value, 10));
        $('#g-minus', form).onclick = () => setPages(G.pages - 1);
        $('#g-plus', form).onclick = () => setPages(G.pages + 1);
        $$('[data-n]', form).forEach((b) => (b.onclick = () => setPages(+b.dataset.n)));
      }
      $$('#g-fill button', form).forEach((b) => (b.onclick = () => { G.fill = b.dataset.v; refresh(); }));
      const gd = $('#g-date', form); if (gd) gd.onchange = () => { G.customDate = gd.value; drawPreview(); };
      $$('[data-pf]', form).forEach((i) => i.addEventListener('input', () => { G.prefill[i.dataset.pf] = i.value; drawPreviewDebounced(); }));
      $('#g-wm', form).onchange = (e) => { G.watermark = e.target.checked; drawPreview(); };
      $('#g-guides', form).onchange = (e) => { G.guides = e.target.checked; drawPreview(); };
      const nt = $('#g-note', form); if (nt) nt.oninput = () => (G.note = nt.value);
      $('#g-print', form).onclick = () => run(tpl, 'print');
      $('#g-pdf', form).onclick = () => run(tpl, 'pdf');
      drawPreview();
    };
    function drawPreview() { const tpl = St.tplById(G.tplId); previewPages(tpl, currentSlips(tpl), pv); }
    const drawPreviewDebounced = root.UI.debounce(drawPreview, 120);
    refresh();
    const onResize = root.UI.debounce(drawPreview, 150);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }

  root.App.register('generate', { render });
})(window);
