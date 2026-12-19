/* App shell: navigation, routing, dashboard, bootstrap. */
(function (root) {
  'use strict';
  const { t, icon, $, $$, esc, html, toast } = root.UI;
  const C = root.Core;
  const { S } = root.Store;

  const views = {};
  let current = null;
  let cleanup = null;

  const App = {
    views,
    register(id, def) { views[id] = def; },
    go(path) { location.hash = '#' + path; },
    current: () => current,
    async guardLeave() {
      if (current && views[current.id] && views[current.id].beforeLeave) return await views[current.id].beforeLeave();
      return true;
    },
  };

  const NAV = [
    ['dashboard', 'dashboard', 'Dashboard'],
    ['generate', 'print', 'Generate & Print'],
    ['templates', 'templates', 'Templates'],
    ['sequences', 'hash', 'Serial numbers'],
    ['history', 'history', 'History'],
    ['verify', 'verify', 'Verify'],
    ['settings', 'settings', 'Settings'],
  ];

  function shell() {
    const logo = S.assets.logoMark;
    return `<div id="app">
      <aside class="side">
        <div class="brand"><div class="brand-logo"><img src="${esc(logo)}" alt=""></div><div class="brand-t"><b>Handover</b><span>Studio</span></div></div>
        <nav>${NAV.map(([id, ic, label]) => `<a class="nav-i" data-nav="${id}" href="#/${id}" title="${esc(t(label))}">${icon(ic, 19)}<span>${esc(t(label))}</span></a>`).join('')}</nav>
        <div class="side-f">
          <div class="lang"><button data-lang="en">EN</button><button data-lang="ar">عربي</button></div>
          <div class="ver">v${esc(S.info.version || '1.0.0')}</div>
        </div>
      </aside>
      <main id="view"></main>
    </div>`;
  }

  async function route() {
    const raw = location.hash.replace(/^#\/?/, '') || 'dashboard';
    const [id, ...params] = raw.split('/');
    const def = views[id] || views.dashboard;
    if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
    const view = $('#view');
    view.innerHTML = '';
    view.className = 'view v-' + (views[id] ? id : 'dashboard');
    current = { id: views[id] ? id : 'dashboard', params };
    document.body.classList.toggle('compact', current.id === 'designer');
    $$('.nav-i').forEach((a) => a.classList.toggle('on', a.dataset.nav === (current.id === 'designer' ? 'templates' : current.id)));
    try {
      const r = def.render(view, params.map(decodeURIComponent));
      cleanup = (r && r.then) ? await r : r;
    } catch (e) {
      console.error(e);
      view.innerHTML = `<div class="empty"><h3>Something went wrong</h3><pre>${esc(e.stack || e)}</pre></div>`;
    }
  }

  /* Intercept navigation away from views with unsaved work. */
  let lastHash = location.hash;
  async function onHash() {
    if (location.hash === lastHash) return;
    const target = location.hash;
    const ok = await (async () => { const prev = current; return prev && views[prev.id] && views[prev.id].beforeLeave ? views[prev.id].beforeLeave() : true; })();
    if (!ok) { history.replaceState(null, '', lastHash || '#/dashboard'); return; }
    lastHash = target;
    route();
  }

  /* ---------- dashboard ---------- */
  function monthKey(d) { return d.getFullYear() + '-' + C.pad(d.getMonth() + 1, 2); }
  function dashboard(el) {
    const batches = S.history.batches.filter((b) => b.status !== 'void');
    const totalSlips = batches.reduce((n, b) => n + b.count, 0);
    const now = new Date();
    const thisMonth = batches.filter((b) => monthKey(new Date(b.createdAt)) === monthKey(now)).reduce((n, b) => n + b.count, 0);
    const months = [];
    for (let i = 5; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); months.push({ key: monthKey(d), label: d.toLocaleString(root.UI.I18N.lang === 'ar' ? 'ar' : 'en', { month: 'short' }), n: 0 }); }
    batches.forEach((b) => { const m = months.find((x) => x.key === monthKey(new Date(b.createdAt))); if (m) m.n += b.count; });
    const max = Math.max(1, ...months.map((m) => m.n));
    const chart = `<svg viewBox="0 0 320 130" class="chart" role="img" aria-label="Slips per month">${months.map((m, i) => {
      const h = Math.round((m.n / max) * 82);
      return `<g><rect x="${14 + i * 51}" y="${96 - h}" width="34" height="${Math.max(h, 2)}" rx="6" fill="${i === 5 ? 'url(#g1)' : '#c9d6ef'}"/><text x="${31 + i * 51}" y="${90 - h}" text-anchor="middle" class="cv">${m.n || ''}</text><text x="${31 + i * 51}" y="118" text-anchor="middle" class="cl">${esc(m.label)}</text></g>`;
    }).join('')}<defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f8fe0"/><stop offset="1" stop-color="#1d3f8a"/></linearGradient></defs></svg>`;
    const recent = S.history.batches.slice(-5).reverse();
    const date = new Date();
    el.innerHTML = `
      <header class="page-h"><div><h1>${esc(t('Welcome back'))}</h1><p class="sub">${esc(S.settings.company.name)} · ${esc(S.settings.company.nameEn)}</p></div>
        <div class="row"><a class="btn" href="#/templates">${icon('plus', 16)}${esc(t('New template'))}</a><a class="btn primary" href="#/generate">${icon('print', 16)}${esc(t('Generate & Print'))}</a></div></header>
      <section class="stats">
        <div class="card stat"><span class="k">${esc(t('Slips issued'))}</span><b>${totalSlips.toLocaleString()}</b><em>${esc(t('all time'))}</em></div>
        <div class="card stat"><span class="k">${esc(t('This month'))}</span><b>${thisMonth.toLocaleString()}</b><em>${esc(t('slips'))}</em></div>
        <div class="card stat"><span class="k">${esc(t('Templates'))}</span><b>${S.templates.length}</b><em>${S.sequences.length} ${esc(t('serial sequences'))}</em></div>
        <div class="card stat"><span class="k">${esc(t('Batches'))}</span><b>${batches.length}</b><em>${esc(t('print runs'))}</em></div>
      </section>
      <section class="grid2">
        <div class="card"><h3 class="card-t">${icon('print', 18)}${esc(t('Quick print'))}</h3>
          <div class="quick">${S.templates.filter((x) => !x.hidden).slice(0, 8).map((tp) => {
            const seq = S.sequences.find((s) => s.id === tp.sequenceId);
            const nxt = seq ? C.formatSerial(seq, C.effectiveNext(seq, date), date) : '-';
            return `<a class="qrow" href="#/generate/${encodeURIComponent(tp.id)}"><span class="qt">${esc(tp.name)}</span><span class="qs">${esc(nxt)}</span></a>`;
          }).join('') || `<p class="muted-p">${esc(t('No templates yet.'))}</p>`}</div></div>
        <div class="card"><h3 class="card-t">${icon('history', 18)}${esc(t('Slips per month'))}</h3>${chart}</div>
      </section>
      <section class="card"><h3 class="card-t">${icon('history', 18)}${esc(t('Recent batches'))}<a class="link" href="#/history">${esc(t('View all'))}</a></h3>
        ${recent.length ? `<table class="tbl"><thead><tr><th>${esc(t('Date'))}</th><th>${esc(t('Template'))}</th><th>${esc(t('Serial range'))}</th><th>${esc(t('Slips'))}</th></tr></thead><tbody>${recent.map((b) => `<tr><td>${new Date(b.createdAt).toLocaleString()}</td><td>${esc(b.templateName)}</td><td class="mono">${esc(b.from)} → ${esc(b.to)}</td><td>${b.count}</td></tr>`).join('')}</tbody></table>` : `<p class="muted-p">${esc(t('Nothing printed yet. Pick a template and generate your first batch.'))}</p>`}
      </section>`;
  }
  App.register('dashboard', { render: dashboard });

  /* ---------- bootstrap ---------- */
  async function boot() {
    const first = await root.Store.load();
    root.UI.I18N.ar = root.AR || {};
    root.UI.setLang(S.settings.lang);
    const style = document.createElement('style');
    style.id = 'slip-css';
    style.textContent = root.Render.CSS;
    document.head.appendChild(style);
    document.body.innerHTML = shell();
    $$('[data-lang]').forEach((b) => {
      b.classList.toggle('on', b.dataset.lang === S.settings.lang);
      b.addEventListener('click', async () => {
        S.settings.lang = b.dataset.lang;
        await root.Store.save('settings');
        location.reload();
      });
    });
    window.addEventListener('hashchange', onHash);
    window.addEventListener('beforeunload', (e) => {
      const v = current && views[current.id];
      if (v && v.isDirty && v.isDirty()) { e.preventDefault(); e.returnValue = ''; }
    });
    lastHash = location.hash;
    route();
    document.title = 'Handover Studio';
    document.body.classList.add('ready');
    root.__ready = true;
  }
  root.App = App;
  root.addEventListener('DOMContentLoaded', boot);
})(window);
