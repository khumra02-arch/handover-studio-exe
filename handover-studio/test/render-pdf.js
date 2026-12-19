// Renders every built-in template to PDF with headless Chromium (Playwright) for a visual check.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const outDir = process.argv[2] || path.join(__dirname, 'out');
fs.mkdirSync(outDir, { recursive: true });
(async () => {
  const b64 = (f) => fs.readFileSync(path.join(root, f)).toString('base64');
  const fontCss = `@font-face{font-family:'Cairo';font-weight:200 1000;src:url(data:font/woff2;base64,${b64('src/fonts/cairo-arabic-wght-normal.woff2')}) format('woff2');unicode-range:U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF;}
@font-face{font-family:'Cairo';font-weight:200 1000;src:url(data:font/woff2;base64,${b64('src/fonts/cairo-latin-wght-normal.woff2')}) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD;}`;
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('file://' + path.join(root, 'test/blank.html'));
  for (const f of ['src/js/core.js', 'src/js/vendor/qrcode.js', 'src/js/render.js', 'src/js/presets.js']) await page.addScriptTag({ path: path.join(root, f) });
  const assets = { logoMark: 'data:image/png;base64,' + b64('src/assets/logo-mark.png'), logoFull: 'data:image/png;base64,' + b64('src/assets/logo-full.png') };
  const keys = await page.evaluate(() => Presets.install(Core).templates.map((t) => t.id));
  for (const id of keys) {
    const res = await page.evaluate(({ id, assets, fontCss }) => {
      const { templates, sequences } = Presets.install(Core);
      const tpl = templates.find((t) => t.id === id);
      const seq = sequences.find((s) => s.id === tpl.sequenceId);
      const per = tpl.grid.cols * tpl.grid.rows;
      const sl = Core.serialRange(seq, per).map((r) => ({ serial: r.serial, uid: Core.makeUid(tpl.uidPrefix) }));
      const doc = Render.documentHTML(tpl, sl, { company: { name: 'شركة الساحل المميز التجارية', nameEn: 'Al Sahil Al Momiez Trading Est' }, assets }, { fontCss });
      return doc;
    }, { id, assets, fontCss });
    await page.setContent(res.html);
    await page.evaluate(() => document.fonts.ready);
    const landscape = id.includes('handover');
    await page.pdf({ path: path.join(outDir, id + '.pdf'), preferCSSPageSize: true, printBackground: true });
    console.log(id, 'pages', res.pages);
  }
  await browser.close();
})();
