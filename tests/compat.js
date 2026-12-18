// Save compatibility between this build and the previous release (rollback safety): a save written by this build, with every
// new setting changed, loads and plays in releases/DomainBreaker-v1.2.0.html without errors; whatever v1.2.0 writes back loads
// here with the new settings intact; export codes import both ways.
// node tests/compat.js [previous.html]
const { chromium } = require('./browser'); const path = require('path');
const CUR = 'file://' + path.resolve(path.join(__dirname, '..', 'index.html'));
const PREV = 'file://' + path.resolve(process.argv[2] || path.join(__dirname, '..', 'releases', 'DomainBreaker-v1.2.0.html'));
const results = []; const check = (name, ok, info) => { results.push({ name, ok: !!ok }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };
const KEY = 'domainBreaker.save.v1';
(async () => {
  const b = await chromium.launch();
  // open a build with a given save string already in storage (set before any game script runs)
  const open = async (url, save) => {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }); const pg = await ctx.newPage(); const errors = [];
    pg.on('pageerror', e => errors.push(String(e))); pg.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await pg.addInitScript(([k, v]) => { try { if (v !== null && !sessionStorage.getItem('__seeded')) { localStorage.clear(); localStorage.setItem(k, v); sessionStorage.setItem('__seeded', '1'); } } catch (e) { } }, [KEY, save]);
    await pg.goto(url); await pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
    return { pg, ctx, errors };
  };
  const play = pg => pg.evaluate(() => { Main.loop = () => { }; Modes.start(TrainingMode(), 'jojo', {}); Game.uiOpen = false; for (let i = 0; i < 120; i++) { Game.paused = false; Main.update(1 / 60); Render.frame(Game.player, 1 / 60); HUD.draw(1 / 60); } Game.over = true; Game.active = false; return Main.errors.length; });

  // 1. this build writes a save with every v1.3 setting changed, a remapped key and some progress
  let s = await open(CUR, null);
  const v13 = await s.pg.evaluate(() => { Progress.reset(); Settings.init(null); Progress.d.xp = 4321;
    Object.assign(Settings.s, { flashFx: 0.4, hudText: 1.3, hzPattern: true, padSens: 1.5, fov: 88 }); Settings.s.keys.forward = ['KeyI']; Settings.s.padKeys = Settings.sanitizePad({ dash: [3], domain: [0] });
    UI.saveSettings(); Progress.save(); return { save: localStorage.getItem(Store.key), code: Progress.exportStr(), version: VERSION }; });
  await s.ctx.close();

  // 2. the previous release loads it, opens Settings, plays, and saves again
  s = await open(PREV, v13.save);
  const prev = await s.pg.evaluate(() => ({ version: VERSION, xp: Progress.d.xp, fwd: Settings.s.keys.forward.join(','), fov: Settings.s.fov }));
  await s.pg.click('#splash').catch(() => { }); await s.pg.locator('button', { hasText: /^Settings$/ }).first().click();
  const rows = await s.pg.evaluate(() => document.querySelectorAll('.keys .krow, .keys > div').length);
  const prevErrs = await play(s.pg);
  const back = await s.pg.evaluate(() => { Settings.s.sens = 1.9; UI.saveSettings(); Progress.save(); return localStorage.getItem(Store.key); });
  check('previous release (' + prev.version + ') loads a ' + v13.version + ' save: progress, keys and shared settings kept', prev.xp === 4321 && prev.fwd === 'KeyI' && prev.fov === 88, prev);
  check('previous release opens Settings and plays with that save, no errors', rows > 0 && prevErrs === 0 && !s.errors.length, { rows, prevErrs, errors: s.errors.slice(0, 3) });
  const imp = await s.pg.evaluate(code => { try { const r = Progress.importStr(code); return { r: !!r, xp: Progress.d.xp }; } catch (e) { return { err: String(e) }; } }, v13.code);
  check('previous release imports this build\'s export code', !imp.err && imp.xp === 4321, imp);
  await s.ctx.close();

  // 3. back in this build: what v1.2.0 wrote still carries the v1.3 settings (it keeps unknown fields) plus its own change
  s = await open(CUR, back);
  const cur = await s.pg.evaluate(() => ({ flashFx: Settings.s.flashFx, hudText: Settings.s.hudText, hzPattern: Settings.s.hzPattern, padSens: Settings.s.padSens, dash: Pad.binds('dash'), sens: Settings.s.sens, fwd: Settings.s.keys.forward.join(','), xp: Progress.d.xp }));
  check('after a rollback and back, this build keeps its own settings and the change made in the old one', cur.flashFx === 0.4 && cur.hudText === 1.3 && cur.hzPattern === true && cur.padSens === 1.5 && cur.dash[0] === 3 && cur.sens === 1.9 && cur.fwd === 'KeyI' && cur.xp === 4321, cur);
  const curErrs = await play(s.pg);
  check('this build plays with the round-tripped save, no errors', curErrs === 0 && !s.errors.length, s.errors.slice(0, 3));
  await s.ctx.close();

  // 4. a save created from scratch by the previous release loads here
  s = await open(PREV, null);
  const old = await s.pg.evaluate(() => { Progress.reset(); Settings.init(null); Progress.d.xp = 777; Settings.s.keys.dash = ['KeyZ']; UI.saveSettings(); Progress.save(); return { save: localStorage.getItem(Store.key), code: Progress.exportStr() }; });
  await s.ctx.close();
  s = await open(CUR, old.save);
  const fromOld = await s.pg.evaluate(() => ({ xp: Progress.d.xp, dash: Settings.s.keys.dash.join(','), flashFx: Settings.s.flashFx, hudText: Settings.s.hudText, padKeys: Settings.s.padKeys, corrupt: !!Store.corrupt }));
  check('a save written by the previous release loads here with defaults for the new settings', fromOld.xp === 777 && fromOld.dash === 'KeyZ' && fromOld.flashFx === 1 && fromOld.hudText === 1 && fromOld.padKeys === null && !fromOld.corrupt, fromOld);
  const imp2 = await s.pg.evaluate(code => { const r = Progress.importStr(code); return { r: !!r, xp: Progress.d.xp }; }, old.code);
  check('this build imports the previous release\'s export code', imp2.xp === 777, imp2);
  check('no page errors in this build', !s.errors.length, s.errors.slice(0, 3));
  await s.ctx.close();

  await b.close(); const fail = results.filter(r => !r.ok).length;
  console.log(fail ? fail + ' COMPAT CHECKS FAILED' : 'ALL ' + results.length + ' COMPAT CHECKS PASSED'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
