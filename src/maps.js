// ===== maps.js — themes, seeded level generator, arenas =====
// floor hazard types
const HZ = { NONE: 0, LAVA: 1, TOXIC: 2, RAIL: 3, THORNS: 4, WATER: 5 };
const HAZARD_INFO = {
  1: { name: 'Lava', dps: 26, status: ['burn', 2, 4], tex: 'lava', glow: '#ff6a10' },
  2: { name: 'Toxic sludge', dps: 12, status: ['poison', 2, 3], tex: 'toxic', glow: '#9f3' },
  3: { name: 'Live rail', dps: 16, status: ['shock', 0.6, 1], tex: 'rail', glow: '#6cf' },
  4: { name: 'Cursed thorns', dps: 10, status: ['bleed', 2, 2], tex: 'thorns', glow: '#d4d' },
  5: { name: 'Water', dps: 0, status: ['soak', 1, 1], tex: 'water', glow: '#4af', slow: 0.75 },
};
const THEMES = {
  subway: { name: 'Abandoned Subway', walls: ['subwayTile', 'subwayTile', 'subwaySign', 'pipes'], floor: 'tileFloor', ceil: 'ceilPanel', sky: null, fog: '#0b0f0d', light: 0.85, hazard: HZ.RAIL, decor: ['pillar', 'vending', 'lamp', 'bones'], music: 'subway' },
  tunnels: { name: 'Underground Tunnels', walls: ['pipes', 'concrete', 'concrete'], floor: 'dirt', ceil: 'ceilRock', sky: null, fog: '#06080a', light: 0.7, hazard: HZ.TOXIC, decor: ['rock', 'bones', 'lamp'], music: 'subway' },
  city: { name: 'Destroyed City', walls: ['ruinBrick', 'brick', 'storefront', 'concrete'], floor: 'asphalt', ceil: null, sky: 'night', fog: '#140a18', light: 0.9, hazard: HZ.NONE, decor: ['car', 'lamp', 'rock', 'vending'], music: 'city' },
  rooftops: { name: 'Rooftops', walls: ['roofVent', 'concrete', 'brick'], floor: 'gravel', ceil: null, sky: 'blood', fog: '#1a0608', light: 1.0, hazard: HZ.NONE, decor: ['lamp', 'pillar', 'crystal'], music: 'city' },
  hospital: { name: 'Abandoned Hospital', walls: ['hospital', 'hospital', 'hospitalDoor'], floor: 'tileFloor', ceil: 'ceilPanel', sky: null, fog: '#0a0d0c', light: 0.75, hazard: HZ.TOXIC, decor: ['bed', 'bed', 'lamp', 'bones'], music: 'subway' },
  academy: { name: 'Sorcery Academy', walls: ['academy', 'academyScroll', 'academy'], floor: 'wood', ceil: 'ceilBeam', sky: null, fog: '#0d0906', light: 0.95, hazard: HZ.NONE, decor: ['lantern', 'statue', 'pillar'], music: 'sacred' },
  temple: { name: 'Ancient Temple', walls: ['temple', 'templeCarve', 'templeRed'], floor: 'stone', ceil: null, sky: 'void', fog: '#0a0706', light: 0.85, hazard: HZ.WATER, decor: ['torii', 'lantern', 'statue'], music: 'sacred' },
  forest: { name: 'Cursed Forest', walls: ['bark', 'hedge', 'hedge'], floor: 'moss', ceil: null, sky: 'canopy', fog: '#03100a', light: 0.7, hazard: HZ.THORNS, decor: ['tree', 'tree', 'rock', 'bones'], music: 'forest' },
  volcano: { name: 'Volcanic Chamber', walls: ['basalt', 'basalt', 'magma'], floor: 'ash', ceil: null, sky: 'ember', fog: '#1a0602', light: 0.95, hazard: HZ.LAVA, decor: ['rock', 'crystal', 'bones'], music: 'inferno' },
  arena: { name: 'Sorcerer Arena', walls: ['arena', 'arenaSeal'], floor: 'arenaFloor', ceil: null, sky: 'void', fog: '#08040e', light: 1.0, hazard: HZ.NONE, decor: ['pillar', 'lantern', 'statue'], music: 'boss' },
};

