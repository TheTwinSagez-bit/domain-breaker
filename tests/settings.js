// Settings regression test (v1.2.0 M2). Covers the reported "Cannot read properties of undefined (reading 'map')" crash
// when opening Settings, key remapping, sliders, reset buttons, persistence across reloads, and old/malformed saves.
// node tests/settings.js
const { chromium } = require('./browser'); const path = require('path'); // DB_BROWSER picks the engine const path = require('path');
const url = 'file://' + path.resolve(process.argv[2] || path.join(__dirname, '..', 'index.html')); // optional: path to another build, e.g. releases/DomainBreaker-v1.1.0.html
const ready = pg => pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
const results = []; const check = (name, ok, info) => { results.push({ name, ok: !!ok }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } }); const pg = await ctx.newPage();
  const errors = []; pg.on('pageerror', e => errors.push(String(e))); pg.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await pg.goto(url); await ready(pg);
  await pg.evaluate(() => { Progress.reset(); Settings.init(null); UI.saveSettings(); });
  await pg.click('#splash').catch(() => { });

  // 1. open Settings from the title menu by clicking the real button
  await pg.locator('button', { hasText: /^Settings$/ }).first().click();
  const rows = await pg.locator('.keys .krow').count();
  check('settings screen opens without errors', rows === (await pg.evaluate(() => ACTIONS.length)) && errors.length === 0, { rows, errors });
  const labels = await pg.locator('.keys .krow span').allTextContents();
  check('every action row has a readable label', labels.length && labels.every(t => t && !t.includes(',')), labels.slice(0, 3));

  // 2. remap "Dash" with a real key press
  const dashRow = pg.locator('.keys .krow', { hasText: /^Dash/ }).first();
  await dashRow.locator('button').click(); await pg.keyboard.press('KeyC');
  const dash = await pg.evaluate(() => Settings.s.keys.dash);
  check('remap Dash to C', dash[0] === 'KeyC', dash);
  const dashTxt = await pg.locator('.keys .krow', { hasText: /^Dash/ }).first().locator('button').textContent();
  check('remapped key shows in the list', /C/.test(dashTxt), dashTxt);
  // the same key is removed from other actions (bind C to forward, dash should lose it)
  await pg.locator('.keys .krow', { hasText: /^Move forward/ }).first().locator('button').click(); await pg.keyboard.press('KeyC');
  const k2 = await pg.evaluate(() => ({ f: Settings.s.keys.forward, d: Settings.s.keys.dash }));
  check('rebinding a used key unbinds it elsewhere and the game still has a fallback', k2.f[0] === 'KeyC' && !k2.d.includes('KeyC') && k2.d.length > 0, k2);
  // Escape cancels a rebind without changing anything
  await pg.locator('.keys .krow', { hasText: /^Move back/ }).first().locator('button').click(); await pg.keyboard.press('Escape');
  check('Escape cancels a rebind', (await pg.evaluate(() => Settings.s.keys.back[0])) === 'KeyS');

  // 3. sliders and toggles
  const setRange = (label, v) => pg.evaluate(([label, v]) => { const l = [...document.querySelectorAll('label.set')].find(x => x.textContent.startsWith(label)); const i = l.querySelector('input'); i.value = v; i.dispatchEvent(new Event('input')); return Settings.s; }, [label, v]);
  let s = await setRange('Master volume', 0.35); check('master volume slider', Math.abs(s.master - 0.35) < 1e-6, s.master);
  s = await setRange('Mouse sensitivity', 1.7); check('mouse sensitivity slider', Math.abs(s.sens - 1.7) < 1e-6, s.sens);
  s = await setRange('Screen shake', 0.25); check('screen shake slider', Math.abs(s.shake - 0.25) < 1e-6, s.shake);
  s = await setRange('Keyboard turn speed', 4); check('keyboard turn speed slider', Math.abs(s.keyTurn - 4) < 1e-6, s.keyTurn);
  const gain = await pg.evaluate(() => typeof Audio !== 'undefined' && Audio.master ? Audio.master.gain.value : null);
  check('volume is applied to the audio graph (or audio not yet created)', gain === null || Math.abs(gain - 0.35) < 0.05, gain);

  // 4. close and re-open
  await pg.locator('.phead button', { hasText: 'Back' }).first().click();
  const titleBack = await pg.locator('button', { hasText: /^Settings$/ }).count();
  check('settings close back to the menu', titleBack > 0);
  await pg.locator('button', { hasText: /^Settings$/ }).first().click();
  check('settings re-open', (await pg.locator('.keys .krow').count()) > 0 && errors.length === 0, errors);

  // 5. persistence across a reload
  await pg.reload(); await ready(pg);
  const p = await pg.evaluate(() => ({ f: Settings.s.keys.forward[0], master: Settings.s.master, sens: Settings.s.sens, shake: Settings.s.shake, keyTurn: Settings.s.keyTurn }));
  check('settings and bindings persist across sessions', p.f === 'KeyC' && Math.abs(p.master - 0.35) < 1e-6 && Math.abs(p.sens - 1.7) < 1e-6 && Math.abs(p.shake - 0.25) < 1e-6 && p.keyTurn === 4, p);

  // 6. restore defaults buttons
  await pg.click('#splash').catch(() => { });
  await pg.locator('button', { hasText: /^Settings$/ }).first().click();
  await pg.locator('button', { hasText: 'Reset key bindings' }).click();
  check('reset key bindings', await pg.evaluate(() => JSON.stringify(Settings.s.keys) === JSON.stringify(DEFAULT_KEYS)));
  await pg.locator('button', { hasText: 'Reset all settings' }).click();
  const def = await pg.evaluate(() => Object.keys(DEFAULT_SETTINGS).filter(k => k !== 'keys' && k !== 'preset' && k !== 'renderW' && k !== 'floorTex' && k !== 'lighting' && k !== 'sky' && k !== 'particles' && k !== 'fpsCap' && JSON.stringify(Settings.s[k]) !== JSON.stringify(DEFAULT_SETTINGS[k])));
  check('reset all settings restores defaults', def.length === 0, def);

  // 7. old / malformed saves load without errors and fall back to DEFAULT_KEYS
  const cases = {
    'pre-1.2 save with missing actions': { version: 1, xp: 10, settings: { master: 0.5, keys: { forward: ['KeyI'] } } },
    'keys stored as strings': { version: 1, xp: 10, settings: { keys: { forward: 'KeyW', dash: 5, guard: null } } },
    'keys stored as an array': { version: 1, xp: 10, settings: { keys: [['forward', 'KeyW']] } },
    'empty / junk bindings': { version: 1, xp: 10, settings: { keys: { forward: [], back: [null, 7, ''], q: [{}], bogusAction: ['KeyZ'] } } },
    'wrong-typed values': { version: 1, xp: 10, settings: { master: 'loud', sens: null, shake: NaN, keyTurn: '3', keys: null } },
    'settings is null': { version: 1, xp: 10, settings: null },
  };
  for (const [name, save] of Object.entries(cases)) {
    await pg.evaluate(d => localStorage.setItem(Store.key, JSON.stringify(d)), save);
    errors.length = 0; await pg.reload(); await ready(pg);
    await pg.click('#splash').catch(() => { });
    await pg.locator('button', { hasText: /^Settings$/ }).first().click();
    const r = await pg.evaluate(() => { const k = Settings.s.keys; const okKeys = Object.keys(DEFAULT_KEYS).every(a => Array.isArray(k[a]) && k[a].length && k[a].every(c => typeof c === 'string' && c)); return { okKeys, extra: Object.keys(k).filter(a => !(a in DEFAULT_KEYS)), master: Settings.s.master, sens: Settings.s.sens, shake: Settings.s.shake, keyTurn: Settings.s.keyTurn, forward: k.forward, rows: document.querySelectorAll('.keys .krow').length, xp: Progress.d.xp }; });
    const numsOk = [r.master, r.sens, r.shake, r.keyTurn].every(v => typeof v === 'number' && isFinite(v));
    check('loads ' + name, r.okKeys && !r.extra.length && numsOk && r.rows > 0 && r.xp === 10 && errors.length === 0, { r, errors });
    await pg.locator('.phead button', { hasText: 'Back' }).first().click();
  }
  const kept = await pg.evaluate(d => { localStorage.setItem(Store.key, JSON.stringify(d)); return true; }, cases['pre-1.2 save with missing actions']);
  await pg.reload(); await ready(pg);
  const kk = await pg.evaluate(() => ({ f: Settings.s.keys.forward, dash: Settings.s.keys.dash, master: Settings.s.master }));
  check('valid parts of an old save are kept', kept && kk.f[0] === 'KeyI' && kk.dash[0] === 'ShiftLeft' && kk.master === 0.5, kk);
  // corrupt JSON in storage: start fresh, storage keeps working
  await pg.evaluate(() => localStorage.setItem(Store.key, '{not json'));
  errors.length = 0; await pg.reload(); await ready(pg);
  const cj = await pg.evaluate(() => { Progress.d.xp = 77; Progress.save(); return { ok: Store.ok, stored: JSON.parse(localStorage.getItem(Store.key)).xp }; });
  check('corrupt save JSON starts fresh and storage stays enabled', cj.ok && cj.stored === 77 && errors.length === 0, { cj, errors });

  // 8. settings opened from the pause menu during a run, then resume
  await pg.click('#splash').catch(() => { });
  await pg.evaluate(() => { Progress.reset(); Settings.init(null); UI.saveSettings(); Modes.start(TrainingMode(), 'jojo', { diff: 'normal' }); Game.pause(true); });
  await pg.waitForTimeout(200);
  await pg.locator('.panel.pause button', { hasText: /^Settings$/ }).first().evaluate(e => e.click());
  check('settings open from the pause menu', (await pg.locator('.keys .krow').count()) > 0 && errors.length === 0, errors);
  const top = await pg.evaluate(() => { const b = document.querySelector('.phead button'); b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b; });
  check('Back button is visible and clickable in the in-game settings', top);
  await pg.locator('.phead button', { hasText: 'Back' }).first().evaluate(e => e.click());
  check('back returns to the pause menu', (await pg.locator('button', { hasText: /^Resume$/ }).count()) > 0);

  await pg.evaluate(() => { Progress.reset(); Settings.init(null); UI.saveSettings(); });
  const failed = results.filter(r => !r.ok); console.log(results.length - failed.length + '/' + results.length + ' settings checks passed');
  await b.close(); process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
