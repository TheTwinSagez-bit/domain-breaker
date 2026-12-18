'use strict';
// ===== Domain Breaker :: util.js — math, RNG, storage helpers =====
const VERSION = '1.2.0';
// Build stamp (tools/build.js prepends BUILD_INFO to the bundle; dev.html has none)
const BUILD = (typeof BUILD_INFO !== 'undefined') ? BUILD_INFO : { commit: 'dev', date: '' };
// Public standalone page ("Open full game" inside sandboxed embeds). A build inside GitHub Actions stamps the Pages
// address of the repository it runs in, so a fork or a renamed repository links to its own copy; local builds use this default.
const CANONICAL_URL = BUILD.pages || 'https://thetwinsagez-bit.github.io/domain-breaker/';
// Single source of truth for the page shell: used by tools/build.js AND the in-game Download button,
// so the downloaded copy is byte-identical to the hosted one.
const PAGE = {
  head: '<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">\n<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes">\n<title>Domain Breaker</title>\n'
    + '<meta name="description" content="Domain Breaker: a retro first-person sorcery combat game. 30 sorcerers, domain clashes, five modes. Runs in the browser, works offline.">\n'
    + '<meta name="theme-color" content="#0a0410">\n<meta property="og:title" content="Domain Breaker">\n<meta property="og:description" content="Retro first-person sorcery combat in your browser.">\n'
    + '<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 16 16%27%3E%3Crect width=%2716%27 height=%2716%27 fill=%27%230a0410%27/%3E%3Ccircle cx=%278%27 cy=%278%27 r=%275%27 fill=%27none%27 stroke=%27%23c9a0ff%27 stroke-width=%272%27/%3E%3Cpath d=%27M3 13L13 3%27 stroke=%27%23ff3050%27 stroke-width=%272%27/%3E%3C/svg%3E">\n',
  boot: '<div id="boot"><div class="blogo"><span class="l1">DOMAIN</span><span class="l2">BREAKER</span></div>'
    + '<div class="bbar"><div id="bootfill"></div></div><div id="bootmsg">Loading…</div>'
    + '<noscript><p>Domain Breaker needs JavaScript enabled.</p></noscript></div>\n',
  html(css, js) {
    const SC = 'scr' + 'ipt';
    return '<!DOCTYPE html>\n<html lang="en">\n<head>\n' + this.head + '<style id="db-style">' + css + '</style>\n</head>\n<body>\n' + this.boot
      + '<' + SC + ' id="db-src">' + js + '</' + SC + '>\n</body>\n</html>\n';
  },
};
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const chance = p => Math.random() < p;
const choice = arr => arr[Math.floor(Math.random() * arr.length)];
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
const dist2 = (ax, ay, bx, by) => (bx - ax) * (bx - ax) + (by - ay) * (by - ay);
function normAng(a) { a %= TAU; if (a > Math.PI) a -= TAU; else if (a < -Math.PI) a += TAU; return a; }
const angDiff = (a, b) => normAng(b - a);
const angTo = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);

function mulberry32(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function RNG(seed) {
  const r = mulberry32(seed);
  return {
    f: r,
    range: (a, b) => a + r() * (b - a),
    int: (a, b) => Math.floor(a + r() * (b - a + 1)),
    pick: arr => arr[Math.floor(r() * arr.length)],
    chance: p => r() < p,
  };
}

// color helpers
function hexToRgb(h) {
  h = h.replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
}
function shade(hex, f) { // f<1 darker, >1 lighter
  const [r, g, b] = hexToRgb(hex);
  if (f <= 1) return rgbToHex(r * f, g * f, b * f);
  const k = f - 1;
  return rgbToHex(r + (255 - r) * k, g + (255 - g) * k, b + (255 - b) * k);
}
function mix(h1, h2, t) {
  const a = hexToRgb(h1), b = hexToRgb(h2);
  return rgbToHex(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t));
}
// pack ABGR for Uint32 little-endian ImageData
const pack = (r, g, b, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
const packHex = (h, a = 255) => { const [r, g, b] = hexToRgb(h); return pack(r, g, b, a); };

const Store = {
  key: 'domainBreaker.save.v1', ok: true, mem: null, // ok=false when the host page blocks storage (some sandboxed embeds)
  probe() { try { const k = '__db_probe'; localStorage.setItem(k, '1'); localStorage.removeItem(k); this.ok = true; } catch (e) { this.ok = false; } return this.ok; },
  load() {
    if (!this.ok) return this.mem ? JSON.parse(this.mem) : null;
    let s; try { s = localStorage.getItem(this.key); } catch (e) { this.ok = false; return null; }
    let d = null; try { d = s ? JSON.parse(s) : null; } catch (e) { d = undefined; }
    if (d && typeof d === 'object' && !Array.isArray(d)) return d;
    if (s && d !== null) this.keepCorrupt(s); // corrupt save: start fresh, storage stays usable, unreadable data kept (v1.3 B3)
    return null;
  },
  corrupt: null, // storage key of the kept copy when the save could not be read at boot
  keepCorrupt(raw) {
    try { const k = localStorage.getItem(this.key + '.corrupt') === null ? this.key + '.corrupt' : this.key + '.corrupt.' + Date.now(); localStorage.setItem(k, raw); this.corrupt = k; } catch (e) { }
  },
  save(data) {
    const str = JSON.stringify(data); this.mem = str;
    if (!this.ok) return false;
    try { localStorage.setItem(this.key, str); return true; } catch (e) { this.ok = false; return false; }
  },
  clear() { this.mem = null; try { localStorage.removeItem(this.key); } catch (e) { } },
};

function fmtTime(s) {
  s = Math.max(0, s);
  const m = Math.floor(s / 60), r = Math.floor(s % 60);
  return m + ':' + String(r).padStart(2, '0');
}
function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (k === 'class') e.className = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'html') e.innerHTML = v;
    else e.setAttribute(k, v);
  }
  for (const k of kids) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}
function downloadBlob(name, data, type) {
  const blob = data instanceof Blob ? data : new Blob([data], { type: type || 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
