// Interleaved A/B renderer benchmark: same seeded scene (Chapter 2) in each build, presets alternated over 8 rounds,
// median ms per Render.frame. Far less noisy than tests/bench.js for comparing two builds.
// node tests/abbench.js releases/DomainBreaker-v1.1.0.html index.html
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch(); const files = process.argv.slice(2); const pages = [];
for (const f of files) { const pg = await b.newPage({ viewport: { width: 1280, height: 720 } }); await pg.goto('file://' + path.resolve(f)); await pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready);
  await pg.evaluate(() => { Main.loop = () => { }; Modes.start(CampaignMode(2), 'jojo', {}); Game.uiOpen = false; for (let i = 0; i < 60; i++) Main.update(1 / 60); }); pages.push(pg); }
const R = {}; for (const pr of ['low', 'medium', 'high', 'low+dom', 'high+dom']) { R[pr] = files.map(() => []);
  for (let round = 0; round < 8; round++) for (let k = 0; k < pages.length; k++) R[pr][k].push(await pages[k].evaluate(pr => { const dom = pr.endsWith('+dom'); Settings.applyPreset(pr.split('+')[0]); Settings.s.autoRes = false; Render.resize(); const p = Game.player; if (dom && !Game.domains.length) { p.en = p.maxEn; p.adren = 100; p.cd = {}; p.burnout = 0; p.casting = null; Domains.expand(p); for (let i = 0; i < 150; i++) Main.update(1 / 60); } const t0 = performance.now(); for (let i = 0; i < 120; i++) { p.a += 0.01; Render.frame(p, 1 / 60); } return (performance.now() - t0) / 120; }, pr)); }
const med = a => { a = a.slice().sort((x, y) => x - y); return +a[a.length >> 1].toFixed(2); };
for (const pr in R) console.log(pr, files.map((f, k) => path.basename(f) + ' ' + med(R[pr][k]) + 'ms').join('  |  '));
await b.close(); })();
