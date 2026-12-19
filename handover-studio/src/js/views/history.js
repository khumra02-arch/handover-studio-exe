/* History of printed batches, plus the Verify page. */
(function (root) {
  'use strict';
  const { t, icon, $, $$, esc, html, toast, modal, confirmBox } = root.UI;
  const C = root.Core;
  const St = root.Store;
  const { S } = St;

  const F = { q: '', tpl: '', status: '' };

  function csv(rows) {
    return '\ufeff' + rows.map((r) => r.map((v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  }

  async function exportCsv(batches) {
    const rows = [['Serial', 'Unique ID', 'Template', 'Sequence', 'Printed at', 'Status', 'Note', 'Batch']];
    batches.forEach((b) => b.slips.forEach((s) => rows.push([s.serial, s.uid, b.templateName, b.sequenceName, b.createdAt, b.status, b.note, b.id])));
    const r = await root.api.saveFile({ defaultName: 'handover-slips-' + new Date().toISOString().slice(0, 10) + '.csv', content: csv(rows), filters: [{ name: 'CSV', extensions: ['csv'] }] });
    if (r && r.ok) toast(t('Exported {n} rows.', { n: rows.length - 1 }), 'ok');
  }

  function showSlips(b) {
    const rows = b.slips.map((s, i) => `<tr><td>${i + 1}</td><td class="mono" dir="ltr">${esc(s.serial)}</td><td class="mono" dir="ltr">${esc(s.uid)}</td></tr>`).join('');
    return modal({
      title: `${b.from} → ${b.to}`, wide: true,
      body: `<div class="slip-list"><table class="tbl"><thead><tr><th>#</th><th>${esc(t('Serial'))}</th><th>${esc(t('Unique ID'))}</th></tr></thead><tbody>${rows}</tbody></table></div>`,
      buttons: [{ label: t('Close'), value: null }],
    });
  }

  function render(el) {
    const batches = S.history.batches.slice().reverse().filter((b) => {
      if (F.tpl && b.templateId !== F.tpl) return false;
      if (F.status && b.status !== F.status) return false;
      if (F.q) {
        const q = F.q.trim().toLowerCase();
        if (!(b.slips.some((s) => s.serial.toLowerCase().includes(q) || s.uid.toLowerCase().includes(q)) || (b.note || '').toLowerCase().includes(q) || b.templateName.toLowerCase().includes(q))) return false;
      }
      return true;
    });
    const total = batches.reduce((n, b) => n + (b.status === 'void' ? 0 : b.count), 0);
    el.innerHTML = `<header class="page-h"><div><h1>${esc(t('History'))}</h1><p class="sub">${esc(t('{a} batches · {b} slips issued', { a: batches.length, b: total.toLocaleString() }))}</p></div>
      <button class="btn" id="h-csv">${icon('download', 16)}${esc(t('Export CSV'))}</button></header>
      <div class="card filters"><div class="searchbox">${icon('search', 16)}<input id="h-q" value="${esc(F.q)}" placeholder="${esc(t('Search serial, unique ID, note…'))}"></div>
        <select id="h-tpl"><option value="">${esc(t('All templates'))}</option>${S.templates.map((x) => `<option value="${esc(x.id)}" ${F.tpl === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
        <select id="h-st"><option value="">${esc(t('All statuses'))}</option><option value="issued" ${F.status === 'issued' ? 'selected' : ''}>${esc(t('Issued'))}</option><option value="void" ${F.status === 'void' ? 'selected' : ''}>${esc(t('Void'))}</option></select></div>
      <div class="card">${batches.length ? `<table class="tbl"><thead><tr><th>${esc(t('Date'))}</th><th>${esc(t('Template'))}</th><th>${esc(t('Serial range'))}</th><th>${esc(t('Slips'))}</th><th>${esc(t('Note'))}</th><th>${esc(t('Status'))}</th><th></th></tr></thead><tbody>
        ${batches.map((b) => `<tr class="${b.status === 'void' ? 'is-void' : ''}"><td class="small">${esc(new Date(b.createdAt).toLocaleString())}</td><td>${esc(b.templateName)}</td>
          <td class="mono" dir="ltr">${esc(b.from)} → ${esc(b.to)}</td><td>${b.count}<span class="dim small"> · ${b.pages}p</span></td><td class="small">${esc(b.note || '')}</td>
          <td><span class="tag ${b.status}">${esc(b.status === 'void' ? t('Void') : t('Issued'))}</span>${b.reprints ? `<span class="dim small"> ×${b.reprints}</span>` : ''}</td>
          <td class="acts"><button class="icon-btn" data-slips="${b.id}" title="${esc(t('View slips'))}">${icon('layers')}</button>
            <a class="icon-btn" href="#/generate/${encodeURIComponent(b.templateId)}/reprint/${encodeURIComponent(b.id)}" title="${esc(t('Reprint'))}">${icon('print')}</a>
            <button class="icon-btn" data-void="${b.id}" title="${esc(b.status === 'void' ? t('Restore') : t('Mark void'))}">${icon(b.status === 'void' ? 'refresh' : 'ban')}</button></td></tr>`).join('')}
        </tbody></table>` : `<div class="empty small"><p>${esc(t('No batches match.'))}</p></div>`}</div>`;
    $('#h-q', el).oninput = root.UI.debounce((e) => { F.q = e.target.value; render(el); const i = $('#h-q', el); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250);
    $('#h-tpl', el).onchange = (e) => { F.tpl = e.target.value; render(el); };
    $('#h-st', el).onchange = (e) => { F.status = e.target.value; render(el); };
    $('#h-csv', el).onclick = () => exportCsv(batches);
    $$('[data-slips]', el).forEach((b) => (b.onclick = () => showSlips(S.history.batches.find((x) => x.id === b.dataset.slips))));
    $$('[data-void]', el).forEach((b) => (b.onclick = async () => {
      const bt = S.history.batches.find((x) => x.id === b.dataset.void);
      const toVoid = bt.status !== 'void';
      if (await confirmBox(toVoid ? t('Mark batch void') : t('Restore batch'), toVoid ? t('Voided slips stay on record (their numbers are not reused) and show as VOID in Verify.') : t('Mark this batch as issued again?'), toVoid ? t('Mark void') : t('Restore'), toVoid)) {
        bt.status = toVoid ? 'void' : 'issued'; await St.save('history'); render(el);
      }
    }));
  }

  /* ---------- verify ---------- */
  function lookup(q) {
    q = String(q || '').trim();
    if (!q) return null;
    // a QR payload may hold extra text - pull out something that looks like a uid
    const m = q.toUpperCase().match(/[A-Z0-9]{1,6}-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]/);
    const needle = (m ? m[0] : q).toLowerCase();
    for (const b of S.history.batches) {
      const s = b.slips.find((x) => x.uid.toLowerCase() === needle || x.serial.toLowerCase() === needle);
      if (s) return { batch: b, slip: s, uidValid: C.validateUid(s.uid) };
    }
    return { notFound: true, looksLikeUid: !!m, checkOk: m ? C.validateUid(m[0]) : null };
  }

  function renderVerify(el) {
    el.innerHTML = `<header class="page-h"><div><h1>${esc(t('Verify a slip'))}</h1><p class="sub">${esc(t('Type or scan the unique ID or serial number printed on a slip.'))}</p></div></header>
      <div class="card vcard"><div class="searchbox big">${icon('verify', 20)}<input id="v-q" autofocus dir="ltr" placeholder="MK-7K3Q-M9PX-4   or   MK2026/0001"></div><div id="v-out"></div></div>`;
    const out = $('#v-out', el);
    const go = () => {
      const q = $('#v-q', el).value;
      const r = lookup(q);
      if (!r) { out.innerHTML = ''; return; }
      if (r.notFound) {
        out.innerHTML = `<div class="vres bad">${icon('x', 28)}<div><h3>${esc(t('Not found'))}</h3><p>${esc(r.looksLikeUid && r.checkOk === false ? t('The check character does not match - this ID looks mistyped or forged.') : t('No slip with this number was issued by this app.'))}</p></div></div>`;
        return;
      }
      const b = r.batch;
      const void_ = b.status === 'void';
      out.innerHTML = `<div class="vres ${void_ ? 'warn' : 'ok'}">${icon(void_ ? 'ban' : 'check', 28)}<div><h3>${esc(void_ ? t('VOID - batch cancelled') : t('Genuine slip'))}</h3>
        <dl><dt>${esc(t('Serial'))}</dt><dd class="mono" dir="ltr">${esc(r.slip.serial)}</dd><dt>${esc(t('Unique ID'))}</dt><dd class="mono" dir="ltr">${esc(r.slip.uid)}</dd>
        <dt>${esc(t('Template'))}</dt><dd>${esc(b.templateName)}</dd><dt>${esc(t('Printed'))}</dt><dd>${esc(new Date(b.createdAt).toLocaleString())}</dd>
        <dt>${esc(t('Batch'))}</dt><dd class="mono" dir="ltr">${esc(b.from)} → ${esc(b.to)} (${b.count})</dd>${b.note ? `<dt>${esc(t('Note'))}</dt><dd>${esc(b.note)}</dd>` : ''}</dl></div></div>`;
    };
    $('#v-q', el).oninput = root.UI.debounce(go, 120);
    $('#v-q', el).focus();
  }

  root.Verify = { lookup };
  root.App.register('history', { render });
  root.App.register('verify', { render: renderVerify });
})(window);
