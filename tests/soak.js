// Soak test (v1.2.0 M6): long stepped Survival run with an autopilot, rendering every frame, to catch memory leaks,
// unbounded arrays and frame-time degradation. node tests/soak.js [simulated-minutes=10] [preset=low]
// Reports per simulated minute: JS heap after GC, ms per frame (update+render+HUD), live entity counts.
const { chromium } = require('playwright'); const path = require('path');
const MIN = +process.argv[2] || 10, PRESET = process.argv[3] || 'low';
(async () => {
  const b = await chromium.launch({ args: ['--js-flags=--expose-gc', '--enable-precise-memory-info'] }); const pg = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = []; pg.on('pageerror', e => errors.push(String(e)));
  await pg.goto('file://' + path.join(__dirname, '..', 'index.html')); await pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
  await pg.evaluate(p => { Main.loop = () => { }; Settings.applyPreset(p); Settings.s.autoRes = false; Modes.start(SurvivalMode(), 'jojo', {}); Game.uiOpen = false; Render.resize(); window.__rows = [];
    // shape guard (v1.3 performance): objects must not gain properties mid-run (that deoptimises the hot loops)
    window.__shape = { added: {}, seen: new WeakMap(), base: { Game: new Set(Object.keys(Game)), Render: new Set(Object.keys(Render)) } };
    window.__noteShapes = () => { const S = window.__shape; for (const a of Game.actors) { const k = S.seen.get(a); if (!k) { S.seen.set(a, new Set(Object.keys(a))); continue; } for (const f of Object.keys(a)) if (!k.has(f)) { k.add(f); S.added[a.kind + '.' + f] = 1; } }
      for (const [n, o] of [['Game', Game], ['Render', Render]]) for (const f of Object.keys(o)) if (!S.base[n].has(f)) { S.base[n].add(f); S.added[n + '.' + f] = 1; } };
  }, PRESET);
  for (let m = 0; m < MIN; m++) {
    const row = await pg.evaluate(minute => {
      const G = Game, p = G.player; let ms = 0, worst = 0;
      // BFS over open cells (doors count as open) from the player to the nearest live enemy; returns the heading to the next cell
      const huntDir = p => { const m = G.map, W = m.w, tgt = new Set(); for (const a of G.actors) if (!a.dead && a.team !== 0 && a.team !== -1 && (a.kind === 'curse' || a.kind === 'sorc')) tgt.add((a.y | 0) * W + (a.x | 0)); if (!tgt.size) return null;
        const s0 = (p.y | 0) * W + (p.x | 0), prev = new Int32Array(W * m.h).fill(-1), q = [s0]; prev[s0] = s0; let end = -1;
        for (let h = 0; h < q.length && end < 0; h++) { const c = q[h]; if (tgt.has(c)) { end = c; break; } const x = c % W, y = (c / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (y + dy) * W + x + dx; if (prev[n] < 0 && (m.cells[n] === 0 || m.doors.has(n))) { prev[n] = c; q.push(n); } } }
        if (end < 0) return null; let c = end; while (prev[c] !== s0 && prev[c] !== c) c = prev[c]; return angTo(p.x, p.y, (c % W) + 0.5, ((c / W) | 0) + 0.5); };
      for (let i = 0; i < 3600; i++) {
        p.hp = p.maxHp; p.dead = false; G.paused = false; // immortal autopilot; headless focus/pointer-lock events must not pause the stepped run
        if (G.uiOpen) { const c = document.querySelector('.overlay .card'); if (c) c.click(); }
        const t = nearestEnemyOfTeam(0, p.x, p.y, 40, p);
        if (t) { p.a = angTo(p.x, p.y, t.x, t.y); if (dist(p.x, p.y, t.x, t.y) > 1.6) Input.down.add('KeyW'); else Input.down.delete('KeyW'); Input.down.add('Mouse0'); if (i % 90 === 0) { Input.pressed.add('KeyQ'); Input.pressed.add('KeyE'); } if (i % 600 === 0) { p.en = p.maxEn; p.adren = 100; Input.pressed.add('KeyF'); } }
        else { // nothing in sight: walk toward the nearest live enemy along a grid path (like a player hunting the last straggler)
          Input.down.delete('Mouse0'); if (i % 20 === 0) window.__hunt = huntDir(p); if (window.__hunt !== null) { p.a = window.__hunt; Input.down.add('KeyW'); } else Input.down.delete('KeyW');
        }
        const t0 = performance.now(); Main.update(1 / 60); Render.frame(p, 1 / 60); HUD.draw(1 / 60); const d = performance.now() - t0; ms += d; if (d > worst) worst = d;
        Input.endFrame(); if (i % 30 === 0) window.__noteShapes(); if (G.over) break;
      }
      if (window.gc) window.gc();
      const heap = performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null;
      return { minute: minute + 1, heapMB: heap, msPerFrame: +(ms / 3600).toFixed(2), worstMs: +worst.toFixed(1), wave: G.mode.wave, actors: G.actors.length, live: G.actors.filter(a => !a.dead).length, parts: G.parts.length, projs: G.projs.length, zones: G.zones.length, timers: G.timers.length, floats: G.floats.length, lights: G.lights.length, domains: G.domains.length, domainsUsed: G.run.domains, msgs: G.msgs.length, time: +G.time.toFixed(0), hitstop: +(G.hitstop || 0).toFixed(2), slowmo: G.slowmo, uiOpen: G.uiOpen, paused: G.paused, state: G.mode.state, pcast: !!p.casting, px: +p.x.toFixed(1), hurtDirs: G.hurtDirs.length, hurtLog: G.hurtLog.length, over: G.over, errors: Main.errors.length };
    }, m);
    console.log(JSON.stringify(row)); await pg.evaluate(r => window.__rows.push(r), row);
    if (row.over) break;
  }
  const rows = await pg.evaluate(() => window.__rows);
  const first = rows[Math.min(1, rows.length - 1)], last = rows[rows.length - 1];
  const heapGrowth = first.heapMB ? (last.heapMB - first.heapMB) / first.heapMB : 0;
  const bounded = rows.every(r => r.msgs <= 5 && r.hurtDirs <= 6 && r.hurtLog <= 3 && r.parts < 4000 && r.floats < 500 && r.timers < 500 && r.actors < 400);
  const shapes = await pg.evaluate(() => Object.keys(window.__shape.added));
  const usedDomains = last.domainsUsed > 0 || rows.length < 2; // the autopilot expands its domain about once a minute: domain rendering is part of the soak
  const ok = !errors.length && !last.errors && heapGrowth < 0.35 && bounded && usedDomains && !shapes.length && last.msPerFrame < Math.max(4, first.msPerFrame * 3);
  console.log({ minutes: rows.length, heapFirstMB: first.heapMB, heapLastMB: last.heapMB, heapGrowth: +(heapGrowth * 100).toFixed(1) + '%', msFirst: first.msPerFrame, msLast: last.msPerFrame, bounded, domainsUsed: last.domainsUsed, propertiesAddedMidRun: shapes, pageErrors: errors.slice(0, 3), ok });
  await b.close(); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
