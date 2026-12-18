// ===== config.js — settings, presets, key bindings, input =====
const PRESETS = {
  low: { renderW: 320, floorTex: false, particles: 0.35, lighting: false, sky: false, fpsCap: 30 },
  medium: { renderW: 426, floorTex: true, particles: 0.7, lighting: true, sky: true, fpsCap: 60 },
  high: { renderW: 640, floorTex: true, particles: 1, lighting: true, sky: true, fpsCap: 60 },
};
const ACTIONS = [
  ['forward', 'Move forward'], ['back', 'Move back'], ['left', 'Strafe left'], ['right', 'Strafe right'],
  ['primary', 'Primary attack'], ['secondary', 'Secondary attack'], ['q', 'Special technique 1'], ['e', 'Special technique 2'],
  ['r', 'Focus / utility'], ['domain', 'Domain expansion'], ['guard', 'Defensive ability'], ['dash', 'Dash'], ['dodge', 'Dodge'],
  ['interact', 'Interact'], ['turnL', 'Turn left (keys)'], ['turnR', 'Turn right (keys)'], ['pause', 'Pause'], ['panel', 'Training panel'],
];
const DEFAULT_KEYS = {
  forward: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA'], right: ['KeyD'],
  primary: ['Mouse0', 'KeyJ'], secondary: ['Mouse2', 'KeyK'], q: ['KeyQ'], e: ['KeyE'], r: ['KeyR'],
  domain: ['KeyF'], guard: ['KeyG', 'KeyL'], dash: ['ShiftLeft', 'ShiftRight'], dodge: ['Space'], interact: ['KeyT'],
  turnL: ['ArrowLeft'], turnR: ['ArrowRight'], pause: ['Escape', 'KeyP'], panel: ['Tab'],
};
const DEFAULT_SETTINGS = {
  preset: 'medium', renderW: 426, floorTex: true, particles: 0.7, lighting: true, sky: true, fpsCap: 60,
  fov: 70, sens: 1.0, keyTurn: 3.4, master: 0.8, sfx: 0.85, music: 0.45, shake: 1.0, showFps: false,
  dmgNumbers: true, crosshair: true, minimap: true, difficulty: 'normal', headBob: true, hitstop: true, autoRes: true,
  dmgFx: 1.0, hurtDir: true, settingsVer: 2,
  flashFx: 1.0, hudText: 1.0, hzPattern: false, // v1.3 accessibility: full-screen flash intensity, HUD message text size, patterned hazard floors
  padSens: 1.0, padKeys: null, // v1.3 gamepad: right-stick look speed, button bindings (null = defaults)
  touchUi: 'auto', touchSens: 1.0, touchSize: 1.0, // touch controls: auto-detect / on / off, look speed, button size // v1.2: damage screen-effect intensity (0 = off), directional damage indicators
  keys: null,
};
const Settings = {
  sanitizePad(pk) { // { action: [button index 0-16, ...] } — anything else falls back to the default layout
    if (!pk || typeof pk !== 'object' || Array.isArray(pk)) return null;
    const out = {}; for (const a in pk) { if (typeof DEFAULT_PAD !== 'undefined' && !DEFAULT_PAD[a]) continue; if (!Array.isArray(pk[a])) continue; out[a] = pk[a].filter(n => Number.isInteger(n) && n >= 0 && n <= 16).slice(0, 2); } // [] = deliberately unbound
    return Object.keys(out).length ? out : null;
  },
  s: null,
  init(saved) {
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) saved = {};
    this.s = Object.assign({}, DEFAULT_SETTINGS, saved);
    // defensive: any setting whose saved value has the wrong type (old/corrupt saves) falls back to its default
    for (const k in DEFAULT_SETTINGS) { if (k === 'keys') continue; const d = DEFAULT_SETTINGS[k]; if (d !== null && typeof this.s[k] !== typeof d) this.s[k] = d; if (typeof d === 'number' && !isFinite(this.s[k])) this.s[k] = d; }
    this.s.keys = Settings.sanitizeKeys(saved.keys);
    // v1.1 -> v1.2: keyboard turning was too slow; move players still on the old default to the new one
    if (!(saved.settingsVer >= 2) && saved.keyTurn === 2.6) this.s.keyTurn = DEFAULT_SETTINGS.keyTurn;
    if (!['auto', 'on', 'off'].includes(this.s.touchUi)) this.s.touchUi = 'auto'; this.s.touchSens = clamp(this.s.touchSens, 0.3, 3); this.s.touchSize = clamp(this.s.touchSize, 0.7, 1.4);
    this.s.keyTurn = clamp(this.s.keyTurn, 1, 8); this.s.dmgFx = clamp(this.s.dmgFx, 0, 1); this.s.flashFx = clamp(this.s.flashFx, 0, 1); this.s.padSens = clamp(this.s.padSens, 0.3, 3); this.s.padKeys = Settings.sanitizePad(this.s.padKeys); this.s.hudText = clamp(this.s.hudText, 0.8, 1.5); this.s.settingsVer = 2;
  },
  // key bindings: keep only valid saved codes per known action; missing/malformed/outdated entries use DEFAULT_KEYS
  sanitizeKeys(keys) {
    const k = {}; const src = keys && typeof keys === 'object' && !Array.isArray(keys) ? keys : {};
    for (const a in DEFAULT_KEYS) {
      const v = src[a]; const list = Array.isArray(v) ? v.filter(c => typeof c === 'string' && c.length > 0 && c.length < 40).slice(0, 2) : [];
      k[a] = list.length ? list : DEFAULT_KEYS[a].slice();
    }
    return k;
  },
  applyPreset(p) {
    if (!PRESETS[p]) return; Object.assign(this.s, PRESETS[p]); this.s.preset = p;
  },
  get(k) { return this.s[k]; },
};
const DIFFICULTY = {
  easy: { name: 'Easy', dmgIn: 0.6, dmgOut: 1.2, enemyHp: 0.8, aiSkill: 0.35, score: 0.75 },
  normal: { name: 'Normal', dmgIn: 1.0, dmgOut: 1.0, enemyHp: 1.0, aiSkill: 0.6, score: 1 },
  hard: { name: 'Hard', dmgIn: 1.35, dmgOut: 0.95, enemyHp: 1.25, aiSkill: 0.8, score: 1.5 },
  nightmare: { name: 'Nightmare', dmgIn: 1.8, dmgOut: 0.9, enemyHp: 1.5, aiSkill: 1.0, score: 2.2 },
};

