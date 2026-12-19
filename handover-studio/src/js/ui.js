/* Small UI toolkit: icons, DOM helpers, toast, modal dialogs, i18n. */
(function (root) {
  'use strict';

  /* ---------- i18n (English text is the key) ---------- */
  const I18N = { lang: 'en', ar: {} };
  function t(key, vars) {
    let s = I18N.lang === 'ar' && I18N.ar[key] != null ? I18N.ar[key] : key;
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
    return s;
  }
  function setLang(l) {
    I18N.lang = l === 'ar' ? 'ar' : 'en';
    document.documentElement.lang = I18N.lang;
    document.documentElement.dir = I18N.lang === 'ar' ? 'rtl' : 'ltr';
  }

  /* ---------- icons ---------- */
  const P = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    templates: '<rect x="3" y="3" width="18" height="7" rx="1.5"/><rect x="3" y="14" width="8" height="7" rx="1.5"/><rect x="15" y="14" width="6" height="7" rx="1.5"/>',
    print: '<path d="M6 9V3h12v6"/><rect x="6" y="14" width="12" height="7" rx="1"/><path d="M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2"/>',
    hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
    history: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    verify: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    settings: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff: '<path d="M3 3l18 18M10.6 5.1A9.7 9.7 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.6 6.6A17 17 0 0 0 2 12s4 7 10 7c1.7 0 3.2-.5 4.5-1.2"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    unlock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>',
    download: '<path d="M12 4v11m-4-4 4 4 4-4M5 20h14"/>',
    upload: '<path d="M12 16V5m-4 4 4-4 4 4M5 20h14"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    text: '<path d="M5 7V4h14v3M12 4v16M9 20h6"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3M21 14v0M14 21h3M21 17v4"/>',
    barcode: '<path d="M4 5v14M8 5v14M12 5v14M15 5v14M19 5v14"/>',
    table: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 10h18M3 15h18M9 4v16"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-8 9"/>',
    rect: '<rect x="4" y="6" width="16" height="12" rx="2"/>',
    line: '<path d="M4 20 20 4"/>',
    field: '<path d="M4 8h8M4 17h16"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    serial: '<rect x="3" y="7" width="18" height="10" rx="2"/><path d="M8 11v2M12 11v2M16 11v2"/>',
    uid: '<path d="M7 8h10M7 12h6M7 16h8"/><rect x="3" y="4" width="18" height="16" rx="2"/>',
    up: '<path d="m6 15 6-6 6 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    front: '<rect x="8" y="8" width="12" height="12" rx="1.5"/><path d="M4 16V4h12"/>',
    back: '<rect x="4" y="4" width="12" height="12" rx="1.5"/><path d="M20 8v12H8"/>',
    alignL: '<path d="M4 4v16"/><rect x="7" y="6" width="12" height="4" rx="1"/><rect x="7" y="14" width="7" height="4" rx="1"/>',
    alignC: '<path d="M12 3v18"/><rect x="5" y="6" width="14" height="4" rx="1"/><rect x="8" y="14" width="8" height="4" rx="1"/>',
    alignR: '<path d="M20 4v16"/><rect x="5" y="6" width="12" height="4" rx="1"/><rect x="10" y="14" width="7" height="4" rx="1"/>',
    alignT: '<path d="M4 4h16"/><rect x="6" y="7" width="4" height="12" rx="1"/><rect x="14" y="7" width="4" height="7" rx="1"/>',
    alignM: '<path d="M3 12h18"/><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="8" width="4" height="8" rx="1"/>',
    alignB: '<path d="M4 20h16"/><rect x="6" y="5" width="4" height="12" rx="1"/><rect x="14" y="10" width="4" height="7" rx="1"/>',
    zoomIn: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4M11 8v6M8 11h6"/>',
    zoomOut: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4M8 11h6"/>',
    fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    grid: '<path d="M4 4h16v16H4zM4 12h16M12 4v16"/>',
    pages: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M9 8h6M9 12h6M9 16h4"/>',
    save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
    star: '<path d="m12 3 2.8 5.8 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.3l1.1-6.2L3 9.7l6.2-.9z"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5"/>',
    folder: '<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    ban: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
    sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h0"/>',
  };
  function icon(name, size) {
    return `<svg class="ic" width="${size || 18}" height="${size || 18}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
  }

  /* ---------- DOM ---------- */
  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));
  const esc = root.Core.esc;
  function html(str) {
    const tpl = document.createElement('template');
    tpl.innerHTML = str.trim();
    return tpl.content.firstElementChild;
  }

  /* ---------- toast ---------- */
  function toast(msg, kind) {
    let box = $('#toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
    const el = html(`<div class="toast ${kind || ''}">${kind === 'error' ? icon('x', 16) : kind === 'ok' ? icon('check', 16) : icon('info', 16)}<span>${esc(msg)}</span></div>`);
    box.appendChild(el);
    setTimeout(() => el.classList.add('out'), kind === 'error' ? 6000 : 3200);
    setTimeout(() => el.remove(), kind === 'error' ? 6400 : 3600);
  }

  /* ---------- modal ---------- */
  function modal(opts) {
    return new Promise((resolve) => {
      const wrap = html(`<div class="modal-back"><div class="modal ${opts.wide ? 'wide' : ''}" role="dialog" aria-modal="true">
        <div class="modal-h"><h3>${esc(opts.title || '')}</h3><button class="icon-btn" data-close aria-label="Close">${icon('x')}</button></div>
        <div class="modal-b">${opts.body || ''}</div>
        <div class="modal-f"></div></div></div>`);
      const foot = $('.modal-f', wrap);
      const close = (val) => { wrap.remove(); document.removeEventListener('keydown', onKey, true); resolve(val); };
      const buttons = opts.buttons || [{ label: t('Close'), value: null }];
      buttons.forEach((b) => {
        const btn = html(`<button class="btn ${b.primary ? 'primary' : b.danger ? 'danger' : ''}">${b.icon ? icon(b.icon, 16) : ''}${esc(b.label)}</button>`);
        btn.addEventListener('click', async () => {
          if (b.validate && !(await b.validate(wrap))) return;
          close(b.collect ? b.collect(wrap) : b.value);
        });
        foot.appendChild(btn);
      });
      const onKey = (e) => {
        if (e.key === 'Escape') { e.stopPropagation(); close(null); }
        if (e.key === 'Enter' && e.target.tagName === 'INPUT' && opts.enterSubmits !== false) {
          const prim = $('.btn.primary', foot);
          if (prim) { e.preventDefault(); prim.click(); }
        }
      };
      document.addEventListener('keydown', onKey, true);
      wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) close(null); });
      $('[data-close]', wrap).addEventListener('click', () => close(null));
      document.body.appendChild(wrap);
      if (opts.onOpen) opts.onOpen(wrap, close);
      const first = $('input,select,textarea', wrap);
      if (first && !opts.noFocus) first.focus();
    });
  }
  async function confirmBox(title, message, okLabel, danger) {
    const r = await modal({
      title, body: `<p class="muted-p">${esc(message)}</p>`,
      buttons: [{ label: t('Cancel'), value: false }, { label: okLabel || t('OK'), value: true, primary: !danger, danger: !!danger }],
    });
    return r === true;
  }

  /* ---------- file helpers ---------- */
  function readImageFile(file, maxPx) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          // downscale very large images so the data file stays light
          const k = Math.min(1, (maxPx || 1600) / Math.max(img.width, img.height));
          if (k >= 1 && file.size < 900000) return resolve(fr.result);
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL(file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', 0.92));
        };
        img.onerror = () => reject(new Error('Not an image'));
        img.src = fr.result;
      };
      fr.onerror = reject;
      fr.readAsDataURL(file);
    });
  }
  function pickFile(accept) {
    return new Promise((resolve) => {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = accept || '*/*';
      inp.onchange = () => resolve(inp.files[0] || null);
      inp.click();
    });
  }
  const debounce = (fn, ms) => { let tm; return (...a) => { clearTimeout(tm); tm = setTimeout(() => fn(...a), ms); }; };

  root.UI = { t, setLang, I18N, icon, $, $$, html, esc, toast, modal, confirmBox, readImageFile, pickFile, debounce };
})(typeof self !== 'undefined' ? self : this);
