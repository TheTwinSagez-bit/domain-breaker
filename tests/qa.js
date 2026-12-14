// QA test (v1.2.0 M6): domain clash, victory and defeat screens, achievements & mastery, character select UI, fullscreen,
// Download button. Runs the real game loop in a browser. node tests/qa.js
const { chromium } = require('playwright'); const path = require('path');
const res = []; const ck = (name, ok, info) => { res.push(!!ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, acceptDownloads: true }); const pg = await ctx.newPage();
  const errors = []; pg.on('pageerror', e => errors.push(String(e))); pg.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await pg.goto('file://' + path.join(__dirname, '..', 'index.html')); await pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
  await pg.click('#splash'); await pg.waitForTimeout(300);
  // ---- character select UI ----
  await pg.evaluate(() => Progress.reset());
  await pg.click('text=Training'); await pg.waitForTimeout(300);
  const cs = await pg.evaluate(() => ({ cards: document.querySelectorAll('.ccard').length, locked: document.querySelectorAll('.ccard.locked').length, unlocked: Progress.unlockedList().length }));
  ck('character select lists all 30 sorcerers, locked ones marked', cs.cards === 30 && cs.locked === 30 - cs.unlocked && cs.unlocked > 0, cs);
  const lockedId = await pg.evaluate(() => document.querySelector('.ccard.locked').dataset.id);
  await pg.click('.ccard.locked >> nth=0'); await pg.waitForTimeout(150);
  const fightTxt = await pg.evaluate(() => [...document.querySelectorAll('button')].map(b => b.textContent).find(t => /Fight as/.test(t)) || '');
  ck('a locked sorcerer cannot be picked', !fightTxt.includes(CSS_ESC(lockedId)) && !(await pg.evaluate(() => Game.active)), { lockedId, fightTxt });
  const pick = await pg.evaluate(() => [...document.querySelectorAll('.ccard:not(.locked)')].map(c => c.dataset.id)[1]);
  await pg.click('.ccard[data-id="' + pick + '"]'); await pg.waitForTimeout(150); await pg.click('text=Fight as'); await pg.waitForTimeout(500);
  ck('selecting an unlocked sorcerer starts as that sorcerer', await pg.evaluate(id => Game.active && Game.player.kit.id === id, pick), pick);
  // ---- domain clash ----
  const clash = await pg.evaluate(async () => {
    Modes.start(DuelMode('kusuna', 'normal'), 'jojo', { diff: 'normal' }); const G = Game, p = G.player, o = G.mode.opp;
    p.x = G.map.w / 2 + 0.5; p.y = o.y + 3; p.cd = {}; o.cd = {}; p.en = p.maxEn; o.en = o.maxEn; p.adren = o.adren = 100; p.burnout = o.burnout = 0;
    const r1 = Domains.expand(o); for (let i = 0; i < 5; i++) Main.update(1 / 60); const r2 = Domains.expand(p);
    let seen = false, frames = 0; for (; frames < 60 * 15; frames++) { if (G.clash) seen = true; if (frames % 6 === 0) Input.vpressed.add('domain'); Main.update(1 / 60); Input.endFrame(); if (seen && !G.clash) break; }
    return { r1: !!r1, r2: !!r2, seen, resolved: seen && !G.clash, frames, won: G.run.clashesWon, errors: Main.errors.length };
  });
  ck('two domains in range start a DOMAIN CLASH', clash.seen, clash);
  ck('the clash resolves (mashing the domain key counts)', clash.resolved && clash.errors === 0, clash);
  // ---- victory: Boss Rush with one boss, killed ----
  await pg.evaluate(() => { Progress.reset(); Modes.start(BossRushMode(['railmaw']), 'jojo'); });
  await pg.waitForTimeout(500);
  await pg.evaluate(() => { const B = Game.actors.find(a => a.boss && !a.dead); B.dormant = false; killActor(B, Game.player); });
  await pg.waitForSelector('.panel.results', { timeout: 15000 }).catch(() => { });
  const win = await pg.evaluate(() => ({ win: !!document.querySelector('.panel.results.win'), title: (document.querySelector('.panel.results h2') || {}).textContent, ach: Object.keys(Progress.d.ach), xp: Progress.d.xp, buttons: [...document.querySelectorAll('.panel.results button')].map(b => b.textContent) }));
  ck('victory shows the results screen', win.win, win);
  ck('a win awards XP and achievements', win.xp > 0 && win.ach.length > 0, { xp: win.xp, ach: win.ach });
  await pg.click('.panel.results >> text=Main Menu'); await pg.waitForTimeout(300);
  ck('results → Main Menu returns to the title', await pg.evaluate(() => !!document.querySelector('.tmenu') && !Game.active));
  // ---- defeat: campaign chapter, player killed (Survival deaths are scored runs, shown as results too) ----
  await pg.evaluate(() => { Modes.start(CampaignMode(1), 'jojo', {}); }); await pg.waitForTimeout(400);
  await pg.evaluate(() => { const p = Game.player; const L = addActor(makeCurse('lurker', p.x + 1, p.y, 1)); p.hp = 1; p.data.revived = true; hit(L, p, 999, { unblockable: true }); });
  await pg.waitForSelector('.panel.results', { timeout: 15000 }).catch(() => { });
  const lose = await pg.evaluate(() => ({ lose: !!document.querySelector('.panel.results.lose'), retry: [...document.querySelectorAll('.panel.results button')].some(b => /Retry|Play Again/.test(b.textContent)), deaths: Progress.d.stats.deaths }));
  ck('defeat shows the results screen with Retry', lose.lose && lose.retry && lose.deaths >= 1, lose);
  await pg.click('.panel.results >> text=/Retry|Play Again/'); await pg.waitForTimeout(500);
  ck('Retry starts a fresh run', await pg.evaluate(() => Game.active && !Game.over && Game.player.hp === Game.player.maxHp));
  // ---- mastery ----
  const mast = await pg.evaluate(() => { Progress.reset(); const m0 = Progress.mastery('jojo'), c0 = Progress.cosmetics('jojo').length; Progress.addXP('jojo', 2500); return { m0, m1: Progress.mastery('jojo'), c0, c1: Progress.cosmetics('jojo').length, achCount: ACHIEVEMENTS.length }; });
  ck('mastery rises with XP and unlocks cosmetics', mast.m1 > mast.m0 && mast.c1 > mast.c0, mast);
  // ---- fullscreen (real click) ----
  await pg.evaluate(() => { Game.active = false; Game.over = true; UI.home(); }); await pg.waitForTimeout(300);
  await pg.click('.hostbar >> text=Fullscreen'); await pg.waitForTimeout(400);
  const fs1 = await pg.evaluate(() => !!document.fullscreenElement);
  if (fs1) { await pg.click('.hostbar >> text=Fullscreen'); await pg.waitForTimeout(400); }
  const fs2 = await pg.evaluate(() => !!document.fullscreenElement);
  ck('fullscreen button enters and leaves fullscreen', fs1 && !fs2, { entered: fs1, left: !fs2 });
  // ---- download ----
  await pg.click('text=Download Game'); await pg.waitForTimeout(200);
  const [dl] = await Promise.all([pg.waitForEvent('download', { timeout: 15000 }), pg.click('text=Download DomainBreaker.html')]);
  const bytes = require('fs').statSync(await dl.path()).size; const built = require('fs').statSync(path.join(__dirname, '..', 'dist', 'DomainBreaker.html')).size;
  ck('Download delivers the full offline game', bytes === built, { bytes, built });
  ck('no page or console errors', errors.length === 0 && (await pg.evaluate(() => Main.errors.length)) === 0, errors.slice(0, 5));
  await pg.evaluate(() => Progress.reset());
  const failed = res.filter(x => !x).length; console.log(res.length - failed + '/' + res.length + ' QA checks passed'); await b.close(); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
function CSS_ESC(s) { return s; }
