// Damage-source breakdown for the player in a campaign chapter (BFS autopilot walks to the nearest enemy and fights head-on).
// node tests/dmgsources.js <chapter> <char> <seconds> [build.html]   e.g. node tests/dmgsources.js 2 jojo 150
// Used for the v1.2.0 Chapter 2 investigation (see CHANGELOG). Prints damage taken per source over 4 runs.
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch(); const pg = await b.newPage();
await pg.goto('file://' + path.resolve(process.argv[5] || path.join(__dirname, '..', 'index.html'))); await pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready);
const out = await pg.evaluate(([ch, id, secs]) => {
  Main.loop = () => { };
  const tex = k => { const c = FLOORTEX[k].data[2080]; return [c & 255, (c >> 8) & 255, (c >> 16) & 255]; };
  const colors = { dirt: tex('dirt'), toxic: tex('toxic'), lava: tex('lava'), rail: tex('rail'), thorns: tex('thorns') };
  const res = []; for (let run = 0; run < 4; run++) {
  Modes.start(CampaignMode(ch), id, {}); Game.uiOpen = false; const P = Game.player; const by = {}; let hzTime = 0; if (run === 0) window.ev = [];
  const oh = hit; window.hit = function (src, t, dmg, o = {}) { const before = t && t.hp; const r = oh(src, t, dmg, o); if (t === Game.player && before !== undefined) { const d = before - t.hp; if (d > 0) { const s = src && (src.owner || src); const k = !src && o.dot && o.col && Object.values(HAZARD_INFO).some(h => h.glow === o.col) ? 'hazard floor' : o.dot ? 'DoT ' + (o.col || '') + (s ? ' from ' + (s.kit ? s.kit.id : s.type) : '') : s ? (s.etype || s.type || s.kind) + (o.ability ? ':' + o.ability : '') : 'other'; by[k] = (by[k] || 0) + d; if (run === 2) ev.push([Game.time.toFixed(2), k, Math.round(d), Math.round(dmg), s ? dist(s.x, s.y, t.x, t.y).toFixed(2) : '-', s && s.aiState || '', o.ability || o.src || '']); } } return r; };
  const m = Game.map; let path = null, pi = 0;
  const bfs = () => { const W = m.w, s0 = (P.y | 0) * W + (P.x | 0); const prev = new Int32Array(W * m.h).fill(-1); prev[s0] = s0; const q = [s0]; let goal = -1;
    const tg = new Set(); for (const a of Game.actors) if (!a.dead && a.team === 1 && a.kind !== 'prop' && a.kind !== 'pickup') tg.add((a.y | 0) * W + (a.x | 0));
    while (q.length) { const c = q.shift(); if (tg.has(c)) { goal = c; break; } for (const d of [1, -1, W, -W]) { const n = c + d; if (n < 0 || n >= W * m.h || prev[n] >= 0) continue; if (m.cells[n] && !m.doors.has(n)) continue; prev[n] = c; q.push(n); } }
    if (goal < 0) return null; const out = []; for (let c = goal; c !== s0; c = prev[c]) out.push(c); return out.reverse(); };
  let t = 0; for (let i = 0; i < secs * 60 && !Game.over && !P.dead; i++) { const p = P; const tt = nearestEnemyOfTeam(0, p.x, p.y, 6, p);
    if (i % 30 === 0) { path = bfs(); pi = 0; } if (i % 20 === 0) interact(p);
    if (tt && dist(p.x, p.y, tt.x, tt.y) < 6) { p.a = angTo(p.x, p.y, tt.x, tt.y); const d = dist(p.x, p.y, tt.x, tt.y); if (d > 1.5) Input.down.add('KeyW'); else Input.down.delete('KeyW'); useAbility(p, 'primary'); }
    else if (path && pi < path.length) { const c = path[pi]; const cx = c % m.w + 0.5, cy = (c / m.w | 0) + 0.5; if (dist(p.x, p.y, cx, cy) < 0.4) pi++; p.a = angTo(p.x, p.y, cx, cy); Input.down.add('KeyW'); } else { Input.down.delete('KeyW'); } if (hazardAt(p.x, p.y)) hzTime += 1 / 60; Main.update(1 / 60); t = i / 60; }
  Input.down.delete('KeyW'); window.hit = oh; let hzCells = 0; for (const v of Game.map.floor) if (v) hzCells++;
  res.push({ run, t: t.toFixed(0), dead: P.dead, hp: Math.round(P.hp), hzTime: hzTime.toFixed(1), hzCells, by: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, Math.round(v)])) }); }
  return { colors, res, ev: window.ev };
}, [+process.argv[2], process.argv[3], +process.argv[4]]);
for (const r of out.res) console.log(JSON.stringify(r)); if (out.ev) console.log('hit log (run 3):', JSON.stringify(out.ev)); await b.close(); })();
