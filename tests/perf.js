// CPU-throttled performance probe (approximates a low-spec Chromebook). node tests/perf.js [throttle=4]
// Reports JS cost per frame of render + simulation + HUD for each preset in a busy campaign scene.
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const rate = +process.argv[2] || 4; const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1366, height: 768 } });
  const cdp = await pg.context().newCDPSession(pg); 
  await pg.goto('file://' + path.join(__dirname, '..', 'index.html'));
  const t0 = Date.now(); await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  await pg.reload(); await pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 120000 }); const bootMs = Date.now() - t0;
  const out = [];
  for (const pre of ['low', 'medium', 'high']) {
    out.push(await pg.evaluate(pre => {
      Settings.applyPreset(pre); Settings.s.autoRes = false; Main.loop = () => { };
      Modes.start(SurvivalMode(), 'jojo'); Game.uiOpen = false; const p = Game.player;
      for (let i = 0; i < 14; i++) { const sp = openSpot(Game.map, p, 3); addActor(makeCurse(choice(['lurker', 'brute', 'spitter', 'hexer']), sp.x, sp.y, 1, { alert: true })); }
      p.en = p.maxEn; Domains.expand(p); for (let i = 0; i < 80; i++) Main.update(1 / 60);
      const N = 40; let r = 0, u = 0, h = 0;
      for (let i = 0; i < N; i++) { let t = performance.now(); Main.update(1 / 60); u += performance.now() - t; t = performance.now(); Render.frame(p, 1 / 60); r += performance.now() - t; t = performance.now(); HUD.draw(1 / 60); h += performance.now() - t; }
      const tot = (r + u + h) / N; return { preset: pre, res: Render.W + 'x' + Render.H, renderMs: +(r / N).toFixed(2), updateMs: +(u / N).toFixed(2), hudMs: +(h / N).toFixed(2), totalMs: +tot.toFixed(2), jsFpsCeiling: Math.round(1000 / tot) };
    }, pre));
  }
  console.log('CPU throttle ×' + rate + ', boot ' + bootMs + ' ms'); console.table(out); await b.close();
})();