// Map object: grid + metadata
function newMap(w, h, theme) {
  return {
    w, h, theme, cells: new Uint8Array(w * h), floor: new Uint8Array(w * h), doors: new Map(), secrets: new Set(), found: new Set(),
    ents: [], start: { x: 2.5, y: 2.5, a: 0 }, exit: null, rooms: [], seen: new Uint8Array(w * h), name: '', secretsTotal: 0,
  };
}
function mapSolid(m, x, y) {
  if (x < 0 || y < 0 || x >= m.w || y >= m.h) return true;
  const i = y * m.w + x; const c = m.cells[i];
  if (!c) return false;
  const d = m.doors.get(i); if (d) return d.open < 0.85;
  return true;
}
function wallTex(m, name) { return TEXID[name] || 1; }

function carveRect(m, x, y, w, h) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i > 0 && j > 0 && i < m.w - 1 && j < m.h - 1) m.cells[j * m.w + i] = 0; }
function fillWalls(m, rng) { const T = THEMES[m.theme]; for (let i = 0; i < m.cells.length; i++) m.cells[i] = TEXID[rng.pick(T.walls)]; }

// --- seeded rooms-and-corridors generator ---
function genLevel(opt) {
  const rng = RNG(opt.seed);
  const W = opt.w || 44, H = opt.h || 44; const m = newMap(W, H, opt.theme); m.name = opt.name || '';
  fillWalls(m, rng);
  const rooms = []; const nRooms = opt.rooms || 8; let tries = 0;
  while (rooms.length < nRooms && tries++ < 900) {
    const big = rooms.length === nRooms - 1 && opt.bossRoom;
    const w = big ? rng.int(11, 13) : rng.int(opt.minR || 5, opt.maxR || 9), h = big ? rng.int(11, 13) : rng.int(opt.minR || 5, opt.maxR || 9);
    const x = rng.int(2, W - w - 3), y = rng.int(2, H - h - 3);
    let ok = true;
    for (const r of rooms) if (x < r.x + r.w + 3 && x + w + 3 > r.x && y < r.y + r.h + 3 && y + h + 3 > r.y) { ok = false; break; }
    if (!ok) continue;
    // keep rooms in a rough chain: next room not too far from previous
    if (rooms.length) { const p = rooms[rooms.length - 1]; const d = Math.abs(p.x + p.w / 2 - x - w / 2) + Math.abs(p.y + p.h / 2 - y - h / 2); if (d > 26 && tries < 700) continue; }
    rooms.push({ x, y, w, h, cx: Math.floor(x + w / 2), cy: Math.floor(y + h / 2) });
  }
  for (const r of rooms) carveRect(m, r.x, r.y, r.w, r.h);
  const corridors = [];
  const carveCorr = (a, b, wide) => {
    let x = a.cx, y = a.cy; const path = [];
    const hor = rng.chance(0.5);
    const stepX = () => { while (x !== b.cx) { x += Math.sign(b.cx - x); path.push([x, y]); } };
    const stepY = () => { while (y !== b.cy) { y += Math.sign(b.cy - y); path.push([x, y]); } };
    if (hor) { stepX(); stepY(); } else { stepY(); stepX(); }
    for (const [px_, py_] of path) { m.cells[py_ * W + px_] = 0; if (wide) { if (py_ + 1 < H - 1) m.cells[(py_ + 1) * W + px_] = 0; } }
    corridors.push({ a, b, path });
    return path;
  };
  for (let i = 1; i < rooms.length; i++) carveCorr(rooms[i - 1], rooms[i], rng.chance(0.35));
  const lockAt = opt.lock ? Math.max(2, Math.floor(rooms.length * 0.6)) : -1; // door between lockAt-1 and lockAt
  // loops (only on same side of the lock)
  for (let k = 0; k < (opt.loops || 2); k++) {
    const i = rng.int(0, rooms.length - 1), j = rng.int(0, rooms.length - 1);
    if (Math.abs(i - j) < 2) continue;
    if (lockAt > 0 && ((i < lockAt) !== (j < lockAt))) continue;
    if (opt.bossRoom && (i === rooms.length - 1 || j === rooms.length - 1)) continue;
    carveCorr(rooms[i], rooms[j], false);
  }
  const inRoom = (x, y, r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  // doors: first corridor cell outside room b on path between i-1 and i
  const placeDoor = (ci, lock) => {
    const c = corridors[ci]; if (!c) return null;
    const p = c.path; // find last cell before entering room b, ensure corridor-width 1 (walls on both sides)
    for (let k = p.length - 1; k >= 0; k--) {
      const [x, y] = p[k]; if (inRoom(x, y, c.b)) continue;
      const i = y * W + x; const horiz = (m.cells[i - 1] === 0 && m.cells[i + 1] === 0 && m.cells[i - W] !== 0 && m.cells[i + W] !== 0);
      const vert = (m.cells[i - W] === 0 && m.cells[i + W] === 0 && m.cells[i - 1] !== 0 && m.cells[i + 1] !== 0);
      if (!horiz && !vert) continue;
      if (rooms.some(r => inRoom(x, y, r))) continue;
      m.cells[i] = TEXID[lock === 'red' ? 'doorRed' : lock === 'blue' ? 'doorBlue' : 'door'];
      m.doors.set(i, { open: 0, target: 0, lock: lock || null, t: 0 });
      return { x, y };
    }
    return null;
  };
  let lockDoor = null;
  for (let i = 1; i < rooms.length; i++) {
    if (i === lockAt) { lockDoor = placeDoor(i - 1, 'red'); if (!lockDoor) { /* fallback: no lock possible */ } }
    else if (rng.chance(0.45) || (opt.bossRoom && i === rooms.length - 1)) placeDoor(i - 1, null);
  }
  m.rooms = rooms; m.lockAt = lockDoor ? lockAt : -1;
  // start
  const s = rooms[0]; m.start = { x: s.cx + 0.5, y: s.cy + 0.5, a: 0 };
  // face toward room 1
  if (rooms[1]) m.start.a = Math.atan2(rooms[1].cy - s.cy, rooms[1].cx - s.cx);
  // exit gate in last room
  const L = rooms[rooms.length - 1];
  m.exit = { x: L.x + L.w - 1.5, y: L.cy + 0.5 };
  m.ents.push({ t: 'gate', x: m.exit.x, y: m.exit.y });
  // key
  if (lockDoor) { const kr = rooms[rng.int(1, lockAt - 1)]; m.ents.push({ t: 'keyRed', x: kr.x + rng.int(1, kr.w - 2) + 0.5, y: kr.y + rng.int(1, kr.h - 2) + 0.5 }); }
  // room content
  const T = THEMES[m.theme];
  const occupied = new Set();
  const freeSpot = (r, margin = 1) => {
    for (let t = 0; t < 30; t++) {
      const x = r.x + rng.int(margin, r.w - 1 - margin), y = r.y + rng.int(margin, r.h - 1 - margin); const i = y * W + x;
      if (m.cells[i] || occupied.has(i)) continue; if (Math.abs(x - m.start.x) < 2 && Math.abs(y - m.start.y) < 2) continue;
      occupied.add(i); return { x: x + 0.5, y: y + 0.5, i };
    }
    return null;
  };
  rooms.forEach((r, ri) => {
    // pillars in big rooms (keep the center path free)
    if (r.w >= 7 && r.h >= 7 && rng.chance(0.55) && ri !== 0) {
      const pts = [[r.x + 2, r.y + 2], [r.x + r.w - 3, r.y + 2], [r.x + 2, r.y + r.h - 3], [r.x + r.w - 3, r.y + r.h - 3]];
      for (const [x, y] of pts) { m.cells[y * W + x] = TEXID[T.walls[0]]; occupied.add(y * W + x); }
    }
    // hazards (not in start room, not in center line)
    if (T.hazard && ri > 0 && rng.chance(opt.hazardChance || 0.45)) {
      const hw = rng.int(2, 4), hh = rng.int(2, 3), hx = r.x + rng.int(1, Math.max(1, r.w - hw - 1)), hy = rng.int(r.y + 1, r.y + Math.max(1, r.h - hh - 1));
      for (let y = hy; y < hy + hh; y++) for (let x = hx; x < hx + hw; x++) if (!m.cells[y * W + x] && !(x === r.cx || y === r.cy)) m.floor[y * W + x] = T.hazard;
    }
    // decor / props
    const nd = rng.int(1, 3);
    for (let k = 0; k < nd; k++) { const p = freeSpot(r); if (p) m.ents.push({ t: 'prop', kind: rng.pick(T.decor), x: p.x, y: p.y }); }
    const nb = rng.int(0, 2);
    for (let k = 0; k < nb; k++) { const p = freeSpot(r); if (p) m.ents.push({ t: 'prop', kind: rng.chance(0.55) ? 'barrel' : 'crate', x: p.x, y: p.y }); }
    if (rng.chance(0.4)) { const p = freeSpot(r); if (p) m.ents.push({ t: rng.chance(0.5) ? 'health' : 'energy', x: p.x, y: p.y }); }
    // enemies
    if (ri === 0) return;
    if (opt.bossRoom && ri === rooms.length - 1) { m.ents.push({ t: 'boss', kind: opt.boss, x: r.cx + 0.5, y: r.cy + 0.5 }); return; }
    const n = Math.round(rng.range(opt.density[0], opt.density[1]) * (r.w * r.h) / 40);
    for (let k = 0; k < n; k++) { const p = freeSpot(r); if (p) m.ents.push({ t: 'enemy', kind: rng.pick(opt.pool), x: p.x, y: p.y }); }
    if (opt.elites && ri === Math.floor(rooms.length / 2)) { const p = freeSpot(r); if (p) m.ents.push({ t: 'rogue', kind: opt.elites, x: p.x, y: p.y }); }
  });
  // secret rooms: carve 4x4 chamber in solid rock adjacent to a room wall, single push-wall entrance
  let secrets = 0;
  for (let tries2 = 0; tries2 < 200 && secrets < (opt.secrets || 2); tries2++) {
    const r = rooms[rng.int(0, rooms.length - 1)];
    const side = rng.int(0, 3); const sw = 4, sh = 4;
    let ex, ey, cx, cy; // entrance wall cell, chamber origin
    if (side === 0) { ex = r.x + rng.int(1, r.w - 2); ey = r.y - 1; cx = ex - 1; cy = ey - sh; }
    else if (side === 1) { ex = r.x + rng.int(1, r.w - 2); ey = r.y + r.h; cx = ex - 1; cy = ey + 1; }
    else if (side === 2) { ex = r.x - 1; ey = r.y + rng.int(1, r.h - 2); cx = ex - sw; cy = ey - 1; }
    else { ex = r.x + r.w; ey = r.y + rng.int(1, r.h - 2); cx = ex + 1; cy = ey - 1; }
    if (cx < 1 || cy < 1 || cx + sw >= W - 1 || cy + sh >= H - 1) continue;
    let solid = true;
    for (let y = cy - 1; y <= cy + sh && solid; y++) for (let x = cx - 1; x <= cx + sw; x++) if (!m.cells[y * W + x]) { solid = false; break; }
    if (!solid || !m.cells[ey * W + ex]) continue;
    // entrance cell neighbours must be solid except the room side
    carveRect(m, cx, cy, sw, sh);
    const wt = m.cells[ey * W + ex]; const nm = Object.keys(TEXID).find(k => TEXID[k] === wt);
    m.cells[ey * W + ex] = TEXID[nm + '_secret'] || wt; m.secrets.add(ey * W + ex);
    m.ents.push({ t: 'relic', x: cx + 1.5, y: cy + 1.5 }); m.ents.push({ t: 'bighealth', x: cx + 2.5, y: cy + 2.5 }); m.ents.push({ t: 'energy', x: cx + 2.5, y: cy + 1.5 });
    secrets++;
  }
  m.secretsTotal = secrets;
  // validate: if the locked door can be bypassed, demote it to a normal door (key becomes optional bonus)
  if (lockDoor) {
    const reach = mapReach(m, m.start.x, m.start.y);
    if (reach[Math.floor(m.exit.y) * W + Math.floor(m.exit.x)]) {
      const d = m.doors.get(lockDoor.y * W + lockDoor.x); d.lock = null; m.cells[lockDoor.y * W + lockDoor.x] = TEXID.door; m.lockAt = -1;
      m.ents = m.ents.filter(e => e.t !== 'keyRed');
    }
  }
  return m;
}
// open arena for survival / duel / boss rush / training
function genArena(theme, seed, size = 24, opts = {}) {
  const rng = RNG(seed); const m = newMap(size, size, theme); fillWalls(m, rng);
  carveRect(m, 1, 1, size - 2, size - 2);
  const T = THEMES[theme];
  // cover pillars, symmetric
  const n = opts.open ? 0 : 4;
  for (let k = 0; k < n; k++) {
    const x = rng.int(4, size / 2 - 3), y = rng.int(4, size / 2 - 3);
    for (const [px_, py_] of [[x, y], [size - 1 - x, y], [x, size - 1 - y], [size - 1 - x, size - 1 - y]]) m.cells[py_ * size + px_] = TEXID[T.walls[0]];
  }
  if (T.hazard && !opts.noHazard) for (let k = 0; k < 3; k++) {
    const x = rng.int(3, size - 6), y = rng.int(3, size - 6);
    for (let j = y; j < y + 2; j++) for (let i = x; i < x + 3; i++) if (!m.cells[j * size + i] && Math.abs(i - size / 2) > 2) m.floor[j * size + i] = T.hazard;
  }
  m.start = { x: size / 2 + 0.5, y: size - 4.5, a: -Math.PI / 2 };
  m.rooms = [{ x: 1, y: 1, w: size - 2, h: size - 2, cx: size / 2, cy: size / 2 }];
  if (!opts.noProps) for (let k = 0; k < 6; k++) { const x = rng.int(2, size - 3), y = rng.int(2, size - 3); if (!m.cells[y * size + x] && Math.abs(x - m.start.x) + Math.abs(y - m.start.y) > 4) m.ents.push({ t: 'prop', kind: rng.chance(0.6) ? 'barrel' : 'crate', x: x + 0.5, y: y + 0.5 }); }
  return m;
}
// BFS reachability test helper (used by automated tests and runtime sanity checks)
function mapReach(m, sx, sy, opts = {}) {
  const W = m.w, seen = new Uint8Array(m.w * m.h); const q = [Math.floor(sy) * W + Math.floor(sx)]; seen[q[0]] = 1;
  while (q.length) {
    const i = q.pop(); const x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= m.h) continue; const ni = ny * W + nx; if (seen[ni]) continue;
      const c = m.cells[ni]; let pass = !c;
      if (c && m.doors.has(ni)) { const d = m.doors.get(ni); pass = !d.lock || (opts.keys && opts.keys[d.lock]); }
      if (c && opts.secrets && m.secrets.has(ni)) pass = true;
      if (pass) { seen[ni] = 1; q.push(ni); }
    }
  }
  return seen;
}
