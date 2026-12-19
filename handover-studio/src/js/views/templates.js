/* Template gallery: create, duplicate, import/export, delete. */
(function (root) {
  'use strict';
  const { t, icon, $, $$, esc, html, toast, modal, confirmBox } = root.UI;
  const C = root.Core;
  const St = root.Store;
  const { S } = St;

  function nextSerialOf(tp) {
    const seq = St.seqById(tp.sequenceId);
    return seq ? C.formatSerial(seq, C.effectiveNext(seq), new Date()) : '';
  }
  function thumb(tp) {
    const ctx = St.ctx({ serial: nextSerialOf(tp) || 'K2026/0001', uid: (tp.uidPrefix || 'HS') + '-A1B2-C3D4-E', fillDate: false });
    return root.Render.thumb(tp, ctx, 330);
  }

  function card(tp) {
    const seq = St.seqById(tp.sequenceId);
    const ps = C.pageSize(tp.page);
    const per = tp.grid.cols * tp.grid.rows;
    return `<article class="tcard" data-id="${esc(tp.id)}">
      <div class="tthumb" data-open="${esc(tp.id)}">${thumb(tp)}${tp.builtin ? `<span class="badge">${esc(t('Built-in'))}</span>` : ''}</div>
      <div class="tmeta">
        <h4>${esc(tp.name)}</h4>
        <p class="small dim">${esc(tp.page.size)} ${esc(tp.page.orientation === 'landscape' ? t('landscape') : t('portrait'))} · ${per} ${esc(t('per page'))} · ${Math.round(ps.w)}×${Math.round(ps.h)} mm</p>
        <p class="small"><span class="pill mono" dir="ltr">${esc(nextSerialOf(tp) || '—')}</span> <span class="dim">${seq ? esc(seq.name) : esc(t('No sequence'))}</span></p>
      </div>
      <div class="tacts">
        <a class="btn sm primary" href="#/generate/${encodeURIComponent(tp.id)}">${icon('print', 15)}${esc(t('Print'))}</a>
        <a class="btn sm" href="#/designer/${encodeURIComponent(tp.id)}">${icon('edit', 15)}${esc(t('Design'))}</a>
        <button class="icon-btn" data-dup="${esc(tp.id)}" title="${esc(t('Duplicate'))}">${icon('copy')}</button>
        <button class="icon-btn" data-exp="${esc(tp.id)}" title="${esc(t('Export'))}">${icon('download')}</button>
        <button class="icon-btn danger" data-del="${esc(tp.id)}" title="${esc(t('Delete'))}">${icon('trash')}</button>
      </div></article>`;
  }

  /* New template / duplicate dialog. */
  async function createDialog(baseId) {
    const base = baseId ? St.tplById(baseId) : null;
    const seqOpts = S.sequences.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
    const used = S.sequences.map((s) => (s.prefix || '')[0]);
    const letter = 'KLMNPQRSTUVWXYZ'.split('').find((l) => !used.includes(l)) || 'N';
    const body = `<div class="form">
      <label>${esc(t('Template name'))}<input id="nt-name" value="${esc(base ? base.name + ' ' + t('(copy)') : '')}" placeholder="${esc(t('e.g. Jeddah delivery slip'))}"></label>
      ${base ? '' : `<label>${esc(t('Start from'))}<select id="nt-base"><option value="">${esc(t('Blank (header + footer only)'))}</option>${S.templates.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></label>`}
      <div id="nt-blank" ${base ? 'hidden' : ''}>
        <div class="three">
          <label>${esc(t('Paper'))}<select id="nt-size">${Object.keys(C.PAPERS).map((k) => `<option ${k === 'A4' ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
          <label>${esc(t('Orientation'))}<select id="nt-orient"><option value="portrait">${esc(t('Portrait'))}</option><option value="landscape">${esc(t('Landscape'))}</option></select></label>
          <label>${esc(t('Language'))}<select id="nt-rtl"><option value="1">${esc(t('Arabic (right to left)'))}</option><option value="0">English (left to right)</option></select></label>
        </div>
        <div class="two">
          <label>${esc(t('Slips across'))}<input id="nt-cols" type="number" min="1" max="6" value="1"></label>
          <label>${esc(t('Slips down'))}<input id="nt-rows" type="number" min="1" max="8" value="2"></label>
        </div>
      </div>
      <fieldset class="fs"><legend>${esc(t('Serial numbers'))}</legend>
        <label class="radio"><input type="radio" name="nt-seq" value="new" checked> ${esc(t('Give this template its own new sequence'))}</label>
        <div class="two indent" id="nt-newseq"><label>${esc(t('Prefix'))}<input id="nt-prefix" class="mono" dir="ltr" value="${letter}{YYYY}/"></label>
          <label>${esc(t('Digits'))}<input id="nt-digits" type="number" min="1" max="10" value="4"></label></div>
        <label class="radio"><input type="radio" name="nt-seq" value="share"> ${esc(t('Share an existing sequence'))}</label>
        <div class="indent" id="nt-share" hidden><select id="nt-seqsel">${seqOpts}</select></div>
      </fieldset></div>`;
    const res = await modal({
      title: base ? t('Duplicate template') : t('New template'), body,
      onOpen: (w) => {
        const sync = () => {
          const shared = $('input[name=nt-seq]:checked', w).value === 'share';
          $('#nt-newseq', w).hidden = shared; $('#nt-share', w).hidden = !shared;
        };
        $$('input[name=nt-seq]', w).forEach((r) => r.addEventListener('change', sync));
        const b = $('#nt-base', w);
        if (b) b.addEventListener('change', () => { $('#nt-blank', w).hidden = !!b.value; });
      },
      buttons: [{ label: t('Cancel'), value: null }, {
        label: base ? t('Duplicate') : t('Create & design'), primary: true,
        validate: (w) => { if (!$('#nt-name', w).value.trim()) { toast(t('Please enter a name.'), 'error'); return false; } return true; },
        collect: (w) => {
          const v = (id) => $('#' + id, w).value;
          return {
            name: v('nt-name').trim(), baseId: base ? base.id : (v('nt-base') || ''),
            size: v('nt-size'), orientation: v('nt-orient'), rtl: v('nt-rtl') === '1',
            cols: Math.max(1, +v('nt-cols') || 1), rows: Math.max(1, +v('nt-rows') || 1),
            seqMode: $('input[name=nt-seq]:checked', w).value, prefix: v('nt-prefix'), digits: +v('nt-digits') || 4, seqId: v('nt-seqsel'),
          };
        },
      }],
    });
    if (!res) return null;

    let seqId;
    if (res.seqMode === 'share') seqId = res.seqId;
    else {
      const seq = St.newSequence(res.name, res.prefix || letter + '{YYYY}/');
      seq.digits = Math.min(10, Math.max(1, res.digits));
      await St.saveSequence(seq);
      seqId = seq.id;
    }
    let tpl;
    const src = res.baseId ? St.tplById(res.baseId) : null;
    if (src) {
      tpl = C.deepClone(src);
      tpl.id = 'tpl-' + C.uuid();
      tpl.builtin = false;
      tpl.style = 'custom';
      tpl.createdAt = new Date().toISOString();
    } else {
      tpl = root.Presets.blank(C, { name: res.name, size: res.size, orientation: res.orientation, rtl: res.rtl, cols: res.cols, rows: res.rows });
    }
    tpl.name = res.name;
    tpl.sequenceId = seqId;
    tpl.hidden = false;
    await St.saveTemplate(tpl);
    return tpl;
  }

  async function exportTemplate(tp) {
    const seq = St.seqById(tp.sequenceId);
    const payload = { kind: 'handover-studio-template', version: 1, template: tp, sequence: seq ? { name: seq.name, prefix: seq.prefix, suffix: seq.suffix, digits: seq.digits, reset: seq.reset } : null };
    const r = await root.api.saveFile({ defaultName: tp.name.replace(/[^\p{L}\p{N} ._-]/gu, '') + '.hstemplate.json', content: JSON.stringify(payload, null, 2), filters: [{ name: 'Template', extensions: ['json'] }] });
    if (r && r.ok) toast(t('Template exported.'), 'ok');
  }

  async function importTemplate() {
    const r = await root.api.openFile({ filters: [{ name: 'Template', extensions: ['json'] }] });
    if (!r || !r.ok) return null;
    try {
      const data = JSON.parse(r.content);
      if (data.kind !== 'handover-studio-template' || !data.template || !data.template.elements) throw new Error('bad');
      const tpl = data.template;
      tpl.id = 'tpl-' + C.uuid();
      tpl.builtin = false;
      let seq = St.newSequence(tpl.name, (data.sequence && data.sequence.prefix) || 'N{YYYY}/');
      if (data.sequence) Object.assign(seq, { name: data.sequence.name || tpl.name, suffix: data.sequence.suffix || '', digits: data.sequence.digits || 4, reset: data.sequence.reset || 'yearly' });
      await St.saveSequence(seq);
      tpl.sequenceId = seq.id;
      await St.saveTemplate(tpl);
      toast(t('Template imported.'), 'ok');
      return tpl;
    } catch (e) {
      toast(t('That file is not a Handover Studio template.'), 'error');
      return null;
    }
  }

  async function restoreBuiltins() {
    const inst = root.Presets.install(C);
    let n = 0;
    inst.sequences.forEach((s) => { if (!St.seqById(s.id)) S.sequences.push(s); });
    inst.templates.forEach((tp) => { if (!St.tplById(tp.id)) { S.templates.push(tp); n++; } });
    await St.save('sequences'); await St.save('templates');
    return n;
  }

  function render(el) {
    el.innerHTML = `<header class="page-h"><div><h1>${esc(t('Templates'))}</h1><p class="sub">${esc(t('Design once, print any number of numbered slips. Each template keeps its own serial sequence.'))}</p></div>
      <div class="row"><button class="btn" id="tp-restore">${icon('refresh', 16)}${esc(t('Restore built-ins'))}</button><button class="btn" id="tp-import">${icon('upload', 16)}${esc(t('Import'))}</button><button class="btn primary" id="tp-new">${icon('plus', 16)}${esc(t('New template'))}</button></div></header>
      <section class="tgrid">${S.templates.map(card).join('')}</section>`;
    $('#tp-new', el).onclick = async () => { const tp = await createDialog(); if (tp) root.App.go('/designer/' + encodeURIComponent(tp.id)); };
    $('#tp-import', el).onclick = async () => { if (await importTemplate()) render(el); };
    $('#tp-restore', el).onclick = async () => { const n = await restoreBuiltins(); toast(n ? t('{n} built-in templates restored.', { n }) : t('All built-in templates are already here.'), 'ok'); render(el); };
    $$('[data-open]', el).forEach((x) => (x.onclick = () => root.App.go('/designer/' + encodeURIComponent(x.dataset.open))));
    $$('[data-dup]', el).forEach((b) => (b.onclick = async () => { const tp = await createDialog(b.dataset.dup); if (tp) { toast(t('Template duplicated.'), 'ok'); render(el); } }));
    $$('[data-exp]', el).forEach((b) => (b.onclick = () => exportTemplate(St.tplById(b.dataset.exp))));
    $$('[data-del]', el).forEach((b) => (b.onclick = async () => {
      const tp = St.tplById(b.dataset.del);
      if (await confirmBox(t('Delete template'), t('Delete "{n}"? Printed history is kept.', { n: tp.name }), t('Delete'), true)) { await St.deleteTemplate(tp.id); render(el); }
    }));
  }

  root.Templates = { createDialog, nextSerialOf };
  root.App.register('templates', { render });
})(window);
