// ===== domains.js — domain expansion engine: casting, barriers, sure-hit, clashes, veils, burnout =====
let DOMID = 1;
function Dhit(D, t, dmg, o = {}) {
  if (!t || t.dead || t.data.antiDomain) return 0;
  return hit(D.caster, t, dmg, Object.assign({ sureHit: true, noCrit: true, noKb: true, silent: true, noFlash: dmg < 6 }, o));
}
function Dstat(D, t, name, dur, v) {
  if (!t || t.dead || t.data.antiDomain || t.veil > 0) return;
  if (t.kit && t.kit.sureHitMul !== undefined && Math.random() > t.kit.sureHitMul) return;
  addStatus(t, name, dur, v, D.caster);
}
const Domains = {
  ready(a) {
    const f = a.k && a.k.f; if (!f) return false;
    if (a.domain || a.casting || a.st.sealed || isStunned(a)) return false;
    if (a.burnout > 0 && f.type !== 'transform') return false;
    if ((a.cd.f || 0) > 0) return false;
    if (a.transform) return false;
    if (f.adren) return a.adren >= 100 || (a === Game.player && Game.training.infEnergy);
    if (a === Game.player && Game.training.infEnergy) return true;
    return a.en >= f.cost;
  },
  // F key: expand if ready; otherwise, if inside an enemy domain, raise a Hollow Veil
  press(a) {
    if (Domains.ready(a)) return Domains.expand(a);
    const enemyD = Domains.enemyDomainAt(a);
    if (enemyD && a.veil <= 0 && a.maxEn > 0) {
      if (a.en >= 20 || (a === Game.player && Game.training.infEnergy)) { if (!(a === Game.player && Game.training.infEnergy)) a.en -= 20; a.veil = 5; floatText(a.x, a.y, 'HOLLOW VEIL', '#9cf', 1); Audio.play('block', 0.5, 0.8, a.x, a.y); fxRing(a.x, a.y, 1, '#9cf'); if (a === Game.player) Progress.unlockAch('veil'); return true; }
    }
    if (a === Game.player) {
      const f = a.k.f;
      if (a.st.sealed) Game.msg('Your domain is sealed!', '#888', 1);
      else if (a.transform) Game.msg('Already transformed', '#888', 0.8);
      else if ((a.cd.f || 0) > 0) Game.msg((f.type === 'transform' ? 'Ultimate' : 'Domain') + ' recharging: ' + Math.ceil(a.cd.f) + 's', '#888', 1);
      else if (a.burnout > 0) Game.msg('Burnout — cannot expand', '#f84', 1);
      else if (f.adren) Game.msg('Adrenaline ' + Math.floor(a.adren) + '/100', '#fa4', 1);
      else Game.msg('Need ' + f.cost + ' energy', '#6cf', 1);
    }
    return false;
  },
  enemyDomainAt(a) { for (const D of Game.domains) if (D.active && D.caster.team !== a.team && dist(a.x, a.y, D.x, D.y) < D.r) return D; return null; },
  expand(a) {
    const f = a.k.f; const isP = a === Game.player;
    if (!(isP && Game.training.infEnergy)) { if (f.adren) a.adren = 0; else a.en -= f.cost; }
    a.cd.f = isP && Game.training.noCd ? 1 : f.cd;
    if (f.type === 'transform') {
      const D = { caster: a, def: f, transform: true };
      Game.banner = { text: f.name.toUpperCase(), sub: 'ULTIMATE TRANSFORMATION', col: f.color, t: 2 };
      Audio.play('domainOpen', a.pitch || 1, isP ? 1 : 0.7, a.x, a.y); addShake(0.6); fxBurst(a.x, a.y, 0.5, 40, f.color, 6); fxRing(a.x, a.y, 3, f.color);
      if (isP) { Game.flash = 0.35; Game.flashCol = f.color; AB.fp(a, 'sign', 0.6); Progress.stat('domains', 1); Game.run.domains++; Progress.unlockAch('domain'); Progress.charStat(a.kit.id, 'domains', 1); }
      f.start(D);
      return true;
    }
    // casting phase (1s hand sign) — interruptible
    const castT = a.boss ? 1.2 : 0.9;
    a.casting = { t: castT, every: 0.1, acc: 0, domainCast: true, fn: () => fxRing(a.x, a.y, 0.8, f.color, 8, 0.6), onEnd: () => Domains.open(a), onInterrupt: (x) => { x.cd.f = 8; floatText(x.x, x.y, 'DOMAIN FAILED', '#f84', 1.2); Game.domainCasting = null; } };
    Game.domainCasting = { a, t: castT, max: castT, def: f };
    Audio.play('domainCast', a.pitch || 1, 1, a.x, a.y);
    if (isP) AB.fp(a, 'sign', castT + 0.2);
    Game.banner = { text: 'DOMAIN EXPANSION', sub: (isP ? '' : a.name + ': ') + f.name, col: f.color, t: castT + 0.4, cast: true };
    return true;
  },
  // every field a domain ever gets is declared here, so all domains share one object shape (the renderer and AI stay optimised)
  make(a, f) {
    return { id: DOMID++, caster: a, def: f, x: a.x, y: a.y, r: f.r, t: 0, max: f.dur, data: {}, acc: 0, acc2: 0, open: f.type === 'open', active: true, openT: 0, inside: new Set(), outside: new Set(), barrierHp: 140 + (f.strength || 50) * 2,
      closing: 0, started: false, clash: null, zone: null, wallTex: null, every: null, every2: null, left: null, randPoint: null, targets: null, projSide: new WeakMap() };
  },
  open(a) {
    const f = a.k.f; Game.domainCasting = null; if (a.dead) return;
    const D = Domains.make(a, f);
    D.every = (iv, fn) => { D.acc += Game.dtStep; if (D.acc >= iv) { D.acc -= iv; fn(); } };
    D.every2 = (iv, fn) => { D.acc2 += Game.dtStep; if (D.acc2 >= iv) { D.acc2 -= iv; fn(); } };
    D.left = () => Math.max(0, D.max - D.t);
    D.randPoint = () => { for (let i = 0; i < 20; i++) { const ang = rand(0, TAU), rr = rand(0.5, D.r * 0.8); const x = D.x + Math.cos(ang) * rr, y = D.y + Math.sin(ang) * rr; if (!mapSolid(Game.map, x | 0, y | 0)) return { x, y }; } return { x: D.caster.x, y: D.caster.y }; };
    D.targets = (props) => { const out = []; for (const t of Game.actors) { if (t.dead) continue; if (props && t.kind === 'prop' && t.destructible && dist(t.x, t.y, D.x, D.y) < D.r) { out.push(t); continue; } if (!isEnemyOf(a, t)) continue; if (D.open ? dist(t.x, t.y, D.x, D.y) < D.r : D.inside.has(t.id)) out.push(t); } return out; };
    for (const t of Game.actors) if (!t.dead && t.kind !== 'pickup' && t.kind !== 'prop' && dist(t.x, t.y, D.x, D.y) < D.r) D.inside.add(t.id);
    a.domain = D; Game.domains.push(D);
    if (!D.open) D.zone = AB.zone({ x: D.x, y: D.y, r: D.r, t: 1e9, kind: 'domainBarrier', domain: D, blockProj: (z, p) => {
      const inNow = dist(p.x, p.y, D.x, D.y) < D.r; const was = D.projSide.get(p); // which side each projectile started on (kept off the projectile, whose shape must not change)
      if (was === undefined) { D.projSide.set(p, inNow); return false; }
      if (was !== inNow) { if (inNow) { D.barrierHp -= p.dmg; fxBurst(p.x, p.y, p.z, 6, f.color, 2); if (D.barrierHp <= 0) Domains.collapse(D, 'broken'); } return true; }
      return false; } });
    Audio.play('domainOpen', a.pitch || 1, 1, a.x, a.y); addShake(0.9); fxRing(D.x, D.y, D.r, f.color, 40, 0.5);
    const isP = a === Game.player;
    if (isP) { Progress.stat('domains', 1); Game.run.domains++; Progress.unlockAch('domain'); Progress.charStat(a.kit.id, 'domains', 1); }
    if (dist(Game.player.x, Game.player.y, D.x, D.y) < D.r) { Game.flash = 0.5; Game.flashCol = f.color; Music.override = 'domain'; }
    Game.banner = { text: f.name.toUpperCase(), sub: isP ? 'DOMAIN EXPANSION' : 'ENEMY DOMAIN — clash with F, raise a Hollow Veil (F), or break the barrier', col: f.color, t: 2.4 };
    // clash detection: any active hostile domain overlapping
    const rival = Game.domains.find(o => o !== D && o.active && !o.clash && o.caster.team !== a.team && dist(o.x, o.y, D.x, D.y) < o.r + D.r * 0.5);
    if (rival) Domains.startClash(D, rival);
    else { D.started = true; if (f.start) f.start(D); }
  },
  power(D, newer) {
    const a = D.caster, f = D.def;
    let p = (f.strength || 50) * (0.6 + 0.4 * clamp(a.maxEn > 0 ? a.en / a.maxEn + 0.3 : 1, 0, 1));
    p *= Math.pow(Math.max(60, a.maxEn) / 140, 0.25);
    if (f.envTheme && Game.map && Game.map.theme === f.envTheme) p *= 1.15;
    if (D.open) p *= 1.1;
    if (f.clashBonus) p *= f.clashBonus;
    if (f.random) p *= 1 + rand(-f.random, f.random);
    if (newer) p *= 1.05; // timing: refining over an existing domain
    if (a.hp < a.maxHp * 0.3) p *= 0.9;
    return p;
  },
  startClash(D1, D2) {
    const C = { a: D1, b: D2, t: 0, dur: 3.2, meter: 0.5, pa: Domains.power(D1, true), pb: Domains.power(D2, false), pressA: 0, pressB: 0 };
    D1.clash = C; D2.clash = C; Game.clash = C;
    Game.banner = { text: 'DOMAIN CLASH', sub: D1.def.name + '  vs  ' + D2.def.name, col: '#fff', t: 2, clash: true };
    Audio.play('clash', 1, 1); addShake(1); Game.flash = 0.4; Game.flashCol = '#fff';
    if (D1.caster === Game.player || D2.caster === Game.player) Game.msg((Touch.active() ? 'TAP [' : 'MASH [') + actLabel('domain') + '] TO OVERWHELM!', '#fff', 3);
  },
  updateClash(C, dt) {
    C.t += dt; const G = Game;
    const total = C.pa + C.pb; let drift = (C.pa - C.pb) / total * 0.22;
    const pIsA = C.a.caster === G.player, pIsB = C.b.caster === G.player;
    const skill = G.diff.aiSkill;
    // inputs
    if (pIsA || pIsB) { if (Input.hit('domain')) { if (pIsA) C.meter += 0.035; else C.meter -= 0.035; Audio.play('clash', rand(0.9, 1.2), 0.25); } }
    for (const side of ['a', 'b']) { const D = C[side]; if (D.caster === G.player) continue; const rate = (D.caster.boss ? 6 : 4) + skill * 5; if (Math.random() < rate * dt) C.meter += side === 'a' ? 0.035 : -0.035; }
    C.meter = clamp(C.meter + drift * dt, 0, 1);
    if (Math.random() < 0.3) { const D = Math.random() < C.meter ? C.a : C.b; fxBurst(lerp(C.a.x, C.b.x, C.meter), lerp(C.a.y, C.b.y, C.meter), 0.6, 3, D.def.color, 3); }
    if (C.t >= C.dur || C.meter <= 0 || C.meter >= 1) {
      const win = C.meter >= 0.5 ? C.a : C.b, lose = win === C.a ? C.b : C.a;
      win.clash = null; lose.clash = null; G.clash = null;
      Domains.collapse(lose, 'clash'); lose.caster.burnout = 6; lose.caster.en *= 0.5;
      win.t = 0; win.started = true; if (win.def.start) win.def.start(win);
      G.banner = { text: win.def.name.toUpperCase(), sub: 'WINS THE CLASH', col: win.def.color, t: 2 }; Audio.play('domainOpen', win.caster.pitch || 1, 0.8);
      if (win.caster === G.player) { G.run.clashesWon++; Progress.stat('clashesWon', 1); Progress.unlockAch('clash'); }
    }
  },
  collapse(D, reason) {
    if (!D.active) return; D.active = false; D.closing = 0.6;
    if (D.clash) { const C = D.clash; const other = C.a === D ? C.b : C.a; other.clash = null; Game.clash = null; other.t = 0; other.started = true; if (other.def.start) other.def.start(other); }
    if (D.def.end && D.started) try { D.def.end(D); } catch (e) { }
    D.caster.domain = null; if (D.zone) D.zone.t = 0;
    if (reason === 'time' && !D.caster.dead) D.caster.burnout = Math.max(D.caster.burnout, 4);
    Audio.play('domainEnd', 1, 0.9, D.x, D.y); fxRing(D.x, D.y, D.r, D.def.color, 30, 0.5);
    const msgs = { broken: 'BARRIER BROKEN', confiscated: 'DOMAIN CONFISCATED', clash: 'DOMAIN SHATTERED', caster: 'DOMAIN COLLAPSES' };
    if (msgs[reason]) Game.msg(msgs[reason] + ': ' + D.def.name, D.def.color, 2);
    if (!Game.domains.some(o => o.active && dist(Game.player.x, Game.player.y, o.x, o.y) < o.r)) Music.override = null;
  },
  update(dt) {
    const G = Game;
    if (G.clash) Domains.updateClash(G.clash, dt);
    for (let i = G.domains.length - 1; i >= 0; i--) {
      const D = G.domains[i];
      if (!D.active) { D.closing -= dt; if (D.closing <= 0) G.domains.splice(i, 1); continue; }
      D.openT = Math.min(1, D.openT + dt * 1.8);
      if (D.caster.dead) { Domains.collapse(D, 'caster'); continue; }
      if (D.clash) continue; // suspended during clash
      D.t += dt;
      if (D.t >= D.max) { Domains.collapse(D, 'time'); continue; }
      // barrier membership & trapping (closed domains)
      if (!D.open) for (const t of G.actors) {
        if (t.dead || t.kind === 'pickup' || t.kind === 'prop') continue;
        let ins = D.inside.has(t.id);
        if (!ins && !D.outside.has(t.id)) { ins = dist(t.x, t.y, D.x, D.y) < D.r; (ins ? D.inside : D.outside).add(t.id); }
        const d = dist(t.x, t.y, D.x, D.y) || 0.001;
        if (ins && d > D.r - t.r) { const k = (D.r - t.r) / d; t.x = D.x + (t.x - D.x) * k; t.y = D.y + (t.y - D.y) * k; t.vx *= -0.3; t.vy *= -0.3; }
        else if (!ins && d < D.r + t.r) { const k = (D.r + t.r) / d; const nx = D.x + (t.x - D.x) * k, ny = D.y + (t.y - D.y) * k; if (!mapSolid(G.map, nx | 0, ny | 0)) { t.x = nx; t.y = ny; } }
      }
      try { if (D.def.tick) D.def.tick(D, dt); } catch (e) { console.error(e); }
      // ambient particles
      if (Math.random() < 0.6 * Settings.s.particles) { const ang = rand(0, TAU), rr = rand(0, D.r); fxTrail(D.x + Math.cos(ang) * rr, D.y + Math.sin(ang) * rr, rand(0, 1), D.def.color, { vz: rand(-0.2, 0.6), life: 0.8 }); }
    }
  },
  playerDomain() {
    const p = Game.player; if (!p) return null; let best = null;
    for (const D of Game.domains) { if (dist(p.x, p.y, D.x, D.y) < D.r) { if (!best || D.active) best = D; } }
    return best;
  },
};
