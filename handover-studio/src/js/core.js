/* Core helpers shared by the app UI and tests (UMD: window.Core or require()). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Core = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const pad = (n, d) => String(n).padStart(d || 1, '0');

  /* ---------- paper ---------- */
  const PAPERS = {
    A4: { w: 210, h: 297 },
    A5: { w: 148, h: 210 },
    A3: { w: 297, h: 420 },
    Letter: { w: 215.9, h: 279.4 },
    Legal: { w: 215.9, h: 355.6 },
  };
  function pageSize(page) {
    const p = PAPERS[page.size] || PAPERS.A4;
    return page.orientation === 'landscape' ? { w: p.h, h: p.w } : { w: p.w, h: p.h };
  }
  /* Size (mm) of one slip, derived from the page and grid. */
  function slipSize(tpl) {
    const ps = pageSize(tpl.page);
    const m = tpl.page.margin;
    const g = tpl.grid;
    const w = (ps.w - 2 * m - (g.cols - 1) * g.gap) / g.cols;
    const h = (ps.h - 2 * m - (g.rows - 1) * g.gap) / g.rows;
    return { w: +w.toFixed(3), h: +h.toFixed(3) };
  }

  /* ---------- serial sequences ---------- */
  function expandTokens(str, date) {
    const d = date || new Date();
    return String(str || '')
      .replace(/\{YYYY\}/g, d.getFullYear())
      .replace(/\{YY\}/g, String(d.getFullYear()).slice(-2))
      .replace(/\{MM\}/g, pad(d.getMonth() + 1, 2))
      .replace(/\{DD\}/g, pad(d.getDate(), 2));
  }
  function periodKey(reset, date) {
    const d = date || new Date();
    if (reset === 'yearly') return String(d.getFullYear());
    if (reset === 'monthly') return d.getFullYear() + '-' + pad(d.getMonth() + 1, 2);
    return 'all';
  }
  function formatSerial(seq, n, date) {
    return expandTokens(seq.prefix, date) + pad(n, seq.digits || 1) + expandTokens(seq.suffix, date);
  }
  /* The number the next slip will get (applies yearly / monthly reset). */
  function effectiveNext(seq, date) {
    const pk = periodKey(seq.reset, date);
    if (seq.periodKey && seq.periodKey !== pk) return seq.start || 1;
    return seq.next != null ? seq.next : seq.start || 1;
  }
  function serialRange(seq, count, date, from) {
    const step = seq.step || 1;
    const first = from != null ? from : effectiveNext(seq, date);
    const out = [];
    for (let i = 0; i < count; i++) {
      const n = first + i * step;
      out.push({ n, serial: formatSerial(seq, n, date) });
    }
    return out;
  }
  /* State of the sequence after `count` numbers were used. */
  function advance(seq, count, date) {
    const step = seq.step || 1;
    const first = effectiveNext(seq, date);
    return Object.assign({}, seq, {
      next: first + count * step,
      periodKey: periodKey(seq.reset, date),
      updatedAt: new Date().toISOString(),
    });
  }

  /* ---------- unique ids ---------- */
  const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // Crockford base32 (no I L O U)
  function checkChar(body) {
    let sum = 0;
    for (let i = 0; i < body.length; i++) {
      const v = ALPHABET.indexOf(body[i]);
      if (v >= 0) sum += v * (i + 3);
    }
    return ALPHABET[sum % 32];
  }
  function randomBytes(n) {
    const a = new Uint8Array(n);
    (globalThis.crypto || require('crypto').webcrypto).getRandomValues(a);
    return a;
  }
  /* e.g. HS-7K3Q-M9PX-4 : prefix - 8 random chars (2 groups) - check char */
  function makeUid(prefix, taken) {
    for (let tries = 0; tries < 50; tries++) {
      const b = randomBytes(8);
      let body = '';
      for (let i = 0; i < 8; i++) body += ALPHABET[b[i] % 32];
      const uid = (prefix || 'HS') + '-' + body.slice(0, 4) + '-' + body.slice(4) + '-' + checkChar(body);
      if (!taken || !taken.has(uid)) return uid;
    }
    throw new Error('Could not generate a unique id');
  }
  function validateUid(uid) {
    const m = /^([A-Z0-9]{1,6})-([0-9A-Z]{4})-([0-9A-Z]{4})-([0-9A-Z])$/.exec(String(uid || '').trim().toUpperCase());
    if (!m) return false;
    return checkChar(m[2] + m[3]) === m[4];
  }

  /* ---------- misc ---------- */
  function fmtDate(d, sep) {
    d = d || new Date();
    sep = sep || '/';
    return pad(d.getDate(), 2) + sep + pad(d.getMonth() + 1, 2) + sep + d.getFullYear();
  }
  function uuid() {
    const b = randomBytes(8);
    return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  }
  function deepClone(o) {
    return JSON.parse(JSON.stringify(o));
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function round(n, p) {
    const f = Math.pow(10, p == null ? 2 : p);
    return Math.round(n * f) / f;
  }

  return {
    PAPERS, pageSize, slipSize, expandTokens, periodKey, formatSerial, effectiveNext, serialRange, advance,
    makeUid, validateUid, checkChar, fmtDate, uuid, deepClone, esc, round, pad,
  };
});
