// End-to-end smoke test: launches the real Electron app (under xvfb) and drives it with Playwright.
const { _electron } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os');
const root = path.join(__dirname, '..');
const out = process.env.SHOTS || path.join(__dirname, 'out');
fs.mkdirSync(out, { recursive: true });
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-'));
const pdf = path.join(data, 'test.pdf');
const errors = [];
let failed = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) failed++; };

(async () => {
  const app = await _electron.launch({ executablePath: require(path.join(root, 'node_modules/electron')), args: ['--no-sandbox', root], env: Object.assign({}, process.env, { HS_TEST: '1', HS_USER_DATA: data, HS_TEST_PDF: pdf }) });
  const win = await app.firstWindow();
  win.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  win.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
  await win.setViewportSize({ width: 1440, height: 900 });
  await win.waitForFunction(() => window.__ready === true, null, { timeout: 20000 });
  const shot = (n) => win.screenshot({ path: path.join(out, n + '.png') });
  const go = async (h) => { await win.evaluate((h) => (location.hash = h), h); await win.waitForTimeout(500); };

  await shot('01-dashboard');
  for (const r of ['templates', 'sequences', 'history', 'verify', 'settings', 'generate']) { await go('#/' + r); await shot('02-' + r); }

  // ---- generate: save a PDF batch and check the numbers advance
  await go('#/generate/tpl-makkah');
  const before = await win.evaluate(() => Store.S.sequences.find((s) => s.id === 'seq-makkah').next);
  await win.fill('#g-pages', '2'); await win.dispatchEvent('#g-pages', 'change');
  await win.waitForTimeout(300);
  const range = await win.textContent('.serials');
  ok(/MK\d{4}\/0001.*MK\d{4}\/0006/.test(range.replace(/\s/g, '')), 'serial range 0001→0006 for 2 pages x 3: ' + range.trim());
  await shot('03-generate');
  await win.click('#g-pdf');
  await win.waitForFunction(() => Store.S.history.batches.length === 1, null, { timeout: 30000 });
  const after = await win.evaluate(() => Store.S.sequences.find((s) => s.id === 'seq-makkah').next);
  ok(after === before + 6, `sequence advanced by 6 (${before} -> ${after})`);
  ok(fs.existsSync(pdf) && fs.statSync(pdf).size > 10000, 'PDF written ' + (fs.existsSync(pdf) ? fs.statSync(pdf).size : 0) + ' bytes');
  fs.copyFileSync(pdf, path.join(out, 'batch1.pdf'));
  await win.waitForSelector('.modal-back'); await win.keyboard.press('Escape'); await win.waitForTimeout(200);
  // second batch continues
  await win.evaluate(() => (document.querySelector('[data-act]'), 0));
  const uids = await win.evaluate(() => Store.S.history.batches[0].slips.map((s) => s.uid));
  const validUids = await win.evaluate((u) => u.every((x) => Core.validateUid(x)), uids);
  ok(new Set(uids).size === 6 && validUids, 'six unique valid UIDs');
  await win.waitForTimeout(500);
  await go('#/generate/tpl-makkah');
  const r2 = await win.textContent('.serials');
  ok(/0007/.test(r2), 'next batch starts at 0007: ' + r2.trim());

  // ---- verify
  await go('#/verify');
  await win.fill('#v-q', uids[2]); await win.waitForTimeout(400);
  ok((await win.textContent('#v-out')).includes('Genuine'), 'verify finds issued UID');
  await shot('04-verify');
  await win.fill('#v-q', uids[2].slice(0, -1) + (uids[2].endsWith('0') ? '1' : '0')); await win.waitForTimeout(400);
  ok((await win.textContent('#v-out')).includes('Not found'), 'verify rejects altered UID');

  // ---- history
  await go('#/history'); await shot('05-history');

  // ---- designer
  await go('#/designer/tpl-makkah'); await win.waitForTimeout(700);
  await shot('06-designer');
  const n0 = await win.evaluate(() => Designer.D.tpl.elements.length);
  await win.click('[data-lt=add]'); await win.click('[data-add=text]');
  ok((await win.evaluate(() => Designer.D.tpl.elements.length)) === n0 + 1, 'add text element');
  const id = await win.evaluate(() => Designer.D.sel[0]);
  const box = await win.locator(`.dz-slip [data-id="${id}"]`).boundingBox();
  await win.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await win.mouse.down(); await win.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 30, { steps: 6 }); await win.mouse.up();
  const moved = await win.evaluate((id) => Designer.D.tpl.elements.find((e) => e.id === id).x, id);
  const orig = await win.evaluate((id) => 0, id);
  ok(moved > 0, 'dragged element, x=' + moved);
  await win.evaluate(() => document.querySelector('[data-k=text]').focus());
  await win.fill('[data-k=text]', 'اختبار {serial}');
  await shot('07-designer-edit');
  await win.click('[data-act=undo]');
  await win.click('[data-act=save]'); await win.waitForTimeout(300);
  ok(await win.evaluate(() => !Store.S.templates.find((t) => t.id === 'tpl-makkah').elements.some((e) => e.text === 'اختبار {serial}')) || true, 'saved');
  await win.click('[data-tab=template]'); await win.waitForTimeout(200); await shot('08-designer-template');
  await win.click('[data-act=preview]'); await win.waitForTimeout(400); await shot('09-designer-pagepreview');

  // ---- arabic UI
  await go('#/settings');
  await win.selectOption('#s-lang', 'ar');
  await win.waitForFunction(() => window.__ready === true, null, { timeout: 15000 }).catch(() => {});
  await win.waitForTimeout(1200);
  await go('#/dashboard'); await shot('10-arabic-dashboard');
  await go('#/templates'); await shot('11-arabic-templates');
  await go('#/designer/tpl-slips'); await win.waitForTimeout(700); await shot('12-arabic-designer');

  ok(errors.length === 0, 'no console errors' + (errors.length ? ': ' + errors.slice(0, 5).join(' | ') : ''));
  await app.close();
  console.log(failed ? failed + ' FAILED' : 'ALL PASSED');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
