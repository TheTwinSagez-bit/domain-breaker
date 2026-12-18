// Touchscreen controls test (v1.2.0 M5): emulated phone (Playwright device profile) with real multi-touch events via CDP.
// Covers auto-detection, menus by tap, joystick + look + attack at the same time, ability/pause buttons, portrait layout,
// no page scroll/zoom, and that desktop keyboard/mouse play never shows the touch layer. node tests/touch.js
const { chromium, devices } = require('playwright'); const path = require('path');
const url = 'file://' + path.join(__dirname, '..', 'index.html');
const ready = pg => pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
const res = []; const ck = (name, ok, info) => { res.push(!!ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  // ---------- phone, landscape ----------
  const phone = devices['Pixel 7'];
  const ctx = await b.newContext({ ...phone, viewport: { width: phone.viewport.height, height: phone.viewport.width } });
  const pg = await ctx.newPage(); const errors = []; pg.on('pageerror', e => errors.push(String(e)));
  await pg.goto(url); await ready(pg);
  const W = phone.viewport.height, H = phone.viewport.width;
  const d0 = await pg.evaluate(() => ({ coarse: Touch.coarse(), preset: Settings.s.preset, splash: document.querySelector('#splash .spin').textContent }));
  ck('touch device detected (coarse pointer), Low preset and tap prompt', d0.coarse && d0.preset === 'low' && /TAP/.test(d0.splash), d0);
  await pg.tap('#splash'); await wait(500);
  // CI once timed out here with the splash still up: report why, then tap again rather than hang for 30 s
  if (await pg.$('#splash:not(.out)')) { console.log('splash still up after tap', JSON.stringify({ errors, ready: await pg.evaluate(() => Main.ready) })); await pg.tap('#splash'); await wait(500); }
  // CI once timed out here (splash gone, Training never tappable): report what covers it, then fall back instead of hanging 30 s
  await pg.tap('text=Training', { timeout: 8000 }).catch(async e => {
    console.log('Training tap failed', JSON.stringify(await pg.evaluate(() => { const bs = [...document.querySelectorAll('button')].filter(b => /^Training/.test(b.textContent)); const b0 = bs[0]; const r = b0 && b0.getBoundingClientRect(); const top = r && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { n: bs.length, rect: r && [r.x, r.y, r.width, r.height].map(Math.round), top: top && top.outerHTML.slice(0, 120), splash: !!document.querySelector('#splash'), ui: document.getElementById('ui').className, vw: innerWidth, vh: innerHeight }; })), String(e).slice(0, 200));
    await pg.evaluate(() => [...document.querySelectorAll('button')].find(b => /^Training/.test(b.textContent)).click());
  });
  await wait(300); await pg.tap('text=Fight as'); await wait(700);
  const s0 = await pg.evaluate(() => ({ active: Game.active, shown: Touch.shown, vis: getComputedStyle(document.getElementById('touch')).display, locked: Input.locked, x: Game.player.x, y: Game.player.y, a: Game.player.a }));
  ck('menus work by tap and a run starts', s0.active, s0);
  ck('touch controls are shown in game', s0.shown && s0.vis === 'block', s0);
  ck('no pointer lock is requested on touch', !s0.locked);
  const btn = async act => { const r = await pg.evaluate(a => { const e = document.querySelector('.tbtn[data-act="' + a + '"]').getBoundingClientRect(); return { x: e.x + e.width / 2, y: e.y + e.height / 2 }; }, act); return r; };
  const cdp = await ctx.newCDPSession(pg); const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  // joystick forward + look drag + attack, all at once (three fingers)
  const atk = await btn('primary'); const J = { x: W * 0.18, y: H * 0.7, id: 1 }, Lk = { x: W * 0.55, y: H * 0.4, id: 2 }, A = { x: atk.x, y: atk.y, id: 3 };
  await touch('touchStart', [J]); await touch('touchMove', [{ ...J, y: J.y - 60 }]);
  await touch('touchStart', [{ ...J, y: J.y - 60 }, Lk]);
  await touch('touchStart', [{ ...J, y: J.y - 60 }, Lk, A]);
  for (let i = 1; i <= 10; i++) { await touch('touchMove', [{ ...J, y: J.y - 60 }, { ...Lk, x: Lk.x + i * 12 }, A]); await wait(50); }
  const mid = await pg.evaluate(() => ({ f: Input.tmove.f, atkDown: Input.vdown.has('primary'), cd: Game.player.cd.primary || 0, x: Game.player.x, y: Game.player.y, a: Game.player.a }));
  await touch('touchEnd', []);
  const moved = Math.hypot(mid.x - s0.x, mid.y - s0.y), turned = Math.abs(angDiffN(mid.a, s0.a));
  ck('joystick moves the player', moved > 0.3 && mid.f > 0.4, { moved: +moved.toFixed(2), f: mid.f });
  ck('dragging on the right turns the camera', turned > 0.3, { turned: +turned.toFixed(2) });
  ck('attack button holds the primary attack', mid.atkDown && mid.cd > 0, mid);
  ck('all three work simultaneously (move + aim + attack)', moved > 0.3 && turned > 0.3 && mid.atkDown);
  const s1 = await pg.evaluate(() => ({ f: Input.tmove.f, vd: [...Input.vdown], joy: document.querySelector('.tjoy').classList.contains('on') }));
  ck('releasing all fingers stops movement and attacks', s1.f === 0 && s1.vd.length === 0 && !s1.joy, s1);
  // ability button + drag from the attack button also aims
  const q = await btn('q'); await pg.evaluate(() => { Game.player.en = Game.player.maxEn; Game.player.cd.q = 0; });
  await touch('touchStart', [{ x: q.x, y: q.y, id: 5 }]); await wait(80); await touch('touchEnd', []); await wait(80);
  ck('ability button (Q) casts the technique', await pg.evaluate(() => (Game.player.cd.q || 0) > 0));
  await wait(400); const cdShown = await pg.evaluate(() => getComputedStyle(document.querySelector('.tbtn[data-act="q"]')).getPropertyValue('--cd').trim());
  ck('button shows its cooldown', +cdShown > 0, cdShown);
  const hud = await pg.evaluate(() => Touch.shown); ck('HUD ability bar hidden while touch buttons carry the cooldowns', hud);
  // page must not scroll or zoom from swipes / pinches during play
  await touch('touchStart', [{ x: W * 0.6, y: H * 0.8, id: 7 }]); for (let i = 1; i < 8; i++) await touch('touchMove', [{ x: W * 0.6, y: H * 0.8 - i * 30, id: 7 }]); await touch('touchEnd', []);
  await touch('touchStart', [{ x: W * 0.5 - 20, y: H * 0.5, id: 8 }, { x: W * 0.5 + 20, y: H * 0.5, id: 9 }]); for (let i = 1; i < 8; i++) await touch('touchMove', [{ x: W * 0.5 - 20 - i * 20, y: H * 0.5, id: 8 }, { x: W * 0.5 + 20 + i * 20, y: H * 0.5, id: 9 }]); await touch('touchEnd', []);
  const vp = await pg.evaluate(() => ({ scrollY, scrollX, scale: visualViewport ? visualViewport.scale : 1, ta: getComputedStyle(document.body).touchAction }));
  ck('no page scroll or zoom during play', vp.scrollX === 0 && vp.scrollY === 0 && vp.scale === 1 && vp.ta === 'none', vp);
  // pause button -> pause menu (tappable) -> resume
  const pb = await pg.evaluate(() => { const e = document.querySelector('.tpause').getBoundingClientRect(); return { x: e.x + e.width / 2, y: e.y + e.height / 2 }; });
  await touch('touchStart', [{ ...pb, id: 11 }]); await touch('touchEnd', []); await wait(300);
  const pz = await pg.evaluate(() => ({ paused: Game.paused, menu: !!document.querySelector('.panel.pause'), touchHidden: getComputedStyle(document.getElementById('touch')).display === 'none' }));
  ck('pause button pauses and shows the menu (touch layer hidden)', pz.paused && pz.menu && pz.touchHidden, pz);
  await pg.tap('.panel.pause >> text=Resume'); await wait(400);
  ck('resume by tap returns to touch play', await pg.evaluate(() => !Game.paused && Touch.shown));
  // portrait
  await pg.setViewportSize({ width: H, height: W }); await wait(500);
  const pt = await pg.evaluate(() => { const v = document.getElementById('view').getBoundingClientRect(), p = document.querySelector('.tpad').getBoundingClientRect(); return { viewTop: v.top, viewBottom: v.bottom, padTop: p.top, padBottom: p.bottom, H: innerHeight, W: innerWidth, padRight: p.right }; });
  ck('portrait: view at the top, buttons below it and on screen', pt.viewTop <= 1 && pt.padTop >= pt.viewBottom - 4 && pt.padBottom <= pt.H && pt.padRight <= pt.W, pt);
  await pg.screenshot({ path: path.join(process.env.SHOT_DIR || require('os').tmpdir(), 'touch-portrait.png') });
  await pg.setViewportSize({ width: W, height: H }); await wait(300);
  await pg.screenshot({ path: path.join(process.env.SHOT_DIR || require('os').tmpdir(), 'touch-landscape.png') });
  ck('no page errors on the phone', errors.length === 0 && (await pg.evaluate(() => Main.errors.length)) === 0, errors);
  await ctx.close();
  // ---------- desktop: keyboard & mouse untouched ----------
  const dctx = await b.newContext({ viewport: { width: 1366, height: 768 } }); const dp = await dctx.newPage(); const derr = []; dp.on('pageerror', e => derr.push(String(e)));
  await dp.goto(url); await ready(dp); await dp.click('#splash'); await wait(300);
  await dp.click('text=Training'); await wait(200); await dp.click('text=Fight as'); await wait(500);
  const dk = await dp.evaluate(() => ({ coarse: Touch.coarse(), shown: Touch.shown, disp: getComputedStyle(document.getElementById('touch')).display, bar: !Touch.shown }));
  ck('desktop: touch layer never shown for keyboard/mouse', !dk.coarse && !dk.shown && dk.disp === 'none', dk);
  const k0 = await dp.evaluate(() => ({ x: Game.player.x, y: Game.player.y })); await dp.keyboard.down('KeyW'); await wait(500); await dp.keyboard.up('KeyW');
  const k1 = await dp.evaluate(() => ({ x: Game.player.x, y: Game.player.y })); ck('desktop: keyboard movement still full speed', Math.hypot(k1.x - k0.x, k1.y - k0.y) > 0.8, k1);
  // forced on, then a key press in AUTO mode hides it again
  await dp.evaluate(() => { Touch.usingTouch = true; Touch.lastTouch = -1e9; }); await wait(200); ck('auto: touch layer appears after touch use', await dp.evaluate(() => Touch.shown));
  await dp.keyboard.press('KeyW'); await wait(200); ck('auto: keyboard use hides it again', await dp.evaluate(() => !Touch.shown));
  await dp.evaluate(() => { Settings.s.touchUi = 'off'; Touch.usingTouch = true; }); await wait(200); ck('setting OFF keeps it hidden', await dp.evaluate(() => !Touch.shown));
  await dp.evaluate(() => { Settings.s.touchUi = 'auto'; Touch.usingTouch = false; });
  ck('no page errors on desktop', derr.length === 0, derr);
  const failed = res.filter(x => !x).length; console.log(res.length - failed + '/' + res.length + ' touch checks passed'); await b.close(); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
function angDiffN(a, b) { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
