// node tests/sim.js "<setup js>" frames "<per-frame js>" "<report js>" every
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 640, height: 360 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('file://' + path.join(__dirname, '..', 'index.html')); await pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
  const out = await pg.evaluate(([setup, frames, per, rep, every]) => {
    Main.loop = () => { }; // freeze real-time loop
    window.AUTO = () => { const p = Game.player; if (p.dead) return; const t = nearestEnemyOfTeam(0, p.x, p.y, 30, p); if (t) { p.a = angTo(p.x, p.y, t.x, t.y); const d = dist(p.x, p.y, t.x, t.y); const rng = p.k.primary.ranged ? 5 : 1.2; p.moveX = d > rng ? Math.cos(p.a) : 0; p.moveY = d > rng ? Math.sin(p.a) : 0; useAbility(p, 'primary'); if (Math.random() < 0.02) useAbility(p, choice(['secondary', 'q', 'e'])); if (Domains.ready(p) && Math.random() < 0.01) Domains.expand(p); } };
    eval(setup); Game.uiOpen = false; const log = [];
    for (let i = 0; i < frames; i++) { eval(per); Main.update(1 / 60); if (i % every === 0) log.push(eval(rep)); if (Game.over) { log.push('OVER ' + eval(rep)); break; } }
    return { log, errors: Main.errors.slice(0, 10) };
  }, [process.argv[2], +process.argv[3], process.argv[4] || '0', process.argv[5] || '0', +process.argv[6] || 60]);
  console.log(out.log.join('\n')); console.log('errors', out.errors, errs); await b.close();
})();
