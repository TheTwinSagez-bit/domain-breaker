// Audio coverage (v1.3): every sound the game asks for exists, every effect and music theme renders to finite, audible,
// non-clipping samples, the volume settings reach the mixer, and the voice cap keeps crowded fights bounded.
// node tests/audio.js
const { chromium, name: engine } = require('./browser'); const path = require('path'); const fs = require('fs');
const url = 'file://' + path.resolve(process.argv[2] || path.join(__dirname, '..', 'index.html'));
const ready = pg => pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
const results = []; const check = (name, ok, info) => { results.push({ name, ok: !!ok }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };
// names used literally in the sources: Audio.play('x' and sfx: 'x'
const src = fs.readdirSync(path.join(__dirname, '..', 'src')).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8')).join('\n');
const literal = [...new Set([...src.matchAll(/Audio\.play\('([A-Za-z]+)'/g), ...src.matchAll(/\bsfx: *'([A-Za-z]+)'/g)].map(m => m[1]))];
const musicLit = [...new Set([...src.matchAll(/Music\.(?:play\(|override = )'([A-Za-z]+)'/g), ...src.matchAll(/\bmusic: *'([A-Za-z]+)'/g)].map(m => m[1]))];
(async () => {
  const args = engine === 'chromium' ? ['--autoplay-policy=no-user-gesture-required'] : [];
  const b = await chromium.launch({ args }); const pg = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errors = []; pg.on('pageerror', e => errors.push(String(e)));
  await pg.goto(url); await ready(pg);
  await pg.evaluate(() => { Progress.reset(); Settings.init(null); UI.saveSettings(); Main.loop = () => { }; });

  const known = await pg.evaluate(() => ({ sfx: Object.keys(SFX), music: Object.keys(MUSIC_THEMES), themeMusic: [...new Set(Object.values(THEMES).map(t => t.music))] }));
  const missing = literal.filter(n => !known.sfx.includes(n));
  check('every sound named in the sources exists (Audio.play ignores unknown names silently)', literal.length > 30 && !missing.length, { named: literal.length, missing });
  const mMissing = [...musicLit, ...known.themeMusic].filter(n => !known.music.includes(n));
  check('every music theme named by modes, maps and domains exists', !mMissing.length, { missing: mMissing });

  console.log('… fighters');
  // every fighter's techniques and domain, played for real: collect the names requested at run time (covers computed names)
  const dyn = await pg.evaluate(() => {
    const asked = {}; const op = Audio.play; Audio.play = function (n) { asked[n] = 1; return op.apply(this, arguments); };
    const keys = ['Mouse0', 'Mouse2', 'KeyQ', 'KeyE', 'KeyR', 'KeyF'];
    for (const c of CHARACTERS) {
      Modes.start(TrainingMode(), c.id, {}); Game.uiOpen = false; const p = Game.player;
      for (const k of keys) { p.en = p.maxEn; p.adren = 100; p.cd = {}; p.burnout = 0; p.casting = null; Input.pressed.add(k); Input.down.add(k);
        for (let i = 0; i < 40; i++) { Game.paused = false; Main.update(1 / 60); if (i === 0) Input.pressed.clear(); } Input.down.delete(k); Input.endFrame();
        for (let i = 0; i < 200 && Game.domains.length; i++) Main.update(1 / 60); }
    }
    Audio.play = op; return Object.keys(asked);
  });
  const dMissing = dyn.filter(n => !known.sfx.includes(n));
  check('sounds requested while all 30 fighters use every technique exist', dyn.length > 15 && !dMissing.length, { requested: dyn.length, missing: dMissing });

  console.log('… offline render');
  // offline render of every effect and every music theme (one bar), straight into the effect bus with no compressor
  const r = await pg.evaluate(async () => {
    const sr = 22050, keep = { ctx: Audio.ctx, sfxBus: Audio.sfxBus, musBus: Audio.musBus, noiseBuf: Audio.noiseBuf, ok: Audio.ok };
    const render = async (sec, fn) => {
      const c = new OfflineAudioContext(1, Math.ceil(sr * sec), sr); Audio.ctx = c; Audio.sfxBus = c.createGain(); Audio.sfxBus.connect(c.destination); Audio.musBus = Audio.sfxBus; Audio.ok = true;
      const nb = c.createBuffer(1, sr, sr), d = nb.getChannelData(0); let s = 12345; for (let i = 0; i < sr; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = s / 0x3fffffff - 1; } Audio.noiseBuf = nb;
      fn(c); const buf = await c.startRendering(); const a = buf.getChannelData(0); let peak = 0, sq = 0, finite = true;
      for (let i = 0; i < a.length; i++) { const v = a[i]; if (!isFinite(v)) finite = false; const m = Math.abs(v); if (m > peak) peak = m; sq += v * v; }
      return { peak: +peak.toFixed(3), rmsDb: +(10 * Math.log10(sq / a.length + 1e-12)).toFixed(1), finite };
    };
    const sfx = {}; for (const n of Object.keys(SFX)) { try { sfx[n] = await render(2, () => SFX[n](Audio, 1, 1)); } catch (e) { sfx[n] = { error: String(e) }; } }
    const music = {}; for (const n of Object.keys(MUSIC_THEMES)) {
      try { music[n] = await render(4, c => { // drive the real scheduler over 3 s with a stand-in clock (tick only runs on a 'running' context)
        let now = 0; Object.defineProperty(c, 'currentTime', { get: () => now, configurable: true }); Object.defineProperty(c, 'state', { get: () => 'running', configurable: true });
        const M = Object.assign(Object.create(Music), { theme: n, override: null, next: 0.01, step: 0, rng: RNG(7) }); for (; now < 3; now += 0.2) M.tick(); }); }
      catch (e) { music[n] = { error: String(e) }; }
    }
    Object.assign(Audio, keep); Music.theme = null; return { sfx, music };
  });
  const bad = Object.entries(r.sfx).filter(([, v]) => v.error || !v.finite || v.peak < 0.002); // footsteps are meant to be very quiet (~0.01 peak); silence is 0
  check('every sound effect renders audible, finite samples', !bad.length, { count: Object.keys(r.sfx).length, bad });
  const loud = Object.entries(r.sfx).filter(([, v]) => v.peak > 2.5);
  check('no single effect is far louder than the rest (peak ≤ 2.5 before the compressor)', !loud.length, loud);
  const mBad = Object.entries(r.music).filter(([, v]) => v.error || !v.finite || v.peak < 0.01 || v.peak > 1.5);
  check('every music theme renders audible, finite, unclipped samples', !mBad.length, r.music);
  const sorted = Object.entries(r.sfx).sort((a, z) => z[1].rmsDb - a[1].rmsDb);
  console.log('  loudest:', sorted.slice(0, 4).map(([n, v]) => n + ' ' + v.rmsDb + 'dB').join(', '), ' quietest:', sorted.slice(-4).map(([n, v]) => n + ' ' + v.rmsDb + 'dB').join(', '));

  console.log('… mixer');
  // mixer: settings reach the bus gains; music is scaled under effects
  // read the gains back after a moment: on a running context Chrome's AudioParam.value can report the last rendered value
  // until the audio thread catches up (CI once read the pre-mute 0.5 straight after muting)
  const settle = () => new Promise(r => setTimeout(r, 120));
  let mix = await pg.evaluate(() => { Audio.init(); if (!Audio.ok) return { ok: false }; Settings.s.master = 0.5; Settings.s.sfx = 0.25; Settings.s.music = 1; Audio.applyVolume(); return { ok: true }; });
  if (mix.ok) {
    await settle(); Object.assign(mix, await pg.evaluate(() => ({ master: Audio.master.gain.value, sfx: Audio.sfxBus.gain.value, music: Audio.musBus.gain.value })));
    await pg.evaluate(() => { Settings.s.master = 0; Audio.applyVolume(); }); await settle();
    mix.muted = await pg.evaluate(() => { const v = Audio.master.gain.value; Settings.init(null); Audio.applyVolume(); return v; });
  }
  check('volume settings reach the mixer (master, effects, music ×0.55, mute)', mix.ok && Math.abs(mix.master - 0.5) < 1e-6 && Math.abs(mix.sfx - 0.25) < 1e-6 && Math.abs(mix.music - 0.55) < 1e-3 && mix.muted === 0, mix);

  console.log('… voice cap');
  // voice cap: a burst of 200 world sounds in one instant stays under the cap; a player/UI sound still gets through
  const cap = await pg.evaluate(async () => { Audio.init(); // resume() never settles in some headless engines without a user gesture: don't wait on it forever
    try { await Promise.race([Audio.ctx.resume(), new Promise(r => setTimeout(r, 1500))]); } catch (e) { }
    if (Audio.ctx.state !== 'running') return { skipped: Audio.ctx.state };
    Modes.start(TrainingMode(), 'jojo', {}); Game.uiOpen = false; const p = Game.player; Audio.ends.length = 0; Audio.dropped = 0;
    const names = ['hit', 'hurt', 'punch', 'heavy', 'swing', 'shoot', 'block', 'die', 'growl', 'shriek'];
    for (let i = 0; i < 200; i++) { Audio.last = {}; Audio.play(names[i % names.length], 1, 1, p.x + 1, p.y); }
    const world = Audio.ends.filter(t => t > Audio.ctx.currentTime).length; Audio.last = {}; const before = Audio.ends.length; Audio.play('select'); const ui = Audio.ends.length - before;
    const o = { world, ui, dropped: Audio.dropped, CAP: Audio.CAP, HARD: Audio.HARD_CAP };
    await new Promise(r => setTimeout(r, 1700)); Audio.last = {}; Audio.play('hit', 1, 1, p.x + 1, p.y); o.after = Audio.voices; return o; });
  if (cap.skipped) console.log('SKIP voice cap (AudioContext ' + cap.skipped + ' on ' + engine + ')');
  else {
    check('a burst of 200 world sounds stays within the voice cap', cap.world <= cap.CAP + 6 && cap.dropped > 100, cap); // +6: the sound that crosses the cap may add several voices
    check('player / menu sounds still play when world sounds are capped', cap.ui > 0, cap);
    check('finished voices are released (count drops once the burst has played out)', cap.after < 10, cap);
  }

  const unload = await pg.evaluate(() => { Audio.init(); if (!Audio.ok || Audio.ctx.state !== 'running') return { skipped: true };
    const made = () => Audio.ends.length; Audio.ends.length = 0; window.dispatchEvent(new Event('pagehide')); Audio.last = {}; Audio.play('select');
    Music.theme = 'menu'; Music.next = 0; const mt = Music.tick.bind(Music); let musicNodes = 0; const ot = Audio.tone; Audio.tone = function () { musicNodes++; return ot.apply(this, arguments); }; mt(); Audio.tone = ot;
    const o = { offSfx: made(), offMusic: musicNodes }; window.dispatchEvent(new Event('pageshow')); Audio.last = {}; Audio.play('select'); o.onSfx = made(); Music.theme = null; return o; });
  if (!unload.skipped) check('audio goes quiet while the page unloads (Firefox throws on new nodes) and resumes on pageshow', unload.offSfx === 0 && unload.offMusic === 0 && unload.onSfx > 0, unload);
  check('no page errors', !errors.length, errors.slice(0, 3));
  const fail = results.filter(x => !x.ok).length; console.log(`\naudio: ${results.length - fail}/${results.length} passed`);
  await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
