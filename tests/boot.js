// quick boot check: node tests/boot.js
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; pg.on('pageerror', e => errs.push('pageerror: ' + e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  const t0 = Date.now();
  await pg.goto('file://' + path.join(__dirname, '..', 'index.html'));
  await pg.waitForTimeout(2500);
  console.log('boot ms', Date.now() - t0, 'ready', await pg.evaluate(() => Main.ready), 'fps', await pg.evaluate(() => Main.fps.toFixed(1)), 'errors', await pg.evaluate(() => Main.errors.slice(0, 5)));
  await pg.screenshot({ path: process.argv[2] || '/tmp/title.png' });
  console.log(errs.slice(0, 20).join('\n'));
  await b.close();
})();
