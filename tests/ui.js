// Interface regression test (v1.2.0 M4): quit/restart confirmation keeps the run, Esc in pause sub-menus,
// in-game notice placement and dismissal. node tests/ui.js
const { chromium } = require('./browser'); const path = require('path'); // DB_BROWSER picks the engine const path = require('path');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errors = []; pg.on('pageerror', e => errors.push(String(e)));
  await pg.goto('file://' + path.join(__dirname, '..', 'index.html')); await pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
  const out = []; const ck = (name, ok, info) => { out.push(!!ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };
  const btn = (scope, text) => pg.locator(scope + ' button', { hasText: text }).first().evaluate(e => e.click());
  await pg.click('#splash');
  await pg.evaluate(() => { const op = Game.pause; window.__pauses = []; Game.pause = function (v) { if (v) window.__pauses.push((new Error().stack || '').split('\n').slice(2, 5).join(' | ')); return op.call(this, v); }; });
  await pg.evaluate(() => { Progress.reset(); Modes.start(SurvivalMode(), 'jojo', {}); });
  await pg.waitForTimeout(1500);
  const st0 = await pg.evaluate(() => { Game.pause(true); return { t: Game.run.time, x: Game.player.x, hp: Game.player.hp, kills: Game.kills }; });
  await pg.waitForTimeout(200);
  // Quit -> confirm -> Cancel returns to pause, run intact
  await btn('.panel.pause', 'Quit to Menu');
  ck('quit asks for confirmation', await pg.locator('.panel.confirm h2', { hasText: 'Quit this run?' }).count() === 1);
  await btn('.panel.confirm', 'Cancel');
  const st1 = await pg.evaluate(() => ({ t: Game.run.time, x: Game.player.x, hp: Game.player.hp, kills: Game.kills, active: Game.active, paused: Game.paused, over: Game.over, pausePanel: !!document.querySelector('.panel.pause:not(.confirm)') }));
  ck('cancel returns to the paused run with nothing lost', st1.active && st1.paused && !st1.over && st1.pausePanel && st1.t === st0.t && st1.x === st0.x && st1.hp === st0.hp, st1);
  // Esc on the confirmation also cancels
  await btn('.panel.pause', 'Quit to Menu'); await pg.keyboard.press('Escape');
  ck('Esc on the confirmation returns to the pause menu', await pg.evaluate(() => !!document.querySelector('.panel.pause:not(.confirm)') && Game.active && Game.paused));
  // Esc in pause > Settings returns to pause
  await btn('.panel.pause', /^Settings$/); await pg.keyboard.press('Escape');
  ck('Esc in pause > Settings returns to the pause menu', await pg.evaluate(() => !!document.querySelector('.panel.pause:not(.confirm)')));
  // Resume works after all that
  const rb = await pg.locator('.panel.pause button', { hasText: 'Resume' }).first().boundingBox(); await pg.mouse.click(rb.x + rb.width / 2, rb.y + rb.height / 2); await pg.waitForTimeout(1000);
  const rs = await pg.evaluate(t => ({ active: Game.active, paused: Game.paused, t: Game.run.time, t0: t, panel: !!document.querySelector('.panel.pause'), pauseCalls: window.__pauses.slice(-2) }), st0.t);
  ck('resume continues the same run', rs.active && !rs.paused && rs.t > rs.t0, rs);
  // Restart confirmation
  await pg.evaluate(() => Game.pause(true)); await pg.waitForTimeout(100);
  await btn('.panel.pause', /^Restart$/);
  ck('restart asks for confirmation', await pg.locator('.panel.confirm h2', { hasText: 'Restart this run?' }).count() === 1);
  await btn('.panel.confirm', 'Cancel'); ck('cancel restart keeps the run', await pg.evaluate(t => Game.active && Game.paused && Game.run.time >= t, st0.t));
  // Quit confirmed -> title menu
  await btn('.panel.pause', 'Quit to Menu'); await btn('.panel.confirm', /^Quit to Menu$/); await pg.waitForTimeout(300);
  ck('confirmed quit goes to the main menu', await pg.evaluate(() => !Game.active && !!document.querySelector('.tmenu')));
  // notices: placement in game, ✕ closes, "Don't show again" persists
  await pg.evaluate(() => { Modes.start(TrainingMode(), 'jojo', {}); UI.lockBlocked(); });
  await pg.waitForTimeout(400);
  const r = await pg.evaluate(() => { const n = document.querySelector('.notice[data-id="lockwarn"]'); const b = n.getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, W: innerWidth, H: innerHeight }; });
  ck('capture notice sits top-left, clear of score/timer/minimap and the HUD bars', r.right < r.W * 0.35 && r.top > r.H * 0.08 && r.bottom < r.H * 0.7, r);
  await pg.evaluate(() => [...document.querySelectorAll('.notice[data-id="lockwarn"] button')].find(b => b.textContent === '✕').click()); await pg.waitForTimeout(500);
  ck('✕ closes the notice', await pg.waitForFunction(() => !document.querySelector('.notice[data-id="lockwarn"]:not(.out)'), null, { timeout: 3000 }).then(() => true, () => false));
  await pg.evaluate(() => UI.lockBlocked()); await pg.evaluate(() => [...document.querySelectorAll('.notice[data-id="lockwarn"] button')].find(b => /show again/.test(b.textContent)).click()); await pg.waitForTimeout(500);
  await pg.reload(); await pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready);
  ck('"Don\'t show again" is remembered across sessions', await pg.evaluate(() => { UI.lockBlocked(); return !document.querySelector('.notice[data-id="lockwarn"]'); }));
  ck('no page errors', errors.length === 0, errors);
  await pg.evaluate(() => Progress.reset());
  const failed = out.filter(x => !x).length; console.log(out.length - failed + '/' + out.length + ' UI checks passed'); await b.close(); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
