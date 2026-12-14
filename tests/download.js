// Download-button test: the offline file must boot in a fresh context with no network. node tests/download.js
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs'); const os = require('os');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true }); const pg = await ctx.newPage();
  await pg.goto('file://' + path.join(__dirname, '..', 'index.html')); await pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
  await pg.click('#splash'); await pg.waitForTimeout(450);
  await pg.click('text=Download Game');
  const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('text=Download DomainBreaker.html')]);
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'dbdl-')), dl.suggestedFilename()); await dl.saveAs(out);
  const size = fs.statSync(out).size; const orig = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'); const got = fs.readFileSync(out, 'utf8');
  const ctx2 = await b.newContext({ offline: true }); const pg2 = await ctx2.newPage(); const errs = []; pg2.on('pageerror', e => errs.push(e.message));
  let net = 0; pg2.on('request', r => { if (!r.url().startsWith('file:') && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) net++; });
  await pg2.goto('file://' + out); await pg2.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
  const ok = await pg2.evaluate(() => { Modes.start(TrainingMode(), 'juyi'); for (let i = 0; i < 120; i++) Main.update(1 / 60); return Main.ready && !Main.errors.length && Game.active; });
  console.log({ file: dl.suggestedFilename(), size, identicalToBuild: got === orig, boots: ok, externalRequests: net, errors: errs });
  await b.close(); process.exit(ok && !errs.length && !net ? 0 : 1);
})();
