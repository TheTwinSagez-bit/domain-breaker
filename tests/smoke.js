// Gameplay smoke test: every fighter uses every slot + domain in Training; every mode simulated.
// node tests/smoke.js  (exit code 1 on any runtime error)
const { chromium } = require('./browser'); const path = require('path'); // DB_BROWSER picks the engine const path = require('path');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; pg.on('pageerror', e => errs.push('pageerror: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  pg.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await pg.goto('file://' + path.join(__dirname, '..', 'index.html')); await pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
  const res = await pg.evaluate(() => {
    const out = []; const step = (n, fn) => { for (let i = 0; i < n; i++) { if (fn) fn(i); Main.update(1 / 60); if (Game.over) break; } };
    const errsBefore = () => Main.errors.length;
    Main.update = Main.update.bind(Main);
    // ---- every fighter in training
    for (const ch of CHARACTERS) {
      const e0 = errsBefore();
      try {
        Modes.start(TrainingMode(), ch.id); Game.uiOpen = false; const p = Game.player; Game.training.infEnergy = true; Game.training.noCd = true;
        spawnRogue('yuto', p.x, p.y - 3, { alert: true, hpMul: 3 }); addActor(makeCurse('lurker', p.x + 1, p.y - 2, 1, { alert: true })); addActor(makeCurse('brood', p.x - 2, p.y - 4, 1, { alert: true }));
        p.a = -Math.PI / 2;
        for (const s of ['primary', 'secondary', 'q', 'e', 'r']) { p.cd = {}; p.casting = null; useAbility(p, s); step(20); p.cd = {}; useAbility(p, s); step(40); }
        p.guard.on = true; p.guard.t = 0; if (p.k.g.press) p.k.g.press(p); step(30); p.guard.on = false;
        p.cd = {}; p.burnout = 0; p.adren = 100; p.en = p.maxEn; p.casting = null; p.st = {};
        const ok = Domains.ready(p); if (ok) Domains.expand(p); step(400, i => { if (i % 15 === 0) { p.cd.primary = 0; useAbility(p, 'primary'); } });
        // second round to exercise end/cleanup + cooldown
        p.cd = {}; p.burnout = 0; for (const s of ['q', 'e']) { useAbility(p, s); step(30); }
        out.push(ch.id + (ok ? '' : ' (domain not ready!)') + ' ok, errors ' + (Main.errors.length - e0) + ', hp ' + Math.round(p.hp));
      } catch (e) { out.push(ch.id + ' THREW ' + e.message + ' ' + (e.stack || '').split('\n')[1]); }
    }
    // ---- modes, with a crude autopilot player
    const auto = () => { const p = Game.player; if (p.dead) return; const t = nearestEnemyOfTeam(0, p.x, p.y, 30, p); if (t) { p.a = angTo(p.x, p.y, t.x, t.y); const d = dist(p.x, p.y, t.x, t.y); p.moveX = d > 1.2 ? Math.cos(p.a) : 0; p.moveY = d > 1.2 ? Math.sin(p.a) : 0; useAbility(p, 'primary'); if (Math.random() < 0.02) useAbility(p, choice(['secondary', 'q', 'e'])); if (Domains.ready(p) && Math.random() < 0.01) Domains.expand(p); } };
    const runMode = (label, start, frames) => { const e0 = errsBefore(); try { start(); Game.uiOpen = false; step(frames, () => { auto(); if (Game.uiOpen) { document.querySelector('.overlay .card') && document.querySelector('.overlay .card').click(); } }); out.push(label + ' ok, errors ' + (Main.errors.length - e0) + ', over=' + Game.over + ', score ' + Game.score + ', kills ' + Game.run.kills + ', actors ' + Game.actors.length); } catch (e) { out.push(label + ' THREW ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')); } };
    for (let n = 1; n <= 10; n++) runMode('campaign ' + n, () => Modes.start(CampaignMode(n), 'juyi'), 600);
    runMode('survival', () => Modes.start(SurvivalMode(), 'nobira'), 2400);
    for (const k of BOSS_LIST) runMode('boss ' + k, () => { Modes.start(BossRushMode([k]), 'mika'); Game.player.hp = Game.player.maxHp = 5000; }, 1500);
    runMode('gauntlet', () => { Modes.start(BossRushMode(BOSS_LIST.slice()), 'mika'); Game.player.maxHp = Game.player.hp = 1e5; }, 1200);
    runMode('duel', () => Modes.start(DuelMode('jojo', 'master'), 'kusuna', { diff: 'normal' }), 2400);
    runMode('duel2', () => Modes.start(DuelMode('mahito' in CHAR ? 'mahito' : 'hikaro', 'hard'), 'pando', { diff: 'normal' }), 2400);
    return { out, errors: Main.errors.slice(0, 30) };
  });
  console.log(res.out.join('\n')); console.log('--- Main.errors (' + res.errors.length + ')'); console.log(res.errors.join('\n---\n'));
  console.log('--- page errors (' + errs.length + ')'); console.log(errs.slice(0, 30).join('\n'));
  await b.close(); process.exit(res.errors.length || errs.length ? 1 : 0);
})();
