// ===== audio.js — procedural Web Audio SFX + music (no external assets) =====
const Audio = {
  ctx: null, master: null, sfxBus: null, musBus: null, noiseBuf: null, ok: false, off: false, last: {}, voices: 0, ends: [], CAP: 28, HARD_CAP: 44, dropped: 0,
  init() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
      const comp = this.ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
      comp.connect(this.master);
      this.sfxBus = this.ctx.createGain(); this.sfxBus.connect(comp);
      this.musBus = this.ctx.createGain(); this.musBus.connect(comp);
      const len = this.ctx.sampleRate * 1;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.ok = true; this.applyVolume();
      // Firefox throws InvalidStateError ("Navigated away from page") when nodes are created while the page unloads: go quiet
      window.addEventListener('pagehide', () => { this.off = true; }); window.addEventListener('pageshow', () => { this.off = false; });
    } catch (e) { this.ok = false; }
  },
  resume() { if (this.ctx && this.ctx.state === 'suspended') { const p = this.ctx.resume(); if (p && p.catch) p.catch(() => { }); } },
  applyVolume() {
    if (!this.ok) return;
    const s = Settings.s;
    this.master.gain.value = s.master; this.sfxBus.gain.value = s.sfx; this.musBus.gain.value = s.music * 0.55;
  },
  tone(f0, f1, dur, type, vol, delay = 0, bus) {
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.012, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || this.sfxBus); o.start(t); o.stop(t + dur + 0.02);
    if (!bus) this.ends.push(t + dur + 0.02);
  },
  noise(dur, vol, ftype, f0, f1, delay = 0, q = 1, bus) {
    const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = ftype; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus || this.sfxBus);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
    if (!bus) this.ends.push(t + dur + 0.02);
  },
  // name, pitch multiplier, volume, optional world position
  play(name, p = 1, v = 1, x, y) {
    if (!this.ok || this.off || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (this.last[name] && now - this.last[name] < 0.03) return; // de-dupe spam
    this.last[name] = now;
    if (x !== undefined && Game.player) {
      const d = dist(x, y, Game.player.x, Game.player.y);
      v *= clamp(1.25 - d / 14, 0, 1);
      if (v < 0.03) return;
    }
    // voice cap: crowded fights (late Survival waves) can stack 60+ overlapping sound effects, which costs low-end devices
    // real audio-thread time and only adds mush; positional (world) sounds are dropped first, UI / player sounds at HARD_CAP
    const e = this.ends; let n = 0; for (let i = 0; i < e.length; i++) if (e[i] > now) e[n++] = e[i]; e.length = n; this.voices = n;
    if (n >= (x !== undefined ? this.CAP : this.HARD_CAP)) { this.dropped++; return; }
    const fn = SFX[name]; if (fn) { try { fn(this, p, v); } catch (e) { } }
  },
};
const SFX = {
  swing: (A, p, v) => A.noise(0.12, 0.25 * v, 'bandpass', 900 * p, 2600 * p, 0, 1.5),
  punch: (A, p, v) => { A.tone(160 * p, 60, 0.1, 'sine', 0.5 * v); A.noise(0.06, 0.25 * v, 'lowpass', 1200, 300); },
  slash: (A, p, v) => { A.noise(0.16, 0.35 * v, 'highpass', 2500 * p, 7000 * p, 0, 2); A.tone(1400 * p, 500 * p, 0.12, 'sawtooth', 0.05 * v); },
  hit: (A, p, v) => { A.tone(220 * p, 80, 0.09, 'square', 0.18 * v); A.noise(0.08, 0.3 * v, 'lowpass', 2000, 400); },
  heavy: (A, p, v) => { A.tone(110 * p, 35, 0.3, 'sine', 0.7 * v); A.noise(0.25, 0.45 * v, 'lowpass', 900, 120); },
  crit: (A, p, v) => { A.tone(880 * p, 1760 * p, 0.08, 'square', 0.1 * v); A.tone(140, 40, 0.2, 'sine', 0.5 * v); },
  rift: (A, p, v) => { A.tone(60, 30, 0.6, 'sine', 0.9 * v); A.noise(0.5, 0.5 * v, 'bandpass', 4000, 300, 0, 0.8); A.tone(1320, 2640, 0.15, 'square', 0.12 * v); A.tone(2000, 600, 0.3, 'sawtooth', 0.08 * v, 0.05); },
  shoot: (A, p, v) => { A.tone(700 * p, 200 * p, 0.12, 'square', 0.12 * v); A.noise(0.06, 0.12 * v, 'highpass', 3000, 3000); },
  orb: (A, p, v) => { A.tone(400 * p, 900 * p, 0.18, 'sine', 0.25 * v); A.tone(600 * p, 1200 * p, 0.18, 'triangle', 0.1 * v); },
  fire: (A, p, v) => { A.noise(0.35, 0.4 * v, 'lowpass', 1800 * p, 400, 0, 0.7); A.tone(90 * p, 50, 0.3, 'sawtooth', 0.12 * v); },
  ice: (A, p, v) => { for (let i = 0; i < 3; i++) A.tone((1800 + i * 420) * p, (2200 + i * 300) * p, 0.25, 'sine', 0.07 * v, i * 0.03); A.noise(0.12, 0.15 * v, 'highpass', 6000, 9000); },
  elec: (A, p, v) => { for (let i = 0; i < 4; i++) A.tone(rand(300, 1600) * p, rand(80, 600), 0.05, 'square', 0.1 * v, i * 0.035); A.noise(0.2, 0.25 * v, 'highpass', 3000, 1500, 0, 3); },
  water: (A, p, v) => { A.noise(0.4, 0.35 * v, 'bandpass', 500 * p, 1800 * p, 0, 2); A.tone(300 * p, 120, 0.2, 'sine', 0.15 * v); },
  blood: (A, p, v) => { A.noise(0.18, 0.3 * v, 'lowpass', 700 * p, 200); A.tone(180 * p, 60, 0.18, 'triangle', 0.25 * v); },
  gravity: (A, p, v) => { A.tone(120 * p, 30, 0.7, 'sine', 0.7 * v); A.tone(240 * p, 50, 0.6, 'triangle', 0.15 * v); },
  void: (A, p, v) => { A.tone(80, 20, 1.4, 'sawtooth', 0.35 * v); A.tone(55, 25, 1.4, 'sine', 0.8 * v); A.noise(1.2, 0.4 * v, 'bandpass', 200, 4000, 0, 0.5); },
  explode: (A, p, v) => { A.tone(90 * p, 25, 0.6, 'sine', 0.9 * v); A.noise(0.6, 0.7 * v, 'lowpass', 2400 * p, 80, 0, 0.6); },
  dash: (A, p, v) => A.noise(0.2, 0.3 * v, 'bandpass', 600 * p, 3200 * p, 0, 1.2),
  dodge: (A, p, v) => A.noise(0.15, 0.25 * v, 'bandpass', 2500 * p, 700 * p, 0, 1.2),
  block: (A, p, v) => { A.tone(1200 * p, 900 * p, 0.12, 'square', 0.15 * v); A.tone(2400, 2000, 0.1, 'sine', 0.1 * v); },
  parry: (A, p, v) => { A.tone(2600 * p, 3200 * p, 0.3, 'sine', 0.3 * v); A.tone(1300, 1300, 0.25, 'triangle', 0.18 * v); },
  step: (A, p, v) => A.noise(0.05, 0.08 * v, 'lowpass', 500 * p, 150),
  pickup: (A, p, v) => { A.tone(660, 990, 0.08, 'square', 0.12 * v); A.tone(990, 1320, 0.1, 'square', 0.12 * v, 0.07); },
  key: (A, p, v) => { [523, 659, 784, 1046].forEach((f, i) => A.tone(f, f, 0.12, 'triangle', 0.2 * v, i * 0.07)); },
  door: (A, p, v) => { A.noise(0.5, 0.25 * v, 'lowpass', 400, 120); A.tone(70, 55, 0.5, 'sawtooth', 0.12 * v); },
  locked: (A, p, v) => { A.tone(160, 140, 0.15, 'square', 0.2 * v); A.tone(120, 110, 0.15, 'square', 0.2 * v, 0.15); },
  secret: (A, p, v) => { [392, 523, 659, 784, 1046].forEach((f, i) => A.tone(f, f, 0.3, 'sine', 0.18 * v, i * 0.09)); },
  growl: (A, p, v) => { A.tone(110 * p, 70 * p, 0.4, 'sawtooth', 0.18 * v); A.noise(0.35, 0.15 * v, 'bandpass', 300 * p, 200 * p, 0, 3); },
  shriek: (A, p, v) => { A.tone(900 * p, 1500 * p, 0.25, 'sawtooth', 0.08 * v); A.tone(950 * p, 1400 * p, 0.25, 'square', 0.05 * v); },
  die: (A, p, v) => { A.tone(300 * p, 40, 0.5, 'sawtooth', 0.2 * v); A.noise(0.4, 0.3 * v, 'lowpass', 1500, 100); },
  hurt: (A, p, v) => { A.tone(260 * p, 120 * p, 0.18, 'sawtooth', 0.25 * v); A.noise(0.1, 0.2 * v, 'lowpass', 1500, 300); },
  cast: (A, p, v) => { A.tone(300 * p, 1200 * p, 0.3, 'triangle', 0.2 * v); A.noise(0.3, 0.12 * v, 'bandpass', 800, 4000, 0, 2); },
  summon: (A, p, v) => { A.tone(150 * p, 450 * p, 0.4, 'sawtooth', 0.15 * v); A.tone(75 * p, 225 * p, 0.4, 'square', 0.1 * v); A.noise(0.4, 0.15 * v, 'lowpass', 300, 1500); },
  heal: (A, p, v) => { [523, 784, 1046].forEach((f, i) => A.tone(f * p, f * 1.01 * p, 0.35, 'sine', 0.14 * v, i * 0.06)); },
  voice: (A, p, v) => { A.tone(140 * p, 110 * p, 0.35, 'sawtooth', 0.3 * v); A.tone(280 * p, 220 * p, 0.35, 'square', 0.08 * v); A.noise(0.35, 0.2 * v, 'bandpass', 900, 700, 0, 6); },
  bell: (A, p, v) => { A.tone(440 * p, 440 * p, 1.0, 'sine', 0.35 * v); A.tone(1100 * p, 1100 * p, 0.6, 'sine', 0.12 * v); A.tone(80, 50, 0.3, 'sine', 0.6 * v); },
  coin: (A, p, v) => { A.tone(988 * p, 988 * p, 0.06, 'square', 0.12 * v); A.tone(1319 * p, 1319 * p, 0.2, 'square', 0.12 * v, 0.06); },
  jackpot: (A, p, v) => { [523, 659, 784, 1046, 1318, 1568, 2093].forEach((f, i) => A.tone(f, f, 0.15, 'square', 0.14 * v, i * 0.06)); },
  laser: (A, p, v) => { A.tone(1800 * p, 300 * p, 0.35, 'sawtooth', 0.15 * v); A.tone(900 * p, 150 * p, 0.35, 'square', 0.08 * v); },
  domainCast: (A, p, v) => { A.tone(60 * p, 240 * p, 1.2, 'sawtooth', 0.25 * v); A.tone(90 * p, 360 * p, 1.2, 'sine', 0.3 * v); A.noise(1.2, 0.25 * v, 'bandpass', 200, 3000, 0, 1); },
  domainOpen: (A, p, v) => {
    A.tone(40, 30, 2.2, 'sine', 1.0 * v); A.noise(1.6, 0.5 * v, 'lowpass', 3000, 100, 0, 0.5);
    [1, 1.19, 1.5, 2].forEach((m, i) => A.tone(110 * p * m, 110 * p * m, 2.4, 'sawtooth', 0.06 * v, 0.05 + i * 0.02));
  },
  domainEnd: (A, p, v) => { A.noise(0.9, 0.4 * v, 'highpass', 400, 6000, 0, 0.7); A.tone(220 * p, 55, 0.9, 'triangle', 0.25 * v); },
  clash: (A, p, v) => { A.tone(55, 55, 0.4, 'sawtooth', 0.3 * v); A.noise(0.3, 0.45 * v, 'bandpass', 2000, 500, 0, 1); A.tone(1500, 900, 0.2, 'square', 0.08 * v); },
  shatter: (A, p, v) => { for (let i = 0; i < 6; i++) A.tone(rand(2000, 5000), rand(1000, 3000), 0.15, 'sine', 0.08 * v, i * 0.02); A.noise(0.4, 0.4 * v, 'highpass', 3000, 8000); },
  menu: (A, p, v) => A.tone(660 * p, 660 * p, 0.04, 'square', 0.06 * v),
  select: (A, p, v) => { A.tone(523 * p, 523 * p, 0.06, 'square', 0.1 * v); A.tone(784 * p, 784 * p, 0.1, 'square', 0.1 * v, 0.05); },
  levelup: (A, p, v) => { [392, 523, 659, 784, 1046].forEach((f, i) => A.tone(f, f, 0.18, 'triangle', 0.2 * v, i * 0.08)); },
  achieve: (A, p, v) => { [659, 880, 1318].forEach((f, i) => A.tone(f, f, 0.25, 'square', 0.1 * v, i * 0.1)); },
  heart: (A, p, v) => { A.tone(60, 40, 0.12, 'sine', 0.6 * v); A.tone(55, 40, 0.12, 'sine', 0.45 * v, 0.16); },
  boing: (A, p, v) => { A.tone(150 * p, 700 * p, 0.3, 'triangle', 0.3 * v); A.tone(700 * p, 200 * p, 0.2, 'triangle', 0.2 * v, 0.3); },
  honk: (A, p, v) => { A.tone(330 * p, 300 * p, 0.3, 'square', 0.18 * v); A.tone(415 * p, 380 * p, 0.3, 'square', 0.12 * v); },
  swap: (A, p, v) => { A.noise(0.05, 0.6 * v, 'highpass', 1500, 1500); A.tone(900 * p, 300 * p, 0.1, 'square', 0.15 * v, 0.02); },
};

