// ===== render.js — software raycaster, sprites, domain interiors, particles, first-person hands =====
const DOMTEX = {};
function genDomainTex(style, c1, c2) {
  const key = style + c1 + c2; if (DOMTEX[key]) return DOMTEX[key];
  const c = mkCanvas(64, 64), g = c.getContext('2d'); const r = RNG(hashStr(key));
  const grd = g.createLinearGradient(0, 0, 0, 64); grd.addColorStop(0, shade(c2, 1.4)); grd.addColorStop(1, c2); g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  const C = c1, D = shade(c1, 0.5);
  const S = {
    stars() { for (let i = 0; i < 40; i++) px(g, r.int(0, 63), r.int(0, 63), 1, 1, r.chance(0.3) ? '#fff' : C); g.strokeStyle = D; g.beginPath(); g.arc(32, 32, 20, 0, 5); g.stroke(); },
    shrine() { px(g, 0, 0, 64, 64, shade(c2, 1.6)); for (let x = 4; x < 64; x += 12) { px(g, x, 10, 3, 54, '#e8dcc8'); } px(g, 0, 8, 64, 4, C); px(g, 0, 20, 64, 2, D); oval(g, 32, 40, 8, 6, '#e8dcc8'); px(g, 29, 38, 2, 2, '#000'); px(g, 33, 38, 2, 2, '#000'); },
    ring() { for (let y = 12; y < 64; y += 14) { px(g, 0, y, 64, 3, C); px(g, 0, y + 3, 64, 1, D); } for (let x = 0; x < 64; x += 32) px(g, x, 0, 3, 64, '#444'); },
    shadow() { for (let i = 0; i < 12; i++) { g.strokeStyle = r.chance(0.5) ? C : D; g.beginPath(); const x = r.int(0, 63); g.moveTo(x, 64); g.quadraticCurveTo(x + r.int(-20, 20), 30, x + r.int(-10, 10), r.int(0, 30)); g.stroke(); } },
    swords() { for (let x = 6; x < 64; x += 14) { px(g, x, 4 + (x % 3) * 4, 2, 44, '#dde'); px(g, x - 3, 48, 8, 2, '#a83'); px(g, x, 50, 2, 10, '#432'); } },
    dolls() { for (let i = 0; i < 4; i++) { const x = 8 + i * 15, y = 14 + (i % 2) * 18; oval(g, x, y, 4, 4, '#c9a060'); px(g, x - 1, y + 3, 3, 12, '#c9a060'); px(g, x - 5, y + 6, 11, 2, '#c9a060'); px(g, x, y + 2, 1, 8, C); } },
    magma() { const n = vnoise(r, 64, 64, 10); const d = g.getImageData(0, 0, 64, 64); const [R, G2, B] = hexToRgb(C); for (let i = 0; i < 4096; i++) if (n[i] > 0.55) { d.data[i * 4] = R; d.data[i * 4 + 1] = G2 * n[i]; d.data[i * 4 + 2] = B * 0.5; } g.putImageData(d, 0, 0); },
    hands() { for (let i = 0; i < 6; i++) { const x = r.int(4, 56), y = r.int(4, 50); px(g, x, y + 4, 8, 8, D); for (let k = 0; k < 4; k++) px(g, x + k * 2, y, 1, 5, D); } },
    slots() { for (let i = 0; i < 3; i++) { px(g, 4 + i * 20, 14, 16, 30, '#111'); g.fillStyle = ['#f33', '#ffd84a', C][i]; g.font = 'bold 16px monospace'; g.fillText('7', 8 + i * 20, 36); } px(g, 0, 8, 64, 3, '#c9a23a'); px(g, 0, 48, 64, 3, '#c9a23a'); },
    court() { for (let x = 0; x < 64; x += 16) px(g, x + 1, 0, 14, 64, shade('#6a4426', r.range(0.8, 1.1))); px(g, 0, 30, 64, 4, C); oval(g, 32, 16, 6, 6, C); px(g, 31, 16, 2, 12, C); },
    blood() { for (let x = 0; x < 64; x += 4) { const h = r.int(8, 50); px(g, x, 0, 3, h, C); oval(g, x + 1.5, h, 2, 3, C); } },
    flesh() { g.strokeStyle = C; for (let i = 0; i < 10; i++) { g.beginPath(); g.moveTo(r.int(0, 64), r.int(0, 64)); g.bezierCurveTo(r.int(0, 64), r.int(0, 64), r.int(0, 64), r.int(0, 64), r.int(0, 64), r.int(0, 64)); g.stroke(); } for (let i = 0; i < 5; i++) { oval(g, r.int(5, 59), r.int(5, 59), 3, 2, '#fff'); } },
    words() { g.fillStyle = C; for (let y = 6; y < 64; y += 10) for (let x = 4; x < 64; x += 10) if (r.chance(0.7)) { px(g, x, y, 6, 1, C); px(g, x + r.int(0, 5), y, 1, 6, C); px(g, x, y + r.int(2, 5), 6, 1, C); } },
    trees() { for (let x = 2; x < 64; x += 16) { px(g, x, 0, 8, 64, '#3a2616'); px(g, x + 2, 0, 2, 64, '#4a3220'); } for (let i = 0; i < 40; i++) px(g, r.int(0, 63), r.int(0, 30), 3, 3, C); },
    ocean() { px(g, 0, 0, 64, 30, shade(C, 1.5)); px(g, 0, 30, 64, 34, C); for (let i = 0; i < 12; i++) px(g, r.int(0, 56), r.int(32, 62), r.int(4, 8), 1, '#fff'); oval(g, 48, 12, 6, 6, '#ffe'); },
    ice() { for (let i = 0; i < 8; i++) { g.fillStyle = r.chance(0.5) ? C : shade(C, 1.3); g.beginPath(); const x = r.int(0, 64); g.moveTo(x, 64); g.lineTo(x + 6, r.int(10, 40)); g.lineTo(x + 12, 64); g.fill(); } },
    glass() { g.strokeStyle = C; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(r.int(0, 64), r.int(0, 64)); g.lineTo(r.int(0, 64), r.int(0, 64)); g.stroke(); } for (let i = 0; i < 20; i++) px(g, r.int(0, 63), r.int(0, 63), 1, 1, '#fff'); },
    stage() { for (let x = 0; x < 64; x += 8) { px(g, x, 0, 6, 64, '#8a1010'); px(g, x + 1, 0, 2, 64, '#b02020'); } oval(g, 32, 60, 20, 5, 'rgba(255,240,150,0.5)'); },
    film() { px(g, 0, 0, 64, 64, '#111'); for (let y = 2; y < 64; y += 8) { px(g, 2, y, 5, 4, '#ddd'); px(g, 57, y, 5, 4, '#ddd'); } px(g, 12, 6, 40, 22, C); px(g, 12, 36, 40, 22, D); },
    eyes() { for (let i = 0; i < 9; i++) { const x = 8 + (i % 3) * 22, y = 10 + Math.floor(i / 3) * 20; oval(g, x, y, 6, 4, '#fff'); oval(g, x, y, 2, 3, C); px(g, x - 1, y - 1, 1, 1, '#000'); } },
    throne() { for (let i = 0; i < 6; i++) { g.fillStyle = C; g.beginPath(); const x = 6 + i * 10; g.moveTo(x, 64); g.lineTo(x + 3, 10 + (i % 2) * 10); g.lineTo(x + 6, 64); g.fill(); } px(g, 0, 0, 64, 4, '#c9a23a'); },
  };
  (S[style] || S.stars)();
  DOMTEX[key] = texFromCanvas(c); return DOMTEX[key];
}

