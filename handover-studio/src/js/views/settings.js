/* Settings: company, logo, watermark defaults, language, backup. */
(function (root) {
  'use strict';
  const { t, icon, $, $$, esc, html, toast, modal, confirmBox, readImageFile, pickFile } = root.UI;
  const C = root.Core;
  const St = root.Store;
  const { S } = St;

  async function backup() {
    const bundle = { kind: 'handover-studio-backup', version: 1, exportedAt: new Date().toISOString(), settings: S.settings, templates: S.templates, sequences: S.sequences, history: S.history };
    const r = await root.api.saveFile({ defaultName: 'handover-studio-backup-' + new Date().toISOString().slice(0, 10) + '.json', content: JSON.stringify(bundle), filters: [{ name: 'Backup', extensions: ['json'] }] });
    if (r && r.ok) toast(t('Backup saved.'), 'ok');
  }
  async function restore() {
    const r = await root.api.openFile({ filters: [{ name: 'Backup', extensions: ['json'] }] });
    if (!r || !r.ok) return;
    try {
      const d = JSON.parse(r.content);
      if (d.kind !== 'handover-studio-backup') throw new Error('bad');
      if (!(await confirmBox(t('Restore backup'), t('This replaces all templates, sequences and history with the backup. Continue?'), t('Restore'), true))) return;
      S.settings = d.settings; S.templates = d.templates; S.sequences = d.sequences; S.history = d.history;
      await Promise.all(['settings', 'templates', 'sequences', 'history'].map(St.save));
      toast(t('Backup restored.'), 'ok');
      setTimeout(() => location.reload(), 600);
    } catch (e) { toast(t('That file is not a Handover Studio backup.'), 'error'); }
  }

  function render(el) {
    const s = S.settings, c = s.company, wm = s.watermark;
    el.innerHTML = `<header class="page-h"><div><h1>${esc(t('Settings'))}</h1><p class="sub">${esc(t('Company details, logo and defaults used across all templates.'))}</p></div></header>
    <div class="set-grid">
      <section class="card"><h3 class="card-t">${icon('templates', 18)}${esc(t('Company'))}</h3>
        <div class="form">
          <label>${esc(t('Company name (Arabic)'))}<input id="s-name" value="${esc(c.name)}"></label>
          <label>${esc(t('Company name (English)'))}<input id="s-nameEn" dir="ltr" value="${esc(c.nameEn)}"></label>
          <label>${esc(t('Tagline'))}<input id="s-tag" value="${esc(c.tagline || '')}"></label>
          <label>${esc(t('City / country'))}<input id="s-city" value="${esc(c.city || '')}"></label>
        </div>
        <p class="fine">${esc(t('Use {company} in any text element and it will follow this name.'))}</p></section>
      <section class="card"><h3 class="card-t">${icon('image', 18)}${esc(t('Logo'))}</h3>
        <div class="logos"><figure><div class="lg"><img id="s-lm" src="${esc(S.assets.logoMark)}"></div><figcaption>${esc(t('Logo mark (header + watermark)'))}</figcaption></figure>
          <figure><div class="lg"><img id="s-lf" src="${esc(S.assets.logoFull)}"></div><figcaption>${esc(t('Full letterhead'))}</figcaption></figure></div>
        <div class="row"><button class="btn" id="s-up-m">${icon('upload', 16)}${esc(t('Upload logo mark'))}</button><button class="btn" id="s-up-f">${icon('upload', 16)}${esc(t('Upload letterhead'))}</button><button class="btn" id="s-reset-logo">${esc(t('Use original'))}</button></div>
        <p class="fine">${esc(t('PNG with a transparent or white background works best.'))}</p></section>
      <section class="card"><h3 class="card-t">${icon('layers', 18)}${esc(t('Default watermark for new templates'))}</h3>
        <div class="form"><div class="two"><label>${esc(t('Opacity'))} <span id="s-op-v">${Math.round(wm.opacity * 100)}%</span><input id="s-op" type="range" min="2" max="30" value="${Math.round(wm.opacity * 100)}"></label>
          <label>${esc(t('Rotation'))} <span id="s-rot-v">${wm.rotation}°</span><input id="s-rot" type="range" min="-60" max="60" value="${wm.rotation}"></label></div>
          <label class="chk"><input id="s-tile" type="checkbox" ${wm.tile ? 'checked' : ''}> ${esc(t('Repeat as a tiled pattern'))}</label></div>
        <button class="btn" id="s-apply-wm">${esc(t('Apply to all templates'))}</button></section>
      <section class="card"><h3 class="card-t">${icon('settings', 18)}${esc(t('Application'))}</h3>
        <div class="form"><label>${esc(t('Language'))}<select id="s-lang"><option value="en" ${s.lang === 'en' ? 'selected' : ''}>English</option><option value="ar" ${s.lang === 'ar' ? 'selected' : ''}>العربية</option></select></label>
          <label>${esc(t('Default date on slips'))}<select id="s-fill"><option value="today" ${s.defaults.fillDate === 'today' ? 'selected' : ''}>${esc(t('Today'))}</option><option value="none" ${s.defaults.fillDate === 'none' ? 'selected' : ''}>${esc(t('Leave blank'))}</option></select></label></div>
        <div class="row"><button class="btn" id="s-backup">${icon('download', 16)}${esc(t('Backup everything'))}</button><button class="btn" id="s-restore">${icon('upload', 16)}${esc(t('Restore backup'))}</button><button class="btn" id="s-folder">${icon('folder', 16)}${esc(t('Open data folder'))}</button></div>
        <p class="fine mono" dir="ltr">${esc(S.info.dataPath || '')}</p></section>
    </div>`;
    const save = root.UI.debounce(async () => {
      c.name = $('#s-name', el).value; c.nameEn = $('#s-nameEn', el).value; c.tagline = $('#s-tag', el).value; c.city = $('#s-city', el).value;
      await St.save('settings');
    }, 300);
    ['s-name', 's-nameEn', 's-tag', 's-city'].forEach((id) => $('#' + id, el).addEventListener('input', save));
    const wmSave = root.UI.debounce(() => St.save('settings'), 300);
    $('#s-op', el).oninput = (e) => { wm.opacity = e.target.value / 100; $('#s-op-v', el).textContent = e.target.value + '%'; wmSave(); };
    $('#s-rot', el).oninput = (e) => { wm.rotation = +e.target.value; $('#s-rot-v', el).textContent = e.target.value + '°'; wmSave(); };
    $('#s-tile', el).onchange = (e) => { wm.tile = e.target.checked; wmSave(); };
    $('#s-apply-wm', el).onclick = async () => {
      S.templates.forEach((tp) => { tp.watermark = Object.assign({}, tp.watermark, { opacity: wm.opacity, rotation: wm.rotation, tile: wm.tile }); });
      await St.save('templates'); toast(t('Applied to all templates.'), 'ok');
    };
    const upload = (key) => async () => {
      const f = await pickFile('image/*'); if (!f) return;
      try { s[key] = await readImageFile(f, 1400); await St.save('settings'); St.refreshAssets(); toast(t('Logo updated.'), 'ok'); render(el); }
      catch (e) { toast(t('Could not read that image.'), 'error'); }
    };
    $('#s-up-m', el).onclick = upload('customLogoMark');
    $('#s-up-f', el).onclick = upload('customLogoFull');
    $('#s-reset-logo', el).onclick = async () => { s.customLogoMark = null; s.customLogoFull = null; await St.save('settings'); St.refreshAssets(); render(el); };
    $('#s-lang', el).onchange = async (e) => { s.lang = e.target.value; await St.save('settings'); location.reload(); };
    $('#s-fill', el).onchange = async (e) => { s.defaults.fillDate = e.target.value; await St.save('settings'); };
    $('#s-backup', el).onclick = backup;
    $('#s-restore', el).onclick = restore;
    $('#s-folder', el).onclick = () => root.api.openDataFolder();
  }
  root.App.register('settings', { render });
})(window);
