// v1.3 regression tests for the bugs listed in KNOWN_ISSUES.md (B1–B5) and later fixes.
// node tests/fixes.js
const { chromium } = require('./browser'); const path = require('path'); // DB_BROWSER picks the engine
const url = 'file://' + path.resolve(process.argv[2] || path.join(__dirname, '..', 'index.html'));
const ready = pg => pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
const results = []; const check = (name, ok, info) => { results.push({ name, ok: !!ok }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }); const pg = await ctx.newPage();
  const errors = []; pg.on('pageerror', e => errors.push(String(e)));
  const canvasWarn = []; pg.on('console', m => { if (/willReadFrequently|readback/i.test(m.text())) canvasWarn.push(m.text().slice(0, 120)); });
  await pg.goto(url); await ready(pg);
  await pg.evaluate(() => { Progress.reset(); Settings.init(null); UI.saveSettings(); });
  await pg.click('#splash').catch(() => { });

  // generator canvases are created with willReadFrequently (Chrome warned about repeated getImageData readbacks; loads faster)
  await pg.evaluate(() => { Main.loop = () => { }; Modes.start(TrainingMode(), 'kusuna', { diff: 'normal' }); Game.uiOpen = false; for (let i = 0; i < 30; i++) Main.frame(1 / 60); Game.active = false; });
  await pg.waitForTimeout(200);
  check('no Canvas2D readback warning while loading and playing', canvasWarn.length === 0, { warnings: canvasWarn.length, first: canvasWarn[0] });

  // ---- B1: dying in Survival is a death, not a win; full XP kept; neutral results style ----
  await pg.evaluate(() => { Main.loop = () => { }; Modes.start(SurvivalMode(), 'jojo', {}); Game.uiOpen = false; });
  const before = await pg.evaluate(() => ({ deaths: Progress.d.stats.deaths, wins: (Progress.d.mastery.jojo || {}).wins || 0 }));
  await pg.evaluate(() => { Game.run.xp = 100; Game.mode.wave = 4; Game.player.dead = true; Game.mode.onPlayerDeath(); });
  await pg.waitForSelector('.panel.results', { timeout: 5000 });
  const after = await pg.evaluate(() => ({ deaths: Progress.d.stats.deaths, wins: (Progress.d.mastery.jojo || {}).wins || 0, cls: document.querySelector('.panel.results').className, btn: [...document.querySelectorAll('.panel.results button')].map(x => x.textContent), xp: [...document.querySelectorAll('.panel.results td')].map(x => x.textContent) }));
  check('B1 Survival death adds a death', after.deaths === before.deaths + 1, { before, after: after.deaths });
  check('B1 Survival death is not a mastery win', after.wins === before.wins, after.wins);
  check('B1 results use the neutral "scored" style and offer Play Again', /scored/.test(after.cls) && !/\bwin\b|\blose\b/.test(after.cls) && after.btn.includes('Play Again'), after);
  const xpRow = after.xp[after.xp.indexOf('XP earned') + 1];
  check('B1 Survival keeps full XP (100 run + 4×25 bonus)', xpRow === '+200', xpRow);

  // ---- B2: touch players see button names, not keyboard keys ----
  const lbl = await pg.evaluate(() => {
    const o = { kb: { domain: actLabel('domain'), panel: actLabel('panel') } };
    Settings.s.touchUi = 'on';
    o.touch = { domain: actLabel('domain'), panel: actLabel('panel'), guard: actLabel('guard') };
    Modes.start(TrainingMode(), 'jojo', {}); Game.uiOpen = false; o.objTouch = typeof Game.objective === 'function' ? Game.objective() : Game.objective;
    Settings.s.touchUi = 'off'; o.objKb = typeof Game.objective === 'function' ? Game.objective() : Game.objective;
    Game.active = false; return o;
  });
  check('B2 keyboard labels unchanged', lbl.kb.domain === 'F' && lbl.kb.panel === 'TAB', lbl.kb);
  check('B2 touch labels name the on-screen buttons', lbl.touch.domain === 'DOMAIN' && lbl.touch.panel === '☰' && lbl.touch.guard === 'GRD', lbl.touch);
  check('B2 Training objective follows the input method', /tap \[☰\]/.test(lbl.objTouch) && /press \[TAB\]/.test(lbl.objKb), lbl);

  // ---- B4: Esc released right after a capture "glitch" still pauses; a stray Esc keyup otherwise doesn't ----
  const b4 = await pg.evaluate(() => {
    Modes.start(TrainingMode(), 'jojo', {}); Game.uiOpen = false; Game.paused = false; Input.locked = false;
    const up = () => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Escape', key: 'Escape' }));
    Input.graceLossAt = -1e9; up(); const stray = Game.paused;
    Input.graceLossAt = performance.now(); up(); const afterGrace = Game.paused;
    Game.active = false; return { stray, afterGrace };
  });
  check('B4 Esc keyup after a grace-period capture loss pauses', b4.afterGrace === true, b4);
  check('B4 a stray Esc keyup does not pause', b4.stray === false, b4);

  // ---- B5: dash / dodge / domain pressed a moment too early are buffered, not dropped ----
  const b5 = await pg.evaluate(() => {
    Modes.start(TrainingMode(), 'jojo', {}); const G = Game; G.uiOpen = false; G.paused = false; const p = G.player;
    for (const a of G.actors) if (a !== p && a.kind !== 'prop') { a.dead = true; a.removeMe = true; }
    const step = n => { for (let i = 0; i < n; i++) { G.paused = false; Main.update(1 / 60); Input.endFrame(); } };
    const o = {};
    // dash pressed during a dodge fires when the dodge ends
    step(5); p.cd.dodge = 0; p.dashCharges = p.dashMax; Input.vpressed.add('dodge'); step(1); o.dodging = p.dodgeT > 0;
    step(6); const ch = p.dashCharges; Input.vpressed.add('dash'); step(1); o.notYet = p.dashCharges === ch;
    step(20); o.dashFired = p.dashCharges === ch - 1;
    // dodge pressed just before its cooldown ends fires when ready
    step(60); p.cd.dodge = 0.1; Input.vpressed.add('dodge'); step(1); o.dodgeWait = !(p.dodgeT > 0);
    step(10); o.dodgeFired = p.cd.dodge > 0.5;
    // a stale press is not replayed long afterwards
    step(60); p.cd.dodge = 0.6; Input.vpressed.add('dodge'); step(60); o.staleIgnored = !(p.dodgeT > 0) && !(p.cd.dodge > 0.3);
    // domain pressed during a cast expands once the cast ends
    step(30); G.training.infEnergy = true; p.cd.f = 0; p.casting = { t: 0.15, acc: 0 }; Input.vpressed.add('domain'); step(1); o.domainWait = !p.domain;
    step(20); o.domainFired = !!p.domain || !!G.domainCasting;
    G.active = false; return o;
  });
  check('B5 dash pressed mid-dodge is buffered', b5.dodging && b5.notYet && b5.dashFired, b5);
  check('B5 dodge pressed just before ready is buffered', b5.dodgeWait && b5.dodgeFired, b5);
  check('B5 stale presses are not replayed', b5.staleIgnored, b5);
  check('B5 domain pressed mid-cast expands after the cast', b5.domainWait && b5.domainFired, b5);

  // ---- mouse capture granted after the game paused is released at once (was: Resume/menu clicks swallowed by the capture) ----
  await pg.evaluate(() => { Modes.start(TrainingMode(), 'jojo', {}); Game.uiOpen = false; });
  await pg.mouse.click(640, 360); await pg.waitForTimeout(300);
  await pg.evaluate(() => { Game.pause(true); window.addEventListener('mousedown', () => { const r = Input.canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { }); }, { once: true, capture: true }); }); await pg.waitForTimeout(1300); // browsers refuse a re-capture right after an exit
  await pg.mouse.click(5, 5); await pg.waitForTimeout(400);
  const late = await pg.evaluate(() => ({ captured: !!document.pointerLockElement, paused: Game.paused }));
  check('late mouse capture while paused is released', !late.captured && late.paused, late);
  const rb = await pg.locator('.panel.pause button', { hasText: 'Resume' }).first().boundingBox(); await pg.mouse.click(rb.x + rb.width / 2, rb.y + rb.height / 2); await pg.waitForTimeout(200);
  check('Resume then works with a real click', await pg.evaluate(() => !Game.paused));
  await pg.evaluate(() => { Game.active = false; Input.unlock(); });

  // ---- a refused re-capture after capture already worked is transient: no free-look switch, no "page blocks capture" warning ----
  // (set up explicitly: headless WebKit never grants capture at all)
  const ref = await pg.evaluate(() => {
    const reset = ever => { Input.everLocked = ever; Input.lockFailed = false; Input.freeLook = false; document.querySelectorAll('.notice[data-id="lockwarn"]').forEach(n => n.remove()); };
    const state = () => ({ failed: Input.lockFailed, free: Input.freeLook, warn: !!document.querySelector('.notice[data-id="lockwarn"]') });
    const save = { ever: Input.everLocked, failed: Input.lockFailed, free: Input.freeLook };
    reset(true); Input.lockRefused(); const after = state(); reset(false); Input.lockRefused(); const never = state();
    document.querySelectorAll('.notice[data-id="lockwarn"]').forEach(n => n.remove()); Input.everLocked = save.ever; Input.lockFailed = save.failed; Input.freeLook = save.free;
    return { after, never };
  });
  check('refused re-capture after a successful one stays in mouse-capture mode', !ref.after.failed && !ref.after.free && !ref.after.warn, ref);
  check('a page that never granted capture switches to free-look and warns', ref.never.failed && ref.never.free && ref.never.warn, ref);

  // ---- Tab / Esc close the Training options panel (they used to close it and reopen it / pause the next frame) ----
  await pg.evaluate(() => { Modes.start(TrainingMode(), 'jojo', {}); Game.uiOpen = false; }); await pg.waitForTimeout(300);
  const tabs = {};
  const frames = () => pg.evaluate(() => { for (let i = 0; i < 3; i++) { Main.frame(1 / 60); Input.endFrame(); } }); // the loop is stubbed in this test
  for (const k of ['Tab', 'Escape']) { await pg.keyboard.press('Tab'); await frames(); await pg.waitForTimeout(50); await frames(); tabs[k + 'Open'] = await pg.evaluate(() => Game.uiOpen && !!document.querySelector('.training'));
    await pg.keyboard.press(k); await frames(); await pg.waitForTimeout(50); await frames(); tabs[k + 'Closed'] = await pg.evaluate(() => !Game.uiOpen && !document.querySelector('.training') && !Game.paused); }
  check('Tab and Esc close the Training options panel and stay closed', tabs.TabOpen && tabs.TabClosed && tabs.EscapeOpen && tabs.EscapeClosed, tabs);
  await pg.evaluate(() => { Game.active = false; });

  // generated art is seeded: every texture and sprite is identical on every load (lets optimisations be checked pixel for pixel)
  const artHash = () => pg.evaluate(() => { let h = 0; const seen = new Set(); const mix = t => { if (!t || !t.data || seen.has(t)) return; seen.add(t); for (let i = 0; i < t.data.length; i++) h = (Math.imul(h, 16777619) ^ t.data[i]) | 0; };
    TEX.forEach(mix); for (const k in FLOORTEX) mix(FLOORTEX[k]); for (const k in SPR) { const F = SPR[k].frames; for (const f in F) [].concat(F[f]).forEach(mix); } return { n: seen.size, h }; });
  const art1 = await artHash();
  // run performance summary for test reports (diagnostics on): pause menu and results screen
  const perf = await pg.evaluate(() => {
    Settings.s.showFps = false; Modes.start(SurvivalMode(), 'jojo', {}); Game.uiOpen = false; const r = {};
    r.reset = Main.perf.n === 0; r.none = Main.perfSummary() === null;
    for (let i = 0; i < 200; i++) Main.perfRecord(i < 190 ? 20 : 70);
    Game.paused = true; Main.perfRecord(500); Game.paused = false; Main.perfRecord(5000);
    const s = Main.perfSummary(); r.sum = { frames: s.frames, avg: +s.avgFps.toFixed(1), low: +s.lowFps.toFixed(1), max: s.maxMs, slow: s.slow };
    Game.pause(true); r.pauseOff = !document.querySelector('.panel.pause .perfline');
    Settings.s.showFps = true; UI.show(UI.stack[UI.stack.length - 1], false); r.pauseOn = (document.querySelector('.panel.pause .perfline') || {}).textContent || '';
    Game.pause(false); Game.player.dead = true; Game.mode.onPlayerDeath(); return r; });
  await pg.waitForSelector('.panel.results', { timeout: 5000 });
  perf.results = await pg.evaluate(() => (document.querySelector('.panel.results .perfline') || {}).textContent || '');
  await pg.evaluate(() => { Settings.s.showFps = false; UI.home(); });
  check('perf summary: reset per run, live frames only (paused and >1 s gaps skipped), 1% low and stutters counted',
    perf.reset && perf.none && perf.sum.frames === 200 && perf.sum.avg === 44.4 && perf.sum.low === 14.1 && perf.sum.max === 70 && perf.sum.slow === 10, perf);
  check('perf summary shows on the pause and results screens only with diagnostics on', perf.pauseOff && /44 FPS average/.test(perf.pauseOn) && /1% low 14/.test(perf.results), perf);

  // ---- B3: a corrupt save is kept for recovery and the player is told ----
  await pg.evaluate(() => { localStorage.setItem(Store.key, '{"xp": 12, broken'); localStorage.removeItem(Store.key + '.corrupt'); });
  await pg.reload(); await ready(pg);
  const art2 = await artHash();
  check('generated textures and sprites are identical on every load', art1.n > 300 && art1.n === art2.n && art1.h === art2.h, { art1, art2 });
  const b3 = await pg.evaluate(() => ({ corrupt: Store.corrupt, kept: localStorage.getItem(Store.key + '.corrupt'), xp: Progress.d.xp, ok: Store.ok }));
  check('B3 corrupt save copied to a backup key', b3.corrupt === 'domainBreaker.save.v1.corrupt' && b3.kept === '{"xp": 12, broken', b3);
  check('B3 game starts with a fresh, writable profile', b3.xp === 0 && b3.ok, b3);
  await pg.click('#splash').catch(() => { });
  const note = await pg.waitForSelector('.notice[data-id="corrupt"]', { timeout: 3000 }).then(() => true, () => false);
  check('B3 player is told the save was unreadable', note);
  await pg.evaluate(() => Progress.save());
  check('B3 backup survives the next save', (await pg.evaluate(() => localStorage.getItem(Store.key + '.corrupt'))) === '{"xp": 12, broken');
  await pg.evaluate(() => localStorage.setItem(Store.key, '{"xp": 1 also broken'));
  await pg.reload(); await ready(pg);
  const b3b = await pg.evaluate(() => ({ corrupt: Store.corrupt, first: localStorage.getItem(Store.key + '.corrupt') }));
  check('B3 a second corruption does not overwrite the first backup', /\.corrupt\.\d+$/.test(b3b.corrupt) && b3b.first === '{"xp": 12, broken', b3b);
  await pg.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.includes('.corrupt')) localStorage.removeItem(k); });

  // B9: on touch, the click that ends the splash tap fell through to the title button under it (opened a random menu; flaked the
  // touch test). A mouse click is safe (it goes to the common ancestor of the press and release targets), so this needs a tap
  // (Playwright's Firefox has no touch emulation).
  if (process.env.DB_BROWSER !== 'firefox') {
    const tc = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: !process.env.DB_BROWSER || process.env.DB_BROWSER === 'chromium' }); const tp = await tc.newPage();
    await tp.goto(url); await ready(tp);
    const tb = await tp.evaluate(() => { const b = [...document.querySelectorAll('#ui button')].find(x => /^Training/.test(x.textContent)); b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await tp.touchscreen.tap(tb.x, tb.y); await tp.waitForTimeout(250);
    const b9 = await tp.evaluate(() => ({ stack: UI.stack.length, train: [...document.querySelectorAll('#ui button')].some(x => /^Training/.test(x.textContent)), splash: !!document.querySelector('#splash:not(.out)'), active: Game.active }));
    check('B9 the tap that dismisses the splash does not press the title button under it', !b9.splash && b9.stack === 1 && b9.train && !b9.active, b9);
    await tp.touchscreen.tap(tb.x, tb.y); await tp.waitForTimeout(300);
    check('B9 a quick second tap on the title works', await tp.evaluate(() => UI.stack.length > 1 || Game.active));
    // a long press on the splash (released after 1.2 s) must not fall through either
    await tp.reload(); await ready(tp);
    const tb2 = await tp.evaluate(() => { const b = [...document.querySelectorAll('#ui button')].find(x => /^Training/.test(x.textContent)); b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    if (!process.env.DB_BROWSER || process.env.DB_BROWSER === 'chromium') {
      const cdp = await tc.newCDPSession(tp); const pt = { x: tb2.x, y: tb2.y, id: 1 };
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt] }); await tp.waitForTimeout(1200);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await tp.waitForTimeout(300);
      check('B9 a long press on the splash does not press the title button either', await tp.evaluate(() => UI.stack.length === 1 && !Game.active && [...document.querySelectorAll('#ui button')].some(x => /^Training/.test(x.textContent))));
    }
    await tc.close();
  }

  // v1.3 performance: the run-start warm-up (primeActorShapes + Render.warmDomain) must leave no trace in the game state
  const warm = await pg.evaluate(() => { Main.loop = () => { }; const ids = Game.nextId; Modes.start(TrainingMode(), 'jojo', {}); const p = Game.player;
    return { domains: Game.domains.length, pdomain: p.domain, hp: p.hp === p.maxHp, actorsOk: Game.actors.every(a => a.kind !== 'sorc' || a === p || a.team !== 1 || a.ctrl !== 'sorc' || a.ai), warmed: Render.warmed, idsGrew: Game.nextId - ids, x: Number.isInteger(p.dashCharges) }; });
  check('run-start warm-up leaves no domain, no stray actors and unchanged player values', warm.domains === 0 && warm.pdomain === null && warm.hp && warm.warmed && warm.x, warm);
  // a closed domain's barrier seen from outside is textured (regression: its texture column was never set, so it drew flat)
  const bar = await pg.evaluate(() => { const p = Game.player, f = CHARACTERS.map(c => c.domain).find(f => f && f.type !== 'open' && f.type !== 'transform' && f.r);
    const m = Game.map; p.x = m.w / 2; p.y = m.h / 2; p.a = 0; let best = null;
    for (let a = 0; a < 8 && !best; a++) { p.a = a * Math.PI / 4; const D = Domains.make(Game.player, f); D.caster = { team: 1, dead: false }; D.openT = 1; D.r = 2; D.x = p.x + Math.cos(p.a) * 3.2; D.y = p.y + Math.sin(p.a) * 3.2;
      if (mapSolid(m, D.x | 0, D.y | 0)) continue; Game.domains = [D]; Render.frame(p, 0); Game.domains = [];
      const W = Render.W, H = Render.H, x = W >> 1, seen = new Set(); for (let y = (H * 0.4) | 0; y < (H * 0.6) | 0; y++) seen.add(Render.buf[y * W + x]); best = { colours: seen.size, perp: +Render.zbuf[x].toFixed(2) }; }
    return best; });
  check('closed-domain barrier walls are drawn with their texture', bar && bar.colours > 3 && Math.abs(bar.perp - 1.2) < 0.3, bar);
  // a closed domain's barrier stops a projectile fired in from outside and takes its damage; projectiles keep their shape
  const bp = await pg.evaluate(() => { Modes.start(TrainingMode(), 'jojo', {}); Game.uiOpen = false; const p = Game.player, m = Game.map;
    const ch = CHARACTERS.find(c => c.domain && c.domain.type !== 'open' && c.domain.type !== 'transform' && c.domain.r);
    let cx = 0, cy = 0, ok = false; for (let y = 3; y < m.h - 3 && !ok; y++) for (let x = 3; x < m.w - 3 && !ok; x++) { let clear = true; for (let dx = -ch.domain.r - 3; dx <= 2 && clear; dx++) for (let dy = -1; dy <= 1; dy++) if (mapSolid(m, x + dx, y + dy)) { clear = false; break; } if (clear) { cx = x + 0.5; cy = y + 0.5; ok = true; } }
    if (!ok) return { skipped: 'no open strip' };
    const r = spawnRogue(ch.id, cx, cy, {}); p.x = cx - ch.domain.r - 2.5; p.y = cy; Domains.open(r); const D = r.domain; const hp0 = D.barrierHp;
    const pr = spawnProj({ x: cx - D.r - 1, y: cy, vx: 8, vy: 0, dmg: 25, life: 3, owner: p }); const keys0 = Object.keys(pr).length;
    for (let i = 0; i < 40 && Game.projs.includes(pr); i++) updateProjectiles(1 / 60);
    return { removed: !Game.projs.includes(pr), hpDrop: hp0 - D.barrierHp, stoppedAt: +(cx - pr.x).toFixed(2), r: D.r, addedKeys: Object.keys(pr).length - keys0 }; });
  // presses buffered just before a stun are dropped, not fired seconds later when the stun ends
  const stun = await pg.evaluate(() => { Main.loop = () => { }; Modes.start(TrainingMode(), 'jojo', {}); Game.uiOpen = false; const p = Game.player;
    p.en = p.maxEn; p.adren = 100; p.cd = {}; p.dbuf = 0.35; p.ibuf = { slot: 'q', t: 0.3 }; p.mbuf = { act: 'dash', t: 0.2 }; addStatus(p, 'stun', 1.5);
    for (let i = 0; i < 150; i++) { Game.paused = false; Main.update(1 / 60); } return { stunEnded: !p.st.stun, dbuf: p.dbuf, ibuf: p.ibuf, mbuf: p.mbuf, domains: Game.domains.length, casting: !!p.casting, domainCasting: !!Game.domainCasting }; });
  check('a stun drops buffered domain / technique / dash presses', stun.stunEnded && stun.dbuf === 0 && stun.ibuf === null && stun.mbuf === null && stun.domains === 0 && !stun.domainCasting, stun);
  // a key rebind armed in Settings is cancelled by leaving the screen (regression since v1.2.0: the next key pressed in a run was
  // silently bound and redrawing the closed Settings screen threw "build is not a function", leaving a blank screen)
  const kr = await pg.evaluate(() => { Game.over = true; Game.active = false; UI.home(); UI.settings(); const before = JSON.stringify(Settings.s.keys);
    const btn = [...document.querySelectorAll('.keys button')][0]; btn.click(); const armed = !!Input.rebinding; UI.back();
    const errs = Main.errors.length; Modes.start(TrainingMode(), 'jojo', {}); Game.uiOpen = false;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyK', key: 'k' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyK', key: 'k' }));
    return { armed, after: Input.rebinding, keysUnchanged: JSON.stringify(Settings.s.keys) === before, newErrors: Main.errors.length - errs, ui: document.querySelector('#ui').className }; });
  check('leaving Settings cancels a pending key rebind (no stray binding, no error)', kr.armed && kr.after === null && kr.keysUnchanged && kr.newErrors === 0, kr);
  // B8: Esc during the Survival upgrade picker opened the pause menu over it, which removed the picker; Resume then left the run
  // frozen for good (uiOpen with nothing on screen). Pausing is refused while an in-game overlay is open.
  await pg.evaluate(() => { Main.loop = () => { }; Modes.start(SurvivalMode(), 'jojo', {}); Game.uiOpen = false; UI.upgradePick(Game.mode); });
  await pg.keyboard.press('Escape'); await pg.evaluate(() => { for (let i = 0; i < 3; i++) { Main.frame(1 / 60); Input.endFrame(); } });
  const b8 = await pg.evaluate(() => ({ paused: Game.paused, picker: !!document.querySelector('.overlay .card') }));
  if (b8.picker) await pg.locator('.overlay .card').first().click(); await pg.evaluate(() => { for (let i = 0; i < 3; i++) { Main.frame(1 / 60); Input.endFrame(); } });
  const b8b = await pg.evaluate(() => ({ uiOpen: Game.uiOpen, paused: Game.paused, overlay: !!document.querySelector('.overlay') }));
  check('B8 Esc does not pause over the upgrade picker, and picking resumes the run', !b8.paused && b8.picker && !b8b.uiOpen && !b8b.paused && !b8b.overlay, { b8, b8b });
  // first-visit preset guess (regression since v1.2.0: only 'low' could be returned; other machines got undefined)
  const gp = await pg.evaluate(() => { const set = (c, m) => { Object.defineProperty(navigator, 'hardwareConcurrency', { value: c, configurable: true }); Object.defineProperty(navigator, 'deviceMemory', { value: m, configurable: true }); return Main.guessPreset(); };
    const coarse = Touch.coarse(); const o = { big: set(8, 8), mid: set(4, 4), small: set(2, 8), coarse };
    delete navigator.hardwareConcurrency; delete navigator.deviceMemory; const keep = Settings.s.preset; Settings.applyPreset(undefined); o.unknownKept = Settings.s.preset === keep; return o; });
  check('preset guess returns high / medium / low by hardware, and an unknown preset name changes nothing', gp.small === 'low' && (gp.coarse || (gp.big === 'high' && gp.mid === 'medium')) && gp.unknownKept, gp);
  check('a domain barrier stops projectiles from outside and loses their damage (no properties added to the projectile)', bp.skipped || (bp.removed && bp.hpDrop === 25 && Math.abs(bp.stoppedAt - bp.r) < 0.3 && bp.addedKeys === 0), bp);

  check('no page errors', errors.length === 0, errors);
  await b.close();
  const bad = results.filter(r => !r.ok);
  console.log(bad.length ? bad.length + ' FAILED' : 'ALL ' + results.length + ' FIXES CHECKS PASSED'); process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
