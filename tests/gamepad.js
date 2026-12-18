// v1.3 controller support with a mocked navigator.getGamepads(): menus (D-pad focus, A select, B back), movement, look,
// every action, pause/resume with MENU, button labels in the HUD, rebinding and persistence, handing control back to the keyboard.
// node tests/gamepad.js
const { chromium } = require('./browser'); const path = require('path'); // DB_BROWSER picks the engine
const url = 'file://' + path.resolve(process.argv[2] || path.join(__dirname, '..', 'index.html'));
const ready = pg => pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
const results = []; const check = (name, ok, info) => { results.push({ name, ok: !!ok }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }); const pg = await ctx.newPage();
  const errors = []; pg.on('pageerror', e => errors.push(String(e)));
  // a fake standard-mapping controller the test drives through window.__pad
  await pg.addInitScript(() => {
    const pad = { id: 'Test Controller (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), timestamp: 0 };
    window.__pad = pad; window.__padOn = false;
    window.__calls = 0; Object.defineProperty(navigator, 'getGamepads', { value: () => (window.__calls++, window.__padOn ? [pad, null, null, null] : [null, null, null, null]), configurable: true });
    window.__press = (i, v = true) => { pad.buttons[i] = { pressed: v, value: v ? 1 : 0 }; pad.timestamp++; };
  });
  await pg.goto(url); await ready(pg);
  await pg.evaluate(() => { Progress.reset(); Settings.init(null); UI.saveSettings(); });
  const tap = async (i, hold = 120) => { await pg.evaluate(i => window.__press(i, true), i); await wait(hold); await pg.evaluate(i => window.__press(i, false), i); await wait(120); };
  await pg.click('#splash').catch(() => { }); await wait(500);

  // ---- nothing happens until a controller is used ----
  check('no controller: Pad inactive, keyboard/mouse labels', await pg.evaluate(() => !Pad.active && actLabel('domain') === 'F'));
  check('the Gamepad API is not polled before a controller connects', await pg.evaluate(() => window.__calls === 0), await pg.evaluate(() => window.__calls));
  await pg.evaluate(() => { window.__padOn = true; window.dispatchEvent(new Event('gamepadconnected')); });

  // ---- menus: D-pad moves focus, A selects, B goes back ----
  await tap(13); // D-pad down: first press focuses a button
  const f1 = await pg.evaluate(() => ({ active: Pad.active, focused: document.activeElement && document.activeElement.textContent }));
  check('controller use activates Pad and focuses a menu button', f1.active && !!f1.focused, f1);
  let found = false; for (let k = 0; k < 12 && !found; k++) { const t = await pg.evaluate(() => document.activeElement && document.activeElement.textContent); if (/^Training/.test(t || '')) found = true; else await tap(13, 60); }
  check('D-pad down walks the menu to Training', found);
  await tap(0); await wait(300);
  const sel = await pg.evaluate(() => ({ h2: [...document.querySelectorAll('.panel h2')].map(h => h.textContent), stack: UI.stack.length }));
  check('A selects the focused button (character select opens)', sel.stack > 1, sel);
  await tap(1); await wait(300);
  check('B goes back to the previous menu', await pg.evaluate(n => UI.stack.length < n, sel.stack));

  // ---- in game ----
  await pg.evaluate(() => { Modes.start(TrainingMode(), 'jojo', {}); Game.uiOpen = false; for (const a of Game.actors) if (a !== Game.player && a.kind !== 'prop') { a.dead = true; a.removeMe = true; } });
  await wait(300);
  const g0 = await pg.evaluate(() => ({ x: Game.player.x, y: Game.player.y, a: Game.player.a, locked: Input.locked, hint: (document.getElementById('clickhint') || {}).textContent }));
  check('controller play never asks for mouse capture and shows stick hints', !g0.locked && /Left stick/.test(g0.hint || ''), g0);
  await pg.evaluate(() => { __pad.axes[1] = -1; }); await wait(600); await pg.evaluate(() => { __pad.axes[1] = 0; }); await wait(100);
  const g1 = await pg.evaluate(() => ({ x: Game.player.x, y: Game.player.y }));
  const moved = Math.hypot(g1.x - g0.x, g1.y - g0.y);
  check('left stick moves the player', moved > 1, { moved });
  await pg.evaluate(() => { __pad.axes[1] = -0.1; __pad.axes[0] = 0.1; }); await wait(300); const g2 = await pg.evaluate(() => ({ x: Game.player.x, y: Game.player.y, f: Input.pmove.f }));
  check('stick dead zone ignores small drift', Math.hypot(g2.x - g1.x, g2.y - g1.y) < 0.05 && g2.f === 0, g2);
  await pg.evaluate(() => { __pad.axes[0] = 0; __pad.axes[1] = 0; __pad.axes[2] = 1; }); await wait(400); await pg.evaluate(() => { __pad.axes[2] = 0; });
  const turned = await pg.evaluate(a0 => Math.abs(angDiff(Game.player.a, a0)), g0.a);
  check('right stick turns the view', turned > 0.3, { turned });
  // actions
  const act = async (i, test) => { await pg.evaluate(() => { const p = Game.player; p.cd = {}; p.en = p.maxEn; p.dashCharges = p.dashMax; p.casting = null; p.dashT = 0; p.dodgeT = 0; }); await wait(150); await pg.evaluate(i => __press(i, true), i); await wait(90); const r = await pg.evaluate(test); await pg.evaluate(i => __press(i, false), i); await wait(250); return r; };
  check('RT = primary attack', await act(7, () => Game.player.cd.primary !== undefined));
  check('A = dash', await act(0, () => Game.player.dashCharges < Game.player.dashMax));
  check('B = dodge', await act(1, () => (Game.player.cd.dodge || 0) > 0));
  check('LB held = guard', await act(4, () => Game.player.guard.on));
  check('RB = Special 1 (Q)', await act(5, () => (Game.player.cd.q || 0) > 0 || !!Game.player.casting));
  check('X = Special 2 (E)', await act(2, () => (Game.player.cd.e || 0) > 0 || !!Game.player.casting));
  check('buttons are released when let go (no stuck guard)', await pg.evaluate(() => !Input.vdown.has('guard') && !Game.player.guard.on));
  // labels
  const lbl = await pg.evaluate(() => ({ dom: actLabel('domain'), q: actLabel('q'), panel: actLabel('panel'), obj: typeof Game.objective === 'function' ? Game.objective() : Game.objective }));
  check('HUD/prompt labels name controller buttons', lbl.dom === 'Y' && lbl.q === 'RB' && lbl.panel === 'VIEW' && /\[VIEW\]/.test(lbl.obj), lbl);
  // pause / resume
  await tap(9); await wait(150);
  check('MENU pauses', await pg.evaluate(() => Game.paused && !!document.querySelector('.panel.pause')));
  check('the pause menu gets controller focus after a D-pad press', await (async () => { await tap(13); return pg.evaluate(() => !!document.activeElement && document.activeElement.tagName === 'BUTTON'); })());
  await tap(9); await wait(200);
  check('MENU resumes', await pg.evaluate(() => !Game.paused && Game.active));
  // VIEW opens the training panel, B / VIEW closes it
  await tap(8); await wait(200); const tp = await pg.evaluate(() => Game.uiOpen && !!document.querySelector('.training'));
  await tap(8); await wait(200); const tc = await pg.evaluate(() => !Game.uiOpen && !document.querySelector('.training'));
  check('VIEW opens and closes the Training options', tp && tc, { tp, tc });

  // ---- rebinding from Settings ----
  await pg.evaluate(() => { Game.pause(true); }); await wait(150);
  await pg.locator('.panel.pause button', { hasText: /^Settings$/ }).first().evaluate(e => e.click()); await wait(200);
  const row = pg.locator('.padkeys .krow', { hasText: /^Dash/ }).first();
  await row.locator('button').evaluate(e => e.click()); await wait(100);
  await tap(9); // MENU is Pause: refused
  const refused = await pg.evaluate(() => ({ dash: Pad.binds('dash'), txt: [...document.querySelectorAll('.padkeys .krow')].find(r => r.textContent.startsWith('Dash')).querySelector('button').textContent }));
  check('rebinding cannot take the only Pause button', refused.dash[0] === 0 && /Pause/.test(refused.txt), refused);
  await tap(3); await wait(200); // Y
  const rb = await pg.evaluate(() => ({ dash: Pad.binds('dash'), domain: Pad.binds('domain'), saved: JSON.parse(JSON.stringify(Settings.s.padKeys)) }));
  check('rebinding Dash to Y moves Y off Domain', rb.dash[0] === 3 && !rb.domain.includes(3), rb);
  await pg.reload(); await ready(pg);
  const kept = await pg.evaluate(() => ({ dash: Pad.binds('dash'), domain: Pad.binds('domain') }));
  check('controller bindings persist across a reload', kept.dash[0] === 3 && !kept.domain.includes(3), kept);
  await pg.evaluate(() => { Settings.s.padKeys = null; UI.saveSettings(); });
  check('reset restores the default layout', await pg.evaluate(() => Pad.binds('dash')[0] === 0 && Pad.binds('domain')[0] === 3));
  check('junk saved bindings are sanitised', await pg.evaluate(() => { const r = Settings.sanitizePad({ dash: [99, 'x', 2], bogus: [1], q: 'RB' }); return JSON.stringify(r) === JSON.stringify({ dash: [2] }); }));

  // ---- review fixes: a held MENU must not resume the game it just paused; leaving Settings cancels a pending rebind ----
  await pg.click('#splash').catch(() => { }); await wait(300);
  const held = await pg.evaluate(() => { window.__padOn = true; window.dispatchEvent(new Event('gamepadconnected')); Main.loop = () => { };
    Modes.start(TrainingMode(), 'jojo', {}); Game.uiOpen = false; Game.paused = false; Pad.active = true; Pad.prev = [];
    const pad = window.__pad; pad.axes[1] = -1; window.__press(9, true); // walking forward, MENU pressed
    Pad.update(1 / 60); const o = { pausedAfterPress: Game.paused };
    for (let i = 0; i < 5; i++) Pad.update(1 / 60); o.stillPausedWhileHeld = Game.paused;
    window.__press(9, false); pad.axes[1] = 0; Pad.update(1 / 60); o.stillPausedAfterRelease = Game.paused;
    window.__press(9, true); Pad.update(1 / 60); window.__press(9, false); Pad.update(1 / 60); o.resumedOnSecondPress = !Game.paused; return o; });
  check('holding MENU (while moving) pauses once and does not resume on the next frame', held.pausedAfterPress && held.stillPausedWhileHeld && held.stillPausedAfterRelease && held.resumedOnSecondPress, held);
  const rbc = await pg.evaluate(() => { Game.over = true; Game.active = false; UI.home(); UI.settings(); const btn = [...document.querySelectorAll('.padkeys button')][0]; btn.click();
    const armed = !!Pad.rebinding; UI.back(); return { armed, afterBack: Pad.rebinding }; });
  check('leaving Settings cancels a pending controller rebind', rbc.armed && rbc.afterBack === null, rbc);

  // ---- the keyboard takes over again ----
  await pg.click('#splash').catch(() => { });
  await pg.evaluate(() => { window.__padOn = true; Pad.active = true; }); await pg.keyboard.press('KeyW');
  check('a key press hands control back to keyboard & mouse', await pg.evaluate(() => !Pad.active && actLabel('domain') === 'F'));
  await pg.evaluate(() => { window.__padOn = false; window.dispatchEvent(new Event('gamepaddisconnected')); });

  check('no page errors', errors.length === 0, errors);
  await b.close();
  const bad = results.filter(x => !x.ok);
  console.log(bad.length ? bad.length + ' FAILED' : 'ALL ' + results.length + ' GAMEPAD CHECKS PASSED'); process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
