// ===== gamepad.js — controller support (Gamepad API, "standard" mapping): sticks + buttons feed the same virtual-action path as touch;
// menus get focus navigation (D-pad / left stick, A = select, B = back). Auto-detected; does nothing until a controller is used =====
const PAD_BTN_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'VIEW', 'MENU', 'L3', 'R3', 'D↑', 'D↓', 'D←', 'D→', 'HOME'];
// default layout: triggers attack, bumpers guard / Special 1, face buttons dash / dodge / Special 2 / domain
const DEFAULT_PAD = {
  primary: [7], secondary: [6], q: [5], guard: [4], e: [2], domain: [3], dash: [0], dodge: [1],
  r: [11, 12], interact: [10, 13], panel: [8], pause: [9],
};
const PAD_ACTIONS = ['primary', 'secondary', 'q', 'e', 'r', 'domain', 'guard', 'dash', 'dodge', 'interact', 'panel', 'pause'];
const Pad = {
  active: false, lastUse: -1e9, prev: [], idx: -1, rebinding: null, navT: 0, navDir: '', connected: 0, seen: false, unloading: false,
  dead: 0.18,
  init() {
    // browsers only expose a controller after it sends input (gamepadconnected), so polling starts then: keyboard and touch players never touch the API
    window.addEventListener('pagehide', () => { this.unloading = true; }); window.addEventListener('pageshow', () => { this.unloading = false; });
    window.addEventListener('gamepadconnected', e => { this.connected++; this.seen = true; if (typeof UI !== 'undefined' && UI.toastNow) UI.toastNow('Controller connected: ' + ((e.gamepad && e.gamepad.id) || 'gamepad').split('(')[0].trim().slice(0, 40), '#9cf'); });
    window.addEventListener('gamepaddisconnected', () => { this.connected = Math.max(0, this.connected - 1); this.release(); this.prev = []; if (Game.active && !Game.paused && !Game.over && !Game.uiOpen && this.active) Game.pause(true); });
    // keyboard or real mouse movement hands control back to keyboard & mouse
    window.addEventListener('keydown', e => { if (this.active && !e.repeat && !e.dbPad) this.active = false; }, true);
    window.addEventListener('mousemove', e => { if (this.active && (Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0)) > 2) this.active = false; });
  },
  binds(a) { const b = Settings.s.padKeys && Settings.s.padKeys[a]; return Array.isArray(b) ? b : (DEFAULT_PAD[a] || []); }, // [] = unbound by the player
  get() {
    if (!this.seen || this.unloading) return null; // (Firefox throws InvalidStateError from getGamepads() while a page unloads)
    let list; try { list = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { return null; }
    if (!list) return null;
    if (this.idx >= 0 && list[this.idx] && list[this.idx].connected) return list[this.idx];
    for (let i = 0; i < list.length; i++) if (list[i] && list[i].connected) { this.idx = i; return list[i]; }
    this.idx = -1; return null;
  },
  release() { // let go of everything the pad was holding
    for (const a of PAD_ACTIONS) if (Input.vdown.has('pad:' + a)) { Input.vdown.delete('pad:' + a); Input.vdown.delete(a); Input.vreleased.add(a); }
    Input.pmove.f = 0; Input.pmove.s = 0; // button edge state (prev) is kept: a button still held after pausing must not count as a new press
  },
  stick(x, y) { const m = Math.hypot(x, y); if (m < this.dead) return [0, 0]; const k = Math.min(1, (m - this.dead) / (1 - this.dead)) / m; return [x * k, y * k]; },
  update(dt) {
    const gp = this.get(); if (!gp) { if (this.prev.length) { this.release(); this.prev = []; } return; }
    const btn = gp.buttons.map(b => !!b && (b.pressed || b.value > 0.5));
    const pressed = i => btn[i] && !this.prev[i];
    const axes = gp.axes || [];
    const [lx, ly] = this.stick(axes[0] || 0, axes[1] || 0), [rx] = this.stick(axes[2] || 0, axes[3] || 0);
    if (btn.some(Boolean) || lx || ly || rx) {
      if (!this.active) { this.active = true; if (typeof Touch !== 'undefined') Touch.usingTouch = false; }
      this.lastUse = performance.now();
    }
    // rebinding from the Settings screen: the next button pressed is the new binding
    if (this.rebinding) { const i = btn.findIndex((b, j) => b && !this.prev[j]); if (i >= 0) { const cb = this.rebinding; this.rebinding = null; cb(i); } this.prev = btn; return; }
    const G = Game, inGame = G.active && !G.paused && !G.over && !G.uiOpen;
    if (inGame) {
      Input.pmove.f = -ly; Input.pmove.s = lx;
      Input.mdx += rx * Math.abs(rx) * 900 * (Settings.s.padSens || 1) * dt / Math.max(0.2, Settings.s.sens || 1);
      for (const a of PAD_ACTIONS) {
        if (a === 'pause' || a === 'panel') continue;
        const down = this.binds(a).some(i => btn[i]), key = 'pad:' + a, was = Input.vdown.has(key);
        if (down && !was) { Input.vdown.add(key); Input.vdown.add(a); Input.vpressed.add(a); }
        else if (!down && was) { Input.vdown.delete(key); if (!(typeof Touch !== 'undefined' && Touch.ptr && [...Touch.ptr.values()].some(p => p.act === a))) Input.vdown.delete(a); Input.vreleased.add(a); }
      }
      if (this.binds('pause').some(pressed)) Game.pause(true);
      else if (this.binds('panel').some(pressed) && G.mode && G.mode.id === 'training') UI.trainingPanel();
    } else {
      if (Input.vdown.size || Input.pmove.f || Input.pmove.s) this.release();
      if (this.active) this.menu(btn, pressed, lx, ly, dt);
    }
    this.prev = btn;
  },
  // ---- menus: spatial focus navigation over visible buttons ----
  targets() {
    const sel = '#ui button, #ui input, #ui select, .training button, .training input, .toast.notice button, .panel button';
    return [...document.querySelectorAll(sel)].filter(e => { if (e.disabled) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(e).visibility !== 'hidden'; });
  },
  focusFirst() { const t = this.targets(); const pri = t.find(e => e.classList.contains('primary')) || t[0]; if (pri) { pri.focus({ preventScroll: false }); pri.classList.add('padfocus'); } return pri; },
  current() { const a = document.activeElement; return a && a !== document.body && this.targets().includes(a) ? a : null; },
  move(dir) {
    const cur = this.current(); if (!cur) return this.focusFirst();
    const r0 = cur.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
    let best = null, bs = Infinity;
    for (const e of this.targets()) {
      if (e === cur) continue; const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, dx = x - cx, dy = y - cy;
      const vert = dir === 'up' || dir === 'down', along = dir === 'up' ? -dy : dir === 'down' ? dy : dir === 'left' ? -dx : dx;
      const across = vert ? Math.max(0, r.left - r0.right, r0.left - r.right) : Math.max(0, r.top - r0.bottom, r0.top - r.bottom); // edge gap: overlapping buttons are straight ahead
      if (along <= 2) continue; const score = along + across * 2.5; if (score < bs) { bs = score; best = e; }
    }
    if (best) { cur.classList.remove('padfocus'); best.focus(); best.classList.add('padfocus'); best.scrollIntoView({ block: 'nearest' }); }
    return best;
  },
  menu(btn, pressed, lx, ly, dt) {
    const dir = btn[12] || ly < -0.5 ? 'up' : btn[13] || ly > 0.5 ? 'down' : btn[14] || lx < -0.5 ? 'left' : btn[15] || lx > 0.5 ? 'right' : '';
    if (dir) { if (dir !== this.navDir) { this.navDir = dir; this.navT = 0.35; this.move(dir); } else if ((this.navT -= dt) <= 0) { this.navT = 0.12; this.move(dir); } } else this.navDir = '';
    const cur = this.current();
    if (pressed(0)) { // A: select (sliders: nothing; checkboxes toggle)
      if (!cur) this.focusFirst(); else if (cur.type === 'range') { } else cur.click();
    }
    // sliders: LB / RB adjust the focused one
    if (cur && cur.type === 'range' && (pressed(4) || pressed(5))) { const st = parseFloat(cur.step) || 0.05; cur.value = clamp(parseFloat(cur.value) + (pressed(5) ? st * 2 : -st * 2), parseFloat(cur.min), parseFloat(cur.max)); cur.dispatchEvent(new Event('input')); }
    if (pressed(1)) { // B: back, same as Esc
      const ev = new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true }); ev.dbPad = true; window.dispatchEvent(ev);
      window.dispatchEvent(Object.assign(new KeyboardEvent('keyup', { code: 'Escape', key: 'Escape', bubbles: true }), { dbPad: true }));
    }
    if (this.binds('pause').some(pressed) && Game.paused && Game.active && !Game.over) Game.pause(false); // Start resumes
    else if (this.binds('panel').some(pressed) && Game.uiOpen && document.querySelector('.training')) { const ev = new KeyboardEvent('keydown', { code: 'Tab', key: 'Tab', bubbles: true }); ev.dbPad = true; window.dispatchEvent(ev); }
  },
  label(a) { const b = this.binds(a)[0]; return b === undefined ? '—' : PAD_BTN_NAMES[b] || 'B' + b; },
};
