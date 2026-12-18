// ===== sprites.js — procedural pixel-art sprites, portraits =====
const SPR = {};       // name -> {frames:{idle:[..],atk,hurt,dead,cast,block}, scale}
const PORTRAIT = {};  // charId -> canvas
function px(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
function oval(g, x, y, rx, ry, c) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, TAU); g.fill(); }
function outline(c, col = '#000') { // 1px dark outline for readability
  const w = c.width, h = c.height, g = c.getContext('2d'); const d = g.getImageData(0, 0, w, h); const s = d.data; const o = new Uint8ClampedArray(s);
  const [R, G, B] = hexToRgb(col);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; if (s[i + 3] > 0) continue;
    let n = false;
    if (x > 0 && s[i - 1] > 0) n = true; else if (x < w - 1 && s[i + 7] > 0) n = true; else if (y > 0 && s[i - w * 4 + 3] > 0) n = true; else if (y < h - 1 && s[i + w * 4 + 3] > 0) n = true;
    if (n) { o[i] = R; o[i + 1] = G; o[i + 2] = B; o[i + 3] = 255; }
  }
  d.data.set(o); g.putImageData(d, 0, 0); return c;
}
function hardAlpha(c) { const g = c.getContext('2d'); const d = g.getImageData(0, 0, c.width, c.height); for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 100 ? 255 : 0; g.putImageData(d, 0, 0); return c; }
// hardAlpha + outline + texFromCanvas on one readback (they used to read the canvas back three times). Same pixels: a fully
// transparent texel reads back as 0,0,0,0 after a put/get round trip, so it is zeroed here too.
function frameTex(w, h, fn) {
  const c = mkCanvas(w, h); const g = c.getContext('2d'); fn(g);
  const s = g.getImageData(0, 0, w, h).data;
  for (let i = 0; i < s.length; i += 4) { if (s[i + 3] > 100) s[i + 3] = 255; else s[i] = s[i + 1] = s[i + 2] = s[i + 3] = 0; }
  const o = new Uint8ClampedArray(s); const R = 0x0a, G = 0x06, B = 0x08;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; if (s[i + 3] > 0) continue;
    if ((x > 0 && s[i - 1] > 0) || (x < w - 1 && s[i + 7] > 0) || (y > 0 && s[i - w * 4 + 3] > 0) || (y < h - 1 && s[i + w * 4 + 3] > 0)) { o[i] = R; o[i + 1] = G; o[i + 2] = B; o[i + 3] = 255; }
  }
  return { w, h, data: new Uint32Array(o.buffer) };
}
function makeFrames(w, h, draw, extra) {
  const f = {
    idle: [frameTex(w, h, g => draw(g, { ph: 0 })), frameTex(w, h, g => draw(g, { ph: 1 }))],
    atk: frameTex(w, h, g => draw(g, { ph: 0, atk: 1 })),
    hurt: frameTex(w, h, g => draw(g, { ph: 0, hurt: 1 })),
    dead: frameTex(w, h, g => draw(g, { dead: 1 })),
  };
  f.cast = extra && extra.cast ? frameTex(w, h, g => draw(g, { ph: 0, cast: 1 })) : f.atk;
  f.block = extra && extra.block ? frameTex(w, h, g => draw(g, { ph: 0, block: 1 })) : f.idle[0];
  return f;
}
function eyes(g, x, y, n, col, sp = 3) { for (let i = 0; i < n; i++) { px(g, x + i * sp, y + (i % 2), 2, 2, col); } }
function splat(g, w, h, col) { oval(g, w / 2, h - 4, w * 0.36, 4, shade(col, 0.5)); oval(g, w / 2 - 6, h - 5, 6, 2.5, col); oval(g, w / 2 + 7, h - 3, 5, 2, shade(col, 0.7)); }

