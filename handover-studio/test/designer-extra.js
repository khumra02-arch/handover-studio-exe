// Adds every element type, changes the layout and theme, checks nothing throws and the slip still renders.
const { _electron } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os');
const root = path.join(__dirname, '..');
(async () => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'hs2-'));
  const errs = [];
  const app = await _electron.launch({ executablePath: require(path.join(root, 'node_modules/electron')), args: ['--no-sandbox', root], env: Object.assign({}, process.env, { HS_TEST: '1', HS_USER_DATA: data }) });
  const win = await app.firstWindow();
  win.on('pageerror', (e) => errs.push(e.message)); win.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await win.setViewportSize({ width: 1440, height: 900 });
  await win.waitForFunction(() => window.__ready === true);
  // new template via dialog
  await win.evaluate(() => (location.hash = '#/templates')); await win.waitForTimeout(400);
  await win.click('#tp-new'); await win.fill('#nt-name', 'Test Jeddah slip'); await win.fill('#nt-prefix', 'J{YYYY}/'); 
  await win.click('.modal-f .btn.primary'); await win.waitForTimeout(800);
  for (const t of ['text', 'field', 'date', 'table', 'image', 'serial', 'qr', 'barcode', 'uid', 'rect', 'line']) { await win.click(`[data-add=${t}]`); }
  const n = await win.evaluate(() => Designer.D.tpl.elements.length);
  console.log('elements', n);
  await win.click('[data-tab=template]');
  await win.selectOption('[data-t="page.orientation"]', 'landscape'); await win.waitForTimeout(200);
  await win.click('.theme >> nth=2');
  await win.selectOption('[data-t="watermark.mode"]', 'text'); await win.waitForTimeout(200);
  await win.check('[data-t="watermark.tile"]');
  await win.click('[data-act=save]'); await win.waitForTimeout(400);
  await win.click('[data-lt=layers]'); await win.waitForTimeout(100);
  await win.screenshot({ path: path.join(process.env.SHOTS || __dirname, 'out', 'designer-extra.png') });
  const seq = await win.evaluate(() => Store.S.sequences.filter((s) => s.prefix === 'J{YYYY}/').length);
  console.log('own sequence created:', seq === 1, 'errors:', errs);
  await app.close(); process.exit(errs.length || seq !== 1 || n < 15 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