// ---------- input ----------
const Input = {
  down: new Set(), pressed: new Set(), released: new Set(), mdx: 0, mdy: 0, locked: false, canvas: null,
  vdown: new Set(), vpressed: new Set(), vreleased: new Set(), tmove: { f: 0, s: 0 }, pmove: { f: 0, s: 0 }, // touch controls (touch.js): actions by name + analog stick; pmove: gamepad left stick (gamepad.js)
  listeners: [], rebinding: null, anyKey: null,
  // embed support: when the host page blocks pointer lock (e.g. a sandboxed iframe) we fall back to free-mouse look
  embedded: (() => { try { return window.top !== window; } catch (e) { return true; } })(),
  lockFailed: false, freeLook: false, mx: 0.5, over: false,
  init(canvas) {
    this.canvas = canvas;
    const onKey = (e, isDown) => {
      const code = e.code;
      if (this.rebinding && isDown) { e.preventDefault(); e.dbRebind = true; const cb = this.rebinding; this.rebinding = null; cb(code); return; } // dbRebind: menus ignore the key that finished a rebind
      if (isDown) { if (!this.down.has(code)) this.pressed.add(code); this.down.add(code); if (this.anyKey) this.anyKey(code, e); }
      else {
        this.down.delete(code); this.released.add(code);
        // v1.3 B4: the browser ate the Esc keydown to release a capture we treated as a glitch; its keyup still arrives, so pause now
        if (code === 'Escape' && performance.now() - (this.graceLossAt || -1e9) < 1500 && Game.active && !Game.paused && !Game.over && !Game.uiOpen && !this.locked) { this.graceLossAt = -1e9; Game.pause(true); }
      }
      if (Game.active && (code === 'Tab' || code === 'Space' || code.startsWith('Arrow') || (code === 'KeyF' && e.ctrlKey === false))) e.preventDefault();
    };
    window.addEventListener('keydown', e => onKey(e, true));
    window.addEventListener('keyup', e => onKey(e, false));
    window.addEventListener('blur', () => { this.down.clear(); });
    const mcode = b => 'Mouse' + b;
    canvas.addEventListener('mousedown', e => {
      if (this.rebinding) { const cb = this.rebinding; this.rebinding = null; cb(mcode(e.button)); return; }
      if (Game.active && !this.locked && !Game.paused) this.lock();
      const c = mcode(e.button); if (!this.down.has(c)) this.pressed.add(c); this.down.add(c);
    });
    window.addEventListener('mouseup', e => { const c = mcode(e.button); this.down.delete(c); this.released.add(c); });
    window.addEventListener('mousedown', e => {
      if (this.rebinding && e.target.closest && e.target.closest('.rebind-target')) { e.preventDefault(); const cb = this.rebinding; this.rebinding = null; cb(mcode(e.button)); }
    });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('mousemove', e => {
      if (this.locked) { this.mdx += e.movementX || 0; this.mdy += e.movementY || 0; return; }
      const r = canvas.getBoundingClientRect(); this.mx = clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1); this.over = e.clientY >= r.top && e.clientY <= r.bottom;
      if (this.freeLook && Game.active && !Game.paused && !Game.uiOpen) this.mdx += clamp(e.movementX || 0, -60, 60);
    });
    document.addEventListener('mouseleave', () => { this.over = false; });
    document.addEventListener('pointerlockerror', () => this.lockRefused());
    // losing focus (clicking outside an embed, alt-tab) pauses the run so keys can't get stuck
    window.addEventListener('blur', () => { this.down.clear(); if (Game.active && !Game.paused && !Game.over && !Game.uiOpen) Game.pause(true); });
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === canvas;
      if (this.locked) { this.lockAt = performance.now(); this.everLocked = true; }
      // a capture requested just before pausing/opening a menu can be granted afterwards: give the mouse straight back (clicks would otherwise miss the menu)
      if (this.locked && (!Game.active || Game.paused || Game.uiOpen || Game.over)) { try { document.exitPointerLock(); } catch (e) { } return; }
      // a capture lost within 300 ms of being granted is a browser/host glitch, not the player pressing Esc: don't pause for it
      if (was && !this.locked && Game.active && !Game.paused && !Game.over && !Game.uiOpen) { if (performance.now() - (this.lockAt || 0) > 300) Game.pause(true); else this.graceLossAt = performance.now(); }
    });
  },
  lock() {
    try { window.focus(); } catch (e) { }
    if (typeof Touch !== 'undefined' && Touch.active()) return; // touch play never captures the pointer
    if (typeof Pad !== 'undefined' && Pad.active) return; // nor does controller play (and a refused capture must not trigger free-look)
    if (!this.canvas.requestPointerLock) { this.lockFailed = true; this.freeLook = true; return; }
    // after a failure keep playing in free-look, but quietly retry on later clicks (some hosts only allow capture after interaction)
    if (this.lockFailed) { const now = performance.now(); if (now - (this.lastTry || 0) < 1500) return; this.lastTry = now; }
    try { const p = this.canvas.requestPointerLock(); if (p && p.catch) p.catch(() => this.lockRefused()); } catch (e) { this.lockFailed = true; this.freeLook = true; }
  },
  // a refusal after capture has already worked this session is transient (browsers refuse a re-capture for ~1 s after Esc): the next click retries.
  // Only a page that has never granted capture (e.g. a sandboxed embed) switches to free-look and shows the warning.
  lockRefused() {
    if (this.everLocked || this.lockFailed) return;
    this.lockFailed = true; this.freeLook = true; if (typeof UI !== 'undefined' && UI.lockBlocked) UI.lockBlocked();
  },
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); },
  is(action) { if (this.vdown.has(action)) return true; const ks = Settings.s.keys[action] || DEFAULT_KEYS[action] || []; for (let i = 0; i < ks.length; i++) if (this.down.has(ks[i])) return true; return false; },
  hit(action) { if (this.vpressed.has(action)) return true; const ks = Settings.s.keys[action] || DEFAULT_KEYS[action] || []; for (let i = 0; i < ks.length; i++) if (this.pressed.has(ks[i])) return true; return false; },
  up(action) { if (this.vreleased.has(action)) return true; const ks = Settings.s.keys[action] || DEFAULT_KEYS[action] || []; for (let i = 0; i < ks.length; i++) if (this.released.has(ks[i])) return true; return false; },
  endFrame() { this.pressed.clear(); this.released.clear(); this.vpressed.clear(); this.vreleased.clear(); this.mdx = 0; this.mdy = 0; },
};
// v1.3 B2: what to show for an action — the on-screen touch button while touch controls are in use, else the bound key
function actLabel(action) {
  if (typeof Pad !== 'undefined' && Pad.active) return Pad.label(action);
  if (typeof Touch !== 'undefined' && Touch.active()) {
    if (action === 'panel') return '☰'; if (action === 'pause') return 'II';
    const b = TOUCH_BTNS.find(t => t[0] === action); if (b) return b[1];
  }
  return keyName(((Settings.s.keys[action] || DEFAULT_KEYS[action] || [])[0]) || '');
}
function keyName(code) {
  if (!code) return '—';
  if (code === 'Mouse0') return 'LMB'; if (code === 'Mouse2') return 'RMB'; if (code === 'Mouse1') return 'MMB';
  if (code.startsWith('Mouse')) return 'M' + code.slice(5);
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return ({ ShiftLeft: 'SHIFT', ShiftRight: 'RSHIFT', Space: 'SPACE', Escape: 'ESC', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ControlLeft: 'CTRL', AltLeft: 'ALT', Tab: 'TAB', Enter: 'ENTER' })[code] || code;
}
