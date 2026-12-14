// node tests/shot.js out.png "<js to run after boot>" [waitMs]
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error' || m.type()==='log') errs.push(m.type()+': '+m.text()); });
  await pg.goto('file://' + path.join(__dirname, '..', 'index.html')); await pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
  const r = await pg.evaluate(process.argv[3] || '0'); if (r !== undefined) console.log(JSON.stringify(r));
  await pg.waitForTimeout(+process.argv[4] || 1500);
  if (process.argv[5]) console.log(JSON.stringify(await pg.evaluate(process.argv[5])));
  await pg.screenshot({ path: process.argv[2] }); console.log(errs.slice(0, 10).join('\n')); await b.close();
})();
