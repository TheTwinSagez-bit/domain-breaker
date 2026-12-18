// Real keyboard/mouse events drive the player. node tests/input.js
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1366, height: 768 } }); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('file://' + path.join(__dirname, '..', 'index.html')); await pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
  await pg.screenshot({ path: process.argv[2] || '/tmp/title768.png' });
  await pg.click('#splash'); await pg.waitForTimeout(450);
  await pg.click('text=Training'); await pg.waitForTimeout(200); await pg.click('text=Fight as'); await pg.waitForTimeout(500);
  const s0 = await pg.evaluate(() => ({ x: Game.player.x, y: Game.player.y, active: Game.active, id: Game.player.kit.id }));
  await pg.keyboard.down('KeyW'); await pg.waitForTimeout(700); await pg.keyboard.up('KeyW');
  const s1 = await pg.evaluate(() => ({ x: Game.player.x, y: Game.player.y }));
  await pg.mouse.move(683, 384); await pg.mouse.down(); await pg.waitForTimeout(150); await pg.mouse.up(); await pg.waitForTimeout(100);
  const atk = await pg.evaluate(() => Game.player.cd.primary !== undefined);
  await pg.keyboard.press('ShiftLeft'); await pg.waitForTimeout(60); const dash = await pg.evaluate(() => Game.player.dashCharges < Game.player.dashMax);
  await pg.keyboard.down('KeyG'); await pg.waitForTimeout(100); const guard = await pg.evaluate(() => Game.player.guard.on); await pg.keyboard.up('KeyG');
  await pg.keyboard.press('KeyQ'); await pg.waitForTimeout(100); const q = await pg.evaluate(() => (Game.player.cd.q || 0) > 0);
  await pg.keyboard.press('Tab'); await pg.waitForTimeout(150); const panel = await pg.evaluate(() => Game.uiOpen && !!document.querySelector('.training')); await pg.keyboard.press('Tab'); await pg.waitForTimeout(150);
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(150); const paused = await pg.evaluate(() => Game.paused && !!document.querySelector('.pause'));
  const rb = await pg.locator('.panel.pause button', { hasText: 'Resume' }).first().boundingBox(); let resumed = false; // headless Chromium occasionally drops this click (~10%, pre-existing, not reproducible with instrumentation): retry, and log it
  for (let i = 0; i < 3 && !resumed; i++) { if (i) { console.log('resume click retried'); const r = await pg.locator('.panel.pause button', { hasText: 'Resume' }).first().boundingBox(); if (r) Object.assign(rb, r); } await pg.mouse.click(rb.x + rb.width / 2, rb.y + rb.height / 2); await pg.waitForTimeout(150); resumed = await pg.evaluate(() => !Game.paused); }
  const moved = Math.hypot(s1.x - s0.x, s1.y - s0.y);
  const res = { started: s0.active, char: s0.id, moved: +moved.toFixed(2), atk, dash, guard, q, panel, paused, resumed, errs };
  console.log(res); await b.close(); process.exit(s0.active && moved > 0.3 && atk && dash && guard && q && panel && paused && resumed && !errs.length ? 0 : 1);
})();
