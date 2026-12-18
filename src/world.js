// ===== world.js — game state, actors, physics, damage, statuses, projectiles, particles =====
const STATUS = {
  burn: { dot: 1, col: '#ff7a18', icon: 'BRN', type: 'fire' },
  bleed: { dot: 1, col: '#c0101a', icon: 'BLD', stack: 5, type: 'true' },
  poison: { dot: 1, col: '#8f3', icon: 'PSN', type: 'true' },
  chill: { col: '#9df', icon: 'CHL', stack: 4, onMax: ['freeze', 1.6] },
  freeze: { stun: 1, col: '#bef', icon: 'FRZ' },
  shock: { col: '#6cf', icon: 'SHK', stack: 3, onMax: ['stun', 0.8] },
  stun: { stun: 1, col: '#ff4', icon: 'STN' },
  root: { root: 1, col: '#6a4', icon: 'RT' },
  slow: { col: '#88a', icon: 'SLW' },
  silence: { col: '#a6f', icon: 'SIL' },
  weaken: { col: '#a88', icon: 'WK' },
  vuln: { col: '#f66', icon: 'VUL' },
  mark: { col: '#fa0', icon: 'MRK' },
  regen: { col: '#4f8', icon: 'RGN', buff: 1 },
  haste: { col: '#ff8', icon: 'HST', buff: 1 },
  confuse: { col: '#f6f', icon: 'CNF' },
  soak: { col: '#4af', icon: 'WET' },
  mutated: { col: '#b6a', icon: 'MUT' },
  framed: { stun: 1, col: '#fff', icon: 'FRM' },
  caged: { stun: 1, col: '#aef', icon: 'CGE' },
  shield: { col: '#cde', icon: 'SHD', buff: 1 },
  nail: { col: '#c9a', icon: 'NAL', stack: 9 },
  charge: { col: '#ff4', icon: 'CHG', stack: 5 },
  sealed: { col: '#888', icon: 'SEA' },
  soulbound: { col: '#f4a', icon: 'SBD' },
  rooted: null,
};
const Game = {
  active: false, paused: false, over: false, uiOpen: false, map: null, actors: [], projs: [], parts: [], zones: [], timers: [], floats: [], lights: [], domains: [],
  player: null, time: 0, mode: null, diff: DIFFICULTY.normal, score: 0, kills: 0, shake: 0, flash: 0, flashCol: '#f00', hitstop: 0, nextId: 1,
  grid: null, msgs: [], banner: null, run: null, keys: {}, flow: null, flowT: 0, training: {}, objective: '', bossBar: null, slowmo: 1,
  gate: null, boss: null, dtStep: 0, // declared here so Game keeps one shape (properties added later deoptimise every hot function that reads Game)
  // no pause over an in-game overlay (upgrade picker, Training panel): the pause menu replaced it and Resume left the run frozen
  pause(v) { if (this.over || (v && this.uiOpen)) return; this.paused = v; if (v) { Input.unlock(); UI.showPause(); } else { Input.endFrame(); UI.hidePause(); Input.lock(); } }, // resume: presses made in the menus (Esc, P) must not leak into the run and re-pause it
  msg(text, col = '#fff', t = 2.2) { this.msgs.push({ text, col, t, max: t }); if (this.msgs.length > 5) this.msgs.shift(); },
};
let PARTPOOL = [];

