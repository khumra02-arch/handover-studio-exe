/* Application state + persistence. Works with the Electron bridge (window.api) and, for
   browser testing, falls back to localStorage with a stubbed printer. */
(function (root) {
  'use strict';
  const C = root.Core;

  /* ---------- browser fallback bridge ---------- */
  if (!root.api) {
    const ls = (k) => 'hs:' + k;
    root.api = {
      isElectron: false,
      storeGet: async (n) => { try { return JSON.parse(localStorage.getItem(ls(n))); } catch (e) { return null; } },
      storeSet: async (n, d) => { localStorage.setItem(ls(n), JSON.stringify(d)); return true; },
      commitBatch: async (p) => { localStorage.setItem(ls('sequences'), JSON.stringify(p.sequences)); localStorage.setItem(ls('history'), JSON.stringify(p.history)); return true; },
      defaultAssets: async () => {
        const load = (src) => fetch(src).then((r) => r.blob()).then((b) => new Promise((res) => { const f = new FileReader(); f.onload = () => res(f.result); f.readAsDataURL(b); }));
        return { logoMark: await load('assets/logo-mark.png'), logoFull: await load('assets/logo-full.png') };
      },
      fontCss: async () => '',
      appInfo: async () => ({ version: 'web', name: 'Handover Studio', dataPath: 'browser storage', platform: 'web' }),
      openDataFolder: async () => true,
      reveal: async () => true,
      saveFile: async ({ defaultName, content, base64 }) => {
        const blob = base64 ? new Blob([Uint8Array.from(atob(content), (c) => c.charCodeAt(0))]) : new Blob([content]);
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = defaultName || 'file'; a.click();
        return { ok: true, path: defaultName };
      },
      openFile: async ({ filters }) => {
        const inp = document.createElement('input'); inp.type = 'file';
        return new Promise((res) => { inp.onchange = () => { const f = inp.files[0]; if (!f) return res({ canceled: true }); f.text().then((content) => res({ ok: true, path: f.name, content })); }; inp.click(); });
      },
      print: async ({ html, mode }) => { root.__lastPrint = { html, mode }; return { ok: true, test: true }; },
    };
  }

  const S = {
    settings: null,
    templates: [],
    sequences: [],
    history: { batches: [] },
    assets: { logoMark: '', logoFull: '' },
    fontCss: '',
    info: {},
  };

  function defaultSettings() {
    return {
      lang: 'en',
      company: { name: 'شركة الساحل المميز التجارية', nameEn: 'Al Sahil Al Momiez Trading Est', tagline: '', city: 'جدة - المملكة العربية السعودية' },
      customLogoMark: null,
      customLogoFull: null,
      watermark: Object.assign({}, root.Presets.WM),
      defaults: { fillDate: 'today', cut: 'dashed' },
      createdAt: new Date().toISOString(),
    };
  }

  async function load() {
    S.info = await root.api.appInfo();
    S.fontCss = await root.api.fontCss();
    const defAssets = await root.api.defaultAssets();
    S.defaultAssets = defAssets;
    let settings = await root.api.storeGet('settings');
    let templates = await root.api.storeGet('templates');
    let sequences = await root.api.storeGet('sequences');
    let history = await root.api.storeGet('history');
    let first = false;
    if (!settings) { settings = defaultSettings(); first = true; }
    if (!templates || !sequences) {
      const inst = root.Presets.install(C);
      templates = templates || inst.templates;
      sequences = sequences || inst.sequences;
      first = true;
    }
    history = history && history.batches ? history : { batches: [] };
    S.settings = settings; S.templates = templates; S.sequences = sequences; S.history = history;
    refreshAssets();
    if (first) await Promise.all(['settings', 'templates', 'sequences', 'history'].map(save));
    return first;
  }

  function refreshAssets() {
    S.assets = {
      logoMark: S.settings.customLogoMark || S.defaultAssets.logoMark,
      logoFull: S.settings.customLogoFull || S.settings.customLogoMark || S.defaultAssets.logoFull,
    };
  }
  const save = (name) => root.api.storeSet(name, S[name]);
  const ctx = (extra) => Object.assign({ company: S.settings.company, assets: S.assets }, extra);

  const tplById = (id) => S.templates.find((t) => t.id === id);
  const seqById = (id) => S.sequences.find((s) => s.id === id);

  async function saveTemplate(tpl) {
    tpl.updatedAt = new Date().toISOString();
    const i = S.templates.findIndex((t) => t.id === tpl.id);
    if (i >= 0) S.templates[i] = tpl; else S.templates.push(tpl);
    await save('templates');
  }
  async function deleteTemplate(id) {
    S.templates = S.templates.filter((t) => t.id !== id);
    await save('templates');
  }
  async function saveSequence(seq) {
    seq.updatedAt = new Date().toISOString();
    const i = S.sequences.findIndex((s) => s.id === seq.id);
    if (i >= 0) S.sequences[i] = seq; else S.sequences.push(seq);
    await save('sequences');
  }
  async function deleteSequence(id) {
    S.sequences = S.sequences.filter((s) => s.id !== id);
    await save('sequences');
  }

  /* New sequence with a free prefix suggestion. */
  function newSequence(name, prefix) {
    return { id: 'seq-' + C.uuid(), name: name || 'New sequence', prefix: prefix || 'N{YYYY}/', suffix: '', digits: 4, start: 1, next: 1, step: 1, reset: 'yearly', periodKey: C.periodKey('yearly'), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  }

  function allUids() {
    const set = new Set();
    S.history.batches.forEach((b) => b.slips.forEach((s) => set.add(s.uid)));
    return set;
  }

  /* Generate `count` slip identities for a template. Does not consume numbers. */
  function reserve(tpl, count, from, date) {
    const seq = seqById(tpl.sequenceId);
    const range = seq ? C.serialRange(seq, count, date, from) : Array.from({ length: count }, (_, i) => ({ n: i + 1, serial: '' }));
    const taken = allUids();
    return range.map((r) => {
      const uid = C.makeUid(tpl.uidPrefix || 'HS', taken);
      taken.add(uid);
      return { n: r.n, serial: r.serial, uid };
    });
  }

  /* Persist the result of a successful print / PDF export. */
  async function commitBatch(info) {
    const { tpl, slips, mode, note, pages, fillDate } = info;
    const seq = seqById(tpl.sequenceId);
    const date = new Date();
    const batch = {
      id: 'b-' + C.uuid(),
      createdAt: date.toISOString(),
      templateId: tpl.id,
      templateName: tpl.name,
      sequenceId: seq ? seq.id : null,
      sequenceName: seq ? seq.name : '',
      from: slips[0].serial,
      to: slips[slips.length - 1].serial,
      count: slips.length,
      pages,
      slips: slips.map((s) => ({ serial: s.serial, uid: s.uid })),
      note: note || '',
      mode,
      fillDate: !!fillDate,
      status: 'issued',
      reprints: 0,
    };
    if (seq) {
      const adv = C.advance(seq, slips.length, date);
      // keep the stored counter at the highest number ever issued
      const i = S.sequences.findIndex((s) => s.id === seq.id);
      S.sequences[i] = adv;
    }
    S.history.batches.push(batch);
    await root.api.commitBatch({ sequences: S.sequences, history: S.history });
    return batch;
  }

  root.Store = { S, load, save, ctx, tplById, seqById, saveTemplate, deleteTemplate, saveSequence, deleteSequence, newSequence, reserve, commitBatch, refreshAssets, defaultSettings, allUids };
})(typeof self !== 'undefined' ? self : this);
