// ===== touch.js — touchscreen controls: virtual joystick, drag-to-look, action buttons. Auto-detected; never active for keyboard/mouse play =====
// Touch drives the same Input actions as keys (Input.vdown / vpressed / vreleased) plus an analog move vector (Input.tmove)
// and look deltas (Input.mdx), so the game logic does not know whether it is being played by touch or keyboard.
const TOUCH_BTNS = [ // [action, label, css class]
  ['primary', 'ATK', 'big'], ['secondary', 'SEC', ''], ['q', 'Q', ''], ['e', 'E', ''], ['r', 'R', ''],
  ['guard', 'GRD', ''], ['dash', 'DASH', ''], ['dodge', 'DODGE', ''], ['domain', 'DOMAIN', 'dom'], ['interact', 'USE', 'small'],
];
const TOUCH_SLOT = { primary: 'primary', secondary: 'secondary', q: 'q', e: 'e', r: 'r', guard: 'g', domain: 'f' };
const Touch = {
  usingTouch: false, shown: false, root: null, joy: null, knob: null, btns: {}, ptr: new Map(), uiT: 0, lastTouch: -1e9,
  coarse() { try { return matchMedia('(pointer: coarse)').matches && !matchMedia('(hover: hover)').matches; } catch (e) { return false; } },
  supported() { return 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0; },
  init() {
    this.usingTouch = this.coarse();
    const root = this.root = el('div', { id: 'touch' });
    this.joy = el('div', { class: 'tjoy' }, this.knob = el('div', { class: 'tknob' }));
    const pad = el('div', { class: 'tpad' });
    for (const [act, label, cls] of TOUCH_BTNS) { const b = el('div', { class: 'tbtn ' + cls + ' a-' + act, 'data-act': act }, el('span', {}, label)); this.btns[act] = b; pad.append(b); }
    const pause = el('div', { class: 'tbtn tsys tpause', 'data-sys': 'pause' }, el('span', {}, 'II'));
    const panel = el('div', { class: 'tbtn tsys tpanel', 'data-sys': 'panel' }, el('span', {}, '☰'));
    root.append(this.joy, pad, pause, panel); document.body.append(root);
    root.addEventListener('pointerdown', e => this.down(e), { passive: false });
    root.addEventListener('pointermove', e => this.move(e), { passive: false });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(t, e => this.up(e));
    root.addEventListener('contextmenu', e => e.preventDefault());
    // switch automatically: any real touch shows the controls; keyboard or real mouse movement hides them again (Auto mode)
    window.addEventListener('touchstart', () => { this.lastTouch = performance.now(); if (!this.usingTouch) { this.usingTouch = true; Input.unlock(); } }, { passive: true, capture: true });
    window.addEventListener('keydown', e => { if (!e.repeat && Settings.s.touchUi === 'auto' && this.usingTouch && performance.now() - this.lastTouch > 800 && !/^Audio|^Media/.test(e.code)) this.usingTouch = false; }, true);
    window.addEventListener('mousemove', e => { if (Settings.s.touchUi === 'auto' && this.usingTouch && (e.movementX || e.movementY) && performance.now() - this.lastTouch > 1500 && !e.sourceCapabilities?.firesTouchEvents) this.usingTouch = false; });
    // no pinch-zoom / double-tap zoom / long-press menus while playing (menus still scroll normally)
    for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
    // e.cancelable: cancelling a move that can't be cancelled (a scroll already under way) only logs a console warning
    document.addEventListener('touchmove', e => { if (e.cancelable && (this.shown || (e.touches && e.touches.length > 1))) e.preventDefault(); }, { passive: false });
    document.addEventListener('dblclick', e => { if (this.shown) e.preventDefault(); }, { passive: false });
  },
  active() { const m = Settings.s.touchUi; return m === 'on' || (m !== 'off' && this.usingTouch); },
  // ---- pointer handling (multi-touch: each pointer owns one role: joystick, look, or a button) ----
  down(e) {
    if (e.pointerType === 'mouse' && Settings.s.touchUi !== 'on') return;
    e.preventDefault(); this.lastTouch = performance.now();
    const b = e.target.closest && e.target.closest('.tbtn');
    try { this.root.setPointerCapture(e.pointerId); } catch (er) { }
    if (b && b.dataset.sys) { if (b.dataset.sys === 'pause' && Game.active && !Game.over) Game.pause(true); else if (b.dataset.sys === 'panel' && Game.mode && Game.mode.id === 'training') UI.trainingPanel(); return; }
    if (b) { const act = b.dataset.act; Input.vdown.add(act); Input.vpressed.add(act); b.classList.add('on'); this.ptr.set(e.pointerId, { role: 'btn', act, el: b, x: e.clientX, y: e.clientY, look: act === 'primary' }); return; }
    const W = innerWidth;
    if (e.clientX < W * 0.42 && ![...this.ptr.values()].some(p => p.role === 'joy')) {
      this.ptr.set(e.pointerId, { role: 'joy', x0: e.clientX, y0: e.clientY });
      this.joy.style.left = e.clientX + 'px'; this.joy.style.top = e.clientY + 'px'; this.joy.classList.add('on'); this.knob.style.transform = '';
      return;
    }
    this.ptr.set(e.pointerId, { role: 'look', x: e.clientX, y: e.clientY });
  },
  move(e) {
    const p = this.ptr.get(e.pointerId); if (!p) return; e.preventDefault();
    if (p.role === 'joy') {
      const R = this.joyR(); let dx = e.clientX - p.x0, dy = e.clientY - p.y0; const d = Math.hypot(dx, dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      this.knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      const m = Math.min(1, d / R); const k = m < 0.18 ? 0 : (m - 0.18) / 0.82 / Math.max(1e-6, m); // dead zone, then linear
      Input.tmove.s = dx / R * k; Input.tmove.f = -dy / R * k;
    } else if (p.role === 'look' || (p.role === 'btn' && p.look)) {
      const dx = e.clientX - p.x; p.x = e.clientX; p.y = e.clientY;
      if (!Game.paused) Input.mdx += dx * 2.4 * (Settings.s.touchSens || 1) / Math.max(0.2, Settings.s.sens || 1);
    }
  },
  up(e) {
    const p = this.ptr.get(e.pointerId); if (!p) return; this.ptr.delete(e.pointerId);
    if (p.role === 'joy') { Input.tmove.f = 0; Input.tmove.s = 0; this.joy.classList.remove('on'); }
    if (p.role === 'btn') { if (![...this.ptr.values()].some(q => q.act === p.act)) { Input.vdown.delete(p.act); Input.vreleased.add(p.act); p.el.classList.remove('on'); } }
  },
  joyR() { return Math.max(40, Math.min(innerWidth, innerHeight) * 0.13 * (Settings.s.touchSize || 1)); },
  release() { for (const [, p] of this.ptr) if (p.el) p.el.classList.remove('on'); this.ptr.clear(); Input.vdown.clear(); Input.tmove.f = Input.tmove.s = 0; this.joy.classList.remove('on'); },
  // ---- per frame: show/hide, labels, cooldowns ----
  update(dt) {
    if (!this.root) return;
    const G = Game, want = this.active() && G.active && !G.paused && !G.over && !G.uiOpen && !!G.player;
    if (want !== this.shown) {
      this.shown = want; this.root.classList.toggle('on', want); document.body.classList.toggle('touchgame', want);
      if (!want) this.release(); else { this.relabel(); if (innerHeight > innerWidth) UI.notice('portrait', 'Tip: turn your device sideways for a bigger view.', '#9cf', 6); }
    }
    document.body.classList.toggle('touchui', this.active());
    if (!want) return;
    this.root.style.setProperty('--ts', Settings.s.touchSize || 1);
    this.uiT -= dt; if (this.uiT > 0) return; this.uiT = 0.1;
    const p = G.player; if (!p || !p.k) return;
    if (this.kitId !== p.kit.id) this.relabel();
    for (const act in TOUCH_SLOT) {
      const b = this.btns[act], slot = TOUCH_SLOT[act], ab = p.k[slot]; if (!b) continue;
      if (act === 'domain') { const ready = Domains.ready ? Domains.ready(p) : true; b.classList.toggle('ready', !!ready); b.style.setProperty('--cd', ready ? 0 : 1); continue; }
      const cd = p.cd[slot] || 0, max = ab ? (ab.cd || 0.3) * (p.mods ? p.mods.cdMul : 1) : 1;
      b.style.setProperty('--cd', cd > 0 && max > 0 ? clamp(cd / max, 0, 1) : 0);
      const cost = ab && ab.cost ? ab.cost * (p.mods ? p.mods.costMul : 1) : 0; b.classList.toggle('lowen', p.maxEn > 0 && cost > p.en);
    }
    this.root.querySelector('.tpanel').style.display = G.mode && G.mode.id === 'training' ? '' : 'none';
  },
  relabel() {
    const p = Game.player; if (!p || !p.kit) return; this.kitId = p.kit.id;
    for (const act in TOUCH_SLOT) { const ab = p.k[TOUCH_SLOT[act]], b = this.btns[act]; if (!b) continue; b.style.display = ab || act === 'guard' ? '' : 'none';
      if (ab && act !== 'primary' && act !== 'domain') { const w = ab.name.split(/[\s:'-]+/).filter(Boolean); b.firstChild.textContent = act === 'guard' ? 'GRD' : (w.length > 1 ? w[0][0] + w[1][0] : ab.name.slice(0, 2)).toUpperCase(); b.title = ab.name; } }
  },
};