const Render = {
  // average colour of each hazard texture (packed ABGR), used for flat-shaded floors on the Low preset
  hazardFlatColours() {
    const out = new Uint32Array(8); for (const hz in HAZARD_INFO) { const t = FLOORTEX[HAZARD_INFO[hz].tex]; if (!t) continue; let r = 0, g = 0, b = 0; const d = t.data; for (let i = 0; i < d.length; i++) { r += d[i] & 255; g += (d[i] >> 8) & 255; b += (d[i] >> 16) & 255; } const n = d.length; out[hz] = ((255 << 24) | ((b / n) << 16) | ((g / n) << 8) | (r / n)) >>> 0; }
    return out;
  },
  W: 426, H: 240, canvas: null, ctx: null, img: null, buf: null, zbuf: null, S: 1, horizon: 120, cam: null, skyCol: null, stats: { sprites: 0, parts: 0 },
  // per-frame scratch tables, allocated once here (adding them lazily changed Render's shape mid-game and deoptimised the renderer)
  hzMin: new Float64Array(8), hzFlat: new Uint32Array(8), hzFlatOk: false, ringR: new Float32Array(4096), ringG: new Float32Array(4096), ringB: new Float32Array(4096),
  init(canvas) { this.canvas = canvas; this.ctx = canvas.getContext('2d', { alpha: false }); this.resize(); },
  resize() {
    const s = Settings.s; const W = Math.max(160, Math.round(s.renderW * (s.autoRes && typeof Main !== 'undefined' ? Main.resScale : 1) / 2) * 2), H = Math.round(W * 9 / 16);
    if (W === this.W && H === this.H && this.img) return;
    this.W = W; this.H = H; this.canvas.width = W; this.canvas.height = H;
    this.img = this.ctx.createImageData(W, H); this.buf = new Uint32Array(this.img.data.buffer); this.zbuf = new Float32Array(W);
    this.colDX = new Float32Array(W); this.colDY = new Float32Array(W); this.skyX = new Int32Array(W);
    this.lightR = new Float32Array(W); this.lightG = new Float32Array(W); this.lightB = new Float32Array(W);
  },
  project(wx, wy, wz) { // -> {x, y(bottom at height wz), depth, scale}
    const c = this.cam; const rx = wx - c.x, ry = wy - c.y;
    const depth = rx * c.dx + ry * c.dy; if (depth < 0.05) return null;
    const lat = rx * c.px + ry * c.py; // plane is unit-perpendicular scaled by tanHalf
    const sx = this.W / 2 + (lat / depth) * this.S;
    const sy = this.horizon + (c.z - (wz || 0)) * this.S / depth;
    return { x: sx, y: sy, d: depth, k: this.S / depth };
  },
  frame(p, dt) {
    const s = Settings.s; this.resize();
    const W = this.W, H = this.H, buf = this.buf, zb = this.zbuf; const G = Game, m = G.map;
    const fov = s.fov * Math.PI / 180; const th = Math.tan(fov / 2); this.S = (W / 2) / th;
    const bob = s.headBob && p.bobAmp ? Math.sin(p.bobT * 2) * p.bobAmp * 0.6 : 0;
    const shake = G.shake > 0 ? G.shake : 0;
    this.horizon = Math.round(H / 2 + bob * H * 0.012 + (shake ? rand(-1, 1) * shake * H * 0.02 : 0));
    const ang = p.a + (shake ? rand(-1, 1) * shake * 0.01 : 0);
    const dx = Math.cos(ang), dy = Math.sin(ang);
    this.cam = { x: p.x, y: p.y, z: 0.5, dx, dy, px: -dy, py: dx, a: ang };
    // domain environment
    const D = Domains.playerDomain(); const env = D ? D.def : null; const envK = D ? (D.active ? D.openT : clamp(D.closing / 0.6, 0, 1)) : 0;
    const T = THEMES[m.theme];
    const fogHex = env && envK > 0.5 ? env.color2 : T.fog; const [fr, fg, fb] = hexToRgb(fogHex);
    const fogDist = env && envK > 0.5 ? 9 : (T.sky ? 14 : 11);
    const light = T.light;
    const domWall = env && envK > 0.5 ? genDomainTex(env.wall, env.color, env.color2) : null;
    // per-column ray dirs & sky
    const skyTex = (env && envK > 0.5) ? SKY[env.sky || 'void'] : (T.sky && s.sky ? SKY[T.sky] : null);
    for (let x = 0; x < W; x++) {
      const cx = 2 * x / W - 1; this.colDX[x] = dx + this.cam.px * cx * th; this.colDY[x] = dy + this.cam.py * cx * th;
      if (skyTex) { const a2 = ang + Math.atan(cx * th); this.skyX[x] = ((Math.floor((a2 / TAU) * 1024) % 512) + 512) % 512; }
    }
    // dynamic lights per column computed after wall hit
    const lights = s.lighting ? G.lights : [];
    // ---------- floor & ceiling ----------
    const hor = this.horizon; const camZ = 0.5;
    const ceilTex = T.ceil ? FLOORTEX[T.ceil] : null;
    const baseFloor = FLOORTEX[T.floor];
    const flat = !s.floorTex;
    const fogPack = pack(fr, fg, fb);
    const dcx = D ? D.x : 0, dcy = D ? D.y : 0, dR = D ? D.r * (D.active ? D.openT : 1) : 0, dR2 = dR * dR;
    const [e1r, e1g, e1b] = env ? hexToRgb(env.color) : [0, 0, 0]; const [e2r, e2g, e2b] = env ? hexToRgb(env.color2) : [0, 0, 0];
    const tm = G.time;
    // hazards: damaging floors pulse so they read clearly at any preset; flat floors use each hazard's average colour
    const hzPat = !!Settings.s.hzPattern;
    if (!this.hzFlatOk) { this.hzFlat.set(Render.hazardFlatColours()); this.hzFlatOk = true; }
    const hzMin = this.hzMin, hzFlat = this.hzFlat;
    { const pulse = 0.6 + 0.22 * Math.sin(tm * 4); for (let k = 1; k < 8; k++) hzMin[k] = k === HZ.WATER ? 0 : pulse; hzMin[HZ.LAVA] = 0.85 + 0.15 * Math.sin(tm * 3); } // per-frame hazard glow floor
    // domain floor rings: precompute colour by squared distance (avoids sqrt+sin per pixel — big win on slow CPUs)
    let ringR = null, ringG = null, ringB = null; const RQ = 16;
    if (env && envK > 0.5) {
      const n = Math.ceil(dR * dR * RQ) + 2; ringR = this.ringR && this.ringR.length >= n ? this.ringR : (this.ringR = new Float32Array(n + 64)); ringG = this.ringG && this.ringG.length >= n ? this.ringG : (this.ringG = new Float32Array(n + 64)); ringB = this.ringB && this.ringB.length >= n ? this.ringB : (this.ringB = new Float32Array(n + 64));
      for (let i = 0; i < n; i++) { const dd = Math.sqrt(i / RQ); const ring = (Math.sin(dd * 3 - tm * 2) + 1) * 0.5; const k2 = ring * ring * ring * 0.6; ringR[i] = e2r + (e1r - e2r) * k2; ringG[i] = e2g + (e1g - e2g) * k2; ringB[i] = e2b + (e1b - e2b) * k2; }
    }
    for (let y = 0; y < H; y++) {
      const isFloor = y > hor; const pr = isFloor ? y - hor : hor - y;
      if (pr === 0) { for (let x = 0; x < W; x++) buf[y * W + x] = fogPack; continue; }
      const rowDist = (isFloor ? camZ : (1 - camZ)) * this.S / pr;
      const row = y * W;
      if (!isFloor && (!ceilTex || (env && envK > 0.5)) && skyTex) { // sky
        const sy = clamp(Math.floor((y / Math.max(1, hor)) * 127), 0, 127) * 512; const sd = skyTex.data;
        for (let x = 0; x < W; x++) buf[row + x] = sd[sy + this.skyX[x]];
        continue;
      }
      let b = clamp(1 - rowDist / fogDist, 0, 1) * light; if (!isFloor) b *= 0.8;
      const ib = 1 - b;
      const fx0 = p.x + rowDist * this.colDX[0], fy0 = p.y + rowDist * this.colDY[0];
      const stepX = rowDist * (this.colDX[W - 1] - this.colDX[0]) / (W - 1), stepY = rowDist * (this.colDY[W - 1] - this.colDY[0]) / (W - 1);
      let fx = fx0, fy = fy0;
      const step = flat ? 2 : 1;
      for (let x = 0; x < W; x += step) {
        const cxi = fx | 0, cyi = fy | 0; let col;
        if (cxi >= 0 && cyi >= 0 && cxi < m.w && cyi < m.h) {
          let tex = isFloor ? baseFloor : ceilTex; let hz = 0;
          if (isFloor) { hz = m.floor[cyi * m.w + cxi]; if (hz) tex = FLOORTEX[HAZARD_INFO[hz].tex]; }
          let ri = -1; if (ringR) { const ddx2 = fx - dcx, ddy2 = fy - dcy, d2 = ddx2 * ddx2 + ddy2 * ddy2; if (d2 < dR2) ri = (d2 * RQ) | 0; } // domain floor only while one is shown
          if (ri >= 0) {
            // domain floor: glowing rings from domain centre
            const rr = ringR[ri], gg = ringG[ri], bb2 = ringB[ri];
            col = ((255 << 24) | ((bb2 * b + fb * ib) << 16) | ((gg * b + fg * ib) << 8) | (rr * b + fr * ib)) >>> 0;
          } else if (!tex) col = fogPack;
          else {
            let c2;
            if (flat) c2 = hz ? hzFlat[hz] : tex.data[2080]; else c2 = tex.data[((((fy - cyi) * 64) | 0) & 63) * 64 + ((((fx - cxi) * 64) | 0) & 63)];
            let bb = hz ? Math.max(b, hzMin[hz]) : b;
            if (hz && hzPat) { // accessibility: a distinct pattern per hazard so floors don't rely on colour alone
              const u = fx - cxi, v = fy - cyi; let mark = false;
              if (hz === HZ.LAVA) mark = ((u + v) * 3) % 1 < 0.28; // diagonal stripes
              else if (hz === HZ.TOXIC) { const du = (u * 3) % 1 - 0.5, dv = (v * 3) % 1 - 0.5; mark = du * du + dv * dv < 0.07; } // dots
              else if (hz === HZ.RAIL) mark = (v * 4) % 1 < 0.22; // bars
              else if (hz === HZ.THORNS) { const a1 = u - v, a2 = u + v - 1; mark = (a1 < 0.09 && a1 > -0.09) || (a2 < 0.09 && a2 > -0.09); } // cross-hatch
              if (mark) bb *= 0.25;
            }
            const ibb = 1 - bb;
            col = ((255 << 24) | ((((c2 >> 16) & 255) * bb + fb * ibb) << 16) | ((((c2 >> 8) & 255) * bb + fg * ibb) << 8) | ((c2 & 255) * bb + fr * ibb)) >>> 0;
          }
        } else col = fogPack;
        buf[row + x] = col; if (flat && x + 1 < W) buf[row + x + 1] = col;
        fx += stepX * step; fy += stepY * step;
      }
    }
    // ---------- walls ----------
    const domains = G.domains;
    for (let x = 0; x < W; x++) {
      const rdx = this.colDX[x], rdy = this.colDY[x];
      let mapX = p.x | 0, mapY = p.y | 0;
      const ddx = Math.abs(1 / rdx), ddy = Math.abs(1 / rdy);
      let stepX, stepY, sdx, sdy;
      if (rdx < 0) { stepX = -1; sdx = (p.x - mapX) * ddx; } else { stepX = 1; sdx = (mapX + 1 - p.x) * ddx; }
      if (rdy < 0) { stepY = -1; sdy = (p.y - mapY) * ddy; } else { stepY = 1; sdy = (mapY + 1 - p.y) * ddy; }
      let side = 0, hitTex = 0, perp = 30, wallX = 0, n = 0, doorOff = 0;
      while (n++ < 64) {
        if (sdx < sdy) { sdx += ddx; mapX += stepX; side = 0; } else { sdy += ddy; mapY += stepY; side = 1; }
        if (mapX < 0 || mapY < 0 || mapX >= m.w || mapY >= m.h) { perp = side === 0 ? sdx - ddx : sdy - ddy; hitTex = 1; break; }
        const idx = mapY * m.w + mapX; const c = m.cells[idx];
        if (c) {
          perp = side === 0 ? sdx - ddx : sdy - ddy;
          wallX = side === 0 ? p.y + perp * rdy : p.x + perp * rdx; wallX -= Math.floor(wallX);
          const dr = m.doors.get(idx);
          if (dr && dr.open > 0) { if (wallX < dr.open) continue; doorOff = dr.open; }
          hitTex = c; break;
        }
      }
      if (perp < 0.01) perp = 0.01;
      // domain barrier (circle) intersection
      let barrier = null, bd = perp;
      for (let k = 0; k < domains.length; k++) {
        const Dm = domains[k]; if (Dm.open) continue; const rr = Dm.r * (Dm.active ? Dm.openT : clamp(Dm.closing / 0.6, 0, 1)); if (rr < 0.3) continue;
        const ox = p.x - Dm.x, oy = p.y - Dm.y; const A = rdx * rdx + rdy * rdy, B = 2 * (ox * rdx + oy * rdy), C = ox * ox + oy * oy - rr * rr;
        const disc = B * B - 4 * A * C; if (disc < 0) continue; const sq = Math.sqrt(disc);
        const t1 = (-B - sq) / (2 * A), t2 = (-B + sq) / (2 * A); const t = C < 0 ? t2 : (t1 > 0 ? t1 : -1);
        if (t > 0 && t < bd) { bd = t; barrier = Dm; }
      }
      let tex, texX, b;
      if (barrier) {
        perp = bd; const hx = p.x + rdx * bd, hy = p.y + rdy * bd; const aa = Math.atan2(hy - barrier.y, hx - barrier.x);
        tex = barrier.wallTex || (barrier.wallTex = genDomainTex(barrier.def.wall, barrier.def.color, barrier.def.color2)); // cached per domain (a per-column cache key allocated a string every column, every frame)
        texX = ((Math.floor((aa / TAU) * 64 * barrier.r) % 64) + 64) % 64;
        const inside = dist(p.x, p.y, barrier.x, barrier.y) < barrier.r; b = inside ? 1 : 0.45; side = 0;
      } else {
        tex = TEX[hitTex] || TEX[1]; if (domWall && Math.hypot(p.x + rdx * perp - dcx, p.y + rdy * perp - dcy) < dR) tex = domWall;
        texX = ((wallX - doorOff) * 64) | 0; if ((side === 0 && rdx > 0) || (side === 1 && rdy < 0)) texX = 63 - texX; texX &= 63;
        b = clamp(1 - perp / fogDist, 0, 1) * light * (side ? 0.78 : 1);
      }
      zb[x] = perp;
      const lineH = this.S / perp; let y0 = Math.floor(hor - lineH * (1 - camZ)), y1 = Math.floor(hor + lineH * camZ);
      const tstep = 64 / (y1 - y0 || 1); let ty = 0; if (y0 < 0) { ty = -y0 * tstep; y0 = 0; } if (y1 > H) y1 = H;
      // dynamic light at hit point
      let lr = 0, lg = 0, lb = 0;
      if (lights.length) { const hx = p.x + rdx * perp, hy = p.y + rdy * perp; for (const L of lights) { const d = Math.hypot(hx - L.x, hy - L.y); if (d < L.r) { const k = (1 - d / L.r) * (L.t / L.max) * 0.9; lr += L.col[0] * k; lg += L.col[1] * k; lb += L.col[2] * k; } } }
      const ib = 1 - b; const td = tex.data;
      for (let y = y0; y < y1; y++) {
        const c2 = td[((ty | 0) & 63) * 64 + texX]; ty += tstep;
        let r = (c2 & 255) * b + fr * ib + lr * ((c2 & 255) / 255 + 0.2), g2 = ((c2 >> 8) & 255) * b + fg * ib + lg * (((c2 >> 8) & 255) / 255 + 0.2), bl = ((c2 >> 16) & 255) * b + fb * ib + lb * (((c2 >> 16) & 255) / 255 + 0.2);
        if (r > 255) r = 255; if (g2 > 255) g2 = 255; if (bl > 255) bl = 255;
        buf[y * W + x] = ((255 << 24) | (bl << 16) | (g2 << 8) | r) >>> 0;
      }
    }
    // ---------- sprites ----------
    const spr = []; const cam = this.cam;
    for (const a of G.actors) {
      if (a === p) continue; if (a.dead && a.kind !== 'curse' && a.kind !== 'sorc' && a.kind !== 'summon') continue;
      if (a.dead && a.deadT > 25) continue;
      const rx = a.x - p.x, ry = a.y - p.y; const depth = rx * dx + ry * dy; if (depth < 0.15 || depth > 30) continue;
      spr.push({ a, d: depth });
    }
    for (const pr of G.projs) { if (pr.delay > 0) continue; const rx = pr.x - p.x, ry = pr.y - p.y; const depth = rx * dx + ry * dy; if (depth < 0.15 || depth > 30) continue; spr.push({ pr, d: depth }); }
    spr.sort((u, v) => v.d - u.d);
    this.stats.sprites = spr.length;
    for (const it of spr) {
      if (it.a) this.drawActor(it.a, fr, fg, fb, fogDist, light);
      else this.drawProj(it.pr, fogDist);
    }
    this.ctx.putImageData(this.img, 0, 0);
    // ---------- vector layer: decals, particles ----------
    this.drawDecals();
    this.drawParticles();
  },
  // The first domain expansion of a session stalled the renderer (measured 15–45 ms frames in the container, longer on slow
  // devices): the domain floor, wall and barrier paths had never run, so the optimised frame() was thrown away on first contact
  // and ran unoptimised until recompiled. At run start (behind the loading banner) render a couple of frames with a stand-in
  // domain, inside one and facing one from outside, so those paths are already warm. Real domain objects (Domains.make), no
  // game state touched; once per session.
  warmed: false,
  warmDomain() {
    const G = Game, p = G.player; if (this.warmed || !p || !G.map || !G.domains || G.domains.length) return; this.warmed = true;
    const own = p.k && p.k.f, closed = CHARACTERS.map(c => c.domain).find(f => f && f.type !== 'open' && f.type !== 'transform' && f.r);
    const defs = [closed]; if (own && own.r && own.type !== 'transform' && own !== closed) defs.push(own);
    const keep = G.domains, shake = G.shake; G.shake = 0;
    try {
      for (const f of defs) for (const [openT, outside] of [[0.12, false], [1, false], [1, true]]) { // opening (barrier fills the view), open (domain floor / walls), seen from outside
        const D = primeShape(Domains.make(p, f)); D.openT = Math.max(openT, 0.5 / D.r);
        if (outside) { D.x = p.x + Math.cos(p.a) * (D.r + 1.5); D.y = p.y + Math.sin(p.a) * (D.r + 1.5); }
        G.domains = [D]; const pd = p.domain; p.domain = D; this.frame(p, 0); p.domain = pd;
      }
    } catch (e) { }
    G.domains = keep; G.shake = shake;
  },
  /* per texture column: first opaque row in [0, tw), last opaque row in [tw, 2tw) (top > bot for an empty column) */
  spanCache: new WeakMap(),
  spans(tex) {
    let s = this.spanCache.get(tex); if (s) return s;
    const tw = tex.w, th = tex.h, td = tex.data; s = new Int16Array(tw * 2);
    for (let x = 0; x < tw; x++) { let t = th, bo = -1; for (let y = 0; y < th; y++) if (td[y * tw + x] >>> 24) { if (y < t) t = y; bo = y; } s[x] = t; s[tw + x] = bo; }
    this.spanCache.set(tex, s); return s;
  },
  drawActor(a, fr, fg, fb, fogDist, light) {
    const S = SPR[a.sprite]; if (!S) return;
    let tex;
    const F = S.frames;
    if (a.dead) tex = F.dead;
    else if (a.anim === 'hurt' && a.animT > 0) tex = F.hurt;
    else if ((a.anim === 'atk') && a.animT > 0) tex = F.atk;
    else if (a.anim === 'cast' && a.animT > 0) tex = F.cast;
    else if (a.guard.on) tex = F.block;
    else tex = F.idle[(Math.floor(a.walk * 2.2) + (a.kind === 'pickup' ? 0 : 0)) & 1];
    const size = (S.scale || 1) * (a.size || 1);
    let z = (S.fly || a.flyZ || 0); if (a.kind === 'pickup') z = 0.05 + Math.sin(Game.time * 3 + a.bob) * 0.05;
    if (a.dead) z = 0;
    const P = this.project(a.x, a.y, z); if (!P) return;
    const h = size * P.k; const w = h * tex.w / tex.h;
    const x0 = Math.round(P.x - w / 2), x1 = Math.round(P.x + w / 2), yb = P.y, y0 = Math.round(yb - h), y1 = Math.round(yb);
    const W = this.W, H = this.H, buf = this.buf, zb = this.zbuf, td = tex.data, tw = tex.w, th = tex.h;
    let b = clamp(1 - P.d / fogDist, 0, 1) * Math.max(light, 0.75); const ib = 1 - b;
    let tint = 0, tr = 255, tg = 255, tb = 255;
    if (a.flash > 0) { tint = 0.65; }
    else if (a.ai && a.ai.wind > 0 && Math.floor(Game.time * 14) % 2) { tint = 0.35; tg = 60; tb = 60; }
    else if (a.st.freeze || a.st.chill) { tint = 0.35; tr = 160; tg = 220; tb = 255; }
    else if (a.st.burn) { tint = 0.2; tr = 255; tg = 140; tb = 40; }
    else if (a.st.framed) { tint = 0.4; tr = 255; tg = 255; tb = 200; }
    else if (a.st.caged) { tint = 0.3; tr = 170; tg = 240; tb = 255; }
    else if (a.transform) { tint = 0.18 + Math.sin(Game.time * 10) * 0.08; [tr, tg, tb] = hexToRgb(a.kit.vis.fx); }
    else if (a.veil > 0) { tint = 0.25; tr = 150; tg = 200; tb = 255; }
    if (a.data.invis > 0 && a.team !== Game.player.team) return;
    const ghost = a.data.invis > 0 ? 0.5 : 0;
    const it = 1 - tint;
    const fx0 = Math.max(0, x0), fx1 = Math.min(W, x1), fy0 = Math.max(0, y0), fy1 = Math.min(H, y1);
    const txStep = tw / ((x1 - x0) || 1), tyStep = th / ((y1 - y0) || 1), ty0 = (fy0 - y0) * tyStep;
    /* tint folded into per-channel scale + offset; each column only walks its opaque rows (spans cached per texture) */
    const sr = b * it, kr = tr * tint * b + fr * ib, kg = tg * tint * b + fg * ib, kb = tb * tint * b + fb * ib;
    const spans = this.spans(tex);
    for (let x = fx0; x < fx1; x++) {
      if (P.d >= zb[x]) continue;
      const tx = ((x - x0) * txStep) | 0; if (tx < 0 || tx >= tw) continue;
      const top = spans[tx], bot = spans[tw + tx]; if (top > bot) continue;
      /* screen rows whose texel row lies in [top, bot], one spare row each side against rounding */
      let ya = fy0, yz = fy1;
      const yt = y0 + Math.ceil(top / tyStep) - 1; if (yt > ya) ya = yt;
      const yb2 = y0 + Math.ceil((bot + 1) / tyStep) + 1; if (yb2 < yz) yz = yb2;
      let tyf = (ya - y0) * tyStep;
      for (let y = ya; y < yz; y++, tyf += tyStep) {
        const ty = tyf | 0; if (ty >= th) break;
        const c = td[ty * tw + tx]; if ((c >>> 24) === 0) continue;
        if (ghost && (x + y) & 1) continue;
        buf[y * W + x] = ((255 << 24) | (((c >> 16) & 255) * sr + kb) << 16 | (((c >> 8) & 255) * sr + kg) << 8 | ((c & 255) * sr + kr)) >>> 0;
      }
    }
    a._sx = P.x; a._sy = y0; a._sd = P.d; a._vis = fx1 > fx0 && P.d < zb[clamp(Math.round(P.x), 0, W - 1)] + 0.5;
  },
  drawProj(pr, fogDist) {
    const tex = projSprite(pr.kind, pr.color); const P = this.project(pr.x, pr.y, pr.z - 0.12 * (pr.size || 0.5)); if (!P) return;
    const h = (pr.size || 0.5) * 0.45 * P.k; const w = h;
    const x0 = Math.round(P.x - w / 2), x1 = Math.round(P.x + w / 2), y0 = Math.round(P.y - h), y1 = Math.round(P.y);
    const W = this.W, H = this.H, buf = this.buf, zb = this.zbuf, td = tex.data;
    for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) {
      if (P.d >= zb[x]) continue; const tx = Math.floor((x - x0) / (x1 - x0 || 1) * 16); if (tx < 0 || tx > 15) continue;
      for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) { const c = td[Math.floor((y - y0) / (y1 - y0 || 1) * 16) * 16 + tx]; if ((c >>> 24) === 0) continue; buf[y * W + x] = c; }
    }
  },
  ring(x, y, r, col, alpha, z = 0, fill) {
    const c = this.ctx; const n = 28; let started = false; c.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = i / n * TAU; const P = this.project(x + Math.cos(a) * r, y + Math.sin(a) * r, z);
      if (!P || P.x < -200 || P.x > this.W + 200) { started = false; continue; }
      if (!started) { c.moveTo(P.x, P.y); started = true; } else c.lineTo(P.x, P.y);
    }
    c.globalAlpha = alpha; if (fill) { c.fillStyle = col; c.fill(); } else { c.strokeStyle = col; c.lineWidth = Math.max(1, this.W / 320); c.stroke(); } c.globalAlpha = 1;
  },
  drawDecals() {
    const G = Game;
    for (const z of G.zones) {
      if (z.kind === 'invisible' || z.kind === 'domainBarrier') continue;
      if (dist(z.x, z.y, G.player.x, G.player.y) > 18) continue;
      const k = z.max ? clamp(z.t / z.max, 0, 1) : 1;
      if (z.kind === 'telegraph') { this.ring(z.x, z.y, z.r, z.color, 0.25, 0, true); this.ring(z.x, z.y, z.r * (1 - k), z.color, 0.9); }
      else if (z.kind === 'cage') { this.ring(z.x, z.y, 0.45, z.color, 0.9, 0); this.ring(z.x, z.y, 0.45, z.color, 0.9, 1); }
      else if (z.kind === 'stance' || z.kind === 'barrier') { this.ring(z.x, z.y, z.r, z.color, 0.6 + Math.sin(G.time * 8) * 0.2, 0.02); if (z.kind === 'barrier') this.ring(z.x, z.y, z.r, z.color, 0.35, 0.9); }
      else this.ring(z.x, z.y, z.r, z.color || '#fff', 0.15, 0.01, true);
    }
    for (const D of G.domains) if (D.open && D.active) this.ring(D.x, D.y, D.r * D.openT, D.def.color, 0.7, 0.01);
  },
  drawParticles() {
    const c = this.ctx, zb = this.zbuf, W = this.W; let n = 0;
    for (const pt of Game.parts) {
      const P = this.project(pt.x, pt.y, pt.z); if (!P) continue; const sx = P.x | 0; if (sx < 0 || sx >= W || P.d > zb[sx]) continue;
      const s = Math.max(1, pt.size * P.k * 0.03); c.globalAlpha = clamp(pt.life / pt.max * 1.5, 0, 1); c.fillStyle = pt.col; c.fillRect(sx - s / 2, P.y - s / 2, s, s); n++;
    }
    c.globalAlpha = 1; this.stats.parts = n;
  },
};

