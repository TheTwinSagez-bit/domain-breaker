// ===== abilities.js — reusable technique primitives used by every fighter and boss =====
const AB = {
  fp(a, act, dur = 0.3) { a.fp.act = act; a.fp.t = 0; a.fp.dur = dur; a.anim = act === 'primary' || act === 'melee' ? 'atk' : 'cast'; a.animT = Math.max(0.2, dur); },
  dirOf(a) { return a.a; },
  // actor nearest the aim line (crosshair) within range
  crosshair(a, range = 12, cone = 0.16) {
    let best = null, bs = 1e9;
    for (const t of Game.actors) {
      if (!canHit(a, t) || t.kind === 'prop') continue;
      const d = dist(a.x, a.y, t.x, t.y); if (d > range) continue;
      const da = Math.abs(angDiff(a.a, angTo(a.x, a.y, t.x, t.y))); const tol = cone + Math.atan2(t.r, d);
      if (da > tol) continue; if (!losClear(a.x, a.y, t.x, t.y)) continue;
      const s = da * 4 + d * 0.1; if (s < bs) { bs = s; best = t; }
    }
    if (!best && a.ai && a.ai.target && !a.ai.target.dead && dist(a.x, a.y, a.ai.target.x, a.ai.target.y) < range) best = a.ai.target;
    return best;
  },
  // world point targeted (enemy under crosshair, or where aim ray meets wall / max range)
  point(a, range = 9) {
    const t = AB.crosshair(a, range, 0.2); if (t) return { x: t.x, y: t.y, t };
    const m = Game.map; let x = a.x, y = a.y; const dx = Math.cos(a.a) * 0.1, dy = Math.sin(a.a) * 0.1;
    for (let i = 0; i < range * 10; i++) { if (mapSolid(m, (x + dx) | 0, (y + dy) | 0)) break; x += dx; y += dy; }
    return { x, y, t: null };
  },
  rift(a) {
    if (a === Game.player) { const w = (a.kit.riftWindow || 0.07) * (a.data.riftBonus || 1); return !!a.freshClick && a.riftAt > 0 && Math.abs(Game.time - a.riftAt) <= w; }
    return chance(a.kit && a.kit.aiRift || 0.04);
  },
  melee(a, o) {
    const range = o.range || 1.4, arc = o.arc || 1.3; const G = Game;
    const isRift = o.primary && !o.noRift && AB.rift(a);
    AB.fp(a, 'primary', o.anim || 0.28);
    Audio.play(o.sound || 'swing', (a.pitch || 1) * (o.pitch || 1), 0.7, a.x, a.y);
    let hitAny = false;
    const cands = queryActors(a.x + Math.cos(a.a) * range * 0.5, a.y + Math.sin(a.a) * range * 0.5, range * 0.6 + 0.4);
    let n = 0;
    for (const t of cands) {
      if (!canHit(a, t)) continue;
      const d = dist(a.x, a.y, t.x, t.y); if (d > range + t.r) continue;
      if (Math.abs(angDiff(a.a, angTo(a.x, a.y, t.x, t.y))) > arc / 2 + Math.atan2(t.r, Math.max(d, 0.1))) continue;
      if (!losClear(a.x, a.y, t.x, t.y)) continue;
      let dmg = o.dmg * (o.finisher ? 1.6 : 1);
      const opts = { type: o.type || 'phys', melee: true, kb: (o.kb || 2) * (isRift ? 3 : 1) * (a.kit && a.kit.kbMul || 1), stag: (o.stag || 8) * (isRift ? 4 : 1), status: o.status, crit: o.crit || isRift, critMul: isRift ? 2.5 : o.critMul, unblockable: o.unblockable || isRift, onHit: o.onHitT, heavy: o.heavy };
      if (isRift) opts.critMul = 2.5;
      const dm = hit(a, t, dmg, opts); n++;
      if (t.kind !== 'prop') hitAny = true;
      if (o.onHit) o.onHit(t, dm);
      fxBurst(t.x, t.y, 0.5, isRift ? 26 : 6, isRift ? '#e01030' : (o.col || '#fff'), isRift ? 6 : 3);
      if (o.single) break;
      if (o.max && n >= o.max) break;
    }
    if (hitAny) {
      if (o.primary) {
        a.combo = (a.comboT > 0 ? a.combo : 0) + 1; a.comboT = 1.4; a.riftAt = G.time + (a.kit && a.kit.riftRhythm || 0.42);
        if (a === G.player) { G.run.maxCombo = Math.max(G.run.maxCombo, a.combo); if (a.combo >= 20) Progress.unlockAch('combo20'); }
      }
      if (isRift) {
        floatText(a.x + Math.cos(a.a), a.y + Math.sin(a.a), 'RIFT FLASH', '#ff2040', 1.3, true); Audio.play('rift', 1, 1);
        addShake(0.8); if (Settings.s.hitstop) G.hitstop = 0.11; addLight(a.x + Math.cos(a.a), a.y + Math.sin(a.a), 5, '#ff2040', 0.3);
        addBuff(a, 'zone', 8, { dmg: 1.1, enRegen: 1.6 }); a.en = Math.min(a.maxEn, a.en + 15);
        if (a === G.player) { G.run.rifts++; Progress.stat('rifts', 1); Progress.unlockAch('rift'); G.flash = 0.15; G.flashCol = '#200'; if (G.run.rifts >= 5) Progress.unlockAch('rift5'); }
        if (a.kit && a.kit.passive && a.kit.passive.onRift) a.kit.passive.onRift(a);
      } else if (Settings.s.hitstop && a === G.player) G.hitstop = Math.max(G.hitstop, 0.025);
      if (o.heavy) addShake(0.25);
    }
    return hitAny;
  },
  proj(a, o) {
    const n = o.count || 1, sp = o.spread || 0; const ps = [];
    for (let i = 0; i < n; i++) {
      const ang = a.a + (n > 1 ? (i / (n - 1) - 0.5) * sp : 0) + (o.jitter ? rand(-o.jitter, o.jitter) : 0);
      const spd = o.speed || 12;
      const p = spawnProj(Object.assign({}, o, {
        owner: a, x: a.x + Math.cos(ang) * 0.35, y: a.y + Math.sin(ang) * 0.35, z: o.z !== undefined ? o.z : 0.45, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        color: o.color || (a.kit && a.kit.vis.fx) || '#fff', delay: (o.stagger || 0) * i,
      }));
      if (o.target === true) p.target = AB.crosshair(a, 14, 0.4);
      ps.push(p);
    }
    if (!o.noAnim) AB.fp(a, o.anim || 'secondary', 0.25);
    if (o.sound !== null) Audio.play(o.sound || 'shoot', (a.pitch || 1) * (o.pitch || 1), 0.6, a.x, a.y);
    return ps;
  },
  beam(a, o) {
    const len = o.len || 12, w = o.width || 0.35; const m = Game.map;
    let ex = a.x, ey = a.y; const dx = Math.cos(a.a), dy = Math.sin(a.a); let L = 0;
    for (; L < len; L += 0.1) { const nx = a.x + dx * L, ny = a.y + dy * L; if (!o.throughWalls && mapSolid(m, nx | 0, ny | 0)) break; ex = nx; ey = ny; }
    const hitList = [];
    for (const t of Game.actors) {
      if (!canHit(a, t)) continue;
      const rx = t.x - a.x, ry = t.y - a.y; const proj = rx * dx + ry * dy; if (proj < 0 || proj > L) continue;
      const perp = Math.abs(rx * dy - ry * dx); if (perp > w + t.r) continue; hitList.push([proj, t]);
    }
    hitList.sort((p, q) => p[0] - q[0]);
    let n = 0;
    for (const [, t] of hitList) { hit(a, t, o.dmg, { type: o.type || 'energy', kb: o.kb || 4, kbx: dx, kby: dy, stag: o.stag || 12, status: o.status, x: a.x, y: a.y, unblockable: o.unblockable }); if (o.onHit) o.onHit(t); n++; if (!o.pierce && n >= 1) { ex = t.x; ey = t.y; break; } }
    fxLine(a.x + dx * 0.4, a.y + dy * 0.4, ex, ey, o.color || '#fff', 0.45);
    if (o.color2) fxLine(a.x + dx * 0.4, a.y + dy * 0.4, ex, ey, o.color2, 0.5);
    addLight(ex, ey, 3, o.color || '#fff', 0.2);
    if (!o.noAnim) AB.fp(a, 'cast', 0.35);
    Audio.play(o.sound || 'laser', a.pitch || 1, 0.7, a.x, a.y);
    return { x: ex, y: ey, hits: n };
  },
  aoe(a, x, y, o) {
    const r = o.r || 2; let n = 0;
    for (const t of queryActors(x, y, r)) {
      if (!canHit(a, t)) continue; if (o.filter && !o.filter(t)) continue;
      hit(a, t, o.dmg, { type: o.type || 'energy', kb: o.kb !== undefined ? o.kb : 5, x, y, status: o.status, stag: o.stag || 10, sureHit: o.sureHit, unblockable: o.unblockable, melee: o.melee, noCrit: o.noCrit, heavy: o.heavy, silent: o.silent });
      if (o.onHit) o.onHit(t); n++;
    }
    if (!o.noFx) { fxRing(x, y, r, o.color || '#fff', 20, o.z || 0.1); fxBurst(x, y, 0.3, 10, o.color || '#fff', 3); addLight(x, y, r * 2, o.color || '#fff', 0.25); }
    if (o.sound) Audio.play(o.sound, a.pitch || 1, 0.8, x, y);
    if (o.shake) addShake(o.shake);
    return n;
  },
  dash(a, o) {
    const ang = o.ang !== undefined ? o.ang : a.a; a.dashT = o.time || 0.2; a.dashSpd = o.speed || 16; a.dashDir = ang; a.iframes = Math.max(a.iframes, o.iframes || 0);
    a.moveX = Math.cos(ang); a.moveY = Math.sin(ang); a.dashHits = new Set(); a.dashHit = o.dmg ? o : null;
    Audio.play(o.sound || 'dash', a.pitch || 1, 0.7, a.x, a.y); AB.fp(a, o.anim || 'primary', o.time || 0.2);
  },
  blink(a, d, ang) {
    ang = ang === undefined ? a.a : ang; const m = Game.map; let x = a.x, y = a.y;
    for (let s = 0; s < d; s += 0.1) { const nx = a.x + Math.cos(ang) * s, ny = a.y + Math.sin(ang) * s; if (mapSolid(m, (nx - a.r) | 0, ny | 0) || mapSolid(m, (nx + a.r) | 0, ny | 0) || mapSolid(m, nx | 0, (ny - a.r) | 0) || mapSolid(m, nx | 0, (ny + a.r) | 0)) break; x = nx; y = ny; }
    fxBurst(a.x, a.y, 0.5, 12, a.kit ? a.kit.vis.fx : '#fff', 3); a.x = x; a.y = y; fxBurst(x, y, 0.5, 12, a.kit ? a.kit.vis.fx : '#fff', 3);
  },
  teleport(a, x, y) { if (mapSolid(Game.map, x | 0, y | 0)) return false; fxBurst(a.x, a.y, 0.5, 12, '#fff', 3); a.x = x; a.y = y; fxBurst(x, y, 0.5, 12, '#fff', 3); return true; },
  summon(a, type, o = {}) {
    const max = (o.max || 2) + (a.kit && a.kit.extraSummons || 0);
    const mine = a.summons.filter(s => !s.dead && s.etype === type);
    if (mine.length >= max) { mine[0].life = 0; }
    const ang = a.a + (o.offA || 0); let x = a.x + Math.cos(ang) * (o.dist || 1), y = a.y + Math.sin(ang) * (o.dist || 1);
    if (o.at) { x = o.at.x; y = o.at.y; }
    if (mapSolid(Game.map, x | 0, y | 0)) { x = a.x; y = a.y; }
    const s = addActor(makeSummon(type, a, x, y, o)); s.a = a.a;
    fxBurst(x, y, 0.4, 16, o.col || (a.kit ? a.kit.vis.fx : '#fff'), 3); Audio.play('summon', (a.pitch || 1) * (o.pitch || 1), 0.6, x, y);
    return s;
  },
  zone(o) { const z = Object.assign({ t: 3, max: o.t || 3, r: 1.5, acc: 0 }, o); z.max = z.t; Game.zones.push(z); return z; },
  // periodic ticking area (damage / status / pull)
  field(a, x, y, o) {
    return AB.zone({
      x, y, r: o.r || 2, t: o.t || 3, owner: a, color: o.color || '#fff', kind: o.kind || 'field', every: o.every || 0.5,
      tick(z, dt) {
        z.acc += dt; if (z.follow) { z.x = z.follow.x; z.y = z.follow.y; }
        if (Math.random() < 0.5 * Settings.s.particles) { const ang = rand(0, TAU), rr = rand(0, z.r); fxTrail(z.x + Math.cos(ang) * rr, z.y + Math.sin(ang) * rr, rand(0, 0.5), z.color, { vz: 0.5, life: 0.6 }); }
        if (o.pull) for (const t of queryActors(z.x, z.y, z.r)) if (canHit(a, t) && t.kind !== 'prop' && t.mass < 50) { const ang = angTo(t.x, t.y, z.x, z.y); moveActor(t, Math.cos(ang) * o.pull * dt, Math.sin(ang) * o.pull * dt); }
        if (z.acc >= z.every) { z.acc -= z.every; for (const t of queryActors(z.x, z.y, z.r)) if (canHit(a, t)) { if (o.dmg) hit(a, t, o.dmg, { type: o.type || 'energy', kb: o.kb || 0, x: z.x, y: z.y, status: o.status, stag: o.stag || 2, noCrit: true, silent: true, sureHit: o.sureHit }); else if (o.status) for (const s of o.status) addStatus(t, s[0], s[1], s[2], a); if (o.onTick) o.onTick(z, t); } }
      },
      follow: o.follow, onEnd: o.onEnd, blockProj: o.blockProj,
    });
  },
  channel(a, dur, every, fn, o = {}) {
    a.casting = { t: dur, every, acc: every, fn, onEnd: o.onEnd, onInterrupt: o.onInterrupt, root: o.root, name: o.name };
  },
  delay(t, fn) { after(t, fn); },
  cost(a, amt) { if (a.maxEn <= 0) return true; if (Game.training.infEnergy && a === Game.player) return true; if (a.en < amt) return false; a.en -= amt; return true; },
  heal(a, amt) { healActor(a, amt); fxBurst(a.x, a.y, 0.5, 10, '#4f8', 2, { grav: -2 }); Audio.play('heal', 1, 0.5, a.x, a.y); },
  // ground eruption at point after delay (telegraphed)
  erupt(a, x, y, o) {
    const z = AB.zone({ x, y, r: o.r || 1.6, t: o.delay || 0.6, color: o.color || '#f80', kind: 'telegraph', tick(zz) { if (chance(0.5)) fxTrail(zz.x + rand(-zz.r, zz.r) * 0.7, zz.y + rand(-zz.r, zz.r) * 0.7, 0.05, zz.color, { vz: 0.2, life: 0.3 }); } });
    after(o.delay || 0.6, () => { AB.aoe(a, x, y, Object.assign({ shake: 0.4, sound: o.sound || 'explode' }, o)); fxBurst(x, y, 0.2, 30, o.color || '#f80', 6, { up: 2 }); if (o.after) o.after(x, y); });
    return z;
  },
};
// player / AI ability use gate
function useAbility(a, slot) {
  const ab = a.k[slot]; if (!ab || a.dead) return false;
  if (isStunned(a)) return false;
  if (a.casting && !ab.instant) return false;
  const G = Game; const isP = a === G.player;
  const tech = slot !== 'primary' && (ab.cost || 0) > 0;
  if (tech && a.st.silence) { if (isP) G.msg('Silenced!', '#a6f', 0.8); return false; }
  if (tech && a.burnout > 0) { if (isP && Input.hit(slot === 'secondary' ? 'secondary' : slot)) G.msg('Burnout — techniques sealed', '#f84', 0.8); return false; }
  if ((a.cd[slot] || 0) > 0) return false;
  let cost = (ab.cost || 0) * a.mods.costMul;
  if (isP && G.training.infEnergy) cost = 0;
  if (a.maxEn <= 0) cost = 0;
  if (a.en < cost) { if (isP && Input.hit(slot === 'primary' ? 'primary' : slot)) { G.msg('Not enough energy', '#6cf', 0.6); } return false; }
  if (ab.can && !ab.can(a)) return false;
  a.en -= cost;
  let cd = (ab.cd || 0.3) * a.mods.cdMul;
  if (isP && G.training.noCd && slot !== 'primary') cd = 0.05;
  a.cd[slot] = cd;
  if (a.data.lastUsed !== undefined) a.data.lastUsed = slot;
  a.lastTech = ab;
  ab.cast(a, ab);
  if (isP && slot !== 'primary') Progress.charStat(a.kit.id, 'techs', 1);
  return true;
}
function bindKit(a) {
  const k = a.kit; a.k = { primary: k.primary, secondary: k.secondary, q: k.q, e: k.e, r: k.r, g: k.g, f: k.domain };
}
