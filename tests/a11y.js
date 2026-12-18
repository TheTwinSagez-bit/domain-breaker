// v1.3 accessibility settings: screen-flash intensity, HUD text size, patterned hazard floors, "Reduce flashing & motion".
// node tests/a11y.js
const { chromium } = require('./browser'); const path = require('path'); // DB_BROWSER picks the engine
const url = 'file://' + path.resolve(process.argv[2] || path.join(__dirname, '..', 'index.html'));
const ready = pg => pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
const results = []; const check = (name, ok, info) => { results.push({ name, ok: !!ok }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }); const pg = await ctx.newPage();
  const errors = []; pg.on('pageerror', e => errors.push(String(e)));
  await pg.goto(url); await ready(pg);
  await pg.evaluate(() => { Progress.reset(); Settings.init(null); UI.saveSettings(); });
  await pg.click('#splash').catch(() => { });

  // defaults and clamping of stored values
  const d = await pg.evaluate(() => { const o = { flashFx: Settings.s.flashFx, hudText: Settings.s.hudText, hzPattern: Settings.s.hzPattern };
    Settings.init(Object.assign({}, Settings.s, { flashFx: 7, hudText: 0.1, hzPattern: 'yes' })); o.clamped = { flashFx: Settings.s.flashFx, hudText: Settings.s.hudText, hzPattern: Settings.s.hzPattern };
    Settings.init(null); UI.saveSettings(); return o; });
  check('defaults: flashes 100%, text 100%, patterns off', d.flashFx === 1 && d.hudText === 1 && d.hzPattern === false, d);
  check('out-of-range / wrong-typed values are sanitised', d.clamped.flashFx === 1 && d.clamped.hudText === 0.8 && d.clamped.hzPattern === false, d.clamped);

  // the Settings screen has the section, sliders and checkbox; Reduce flashing & motion applies its values and persists
  await pg.locator('button', { hasText: /^Settings$/ }).first().click();
  const ui = await pg.evaluate(() => ({ h3: [...document.querySelectorAll('.settings h3')].map(h => h.textContent), labels: [...document.querySelectorAll('label.set span:first-child')].map(s => s.textContent) }));
  check('Settings has an Accessibility section with the three controls', ui.h3.includes('Accessibility') && ['Screen flashes', 'HUD text size', 'Hazard floor patterns (colour-blind friendly)'].every(l => ui.labels.includes(l)), ui);
  await pg.locator('button', { hasText: 'Reduce flashing & motion' }).click();
  const r = await pg.evaluate(() => { const s = Settings.s; return { flashFx: s.flashFx, dmgFx: s.dmgFx, shake: s.shake, headBob: s.headBob, hitstop: s.hitstop }; });
  check('Reduce flashing & motion sets flashes 20%, damage fx 30%, shake/bob/hit-stop off', r.flashFx === 0.2 && r.dmgFx === 0.3 && r.shake === 0 && !r.headBob && !r.hitstop, r);
  await pg.evaluate(() => { const l = [...document.querySelectorAll('label.set')].find(x => x.textContent.startsWith('Hazard floor patterns')); const i = l.querySelector('input'); i.click(); });
  await pg.reload(); await ready(pg);
  const kept = await pg.evaluate(() => ({ flashFx: Settings.s.flashFx, hzPattern: Settings.s.hzPattern, shake: Settings.s.shake }));
  check('accessibility choices persist across a reload', kept.flashFx === 0.2 && kept.hzPattern === true && kept.shake === 0, kept);
  await pg.click('#splash').catch(() => { });

  // in game: measure the effect of each setting on real frames
  const m = await pg.evaluate(() => {
    Main.loop = () => { }; Modes.start(TrainingMode(), 'jojo', {}); const G = Game, p = G.player, map = G.map; G.uiOpen = false;
    for (const a of G.actors) if (a !== p) { a.dead = true; a.removeMe = true; }
    Settings.s.flashFx = 1; Settings.s.hudText = 1; Settings.s.preset = 'high'; Settings.s.floorTex = true; Render.resize();
    const hc = HUD.canvas;
    const px = (cv, x, y) => { const d2 = cv.getContext('2d').getImageData(x, y, 1, 1).data; return Math.round((d2[0] + d2[1] + d2[2]) * d2[3] / 255); };
    const frame = () => { Render.frame(p, 0.016); HUD.draw(0.016); };
    const o = {};
    // full-screen flash: white flash brightens a dark corner unless flashes are off
    G.flash = 0.6; G.flashCol = '#fff'; frame(); o.flashOn = px(hc, 480, 300); G.flash = 0.6; Settings.s.flashFx = 0; frame(); o.flashOff = px(hc, 480, 300); G.flash = 0; frame(); o.none = px(hc, 480, 300);
    Settings.s.flashFx = 1;
    // HUD text size: wider message text at 150%
    const ctx = hc.getContext('2d'); const width = size => { ctx.font = 'bold ' + size + 'px "Courier New", monospace'; return ctx.measureText('Test message').width; };
    o.txt = { base: Math.round(15 * 1), big: Math.round(15 * 1.5), w1: width(15), w2: width(Math.round(15 * 1.5)) };
    const sizes = []; const t0 = HUD.text; HUD.text = function (t, x, y, col, size, ...r) { if (t === 'Test message') sizes.push(size); return t0.call(this, t, x, y, col, size, ...r); };
    G.msgs = []; G.msg('Test message'); frame(); Settings.s.hudText = 1.5; frame(); Settings.s.hudText = 1; HUD.text = t0; o.txt.drawn = sizes;
    // hazard patterns change the floor pixels of a hazard tile and nothing else
    const cx = p.x | 0, cy = p.y | 0; p.a = 0; for (let dy = -3; dy <= 3; dy++) for (let dx = 1; dx <= 6; dx++) { const x = cx + dx, y = cy + dy; if (x < map.w && y >= 0 && y < map.h && !map.cells[y * map.w + x]) map.floor[y * map.w + x] = HZ.TOXIC; }
    const rc = Render.canvas; const snap = () => { Render.frame(p, 0); const c2 = Render.ctx || rc.getContext('2d'); return Array.from(c2.getImageData(0, 0, rc.width, rc.height).data); };
    G.time = 1; Settings.s.hzPattern = false; const a = snap(); Settings.s.hzPattern = true; const b2 = snap(); Settings.s.hzPattern = false; const c = snap();
    let diff = 0, top = 0; const half = rc.height / 2 * rc.width * 4; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b2[i]) + Math.abs(a[i + 1] - b2[i + 1]) > 30) { diff++; if (i < half) top++; }
    o.hz = { diff, top, same: a.every((v, i) => v === c[i]) };
    G.active = false; return o;
  });
  check('screen flashes: full-strength flash brightens the view', m.flashOn > m.none + 150, m);
  check('screen flashes: Off draws no flash', Math.abs(m.flashOff - m.none) < 10, m);
  check('HUD text size scales the drawn message text', m.txt.drawn[0] === 15 && m.txt.drawn[1] === 23 && m.txt.w2 > m.txt.w1 * 1.3, m.txt);
  check('hazard patterns mark hazard floors (floor only) and switch off cleanly', m.hz.diff > 200 && m.hz.top === 0 && m.hz.same, m.hz);

  check('no page errors', errors.length === 0, errors);
  await b.close();
  const bad = results.filter(x => !x.ok);
  console.log(bad.length ? bad.length + ' FAILED' : 'ALL ' + results.length + ' A11Y CHECKS PASSED'); process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
