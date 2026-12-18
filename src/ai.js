// ===== ai.js — flow-field pathing, curse behaviours, summons, bosses and sorcerer AI =====
const AI = {
  updateFlow() {
    const G = Game, m = G.map, p = G.player; if (!p) return;
    const W = m.w, H = m.h; if (!G.flow || G.flow.length !== W * H) G.flow = new Int16Array(W * H);
    const f = G.flow; f.fill(-1); const q = new Int32Array(W * H); let qh = 0, qt = 0;
    const s = (p.y | 0) * W + (p.x | 0); f[s] = 0; q[qt++] = s;
    while (qh < qt) {
      const i = q[qh++]; const x = i % W, y = (i / W) | 0, d = f[i] + 1; if (d > 60) continue;
      for (let k = 0; k < 4; k++) {
        const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const ni = ny * W + nx; if (f[ni] >= 0) continue;
        const c = m.cells[ni]; if (c) { const dd = m.doors.get(ni); if (!dd || dd.lock) continue; }
        f[ni] = d; q[qt++] = ni;
      }
    }
  },
  // set a.moveX/moveY toward (tx,ty) using LOS or flow field
  steer(a, tx, ty, t, speedMul = 1) {
    const G = Game; let dx = tx - a.x, dy = ty - a.y;
    if (t === G.player && G.flow && !losClear(a.x, a.y, tx, ty) && !a.flyZ) {
      const m = G.map, W = m.w; const cx = a.x | 0, cy = a.y | 0; let best = G.flow[cy * W + cx], bx = 0, by = 0;
      if (best < 0) best = 9999;
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = G.flow[(cy + oy) * W + cx + ox]; if (v >= 0 && v < best) { best = v; bx = ox; by = oy; } }
      if (bx || by) { dx = (cx + bx + 0.5) - a.x; dy = (cy + by + 0.5) - a.y; }
    }
    const L = Math.hypot(dx, dy) || 1; a.moveX = dx / L * speedMul; a.moveY = dy / L * speedMul;
  },
  strafe(a, t, dir, mix = 1) {
    const ang = angTo(a.x, a.y, t.x, t.y) + dir * Math.PI / 2; a.moveX = Math.cos(ang) * mix; a.moveY = Math.sin(ang) * mix;
  },
  away(a, t) { const ang = angTo(t.x, t.y, a.x, a.y); a.moveX = Math.cos(ang); a.moveY = Math.sin(ang); },
  turnTo(a, ang, rate, dt) { a.a = normAng(a.a + clamp(angDiff(a.a, ang), -rate * dt, rate * dt)); },
  pickTarget(a, range = 14) {
    const G = Game;
    if (a.st.confuse) { let best = null, bd = 64; for (const t of G.actors) { if (t === a || t.dead || t.team !== a.team || (t.kind !== 'curse' && t.kind !== 'sorc' && t.kind !== 'summon')) continue; const d = dist2(a.x, a.y, t.x, t.y); if (d < bd) { bd = d; best = t; } } return best; }
    let best = null, bd = range * range;
    for (const t of G.actors) {
      if (!isEnemyOf(a, t) || (t.data.invis > 0)) continue;
      let d = dist2(a.x, a.y, t.x, t.y); if (t === G.player) d *= 0.6;
      if (d < bd && (d < 4 || losClear(a.x, a.y, t.x, t.y) || (a.ai && a.ai.alert && t === G.player))) { bd = d; best = t; }
    }
    return best;
  },
  incoming(a) { // hostile projectile heading at us soon?
    for (const p of Game.projs) {
      if (p.team === a.team || p.delay > 0) continue; const dx = a.x - p.x, dy = a.y - p.y; const d = Math.hypot(dx, dy); if (d > 4.5) continue;
      const sp = Math.hypot(p.vx, p.vy) || 1; const dot = (dx * p.vx + dy * p.vy) / (d * sp); if (dot > 0.93) return p;
    }
    return null;
  },
  dodge(a, p) { const ang = Math.atan2(p.vy, p.vx) + (chance(0.5) ? 1 : -1) * Math.PI / 2; a.dodgeT = 0.28; a.dashT = 0.2; a.dashSpd = 9; a.moveX = Math.cos(ang); a.moveY = Math.sin(ang); a.dodgeDir = ang; Audio.play('dodge', 1, 0.4, a.x, a.y); },
  attack(a, t, atk) {
    a.ai.wind = atk.windup; a.ai.atk = atk; a.ai.atkTarget = t; a.anim = 'atk'; a.animT = atk.windup + 0.15; a.a = angTo(a.x, a.y, t.x, t.y);
    if (atk.windup > 0.3 && chance(0.5)) Audio.play(a.def.growl || 'growl', a.pitch, 0.5, a.x, a.y);
  },
  release(a) {
    const atk = a.ai.atk, t = a.ai.atkTarget; if (!atk) return; a.ai.atk = null; a.cd.atk = atk.cd * rand(0.85, 1.2);
    if (!t || t.dead) return;
    if (atk.proj) {
      const skill = Game.diff.aiSkill; const d = dist(a.x, a.y, t.x, t.y); const tl = d / atk.proj.speed * skill;
      const sp = t.spd * (t.mods ? t.mods.spd : 1); a.a = angTo(a.x, a.y, t.x + t.moveX * sp * tl, t.y + t.moveY * sp * tl);
      AB.proj(a, Object.assign({ dmg: atk.dmg, noAnim: true, sound: 'shoot', pitch: a.pitch, life: 3, target: atk.proj.homing ? t : undefined, trail: true }, atk.proj));
      if (atk.proj.homing) Game.projs[Game.projs.length - 1].target = t;
    } else {
      if (!(a.def && a.def.behavior === 'defensive')) a.a = angTo(a.x, a.y, t.x, t.y); // v1.2 fix: snapping let shellbacks re-face you every swing, making flanking ineffective
      AB.melee(a, { dmg: atk.dmg * (a.dmgMul || 1), range: atk.range + 0.15, arc: 1.4, kb: atk.kb || 2, stag: atk.stag || 8, type: atk.type || 'phys', status: atk.status, sound: 'swing', pitch: a.pitch });
    }
  },
  // ------------------------------------------------------------------ curses & summons
  curse(a, dt) {
    const G = Game, E = a.def, ai = a.ai; a.moveX = a.moveY = 0;
    if (E.behavior === 'dummy') { if (a.hpBarT <= 0) a.hp = Math.min(a.maxHp, a.hp + a.maxHp * dt); if (a.data.atkDummy) { a.cd.atk = (a.cd.atk || 0) - dt; if (a.cd.atk <= 0 && G.player) { a.cd.atk = 2.5; a.a = angTo(a.x, a.y, G.player.x, G.player.y); AB.proj(a, { speed: 8, dmg: 10, kind: 'orb', color: '#f84', noAnim: true, sound: 'shoot' }); } } return; }
    if (isStunned(a)) { ai.wind = 0; ai.atk = null; return; }
    if (ai.wind > 0) { ai.wind -= dt; if (ai.wind <= 0) AI.release(a); return; }
    if (ai.recover > 0) { ai.recover -= dt; if (ai.retreatFrom) AI.away(a, ai.retreatFrom); return; }
    ai.t -= dt;
    // retarget periodically
    if (!ai.target || ai.target.dead || ai.t <= 0 || ai.target.data.invis > 0 || a.st.confuse) { ai.target = AI.pickTarget(a, ai.alert ? 30 : 12); ai.t = rand(0.4, 0.9); }
    const t = ai.target;
    if (a.kind === 'summon' && (!t || dist(a.x, a.y, t.x, t.y) > 12)) { // follow owner
      const o = a.owner; if (o && !o.dead && dist(a.x, a.y, o.x, o.y) > 2.2) AI.steer(a, o.x, o.y, o); return;
    }
    if (!t) { if (chance(0.01)) a.a += rand(-1, 1); return; }
    if (!ai.alert) { ai.alert = true; Audio.play(E.growl || 'growl', a.pitch, 0.6, a.x, a.y); for (const o of queryActors(a.x, a.y, 6)) if (o.ai && o.team === a.team) o.ai.alert = true; }
    const d = dist(a.x, a.y, t.x, t.y), los = losClear(a.x, a.y, t.x, t.y);
    const atk = E.atk; const ready = !(a.cd.atk > 0); const skill = G.diff.aiSkill;
    const B = E.behavior;
    const face = () => { a.a = angTo(a.x, a.y, t.x, t.y); };
    if (B === 'turret') { face(); if (ready && los && d < 11) AI.attack(a, t, atk); return; }
    if (B === 'kamikaze') { AI.steer(a, t.x, t.y, t); face(); if (d < 0.9) { explode(a.x, a.y, E.boom.r, E.boom.dmg, a, { col: '#b6a', type: 'soul' }); killActor(a, null); } return; }
    if ((B === 'ranged' || B === 'hexer') && chance(skill * 0.06)) { const p = AI.incoming(a); if (p) { AI.dodge(a, p); return; } }
    if (B === 'melee' || B === 'fast' || B === 'flyer') {
      face();
      if (d < atk.range * 0.9 && ready && los) { AI.attack(a, t, atk); if (B === 'fast' || B === 'flyer') { ai.recover = 0.5 + atk.windup; ai.retreatFrom = t; } return; }
      if (d < atk.range * 0.7) { AI.strafe(a, t, ai.strafe, 0.6); return; }
      AI.steer(a, t.x, t.y, t);
      // zig-zag approach so they don't just walk straight at you
      if (los && d > 2.2 && d < 8) { const zz = Math.sin(G.time * (B === 'fast' ? 6 : 2.5) + a.id) * (B === 'fast' ? 0.9 : 0.5); const ang = Math.atan2(a.moveY, a.moveX) + zz; a.moveX = Math.cos(ang); a.moveY = Math.sin(ang); }
      if (chance(0.004) && a.hp < a.maxHp * 0.3 && a.kind === 'curse') { ai.recover = 1.2; ai.retreatFrom = t; }
      return;
    }
    if (B === 'ranged' || B === 'hexer' || B === 'summoner') {
      face(); const [kmin, kmax] = E.keep;
      if (B === 'summoner') { a.cd.spawn = (a.cd.spawn || E.spawnCd * 0.5) - dt; if (a.cd.spawn <= 0 && los && d < 14) { const mine = G.actors.filter(s => !s.dead && s.spawner === a).length; if (mine < E.maxSpawn) { for (let i = 0; i < 2; i++) { const s = addActor(makeCurse(E.spawn, a.x + rand(-0.5, 0.5), a.y + rand(-0.5, 0.5), a.team, { alert: true })); s.spawner = a; s.score = 10; } a.anim = 'cast'; a.animT = 0.5; Audio.play('summon', 1.2, 0.6, a.x, a.y); } a.cd.spawn = E.spawnCd; } }
      if (B === 'hexer') { a.cd.blink = (a.cd.blink || 0) - dt; if (a.cd.blink <= 0 && (d < 3 || a.flash > 0)) { BossLib.blinkAway(a, t, rand(5, 8)); a.cd.blink = 5; Audio.play('swap', 1.5, 0.5, a.x, a.y); return; } }
      if (d < kmin && los) AI.away(a, t); // (backing off without line of sight made ranged curses jitter forever behind a wall at the edge of their range)
      else if (d > kmax || !los) AI.steer(a, t.x, t.y, t);
      else AI.strafe(a, t, ai.strafe, 0.8);
      if (chance(0.01)) ai.strafe *= -1;
      if (ready && los && d < kmax + 3 && atk.proj) AI.attack(a, t, atk);
      else if (ready && d < 1.4 && !atk.proj) AI.attack(a, t, atk);
      else if (ready && d < 1.4 && B === 'summoner') AI.attack(a, t, atk);
      return;
    }
    if (B === 'defensive') {
      AI.turnTo(a, angTo(a.x, a.y, t.x, t.y), 2.2, dt); // slow turning: flank it!
      if (d < atk.range * 0.9 && ready && los && Math.abs(angDiff(a.a, angTo(a.x, a.y, t.x, t.y))) < 0.6) { AI.attack(a, t, atk); return; }
      AI.steer(a, t.x, t.y, t, 0.8); return;
    }
    if (B === 'heavy') {
      face();
      a.cd.charge = (a.cd.charge || rand(2, 4)) - dt; a.cd.slam = (a.cd.slam || rand(2, 4)) - dt;
      if (E.slam && a.cd.slam <= 0 && d < E.slam.r) { a.cd.slam = E.slam.cd; BossLib.nova(a, { r: E.slam.r, dmg: E.slam.dmg, windup: 0.7, color: '#c84', kb: 9 }); ai.wind = 0.8; ai.atk = null; return; }
      if (E.charge && a.cd.charge <= 0 && d > 3.5 && d < 10 && los) { a.cd.charge = E.charge.cd; BossLib.charge(a, t, { speed: 11, dmg: E.charge.dmg, windup: 0.8, time: 0.7 }); return; }
      if (d < atk.range * 0.9 && ready && los) { AI.attack(a, t, atk); return; }
      AI.steer(a, t.x, t.y, t); return;
    }
  },
  // ------------------------------------------------------------------ bosses
  boss(a, dt) {
    const G = Game, E = a.def, ai = a.ai; a.moveX = a.moveY = 0;
    if (isStunned(a)) return;
    // phases
    ai.phase = ai.phase || 0;
    if (E.phases && ai.phase < E.phases.length && a.hp < a.maxHp * E.phases[ai.phase]) { ai.phase++; if (E.onPhase) E.onPhase(a, ai.phase); Audio.play('growl', 0.4, 1); addShake(0.8); }
    if (!ai.target || ai.target.dead || chance(0.01)) ai.target = AI.pickTarget(a, 40);
    const t = ai.target; if (!t) return;
    ai.alert = true;
    // domain logic: clash or veil when trapped, expand when hurt
    if (a.k && a.k.f) {
      const enemyD = Domains.enemyDomainAt(a);
      if (enemyD && Domains.ready(a)) { Domains.expand(a); return; }
      if (enemyD && a.veil <= 0 && a.en >= 20 && chance(dt * 1.5)) Domains.press(a);
      if (!enemyD && a.hp < a.maxHp * 0.55 && Domains.ready(a) && dist(a.x, a.y, t.x, t.y) < a.k.f.r * 0.7 && chance(dt * 0.8)) { Domains.expand(a); return; }
    }
    if (a.casting) return;
    if (ai.busy > 0) { ai.busy -= dt; return; }
    const d = dist(a.x, a.y, t.x, t.y), los = losClear(a.x, a.y, t.x, t.y);
    // sorcerer-like boss guards against melee and dodges
    if (E.sorcLike) { if (t.fp && t.fp.act === 'primary' && t.fp.t < 0.1 && d < 2.2 && chance(G.diff.aiSkill * 0.5)) { a.guard.on = true; a.guard.t = 0; ai.guardT = 0.45; } const p = AI.incoming(a); if (p && chance(G.diff.aiSkill * 0.04)) { AI.dodge(a, p); return; } }
    if (ai.guardT > 0) { ai.guardT -= dt; if (ai.guardT <= 0) a.guard.on = false; return; }
    a.a = angTo(a.x, a.y, t.x, t.y);
    // choose a move
    ai.moveCd = (ai.moveCd || 1) - dt;
    if (ai.moveCd <= 0 && los) {
      const opts = E.moves.filter(m => !(a.cd['m' + m.name] > 0) && d >= m.range[0] && d <= m.range[1] && (!m.phase || ai.phase >= m.phase));
      if (opts.length) {
        let tot = 0; for (const m of opts) tot += m.w; let r = Math.random() * tot; let pick = opts[0];
        for (const m of opts) { r -= m.w; if (r <= 0) { pick = m; break; } }
        a.cd['m' + pick.name] = pick.cd * (ai.phase >= 2 ? 0.75 : 1); ai.moveCd = rand(0.5, 1.1) * (1.3 - G.diff.aiSkill * 0.5);
        pick.cast(a, t); return;
      }
    }
    // movement
    const pref = E.name === 'Thousand-Eye Abbot' ? 6 : E.sorcLike ? 3 : 1.5;
    if (d > pref + 1 || !los) AI.steer(a, t.x, t.y, t);
    else if (d < pref - 1 && pref > 2) AI.away(a, t);
    else { AI.strafe(a, t, ai.strafe, 0.6); if (chance(0.01)) ai.strafe *= -1; }
  },
  // ------------------------------------------------------------------ sorcerers (duel opponents, rogue elites, training sparring)
  sorc(a, dt) {
    const G = Game, ai = a.ai, k = a.k, skill = ai.skill !== undefined ? ai.skill : G.diff.aiSkill;
    a.moveX = a.moveY = 0;
    if (a.guard.on) { ai.guardT -= dt; if (ai.guardT <= 0 || a.en < 2 && a.maxEn > 0) a.guard.on = false; }
    a.focus = false;
    if (isStunned(a)) { a.guard.on = false; return; }
    if (!ai.target || ai.target.dead || chance(0.02) || ai.target.data.invis > 0) ai.target = AI.pickTarget(a, 40);
    const t = ai.target; if (!t) return;
    if (!ai.alert) { if (dist(a.x, a.y, t.x, t.y) < 12 || a.hpBarT > 0) ai.alert = true; else return; }
    if (a.casting) return;
    const d = dist(a.x, a.y, t.x, t.y), los = losClear(a.x, a.y, t.x, t.y);
    const ranged = !!(k.primary && k.primary.ranged);
    const pref = ranged ? 5.5 : 1.25;
    // aim with lead
    a.a = angTo(a.x, a.y, t.x + t.moveX * 0.15 * skill * 3, t.y + t.moveY * 0.15 * skill * 3) + rand(-1, 1) * (1 - skill) * 0.12;
    // domain responses
    const enemyD = Domains.enemyDomainAt(a);
    if (enemyD && Domains.ready(a) && chance(dt * (1 + skill * 4))) { Domains.expand(a); return; }
    if (enemyD && a.veil <= 0 && a.maxEn > 0 && a.en >= 20 && chance(dt * skill * 2)) { Domains.press(a); }
    if (!enemyD && Domains.ready(a) && (k.f.type === 'transform' ? d < 6 : d < k.f.r * 0.6 && los) && chance(dt * (0.25 + skill * 0.5))) { Domains.expand(a); return; }
    // guard / parry reactions
    if (t.fp && (t.fp.act === 'primary') && t.fp.t < 0.08 && d < 2.4 && !a.guard.on && chance(skill * 0.55)) { a.guard.on = true; a.guard.t = 0; ai.guardT = rand(0.25, 0.5); if (k.g && k.g.press) k.g.press(a); }
    if (t.ai && t.ai.wind > 0 && d < 2.5 && !a.guard.on && chance(skill * 0.3)) { a.guard.on = true; a.guard.t = 0; ai.guardT = 0.5; }
    if (a.guard.on) { if (k.g.type !== 'infinity') AI.strafe(a, t, ai.strafe, 0.4); return; }
    const p = AI.incoming(a);
    if (p && chance(skill * 0.12) && !a.st.soulbound) { if (a.dashCharges > 0 && chance(0.5)) { a.dashCharges--; AI.dodge(a, p); a.dodgeT = 0; } else AI.dodge(a, p); return; }
    // energy management: focus when safe & low
    if (a.maxEn > 0 && a.en < a.maxEn * 0.25 && k.r && k.r.focus && d > 6) { a.focus = true; AI.away(a, t); a.moveX *= 0.5; a.moveY *= 0.5; return; }
    if (a.hp < a.maxHp * 0.25 && chance(dt * 0.6)) { ai.retreat = 1.2; }
    if (ai.retreat > 0) { ai.retreat -= dt; AI.away(a, t); if (a.dashCharges > 0 && chance(dt * 1.5)) { a.dashCharges--; a.dashT = 0.18; a.dashSpd = 13; } return; }
    // techniques
    ai.techT = (ai.techT || rand(0.3, 1)) - dt;
    if (ai.techT <= 0) {
      ai.techT = rand(0.35, 1.0) * (1.5 - skill);
      const slots = ['secondary', 'q', 'e', 'r'].filter(s => k[s] && !k[s].focus && !(a.cd[s] > 0) && (k[s].cost || 0) * a.mods.costMul <= a.en + (a.maxEn <= 0 ? 999 : 0));
      if (slots.length) {
        const s = choice(slots); const ab = k[s]; const txt = (ab.desc || '').toLowerCase();
        const meleeish = /dash|kick|strike|touch|slam|charge|bash|hug|beat|cleave|whirlwind|spin|swing|toss|barrage|repel|counter|stance|combo/.test(txt) && !/fire|shoot|throw|bolt|beam|projectile|orb/.test(txt);
        const selfish = /heal|repair|shield|regenerat|buff|speed|swap weapon|core swap|fortify|harden|rewind|summon|deploy|manifest|release/.test(txt);
        if (selfish || (meleeish && d < 2.6) || (!meleeish && los && d < 12)) { useAbility(a, s); return; }
      }
    }
    // primary attack
    if (ai.rest > 0) ai.rest -= dt;
    else if (!(a.cd.primary > 0)) { if ((ranged && los && d < 13) || (!ranged && d < 1.7)) { if (useAbility(a, 'primary')) { ai.chain = (ai.chain || 0) + 1; if (ai.chain >= 2 + Math.round(skill * 3)) { ai.chain = 0; ai.rest = rand(0.5, 1.1) * (1.4 - skill * 0.6); } } } }
    // movement
    if (d > pref + 1.2 || !los) { AI.steer(a, t.x, t.y, t); if (d > 6 && a.dashCharges > 0 && chance(dt * skill * 1.5) && los) { a.dashCharges--; a.dashT = 0.18; a.dashSpd = 14; Audio.play('dash', 1, 0.4, a.x, a.y); } }
    else if (d < pref - 0.8) AI.away(a, t);
    else { AI.strafe(a, t, ai.strafe, ranged ? 0.9 : 0.55); if (chance(dt * 0.8)) ai.strafe *= -1; }
  },
};