// ---- procedural music: per-theme generative loops ----
const MUSIC_THEMES = {
  menu: { bpm: 84, root: 45, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 3, 4], bass: 'x...x...x.x.....', hat: '..x...x...x...x.', kick: 'x.......x.......', snare: '........', lead: 0.6, pad: 'sawtooth' },
  subway: { bpm: 96, root: 40, scale: [0, 1, 3, 5, 7, 8, 10], prog: [0, 0, 5, 6], bass: 'x..x..x.x..x..x.', hat: 'x.x.x.x.x.x.x.x.', kick: 'x.....x.x.......', snare: '....x.......x...', lead: 0.35, pad: 'triangle' },
  city: { bpm: 112, root: 43, scale: [0, 2, 3, 5, 7, 8, 11], prog: [0, 3, 4, 0], bass: 'x.xx..x.x.xx..x.', hat: 'xxxxxxxxxxxxxxxx', kick: 'x...x...x...x...', snare: '....x.......x...', lead: 0.45, pad: 'sawtooth' },
  sacred: { bpm: 72, root: 38, scale: [0, 1, 5, 7, 8], prog: [0, 3, 0, 4], bass: 'x.......x.......', hat: '....x.......x...', kick: 'x...............', snare: '................', lead: 0.7, pad: 'sine' },
  forest: { bpm: 80, root: 41, scale: [0, 2, 3, 7, 8], prog: [0, 4, 2, 3], bass: 'x.....x.....x...', hat: '..x...x...x.x...', kick: 'x.........x.....', snare: '........x.......', lead: 0.5, pad: 'triangle' },
  inferno: { bpm: 126, root: 38, scale: [0, 1, 4, 5, 7, 8, 10], prog: [0, 1, 0, 6], bass: 'xx.xx.x.xx.xx.x.', hat: 'x.xxx.xxx.xxx.xx', kick: 'x..x..x.x..x..x.', snare: '....x.......x..x', lead: 0.4, pad: 'sawtooth' },
  boss: { bpm: 140, root: 36, scale: [0, 1, 3, 6, 7, 8, 10], prog: [0, 1, 3, 1], bass: 'x.xxx.xxx.xxx.xx', hat: 'xxxxxxxxxxxxxxxx', kick: 'x.x.x.x.x.x.x.x.', snare: '....x.......x.x.', lead: 0.55, pad: 'square' },
  domain: { bpm: 60, root: 33, scale: [0, 1, 6, 7], prog: [0, 2, 0, 3], bass: 'x...............', hat: '................', kick: 'x.......x.......', snare: '................', lead: 0.9, pad: 'sine' },
};
const Music = {
  theme: null, step: 0, next: 0, timer: null, rng: RNG(7), override: null,
  play(name) {
    if (!Audio.ok) return;
    if (this.theme === name) return;
    this.theme = name; this.step = 0; this.next = Audio.ctx.currentTime + 0.05;
    if (!this.timer) this.timer = setInterval(() => this.tick(), 60);
  },
  stop() { this.theme = null; },
  mtof: m => 440 * Math.pow(2, (m - 69) / 12),
  tick() {
    if (!this.theme || !Audio.ok || Audio.off || Audio.ctx.state !== 'running') return;
    const T = MUSIC_THEMES[this.override || this.theme]; if (!T) return;
    const spb = 60 / T.bpm / 4; const A = Audio; const bus = A.musBus;
    while (this.next < A.ctx.currentTime + 0.25) {
      const s = this.step % 16, bar = Math.floor(this.step / 16) % T.prog.length;
      const deg = T.prog[bar]; const root = T.root + T.scale[deg % T.scale.length] + (deg >= T.scale.length ? 12 : 0);
      const d = this.next - A.ctx.currentTime;
      if (T.kick[s] === 'x') A.tone(110, 40, 0.18, 'sine', 0.5, d, bus);
      if (T.snare[s] === 'x') A.noise(0.12, 0.18, 'bandpass', 1800, 900, d, 0.8, bus);
      if (T.hat[s] === 'x') A.noise(0.03, 0.05, 'highpass', 7000, 7000, d, 1, bus);
      if (T.bass[s] === 'x') A.tone(this.mtof(root), this.mtof(root), spb * 1.8, 'sawtooth', 0.12, d, bus);
      if (s === 0) { // pad chord
        [0, 2, 4].forEach(k => { const m = T.root + 12 + T.scale[(deg + k) % T.scale.length]; A.tone(this.mtof(m), this.mtof(m), spb * 15, T.pad, 0.035, d, bus); });
      }
      if (s % 2 === 0 && this.rng.f() < T.lead * 0.45) {
        const m = T.root + 24 + T.scale[this.rng.int(0, T.scale.length - 1)];
        A.tone(this.mtof(m), this.mtof(m), spb * 2.5, 'triangle', 0.045, d, bus);
      }
      this.step++; this.next += spb;
    }
  },
};