function resetWorld(map) {
  const G = Game;
  G.map = map; G.actors = []; G.projs = []; PARTPOOL.push(...G.parts); G.parts = []; G.zones = []; G.timers = []; G.floats = []; G.lights = []; G.domains = [];
  G.time = 0; G.score = 0; G.kills = 0; G.shake = 0; G.flash = 0; G.hitstop = 0; G.over = false; G.paused = false; G.keys = {}; G.flow = null; G.flowT = 0; G.msgs = []; G.banner = null; G.bossBar = null; G.slowmo = 1;
  G.hurtDirs = []; G.shellHint = false; G.hurtLog = []; G.hazardWarn = null; G.hitBlock = 0; G.hitMark = 0; G.clash = null; G.domainCasting = null;
  G.grid = new Array(map.w * map.h); for (let i = 0; i < G.grid.length; i++) G.grid[i] = [];
  G.run = { kills: 0, dmgDealt: 0, dmgTaken: 0, domains: 0, clashesWon: 0, rifts: 0, secrets: 0, relics: 0, time: 0, maxCombo: 0, xp: 0 };
}
// ---------- actor construction ----------
function baseActor(o) {
  return Object.assign({
    id: Game.nextId++, kind: 'curse', team: 1, x: 0, y: 0, z: 0, a: 0, r: 0.3, hp: 100, maxHp: 100, en: 0, maxEn: 0, enRegen: 0, spd: 3, armor: 0, crit: 0.05,
    poise: 30, maxPoise: 30, mass: 1, vx: 0, vy: 0, st: {}, cd: {}, buffs: [], dead: false, deadT: 0, anim: 'idle', animT: 0, walk: 0, flash: 0, hpBarT: 0,
    guard: { on: false, t: 0 }, dodgeT: 0, dashT: 0, dashCharges: 2, dashMax: 2, dashRech: 0, iframes: 0, combo: 0, comboT: 0, riftAt: 0,
    mods: { spd: 1, dmg: 1, take: 1, crit: 0, cdMul: 1, costMul: 1, regen: 0, armor: 0, lifesteal: 0 }, moveX: 0, moveY: 0, data: {}, sprite: 'lurker', size: 1, solid: true,
    burnout: 0, adren: 0, transform: null, veil: 0, lastHitBy: null, summons: [], owner: null, life: 0, fp: { act: null, t: 0, dur: 0.3 }, focus: false, casting: null, immune: {},
    // declared up front (not added mid-fight) so every actor keeps one hidden class: adding these later made V8 deoptimise the
    // renderer and update loop on the first domain/dash/knockback, a 15-30 ms hitch (v1.3 performance)
    domain: null, kbSrc: null, flashT: 0, shellT: 0, dashSpd: 0, dashDir: 0, dodgeDir: 0, dashHit: null, dashHits: null, lastTech: null, freshClick: false,
    ibuf: null, mbuf: null, dbuf: 0, _sx: 0, _sy: 0, _sd: 0, _vis: false, hzAcc: 0,
  }, o);
}
// V8 picks each field's representation from the first value stored in it (0 → small integer, null → "only ever null") and
// deoptimises every function compiled against that guess the first time a fraction or an object arrives: once per session,
// usually mid-fight (the first domain expansion stalled the renderer for 30-45 ms in the container, longer on slow devices).
// Storing a fraction / an object once, then the original value, makes the hidden class general up front. Values are unchanged.
function primeShape(o) {
  for (const k in o) { const v = o[k];
    if (typeof v === 'number') { if (Number.isInteger(v)) { o[k] = v + 0.5; o[k] = v; } }
    else if (v === null) { o[k] = {}; o[k] = null; } }
  return o;
}
let shapesPrimed = false;
function primeActorShapes() { // once per session, at run start: throwaway sorcerer and curse (never added to the game) + the real player
  const p = Game.player; if (p) primeShape(p); if (shapesPrimed) return; shapesPrimed = true;
  const id = Game.nextId;
  try { primeShape(makeSorcerer(CHARACTERS[0], 1.5, 1.5, 1, 'sorc')); const t = Object.keys(ENEMIES).find(k => !ENEMIES[k].boss); if (t) primeShape(makeCurse(t, 1.5, 1.5)); } catch (e) { }
  Game.nextId = id;
}
function makeSorcerer(ch, x, y, team, ctrl, opt = {}) {
  const s = ch.stats; const diffHp = team === 1 ? Game.diff.enemyHp : 1;
  const a = baseActor({
    kind: 'sorc', team, x, y, a: opt.a || 0, hp: s.hp * diffHp * (opt.hpMul || 1), maxHp: s.hp * diffHp * (opt.hpMul || 1), en: s.en, maxEn: s.en, enRegen: s.regen || 8,
    spd: 3.9 * (s.speed || 1), armor: s.armor || 0, crit: s.crit || 0.05, poise: s.poise || 45, maxPoise: s.poise || 45, mass: s.mass || 1,
    kit: ch, sprite: 'ch_' + ch.id, ctrl, r: 0.3, dashCharges: s.dashes || 2, dashMax: s.dashes || 2, name: ch.name, pitch: ch.pitch || 1, boss: !!opt.boss, size: (ch.vis.size || 1) * (opt.size || 1),
  });
  if (ch.immune) ch.immune.forEach(k => a.immune[k] = true);
  if (ch.init) ch.init(a);
  return a;
}
function makeCurse(type, x, y, team = 1, opt = {}) {
  const E = ENEMIES[type]; const diffHp = team === 1 ? Game.diff.enemyHp : 1;
  const hp = E.hp * diffHp * (opt.hpMul || 1);
  const a = baseActor({
    kind: E.boss ? 'sorc' : 'curse', team, x, y, hp, maxHp: hp, spd: E.spd, armor: E.armor || 0, r: E.r || 0.3, poise: E.poise || 20, maxPoise: E.poise || 20, mass: E.mass || 1,
    def: E, etype: type, sprite: E.sprite || type, ctrl: E.boss ? 'boss' : 'curse', score: E.score || 50, xp: E.xp || 5, name: E.name, boss: !!E.boss, size: E.size || 1, crit: 0.03,
    en: E.en || 0, maxEn: E.en || 0, enRegen: E.enRegen || 0, kit: E.kit || null, pitch: E.pitch || 1, flyZ: E.fly || 0,
  });
  if (E.immune) E.immune.forEach(k => a.immune[k] = true);
  if (E.init) E.init(a);
  a.ai = { state: 'idle', t: rand(0, 1), cool: rand(0.5, 1.5), strafe: chance(0.5) ? 1 : -1, alert: !!opt.alert };
  return a;
}
function makeSummon(type, owner, x, y, opt = {}) {
  const E = ENEMIES[type];
  const hpMul = (opt.hpMul || 1) * (owner.kit && owner.kit.summonHp || 1);
  const a = makeCurse(type, x, y, owner.team, { hpMul, alert: true });
  a.kind = 'summon'; a.owner = owner; a.life = opt.life || E.life || 15; a.ctrl = 'summon'; a.score = 0; a.xp = 0; a.dmgMul = opt.dmgMul || 1;
  if (E.boss) a.boss = false;
  owner.summons.push(a);
  return a;
}
function makeProp(kind, x, y) {
  const P = PROPS[kind] || PROPS.rock;
  return baseActor({ kind: 'prop', team: -1, x, y, hp: P.hp || 1e9, maxHp: P.hp || 1e9, r: P.r || 0.3, sprite: 'prop_' + kind, size: P.size || 1, propKind: kind, destructible: !!P.hp, solid: P.solid !== false, mass: 99, poise: 1e9, maxPoise: 1e9, spd: 0 });
}
function makePickup(kind, x, y) {
  return baseActor({ kind: 'pickup', team: -1, x, y, hp: 1, maxHp: 1, r: 0.25, sprite: 'prop_' + kind, size: 0.75, pickKind: kind, solid: false, spd: 0, bob: rand(0, 6) });
}
const PROPS = {
  barrel: { hp: 18, r: 0.28, explode: true }, crate: { hp: 22, r: 0.32, drop: true }, lamp: { r: 0.15 }, pillar: { r: 0.3 }, tree: { r: 0.3, size: 1.5 }, statue: { r: 0.3, size: 1.2 },
  lantern: { r: 0.2 }, bed: { r: 0.35 }, car: { r: 0.42, size: 1.2 }, vending: { r: 0.32, size: 1.2 }, torii: { r: 0.2, solid: false, size: 1.6 }, rock: { r: 0.3 }, crystal: { r: 0.25, size: 1.1 },
  bones: { r: 0.2, solid: false }, gate: { r: 0.35, solid: false, size: 1.4 }, icewall: { hp: 60, r: 0.45, size: 1.6 }, pane: { hp: 50, r: 0.35, size: 1.5 }, springpad: { r: 0.3, solid: false },
  slot: { r: 0.3, solid: false, size: 1.2 }, anvil: { r: 0.3, solid: false },
};
function addActor(a) { Game.actors.push(a); return a; }

