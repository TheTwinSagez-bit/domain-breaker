// Combat feedback & controls regression test (v1.2.0 M3). node tests/combat.js
// Stepped simulation in a real browser: hazard warnings, damage-source readout, directional indicators,
// damage screen-effect setting, keyboard-turn speed + migration, input buffering, shellback flanking fix.
const { chromium } = require('./browser'); const path = require('path'); // DB_BROWSER picks the engine const path = require('path');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage(); const errors = []; pg.on('pageerror', e => errors.push(String(e)));
  await pg.goto('file://' + path.join(__dirname, '..', 'index.html')); await pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
  const r = await pg.evaluate(() => {
    Main.loop = () => { }; const out = []; const ck = (name, ok, info) => out.push({ name, ok: !!ok, info });
    const fresh = () => { Modes.start(TrainingMode(), 'jojo', {}); Game.uiOpen = false; for (const a of Game.actors) if (a.team === 1) { a.dead = true; a.removeMe = true; } Main.update(1 / 60); return Game.player; };
    const step = n => { for (let i = 0; i < n; i++) Main.update(1 / 60); };
    Settings.init(null);
    // 1. hazard: warning + named damage source, no direction arrow, edge tint not full flash
    let P = fresh(); const m = Game.map; const i0 = (P.y | 0) * m.w + (P.x | 0); m.floor[i0] = HZ.TOXIC; Game.hurtDirs.length = 0;
    step(60); const hp1 = P.hp;
    ck('hazard damages the player', hp1 < P.maxHp, hp1);
    ck('hazard warning is shown', Game.hazardWarn && Game.hazardWarn.t > 0 && /sludge/i.test(Game.hazardWarn.name), Game.hazardWarn);
    ck('damage readout names the hazard', Game.hurtLog.some(e => /sludge/i.test(e.label)), Game.hurtLog.map(e => e.label));
    ck('hazard ticks do not spawn direction arrows', Game.hurtDirs.length === 0, Game.hurtDirs.length);
    ck('damage-over-time flash stays subtle', Game.flash < 0.2, Game.flash);
    m.floor[i0] = 0; step(30); ck('warning clears after leaving the hazard', !(Game.hazardWarn.t > 0));
    // 2. direct hit from an enemy: direction arrow pointing at the attacker + named source
    P = fresh(); P.a = 0; const L = addActor(makeCurse('lurker', P.x, P.y + 1.2, 1)); Game.hurtDirs.length = 0;
    hit(L, P, 12, {}); const hd = Game.hurtDirs[0];
    ck('direct hit adds a direction indicator', !!hd);
    ck('indicator points at the attacker (to the right, +90°)', hd && Math.abs(angDiff(P.a, hd.a) - Math.PI / 2) < 0.2, hd && angDiff(P.a, hd.a));
    ck('readout names the attacker', Game.hurtLog[0] && Game.hurtLog[0].label === 'Lurker', Game.hurtLog[0]);
    ck('hit produces a screen flash', Game.flash > 0.1, Game.flash);
    // 3. damage screen effects setting
    Settings.s.dmgFx = 0; Game.flash = 0; Game.shake = 0; hit(L, P, 12, {}); ck('damage screen effects can be turned off', Game.flash === 0, Game.flash);
    Settings.s.dmgFx = 1; Game.flash = 0; hit(L, P, 12, {}); ck('flash is brief (< 0.25 s)', (() => { step(15); return Game.flash === 0; })(), Game.flash);
    // 4. keyboard turning: faster default, adjustable, and old saves migrated
    ck('default keyboard turn speed raised', DEFAULT_SETTINGS.keyTurn > 2.6, DEFAULT_SETTINGS.keyTurn);
    Settings.init({ keyTurn: 2.6 }); ck('v1.1 default turn speed migrates to the new default', Settings.s.keyTurn === DEFAULT_SETTINGS.keyTurn, Settings.s.keyTurn);
    Settings.init({ keyTurn: 1.8 }); ck('a custom turn speed is kept', Settings.s.keyTurn === 1.8);
    Settings.init({ keyTurn: 2.6, settingsVer: 2 }); ck('a deliberate 2.6 in a v1.2 save is kept', Settings.s.keyTurn === 2.6);
    Settings.init(null); P = fresh(); const a0 = P.a; Input.down.add('ArrowRight'); step(30); Input.down.delete('ArrowRight');
    const turned = angDiff(a0, P.a); ck('half a second of → turns about 1.7 rad (≈97°)', Math.abs(turned - DEFAULT_SETTINGS.keyTurn * 0.5) < 0.1, turned);
    Settings.s.keyTurn = 6; const a1 = P.a; Input.down.add('ArrowLeft'); step(30); Input.down.delete('ArrowLeft'); ck('turn speed follows the setting', Math.abs(angDiff(P.a, a1) - 3) < 0.15, angDiff(P.a, a1)); Settings.s.keyTurn = DEFAULT_SETTINGS.keyTurn;
    // 5. input buffering: Q pressed during the last moments of its cooldown fires when ready
    P = fresh(); P.en = P.maxEn; P.cd.q = 0.15; Input.pressed.add('KeyQ'); Input.down.add('KeyQ'); Main.update(1 / 60); Input.endFrame(); Input.down.delete('KeyQ');
    const usedEarly = P.cd.q > 0.2; let fired = false; for (let i = 0; i < 20 && !fired; i++) { Main.update(1 / 60); if (P.cd.q > 0.2) fired = true; }
    ck('technique pressed just before its cooldown ends is buffered and fires', !usedEarly && fired, { usedEarly, fired });
    P.cd.q = 2; Input.pressed.add('KeyQ'); Main.update(1 / 60); Input.endFrame(); ck('a press long before the cooldown ends is not buffered', !P.ibuf);
    // 6. shellback: keeps its slow facing when its swing lands
    P = fresh(); const S = addActor(makeCurse('shellback', P.x + 1.1, P.y, 1)); S.a = Math.PI; S.ai.alert = true; S.ai.target = P;
    S.ai.atk = ENEMIES.shellback.atk; S.ai.atkTarget = P; P.x = S.x + Math.cos(Math.PI + 0.9) * 1.1; P.y = S.y + Math.sin(Math.PI + 0.9) * 1.1;
    const before = S.a; AI.release(S); ck('shellback does not snap to face the player on release', S.a === before, { before, after: S.a });
    const back = hit(P, S, 20, { x: S.x + Math.cos(S.a + Math.PI) * 2, y: S.y + Math.sin(S.a + Math.PI) * 2 }); const front = hit(P, S, 20, { x: S.x + Math.cos(S.a) * 2, y: S.y + Math.sin(S.a) * 2 });
    ck('hits to the back deal full damage, hits to the shell are blocked', back > front * 3, { back, front });
    ck('blocked hit shows feedback and the one-time hint', Game.hitBlock > 0 && Game.msgs.some(x => /Shellback/.test(x.text)));
    return out;
  });
  for (const c of r) console.log((c.ok ? 'PASS ' : 'FAIL ') + c.name + (c.info !== undefined ? ' ' + JSON.stringify(c.info) : ''));
  const failed = r.filter(c => !c.ok).length + errors.length; if (errors.length) console.log('page errors', errors);
  console.log(r.length - r.filter(c => !c.ok).length + '/' + r.length + ' combat checks passed'); await b.close(); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
