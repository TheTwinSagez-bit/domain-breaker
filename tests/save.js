// Save system: persistence across reload, export/import round-trip, settings persistence, reset. node tests/save.js
const { chromium } = require('./browser'); const path = require('path'); // DB_BROWSER picks the engine const path = require('path');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext(); const pg = await ctx.newPage(); const url = 'file://' + path.join(__dirname, '..', 'index.html');
  await pg.goto(url); await pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
  const code = await pg.evaluate(() => { Progress.reset(); Progress.d.xp = 4321; Progress.d.campaign.cleared = 4; Progress.d.duelWins.naoya = true; Progress.unlockAch('rift'); Settings.s.fov = 88; Settings.s.keys.dash = ['KeyC']; UI.saveSettings(); return Progress.exportStr(); });
  await pg.reload(); await pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
  const a = await pg.evaluate(() => ({ xp: Progress.d.xp, ch: Progress.d.campaign.cleared, naoya: Progress.isUnlocked('naoya'), mihato: Progress.isUnlocked('mihato'), ach: !!Progress.d.ach.rift, fov: Settings.s.fov, dash: Settings.s.keys.dash[0], level: Progress.level() }));
  const r = await pg.evaluate(c => { Progress.reset(); const blank = Progress.d.xp; const ok = Progress.importStr(c); const bad = Progress.importStr('garbage'); return { blank, ok, bad, xp: Progress.d.xp, fov: Settings.s.fov }; }, code);
  const pass = a.xp === 4321 && a.ch === 4 && a.naoya && !a.mihato && a.ach && a.fov === 88 && a.dash === 'KeyC' && r.blank === 0 && r.ok && !r.bad && r.xp === 4321 && r.fov === 88;
  console.log({ afterReload: a, importRoundTrip: r, pass }); await pg.evaluate(() => { Progress.reset(); Settings.init(null); UI.saveSettings(); });
  await b.close(); process.exit(pass ? 0 : 1);
})();