// ---------- first-person hands (procedural pixel art, animated per character) ----------
function drawHands(ctx, W, H, a) {
  const k = W / 320; const v = a.kit.vis; const fp = a.fp; const t = fp.act ? clamp(fp.t / fp.dur, 0, 1) : 1; const G = Game;
  const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x * k), Math.round(y * k), Math.ceil(w * k), Math.ceil(h * k)); };
  const bobX = Settings.s.headBob ? Math.cos(a.bobT) * a.bobAmp * 6 : 0, bobY = Settings.s.headBob ? Math.abs(Math.sin(a.bobT)) * a.bobAmp * 5 : 0;
  const sleeve = v.outfit, skin = v.skin, fx = v.fx, wp = v.weapon;
  const swing = fp.act === 'primary' ? Math.sin(t * Math.PI) : 0;
  const cast = (fp.act === 'secondary' || fp.act === 'cast') ? Math.sin(t * Math.PI) : 0;
  const sign = fp.act === 'sign' && fp.t < fp.dur;
  const guardOn = a.guard.on, focus = a.focus;
  const ranged = a.k.primary && a.k.primary.ranged;
  // glow aura for transform / focus
  if (a.transform || focus || sign) { ctx.globalAlpha = 0.25 + Math.sin(G.time * 12) * 0.1; ctx.fillStyle = fx; ctx.beginPath(); ctx.ellipse(160 * k, 175 * k, 120 * k, 50 * k, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  const hand = (x, y, flip, sc = 1, fist = true) => { // forearm + hand
    const s = sc; R(x - 14 * s, y + 10 * s, 28 * s, 60 * s, sleeve); R(x - 14 * s, y + 10 * s, 4 * s, 60 * s, shade(sleeve, 1.3)); R(x - 14 * s, y + 8 * s, 28 * s, 5 * s, v.accent);
    R(x - 12 * s, y - 12 * s, 24 * s, 22 * s, skin); R(x - 12 * s, y - 12 * s, 24 * s, 3 * s, shade(skin, 1.15));
    if (fist) for (let i = 0; i < 4; i++) R(x - 11 * s + i * 6 * s, y - 15 * s, 5 * s, 6 * s, shade(skin, 0.9 + (i % 2) * 0.08));
    else for (let i = 0; i < 4; i++) R(x - 11 * s + i * 6 * s, y - 26 * s, 5 * s, 16 * s, shade(skin, 0.92 + (i % 2) * 0.06));
    R(x + (flip ? 10 : -16) * s, y - 6 * s, 6 * s, 12 * s, shade(skin, 0.85));
    if (wp === 'claws' && fist) for (let i = 0; i < 4; i++) R(x - 10 * s + i * 6 * s, y - 24 * s, 2 * s, 10 * s, '#c22');
  };
  if (sign) { // hand sign for domain expansion
    const pulse = Math.sin(G.time * 20) * 2; hand(148, 120 + pulse, false, 1.1, false); hand(172, 120 + pulse, true, 1.1, false);
    ctx.globalAlpha = 0.6; ctx.strokeStyle = a.k.f.color || fx; ctx.lineWidth = 2 * k; ctx.beginPath(); ctx.arc(160 * k, 100 * k, (20 + fp.t * 40) * k, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; return;
  }
  if (guardOn) {
    hand(140 + bobX, 140 + bobY, false, 1.15); hand(182 + bobX, 136 + bobY, true, 1.15);
    if (a.k.g.type === 'infinity' || a.k.g.type === 'barrier') { ctx.globalAlpha = 0.25; ctx.fillStyle = fx; ctx.beginPath(); ctx.arc(160 * k, 120 * k, 90 * k, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
    if (wp === 'shield') { R(120, 95, 80, 70, '#8a8f99'); R(124, 99, 72, 62, '#6a6f79'); R(150, 110, 20, 30, '#c9a23a'); }
    return;
  }
  // left hand (casting hand)
  const lx = 78 + bobX + cast * 55, ly = 150 + bobY - cast * 35;
  hand(lx, ly, false, 1 + cast * 0.2, !cast);
  if (cast || focus) { ctx.globalAlpha = 0.85; ctx.fillStyle = fx; ctx.beginPath(); ctx.arc(lx * k, (ly - 22) * k, (6 + cast * 8 + (focus ? Math.sin(G.time * 15) * 2 + 4 : 0)) * k, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(lx * k, (ly - 22) * k, (2 + cast * 3) * k, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  if (wp === 'shield') { R(lx - 30, ly - 30, 34, 50, '#8a8f99'); R(lx - 26, ly - 26, 26, 42, '#6a6f79'); R(lx - 18, ly - 14, 10, 18, '#c9a23a'); }
  // right hand (weapon hand)
  let rx = 242 + bobX, ry = 150 + bobY;
  if (ranged) { rx -= swing * 60; ry -= swing * 30; }
  else { rx -= swing * 75; ry -= swing * 45; }
  const sc = 1 + swing * 0.25;
  if (wp === 'cannon') {
    R(rx - 20, ry - 20, 44, 90, '#5a6670'); R(rx - 16, ry - 16, 36, 30, '#7a8690'); R(rx - 8, ry - 30, 20, 16, '#3a4650'); R(rx - 4, ry - 34, 12, 6, swing > 0.2 ? '#ff4' : '#f33');
  } else {
    hand(rx, ry, true, sc, true);
    const bladeCol = wp === 'katana' || wp === 'sword' || wp === 'blade' ? (wp === 'sword' ? '#d8d0b0' : '#e8eef8') : null;
    if (bladeCol) { const ang = -2.2 + swing * 1.6; ctx.strokeStyle = bladeCol; ctx.lineWidth = 4 * k; ctx.beginPath(); ctx.moveTo(rx * k, (ry - 12) * k); ctx.lineTo((rx + Math.cos(ang) * 95) * k, (ry - 12 + Math.sin(ang) * 95) * k); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1 * k; ctx.stroke(); R(rx - 8, ry - 16, 16, 5, '#a83'); }
    if (wp === 'polearm' || wp === 'staff' || wp === 'naginata') { const ang = -2.0 + swing * 1.2; ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 5 * k; ctx.beginPath(); ctx.moveTo((rx - Math.cos(ang) * 30) * k, (ry - 10 - Math.sin(ang) * 30) * k); ctx.lineTo((rx + Math.cos(ang) * 110) * k, (ry - 10 + Math.sin(ang) * 110) * k); ctx.stroke(); if (wp !== 'staff') { ctx.strokeStyle = '#dde'; ctx.lineWidth = 6 * k; ctx.beginPath(); ctx.moveTo((rx + Math.cos(ang) * 100) * k, (ry - 10 + Math.sin(ang) * 100) * k); ctx.lineTo((rx + Math.cos(ang) * 130) * k, (ry - 10 + Math.sin(ang) * 130) * k); ctx.stroke(); } }
    if (wp === 'hammer' || wp === 'gavel') { const ang = -1.9 + swing * 1.3; const hx = rx + Math.cos(ang) * 60, hy = ry - 10 + Math.sin(ang) * 60; ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 5 * k; ctx.beginPath(); ctx.moveTo(rx * k, (ry - 10) * k); ctx.lineTo(hx * k, hy * k); ctx.stroke(); R(hx - 14, hy - 10, 28, 20, wp === 'gavel' ? '#c9a23a' : '#777'); R(hx - 14, hy - 10, 28, 4, '#aaa'); }
  }
  // Mika weapon override & Pando paws etc
  if (a.kit.id === 'mika' && a.data.weapon === 2) R(rx - 18, ry - 70 + swing * 30, 36, 30, '#555');
  if (swing > 0.6 && !ranged) { ctx.globalAlpha = 0.35; ctx.strokeStyle = fx; ctx.lineWidth = 3 * k; ctx.beginPath(); ctx.arc(160 * k, 120 * k, 70 * k, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke(); ctx.globalAlpha = 1; }
  if (ranged && swing > 0.5) { ctx.globalAlpha = 0.8; ctx.fillStyle = fx; ctx.beginPath(); ctx.arc((rx) * k, (ry - 24) * k, 7 * k, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
}
