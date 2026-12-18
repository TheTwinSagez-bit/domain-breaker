// Monkey test (v1.3): seeded random input — keyboard, mouse, a fake controller, menu buttons, pause/resume, mode and
// fighter switches, window resizes — stepped through the real frame loop. Fails on any runtime error and reports
// invariant breaks (NaN positions, the player inside a wall, runaway entity counts, a blank screen outside a run).
// node tests/monkey.js [seed] [chunks]     (each chunk = 600 frames; a failure prints the seed to reproduce it)
const { chromium } = require('./browser'); const path = require('path');
const url = 'file://' + path.resolve(path.join(__dirname, '..', 'index.html'));
const SEED = +(process.argv[2] || 1234), CHUNKS = +(process.argv[3] || 12);
(async () => {
  const b = await chromium.launch(); const pg = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errors = []; pg.on('pageerror', e => errors.push(String(e && e.stack || e))); pg.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await pg.addInitScript(() => { // fake controller, same shape as tests/gamepad.js
    const pad = { id: 'Monkey Pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), timestamp: 0 };
    window.__pad = pad; window.__padOn = false;
    Object.defineProperty(navigator, 'getGamepads', { value: () => (window.__padOn ? [pad, null, null, null] : [null, null, null, null]), configurable: true });
  });
  await pg.goto(url); await pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
  await pg.evaluate(() => { Progress.reset(); Settings.init(null); UI.saveSettings(); Main.loop = () => { }; });
  await pg.click('#splash').catch(() => { });
  await pg.evaluate(seed => { // seeded driver lives in the page
    let s = seed >>> 0; const R = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const pick = a => a[(R() * a.length) | 0];
    const KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'KeyG', 'ShiftLeft', 'Space', 'KeyC', 'Tab', 'Escape', 'Digit1', 'Digit2', 'ArrowLeft', 'ArrowRight', 'Enter', 'KeyM'];
    const SKIP = /download|export|import|reset|fullscreen|open full|delete|wipe|copy/i; // file dialogs, downloads, progress wipes
    const held = new Map(); const pad = window.__pad; const W = window.__monkey = { log: [], issues: [], frames: 0 };
    const key = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code, bubbles: true }));
    const mouse = (btn, down) => { const t = down ? (document.querySelector('canvas') || window) : window; t.dispatchEvent(new MouseEvent(down ? 'mousedown' : 'mouseup', { button: btn, bubbles: true, clientX: 640, clientY: 360 })); };
    const startRandom = () => { const ids = CHARACTERS.map(c => c.id), id = pick(ids), k = R();
      const m = k < 0.3 ? CampaignMode(1 + ((R() * CAMPAIGN.length) | 0)) : k < 0.5 ? SurvivalMode() : k < 0.65 ? BossRushMode([pick(BOSS_LIST)]) : k < 0.85 ? DuelMode(pick(ids), pick(['easy', 'normal', 'hard', 'master'])) : TrainingMode();
      W.log.push('start ' + m.id + ' ' + id); Modes.start(m, id, { diff: pick(['easy', 'normal', 'hard']) }); };
    W.step = n => {
      for (let i = 0; i < n; i++) {
        const r = R();
        if (r < 0.06) { const c = pick(KEYS); if (held.has(c)) { key(c, false); held.delete(c); } else { key(c, true); if (R() < 0.7) held.set(c, 1); else key(c, false); } }
        else if (r < 0.09) { const btn = pick([0, 0, 2]); mouse(btn, true); if (R() < 0.5) mouse(btn, false); }
        else if (r < 0.10) mouse(pick([0, 2]), false);
        else if (r < 0.11) { window.__padOn = !window.__padOn; window.dispatchEvent(new Event(window.__padOn ? 'gamepadconnected' : 'gamepaddisconnected')); }
        else if (r < 0.16 && window.__padOn) { const bi = (R() * 17) | 0, v = !pad.buttons[bi].pressed; pad.buttons[bi] = { pressed: v, value: v ? 1 : 0 }; }
        else if (r < 0.19 && window.__padOn) { pad.axes[(R() * 4) | 0] = R() < 0.3 ? 0 : R() * 2 - 1; }
        else if (r < 0.205) { const bs = [...document.querySelectorAll('#ui button, .overlay button, .overlay .card')].filter(x => x.offsetParent !== null && !SKIP.test(x.textContent)); if (bs.length) { const x = pick(bs); W.log.push('click ' + x.textContent.slice(0, 30)); x.click(); } }
        else if (r < 0.207) startRandom();
        else if (r < 0.209 && Game.active) Game.pause(!Game.paused);
        else if (r < 0.21) { for (const c of held.keys()) key(c, false); held.clear(); }
        if (Game.player && R() < 0.2) Input.mdx += (R() * 2 - 1) * 40;
        Main.frame(1 / 60); Input.endFrame(); W.frames++;
        const G = Game, p = G.player;
        if (p && G.map && G.active) {
          if (!isFinite(p.x) || !isFinite(p.y) || !isFinite(p.hp)) W.issues.push('player NaN @' + W.frames + ' ' + JSON.stringify({ x: p.x, y: p.y, hp: p.hp }));
          else if (mapSolid(G.map, p.x | 0, p.y | 0) && !(G.map.doors && G.map.doors.has((p.y | 0) * G.map.w + (p.x | 0)))) W.issues.push('player inside a wall @' + W.frames + ' ' + (G.mode && G.mode.id) + ' ' + p.kit.id + ' ' + p.x.toFixed(2) + ',' + p.y.toFixed(2));
          for (const a of G.actors) if (!a.dead && (!isFinite(a.x) || !isFinite(a.y))) { W.issues.push('actor NaN ' + (a.etype || a.kind) + ' @' + W.frames); break; }
          if (G.actors.length > 600 || G.parts.length > 5000 || G.projs.length > 800) W.issues.push('runaway counts @' + W.frames + ' ' + JSON.stringify({ actors: G.actors.length, parts: G.parts.length, projs: G.projs.length }));
        }
        if (!G.active && !document.querySelector('#ui').children.length && !document.querySelector('.overlay') && !document.getElementById('splash')) W.issues.push('blank screen outside a run @' + W.frames + ' ' + JSON.stringify({ over: G.over, stack: UI.stack.length, cls: document.querySelector('#ui').className, last: W.log.slice(-3) }));
        if (W.issues.length > 40) break;
      }
      return { frames: W.frames, errors: Main.errors.length, issues: W.issues.length, mode: Game.mode && Game.mode.id, active: Game.active, paused: Game.paused, ui: Game.uiOpen };
    };
    startRandom();
  }, SEED);
  const sizes = [[1280, 720], [800, 600], [1920, 1080], [390, 844], [1024, 768]];
  for (let c = 0; c < CHUNKS; c++) {
    if (c % 3 === 2) { await pg.evaluate(() => document.fullscreenElement && document.exitFullscreen().catch(() => { })); await pg.waitForTimeout(200); // a pad 'A' may have pressed Fullscreen
      await pg.setViewportSize({ width: sizes[c % sizes.length][0], height: sizes[c % sizes.length][1] }).catch(e => console.log('resize skipped: ' + e.message.split('\n')[0])); }
    const st = await pg.evaluate(() => window.__monkey.step(600)); console.log('chunk', c + 1, JSON.stringify(st));
  }
  const out = await pg.evaluate(() => ({ mainErrors: Main.errors.slice(0, 5), issues: [...new Set(window.__monkey.issues.map(s => s.replace(/@\d+/, '')))].slice(0, 12), log: window.__monkey.log.slice(-12) }));
  const ok = !errors.length && !out.mainErrors.length && !out.issues.length;
  console.log(JSON.stringify({ seed: SEED, pageErrors: errors.slice(0, 5), ...out }, null, 1));
  console.log(ok ? 'MONKEY PASSED (seed ' + SEED + ')' : 'MONKEY FAILED (reproduce: node tests/monkey.js ' + SEED + ' ' + CHUNKS + ')');
  await b.close(); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
