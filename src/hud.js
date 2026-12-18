// ===== hud.js — in-game heads-up display (drawn on a crisp 960x540 overlay) =====
const HUD = {
  W: 960, H: 540, canvas: null, ctx: null, fpsHist: [],
  init(c) { this.canvas = c; c.width = this.W; c.height = this.H; this.ctx = c.getContext('2d'); },
  text(t, x, y, col = '#fff', size = 14, align = 'left', bold = true, shadow = true) {
    const c = this.ctx; c.font = (bold ? 'bold ' : '') + size + 'px "Courier New", monospace'; c.textAlign = align; c.textBaseline = 'alphabetic';
    if (shadow) { c.fillStyle = '#000'; c.fillText(t, x + 2, y + 2); }
    c.fillStyle = col; c.fillText(t, x, y);
  },
  bar(x, y, w, h, v, col, bg = '#1a1020', label, ghost) {
    const c = this.ctx; c.fillStyle = '#000'; c.fillRect(x - 2, y - 2, w + 4, h + 4); c.fillStyle = bg; c.fillRect(x, y, w, h);
    if (ghost !== undefined) { c.fillStyle = '#fff8'; c.fillRect(x, y, w * clamp(ghost, 0, 1), h); }
    c.fillStyle = col; c.fillRect(x, y, w * clamp(v, 0, 1), h); c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(x, y, w * clamp(v, 0, 1), Math.max(1, h / 4));
    if (label) this.text(label, x + 4, y + h - 3, '#fff', Math.min(13, h - 1));
  },
  draw(dt) {
    // the HUD keeps 960x540 logical coordinates; on the Low preset its backing canvas is 640x360 (cheaper text/fill on slow CPUs)
    const want = Settings.s.preset === 'low' ? 640 : 960;
    if (this.canvas.width !== want) { this.canvas.width = want; this.canvas.height = want * 9 / 16; }
    this.ctx.setTransform(want / this.W, 0, 0, want / this.W, 0, 0);
    const c = this.ctx, G = Game, p = G.player; const W = this.W, H = this.H; c.clearRect(0, 0, W, H);
    if (!p || Game.demo) return;
    if (!p.dead && Game.active) drawHands(c, W, H, p);
    const sc = W / Render.W;
    // ---- world-space overlays: enemy bars & floating numbers ----
    for (const a of G.actors) {
      if (a.dead || a === p || a.kind === 'prop' || a.kind === 'pickup' || !a._vis) continue;
      if (a.boss && G.bossBar === a) continue;
      if (a.hpBarT > 0 || a.kind === 'sorc' || (a.kind === 'summon' && a.team === p.team)) {
        const x = a._sx * sc, y = a._sy * sc - 8; const w = clamp(60 / Math.max(1, a._sd) * 3, 24, 70);
        this.bar(x - w / 2, y, w, 4, a.hp / a.maxHp, a.team === p.team ? '#4f8' : (a.kind === 'sorc' ? '#f4a' : '#e33'));
        if (a.kind === 'sorc' && a._sd < 10) this.text(a.name, x, y - 5, a.team === p.team ? '#9fc' : '#fbd', 11, 'center');
        let sx = x - w / 2; for (const k in a.st) { if (STATUS[k] && !STATUS[k].buff) { c.fillStyle = STATUS[k].col; c.fillRect(sx, y + 6, 5, 5); sx += 7; } }
        if (a.ai && a.ai.wind > 0) this.text('!', x, y - 14, '#f33', 18, 'center');
      }
    }
    for (const f of G.floats) {
      const P = Render.project(f.x, f.y, f.z + (1 - f.t / f.max) * 0.6); if (!P) continue; const sx = P.x | 0; if (sx < 0 || sx >= Render.W || P.d > Render.zbuf[sx] + 0.3) continue;
      c.globalAlpha = clamp(f.t / f.max * 2, 0, 1); this.text(f.text, P.x * sc, P.y * sc, f.col, f.big ? 22 : 15, 'center'); c.globalAlpha = 1;
    }
    // ---- domain casting / clash overlays ----
    const dc = G.domainCasting;
    if (dc) { const k = 1 - dc.t / dc.max; c.fillStyle = 'rgba(0,0,0,' + (0.15 + k * 0.45) + ')'; c.fillRect(0, 0, W, H); c.strokeStyle = dc.def.color; c.lineWidth = 3; c.beginPath(); c.arc(W / 2, H / 2, 40 + k * 260, 0, TAU); c.stroke(); c.globalAlpha = 0.4; c.beginPath(); c.arc(W / 2, H / 2, 20 + k * 120, 0, TAU); c.stroke(); c.globalAlpha = 1; }
    const D = Domains.playerDomain();
    if (D && D.active && !D.clash) { c.strokeStyle = D.def.color; c.globalAlpha = 0.35; c.lineWidth = 10; c.strokeRect(5, 5, W - 10, H - 10); c.globalAlpha = 1; this.text(D.def.name + '  ' + Math.ceil(D.max - D.t) + 's', W / 2, 92, D.def.color, 14, 'center'); if (D.caster.team !== p.team && p.veil <= 0) this.text('SURE-HIT ACTIVE — [' + actLabel('domain') + '] clash / Hollow Veil   [' + actLabel('guard') + '] guard reduces', W / 2, 110, '#fbb', 12, 'center'); }
    if (G.clash) {
      const C = G.clash; const pIsA = C.a.caster === p; const mine = pIsA ? C.meter : 1 - C.meter; const me = pIsA ? C.a : C.b, them = pIsA ? C.b : C.a;
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(0, H / 2 - 70, W, 120);
      this.text('DOMAIN CLASH', W / 2, H / 2 - 40, '#fff', 30, 'center');
      const bw = 600, bx = W / 2 - bw / 2, by = H / 2 - 20; c.fillStyle = them.def.color; c.fillRect(bx, by, bw, 26); c.fillStyle = me.def.color; c.fillRect(bx, by, bw * mine, 26); c.fillStyle = '#fff'; c.fillRect(bx + bw * mine - 2, by - 6, 4, 38);
      this.text(me.def.name, bx, by + 46, me.def.color, 14); this.text(them.def.name, bx + bw, by + 46, them.def.color, 14, 'right');
      if (C.a.caster === p || C.b.caster === p) this.text((Touch.active() ? 'TAP [' : 'MASH [') + actLabel('domain') + ']!', W / 2, by + 46, Math.floor(G.time * 8) % 2 ? '#fff' : '#ff4', 18, 'center');
    }
    // ---- vignettes ----
    if (p.hp < p.maxHp * 0.3 && !p.dead) { const k = (1 - p.hp / (p.maxHp * 0.3)) * (0.5 + Math.sin(G.time * 6) * 0.2); const g = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.8); g.addColorStop(0, 'rgba(120,0,0,0)'); g.addColorStop(1, 'rgba(160,0,0,' + k + ')'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    if (G.flash > 0 && Settings.s.flashFx > 0) { c.globalAlpha = clamp(G.flash, 0, 0.7) * Settings.s.flashFx; c.fillStyle = G.flashCol; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
    if (p.veil > 0) { c.strokeStyle = 'rgba(150,200,255,0.5)'; c.lineWidth = 6; c.beginPath(); c.arc(W / 2, H / 2, H * 0.45, 0, TAU); c.stroke(); this.text('HOLLOW VEIL ' + p.veil.toFixed(1), W / 2, H - 150, '#9cf', 13, 'center'); }
    // damage direction indicators
    if (Settings.s.hurtDir) for (const h of G.hurtDirs) { const ra = angDiff(p.a, h.a) - Math.PI / 2; c.globalAlpha = h.t * 0.85; c.strokeStyle = '#ff2a2a'; c.lineWidth = h.big ? 10 : 6; c.beginPath(); c.arc(W / 2, H / 2, 150, ra - 0.32, ra + 0.32); c.stroke(); c.globalAlpha = 1; }
    for (const h of Settings.s.hurtDir ? G.hurtDirs : []) { const ra = angDiff(p.a, h.a) - Math.PI / 2; const x = W / 2 + Math.cos(ra) * 120, y = H / 2 + Math.sin(ra) * 120; c.globalAlpha = h.t; c.fillStyle = '#f22'; c.save(); c.translate(x, y); c.rotate(ra); c.beginPath(); c.moveTo(12, 0); c.lineTo(-6, -10); c.lineTo(-6, 10); c.fill(); c.restore(); c.globalAlpha = 1; }
    // hazard underfoot: coloured floor-edge glow + plain-language warning
    if (G.hazardWarn && G.hazardWarn.t > 0) { const hw = G.hazardWarn; const g2 = c.createLinearGradient(0, H, 0, H - 90); g2.addColorStop(0, hw.col); g2.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 0.35 + Math.sin(G.time * 10) * 0.1; c.fillStyle = g2; c.fillRect(0, H - 90, W, 90); c.globalAlpha = 1;
      this.text('⚠ STANDING IN ' + hw.name.toUpperCase() + ' — MOVE OFF IT', W / 2, H / 2 + 92, hw.col, 16, 'center'); }
    // ---- crosshair & rift ring ----
    if (Settings.s.crosshair) {
      const cx = W / 2, cy = H / 2; c.fillStyle = G.hitMark > 0 ? '#ff4' : '#fff'; c.fillRect(cx - 1, cy - 8, 2, 5); c.fillRect(cx - 1, cy + 3, 2, 5); c.fillRect(cx - 8, cy - 1, 5, 2); c.fillRect(cx + 3, cy - 1, 5, 2);
      if (G.hitBlock > 0) { c.strokeStyle = '#9ab'; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, 13, 0, TAU); c.stroke(); }
      if (G.hitMark > 0) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx - 12, cy - 12); c.lineTo(cx - 6, cy - 6); c.moveTo(cx + 12, cy - 12); c.lineTo(cx + 6, cy - 6); c.moveTo(cx - 12, cy + 12); c.lineTo(cx - 6, cy + 6); c.moveTo(cx + 12, cy + 12); c.lineTo(cx + 6, cy + 6); c.stroke(); }
      const dtR = p.riftAt - G.time; const win = (p.kit.riftWindow || 0.07) * (p.data.riftBonus || 1);
      if (dtR > -win && dtR < 0.42 && !(p.k.primary.ranged)) { const r = 8 + Math.max(0, dtR) * 90; const inW = Math.abs(dtR) <= win; c.strokeStyle = inW ? '#ff2040' : 'rgba(255,255,255,0.6)'; c.lineWidth = inW ? 3 : 1.5; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.stroke(); }
    }
    // ---- banner ----
    if (G.banner) {
      const B = G.banner; const a = clamp(B.t * 2, 0, 1); c.globalAlpha = a;
      c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(0, 150, W, 80); c.fillStyle = B.col; c.fillRect(0, 150, W, 2); c.fillRect(0, 228, W, 2);
      this.text(B.text, W / 2, 196, B.col, B.text.length > 22 ? 30 : 38, 'center'); if (B.sub) this.text(B.sub, W / 2, 220, '#fff', Math.round(14 * Settings.s.hudText), 'center');
      c.globalAlpha = 1;
    }
    // ---- top: objective / boss bar / score ----
    if (G.bossBar && !G.bossBar.dead) { const b = G.bossBar; this.text(b.name + (b.def && b.def.title ? ' — ' + b.def.title : ''), W / 2, 28, '#f4a', 15, 'center'); this.bar(W / 2 - 280, 34, 560, 14, b.hp / b.maxHp, '#c1123a', '#200'); if (b.domain) this.text('DOMAIN ACTIVE', W / 2, 64, b.domain.def.color, 12, 'center'); if (Game.domainCasting && Game.domainCasting.a === b) this.text('CASTING DOMAIN — STAGGER TO INTERRUPT!', W / 2, 64, '#ff4', 13, 'center'); }
    else if (G.objective) this.text(typeof G.objective === 'function' ? G.objective() : G.objective, W / 2, 26, '#fd6', Math.round(14 * Settings.s.hudText), 'center');
    this.text('SCORE ' + G.score, W - 16, 26, '#fff', 15, 'right');
    this.text(fmtTime(G.run.time) + (G.mode && G.mode.info ? '  ' + G.mode.info() : ''), W - 16, 46, '#ccc', 13, 'right');
    if (p.combo > 1 && p.comboT > 0) this.text(p.combo + ' HIT COMBO', W - 16, 70, '#ffd84a', 16 + Math.min(10, p.combo), 'right');
    // messages
    const ts = Settings.s.hudText; let my = 130; for (const m of G.msgs) { c.globalAlpha = clamp(m.t / m.max * 3, 0, 1); this.text(m.text, W / 2, my, m.col, Math.round(15 * ts), 'center'); my += Math.round(20 * ts); } c.globalAlpha = 1;
    // ---- bottom-left: portrait + bars ----
    const port = PORTRAIT[p.kit.id]; const py = H - 106;
    // damage-source readout: what has hurt you in the last few seconds
    if (G.hurtLog) { let hy = py - 10; for (const e of G.hurtLog) { if (e.t <= 0) continue; c.globalAlpha = clamp(e.t, 0, 1); this.text('-' + Math.round(e.dmg) + '  ' + e.label, 14, hy, e.col, Math.round(13 * Settings.s.hudText)); hy -= Math.round(17 * Settings.s.hudText); } c.globalAlpha = 1; }
    c.fillStyle = '#000'; c.fillRect(12, py - 2, 92, 92); if (port) { c.imageSmoothingEnabled = false; c.drawImage(port, 14, py, 88, 88); }
    this.text(p.kit.name.toUpperCase(), 112, py + 12, p.kit.vis.fx, 15);
    this.bar(112, py + 20, 230, 16, p.hp / p.maxHp, p.hp < p.maxHp * 0.3 ? '#ff2a2a' : '#d62040', '#2a0810', 'HP ' + Math.ceil(p.hp) + '/' + Math.round(p.maxHp), p.ghostHp / p.maxHp);
    if (p.maxEn > 0) this.bar(112, py + 42, 230, 12, p.en / p.maxEn, p.burnout > 0 ? '#666' : '#3aa8ff', '#081a2a', 'CE ' + Math.floor(p.en));
    else this.bar(112, py + 42, 230, 12, p.adren / 100, '#ff9a20', '#2a1a08', 'ADRENALINE ' + Math.floor(p.adren));
    // dash pips
    for (let i = 0; i < p.dashMax; i++) { c.fillStyle = i < p.dashCharges ? '#9cf' : '#234'; c.fillRect(112 + i * 16, py + 60, 12, 5); }
    if (p.burnout > 0) this.text('BURNOUT ' + p.burnout.toFixed(1), 170, py + 66, '#f84', 11);
    // statuses
    let sx = 112; for (const k in p.st) { const S = STATUS[k]; if (!S) continue; c.fillStyle = S.col; c.fillRect(sx, py + 72, 28, 14); this.text(S.icon, sx + 14, py + 83, '#000', 10, 'center', true, false); sx += 31; }
    for (const b of p.buffs) { if (b.id === 'zone') { c.fillStyle = '#ff2040'; c.fillRect(sx, py + 72, 28, 14); this.text('ZON', sx + 14, py + 83, '#000', 10, 'center', true, false); sx += 31; } }
    if (G.keys.red) { c.fillStyle = '#e22'; c.fillRect(350, py + 20, 14, 14); this.text('KEY', 357, py + 46, '#e22', 10, 'center'); }
    // ---- bottom-center: ability bar ----
    const slots = Touch.shown ? [] : [['primary', 'LMB'], ['secondary', 'RMB'], ['q'], ['e'], ['r'], ['g', 'guard'], ['f', 'domain']];
    const sw = 50, gap = 6; let bx = W - 14 - slots.length * (sw + gap); const byy = H - 62;
    for (const [slot, act] of slots) {
      const ab = p.k[slot]; if (!ab) continue;
      const keyAct = act === 'LMB' ? 'primary' : act === 'RMB' ? 'secondary' : act === 'guard' ? 'guard' : act === 'domain' ? 'domain' : slot;
      const cd = p.cd[slot] || 0; const maxcd = slot === 'f' ? ab.cd : (ab.cd || 0.3) * p.mods.cdMul;
      const isDom = slot === 'f';
      const ready = isDom ? Domains.ready(p) : cd <= 0 && (p.maxEn <= 0 || (ab.cost || 0) * p.mods.costMul <= p.en || G.training.infEnergy);
      const col = isDom ? (ab.color || p.kit.vis.fx) : p.kit.vis.fx;
      c.fillStyle = '#000'; c.fillRect(bx - 2, byy - 2, sw + 4, sw + 4); c.fillStyle = ready ? shade(col, 0.35) : '#151018'; c.fillRect(bx, byy, sw, sw);
      if (isDom) { // domain readiness meter
        const k = ab.adren ? p.adren / 100 : (p.maxEn ? p.en / ab.cost : 0); c.fillStyle = shade(col, 0.6); c.fillRect(bx, byy + sw * (1 - clamp(k, 0, 1)), sw, sw * clamp(k, 0, 1));
        if (ready) { c.strokeStyle = Math.floor(G.time * 4) % 2 ? col : '#fff'; c.lineWidth = 3; c.strokeRect(bx - 3, byy - 3, sw + 6, sw + 6); }
      }
      const words = ab.name.split(/[\s:'-]+/).filter(Boolean); const abbr = words.length > 1 ? words[0][0] + words[1][0] : ab.name.slice(0, 2);
      this.text(abbr.toUpperCase(), bx + sw / 2, byy + 32, ready ? '#fff' : '#777', 18, 'center');
      if (cd > 0 && maxcd > 0) { c.fillStyle = 'rgba(0,0,0,0.6)'; c.beginPath(); c.moveTo(bx + sw / 2, byy + sw / 2); c.arc(bx + sw / 2, byy + sw / 2, sw * 0.7, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(cd / maxcd, 0, 1)); c.fill(); if (cd > 0.5) this.text(Math.ceil(cd) + '', bx + sw / 2, byy + 38, '#fff', 18, 'center'); }
      this.text(keyName(((Settings.s.keys[keyAct] || DEFAULT_KEYS[keyAct] || [])[0]) || ''), bx + 3, byy + 12, '#ffd84a', 11);
      if (ab.cost && p.maxEn > 0) this.text(Math.round(ab.cost * p.mods.costMul) + '', bx + sw - 3, byy + sw - 4, '#7cf', 10, 'right');
      if (isDom) this.text(ab.type === 'transform' ? 'ULT' : 'DOMAIN', bx + sw / 2, byy - 6, col, 10, 'center');
      bx += sw + gap;
    }
    // ---- minimap ----
    if (Settings.s.minimap && G.map && G.mode && G.mode.minimap !== false) this.minimap(W - 150, 84, 136);
    // ---- diagnostics ----
    if (Settings.s.showFps) {
      const f = Main.fps; this.text('FPS ' + f.toFixed(0) + '  frame ' + Main.frameMs.toFixed(1) + 'ms', 12, 20, f >= 50 ? '#4f8' : f >= 30 ? '#ff4' : '#f44', 13);
      this.text('res ' + Render.W + 'x' + Render.H + '  actors ' + G.actors.length + '  proj ' + G.projs.length + '  parts ' + G.parts.length + '  spr ' + Render.stats.sprites, 12, 36, '#aaa', 11);
      this.text('domains ' + G.domains.length + '  zones ' + G.zones.length + '  preset ' + Settings.s.preset + '  res ' + Render.W + 'x' + Render.H + (Settings.s.autoRes ? ' (auto ' + Math.round(Main.resScale * 100) + '%)' : '') + '  v' + VERSION + ' ' + BUILD.commit, 12, 50, '#aaa', 11);
    }
    if (G.training.on && !Touch.shown) this.text('TRAINING — [' + keyName(Settings.s.keys.panel[0]) + '] options', 12, Settings.s.showFps ? 66 : 20, '#9cf', 12);
  },
  minimap(x, y, size) {
    const c = this.ctx, m = Game.map, p = Game.player; const R = 12; const cs = size / (R * 2);
    c.save(); c.globalAlpha = 0.75; c.fillStyle = '#000'; c.fillRect(x, y, size, size); c.beginPath(); c.rect(x, y, size, size); c.clip();
    for (let j = -R; j < R; j++) for (let i = -R; i < R; i++) {
      const mx = (p.x | 0) + i, my = (p.y | 0) + j; if (mx < 0 || my < 0 || mx >= m.w || my >= m.h) continue; const idx = my * m.w + mx;
      if (!m.seen[idx]) continue;
      const cell = m.cells[idx]; const dd = m.doors.get(idx);
      c.fillStyle = dd ? (dd.lock ? '#e22' : '#c9a23a') : cell ? '#556' : (m.floor[idx] ? HAZARD_INFO[m.floor[idx]].glow : '#1a1a22');
      c.fillRect(x + (i + R) * cs, y + (j + R) * cs, cs + 0.5, cs + 0.5);
    }
    const toM = (wx, wy) => [x + (wx - p.x + R) * cs, y + (wy - p.y + R) * cs];
    for (const a of Game.actors) {
      if (a.dead) continue; let col = null;
      if (a.propKind === 'gate') col = '#b8f'; else if (a.kind === 'pickup') col = a.pickKind === 'keyRed' ? '#f22' : null; else if (isEnemyOf(p, a) && m.seen[(a.y | 0) * m.w + (a.x | 0)] && losClear(p.x, p.y, a.x, a.y)) col = a.boss ? '#f4a' : '#f44'; else if (a.kind === 'summon' && a.team === p.team) col = '#4f8';
      if (!col) continue; const [sx, sy] = toM(a.x, a.y); c.fillStyle = col; c.fillRect(sx - 2, sy - 2, 4, 4);
    }
    for (const D of Game.domains) { const [sx, sy] = toM(D.x, D.y); c.strokeStyle = D.def.color; c.beginPath(); c.arc(sx, sy, D.r * cs, 0, TAU); c.stroke(); }
    c.globalAlpha = 1; c.translate(x + size / 2, y + size / 2); c.rotate(p.a); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(6, 0); c.lineTo(-4, -4); c.lineTo(-4, 4); c.fill();
    c.restore(); c.strokeStyle = '#555'; c.strokeRect(x, y, size, size);
  },
};