const CREATURES = {
  lurker: { w: 48, h: 48, scale: 0.85, blood: '#5a1a6a', draw(g, s) {
    if (s.dead) return splat(g, 48, 48, '#4a2a5a');
    const b = s.ph ? 1 : 0, hy = s.hurt ? 3 : 0;
    oval(g, 24, 30 + b + hy, 13, 14, '#5b4a6e'); oval(g, 24, 33 + b + hy, 9, 9, '#6e5a82');
    px(g, 13, 42, 5, 6, '#3e3050'); px(g, 30, 42 - b, 5, 6, '#3e3050');
    const arm = s.atk ? -12 : 0; px(g, 8, 26 + arm / 2, 5, 16 + arm / 2, '#4a3a5c'); px(g, 35, 26 + arm, 5, 16 - arm, '#4a3a5c');
    px(g, 6, 40 + arm / 2 * 0, 4, 4, '#2a1a2a'); px(g, 37, 40 + arm, 4, 3, '#ddd');
    oval(g, 24, 20 + hy, 10, 9, '#6e5a82'); const m = s.atk ? 6 : 3;
    px(g, 17, 22 + hy, 14, m, '#1a0610'); for (let i = 0; i < 5; i++) px(g, 18 + i * 3, 22 + hy, 1, 2, '#eee');
    eyes(g, 16, 14 + hy, 5, '#ffd84a', 4); } },
  spitter: { w: 48, h: 48, scale: 0.8, blood: '#6a8a1a', draw(g, s) {
    if (s.dead) return splat(g, 48, 48, '#5a7a1a');
    const b = s.ph, hy = s.hurt ? 2 : 0;
    oval(g, 24, 34 + hy, 15, 12 + b, '#5f7a2e'); oval(g, 20, 32 + hy, 5, 4, '#8aa64a'); oval(g, 30, 37 + hy, 4, 3, '#8aa64a');
    px(g, 21, 12 + hy, 6, 16, '#4a6024'); oval(g, 24, 12 + hy, 7, 6, '#6f8a3a');
    oval(g, 24, 12 + hy, s.atk ? 4 : 2, s.atk ? 4 : 2, '#1a2a06'); if (s.atk) oval(g, 24, 12, 2, 2, '#cf4');
    eyes(g, 19, 7 + hy, 3, '#f44', 4); px(g, 14, 44, 5, 4, '#3a4a16'); px(g, 29, 44, 5, 4, '#3a4a16'); } },
  skitter: { w: 40, h: 32, scale: 0.5, blood: '#7a1010', draw(g, s) {
    if (s.dead) return splat(g, 40, 32, '#6a1010');
    const b = s.ph ? 2 : -2;
    g.strokeStyle = '#2a1414'; g.lineWidth = 2;
    for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(20, 18); g.lineTo(4 + i * 2, 12 + i * 4 + (i % 2 ? b : -b)); g.lineTo(2 + i * 3, 30); g.stroke(); g.beginPath(); g.moveTo(20, 18); g.lineTo(36 - i * 2, 12 + i * 4 + (i % 2 ? -b : b)); g.lineTo(38 - i * 3, 30); g.stroke(); }
    oval(g, 20, 18 + (s.hurt ? 2 : 0), 9, 7, '#5a2020'); oval(g, 20, 14, 6, 5, '#7a2a2a'); eyes(g, 15, 12, 4, '#ff3030', 3);
    if (s.atk) { px(g, 16, 19, 2, 5, '#eee'); px(g, 22, 19, 2, 5, '#eee'); } } },
  shellback: { w: 52, h: 52, scale: 0.95, blood: '#2a4a5a', draw(g, s) {
    if (s.dead) return splat(g, 52, 52, '#2a4a5a');
    const b = s.ph, hy = s.hurt ? 2 : 0;
    px(g, 14, 42, 8, 10, '#2c3e48'); px(g, 30, 42 - b, 8, 10, '#2c3e48');
    oval(g, 26, 30 + hy, 16, 15, '#3e5866');
    // shield plate
    const sx = s.block ? 0 : 4;
    g.fillStyle = '#7a8a90'; g.beginPath(); g.moveTo(10 + sx, 14); g.lineTo(42 - sx, 14); g.lineTo(38 - sx, 44); g.lineTo(26, 50); g.lineTo(14 + sx, 44); g.closePath(); g.fill();
    g.fillStyle = '#5a686e'; g.fillRect(24, 16, 4, 30); px(g, 14 + sx, 24, 24 - sx * 2, 3, '#5a686e');
    oval(g, 26, 11 + hy, 7, 6, '#4e6a78'); px(g, 21, 3 + hy, 3, 6, '#ddd'); px(g, 29, 3 + hy, 3, 6, '#ddd'); eyes(g, 22, 10 + hy, 2, '#7ff', 6);
    if (s.atk) px(g, 2, 28, 10, 6, '#7a8a90'); } },
  brood: { w: 56, h: 56, scale: 1.0, blood: '#8a6a2a', draw(g, s) {
    if (s.dead) return splat(g, 56, 56, '#7a5a2a');
    const b = s.ph, hy = s.hurt ? 3 : 0;
    for (let i = 0; i < 5; i++) px(g, 8 + i * 9, 44 + ((i + b) % 2) * 2, 4, 12, '#5a3a24');
    oval(g, 28, 34 + hy, 22, 16 + b, '#8a6248'); for (let i = 0; i < 6; i++) oval(g, 14 + i * 6, 38 + (i % 2) * 5 + hy, 3, 3, '#e8d8a0');
    oval(g, 28, 18 + hy, 9, 8, '#a07a5a'); eyes(g, 21, 14 + hy, 5, '#f0f', 3);
    if (s.cast || s.atk) { oval(g, 28, 22, 4, 3, '#200'); for (let i = 0; i < 6; i++) px(g, 10 + i * 7, 6 + (i % 2) * 3, 2, 2, '#f8f'); } }, extra: { cast: 1 } },
  brute: { w: 64, h: 64, scale: 1.35, blood: '#6a2a1a', draw(g, s) {
    if (s.dead) return splat(g, 64, 64, '#5a2a1a');
    const b = s.ph, hy = s.hurt ? 3 : 0;
    px(g, 18, 48, 10, 16, '#5a3a2e'); px(g, 36, 48 - b, 10, 16, '#5a3a2e');
    oval(g, 32, 36 + hy, 20, 16, '#7a4a3a'); oval(g, 32, 38 + hy, 12, 9, '#8a5a48');
    const raise = s.atk ? -18 : 0;
    px(g, 4, 26 + raise, 12, 26, '#6a4032'); px(g, 48, 26 + raise, 12, 26, '#6a4032'); oval(g, 10, 52 + raise, 8, 6, '#4a2a20'); oval(g, 54, 52 + raise, 8, 6, '#4a2a20');
    oval(g, 32, 16 + hy, 10, 9, '#8a5a48'); oval(g, 32, 15 + hy, 5, 5, '#fff'); oval(g, 32, 15 + hy, 2.5, 3, s.atk ? '#f00' : '#300');
    px(g, 25, 21 + hy, 14, 3, '#200'); for (let i = 0; i < 4; i++) px(g, 26 + i * 3, 21 + hy, 2, 2, '#eed'); } },
  hexer: { w: 44, h: 56, scale: 0.95, blood: '#3a1a5a', draw(g, s) {
    if (s.dead) return splat(g, 44, 56, '#2a1a4a');
    const b = s.ph ? 2 : 0;
    g.fillStyle = '#2a1840'; g.beginPath(); g.moveTo(22, 10 + b); g.lineTo(38, 50 + b); g.lineTo(32, 46 + b); g.lineTo(26, 52 + b); g.lineTo(20, 46 + b); g.lineTo(14, 52 + b); g.lineTo(6, 50 + b); g.closePath(); g.fill();
    px(g, 15, 18 + b, 14, 4, '#4a2a6a'); oval(g, 22, 13 + b, 7, 8, '#e8e0d0'); px(g, 17, 11 + b, 4, 2, '#000'); px(g, 23, 11 + b, 4, 2, '#000'); px(g, 19, 16 + b, 6, 1, '#a00');
    const up = s.atk || s.cast ? -10 : 0; px(g, 4, 24 + up, 4, 12, '#2a1840'); px(g, 36, 24 + up, 4, 12, '#2a1840');
    if (s.atk || s.cast) { oval(g, 6, 20 + up, 4, 4, '#c6f'); oval(g, 38, 20 + up, 4, 4, '#c6f'); }
    px(g, 8, 30 + b, 2, 6, '#eed'); px(g, 34, 30 + b, 2, 6, '#eed'); px(g, 8, 28 + b, 2, 2, '#fa0'); px(g, 34, 28 + b, 2, 2, '#fa0'); }, extra: { cast: 1 } },
  dummy: { w: 40, h: 56, scale: 0.95, blood: '#c9a060', draw(g, s) {
    if (s.dead) return splat(g, 40, 56, '#a08050');
    px(g, 18, 30, 4, 26, '#6a4a2a'); px(g, 8, 24, 24, 4, '#6a4a2a'); oval(g, 20, 26, 9, 10, '#d8b87a'); oval(g, 20, 12, 7, 7, '#d8b87a');
    oval(g, 20, 26, 5, 5, '#c22'); oval(g, 20, 26, 2, 2, '#fff'); px(g, 17, 10, 2, 2, '#000'); px(g, 22, 10, 2, 2, '#000'); if (s.hurt) px(g, 16, 14, 8, 2, '#000'); } },
  // ---------- summons ----------
  hound: { w: 48, h: 40, scale: 0.7, blood: '#111', draw(g, s) {
    if (s.dead) return splat(g, 48, 40, '#111');
    const b = s.ph ? 2 : 0;
    oval(g, 22, 24, 14, 7, '#111'); px(g, 10, 28, 4, 10 - b, '#0a0a0a'); px(g, 30, 28, 4, 10 + b - 2, '#0a0a0a'); px(g, 16, 28, 4, 10 + b - 2, '#0a0a0a');
    oval(g, 36, 16, 8, 7, '#161616'); g.fillStyle = '#eee'; g.beginPath(); g.moveTo(32, 12); g.lineTo(46, 16); g.lineTo(36, 22); g.closePath(); g.fill();
    px(g, 32, 6, 3, 6, '#111'); px(g, 38, 6, 3, 6, '#111'); px(g, 37, 14, 2, 2, s.atk ? '#f22' : '#58f'); px(g, 4, 18, 8, 3, '#111'); } },
  nue: { w: 48, h: 36, scale: 0.6, fly: 0.55, blood: '#222', draw(g, s) {
    if (s.dead) return splat(g, 48, 36, '#222');
    const wy = s.ph ? -8 : 4;
    g.fillStyle = '#1a1a22'; g.beginPath(); g.moveTo(24, 18); g.lineTo(2, 10 + wy); g.lineTo(10, 22); g.closePath(); g.fill(); g.beginPath(); g.moveTo(24, 18); g.lineTo(46, 10 + wy); g.lineTo(38, 22); g.closePath(); g.fill();
    oval(g, 24, 20, 7, 8, '#2a2a36'); oval(g, 24, 12, 6, 6, '#e8e8f0'); px(g, 21, 11, 2, 2, '#000'); px(g, 26, 11, 2, 2, '#000'); px(g, 18, 26, 12, 3, '#ff0'); if (s.atk) { px(g, 10, 30, 2, 6, '#ff4'); px(g, 36, 30, 2, 6, '#ff4'); } } },
  polyp: { w: 36, h: 36, scale: 0.6, blood: '#8a3a5a', draw(g, s) {
    if (s.dead) return splat(g, 36, 36, '#8a3a5a');
    const b = s.ph;
    oval(g, 18, 22 - b, 12, 11 + b, '#b77a8a'); oval(g, 12, 18, 4, 5, '#d8a0b0'); oval(g, 24, 24, 5, 4, '#9a5a6a'); px(g, 12, 30, 3, 6, '#7a3a4a'); px(g, 22, 30, 3, 6, '#7a3a4a');
    px(g, 13, 13, 3, 3, '#fff'); px(g, 21, 15, 2, 2, '#fff'); px(g, 14, 14, 1, 1, '#000'); px(g, 15, 24, 8, s.atk ? 4 : 2, '#300'); } },
  rika: { w: 72, h: 80, scale: 1.6, blood: '#ddd', draw(g, s) {
    if (s.dead) return splat(g, 72, 80, '#999');
    const b = s.ph ? 2 : 0;
    oval(g, 36, 50 + b, 26, 26, '#cfcfd8'); oval(g, 36, 46 + b, 18, 14, '#b5b5c2');
    oval(g, 36, 24 + b, 18, 16, '#e0e0ea'); px(g, 22, 6 + b, 4, 12, '#ddd'); px(g, 46, 6 + b, 4, 12, '#ddd');
    oval(g, 28, 20 + b, 4, 4, '#111'); oval(g, 44, 20 + b, 4, 4, '#111'); px(g, 27, 19, 2, 2, '#f44'); px(g, 43, 19, 2, 2, '#f44');
    px(g, 22, 30 + b, 28, s.atk ? 12 : 6, '#200'); for (let i = 0; i < 9; i++) px(g, 23 + i * 3, 30 + b, 2, 3, '#fff');
    const r = s.atk ? -16 : 0; px(g, 2, 40 + r, 12, 30, '#c8c8d4'); px(g, 58, 40 + r, 12, 30, '#c8c8d4'); for (let i = 0; i < 3; i++) { px(g, 2 + i * 4, 70 + r, 3, 6, '#eee'); px(g, 58 + i * 4, 70 + r, 3, 6, '#eee'); } } },
  spirit: { w: 32, h: 32, scale: 0.5, fly: 0.5, blood: '#6a4a8a', draw(g, s) {
    if (s.dead) return splat(g, 32, 32, '#5a3a7a');
    const b = s.ph ? 2 : 0;
    oval(g, 16, 14 + b, 10, 9, '#7a5aa0'); for (let i = 0; i < 4; i++) px(g, 8 + i * 5, 20 + b, 2, 8 + ((i + s.ph) % 2) * 3, '#6a4a8a'); oval(g, 16, 13 + b, 4, 4, '#ff0'); oval(g, 16, 13 + b, 1.5, 3, '#000'); if (s.atk) px(g, 12, 19, 8, 3, '#200'); } },
  worm: { w: 40, h: 48, scale: 0.9, blood: '#8a5a3a', draw(g, s) {
    if (s.dead) return splat(g, 40, 48, '#7a4a2a');
    const b = s.ph ? 2 : 0;
    for (let i = 0; i < 6; i++) oval(g, 20 + Math.sin(i + b) * 3, 44 - i * 6, 9 - i * 0.4, 5, i % 2 ? '#b07a52' : '#9a6a46');
    oval(g, 20, 10, 9, 7, '#c08a5a'); oval(g, 20, 10, s.atk ? 6 : 4, s.atk ? 5 : 3, '#300'); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; px(g, 20 + Math.cos(a) * 5, 10 + Math.sin(a) * 4, 1, 1, '#fff'); } } },
  dragon: { w: 80, h: 48, scale: 1.2, fly: 0.3, blood: '#3a7a8a', draw(g, s) {
    if (s.dead) return splat(g, 80, 48, '#2a6a7a');
    const b = s.ph ? 2 : 0;
    for (let i = 0; i < 9; i++) oval(g, 12 + i * 7, 26 + Math.sin(i * 0.9 + b) * 5, 8, 7, i % 2 ? '#3a8a9a' : '#2a7080');
    for (let i = 0; i < 9; i++) px(g, 10 + i * 7, 18 + Math.sin(i * 0.9 + b) * 5, 4, 3, '#c9e');
    oval(g, 72, 22, 9, 8, '#4aa0b0'); px(g, 74, 20, 3, 2, '#ff0'); px(g, 64, 26, 14, s.atk ? 5 : 2, '#200'); px(g, 70, 10, 2, 8, '#eee'); } },
  fish: { w: 32, h: 24, scale: 0.45, fly: 0.35, blood: '#3a6aaa', draw(g, s) {
    if (s.dead) return splat(g, 32, 24, '#2a5a9a');
    const b = s.ph ? 2 : -2;
    oval(g, 15, 12, 10, 6, '#3a7ac0'); g.fillStyle = '#2a5a9a'; g.beginPath(); g.moveTo(5, 12); g.lineTo(0, 6 + b); g.lineTo(0, 18 - b); g.closePath(); g.fill();
    oval(g, 15, 14, 7, 3, '#9ad'); px(g, 21, 9, 2, 2, '#fff'); px(g, 22, 9, 1, 1, '#000'); if (s.atk) px(g, 22, 13, 4, 3, '#200'); } },
  leviathan: { w: 80, h: 64, scale: 1.5, blood: '#2a5a8a', draw(g, s) {
    if (s.dead) return splat(g, 80, 64, '#2a4a7a');
    const b = s.ph ? 2 : 0;
    oval(g, 40, 38 + b, 30, 20, '#2a5a8a'); oval(g, 40, 44 + b, 22, 12, '#8ab0d0'); g.fillStyle = '#1a4a7a'; g.beginPath(); g.moveTo(30, 20); g.lineTo(40, 2); g.lineTo(50, 20); g.closePath(); g.fill();
    px(g, 20, 30, 8, 6, '#fff'); px(g, 52, 30, 8, 6, '#fff'); px(g, 23, 32, 3, 3, '#000'); px(g, 55, 32, 3, 3, '#000');
    px(g, 24, 44 + b, 32, s.atk ? 10 : 4, '#102'); for (let i = 0; i < 10; i++) px(g, 25 + i * 3, 44 + b, 2, 3, '#fff'); } },
  drone: { w: 36, h: 40, scale: 0.6, blood: '#555', draw(g, s) {
    if (s.dead) return splat(g, 36, 40, '#444');
    px(g, 16, 22, 4, 18, '#444'); px(g, 8, 36, 20, 4, '#333'); oval(g, 18, 16, 11, 9, '#7a8a96'); px(g, 18, 13, 16, 5, '#4a5560'); oval(g, 14, 15, 3, 3, s.atk ? '#f33' : '#3f8'); px(g, 32, 12, 4, 7, s.atk ? '#ff0' : '#4a5560'); } },
  minion: { w: 40, h: 44, scale: 0.75, blood: '#4a3a2a', draw(g, s) { CREATURES.lurker.draw(g, s); g.globalCompositeOperation = 'source-atop'; px(g, 0, 0, 48, 48, 'rgba(120,60,20,0.35)'); g.globalCompositeOperation = 'source-over'; } },
  treant: { w: 48, h: 56, scale: 1.0, blood: '#3a5a1a', draw(g, s) {
    if (s.dead) return splat(g, 48, 56, '#3a2a1a');
    px(g, 18, 24, 12, 32, '#4a3220'); for (let i = 0; i < 5; i++) px(g, 6 + i * 8, 50 - (i % 2) * 3, 4, 6, '#3a2618');
    oval(g, 24, 16, 18, 14, '#2c5a1c'); oval(g, 14, 12, 8, 7, '#3a7a26'); oval(g, 34, 14, 8, 7, '#3a7a26'); px(g, 20, 30, 3, 3, '#ff4'); px(g, 26, 30, 3, 3, '#ff4'); const r = s.atk ? -10 : 0; px(g, 4, 30 + r, 14, 4, '#4a3220'); px(g, 30, 30 + r, 14, 4, '#4a3220'); } },
  turtleShield: null,
  // ---------- bosses ----------
  railmaw: { w: 96, h: 96, scale: 2.4, blood: '#5a6a1a', draw(g, s) {
    if (s.dead) return splat(g, 96, 96, '#4a5a1a');
    const b = s.ph ? 3 : 0, o = s.atk ? 1.5 : 1;
    for (let i = 0; i < 4; i++) oval(g, 48, 80 - i * 4, 40 - i * 3, 14, i % 2 ? '#4a5a3a' : '#5a6a46');
    oval(g, 48, 48 + b, 42, 38, '#6a7a52'); oval(g, 48, 48 + b, 30 * o, 26 * o, '#1a0608'); oval(g, 48, 50 + b, 16 * o, 13 * o, '#5a0a14');
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; const x = 48 + Math.cos(a) * 28 * o, y = 48 + b + Math.sin(a) * 24 * o; g.fillStyle = '#f0e8d0'; g.beginPath(); g.moveTo(x, y); g.lineTo(x - Math.cos(a) * 8 - 2, y - Math.sin(a) * 8); g.lineTo(x - Math.cos(a) * 8 + 2, y - Math.sin(a) * 8 + 2); g.fill(); }
    for (let i = 0; i < 6; i++) { oval(g, 14 + i * 13.5, 12 + (i % 2) * 4, 4, 4, '#ff3'); px(g, 13 + i * 13.5, 11 + (i % 2) * 4, 2, 2, '#000'); }
    px(g, 8, 52, 6, 2, '#9cf'); px(g, 82, 52, 6, 2, '#9cf'); } },
  matron: { w: 64, h: 96, scale: 2.0, blood: '#7a0a0a', draw(g, s) {
    if (s.dead) return splat(g, 64, 96, '#6a0a0a');
    const b = s.ph ? 2 : 0;
    g.fillStyle = '#d8d8d0'; g.beginPath(); g.moveTo(32, 26 + b); g.lineTo(54, 92); g.lineTo(10, 92); g.closePath(); g.fill();
    for (let i = 0; i < 6; i++) px(g, 24 + (i % 2) * 6, 40 + i * 8, 10, 1, '#300');
    px(g, 20, 60, 24, 4, '#8a1010'); oval(g, 32, 18 + b, 10, 12, '#c8b8a8'); px(g, 22, 6 + b, 20, 6, '#eee'); px(g, 30, 7 + b, 4, 4, '#c11');
    px(g, 26, 16 + b, 4, 3, '#000'); px(g, 34, 16 + b, 4, 3, '#000'); px(g, 27, 16 + b, 2, 2, '#f22'); for (let i = 0; i < 5; i++) px(g, 26 + i * 3, 25 + b, 1, 3, '#300'); px(g, 25, 26 + b, 14, 1, '#300');
    const r = s.atk || s.cast ? -16 : 0; px(g, 4, 34 + r, 6, 30, '#c8b8a8'); px(g, 54, 34 + r, 6, 30, '#c8b8a8');
    for (let i = 0; i < 3; i++) { px(g, 1 + i * 3, 26 + r, 1, 10, '#cde'); px(g, 54 + i * 3, 26 + r, 1, 10, '#cde'); } }, extra: { cast: 1 } },
  abbot: { w: 80, h: 96, scale: 2.2, fly: 0.1, blood: '#c9a23a', draw(g, s) {
    if (s.dead) return splat(g, 80, 96, '#a08020');
    const b = s.ph ? 2 : 0;
    g.fillStyle = '#6a2a10'; g.beginPath(); g.moveTo(40, 30); g.lineTo(72, 94); g.lineTo(8, 94); g.closePath(); g.fill();
    g.fillStyle = '#c9a23a'; g.beginPath(); g.moveTo(40, 30); g.lineTo(52, 94); g.lineTo(44, 94); g.closePath(); g.fill();
    oval(g, 40, 24 + b, 16, 17, '#d8b890');
    const E = [[30, 16], [40, 12], [50, 16], [34, 26], [46, 26], [40, 34], [26, 24], [54, 24]];
    E.forEach(([x, y]) => { oval(g, x, y + b, 3.2, 2.6, '#fff'); px(g, x - 1, y - 1 + b, 2, 2, s.atk ? '#f00' : '#309'); });
    g.strokeStyle = '#ffd84a'; g.lineWidth = 2; g.beginPath(); g.arc(40, 22, 26, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    const r = s.cast || s.atk ? -12 : 0; px(g, 14, 40 + r, 10, 6, '#d8b890'); px(g, 56, 40 + r, 10, 6, '#d8b890');
    for (let i = 0; i < 7; i++) oval(g, 22 + i * 6, 46 + Math.abs(i - 3) * 2, 2.5, 2.5, '#3a1a0a'); }, extra: { cast: 1 } },
  colossus: { w: 96, h: 96, scale: 2.8, blood: '#ff6a10', draw(g, s) {
    if (s.dead) return splat(g, 96, 96, '#3a2420');
    const b = s.ph ? 2 : 0;
    px(g, 26, 70, 16, 26, '#3a2c28'); px(g, 54, 70 - b, 16, 26, '#3a2c28');
    oval(g, 48, 54 + b, 34, 24, '#4a3630'); oval(g, 48, 56 + b, 18, 12, '#ff6a10'); oval(g, 48, 56 + b, 10, 7, '#ffd04a');
    const r = s.atk ? -26 : 0; oval(g, 10, 58 + r, 11, 22, '#3a2a26'); oval(g, 86, 58 + r, 11, 22, '#3a2a26'); oval(g, 10, 78 + r, 12, 10, '#2a1e1a'); oval(g, 86, 78 + r, 12, 10, '#2a1e1a');
    oval(g, 48, 26 + b, 15, 13, '#4a3630'); px(g, 38, 22 + b, 8, 4, '#ffd04a'); px(g, 50, 22 + b, 8, 4, '#ffd04a');
    g.strokeStyle = '#ff7a18'; g.lineWidth = 1; for (let i = 0; i < 10; i++) { g.beginPath(); const x = 20 + i * 6; g.moveTo(x, 40); g.lineTo(x + 4, 54); g.lineTo(x - 2, 66); g.stroke(); }
    for (let i = 0; i < 5; i++) { g.fillStyle = '#2a1e1a'; g.beginPath(); g.moveTo(30 + i * 9, 16); g.lineTo(34 + i * 9, 2 - (i % 2) * 4); g.lineTo(38 + i * 9, 16); g.fill(); } } },
};
function humanoidDraw(v, big) {
  // v: visual spec from character data
  return (g, s) => {
    const W = 48;
    if (s.dead) return splat(g, W, 64, '#6a0a0a');
    const b = s.ph ? 1 : 0, hy = s.hurt ? 2 : 0, cx = 24 + (s.hurt ? 2 : 0);
    const legA = s.ph ? 2 : -2;
    // legs
    px(g, cx - 7, 44, 6, 18 + legA * 0.5, v.pants || shade(v.outfit, 0.6)); px(g, cx + 1, 44, 6, 18 - legA * 0.5, v.pants || shade(v.outfit, 0.6));
    px(g, cx - 8, 61 + legA * 0.5, 8, 3, '#111'); px(g, cx, 61 - legA * 0.5, 8, 3, '#111');
    // torso
    if (v.extra && v.extra.includes('cape')) { g.fillStyle = shade(v.accent, 0.7); g.beginPath(); g.moveTo(cx - 10, 24); g.lineTo(cx + 10, 24); g.lineTo(cx + 14, 58); g.lineTo(cx - 14, 58); g.fill(); }
    const bulk = v.bulk || 0;
    px(g, cx - 9 - bulk, 24 + hy, 18 + bulk * 2, 22, v.outfit); px(g, cx - 2, 24 + hy, 4, 22, shade(v.outfit, 0.75));
    px(g, cx - 9 - bulk, 41 + hy, 18 + bulk * 2, 3, v.accent);
    if (v.extra && v.extra.includes('robe')) { g.fillStyle = v.outfit; g.beginPath(); g.moveTo(cx - 10, 40); g.lineTo(cx + 10, 40); g.lineTo(cx + 13, 62); g.lineTo(cx - 13, 62); g.fill(); }
    // arms
    const armUp = s.cast ? -14 : 0, atk = s.atk ? 1 : 0, blk = s.block ? 1 : 0;
    if (blk) { px(g, cx - 12, 26, 24, 5, v.outfit); px(g, cx - 10, 30, 20, 4, v.skin); }
    else {
      px(g, cx - 14 - bulk, 25 + hy + armUp, 5, 17, v.outfit); px(g, cx - 14 - bulk, 41 + hy + armUp, 5, 4, v.skin);
      if (atk) { px(g, cx + 9, 26 + hy, 14, 5, v.outfit); px(g, cx + 22, 26 + hy, 4, 5, v.skin); }
      else { px(g, cx + 9 + bulk, 25 + hy + armUp, 5, 17, v.outfit); px(g, cx + 9 + bulk, 41 + hy + armUp, 5, 4, v.skin); }
    }
    if (s.cast) { oval(g, cx - 12, 22 + armUp, 4, 4, v.fx); oval(g, cx + 12, 22 + armUp, 4, 4, v.fx); }
    // weapon
    const wp = v.weapon;
    const hx = atk ? cx + 25 : cx + 12, hyy = atk ? 28 + hy : 42 + hy;
    if (wp === 'katana' || wp === 'sword' || wp === 'blade') { if (atk) px(g, hx, hyy - 1, 20, 2, '#dde'); else px(g, hx, hyy - 18, 2, 20, '#dde'); px(g, hx - 1, hyy - 1, 4, 3, '#a83'); }
    else if (wp === 'polearm' || wp === 'staff' || wp === 'naginata') { if (atk) px(g, hx - 6, hyy - 1, 26, 2, '#8a6a3a'); else px(g, hx, hyy - 26, 2, 34, '#8a6a3a'); }
    else if (wp === 'hammer' || wp === 'gavel') { px(g, hx, hyy - 14, 2, 16, '#6a4a2a'); px(g, hx - 4, hyy - 18, 10, 6, wp === 'gavel' ? '#c9a23a' : '#777'); }
    else if (wp === 'cannon') { px(g, cx + 8, 34 + hy, 14, 8, '#5a6670'); px(g, cx + 20, 36 + hy, 4, 4, '#f33'); }
    else if (wp === 'shield') { px(g, cx - 18, 26 + hy, 8, 16, '#8a8f99'); px(g, cx - 16, 30 + hy, 4, 8, '#c9a23a'); }
    // head
    const hx0 = cx - 7, hy0 = 8 + hy + b * 0;
    px(g, hx0, hy0, 14, 15, v.skin);
    if (v.extra && v.extra.includes('ears')) { oval(g, hx0, hy0, 4, 4, '#111'); oval(g, hx0 + 14, hy0, 4, 4, '#111'); }
    // eyes
    const ey = hy0 + 6;
    if (v.eyes === 'blindfold') px(g, hx0, ey - 1, 14, 4, '#111');
    else if (v.eyes === 'visor' || v.eyes === 'mask') px(g, hx0 + 1, ey - 1, 12, 4, v.eyes === 'mask' ? '#ccd' : '#f33');
    else { px(g, hx0 + 3, ey, 2, 2, v.eyeCol || '#111'); px(g, hx0 + 9, ey, 2, 2, v.eyeCol || '#111'); }
    if (v.extra && v.extra.includes('glasses')) { px(g, hx0 + 2, ey - 1, 4, 3, 'rgba(180,220,255,0.9)'); px(g, hx0 + 8, ey - 1, 4, 3, 'rgba(180,220,255,0.9)'); }
    if (v.extra && v.extra.includes('marks')) { px(g, hx0 + 2, ey + 3, 3, 1, '#a11'); px(g, hx0 + 9, ey + 3, 3, 1, '#a11'); }
    if (v.extra && v.extra.includes('stitches')) for (let i = 0; i < 5; i++) px(g, hx0 + 1 + i * 3, hy0 + 2 + (i % 2), 2, 1, '#422');
    if (v.extra && v.extra.includes('scar')) px(g, hx0 + 9, ey + 4, 1, 4, '#a66');
    if (v.extra && v.extra.includes('mouthmask')) px(g, hx0 + 2, ey + 4, 10, 4, '#223');
    // hair
    const H = v.hair, st = v.hairStyle;
    if (st === 'spiky') { for (let i = 0; i < 5; i++) { g.fillStyle = H; g.beginPath(); g.moveTo(hx0 - 1 + i * 3.5, hy0 + 2); g.lineTo(hx0 + 1 + i * 3.5, hy0 - 6 - (i % 2) * 2); g.lineTo(hx0 + 4 + i * 3.5, hy0 + 2); g.fill(); } px(g, hx0 - 1, hy0 - 1, 16, 4, H); }
    else if (st === 'long') { px(g, hx0 - 2, hy0 - 3, 18, 6, H); px(g, hx0 - 2, hy0, 4, 18, H); px(g, hx0 + 12, hy0, 4, 18, H); }
    else if (st === 'bob') { px(g, hx0 - 2, hy0 - 3, 18, 6, H); px(g, hx0 - 2, hy0, 4, 11, H); px(g, hx0 + 12, hy0, 4, 11, H); }
    else if (st === 'ponytail') { px(g, hx0 - 1, hy0 - 3, 16, 5, H); px(g, hx0 + 13, hy0, 4, 12, H); }
    else if (st === 'bun') { px(g, hx0 - 1, hy0 - 3, 16, 5, H); oval(g, hx0 + 7, hy0 - 5, 5, 4, H); }
    else if (st === 'mohawk') { px(g, hx0 + 5, hy0 - 6, 4, 8, H); }
    else if (st === 'slick') { px(g, hx0 - 1, hy0 - 2, 16, 4, H); px(g, hx0 + 10, hy0 - 4, 6, 3, H); }
    else if (st === 'messy') { px(g, hx0 - 2, hy0 - 4, 18, 6, H); px(g, hx0 - 3, hy0 - 1, 3, 6, H); px(g, hx0 + 14, hy0 - 1, 3, 6, H); px(g, hx0 + 3, hy0 - 6, 4, 3, H); }
    else if (st === 'hood') { px(g, hx0 - 2, hy0 - 3, 18, 5, H); px(g, hx0 - 2, hy0, 3, 15, H); px(g, hx0 + 13, hy0, 3, 15, H); }
    else if (st === 'bald') { }
    else if (st === 'volcano') { g.fillStyle = H; g.beginPath(); g.moveTo(hx0 - 1, hy0 + 2); g.lineTo(hx0 + 4, hy0 - 10); g.lineTo(hx0 + 10, hy0 - 10); g.lineTo(hx0 + 15, hy0 + 2); g.fill(); px(g, hx0 + 5, hy0 - 12, 4, 3, '#ff7a18'); }
    else px(g, hx0 - 1, hy0 - 3, 16, 5, H);
    if (v.extra && v.extra.includes('headband')) px(g, hx0 - 1, hy0 + 2, 16, 2, v.accent);
    if (v.extra && v.extra.includes('crown')) { for (let i = 0; i < 4; i++) { g.fillStyle = '#e8c840'; g.beginPath(); g.moveTo(hx0 + i * 4, hy0 - 2); g.lineTo(hx0 + 2 + i * 4, hy0 - 9); g.lineTo(hx0 + 4 + i * 4, hy0 - 2); g.fill(); } }
    if (v.extra && v.extra.includes('halo')) { g.strokeStyle = v.fx; g.lineWidth = 1; g.beginPath(); g.ellipse(cx, hy0 - 6, 10, 3, 0, 0, TAU); g.stroke(); }
  };
}
function genPortrait(id, v, palette) {
  const c = mkCanvas(64, 64), g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 64); bg.addColorStop(0, shade(v.fx, 0.35)); bg.addColorStop(1, '#07050a'); g.fillStyle = bg; g.fillRect(0, 0, 64, 64);
  g.globalAlpha = 0.25; for (let i = 0; i < 8; i++) { g.strokeStyle = v.fx; g.beginPath(); g.arc(32, 70, 20 + i * 6, Math.PI, TAU); g.stroke(); } g.globalAlpha = 1;
  const sk = v.skin, H = v.hair;
  // shoulders
  px(g, 8, 50, 48, 14, v.outfit); px(g, 26, 48, 12, 6, shade(sk, 0.85)); px(g, 8, 50, 48, 2, v.accent); px(g, 30, 52, 4, 12, shade(v.outfit, 0.7));
  if (v.bulk) px(g, 4, 52, 56, 12, v.outfit);
  // head
  px(g, 18, 14, 28, 34, sk); px(g, 20, 46, 24, 4, shade(sk, 0.85)); px(g, 16, 26, 2, 8, shade(sk, 0.9)); px(g, 46, 26, 2, 8, shade(sk, 0.9));
  px(g, 18, 40, 28, 8, shade(sk, 0.93));
  if (v.extra && v.extra.includes('ears')) { oval(g, 18, 14, 7, 7, '#111'); oval(g, 46, 14, 7, 7, '#111'); oval(g, 25, 29, 6, 5, '#111'); oval(g, 39, 29, 6, 5, '#111'); }
  // eyes
  const ey = 28;
  if (v.eyes === 'blindfold') { px(g, 16, ey - 3, 32, 7, '#121216'); px(g, 16, ey - 3, 32, 1, '#333'); }
  else if (v.eyes === 'visor') { px(g, 18, ey - 3, 28, 6, '#2a0a0a'); px(g, 20, ey - 2, 24, 3, '#ff3a3a'); }
  else if (v.eyes === 'mask') { px(g, 18, 18, 28, 26, '#c8ccd6'); px(g, 22, ey - 1, 7, 3, '#111'); px(g, 35, ey - 1, 7, 3, '#111'); px(g, 30, 34, 4, 6, '#99a'); }
  else {
    const ec = v.eyeCol || '#222';
    px(g, 22, ey - 1, 7, 4, '#eee'); px(g, 35, ey - 1, 7, 4, '#eee'); px(g, 24, ey - 1, 4, 4, ec); px(g, 37, ey - 1, 4, 4, ec); px(g, 25, ey, 2, 2, '#000'); px(g, 38, ey, 2, 2, '#000');
    if (v.eyes === 'glow') { px(g, 24, ey - 1, 4, 4, v.fx); px(g, 37, ey - 1, 4, 4, v.fx); }
    if (v.eyes === 'closed') { px(g, 22, ey - 1, 7, 4, sk); px(g, 35, ey - 1, 7, 4, sk); px(g, 22, ey + 1, 7, 1, '#222'); px(g, 35, ey + 1, 7, 1, '#222'); }
    if (v.eyes === 'slit') { px(g, 22, ey, 7, 2, ec); px(g, 35, ey, 7, 2, ec); px(g, 22, ey - 1, 7, 1, sk); px(g, 35, ey - 1, 7, 1, sk); }
    px(g, 21, ey - 4, 8, 2, shade(H, 0.8)); px(g, 35, ey - 4, 8, 2, shade(H, 0.8));
  }
  // nose/mouth
  px(g, 31, 33, 2, 4, shade(sk, 0.8));
  if (!(v.extra && v.extra.includes('mouthmask'))) px(g, 27, 41, 10, 2, v.mouth || shade(sk, 0.6));
  if (v.extra && v.extra.includes('grin')) { px(g, 25, 40, 14, 3, '#200'); for (let i = 0; i < 4; i++) px(g, 26 + i * 3, 40, 2, 1, '#fff'); }
  if (v.extra && v.extra.includes('marks')) { px(g, 20, 32, 9, 1, '#9a1018'); px(g, 20, 34, 7, 1, '#9a1018'); px(g, 35, 32, 9, 1, '#9a1018'); px(g, 37, 34, 7, 1, '#9a1018'); px(g, 30, 20, 4, 2, '#9a1018'); }
  if (v.extra && v.extra.includes('stitches')) { g.fillStyle = '#3a1a1a'; for (let i = 0; i < 9; i++) { px(g, 18 + i * 3, 18 + Math.round(Math.sin(i) * 2), 2, 1, '#3a1a1a'); px(g, 19 + i * 3, 17 + Math.round(Math.sin(i) * 2), 1, 3, '#3a1a1a'); } }
  if (v.extra && v.extra.includes('scar')) { px(g, 26, 38, 1, 8, '#b77'); px(g, 25, 38, 3, 1, '#b77'); }
  if (v.extra && v.extra.includes('glasses')) { g.strokeStyle = '#ddd'; g.strokeRect(20.5, ey - 3.5, 10, 7); g.strokeRect(33.5, ey - 3.5, 10, 7); px(g, 30, ey - 2, 4, 1, '#ddd'); px(g, 21, ey - 3, 9, 6, 'rgba(160,220,255,0.25)'); px(g, 34, ey - 3, 9, 6, 'rgba(160,220,255,0.25)'); }
  if (v.extra && v.extra.includes('mouthmask')) { px(g, 20, 36, 24, 10, '#1e2230'); px(g, 20, 36, 24, 1, '#3a4260'); }
  if (v.extra && v.extra.includes('bandage')) { px(g, 18, 22, 28, 3, '#e8e0d0'); px(g, 40, 18, 6, 14, '#e8e0d0'); }
  // hair
  const st = v.hairStyle;
  if (st === 'spiky') { px(g, 16, 10, 32, 8, H); for (let i = 0; i < 7; i++) { g.fillStyle = H; g.beginPath(); g.moveTo(14 + i * 5, 14); g.lineTo(16 + i * 5 + (i % 2 ? 3 : -2), 0 + (i % 3) * 2); g.lineTo(21 + i * 5, 14); g.fill(); } }
  else if (st === 'long') { px(g, 14, 8, 36, 10, H); px(g, 12, 14, 7, 42, H); px(g, 45, 14, 7, 42, H); px(g, 20, 14, 10, 5, H); }
  else if (st === 'bob') { px(g, 14, 8, 36, 11, H); px(g, 12, 14, 7, 24, H); px(g, 45, 14, 7, 24, H); px(g, 18, 14, 14, 6, H); }
  else if (st === 'ponytail') { px(g, 15, 9, 34, 9, H); px(g, 46, 14, 6, 26, H); px(g, 18, 15, 10, 4, H); }
  else if (st === 'bun') { px(g, 15, 9, 34, 9, H); oval(g, 32, 6, 9, 7, H); px(g, 15, 15, 5, 10, H); }
  else if (st === 'mohawk') { px(g, 28, 0, 8, 16, H); px(g, 18, 12, 4, 6, shade(H, 0.5)); px(g, 42, 12, 4, 6, shade(H, 0.5)); }
  else if (st === 'slick') { px(g, 16, 8, 32, 9, H); px(g, 36, 4, 14, 8, H); px(g, 16, 14, 4, 8, H); }
  else if (st === 'messy') { px(g, 14, 6, 36, 12, H); for (let i = 0; i < 6; i++) px(g, 13 + i * 7, 3 + (i % 2) * 3, 5, 6, H); px(g, 13, 16, 5, 12, H); px(g, 46, 16, 5, 12, H); px(g, 22, 16, 6, 5, H); }
  else if (st === 'hood') { px(g, 12, 6, 40, 12, H); px(g, 10, 12, 8, 44, H); px(g, 46, 12, 8, 44, H); }
  else if (st === 'volcano') { g.fillStyle = H; g.beginPath(); g.moveTo(14, 20); g.lineTo(24, 0); g.lineTo(40, 0); g.lineTo(50, 20); g.fill(); px(g, 26, 0, 12, 3, '#ff7a18'); oval(g, 32, 2, 6, 3, '#ffd04a'); }
  else if (st === 'bald') { px(g, 18, 12, 28, 3, shade(sk, 1.15)); }
  else px(g, 15, 9, 34, 9, H);
  if (v.extra && v.extra.includes('headband')) px(g, 16, 17, 32, 3, v.accent);
  if (v.extra && v.extra.includes('crown')) for (let i = 0; i < 5; i++) { g.fillStyle = '#e8c840'; g.beginPath(); g.moveTo(16 + i * 6.5, 10); g.lineTo(19 + i * 6.5, 0); g.lineTo(22 + i * 6.5, 10); g.fill(); }
  if (v.extra && v.extra.includes('horns')) { g.fillStyle = '#ddd'; g.beginPath(); g.moveTo(18, 12); g.lineTo(12, -2); g.lineTo(23, 10); g.fill(); g.beginPath(); g.moveTo(46, 12); g.lineTo(52, -2); g.lineTo(41, 10); g.fill(); }
  if (v.extra && v.extra.includes('halo')) { g.strokeStyle = v.fx; g.lineWidth = 2; g.beginPath(); g.ellipse(32, 6, 18, 4, 0, 0, TAU); g.stroke(); }
  if (v.extra && v.extra.includes('cape')) { px(g, 4, 50, 6, 14, v.accent); px(g, 54, 50, 6, 14, v.accent); }
  // frame
  g.strokeStyle = v.fx; g.lineWidth = 2; g.strokeRect(1, 1, 62, 62);
  return c;
}
const PROJSPR = {};
function projSprite(kind, color) {
  const key = kind + color; if (PROJSPR[key]) return PROJSPR[key];
  const c = mkCanvas(16, 16), g = c.getContext('2d'); const lt = shade(color, 1.6);
  if (kind === 'slash') { g.strokeStyle = color; g.lineWidth = 3; g.beginPath(); g.arc(8, 14, 9, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); g.strokeStyle = lt; g.lineWidth = 1; g.stroke(); }
  else if (kind === 'nail' || kind === 'knife' || kind === 'shard' || kind === 'arrow') { g.fillStyle = color; g.fillRect(7, 2, 2, 12); g.fillStyle = lt; g.fillRect(7, 2, 1, 6); if (kind === 'arrow') { g.fillStyle = color; g.fillRect(5, 2, 6, 2); } }
  else if (kind === 'bolt') { g.strokeStyle = lt; g.lineWidth = 2; g.beginPath(); g.moveTo(3, 2); g.lineTo(9, 7); g.lineTo(6, 9); g.lineTo(13, 14); g.stroke(); g.strokeStyle = color; g.lineWidth = 1; g.stroke(); }
  else if (kind === 'rock' || kind === 'ball') { oval(g, 8, 8, 6, 6, color); oval(g, 6, 6, 2, 2, lt); }
  else if (kind === 'leaf') { oval(g, 8, 8, 6, 3, color); g.fillStyle = lt; g.fillRect(3, 8, 10, 1); }
  else if (kind === 'fish') { oval(g, 8, 8, 5, 3, color); g.fillStyle = color; g.beginPath(); g.moveTo(3, 8); g.lineTo(0, 4); g.lineTo(0, 12); g.fill(); g.fillStyle = '#fff'; g.fillRect(10, 7, 1, 1); }
  else if (kind === 'missile') { g.fillStyle = '#aaa'; g.fillRect(5, 4, 6, 8); g.fillStyle = color; g.fillRect(5, 12, 6, 3); g.fillStyle = '#f33'; g.fillRect(6, 3, 4, 2); }
  else if (kind === 'chicken') { oval(g, 8, 9, 5, 4, '#ff4'); oval(g, 11, 5, 3, 3, '#ff4'); g.fillStyle = '#f80'; g.fillRect(13, 5, 3, 2); g.fillStyle = '#f00'; g.fillRect(10, 1, 2, 2); }
  else if (kind === 'bomb') { oval(g, 8, 9, 6, 6, '#222'); g.fillStyle = '#999'; g.fillRect(7, 1, 2, 4); g.fillStyle = '#fd2'; g.fillRect(8, 0, 2, 2); }
  else if (kind === 'note') { g.fillStyle = color; g.fillRect(9, 2, 2, 10); oval(g, 7, 12, 3, 2.5, color); g.fillRect(9, 2, 5, 2); }
  else { // orb/fire/ice/blood/water/void etc: glow
    const rg = g.createRadialGradient(8, 8, 0, 8, 8, 8); rg.addColorStop(0, '#fff'); rg.addColorStop(0.3, lt); rg.addColorStop(0.7, color); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 16, 16);
    if (kind === 'fire') { g.fillStyle = '#ffd04a'; g.fillRect(6, 2, 2, 3); g.fillRect(9, 1, 2, 3); }
  }
  hardAlpha(c);
  PROJSPR[key] = texFromCanvas(c); return PROJSPR[key];
}
const PROPDRAW = {
  barrel: g => { px(g, 10, 10, 20, 30, '#8a2a14'); px(g, 10, 14, 20, 3, '#444'); px(g, 10, 32, 20, 3, '#444'); px(g, 14, 18, 12, 10, '#e8c020'); px(g, 18, 20, 4, 6, '#200'); oval(g, 20, 10, 10, 3, '#6a1a0a'); },
  crate: g => { px(g, 6, 14, 28, 26, '#8a6232'); g.strokeStyle = '#4a3218'; g.lineWidth = 2; g.strokeRect(7, 15, 26, 24); g.beginPath(); g.moveTo(7, 15); g.lineTo(33, 39); g.moveTo(33, 15); g.lineTo(7, 39); g.stroke(); },
  lamp: g => { px(g, 19, 6, 3, 34, '#333'); px(g, 14, 2, 13, 6, '#222'); px(g, 15, 7, 11, 3, '#ffe9a0'); },
  pillar: g => { px(g, 12, 0, 16, 40, '#6a6560'); px(g, 10, 0, 20, 4, '#8a857e'); px(g, 10, 36, 20, 4, '#8a857e'); px(g, 14, 4, 2, 32, '#7a756e'); },
  tree: g => { px(g, 17, 18, 6, 22, '#3a2616'); oval(g, 20, 14, 14, 12, '#1c3a14'); oval(g, 13, 10, 7, 6, '#2a5a1c'); oval(g, 27, 12, 6, 6, '#2a5a1c'); px(g, 15, 22, 2, 2, '#f33'); px(g, 21, 22, 2, 2, '#f33'); },
  statue: g => { px(g, 10, 30, 20, 10, '#555'); oval(g, 20, 22, 8, 10, '#7a7a72'); oval(g, 20, 10, 6, 6, '#7a7a72'); px(g, 18, 9, 1, 1, '#222'); px(g, 22, 9, 1, 1, '#222'); },
  lantern: g => { px(g, 18, 20, 4, 20, '#4a4a44'); px(g, 12, 10, 16, 12, '#6a6a60'); px(g, 14, 12, 12, 8, '#ffcf60'); px(g, 10, 6, 20, 4, '#4a4a44'); },
  bed: g => { px(g, 4, 24, 32, 10, '#bcc'); px(g, 4, 20, 10, 6, '#eee'); px(g, 4, 34, 3, 6, '#555'); px(g, 33, 34, 3, 6, '#555'); px(g, 16, 22, 14, 4, '#a11'); },
  car: g => { px(g, 2, 22, 36, 12, '#3a4a5a'); px(g, 8, 14, 22, 9, '#2a3a4a'); px(g, 10, 16, 18, 5, '#6a8a9a'); oval(g, 10, 35, 4, 4, '#111'); oval(g, 30, 35, 4, 4, '#111'); px(g, 2, 26, 4, 3, '#ff3'); },
  vending: g => { px(g, 8, 4, 24, 36, '#a82020'); px(g, 11, 8, 14, 22, '#1a2a3a'); for (let i = 0; i < 4; i++) px(g, 13, 10 + i * 5, 10, 3, ['#f84', '#4f8', '#48f', '#ff4'][i]); px(g, 27, 18, 3, 6, '#ccc'); },
  torii: g => { px(g, 6, 8, 4, 32, '#a8241a'); px(g, 30, 8, 4, 32, '#a8241a'); px(g, 2, 4, 36, 4, '#2a1a1a'); px(g, 4, 12, 32, 3, '#a8241a'); },
  rock: g => { oval(g, 20, 30, 16, 10, '#4a4440'); oval(g, 16, 27, 8, 5, '#5a544e'); },
  crystal: g => { g.fillStyle = '#7ad'; g.beginPath(); g.moveTo(20, 2); g.lineTo(28, 24); g.lineTo(20, 40); g.lineTo(12, 24); g.fill(); g.fillStyle = '#bef'; g.fillRect(18, 10, 2, 14); },
  bones: g => { px(g, 8, 34, 24, 3, '#ddd'); px(g, 12, 30, 3, 8, '#ddd'); oval(g, 28, 32, 5, 4, '#ddd'); px(g, 26, 31, 2, 2, '#222'); },
  // pickups
  health: g => { px(g, 12, 22, 16, 16, '#eee'); px(g, 18, 24, 4, 12, '#d11'); px(g, 14, 28, 12, 4, '#d11'); },
  bighealth: g => { px(g, 8, 18, 24, 20, '#eee'); px(g, 17, 21, 6, 14, '#d11'); px(g, 11, 25, 18, 6, '#d11'); px(g, 8, 18, 24, 2, '#aaa'); },
  energy: g => { g.fillStyle = '#6cf'; g.beginPath(); g.moveTo(20, 16); g.lineTo(28, 28); g.lineTo(20, 40); g.lineTo(12, 28); g.fill(); g.fillStyle = '#dff'; g.fillRect(18, 22, 3, 10); },
  relic: g => { px(g, 16, 14, 8, 22, '#7a3a2a'); px(g, 17, 14, 6, 4, '#c9a'); px(g, 16, 24, 8, 1, '#4a1a10'); px(g, 16, 30, 8, 1, '#4a1a10'); oval(g, 20, 36, 8, 2, 'rgba(255,60,60,0.6)'); },
  keyRed: g => { oval(g, 14, 26, 6, 6, '#e22'); oval(g, 14, 26, 2, 2, '#000'); px(g, 18, 25, 16, 3, '#e22'); px(g, 28, 28, 3, 5, '#e22'); px(g, 32, 28, 2, 4, '#e22'); },
  keyBlue: g => { oval(g, 14, 26, 6, 6, '#28f'); oval(g, 14, 26, 2, 2, '#000'); px(g, 18, 25, 16, 3, '#28f'); px(g, 28, 28, 3, 5, '#28f'); px(g, 32, 28, 2, 4, '#28f'); },
  gate: g => { px(g, 4, 2, 32, 38, '#120818'); g.strokeStyle = '#c9a23a'; g.lineWidth = 2; g.strokeRect(5, 3, 30, 36); oval(g, 20, 20, 10, 14, '#6a2aff'); oval(g, 20, 20, 6, 10, '#c9a0ff'); oval(g, 20, 20, 2, 5, '#fff'); },
  gateOff: g => { px(g, 4, 2, 32, 38, '#120818'); g.strokeStyle = '#555'; g.lineWidth = 2; g.strokeRect(5, 3, 30, 36); px(g, 14, 10, 12, 20, '#2a1a2a'); px(g, 16, 18, 8, 2, '#a11'); },
  springpad: g => { px(g, 6, 34, 28, 6, '#777'); g.strokeStyle = '#ccc'; g.beginPath(); for (let i = 0; i < 6; i++) { g.lineTo(10 + (i % 2) * 20, 34 - i * 3); } g.stroke(); px(g, 6, 16, 28, 4, '#e33'); },
  icewall: g => { px(g, 2, 0, 36, 40, '#9ad8f0'); px(g, 6, 4, 4, 30, '#dff'); px(g, 20, 8, 3, 26, '#cef'); },
  pane: g => { px(g, 4, 2, 32, 38, 'rgba(160,240,255,0.55)'); g.strokeStyle = '#dff'; g.strokeRect(4.5, 2.5, 31, 37); px(g, 8, 6, 2, 20, '#fff'); },
  cage: g => { g.strokeStyle = '#aef'; g.lineWidth = 2; g.strokeRect(4, 4, 32, 36); for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(4 + i * 8, 4); g.lineTo(4 + i * 8, 40); g.stroke(); } },
  sword: g => { px(g, 19, 0, 3, 32, '#dde'); px(g, 14, 30, 13, 3, '#a83'); px(g, 19, 33, 3, 7, '#432'); },
  anvil: g => { px(g, 6, 20, 28, 8, '#444'); px(g, 12, 28, 16, 6, '#333'); px(g, 8, 34, 24, 6, '#444'); px(g, 6, 20, 28, 2, '#777'); },
  tree2: g => { PROPDRAW.tree(g); },
  slot: g => { px(g, 6, 6, 28, 34, '#c9a23a'); px(g, 9, 12, 22, 12, '#111'); ['#f33', '#3f3', '#33f'].forEach((c, i) => px(g, 11 + i * 7, 15, 5, 6, c)); px(g, 30, 10, 3, 12, '#999'); oval(g, 31, 9, 3, 3, '#f33'); },
};
function genSprites() {
  for (const k in CREATURES) { const C = CREATURES[k]; if (!C) continue; SPR[k] = { frames: makeFrames(C.w, C.h, C.draw, C.extra), scale: C.scale, fly: C.fly || 0, blood: C.blood }; }
  for (const k in PROPDRAW) { const t = frameTex(40, 40, PROPDRAW[k]); SPR['prop_' + k] = { frames: { idle: [t, t], atk: t, hurt: t, dead: t, cast: t, block: t }, scale: 0.6, fly: 0, blood: '#777' }; }
}
function genCharacterSprites(ch) {
  const draw = humanoidDraw(ch.vis);
  SPR['ch_' + ch.id] = { frames: makeFrames(48, 64, draw, { cast: 1, block: 1 }), scale: (ch.vis.size || 1) * 1.0, fly: 0, blood: '#8a0a0a' };
  PORTRAIT[ch.id] = genPortrait(ch.id, ch.vis);
}
function paletteSwap(vis, idx) {
  if (!idx) return vis;
  const v = Object.assign({}, vis);
  const sets = [null, { outfit: '#e8e8ee', accent: '#c9a23a', fx: '#ffd84a' }, { outfit: '#1a1a1a', accent: '#d11', fx: '#ff3a3a' }, { outfit: '#2a1a4a', accent: '#b48cff', fx: '#c080ff', hair: '#e8e8f0' }];
  return Object.assign(v, sets[idx] || {});
}
