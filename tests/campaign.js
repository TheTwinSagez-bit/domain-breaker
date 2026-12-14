// Campaign structure + completion test. node tests/campaign.js
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('file://' + path.join(__dirname, '..', 'index.html')); await pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
  const r = await pg.evaluate(() => {
    Main.loop = () => { }; localStorage.clear(); Progress.reset(); const out = []; let fail = 0;
    for (const L of CAMPAIGN) {
      Modes.start(CampaignMode(L.n), 'juyi'); Game.uiOpen = false; const m = Game.map, p = Game.player, W = m.w;
      const idx = (x, y) => (y | 0) * W + (x | 0);
      const r0 = mapReach(m, m.start.x, m.start.y); const key = m.ents.find(e => e.t === 'keyRed'); const gate = Game.gate;
      const keyOk = !key || r0[idx(key.x, key.y)]; const r1 = mapReach(m, m.start.x, m.start.y, { keys: { red: true } });
      const gateOk = gate && r1[idx(gate.x, gate.y)]; const gateLocked = key ? !r0[idx(gate.x, gate.y)] : true;
      const boss = Game.boss; const bossOk = !L.boss || (boss && r1[idx(boss.x, boss.y)]);
      let enemiesReach = 0, enemies = 0; for (const a of Game.actors) if (a.kind === 'curse' || a.kind === 'sorc') { if (a === p) continue; enemies++; if (r1[idx(a.x, a.y)]) enemiesReach++; }
      // secrets: each secret wall adjacent to a reachable cell
      let secOk = 0; for (const i of m.secrets) { const x = i % W, y = (i / W) | 0; if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => r1[(y + dy) * W + x + dx])) secOk++; }
      // completion: kill boss, walk to gate
      if (boss) { boss.dormant = false; killActor(boss, p); }
      p.x = gate.x; p.y = gate.y + 0.01; for (let i = 0; i < 5 && !Game.over; i++) Main.update(1 / 60);
      const ok = keyOk && gateOk && bossOk && Game.over && gateLocked;
      if (!ok) fail++;
      out.push(`ch${L.n} ${L.name}: key ${key ? (keyOk ? 'reachable' : 'UNREACHABLE') : 'none'}, gate ${gateOk ? 'reachable' : 'UNREACHABLE'}${key ? (gateLocked ? ' (behind lock)' : ' (LOCK BYPASSABLE)') : ''}, boss ${L.boss ? (bossOk ? 'ok' : 'BAD') : '-'}, enemies reachable ${enemiesReach}/${enemies}, secrets reachable ${secOk}/${m.secretsTotal}, completed ${Game.over} → cleared=${Progress.d.campaign.cleared}`);
    }
    out.push('unlocked after campaign: ' + Progress.unlockedList().length + '/30');
    return { out, fail, errors: Main.errors };
  });
  console.log(r.out.join('\n')); console.log('errors', r.errors, errs); await b.close(); process.exit(r.fail || r.errors.length || errs.length ? 1 : 0);
})();
