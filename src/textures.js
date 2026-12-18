// ===== textures.js — procedural pixel-art textures (walls, floors, skies) =====
const TS = 64; // texture size
const TEX = [];   // index -> {data:Uint32Array, avg}
const TEXID = {}; // name -> index
const FLOORTEX = {}; // name -> tex
const SKY = {};
// generator canvases are read back with getImageData: keep them CPU-side (Chrome warns, and GPU readbacks are slow)
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d', { willReadFrequently: true }); return c; }
function texFromCanvas(c) {
  const g = c.getContext('2d'); const d = g.getImageData(0, 0, c.width, c.height);
  return { w: c.width, h: c.height, data: new Uint32Array(d.data.buffer.slice(0)) };
}
function vnoise(rng, w, h, cell) { // tileable value noise
  const gw = Math.ceil(w / cell), gh = Math.ceil(h / cell); const g = [];
  for (let i = 0; i < gw * gh; i++) g.push(rng.f());
  const out = new Float32Array(w * h);
  /* the column terms do not depend on the row: computed once (same arithmetic as before, so the same values) */
  const cA = new Int32Array(w), cB = new Int32Array(w), cS = new Float64Array(w);
  for (let x = 0; x < w; x++) { const fx = x / cell, x0 = Math.floor(fx), tx = fx - x0; cA[x] = x0 % gw; cB[x] = (x0 + 1) % gw; cS[x] = tx * tx * (3 - 2 * tx); }
  for (let y = 0; y < h; y++) {
    const fy = y / cell, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), r0 = (y0 % gh) * gw, r1 = ((y0 + 1) % gh) * gw;
    for (let x = 0; x < w; x++) {
      const a = g[r0 + cA[x]], b = g[r0 + cB[x]], c = g[r1 + cA[x]], d = g[r1 + cB[x]], sx = cS[x];
      const top = a + (b - a) * sx, bot = c + (d - c) * sx;
      out[y * w + x] = top + (bot - top) * sy;
    }
  }
  return out;
}
function paintTex(seed, fn, w = TS, h = TS) {
  const c = mkCanvas(w, h), g = c.getContext('2d'); const rng = RNG(seed);
  fn(g, rng, w, h); return c;
}
function grain(g, rng, w, h, amt, base) {
  const d = g.getImageData(0, 0, w, h); const n = vnoise(rng, w, h, 8), n2 = vnoise(rng, w, h, 3);
  for (let i = 0; i < w * h; i++) {
    const k = 1 + (n[i] - 0.5) * amt + (n2[i] - 0.5) * amt * 0.6 + (rng.f() - 0.5) * amt * 0.5;
    d.data[i * 4] = clamp(d.data[i * 4] * k, 0, 255); d.data[i * 4 + 1] = clamp(d.data[i * 4 + 1] * k, 0, 255); d.data[i * 4 + 2] = clamp(d.data[i * 4 + 2] * k, 0, 255);
  }
  g.putImageData(d, 0, 0);
}
function bricks(g, rng, w, h, col, mortar, bh = 8, bw = 16) {
  g.fillStyle = mortar; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += bh) {
    const off = (y / bh) % 2 ? bw / 2 : 0;
    for (let x = -bw; x < w + bw; x += bw) {
      g.fillStyle = shade(col, rng.range(0.8, 1.15)); g.fillRect(x + off + 1, y + 1, bw - 1, bh - 1);
    }
  }
}
function cracks(g, rng, n, col) {
  g.strokeStyle = col; g.lineWidth = 1;
  for (let i = 0; i < n; i++) {
    let x = rng.int(0, 63), y = rng.int(0, 63); g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x += rng.int(-5, 5); y += rng.int(-2, 6); g.lineTo(x, y); }
    g.stroke();
  }
}
const WALL_DEFS = {
  subwayTile: (g, r) => { g.fillStyle = '#2b3a3a'; g.fillRect(0, 0, 64, 64); for (let y = 0; y < 64; y += 8) for (let x = 0; x < 64; x += 16) { g.fillStyle = shade('#b8c8bc', r.range(0.75, 1.0)); g.fillRect(x + ((y / 8) % 2 ? 8 : 0) % 16 + 1, y + 1, 14, 6); } g.fillStyle = '#3f6e5a'; g.fillRect(0, 28, 64, 6); g.fillStyle = '#9b2'; grain(g, r, 64, 64, 0.35); cracks(g, r, 3, 'rgba(20,30,20,0.6)'); g.fillStyle = 'rgba(60,40,20,0.35)'; g.fillRect(0, 50, 64, 14); },
  subwaySign: (g, r) => { WALL_DEFS.subwayTile(g, r); g.fillStyle = '#121a20'; g.fillRect(6, 12, 52, 16); g.fillStyle = '#e8d24a'; g.fillRect(8, 14, 6, 12); g.fillStyle = '#ddd'; for (let i = 0; i < 6; i++) g.fillRect(18 + i * 6, 17, 4, 6); },
  concrete: (g, r) => { g.fillStyle = '#6b6a66'; g.fillRect(0, 0, 64, 64); grain(g, r, 64, 64, 0.5); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 31, 64, 2); g.fillRect(31, 0, 2, 64); cracks(g, r, 4, 'rgba(25,25,25,0.7)'); },
  pipes: (g, r) => { g.fillStyle = '#3c3a36'; g.fillRect(0, 0, 64, 64); grain(g, r, 64, 64, 0.4); for (const [y, c] of [[10, '#7b5b3a'], [26, '#5b6b6b'], [44, '#6b4b3b']]) { g.fillStyle = c; g.fillRect(0, y, 64, 9); g.fillStyle = shade(c, 1.35); g.fillRect(0, y + 1, 64, 2); g.fillStyle = shade(c, 0.6); g.fillRect(0, y + 7, 64, 2); g.fillStyle = '#222'; g.fillRect(20, y - 1, 4, 11); g.fillRect(50, y - 1, 4, 11); } g.fillStyle = 'rgba(90,140,40,0.5)'; g.fillRect(r.range(0, 50), 53, 10, 11); },
  brick: (g, r) => { bricks(g, r, 64, 64, '#7a3b2e', '#3b2a24'); grain(g, r, 64, 64, 0.3); cracks(g, r, 2, 'rgba(0,0,0,0.5)'); },
  ruinBrick: (g, r) => { bricks(g, r, 64, 64, '#5f4a44', '#2a2220'); grain(g, r, 64, 64, 0.45); g.fillStyle = 'rgba(0,0,0,0.6)'; g.beginPath(); g.moveTo(40, 0); g.lineTo(64, 0); g.lineTo(64, 30); g.lineTo(52, 18); g.closePath(); g.fill(); g.fillStyle = 'rgba(20,10,5,0.4)'; g.fillRect(0, 0, 64, 10); },
  storefront: (g, r) => { g.fillStyle = '#2a2a30'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#4a6a7a'; g.fillRect(4, 14, 56, 34); g.fillStyle = '#1a2a33'; g.fillRect(6, 16, 52, 30); g.strokeStyle = '#9bd'; g.beginPath(); g.moveTo(10, 44); g.lineTo(30, 18); g.moveTo(30, 46); g.lineTo(52, 20); g.stroke(); g.fillStyle = '#c33'; g.fillRect(4, 4, 56, 8); g.fillStyle = '#fd6'; for (let i = 0; i < 7; i++) g.fillRect(8 + i * 7, 6, 4, 4); grain(g, r, 64, 64, 0.3); },
  roofVent: (g, r) => { g.fillStyle = '#585e62'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#3a3f43'; for (let y = 6; y < 58; y += 6) g.fillRect(6, y, 52, 3); g.fillStyle = '#777f84'; g.fillRect(0, 0, 64, 4); grain(g, r, 64, 64, 0.35); g.fillStyle = 'rgba(120,60,20,0.4)'; g.fillRect(40, 30, 10, 34); },
  hospital: (g, r) => { g.fillStyle = '#c9cfc6'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#7f9b8e'; g.fillRect(0, 36, 64, 28); g.fillStyle = '#5a7a6a'; g.fillRect(0, 34, 64, 3); grain(g, r, 64, 64, 0.3); g.fillStyle = 'rgba(110,10,10,0.6)'; for (let i = 0; i < 5; i++) { const x = r.int(0, 60); g.fillRect(x, r.int(10, 40), 2, r.int(6, 24)); } cracks(g, r, 2, 'rgba(60,60,50,0.6)'); },
  hospitalDoor: (g, r) => { WALL_DEFS.hospital(g, r); g.fillStyle = '#8aa'; g.fillRect(16, 8, 32, 56); g.fillStyle = '#bdd'; g.fillRect(22, 14, 20, 14); g.fillStyle = '#c22'; g.fillRect(28, 32, 8, 3); g.fillRect(30, 30, 3, 8); },
  academy: (g, r) => { g.fillStyle = '#5c3a22'; g.fillRect(0, 0, 64, 64); for (let x = 0; x < 64; x += 16) { g.fillStyle = shade('#6e4528', r.range(0.85, 1.1)); g.fillRect(x + 1, 0, 14, 64); } g.fillStyle = '#e8dcc0'; g.fillRect(0, 10, 64, 22); g.fillStyle = '#3a2414'; g.fillRect(0, 8, 64, 3); g.fillRect(0, 31, 64, 3); for (let x = 0; x < 64; x += 16) g.fillRect(x, 10, 2, 22); grain(g, r, 64, 64, 0.25); },
  academyScroll: (g, r) => { WALL_DEFS.academy(g, r); g.fillStyle = '#ddd2b0'; g.fillRect(22, 36, 20, 26); g.fillStyle = '#111'; for (let i = 0; i < 4; i++) g.fillRect(28 + (i % 2) * 6, 40 + i * 5, 3, 4); },
  temple: (g, r) => { g.fillStyle = '#6a6250'; g.fillRect(0, 0, 64, 64); for (let y = 0; y < 64; y += 16) for (let x = 0; x < 64; x += 32) { g.fillStyle = shade('#7d745e', r.range(0.8, 1.1)); g.fillRect(x + ((y / 16) % 2) * 16 + 1, y + 1, 30, 14); } grain(g, r, 64, 64, 0.45); g.fillStyle = 'rgba(40,80,30,0.5)'; for (let i = 0; i < 8; i++) g.fillRect(r.int(0, 60), r.int(40, 60), r.int(2, 6), r.int(2, 4)); },
  templeCarve: (g, r) => { WALL_DEFS.temple(g, r); g.strokeStyle = '#3a3428'; g.lineWidth = 2; g.beginPath(); g.arc(32, 32, 14, 0, TAU); g.stroke(); g.beginPath(); g.arc(32, 32, 6, 0, TAU); g.stroke(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.beginPath(); g.moveTo(32 + Math.cos(a) * 14, 32 + Math.sin(a) * 14); g.lineTo(32 + Math.cos(a) * 20, 32 + Math.sin(a) * 20); g.stroke(); } g.fillStyle = '#b22'; g.fillRect(30, 30, 4, 4); },
  templeRed: (g, r) => { g.fillStyle = '#8a1e14'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#5a120c'; for (let x = 0; x < 64; x += 21) g.fillRect(x, 0, 4, 64); g.fillStyle = '#c9a23a'; g.fillRect(0, 4, 64, 4); g.fillRect(0, 56, 64, 4); grain(g, r, 64, 64, 0.3); },
  bark: (g, r) => { g.fillStyle = '#2e2318'; g.fillRect(0, 0, 64, 64); for (let x = 0; x < 64; x += 3) { g.fillStyle = shade('#4a3826', r.range(0.6, 1.2)); g.fillRect(x, 0, 2, 64); } grain(g, r, 64, 64, 0.5); g.fillStyle = 'rgba(20,60,20,0.6)'; for (let i = 0; i < 12; i++) g.fillRect(r.int(0, 60), r.int(0, 64), r.int(2, 5), r.int(2, 8)); g.fillStyle = '#c22'; g.fillRect(28, 26, 3, 3); g.fillRect(34, 26, 3, 3); },
  hedge: (g, r) => { g.fillStyle = '#14240f'; g.fillRect(0, 0, 64, 64); for (let i = 0; i < 260; i++) { g.fillStyle = shade('#2c4a1c', r.range(0.5, 1.4)); g.fillRect(r.int(0, 62), r.int(0, 62), r.int(2, 4), r.int(2, 4)); } g.fillStyle = '#6a2a5a'; for (let i = 0; i < 6; i++) g.fillRect(r.int(2, 60), r.int(2, 60), 2, 2); },
  basalt: (g, r) => { g.fillStyle = '#231a18'; g.fillRect(0, 0, 64, 64); for (let i = 0; i < 14; i++) { g.fillStyle = shade('#3a2c28', r.range(0.6, 1.3)); g.beginPath(); const x = r.int(0, 64), y = r.int(0, 64), s = r.int(6, 14); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; g.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); } g.fill(); } g.strokeStyle = '#ff6a10'; g.lineWidth = 1; cracks(g, r, 4, '#ff7a18'); grain(g, r, 64, 64, 0.3); },
  magma: (g, r) => { g.fillStyle = '#2a120a'; g.fillRect(0, 0, 64, 64); const n = vnoise(r, 64, 64, 10); const d = g.getImageData(0, 0, 64, 64); for (let i = 0; i < 4096; i++) { const v = n[i]; if (v > 0.55) { d.data[i * 4] = 255; d.data[i * 4 + 1] = 90 + (v - 0.55) * 400; d.data[i * 4 + 2] = 20; } } g.putImageData(d, 0, 0); grain(g, r, 64, 64, 0.25); },
  arena: (g, r) => { g.fillStyle = '#1b1426'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#2b2040'; for (let y = 0; y < 64; y += 32) for (let x = 0; x < 64; x += 32) g.fillRect(x + 2, y + 2, 28, 28); g.strokeStyle = '#7a3cff'; g.lineWidth = 1; g.strokeRect(8.5, 8.5, 15, 15); g.strokeRect(40.5, 40.5, 15, 15); g.fillStyle = '#b48cff'; g.fillRect(15, 15, 2, 2); g.fillRect(47, 47, 2, 2); grain(g, r, 64, 64, 0.3); },
  arenaSeal: (g, r) => { WALL_DEFS.arena(g, r); g.strokeStyle = '#d33'; g.lineWidth = 2; g.beginPath(); g.arc(32, 32, 18, 0, TAU); g.stroke(); g.beginPath(); for (let i = 0; i < 5; i++) { const a = i * TAU * 2 / 5 - Math.PI / 2; g.lineTo(32 + Math.cos(a) * 18, 32 + Math.sin(a) * 18); } g.closePath(); g.stroke(); },
  metal: (g, r) => { g.fillStyle = '#4d5359'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#2b3035'; g.fillRect(0, 0, 64, 2); g.fillRect(0, 31, 64, 2); g.fillStyle = '#80878e'; for (const [x, y] of [[4, 5], [58, 5], [4, 36], [58, 36], [4, 58], [58, 58]]) g.fillRect(x, y, 2, 2); grain(g, r, 64, 64, 0.25); },
  door: (g, r) => { g.fillStyle = '#3a3f45'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#5c646c'; g.fillRect(4, 2, 56, 62); g.fillStyle = '#2a2f35'; g.fillRect(31, 2, 2, 62); g.fillStyle = '#d6a23a'; g.fillRect(10, 30, 16, 4); g.fillRect(38, 30, 16, 4); grain(g, r, 64, 64, 0.2); },
  doorRed: (g, r) => { WALL_DEFS.door(g, r); g.fillStyle = '#c21d1d'; g.fillRect(4, 2, 56, 10); g.fillRect(24, 24, 16, 16); g.fillStyle = '#300'; g.fillRect(30, 28, 4, 8); },
  doorBlue: (g, r) => { WALL_DEFS.door(g, r); g.fillStyle = '#1d5cc2'; g.fillRect(4, 2, 56, 10); g.fillRect(24, 24, 16, 16); g.fillStyle = '#003'; g.fillRect(30, 28, 4, 8); },
  seal: (g, r) => { g.fillStyle = '#120818'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#c9a23a'; g.lineWidth = 2; g.strokeRect(4, 4, 56, 56); g.fillStyle = '#e8d8a8'; g.fillRect(24, 8, 16, 48); g.fillStyle = '#a11'; for (let i = 0; i < 5; i++) g.fillRect(28, 12 + i * 9, 8, 5); },
  crackedHint: null, // generated per theme
};
const FLOOR_DEFS = {
  tileFloor: (g, r) => { g.fillStyle = '#3a3c3a'; g.fillRect(0, 0, 64, 64); for (let y = 0; y < 64; y += 16) for (let x = 0; x < 64; x += 16) { g.fillStyle = shade('#5a5c56', r.range(0.8, 1.1)); g.fillRect(x + 1, y + 1, 15, 15); } grain(g, r, 64, 64, 0.35); },
  asphalt: (g, r) => { g.fillStyle = '#2c2c2e'; g.fillRect(0, 0, 64, 64); grain(g, r, 64, 64, 0.6); g.fillStyle = '#b9a23a'; g.fillRect(30, 0, 4, 24); g.fillRect(30, 40, 4, 24); cracks(g, r, 3, 'rgba(0,0,0,0.6)'); },
  dirt: (g, r) => { g.fillStyle = '#3b2e22'; g.fillRect(0, 0, 64, 64); grain(g, r, 64, 64, 0.7); for (let i = 0; i < 30; i++) { g.fillStyle = shade('#5a4632', r.range(0.6, 1.3)); g.fillRect(r.int(0, 63), r.int(0, 63), 2, 2); } },
  moss: (g, r) => { g.fillStyle = '#1d2a16'; g.fillRect(0, 0, 64, 64); grain(g, r, 64, 64, 0.7); for (let i = 0; i < 60; i++) { g.fillStyle = shade('#3a5a26', r.range(0.6, 1.3)); g.fillRect(r.int(0, 63), r.int(0, 63), 1, r.int(1, 3)); } },
  wood: (g, r) => { g.fillStyle = '#4a2e18'; g.fillRect(0, 0, 64, 64); for (let y = 0; y < 64; y += 8) { g.fillStyle = shade('#6a4426', r.range(0.8, 1.15)); g.fillRect(0, y + 1, 64, 7); g.fillStyle = '#2a180c'; g.fillRect(r.int(0, 60), y, 1, 8); } grain(g, r, 64, 64, 0.3); },
  stone: (g, r) => { g.fillStyle = '#454038'; g.fillRect(0, 0, 64, 64); for (let y = 0; y < 64; y += 32) for (let x = 0; x < 64; x += 32) { g.fillStyle = shade('#5a5448', r.range(0.8, 1.1)); g.fillRect(x + 1, y + 1, 30, 30); } grain(g, r, 64, 64, 0.4); },
  gravel: (g, r) => { g.fillStyle = '#4a4c4e'; g.fillRect(0, 0, 64, 64); for (let i = 0; i < 400; i++) { g.fillStyle = shade('#6a6c70', r.range(0.5, 1.3)); g.fillRect(r.int(0, 63), r.int(0, 63), 1, 1); } },
  ash: (g, r) => { g.fillStyle = '#2a1e1a'; g.fillRect(0, 0, 64, 64); grain(g, r, 64, 64, 0.6); cracks(g, r, 5, 'rgba(255,100,20,0.35)'); },
  arenaFloor: (g, r) => { g.fillStyle = '#16111e'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#3a2a55'; g.strokeRect(0.5, 0.5, 63, 63); g.strokeRect(16.5, 16.5, 31, 31); grain(g, r, 64, 64, 0.3); },
  ceilPanel: (g, r) => { g.fillStyle = '#26282a'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#34373a'; g.fillRect(2, 2, 60, 60); g.fillStyle = '#d8e8d0'; g.fillRect(20, 28, 24, 8); grain(g, r, 64, 64, 0.3); },
  ceilRock: (g, r) => { g.fillStyle = '#1e1a16'; g.fillRect(0, 0, 64, 64); grain(g, r, 64, 64, 0.8); },
  ceilBeam: (g, r) => { g.fillStyle = '#2a1a10'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#4a2e18'; g.fillRect(0, 26, 64, 12); g.fillRect(26, 0, 12, 64); grain(g, r, 64, 64, 0.3); },
  // hazards
  lava: (g, r) => { WALL_DEFS.magma(g, r); },
  toxic: (g, r) => { g.fillStyle = '#1e3a0e'; g.fillRect(0, 0, 64, 64); const n = vnoise(r, 64, 64, 12); const d = g.getImageData(0, 0, 64, 64); for (let i = 0; i < 4096; i++) { const v = n[i]; d.data[i * 4] = 40 + v * 80; d.data[i * 4 + 1] = 120 + v * 130; d.data[i * 4 + 2] = 20 + v * 30; } g.putImageData(d, 0, 0); g.fillStyle = '#cf6'; for (let i = 0; i < 10; i++) g.fillRect(r.int(0, 62), r.int(0, 62), 2, 2); },
  rail: (g, r) => { FLOOR_DEFS.gravel(g, r); g.fillStyle = '#4a3020'; for (let y = 2; y < 64; y += 12) g.fillRect(4, y, 56, 5); g.fillStyle = '#9aa4ad'; g.fillRect(14, 0, 4, 64); g.fillRect(46, 0, 4, 64); g.fillStyle = '#6cf'; g.fillRect(30, 0, 4, 64); },
  thorns: (g, r) => { FLOOR_DEFS.moss(g, r); g.strokeStyle = '#7a1a3a'; g.lineWidth = 1; for (let i = 0; i < 18; i++) { const x = r.int(0, 63), y = r.int(0, 63); g.beginPath(); g.moveTo(x, y); g.lineTo(x + r.int(-6, 6), y + r.int(-6, 6)); g.stroke(); } g.fillStyle = '#d4d'; for (let i = 0; i < 8; i++) g.fillRect(r.int(0, 62), r.int(0, 62), 1, 1); },
  water: (g, r) => { g.fillStyle = '#0e2a3a'; g.fillRect(0, 0, 64, 64); grain(g, r, 64, 64, 0.4); g.fillStyle = 'rgba(160,220,255,0.4)'; for (let i = 0; i < 16; i++) g.fillRect(r.int(0, 56), r.int(0, 63), r.int(4, 8), 1); },
  blood: (g, r) => { g.fillStyle = '#3a0408'; g.fillRect(0, 0, 64, 64); grain(g, r, 64, 64, 0.5); g.fillStyle = 'rgba(255,80,80,0.3)'; for (let i = 0; i < 12; i++) g.fillRect(r.int(0, 56), r.int(0, 63), r.int(3, 7), 1); },
};
function genTextures() {
  let seed = 1000;
  const add = (name, canvas) => { const t = texFromCanvas(canvas); TEXID[name] = TEX.length; TEX.push(t); return TEXID[name]; };
  TEX.push(null); // id 0 = empty
  for (const k in WALL_DEFS) { if (!WALL_DEFS[k]) continue; add(k, paintTex(seed++, WALL_DEFS[k])); }
  for (const k in FLOOR_DEFS) FLOORTEX[k] = texFromCanvas(paintTex(seed++, FLOOR_DEFS[k]));
  // secret hint variants: subtle cracked overlay of each wall
  for (const k in WALL_DEFS) {
    if (!WALL_DEFS[k] || k.startsWith('door') || k === 'seal') continue;
    add(k + '_secret', paintTex(seed - 50, (g, r) => { WALL_DEFS[k](g, RNG(hashStr(k))); g.strokeStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.moveTo(10, 60); g.lineTo(24, 40); g.lineTo(20, 30); g.lineTo(34, 14); g.stroke(); g.fillStyle = 'rgba(255,240,200,0.12)'; g.fillRect(22, 30, 4, 4); }));
  }
  genSkies();
}
function genSkies() {
  const mk = (name, top, bot, deco) => {
    const c = mkCanvas(512, 128), g = c.getContext('2d'); const rng = RNG(hashStr(name));
    const grd = g.createLinearGradient(0, 0, 0, 128); grd.addColorStop(0, top); grd.addColorStop(1, bot); g.fillStyle = grd; g.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 70; i++) { g.fillStyle = 'rgba(255,255,255,' + rng.range(0.2, 0.9) + ')'; g.fillRect(rng.int(0, 511), rng.int(0, 70), 1, 1); }
    if (deco) deco(g, rng);
    SKY[name] = texFromCanvas(c);
  };
  const skyline = (col, win) => (g, r) => { let x = 0; while (x < 512) { const w = r.int(14, 40), h = r.int(25, 80); g.fillStyle = col; g.fillRect(x, 128 - h, w, h); g.fillStyle = win; for (let yy = 128 - h + 4; yy < 124; yy += 6) for (let xx = x + 3; xx < x + w - 3; xx += 5) if (r.chance(0.25)) g.fillRect(xx, yy, 2, 3); x += w + r.int(0, 6); } };
  mk('night', '#05040e', '#2a1030', (g, r) => { g.fillStyle = '#f0e6d0'; g.beginPath(); g.arc(380, 30, 12, 0, TAU); g.fill(); g.fillStyle = '#2a1030'; g.beginPath(); g.arc(386, 26, 10, 0, TAU); g.fill(); skyline('#0b0912', '#d9b44a')(g, r); });
  mk('blood', '#1a0206', '#6a1010', (g, r) => { g.fillStyle = '#ff3a2a'; g.beginPath(); g.arc(120, 34, 16, 0, TAU); g.fill(); skyline('#120406', '#ff7a3a')(g, r); });
  mk('canopy', '#020805', '#0c2210', (g, r) => { for (let i = 0; i < 90; i++) { g.fillStyle = shade('#0e2a12', r.range(0.4, 1.4)); g.beginPath(); g.arc(r.int(0, 512), r.int(60, 140), r.int(10, 30), 0, TAU); g.fill(); } g.fillStyle = 'rgba(200,255,200,0.5)'; for (let i = 0; i < 20; i++) g.fillRect(r.int(0, 511), r.int(0, 60), 1, 1); });
  mk('ember', '#140402', '#5a1a04', (g, r) => { for (let i = 0; i < 120; i++) { g.fillStyle = 'rgba(255,' + r.int(80, 200) + ',30,' + r.range(0.3, 1) + ')'; g.fillRect(r.int(0, 511), r.int(0, 127), 1, 2); } });
  mk('void', '#000000', '#140828', (g, r) => { g.strokeStyle = 'rgba(160,90,255,0.4)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(r.int(0, 512), 140, r.int(40, 120), Math.PI, TAU); g.stroke(); } });
}
