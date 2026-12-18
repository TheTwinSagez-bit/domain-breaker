// Touch play on any engine (DB_BROWSER=chromium | webkit): an emulated phone driven by real Playwright taps for menus and
// buttons, and synthetic touch pointer events for the joystick and look drag (tests/touch.js covers real multi-touch, but
// only on Chromium, through CDP). On WebKit this is the closest CI gets to iOS Safari. Firefox has no touch emulation.
// node tests/touch-engines.js
const { chromium, devices, name } = require('./browser'); const path = require('path');
const url = 'file://' + path.join(__dirname, '..', 'index.html');
const ready = pg => pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
const res = []; const ck = (n, ok, info) => { res.push(!!ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  if (name === 'firefox') { console.log('touch-engines: skipped on Firefox (no touch emulation)'); return; }
  const b = await chromium.launch();
  const dev = devices[name === 'webkit' ? 'iPhone 13' : 'Pixel 7'];
  const W = dev.viewport.height, H = dev.viewport.width;
  const ctx = await b.newContext({ ...dev, viewport: { width: W, height: H } });
  const pg = await ctx.newPage(); const errors = []; pg.on('pageerror', e => errors.push(String(e)));
  await pg.goto(url); await ready(pg);
  const d0 = await pg.evaluate(() => ({ coarse: Touch.coarse(), preset: Settings.s.preset }));
  ck('phone detected as touch (coarse pointer) on the Low preset', d0.coarse && d0.preset === 'low', d0);
  const tapEl = async sel => { const r = await pg.evaluate(s => { const e = typeof s === 'string' ? document.querySelector(s) : null; if (!e) return null; const q = e.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; }, sel); if (r) await pg.touchscreen.tap(r.x, r.y); return !!r; };
  const tapText = async re => { const r = await pg.evaluate(src => { const e = [...document.querySelectorAll('#ui button')].find(x => new RegExp(src).test(x.textContent)); if (!e) return null; e.scrollIntoView({ block: 'center' }); const q = e.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; }, re); if (r) await pg.touchscreen.tap(r.x, r.y); return !!r; };
  await tapEl('#splash'); await wait(500);
  ck('tapping the splash reaches the title menu', await pg.evaluate(() => !document.querySelector('#splash:not(.out)') && UI.stack.length === 1));
  await tapText('^Training'); await wait(300);
  await tapText('^Fight as'); await wait(700);
  const s0 = await pg.evaluate(() => ({ active: Game.active, shown: Touch.shown, locked: Input.locked, x: Game.player && Game.player.x, y: Game.player && Game.player.y, a: Game.player && Game.player.a }));
  ck('menus work by tap and a run starts with the touch controls shown', s0.active && s0.shown && !s0.locked, s0);
  // joystick + look: synthetic touch pointer events on whatever is under the finger (they bubble to the touch layer)
  const ptr = (type, id, x, y) => pg.evaluate(([type, id, x, y]) => { const t = document.elementFromPoint(x, y) || document.body; t.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: id === 1, clientX: x, clientY: y, bubbles: true, cancelable: true })); }, [type, id, x, y]);
  const J = { x: W * 0.18, y: H * 0.7 }, L = { x: W * 0.6, y: H * 0.35 };
  await ptr('pointerdown', 1, J.x, J.y); await ptr('pointerdown', 2, L.x, L.y);
  for (let i = 1; i <= 10; i++) { await ptr('pointermove', 1, J.x, J.y - 60); await ptr('pointermove', 2, L.x + i * 12, L.y); await wait(50); }
  const mid = await pg.evaluate(() => ({ f: Input.tmove.f, x: Game.player.x, y: Game.player.y, a: Game.player.a }));
  await ptr('pointerup', 1, J.x, J.y - 60); await ptr('pointerup', 2, L.x + 120, L.y);
  const moved = Math.hypot(mid.x - s0.x, mid.y - s0.y), turned = Math.abs(Math.atan2(Math.sin(mid.a - s0.a), Math.cos(mid.a - s0.a)));
  ck('joystick moves the player and a drag on the right turns the camera', moved > 0.3 && mid.f > 0.4 && turned > 0.3, { moved: +moved.toFixed(2), turned: +turned.toFixed(2), f: mid.f });
  ck('lifting the fingers stops movement', await pg.evaluate(() => Input.tmove.f === 0 && Input.tmove.s === 0 && Touch.ptr.size === 0));
  // real taps on the on-screen buttons
  await pg.evaluate(() => { Game.player.en = Game.player.maxEn; Game.player.cd.q = 0; });
  await tapEl('.tbtn[data-act="q"]'); await wait(200);
  ck('a real tap on an ability button casts it', await pg.evaluate(() => (Game.player.cd.q || 0) > 0 && !Input.vdown.has('q')));
  await tapEl('.tpause'); await wait(300);
  const pz = await pg.evaluate(() => ({ paused: Game.paused, menu: !!document.querySelector('.panel.pause') }));
  ck('the pause button pauses and shows the menu', pz.paused && pz.menu, pz);
  await tapText('^Resume'); await wait(400);
  ck('Resume by tap returns to touch play', await pg.evaluate(() => !Game.paused && Touch.shown));
  // a swipe and a pinch during play must not scroll or zoom the page
  await ptr('pointerdown', 7, W * 0.6, H * 0.8); for (let i = 1; i < 8; i++) await ptr('pointermove', 7, W * 0.6, H * 0.8 - i * 30); await ptr('pointerup', 7, W * 0.6, H * 0.5);
  const vp = await pg.evaluate(() => ({ scrollX, scrollY, scale: visualViewport ? visualViewport.scale : 1, ta: getComputedStyle(document.body).touchAction }));
  ck('no page scroll or zoom during play', vp.scrollX === 0 && vp.scrollY === 0 && vp.scale === 1 && vp.ta === 'none', vp);
  // portrait and back
  await pg.setViewportSize({ width: H, height: W }); await wait(500);
  const pt = await pg.evaluate(() => { const p = document.querySelector('.tpad').getBoundingClientRect(); return { bottom: p.bottom, right: p.right, H: innerHeight, W: innerWidth, shown: Touch.shown }; });
  ck('portrait: touch buttons stay on screen', pt.shown && pt.bottom <= pt.H + 1 && pt.right <= pt.W + 1, pt);
  await pg.setViewportSize({ width: W, height: H }); await wait(300);
  ck('no page errors', errors.length === 0 && (await pg.evaluate(() => Main.errors.length)) === 0, errors);
  await b.close();
  const ok = res.filter(Boolean).length; console.log(`${ok}/${res.length} touch-engines checks passed (${name})`);
  process.exit(ok === res.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