// ---------- spatial grid ----------
function rebuildGrid() {
  const G = Game, gr = G.grid, W = G.map.w;
  for (let i = 0; i < gr.length; i++) gr[i].length = 0;
  for (const a of G.actors) { if (a.dead) continue; const i = clamp(a.y | 0, 0, G.map.h - 1) * W + clamp(a.x | 0, 0, W - 1); gr[i].push(a); }
}
function queryActors(x, y, r, fn) {
  const G = Game, W = G.map.w, H = G.map.h, out = [];
  const x0 = Math.max(0, (x - r - 1) | 0), x1 = Math.min(W - 1, (x + r + 1) | 0), y0 = Math.max(0, (y - r - 1) | 0), y1 = Math.min(H - 1, (y + r + 1) | 0);
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
    const L = G.grid[cy * W + cx];
    for (let k = 0; k < L.length; k++) { const a = L[k]; const rr = r + a.r; if (dist2(x, y, a.x, a.y) <= rr * rr && (!fn || fn(a))) out.push(a); }
  }
  return out;
}
function canHit(src, t) {
  if (!t || t.dead || t === src || t.kind === 'pickup') return false;
  if (t.kind === 'prop') return !!t.destructible;
  if (src && src.st && src.st.confuse && src.kind !== 'prop') return t !== src.owner;
  if (!src) return true;
  return src.team !== t.team && t.team !== -1;
}
function isEnemyOf(a, t) { return t && !t.dead && t.team !== a.team && t.team !== -1 && (t.kind === 'sorc' || t.kind === 'curse' || t.kind === 'summon'); }
function losClear(x0, y0, x1, y1) {
  const m = Game.map; const dx = x1 - x0, dy = y1 - y0; const d = Math.hypot(dx, dy); const n = Math.ceil(d * 3);
  for (let i = 1; i < n; i++) { const t = i / n; const x = (x0 + dx * t) | 0, y = (y0 + dy * t) | 0; if (mapSolid(m, x, y)) return false; }
  return true;
}
// ---------- statuses & buffs ----------
function addStatus(a, name, dur, v = 1, src) {
  if (!a || a.dead || a.kind === 'prop' || a.kind === 'pickup') return;
  const S = STATUS[name]; if (!S) return;
  if (a.immune[name]) return;
  if (a.transform && a.transform.ccImmune && (S.stun || S.root || name === 'slow' || name === 'confuse')) return;
  if (a.boss && (S.stun || S.root || name === 'confuse' || name === 'silence')) dur *= 0.35;
  if (a.veil > 0 && src && src.domainEff) return;
  let s = a.st[name];
  if (!s) { s = a.st[name] = { t: dur, v, stacks: 1, src }; }
  else { s.t = Math.max(s.t, dur); s.v = Math.max(s.v, v); s.src = src || s.src; if (S.stack) s.stacks = Math.min(S.stack, s.stacks + 1); }
  if (S.stack && S.onMax && s.stacks >= S.stack) { delete a.st[name]; addStatus(a, S.onMax[0], S.onMax[1], 1, src); if (name === 'chill') fxBurst(a.x, a.y, 0.5, 14, '#cef', 3); }
  if (S.stun && a === Game.player) { a.guard.on = false; }
}
function clearStatus(a, name) { delete a.st[name]; }
function addBuff(a, id, t, mods, extra) {
  const i = a.buffs.findIndex(b => b.id === id); const b = Object.assign({ id, t, max: t, mods: mods || {} }, extra || {});
  if (i >= 0) a.buffs[i] = b; else a.buffs.push(b);
  return b;
}
function hasBuff(a, id) { return a.buffs.find(b => b.id === id); }
function computeMods(a) {
  const m = a.mods; m.spd = 1; m.dmg = (a.dmgMul || 1); m.take = 1; m.crit = 0; m.cdMul = 1; m.costMul = 1; m.regen = 0; m.armor = 0; m.lifesteal = 0; m.enRegen = 1;
  const st = a.st;
  if (st.slow) m.spd *= 1 - clamp(st.slow.v, 0, 0.9);
  if (st.chill) m.spd *= 1 - 0.13 * st.chill.stacks;
  if (st.haste) m.spd *= 1 + st.haste.v;
  if (st.soak) m.spd *= 0.85;
  if (st.mutated) { m.spd *= 0.7; m.take *= 1.25; }
  if (st.weaken) m.dmg *= 0.7;
  if (st.vuln) m.take *= 1 + st.vuln.v;
  if (st.mark) m.take *= 1.2;
  if (st.caged) m.take *= 1.25;
  if (st.regen) m.regen += st.regen.v;
  for (const b of a.buffs) { const k = b.mods; if (k.spd) m.spd *= k.spd; if (k.dmg) m.dmg *= k.dmg; if (k.take) m.take *= k.take; if (k.crit) m.crit += k.crit; if (k.cdMul) m.cdMul *= k.cdMul; if (k.costMul) m.costMul *= k.costMul; if (k.regen) m.regen += k.regen; if (k.armor) m.armor += k.armor; if (k.lifesteal) m.lifesteal += k.lifesteal; if (k.enRegen) m.enRegen *= k.enRegen; }
  if (a.kit && a.kit.passive && a.kit.passive.mods) a.kit.passive.mods(a, m);
  if (a.burnout > 0) m.enRegen *= 0.3;
  if (a.guard.on) m.spd *= 0.45;
  if (a.focus) m.spd *= 0.35;
}
function isStunned(a) { const st = a.st; return !!(st.stun || st.freeze || st.framed || st.caged); }
function isRooted(a) { return isStunned(a) || !!a.st.root; }
function tickStatuses(a, dt) {
  for (const k in a.st) {
    const s = a.st[k]; const S = STATUS[k];
    if (S.dot && s.v) {
      const dmg = s.v * dt * (S.stack ? s.stacks : 1);
      s.acc = (s.acc || 0) + dmg;
      if (s.acc >= 2) { hit(s.src && !s.src.dead ? s.src : null, a, s.acc, { type: S.type || 'true', dot: true, noKb: true, noFlash: true, col: S.col, noCrit: true, status: S.name || (k[0].toUpperCase() + k.slice(1)) }); s.acc = 0; }
    }
    if (k === 'framed' && (Math.abs(a.moveX) + Math.abs(a.moveY) > 0.1) && a.team === 1) { }
    s.t -= dt; if (s.t <= 0) delete a.st[k];
  }
  for (let i = a.buffs.length - 1; i >= 0; i--) { const b = a.buffs[i]; b.t -= dt; if (b.tick) b.tick(a, dt, b); if (b.t <= 0) { a.buffs.splice(i, 1); if (b.onEnd) b.onEnd(a, b); } }
}
// ---------- damage ----------
function hit(src, t, dmg, o = {}) {
  const G = Game;
  if (!t || t.dead || t.kind === 'pickup') return 0;
  if (t.invuln || (t === G.player && G.training.god)) { if (t === G.player && G.training.god) floatText(t.x, t.y, 'GOD', '#ff4', 0.6); return 0; }
  if (t.kind === 'prop') {
    if (!t.destructible) return 0;
    t.hp -= dmg; t.flash = 0.12; if (o.kb) applyKb(src, t, o.kb * 0.2, o);
    if (t.hp <= 0) killActor(t, src);
    return dmg;
  }
  const isPlayerT = t === G.player, isPlayerS = src && (src === G.player || src.owner === G.player);
  // sorcerer-vs-sorcerer durability: duels and rogue fights last long enough for guards, parries and domains to matter
  { const sa = src && (src.owner || src); if (sa && sa.kind === 'sorc' && t.kind === 'sorc' && sa.kit && t.kit && !sa.boss && !t.boss && sa.kit.stats && t.kit.stats) dmg *= 0.55; }
  // domain sure-hit handling
  if (o.sureHit) {
    if (t.veil > 0) { dmg *= 0.08; o.status = null; if (chance(0.2)) floatText(t.x, t.y, 'VEIL', '#9cf', 0.5); }
    if (t.kit && t.kit.sureHitMul !== undefined) dmg *= t.kit.sureHitMul;
    if (t.data.antiDomain) dmg = 0;
    if (t.guard.on && t.en > 0) { dmg *= 0.55; t.en = Math.max(0, t.en - dmg * 0.6); }
    if (dmg <= 0) return 0;
  } else {
    if (t.dodgeT > 0 || t.iframes > 0) { if (!o.dot) floatText(t.x, t.y, 'DODGE', '#9cf', 0.6); return 0; }
    if (t.data.evadeChance && chance(t.data.evadeChance) && !o.dot) { floatText(t.x, t.y, 'EVADE', '#9cf', 0.6); Audio.play('dodge', 1.2, 0.6, t.x, t.y); return 0; }
    // guard
    if (t.guard.on && !o.unblockable && !o.dot && src) {
      const fa = angDiff(t.a, angTo(t.x, t.y, o.x !== undefined ? o.x : src.x, o.y !== undefined ? o.y : src.y));
      const g = t.kit && t.kit.g || {};
      const pierced = src.kit && src.kit.pierceTech && o.melee && (g.type === 'infinity' || g.type === 'barrier');
      if (!pierced && (Math.abs(fa) < 1.9 || g.type === 'infinity' || g.type === 'barrier')) {
        if (g.type === 'infinity' && t.en > 0) { t.en = Math.max(0, t.en - dmg * 0.4); floatText(t.x, t.y, '∞', '#9df', 0.4); Audio.play('block', 1.6, 0.4, t.x, t.y); return 0; }
        const pw = 0.2 * (g.parry || 1);
        if (t.guard.t < pw) { // perfect parry
          floatText(t.x, t.y, 'PARRY!', '#fff', 0.9); Audio.play('parry', 1, 1, t.x, t.y); fxBurst(t.x + Math.cos(t.a) * 0.4, t.y + Math.sin(t.a) * 0.4, 0.6, 16, '#fff', 4);
          t.en = Math.min(t.maxEn, t.en + 12); if (o.melee && src.kind !== 'prop') { addStatus(src, 'stun', 0.9); }
          if (isPlayerT) { G.flash = 0.12; G.flashCol = '#fff'; G.hitstop = Settings.s.hitstop ? 0.08 : 0; Progress.stat('parries', 1); Progress.unlockAch('parry'); }
          if (g.onParry) g.onParry(t, src, o);
          return 0;
        }
        let red = g.red || 0.6; if (t.maxEn > 0 && t.en < 5) red *= 0.5;
        dmg *= 1 - red; if (t.maxEn > 0) t.en = Math.max(0, t.en - dmg * 0.5); o.kb = (o.kb || 0) * 0.25; o.stag = (o.stag || 0) * 0.3;
        Audio.play('block', t.pitch || 1, 0.6, t.x, t.y); if (g.onBlock) g.onBlock(t, src, o, dmg);
        if (!o.dot) floatText(t.x, t.y, 'BLOCK', '#cde', 0.4);
      }
    }
  }
  // outgoing modifiers
  let crit = false;
  if (src && src.mods) {
    dmg *= src.mods.dmg;
    if (src.kit && src.kit.passive && src.kit.passive.modOut) dmg = src.kit.passive.modOut(src, t, dmg, o);
    if (!o.noCrit && !o.dot) {
      let cc = (src.crit || 0) + src.mods.crit;
      if (o.melee && Math.abs(angDiff(t.a, angTo(t.x, t.y, src.x, src.y))) > 2.3 && t.kind !== 'prop') cc += 0.5; // backstab
      if (o.crit || chance(cc)) { crit = true; dmg *= (o.critMul || src.kit && src.kit.critMul || 1.75); }
    }
  }
  if (isPlayerS) dmg *= G.diff.dmgOut; if (isPlayerT) dmg *= G.diff.dmgIn;
  if (o.type !== 'soul' && o.type !== 'true') dmg *= 1 - clamp(t.armor + t.mods.armor, 0, 0.8);
  dmg *= t.mods.take;
  if (t.maxEn > 0 && t.en > t.maxEn * 0.25 && !o.dot) dmg *= 0.9; // energy reinforcement
  if (t.kit && t.kit.passive && t.kit.passive.onHurt) dmg = t.kit.passive.onHurt(t, src, dmg, o);
  if (t.def && t.def.onHurt) dmg = t.def.onHurt(t, src, dmg, o);
  if (dmg <= 0) return 0;
  // shield absorb
  if (t.st.shield) { const ab = Math.min(t.st.shield.v, dmg); t.st.shield.v -= ab; dmg -= ab; if (t.st.shield.v <= 0) delete t.st.shield; if (dmg <= 0) { floatText(t.x, t.y, 'ABSORB', '#cde', 0.5); return 0; } }
  t.hp -= dmg; t.lastHitBy = src; t.hpBarT = 3;
  if (o.type === 'soul') t.maxHp = Math.max(t.maxHp * 0.5, t.maxHp - dmg * 0.15);
  if (!o.noFlash) { t.flash = 0.12; if (t.anim !== 'atk' && t.anim !== 'cast') { t.anim = 'hurt'; t.animT = 0.15; } }
  if (src && src.kind !== 'prop' && t.ai) { t.ai.alert = true; if (!t.ai.target || chance(0.3)) t.ai.target = src.owner && !src.owner.dead ? src : src; }
  // feedback
  if (!o.dot || dmg >= 3) floatText(t.x, t.y, Math.round(dmg) + (crit ? '!' : ''), crit ? '#ffd84a' : (o.col || (isPlayerT ? '#f55' : '#fff')), crit ? 1.0 : 0.7, crit);
  if (!o.dot) {
    const bc = SPR[t.sprite] && SPR[t.sprite].blood || '#900';
    fxBurst(t.x, t.y, 0.5, Math.min(14, 3 + dmg / 4), bc, 3);
    if (crit) Audio.play('crit', 1, 0.8, t.x, t.y);
    else if (!o.silent) Audio.play(o.heavy || dmg > 30 ? 'heavy' : 'hit', t.pitch || 1, 0.7, t.x, t.y);
  }
  // stats
  if (isPlayerS) { G.run.dmgDealt += dmg; if (G.player && t.kind !== 'prop') { G.player.adren = Math.min(100, (G.player.adren || 0) + dmg * 0.18); } if (!o.dot) G.hitMark = crit ? 0.25 : 0.15; }
  if (isPlayerT) {
    G.run.dmgTaken += dmg;
    // screen effects: brief, scaled by the "Damage screen effects" setting; damage-over-time ticks only tint the edges faintly
    const fx = Settings.s.dmgFx; const dotK = o.dot ? 0.3 : 1;
    if (fx > 0) { G.flash = Math.max(G.flash, Math.min(0.4, 0.08 + dmg / 70) * fx * dotK); G.flashCol = o.dot && o.col ? o.col : '#c00'; }
    if (!o.dot) addShake(Math.min(1, dmg / 30) * (0.35 + 0.65 * fx));
    // direction: from the attacker for direct hits (DoT ticks have no meaningful direction)
    if (src && !o.dot) { const sx = o.x !== undefined ? o.x : src.x, sy = o.y !== undefined ? o.y : src.y; G.hurtDirs.push({ a: angTo(t.x, t.y, sx, sy), t: 1, big: dmg >= 15 }); }
    noteHurt(src, dmg, o);
    t.adren = Math.min(100, (t.adren || 0) + dmg * 0.25);
    Audio.play('hurt', 1, 0.6); Progress.noDamage = false;
  }
  if (src && src.kind !== 'prop' && !o.dot && src.adren !== undefined && src !== G.player && src.kit && src.kit.stats && src.kit.stats.en === 0) src.adren = Math.min(100, src.adren + dmg * 0.25);
  // knockback / stagger
  if (o.kb && !o.noKb) applyKb(src, t, o.kb, o);
  if (o.stag) { t.poise -= o.stag * (crit ? 1.5 : 1); if (t.poise <= 0) { t.poise = t.maxPoise; addStatus(t, 'stun', t.boss ? 0.5 : 0.7); floatText(t.x, t.y, 'STAGGER', '#fa4', 0.8); if (t.casting) interruptCast(t); } }
  if (o.status) for (const s of o.status) addStatus(t, s[0], s[1], s[2] !== undefined ? s[2] : 1, src);
  if (src && src.mods && src.mods.lifesteal && !o.dot) healActor(src, dmg * src.mods.lifesteal, true);
  if (src && src.kit && src.kit.passive && src.kit.passive.onHit && !o.dot) src.kit.passive.onHit(src, t, dmg, o);
  if (o.onHit) o.onHit(t, dmg);
  if (t.hp <= 0) {
    if (t.kit && t.kit.passive && t.kit.passive.onDeath && t.kit.passive.onDeath(t, src)) return dmg;
    if (t.data.cannotDie) { t.hp = 1; return dmg; }
    killActor(t, src);
  }
  return dmg;
}
function applyKb(src, t, kb, o) {
  if (t.guard.on && t.kit && t.kit.g && t.kit.g.kbImmune) return;
  if (t.mass >= 50 || (t.transform && t.transform.kbImmune) || t.data.kbImmune) return;
  let ax, ay;
  if (o.kbx !== undefined) { ax = o.kbx; ay = o.kby; }
  else { const fx = o.x !== undefined ? o.x : (src ? src.x : t.x), fy = o.y !== undefined ? o.y : (src ? src.y : t.y); const a = angTo(fx, fy, t.x, t.y); ax = Math.cos(a); ay = Math.sin(a); }
  const k = kb / t.mass; t.vx += ax * k; t.vy += ay * k; t.kbSrc = src;
}
function healActor(a, amt, silent) {
  if (a.dead || amt <= 0) return; const before = a.hp; a.hp = Math.min(a.maxHp, a.hp + amt);
  if (!silent && a.hp - before >= 1) floatText(a.x, a.y, '+' + Math.round(a.hp - before), '#4f8', 0.8);
}
function interruptCast(a) {
  const c = a.casting; if (!c) return; a.casting = null;
  if (c.onInterrupt) c.onInterrupt(a);
  floatText(a.x, a.y, 'INTERRUPTED', '#f84', 1);
}
function killActor(t, src) {
  const G = Game; if (t.dead) return;
  t.dead = true; t.hp = 0; t.deadT = 0; t.anim = 'dead';
  if (t.kind === 'prop') {
    const P = PROPS[t.propKind];
    if (P && P.explode) { G.timers.push({ t: 0.08, fn: () => explode(t.x, t.y, 2.4, 45, src, { type: 'fire', status: [['burn', 3, 5]], env: true }) }); }
    if (P && P.drop && chance(0.6)) addActor(makePickup(choice(['health', 'health', 'energy']), t.x, t.y));
    fxBurst(t.x, t.y, 0.4, 14, '#8a6232', 4); Audio.play('heavy', 1.4, 0.6, t.x, t.y);
    t.solid = false; t.removeMe = true; return;
  }
  if (t.def && t.def.onDeath) t.def.onDeath(t, src);
  Audio.play('die', t.pitch || 1, 0.8, t.x, t.y);
  fxBurst(t.x, t.y, 0.5, 22, SPR[t.sprite] && SPR[t.sprite].blood || '#900', 5);
  if (t.domain) Domains.collapse(t.domain, 'caster');
  for (const s of t.summons) if (!s.dead) { s.life = Math.min(s.life, 0.5); }
  if (t.owner) t.owner.summons = t.owner.summons.filter(s => s !== t);
  const killer = src && src.owner ? src.owner : src;
  if (killer && killer.kit && killer.kit.passive && killer.kit.passive.onKill) killer.kit.passive.onKill(killer, t);
  if (killer && killer.kit && killer.kit.onKillExt && killer.transform) { const b = hasBuff(killer, 'ult'); if (b) { b.t += 2; floatText(killer.x, killer.y, '+2s OVERTIME', '#ffd060', 0.8); } }
  if (G.mode && G.mode.onKill) G.mode.onKill(t, killer);
  if (killer === G.player && t.kind !== 'summon' && t !== G.player) {
    G.kills++; G.run.kills++; const sc = Math.round((t.score || 50) * G.diff.score * (1 + G.player.combo * 0.05)); G.score += sc; G.run.xp += t.xp || 5;
    Progress.stat('kills', 1); if (t.boss) Progress.stat('bossKills', 1); Progress.charStat(G.player.kit.id, 'kills', 1);
    if (G.kills === 1) Progress.unlockAch('firstblood');
    if (chance(t.boss ? 1 : 0.12)) addActor(makePickup(chance(0.5) ? 'health' : 'energy', t.x + rand(-0.2, 0.2), t.y + rand(-0.2, 0.2)));
  }
  if (t === G.player && G.mode && G.mode.onPlayerDeath) G.mode.onPlayerDeath();
}
function explode(x, y, r, dmg, src, o = {}) {
  fxBurst(x, y, 0.5, 40, o.col || '#ff8a20', 7); fxBurst(x, y, 0.5, 20, '#444', 3); addLight(x, y, r * 2.5, o.col || '#ff8a20', 0.4);
  Audio.play(o.sound || 'explode', o.pitch || 1, 1, x, y); addShake(clamp(1.4 - dist(x, y, Game.player.x, Game.player.y) / 8, 0, 1));
  for (const t of queryActors(x, y, r)) {
    if (src && !o.env && !canHit(src, t)) continue;
    if (o.env && src && t === src) { }
    const d = dist(x, y, t.x, t.y); const f = 1 - clamp(d / (r + t.r), 0, 0.7);
    hit(o.env ? null : src, t, dmg * f, { type: o.type || 'phys', kb: o.kb !== undefined ? o.kb : 7, x, y, status: o.status, stag: o.stag || 15, heavy: true, sureHit: o.sureHit });
  }
}
// ---------- particles / fx ----------
function particle() { return PARTPOOL.pop() || {}; }
function fxBurst(x, y, z, n, col, spd = 3, opt = {}) {
  n = Math.round(n * Settings.s.particles); const P = Game.parts;
  if (P.length > 600) return;
  for (let i = 0; i < n; i++) {
    const p = particle(); const a = rand(0, TAU), s = rand(0.3, 1) * spd;
    p.x = x; p.y = y; p.z = z + rand(-0.15, 0.15); p.vx = Math.cos(a) * s * 0.5; p.vy = Math.sin(a) * s * 0.5; p.vz = rand(0.5, 1.5) * s * 0.4 + (opt.up || 0);
    p.life = p.max = rand(0.3, 0.8) * (opt.life || 1); p.col = col; p.size = opt.size || rand(0.6, 1.4); p.grav = opt.grav !== undefined ? opt.grav : 6; p.glow = !!opt.glow;
    P.push(p);
  }
}
function fxTrail(x, y, z, col, opt = {}) {
  if (Settings.s.particles < 0.3 && chance(0.6)) return; if (Game.parts.length > 600) return;
  const p = particle(); p.x = x + rand(-0.05, 0.05); p.y = y + rand(-0.05, 0.05); p.z = z; p.vx = rand(-0.2, 0.2); p.vy = rand(-0.2, 0.2); p.vz = opt.vz || rand(-0.1, 0.3);
  p.life = p.max = opt.life || 0.35; p.col = col; p.size = opt.size || 1; p.grav = opt.grav || 0; p.glow = true; Game.parts.push(p);
}
function fxRing(x, y, r, col, n = 24, z = 0.1) {
  n = Math.round(n * Settings.s.particles) + 4;
  for (let i = 0; i < n; i++) { const a = i / n * TAU; const p = particle(); p.x = x + Math.cos(a) * r * 0.2; p.y = y + Math.sin(a) * r * 0.2; p.z = z; p.vx = Math.cos(a) * r * 2.2; p.vy = Math.sin(a) * r * 2.2; p.vz = 0; p.life = p.max = 0.4; p.col = col; p.size = 1.4; p.grav = 0; p.glow = true; Game.parts.push(p); }
}
function fxLine(x0, y0, x1, y1, col, z = 0.5, n) {
  const d = dist(x0, y0, x1, y1); n = n || Math.ceil(d * 4 * Settings.s.particles) + 2;
  for (let i = 0; i < n; i++) { const t = i / n; const p = particle(); p.x = lerp(x0, x1, t); p.y = lerp(y0, y1, t); p.z = z + rand(-0.04, 0.04); p.vx = rand(-0.3, 0.3); p.vy = rand(-0.3, 0.3); p.vz = 0; p.life = p.max = rand(0.2, 0.4); p.col = col; p.size = 1.3; p.grav = 0; p.glow = true; Game.parts.push(p); }
}
function floatText(x, y, text, col, t = 0.8, big) { if (!Settings.s.dmgNumbers && /^[+\d]/.test(text)) return; Game.floats.push({ x: x + rand(-0.15, 0.15), y: y + rand(-0.15, 0.15), z: 0.9, text: String(text), col, t, max: t, big }); }
function addLight(x, y, r, col, t) { if (!Settings.s.lighting) return; Game.lights.push({ x, y, r, col: hexToRgb(col), t, max: t }); if (Game.lights.length > 12) Game.lights.shift(); }
// damage-source readout for the HUD ("what is hurting me?"): merges repeated ticks from the same source
function noteHurt(src, dmg, o) {
  const G = Game; const s = src && (src.owner && !src.owner.dead ? src.owner : src);
  let label, col = o.col || '#f66';
  if (o.hazard) label = o.hazard;
  else if (o.status) label = o.status + (s && s.name ? ' (' + s.name + ')' : '');
  else if (s) label = s.name || (s.kit && s.kit.name) || 'Enemy';
  else label = 'Damage over time';
  const L = G.hurtLog || (G.hurtLog = []); const e = L.find(x => x.label === label);
  if (e) { e.dmg += dmg; e.t = 2.5; } else { L.unshift({ label, dmg, t: 2.5, col }); if (L.length > 3) L.length = 3; }
}
function addShake(v) { Game.shake = Math.max(Game.shake, v * Settings.s.shake); }
function after(t, fn) { Game.timers.push({ t, fn }); }

