// ===== main.js — boot, game loop, player controller and per-actor simulation =====
const Main = {
  fps: 60, frameMs: 16, last: 0, perf: { hist: new Uint32Array(101), n: 0, sum: 0, max: 0, slow: 0 }, resScale: 1, perfT: 0, goodT: 0, fpsAcc: 0, fpsN: 0, ready: false, seenT: 0, errors: [],
  init() {
    // staged boot so the loading screen can paint between generation steps (matters on slow Chromebooks)
    window.addEventListener('error', e => { Main.errors.push(String(e.message)); });
    Store.probe(); Progress.load();
    Settings.init(Progress.d.settings);
    if (!Progress.d.settings) { Settings.applyPreset(Main.guessPreset()); }
    const steps = [['Carving walls…', () => genTextures()], ['Painting skies…', () => genSkies()], ['Summoning curses…', () => genSprites()]];
    for (let i = 0; i < CHARACTERS.length; i += 5) steps.push(['Awakening sorcerers… ' + Math.min(30, i + 5) + '/30', () => { for (const ch of CHARACTERS.slice(i, i + 5)) genCharacterSprites(ch); }]);
    steps.push(['Raising the throne…', () => { const sv = ENEMIES.sovereign; SPR.sovereign = { frames: makeFrames(48, 64, humanoidDraw(sv.vis), { cast: 1, block: 1 }), scale: 1.6, fly: 0, blood: '#5a2a8a' }; }]);
    steps.push(['Opening the gate…', () => { UI.init(); Touch.init(); Pad.init(); }]);
    let i = 0; const fill = document.getElementById('bootfill'), msg = document.getElementById('bootmsg');
    const next = () => {
      if (i >= steps.length) { this.ready = true; this.last = performance.now(); const b = document.getElementById('boot'); if (b) { b.classList.add('done'); setTimeout(() => b.remove(), 500); } requestAnimationFrame(t => this.loop(t)); return; }
      const [label, fn] = steps[i++]; if (msg) msg.textContent = label;
      try { fn(); } catch (e) { console.error(e); Main.errors.push(String(e && e.stack || e)); if (msg) msg.textContent = 'Failed to start: ' + e.message; return; }
      if (fill) fill.style.width = Math.round(i / steps.length * 100) + '%';
      setTimeout(next, 0);
    };
    setTimeout(next, 0);
  },
  // dynamic resolution: drop internal resolution when the machine can't hold the frame cap, recover when it can
  adaptRes(dt) {
    const s = Settings.s; if (!s.autoRes || !Game.active || Game.paused || document.hidden || dt >= 0.1) { this.perfT = 0; return; }
    const cap = s.fpsCap || 60; this.perfT += dt;
    if (this.perfT < 2) return; this.perfT = 0;
    if (this.fps < cap * 0.82 && this.resScale > 0.55) { this.resScale = Math.max(0.55, +(this.resScale - 0.1).toFixed(2)); this.goodT = 0; }
    else if (this.fps >= cap * 0.95) { this.goodT += 2; if (this.goodT >= 8 && this.resScale < 1) { this.resScale = Math.min(1, +(this.resScale + 0.1).toFixed(2)); this.goodT = 0; } }
    else this.goodT = 0;
  },
  // run performance record for testers (diagnostics on: summary on the pause and results screens): live play only,
  // frame intervals in 1 ms bins (the last bin holds 100 ms and longer); gaps over a second (tab switch, debugger) are skipped
  perfReset() { const P = this.perf; P.hist.fill(0); P.n = 0; P.sum = 0; P.max = 0; P.slow = 0; },
  perfRecord(ms) {
    const G = Game; if (!G.active || G.paused || G.uiOpen || document.hidden || !(ms > 0) || ms > 1000) return;
    const P = this.perf; P.hist[Math.min(100, ms | 0)]++; P.n++; P.sum += ms; if (ms > P.max) P.max = ms; if (ms > 50) P.slow++;
  },
  perfSummary() {
    const P = this.perf; if (P.n < 30) return null;
    let k = 0, i = 0; const lim = P.n * 0.99; for (; i < 100; i++) { k += P.hist[i]; if (k >= lim) break; }
    return { frames: P.n, avgFps: 1000 * P.n / P.sum, lowFps: 1000 / (i + 1), maxMs: P.max, slow: P.slow };
  },
  guessPreset() {
    const cores = navigator.hardwareConcurrency || 4; const mem = navigator.deviceMemory || 4;
    if (/CrOS/.test(navigator.userAgent) || cores <= 2 || mem <= 2 || Touch.coarse()) return 'low'; // Chromebooks, phones and tablets
    if (cores >= 8 && mem >= 8) return 'high'; return 'medium';
  },
  loop(now) {
    requestAnimationFrame(t => this.loop(t));
    const cap = Settings.s.fpsCap || 60; const minDt = 1000 / cap - 1.5;
    if (now - this.last < minDt) return;
    const iv = now - this.last; let dt = iv / 1000; this.last = now;
    if (dt > 0.1) dt = 0.1;
    this.perfRecord(iv);
    const t0 = performance.now();
    try { this.frame(dt); } catch (e) { console.error(e); this.errors.push(String(e && e.stack || e)); if (this.errors.length > 50) this.errors.shift(); }
    Input.endFrame();
    this.frameMs = lerp(this.frameMs, performance.now() - t0, 0.1);
    this.fpsAcc += dt; this.fpsN++; if (this.fpsAcc >= 0.5) { this.fps = this.fpsN / this.fpsAcc; this.fpsAcc = 0; this.fpsN = 0; }
    this.adaptRes(dt);
  },
  frame(dt) {
    const G = Game;
    Pad.update(dt);
    if (!G.player || !G.map) { UI.tick(dt); return; }
    if (G.active && !G.paused) {
      if (Input.hit('pause')) { G.pause(true); }
      else if (G.mode && G.mode.id === 'training' && Input.hit('panel')) UI.trainingPanel();
      else if (!G.uiOpen) this.update(dt);
    } else if (!G.active && G.over) this.updateIdle(dt);
    Render.frame(G.player, dt);
    HUD.draw(dt);
    UI.tick(dt); Touch.update(dt);
  },
  updateIdle(dt) { // world keeps animating behind results screen
    const G = Game; G.shake = Math.max(0, G.shake - dt * 3); updateParticles(dt);
  },
  update(rawDt) {
    const G = Game, p = G.player;
    if (G.hitstop > 0) { G.hitstop -= rawDt; if (G.hitstop > 0) { this.decayFx(rawDt); return; } }
    const dt = rawDt * (G.slowmo || 1);
    G.dtStep = dt; G.time += dt; G.run.time += rawDt;
    // flow field for pathing
    G.flowT -= dt; if (G.flowT <= 0) { G.flowT = 0.4; AI.updateFlow(); }
    rebuildGrid();
    if (!p.dead) this.controlPlayer(p, dt);
    for (let i = 0; i < G.actors.length; i++) this.updateActor(G.actors[i], dt);
    separateActors();
    updateProjectiles(dt);
    updateZones(dt);
    Domains.update(dt);
    updateDoors(dt);
    // timers
    for (let i = G.timers.length - 1; i >= 0; i--) { const t = G.timers[i]; t.t -= dt; if (t.t <= 0) { G.timers.splice(i, 1); try { t.fn(); } catch (e) { console.error(e); Main.errors.push(String(e)); } } }
    if (G.mode && G.mode.update) G.mode.update(dt);
    if (G.over) return;
    // cleanup
    G.actors = G.actors.filter(a => !a.removeMe && !(a.dead && a !== p && a.deadT > (a.kind === 'sorc' ? 40 : 18)));
    this.decayFx(dt);
    // minimap exploration
    this.seenT -= dt; if (this.seenT <= 0) { this.seenT = 0.2; markSeen(p); }
  },
  decayFx(dt) {
    const G = Game;
    if (G.hurtLog) for (const e of G.hurtLog) e.t -= dt; if (G.hazardWarn) G.hazardWarn.t -= dt; if (G.hitBlock > 0) G.hitBlock -= dt;
    G.shake = Math.max(0, G.shake - dt * 3); G.flash = Math.max(0, G.flash - dt * 2.6); G.hitMark = Math.max(0, G.hitMark - dt);
    for (let i = G.hurtDirs.length - 1; i >= 0; i--) { G.hurtDirs[i].t -= dt * 1.5; if (G.hurtDirs[i].t <= 0) G.hurtDirs.splice(i, 1); }
    if (G.hurtDirs.length > 6) G.hurtDirs.splice(0, G.hurtDirs.length - 6);
    for (let i = G.floats.length - 1; i >= 0; i--) { const f = G.floats[i]; f.t -= dt; f.z += dt * 0.5; if (f.t <= 0) G.floats.splice(i, 1); }
    if (G.floats.length > 60) G.floats.splice(0, G.floats.length - 60);
    for (let i = G.msgs.length - 1; i >= 0; i--) { G.msgs[i].t -= dt; if (G.msgs[i].t <= 0) G.msgs.splice(i, 1); }
    if (G.banner) { G.banner.t -= dt; if (G.banner.t <= 0) G.banner = null; }
    for (let i = G.lights.length - 1; i >= 0; i--) { G.lights[i].t -= dt; if (G.lights[i].t <= 0) G.lights.splice(i, 1); }
    if (G.domainCasting) { G.domainCasting.t -= dt; if (G.domainCasting.a.dead || !G.domainCasting.a.casting) G.domainCasting = null; }
    updateParticles(dt);
  },
  // ------------------------------------------------------------------ player input
  controlPlayer(p, dt) {
    const G = Game, s = Settings.s, k = p.k;
    // look
    p.a = normAng(p.a + Input.mdx * 0.0022 * s.sens + ((Input.is('turnR') ? 1 : 0) - (Input.is('turnL') ? 1 : 0)) * s.keyTurn * dt);
    if (Input.freeLook && !Input.locked && Input.over) { const e = Input.mx < 0.1 ? -(0.1 - Input.mx) / 0.1 : Input.mx > 0.9 ? (Input.mx - 0.9) / 0.1 : 0; p.a = normAng(p.a + e * s.keyTurn * 1.2 * dt); } // edge-turn when the mouse can't be captured
    // movement intent
    let f = (Input.is('forward') ? 1 : 0) - (Input.is('back') ? 1 : 0) + Input.tmove.f + Input.pmove.f, st = (Input.is('right') ? 1 : 0) - (Input.is('left') ? 1 : 0) + Input.tmove.s + Input.pmove.s;
    if (p.st.confuse) { f = -f; st = -st; }
    const ca = Math.cos(p.a), sa = Math.sin(p.a);
    let mx = ca * f - sa * st, my = sa * f + ca * st; const L = Math.hypot(mx, my); if (L > 0) { const mag = Math.min(1, L); mx = mx / L * mag; my = my / L * mag; } // keys: full speed; touch stick: analog
    const stunned = isStunned(p);
    if (p.dashT > 0 || p.dodgeT > 0) { mx = Math.cos(p.dashDir); my = Math.sin(p.dashDir); }
    p.moveX = stunned ? 0 : mx; p.moveY = stunned ? 0 : my;
    if (p.casting && p.casting.root) { p.moveX = p.moveY = 0; }
    // head bob
    const moving = L > 0 && !stunned; p.bobT += dt * (moving ? 8 * p.mods.spd : 0); p.bobAmp = lerp(p.bobAmp, moving ? 1 : 0, Math.min(1, dt * 8));
    if (moving && Math.floor(p.bobT / Math.PI) !== Math.floor((p.bobT - dt * 8 * p.mods.spd) / Math.PI)) Audio.play('step', rand(0.9, 1.1), 0.18);
    if (stunned) { p.guard.on = false; p.focus = false; p.mbuf = null; p.ibuf = null; p.dbuf = 0; return; } // a stun drops buffered presses: they must not fire seconds later when it ends
    // dash / dodge (v1.3 B5: a press made during a dash/dodge, or just before dodge is ready, is buffered briefly)
    const inDir = L > 0 ? Math.atan2(my, mx) : null;
    const canDash = () => p.dashCharges > 0 && !isRooted(p) && !p.st.soulbound && p.dashT <= 0;
    const canDodge = () => !(p.cd.dodge > 0) && !isRooted(p) && p.dashT <= 0;
    const doDash = () => {
      p.dashCharges--; p.dashDir = inDir !== null ? inDir : p.a; p.dashT = 0.17; p.dashSpd = 15.5 * Math.min(1.3, p.mods.spd); p.iframes = Math.max(p.iframes, 0.1); p.dashHit = null;
      Audio.play('dash', 1, 0.6); fxBurst(p.x, p.y, 0.2, 6, '#ccc', 2);
    };
    const doDodge = () => {
      p.dodgeT = 0.32; p.iframes = Math.max(p.iframes, 0.32); p.dashT = 0.22; p.dashSpd = 9.5; p.dashHit = null; p.dashDir = inDir !== null ? inDir : p.a + Math.PI; p.cd.dodge = 0.8;
      Audio.play('dodge', 1, 0.6);
    };
    if (p.mbuf) { p.mbuf.t -= dt; if (p.mbuf.t <= 0) p.mbuf = null; }
    if (Input.hit('dash')) { if (canDash()) { doDash(); p.mbuf = null; } else if (p.dashT > 0 && p.dashCharges > 0) p.mbuf = { act: 'dash', t: 0.2 }; }
    if (Input.hit('dodge')) { if (canDodge()) { doDodge(); p.mbuf = null; } else if (p.dashT > 0 || (p.cd.dodge || 0) < 0.2) p.mbuf = { act: 'dodge', t: 0.2 }; }
    if (p.mbuf && p.mbuf.act === 'dash' && canDash()) { doDash(); p.mbuf = null; }
    else if (p.mbuf && p.mbuf.act === 'dodge' && canDodge()) { doDodge(); p.mbuf = null; }
    // guard
    const g = k.g;
    if (Input.is('guard') && !p.casting) {
      if (!p.guard.on) { p.guard.on = true; p.guard.t = 0; if (g && g.press) g.press(p); }
    } else p.guard.on = false;
    if (p.guard.on && g && g.type === 'infinity') { if (!G.training.infEnergy) p.en -= (g.drain || 18) * dt; if (p.en <= 0) { p.en = 0; p.guard.on = false; G.msg('Infinity collapses — out of energy', '#6cf', 1); } }
    // focus (R on most fighters)
    p.focus = !!(k.r && k.r.focus && Input.is('r') && !p.guard.on && !p.casting);
    // domain / ultimate
    // domain pressed mid-cast is buffered until the cast ends (v1.3 B5); presses otherwise behave as before
    if (Input.hit('domain') && !G.clash) { if (p.casting && !p.domain && !Domains.enemyDomainAt(p)) p.dbuf = 0.35; else { p.dbuf = 0; Domains.press(p); } }
    else if (p.dbuf > 0) { p.dbuf -= dt; if (G.clash) p.dbuf = 0; else if (!p.casting) { p.dbuf = 0; Domains.press(p); } }
    // interact
    if (Input.hit('interact')) interact(p);
    if (p.guard.on || p.focus) return;
    // techniques
    p.freshClick = Input.hit('primary');
    if (p.freshClick && p.riftAt > 0) { const w = (p.kit.riftWindow || 0.07) * (p.data.riftBonus || 1); if (G.time < p.riftAt - w) p.riftAt = 0; } // too early: rhythm broken
    if (Input.is('primary')) useAbility(p, 'primary');
    p.freshClick = false;
    // input buffer: a technique pressed during a cast or in the last moments of its cooldown fires as soon as it can (responsiveness)
    const press = slot => { if (useAbility(p, slot)) { p.ibuf = null; return; } if (k[slot] && (p.casting || (p.cd[slot] || 0) < 0.3)) p.ibuf = { slot, t: 0.3 }; };
    let pressed = false;
    if (Input.hit('secondary')) { press('secondary'); pressed = true; } else if (Input.is('secondary') && k.secondary && k.secondary.hold) useAbility(p, 'secondary');
    if (Input.hit('q')) { press('q'); pressed = true; }
    if (Input.hit('e')) { press('e'); pressed = true; }
    if (Input.hit('r') && k.r && !k.r.focus) { press('r'); pressed = true; }
    if (p.ibuf && !pressed) { p.ibuf.t -= dt; if (p.ibuf.t <= 0) p.ibuf = null; else if (useAbility(p, p.ibuf.slot)) p.ibuf = null; }
  },
  // ------------------------------------------------------------------ per-actor simulation
  updateActor(a, dt) {
    const G = Game;
    if (a.removeMe) return;
    if (a.dead) { a.deadT += dt; a.vx *= 0.9; a.vy *= 0.9; return; }
    if (a.kind === 'prop') {
      if (a.lifeT !== undefined) { a.lifeT -= dt; if (a.lifeT <= 0) { a.removeMe = true; a.dead = true; fxBurst(a.x, a.y, 0.5, 10, '#cef', 2); } }
      if (a.flash > 0) a.flash -= dt;
      return;
    }
    if (a.kind === 'pickup') { this.updatePickup(a, dt); return; }
    if (a.kind === 'summon') { a.life -= dt; if (a.life <= 0 || !a.owner || a.owner.dead && a.owner !== G.player) { killActor(a, null); a.deadT = 99; return; } }
    computeMods(a);
    tickStatuses(a, dt);
    if (a.dead) return;
    // timers
    for (const key in a.cd) if (a.cd[key] > 0) a.cd[key] -= dt;
    if (a.iframes > 0) a.iframes -= dt; if (a.dodgeT > 0) a.dodgeT -= dt; if (a.dashT > 0) { a.dashT -= dt; if (a.dashT <= 0) { a.dashHit = null; } }
    if (a.burnout > 0) a.burnout -= dt; if (a.veil > 0) a.veil -= dt; if (a.flash > 0) a.flash -= dt; if (a.hpBarT > 0) a.hpBarT -= dt;
    if (a.comboT > 0) { a.comboT -= dt; if (a.comboT <= 0) a.combo = 0; }
    if (a.animT > 0) { a.animT -= dt; if (a.animT <= 0) a.anim = 'idle'; }
    if (a.fp.act) { a.fp.t += dt; if (a.fp.t > a.fp.dur) a.fp.act = null; }
    if (a.guard.on) a.guard.t += dt;
    if (a.thrown > 0) a.thrown -= dt;
    if (a.dashCharges < a.dashMax) { a.dashRech += dt; if (a.dashRech >= 1.3) { a.dashRech = 0; a.dashCharges++; } }
    a.poise = Math.min(a.maxPoise, a.poise + a.maxPoise * 0.25 * dt);
    // resources
    if (a.mods.regen) healActor(a, a.mods.regen * dt, true);
    if (a.maxEn > 0 && !(a.guard.on && a.kit && a.kit.g && a.kit.g.type === 'infinity')) {
      let r = a.enRegen * a.mods.enRegen; if (a.focus) r *= 4.5; if (a.guard.on) r *= 0.35;
      a.en = Math.min(a.maxEn, a.en + r * dt);
      if (a.focus && Math.random() < 0.4) fxTrail(a.x + rand(-0.3, 0.3), a.y + rand(-0.3, 0.3), rand(0.1, 0.9), a.kit.vis.fx, { vz: 1, life: 0.5 });
    }
    if (a === G.player) {
      if (G.training.infEnergy) { a.en = a.maxEn; a.adren = 100; }
      if (G.training.god) a.hp = a.maxHp;
      if (a.ghostHp > a.hp) a.ghostHp = Math.max(a.hp, a.ghostHp - a.maxHp * 0.35 * dt); else a.ghostHp = a.hp;
    }
    // channel / casting
    const c = a.casting;
    if (c) {
      if (isStunned(a)) interruptCast(a);
      else {
        c.t -= dt; c.acc += dt;
        if (c.every && c.acc >= c.every) { c.acc -= c.every; try { c.fn && c.fn(a); } catch (e) { console.error(e); } }
        if (c.t <= 0) { a.casting = null; try { c.onEnd && c.onEnd(a); } catch (e) { console.error(e); Main.errors.push(String(e)); } }
      }
    }
    // passive hook
    if (a.kit && a.kit.passive && a.kit.passive.tick) a.kit.passive.tick(a, dt);
    // brain
    if (a !== G.player) {
      if (a.ctrl === 'curse' || a.ctrl === 'summon') AI.curse(a, dt);
      else if (a.ctrl === 'boss') { if (!a.dormant) AI.boss(a, dt); else { a.moveX = a.moveY = 0; } }
      else if (a.ctrl === 'sorc') AI.sorc(a, dt);
      if (a.dashT > 0 && a.dashDir !== undefined && !a.ai.atk) { }
    }
    // dash contact damage (technique dashes)
    if (a.dashT > 0 && a.dashHit) {
      const o = a.dashHit; a.dashHits = a.dashHits || new Set();
      for (const t of queryActors(a.x, a.y, a.r + 0.6)) {
        if (!canHit(a, t) || a.dashHits.has(t.id)) continue; if (dist(a.x, a.y, t.x, t.y) > a.r + t.r + 0.25) continue;
        a.dashHits.add(t.id); hit(a, t, o.dmg, { melee: true, kb: o.kb || 6, kbx: Math.cos(a.dashDir), kby: Math.sin(a.dashDir), stag: o.stag || 15, status: o.status, type: o.type || 'phys' });
        if (o.onHit) o.onHit(t); fxBurst(t.x, t.y, 0.5, 10, o.col || '#fff', 4);
        if (o.stop) { a.dashT = 0; break; }
      }
    }
    // thrown bodies (Pando) collide with their allies
    if (a.thrown > 0 && Math.hypot(a.vx, a.vy) > 4) {
      for (const b of queryActors(a.x, a.y, a.r + 0.5)) {
        if (b === a || b.dead || b.team !== a.team || (b.kind !== 'curse' && b.kind !== 'sorc' && b.kind !== 'summon')) continue;
        if (dist(a.x, a.y, b.x, b.y) > a.r + b.r + 0.1) continue;
        hit(a.kbSrc || null, b, 22, { kb: 7, kbx: a.vx, kby: a.vy, stag: 25, type: 'phys' }); hit(a.kbSrc || null, a, 10, { noKb: true });
        a.thrown = 0; a.vx *= 0.3; a.vy *= 0.3; floatText(b.x, b.y, 'CRASH', '#fa4', 0.7); Audio.play('heavy', 1, 0.7, b.x, b.y); break;
      }
    }
    // dash movement direction for AI dashes without explicit dir
    if (a !== G.player && a.dashT > 0 && a.dashDir !== undefined && a.dodgeT <= 0 && a.dashHit) { a.moveX = Math.cos(a.dashDir); a.moveY = Math.sin(a.dashDir); }
    physicsActor(a, dt);
    if (a.kind === 'sorc' || a.kind === 'curse') { a.walk += 0; }
  },
  updatePickup(a, dt) {
    const G = Game, p = G.player; if (!p || p.dead) return;
    if (dist(a.x, a.y, p.x, p.y) > 0.65) return;
    const k = a.pickKind; let ok = true;
    if (k === 'health' || k === 'bighealth') { if (p.hp >= p.maxHp) ok = false; else { healActor(p, k === 'health' ? 25 : 60); Audio.play('pickup', 1.2); } }
    else if (k === 'energy') { if (p.maxEn > 0) { if (p.en >= p.maxEn) ok = false; else { p.en = Math.min(p.maxEn, p.en + 40); floatText(p.x, p.y, '+40 CE', '#6cf', 0.8); } } else { p.adren = Math.min(100, p.adren + 30); floatText(p.x, p.y, '+30 ADRENALINE', '#fa4', 0.8); } if (ok) Audio.play('pickup', 1.5); }
    else if (k === 'keyRed' || k === 'keyBlue') { const col = k === 'keyRed' ? 'red' : 'blue'; G.keys[col] = true; G.msg('Picked up the ' + col.toUpperCase() + ' seal key', col === 'red' ? '#f66' : '#69f', 3); Audio.play('key'); }
    else if (k === 'relic') { G.score += 1000; G.run.relics++; G.run.xp += 40; G.msg('Cursed relic recovered (+1000)', '#ffd84a'); Audio.play('coin'); }
    else ok = false;
    if (ok) { a.dead = true; a.removeMe = true; G.flash = Math.max(G.flash, 0.08); G.flashCol = '#fd6'; if (G.mode && G.mode.onPickup) G.mode.onPickup(k); }
  },
};
function updateZones(dt) {
  const G = Game;
  for (let i = G.zones.length - 1; i >= 0; i--) {
    const z = G.zones[i]; z.t -= dt;
    if (z.tick) { try { z.tick(z, dt); } catch (e) { console.error(e); Main.errors.push(String(e)); z.t = 0; } }
    if (z.t <= 0) { G.zones.splice(i, 1); if (z.onEnd) { try { z.onEnd(z); } catch (e) { console.error(e); } } }
  }
}
function updateParticles(dt) {
  const G = Game, P = G.parts;
  for (let i = P.length - 1; i >= 0; i--) {
    const p = P[i]; p.life -= dt;
    if (p.life <= 0) { P[i] = P[P.length - 1]; P.pop(); PARTPOOL.push(p); continue; }
    p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt; p.vz = (p.vz || 0) - (p.grav || 0) * dt; p.z += p.vz * dt;
    if (p.z < 0) { p.z = 0; p.vz *= -0.3; p.vx *= 0.6; p.vy *= 0.6; }
  }
  const max = 1400 * Settings.s.particles + 150;
  if (P.length > max) { const cut = P.splice(0, P.length - max); PARTPOOL.push(...cut); }
}
function markSeen(p) {
  const m = Game.map; if (!m.seen) return;
  for (let r = 0; r < 40; r++) {
    const ang = r / 40 * TAU; const dx = Math.cos(ang) * 0.4, dy = Math.sin(ang) * 0.4; let x = p.x, y = p.y;
    for (let s = 0; s < 22; s++) { const i = (y | 0) * m.w + (x | 0); if (i < 0 || i >= m.seen.length) break; m.seen[i] = 1; if (m.cells[i] && !m.doors.has(i)) break; x += dx; y += dy; }
  }
}
window.addEventListener('load', () => Main.init());
