// Benchmark: median per-frame JS cost (render+update+HUD) per preset, normal scene and domain scene.
// node tests/bench.js [file.html ...]   (defaults to index.html). Compare builds in one run, e.g.
// node tests/bench.js releases/DomainBreaker-v1.1.0.html index.html
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const files = process.argv.slice(2).length ? process.argv.slice(2) : ['index.html'];
  const b = await chromium.launch(); const rows = [];
  for (const f of files) {
    const pg = await b.newPage({ viewport: { width: 1280, height: 720 } });
    await pg.goto('file://' + path.resolve(f)); await pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
    const heap0 = await pg.evaluate(() => performance.memory ? performance.memory.usedJSHeapSize : 0);
    const r = await pg.evaluate(() => {
      Main.loop = () => { }; const out = [];
      const med = a => { a.sort((x, y) => x - y); return a[a.length >> 1]; };
      for (const pre of ['low', 'medium', 'high']) for (const dom of [false, true]) {
        Settings.applyPreset(pre); Settings.s.autoRes = false; Math.random = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
        Modes.start(SurvivalMode(), 'jojo', { theme: 'city' }); Game.uiOpen = false; const p = Game.player;
        for (let i = 0; i < 12; i++) { const sp = openSpot(Game.map, p, 3); addActor(makeCurse(['lurker', 'brute', 'spitter', 'hexer'][i % 4], sp.x, sp.y, 1, { alert: true })); }
        if (dom) { p.en = p.maxEn; Domains.expand(p); }
        for (let i = 0; i < 90; i++) Main.update(1 / 60);
        const t = []; for (let i = 0; i < 120; i++) { const t0 = performance.now(); Main.update(1 / 60); Render.frame(p, 1 / 60); HUD.draw(1 / 60); t.push(performance.now() - t0); }
        out.push({ preset: pre + (dom ? '+domain' : ''), ms: +med(t).toFixed(2) });
      }
      return out;
    });
    const heap1 = await pg.evaluate(() => performance.memory ? performance.memory.usedJSHeapSize : 0);
    rows.push({ build: path.basename(f), size_KiB: +(fs.statSync(f).size / 1024).toFixed(1), heapMB: +(heap1 / 1048576).toFixed(1), ...Object.fromEntries(r.map(x => [x.preset, x.ms])) });
    await pg.close();
  }
  console.table(rows); await b.close();
})();