// ---------- projectiles ----------
function spawnProj(o) {
  const p = Object.assign({ x: 0, y: 0, z: 0.5, vx: 0, vy: 0, r: 0.15, dmg: 10, life: 2, kind: 'orb', color: '#fff', pierce: 0, hits: null, homing: 0, bounce: 0, kb: 2, size: 0.5, type: 'energy', stag: 5, reflectable: true, grav: 0, vz: 0 }, o);
  p.hits = new Set(); p.team = o.owner ? o.owner.team : 1; Game.projs.push(p); return p;
}
function updateProjectiles(dt) {
  const G = Game, m = G.map;
  for (let i = G.projs.length - 1; i >= 0; i--) {
    const p = G.projs[i];
    p.life -= dt; if (p.delay > 0) { p.delay -= dt; continue; }
    if (p.homing) {
      let tgt = p.target;
      if (!tgt || tgt.dead) { tgt = p.target = nearestEnemyOfTeam(p.team, p.x, p.y, 9, p.owner); }
      if (tgt) { const sp = Math.hypot(p.vx, p.vy); const a0 = Math.atan2(p.vy, p.vx); const a1 = angTo(p.x, p.y, tgt.x, tgt.y); const na = a0 + clamp(angDiff(a0, a1), -p.homing * dt, p.homing * dt); p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp; }
    }
    if (p.accel) { p.vx *= 1 + p.accel * dt; p.vy *= 1 + p.accel * dt; }
    if (p.update) p.update(p, dt);
    const sp = Math.hypot(p.vx, p.vy); const steps = Math.max(1, Math.ceil(sp * dt / 0.12)); const sdt = dt / steps;
    let dead = false;
    for (let s = 0; s < steps && !dead; s++) {
      const nx = p.x + p.vx * sdt, ny = p.y + p.vy * sdt;
      if (p.grav) { p.vz -= p.grav * sdt; p.z += p.vz * sdt; if (p.z <= 0.05) { p.z = 0.05; if (p.onGround) { p.onGround(p); dead = true; break; } } }
      if (mapSolid(m, nx | 0, ny | 0)) {
        if (p.bounce > 0) { p.bounce--; if (mapSolid(m, nx | 0, p.y | 0)) p.vx = -p.vx; if (mapSolid(m, p.x | 0, ny | 0)) p.vy = -p.vy; Audio.play('block', 1.8, 0.2, p.x, p.y); continue; }
        if (p.onWall) p.onWall(p); if (p.explode) explode(p.x, p.y, p.explode.r, p.explode.dmg, p.owner, p.explode);
        fxBurst(p.x, p.y, p.z, 6, p.color, 2); dead = true; break;
      }
      p.x = nx; p.y = ny;
      // barrier zones block
      for (const zn of G.zones) if (zn.blockProj && zn.blockProj(zn, p)) { dead = true; fxBurst(p.x, p.y, p.z, 8, '#cef', 2); Audio.play('block', 2, 0.3, p.x, p.y); break; }
      if (dead) break;
      const near = queryActors(p.x, p.y, p.r + 0.1);
      for (const t of near) {
        if (p.hits.has(t.id) || !t.solid && t.kind !== 'curse' && t.kind !== 'sorc' && t.kind !== 'summon') continue;
        if (t.kind === 'prop' ? !t.destructible && t.solid : false) { if (p.onWall) p.onWall(p); dead = true; break; }
        if (!canHit(p.owner || { team: p.team, st: {} }, t)) continue;
        if (t.flyZ && p.z < 0.2 && !p.aoe) continue;
        // Infinity / reflect
        if (t.guard.on && t.kit && t.kit.g && t.kit.g.type === 'infinity' && t.en > 0) { p.vx *= 0.05; p.vy *= 0.05; p.life = Math.min(p.life, 0.6); p.hits.add(t.id); p.halted = true; t.en -= 2; floatText(t.x, t.y, 'HALT', '#9df', 0.4); continue; }
        if ((t.reflectT > 0 || (t.guard.on && t.guard.t < 0.2 * ((t.kit && t.kit.g && t.kit.g.parry) || 1) && t.kit && t.kit.g && t.kit.g.reflect)) && p.reflectable) {
          p.vx = -p.vx; p.vy = -p.vy; p.owner = t; p.team = t.team; p.hits.clear(); p.hits.add(t.id); p.life = 2; floatText(t.x, t.y, 'REFLECT', '#fff', 0.7); Audio.play('parry', 1.2, 0.8, t.x, t.y); continue;
        }
        p.hits.add(t.id);
        const dm = hit(p.owner, t, p.dmg, { type: p.type, kb: p.kb, kbx: p.vx / (sp || 1), kby: p.vy / (sp || 1), status: p.status, stag: p.stag, x: p.x - p.vx * 0.05, y: p.y - p.vy * 0.05, crit: p.crit, unblockable: p.unblockable, col: p.dmgCol });
        if (p.onHit) p.onHit(p, t, dm);
        if (p.explode) { explode(p.x, p.y, p.explode.r, p.explode.dmg, p.owner, p.explode); dead = true; break; }
        if (p.pierce-- <= 0) { dead = true; break; }
      }
    }
    if (p.trail && !dead) fxTrail(p.x, p.y, p.z, p.trail === true ? p.color : p.trail);
    if (p.light && Settings.s.lighting && G.lights.length < 10 && chance(0.3)) addLight(p.x, p.y, 2.2, p.color, 0.1);
    if (!dead && p.life <= 0) { if (p.onExpire) p.onExpire(p); if (p.explode && !p.noExpireBoom) explode(p.x, p.y, p.explode.r, p.explode.dmg, p.owner, p.explode); dead = true; }
    if (dead) G.projs.splice(i, 1);
  }
}
function nearestEnemyOfTeam(team, x, y, range, self) {
  let best = null, bd = range * range;
  for (const a of Game.actors) {
    if (a.dead || a.team === team || a.team === -1 || a === self) continue; if (a.kind !== 'sorc' && a.kind !== 'curse' && a.kind !== 'summon') continue;
    const d = dist2(x, y, a.x, a.y); if (d < bd && losClear(x, y, a.x, a.y)) { bd = d; best = a; }
  }
  return best;
}
// ---------- movement / physics ----------
function moveActor(a, dx, dy) {
  const m = Game.map, r = a.r;
  const blocked = (x, y) => mapSolid(m, Math.floor(x - r), Math.floor(y - r)) || mapSolid(m, Math.floor(x + r), Math.floor(y - r)) || mapSolid(m, Math.floor(x - r), Math.floor(y + r)) || mapSolid(m, Math.floor(x + r), Math.floor(y + r));
  let hitWall = false;
  const nx = a.x + dx; if (!blocked(nx, a.y)) a.x = nx; else { hitWall = true; if (a.ai || a === Game.player) tryAutoDoor(a, nx, a.y); }
  const ny = a.y + dy; if (!blocked(a.x, ny)) a.y = ny; else { hitWall = true; if (a.ai || a === Game.player) tryAutoDoor(a, a.x, ny); }
  return hitWall;
}
function tryAutoDoor(a, x, y) {
  if (a === Game.player) return; // player uses Interact
  const m = Game.map; const cx = Math.floor(x + Math.sign(x - a.x) * a.r), cy = Math.floor(y + Math.sign(y - a.y) * a.r);
  for (const [ix, iy] of [[cx, cy], [Math.floor(x), Math.floor(y)]]) { const d = m.doors.get(iy * m.w + ix); if (d && !d.lock && d.target === 0) { d.target = 1; Audio.play('door', 1, 0.6, ix, iy); } }
}
function physicsActor(a, dt) {
  // knockback velocity
  if (a.vx || a.vy) {
    const sp = Math.hypot(a.vx, a.vy);
    const hitWall = moveActor(a, a.vx * dt, a.vy * dt);
    if (hitWall && sp > 6.5 && a.kind !== 'prop') { // wall slam: environmental damage
      const slam = (sp - 5.5) * 2.6 * (a.kbSrc && a.kbSrc.kit && a.kbSrc.kit.slamMul || 1);
      hit(a.kbSrc || null, a, slam, { type: 'phys', noKb: true, stag: 20, noCrit: true, heavy: true }); fxBurst(a.x, a.y, 0.5, 10, '#aaa', 3); addShake(0.3);
      floatText(a.x, a.y, 'SLAM', '#fa4', 0.7); a.vx = 0; a.vy = 0;
    }
    const f = Math.pow(0.0025, dt); a.vx *= f; a.vy *= f; if (Math.abs(a.vx) < 0.05) a.vx = 0; if (Math.abs(a.vy) < 0.05) a.vy = 0;
  }
  // intended movement
  if (!isRooted(a) && (a.moveX || a.moveY)) {
    let sp = a.spd * a.mods.spd;
    const fl = hazardAt(a.x, a.y); if (fl === HZ.WATER && !a.flyZ) sp *= 0.75;
    if (a.dashT > 0) sp = a.dashSpd || 14;
    const before = a.x + a.y;
    moveActor(a, a.moveX * sp * dt, a.moveY * sp * dt);
    a.walk += Math.abs(a.x + a.y - before);
  }
  // hazard floor damage
  const hz = hazardAt(a.x, a.y);
  if (hz && !a.flyZ && a.kind !== 'prop' && a.kind !== 'pickup' && a.dashT <= 0 && a.dodgeT <= 0) {
    const H = HAZARD_INFO[hz];
    if (H.dps && !a.immune[H.status[0]] && !(a.immune.lava && hz === HZ.LAVA)) {
      a.hzAcc = (a.hzAcc || 0) + H.dps * dt;
      if (a === Game.player) Game.hazardWarn = { name: H.name, col: H.glow, t: 0.25 };
      if (a.hzAcc >= 4) { hit(null, a, a.hzAcc, { type: 'true', noKb: true, noCrit: true, dot: true, col: H.glow, hazard: H.name }); a.hzAcc = 0; addStatus(a, H.status[0], H.status[1], H.status[2]); }
    } else if (!H.dps) addStatus(a, H.status[0], H.status[1], H.status[2]);
  }
}
function hazardAt(x, y) { const m = Game.map; const i = (y | 0) * m.w + (x | 0); return m.floor[i] || 0; }
function separateActors() {
  for (const a of Game.actors) {
    if (a.dead || !a.solid || a.kind === 'pickup' || a.mass >= 50) continue;
    const near = queryActors(a.x, a.y, a.r);
    for (const b of near) {
      if (b === a || !b.solid || b.kind === 'pickup') continue;
      if (a.flyZ !== b.flyZ && (a.flyZ || b.flyZ)) continue;
      const d = dist(a.x, a.y, b.x, b.y) || 0.001; const ov = a.r + b.r - d; if (ov <= 0) continue;
      const nx = (a.x - b.x) / d, ny = (a.y - b.y) / d;
      const w = b.mass >= 50 ? 1 : 0.5;
      moveActor(a, nx * ov * w, ny * ov * w);
    }
  }
}
// ---------- doors / interactions ----------
function updateDoors(dt) {
  const m = Game.map;
  for (const [i, d] of m.doors) {
    if (d.open !== d.target) { d.open = d.target > d.open ? Math.min(1, d.open + dt * 2) : Math.max(0, d.open - dt * 2); }
    if (d.open >= 1 && d.target === 1) { d.t += dt; if (d.t > 6) { // auto close if clear
      const x = i % m.w + 0.5, y = Math.floor(i / m.w) + 0.5;
      if (!queryActors(x, y, 0.6).filter(a => a.solid && a.kind !== 'prop').length) { d.target = 0; d.t = 0; Audio.play('door', 0.9, 0.4, x, y); } } }
  }
}
function interact(p) {
  const m = Game.map; const G = Game;
  for (let s = 0.4; s <= 1.5; s += 0.25) {
    const x = Math.floor(p.x + Math.cos(p.a) * s), y = Math.floor(p.y + Math.sin(p.a) * s); const i = y * m.w + x;
    if (m.doors.has(i)) {
      const d = m.doors.get(i);
      if (d.lock && !G.keys[d.lock]) { G.msg('Locked — find the ' + d.lock.toUpperCase() + ' seal key', '#f66'); Audio.play('locked'); return true; }
      if (d.lock && G.keys[d.lock]) { d.lock = null; G.msg('Unsealed with the ' + 'key', '#fd6'); }
      d.target = d.target ? 0 : 1; d.t = 0; Audio.play('door'); return true;
    }
    if (m.secrets.has(i) && !m.found.has(i)) {
      m.found.add(i); m.secrets.delete(i); Audio.play('door', 0.6); G.msg('SECRET FOUND!', '#ffd84a'); Audio.play('secret');
      after(0.5, () => { m.cells[i] = 0; fxBurst(x + 0.5, y + 0.5, 0.5, 20, '#998', 3); });
      G.run.secrets++; Progress.stat('secrets', 1); Progress.unlockAch('secret'); return true;
    }
    if (m.cells[i]) break;
  }
  // gate / props
  for (const a of queryActors(p.x + Math.cos(p.a) * 0.8, p.y + Math.sin(p.a) * 0.8, 0.8)) {
    if (a.propKind === 'gate') { if (G.mode && G.mode.tryExit) G.mode.tryExit(); return true; }
  }
  return false;
}
