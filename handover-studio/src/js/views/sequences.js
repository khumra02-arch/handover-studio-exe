/* Serial number sequences: list + editor dialog (also used from templates and the designer). */
(function (root) {
  'use strict';
  const { t, icon, $, $$, esc, html, toast, modal, confirmBox } = root.UI;
  const C = root.Core;
  const St = root.Store;
  const { S } = St;

  function usedBy(seqId) { return S.templates.filter((tp) => tp.sequenceId === seqId); }
  function issuedCount(seqId) {
    return S.history.batches.filter((b) => b.sequenceId === seqId && b.status !== 'void').reduce((n, b) => n + b.count, 0);
  }

  function previewLine(seq) {
    const d = new Date();
    const first = C.effectiveNext(seq, d);
    return C.serialRange(seq, 3, d, first).map((r) => r.serial);
  }

  /* Open the editor. Resolves with the saved sequence or null. */
  async function edit(existing, opts) {
    opts = opts || {};
    const seq = existing ? C.deepClone(existing) : St.newSequence(opts.name, opts.prefix);
    const isNew = !existing;
    const body = `<div class="form seq-form">
      <label>${esc(t('Name'))}<input id="sq-name" value="${esc(seq.name)}" placeholder="${esc(t('e.g. Makkah deliveries'))}"></label>
      <div class="two">
        <label>${esc(t('Prefix'))}<input id="sq-prefix" class="mono" dir="ltr" value="${esc(seq.prefix)}"></label>
        <label>${esc(t('Suffix'))}<input id="sq-suffix" class="mono" dir="ltr" value="${esc(seq.suffix || '')}"></label>
      </div>
      <div class="chips" id="sq-chips"><span class="hint">${esc(t('Insert'))}:</span>
        ${['{YYYY}', '{YY}', '{MM}', '{DD}'].map((k) => `<button type="button" class="chip" data-tok="${k}" dir="ltr">${k}</button>`).join('')}
        ${['K{YYYY}/', 'INV-', 'DH{YY}{MM}-'].map((k) => `<button type="button" class="chip alt" data-fill="${k}" dir="ltr">${k}…</button>`).join('')}</div>
      <div class="three">
        <label>${esc(t('Digits'))}<input id="sq-digits" type="number" min="1" max="10" value="${seq.digits}"></label>
        <label>${esc(t('Start at'))}<input id="sq-start" type="number" min="0" value="${seq.start}"></label>
        <label>${esc(t('Step'))}<input id="sq-step" type="number" min="1" value="${seq.step || 1}"></label>
      </div>
      <div class="two">
        <label>${esc(t('Restart numbering'))}<select id="sq-reset">
          <option value="never" ${seq.reset === 'never' ? 'selected' : ''}>${esc(t('Never'))}</option>
          <option value="yearly" ${seq.reset === 'yearly' ? 'selected' : ''}>${esc(t('Every year'))}</option>
          <option value="monthly" ${seq.reset === 'monthly' ? 'selected' : ''}>${esc(t('Every month'))}</option></select></label>
        <label>${esc(t('Next number'))}<input id="sq-next" type="number" min="0" value="${C.effectiveNext(seq)}"></label>
      </div>
      <div class="seq-prev"><span class="hint">${esc(t('Preview'))}</span><div id="sq-prev" class="mono big" dir="ltr"></div></div>
    </div>`;

    const read = (w) => {
      const g = (id) => $('#' + id, w).value;
      return Object.assign(seq, {
        name: g('sq-name').trim(), prefix: g('sq-prefix'), suffix: g('sq-suffix'),
        digits: Math.min(10, Math.max(1, parseInt(g('sq-digits'), 10) || 1)),
        start: Math.max(0, parseInt(g('sq-start'), 10) || 0), step: Math.max(1, parseInt(g('sq-step'), 10) || 1),
        reset: g('sq-reset'), next: Math.max(0, parseInt(g('sq-next'), 10) || 0),
      });
    };
    const res = await modal({
      title: isNew ? t('New serial sequence') : t('Edit serial sequence'), body, wide: false,
      onOpen: (w) => {
        const upd = () => {
          const s = read(w);
          $('#sq-prev', w).innerHTML = C.serialRange(s, 3, new Date(), s.next).map((r) => `<span>${esc(r.serial)}</span>`).join('<i>·</i>') + '<i>…</i>';
        };
        $$('input,select', w).forEach((i) => i.addEventListener('input', upd));
        $$('[data-tok]', w).forEach((b) => b.addEventListener('click', () => {
          const inp = $('#sq-prefix', w); const p = inp.selectionStart == null ? inp.value.length : inp.selectionStart;
          inp.value = inp.value.slice(0, p) + b.dataset.tok + inp.value.slice(p); inp.focus(); upd();
        }));
        $$('[data-fill]', w).forEach((b) => b.addEventListener('click', () => { $('#sq-prefix', w).value = b.dataset.fill; upd(); }));
        upd();
      },
      buttons: [{ label: t('Cancel'), value: null }, {
        label: t('Save'), primary: true, icon: 'check',
        validate: async (w) => {
          const s = read(w);
          if (!s.name) { toast(t('Please enter a name.'), 'error'); return false; }
          if (s.prefix === '' && s.suffix === '') { toast(t('Add a prefix or suffix so serials are recognisable.'), 'error'); return false; }
          // warn when "next" would re-use a serial that was already printed
          const used = new Set();
          S.history.batches.forEach((b) => { if (b.sequenceId === seq.id && b.status !== 'void') b.slips.forEach((x) => used.add(x.serial)); });
          const nextSerial = C.formatSerial(s, s.next, new Date());
          if (!isNew && used.has(nextSerial)) return await confirmBox(t('Serial already used'), t('{s} was already printed. Continue anyway and risk duplicates?', { s: nextSerial }), t('Use anyway'), true);
          return true;
        },
        collect: (w) => read(w),
      }],
    });
    if (!res) return null;
    res.periodKey = C.periodKey(res.reset, new Date());
    await St.saveSequence(res);
    toast(t('Sequence saved.'), 'ok');
    return res;
  }

  function render(el) {
    const date = new Date();
    const rows = S.sequences.map((s) => {
      const users = usedBy(s.id);
      const nxt = C.formatSerial(s, C.effectiveNext(s, date), date);
      return `<tr>
        <td><b>${esc(s.name)}</b></td>
        <td class="mono" dir="ltr">${esc(s.prefix)}<span class="dim">${'0'.repeat(Math.max(0, s.digits - 1))}N</span>${esc(s.suffix || '')}</td>
        <td><span class="pill mono" dir="ltr">${esc(nxt)}</span></td>
        <td>${issuedCount(s.id).toLocaleString()}</td>
        <td>${esc({ never: t('Never'), yearly: t('Every year'), monthly: t('Every month') }[s.reset])}</td>
        <td class="small">${users.length ? users.map((u) => esc(u.name)).join('<br>') : `<span class="dim">${esc(t('Not used'))}</span>`}</td>
        <td class="acts"><button class="icon-btn" data-edit="${s.id}" title="${esc(t('Edit'))}">${icon('edit')}</button>
          <button class="icon-btn danger" data-del="${s.id}" title="${esc(t('Delete'))}" ${users.length ? 'disabled' : ''}>${icon('trash')}</button></td></tr>`;
    }).join('');
    el.innerHTML = `<header class="page-h"><div><h1>${esc(t('Serial numbers'))}</h1><p class="sub">${esc(t('Every template has its own counter. Numbers are only used when a batch is really printed or saved as PDF.'))}</p></div>
      <button class="btn primary" id="sq-new">${icon('plus', 16)}${esc(t('New sequence'))}</button></header>
      <div class="card"><table class="tbl"><thead><tr><th>${esc(t('Name'))}</th><th>${esc(t('Pattern'))}</th><th>${esc(t('Next serial'))}</th><th>${esc(t('Issued'))}</th><th>${esc(t('Restart'))}</th><th>${esc(t('Used by'))}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="card tip"><h3 class="card-t">${icon('sparkle', 18)}${esc(t('How serials work'))}</h3>
        <p>${esc(t('A serial like K2026/0001 is built from a prefix, the year, and a padded counter. Tokens: {YYYY} full year, {YY} two-digit year, {MM} month, {DD} day.'))}</p>
        <p>${esc(t('Each slip also receives a random unique ID (printed as text, QR code and barcode) that you can check on the Verify page.'))}</p></div>`;
    $('#sq-new', el).onclick = async () => {
      const used = S.sequences.map((s) => (s.prefix || '')[0]);
      const letter = 'KLMNPQRSTUVWXYZ'.split('').find((l) => !used.includes(l)) || 'N';
      const r = await edit(null, { prefix: letter + '{YYYY}/' });
      if (r) render(el);
    };
    $$('[data-edit]', el).forEach((b) => (b.onclick = async () => { const r = await edit(St.seqById(b.dataset.edit)); if (r) render(el); }));
    $$('[data-del]', el).forEach((b) => (b.onclick = async () => {
      const s = St.seqById(b.dataset.del);
      if (await confirmBox(t('Delete sequence'), t('Delete "{n}"? Printed history keeps its serials.', { n: s.name }), t('Delete'), true)) { await St.deleteSequence(s.id); render(el); }
    }));
  }

  root.Seq = { edit, usedBy, issuedCount, previewLine };
  root.App.register('sequences', { render });
})(window);
