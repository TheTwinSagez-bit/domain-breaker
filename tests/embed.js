// Hosting/embedding test over HTTP: the game served like GitHub Pages, embedded cross-origin in iframes that mimic
// Google Sites (sandboxed, no pointer lock), a sandbox that blocks storage, and a permissive iframe.
// node tests/embed.js [dir-to-serve]   (default: repo root; CI passes the assembled _site folder)
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain' };
function serve(handler) { return new Promise(r => { const s = http.createServer(handler); s.listen(0, '127.0.0.1', () => r(s)); }); }
(async () => {
  const game = await serve((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  const G = 'http://127.0.0.1:' + game.address().port + '/';
  const hosts = {
    sites: `<iframe id="f" src="${G}" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms allow-downloads" style="width:960px;height:540px;border:0"></iframe>`,
    nostorage: `<iframe id="f" src="${G}" sandbox="allow-scripts allow-popups" style="width:960px;height:540px;border:0"></iframe>`,
    full: `<iframe id="f" src="${G}" allow="fullscreen; pointer-lock; autoplay; gamepad" allowfullscreen style="width:960px;height:540px;border:0"></iframe>`,
  };
  const host = await serve((req, res) => { const k = req.url.slice(1); res.writeHead(hosts[k] ? 200 : 404, { 'Content-Type': 'text/html' }); res.end(hosts[k] ? '<!DOCTYPE html><body style="margin:0;background:#333">' + hosts[k] + '</body>' : ''); });
  const H = 'http://localhost:' + host.address().port + '/'; // different origin from the game
  const b = await chromium.launch(); let fail = 0;
  // 1) standalone over HTTP (what the GitHub Pages URL serves)
  {
    const pg = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    let ext = 0; pg.on('request', r => { if (!r.url().startsWith(G) && !/^(data|blob):/.test(r.url())) ext++; });
    const resp = await pg.goto(G); await pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
    const r = await pg.evaluate(() => ({ embedded: Input.embedded, store: Store.ok, version: VERSION, build: BUILD.commit, chars: CHARACTERS.length, sprites: CHARACTERS.every(c => SPR['ch_' + c.id] && PORTRAIT[c.id]), textures: TEX.length, boot: !!document.querySelector('#boot:not(.done)') }));
    const ok = resp.status() === 200 && !r.embedded && r.store && r.chars === 30 && r.sprites && r.textures > 20 && !r.boot && !errs.length && !ext;
    console.log('standalone', { status: resp.status(), ...r, externalRequests: ext, errs, ok }); if (!ok) fail++; await pg.close();
  }
  for (const k of ['sites', 'nostorage', 'full']) {
    const pg = await b.newPage({ viewport: { width: 1000, height: 600 } }); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(H + k); const fr = () => pg.frames().find(f => f.url().startsWith(G));
    for (let i = 0; i < 100 && !fr(); i++) await pg.waitForTimeout(100);
    const f = fr(); await f.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
    const splashLink = await f.evaluate(() => { const a = document.querySelector('#splash .standalone a'); if (!a) return null; const r = a.getBoundingClientRect(); return { href: a.href, visible: r.width > 100 && r.height > 20 && r.bottom <= innerHeight }; });
    await pg.mouse.click(480, 60); await pg.waitForTimeout(450); // dismiss splash (away from the link) = user gesture inside the frame
    const st = await f.evaluate(() => ({ embedded: Input.embedded, store: Store.ok, audio: !!(Audio.ctx), standaloneLink: (document.querySelector('.hostbar a') || {}).href || null }));
    await f.click('text=Training'); await pg.waitForTimeout(200); await f.click('text=Fight as'); await pg.waitForTimeout(400);
    await pg.mouse.click(480, 270); await pg.waitForTimeout(300); // click into the game (requests pointer lock)
    const a0 = await f.evaluate(() => ({ x: Game.player.x, y: Game.player.y, a: Game.player.a }));
    await pg.keyboard.down('KeyW'); await pg.waitForTimeout(600); await pg.keyboard.up('KeyW');
    for (let i = 0; i < 8; i++) { await pg.mouse.move(480 + i * 25, 270); await pg.waitForTimeout(40); }
    await pg.keyboard.press('KeyQ'); await pg.waitForTimeout(150);
    const a1 = await f.evaluate(() => ({ x: Game.player.x, y: Game.player.y, a: Game.player.a, locked: Input.locked, freeLook: Input.freeLook, q: (Game.player.cd.q || 0) > 0, active: Game.active, paused: Game.paused, errors: Main.errors.length }));
    const moved = Math.hypot(a1.x - a0.x, a1.y - a0.y), turned = Math.abs(a1.a - a0.a) > 0.01;
    // the capture warning (sites) must be dismissible and must not cover the score/timer (top-right) or the HUD bars (bottom)
    const warn = await f.evaluate(() => { const n = document.querySelector('.notice[data-id="lockwarn"]'); if (!n) return null; const r = n.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, W: innerWidth, H: innerHeight }; });
    const warnOk = k !== 'sites' || (warn && warn.right < warn.W * 0.4 && warn.top > 0 && warn.bottom < warn.H * 0.75);
    if (k === 'sites' && warn) { await f.evaluate(() => [...document.querySelectorAll('.notice[data-id="lockwarn"] button')].find(b => /show again/.test(b.textContent)).click()); }
    const dismissed = k !== 'sites' || await f.evaluate(() => !!(Progress.d.dismissed && Progress.d.dismissed.lockwarn));
    const linkOk = splashLink && splashLink.visible && /^http/.test(splashLink.href);
    const ok = linkOk && warnOk && dismissed && st.embedded && moved > 0.2 && a1.q && a1.active && !a1.errors && !errs.length && (k === 'nostorage' ? !st.store : st.store) && (k !== 'sites' || (a1.freeLook && turned)) && !!st.standaloneLink;
    console.log(k, { ...st, splashLink, warn, warnOk, dismissed, moved: +moved.toFixed(2), turned, locked: a1.locked, freeLook: a1.freeLook, castQ: a1.q, paused: a1.paused, errs, ok });
    if (k === 'sites') await pg.screenshot({ path: path.join(process.env.SHOT_DIR || require('os').tmpdir(), 'embed-sites.png') });
    if (!ok) fail++; await pg.close();
  }
  await b.close(); game.close(); host.close(); console.log(fail ? 'EMBED TEST FAILED' : 'EMBED TEST PASSED'); process.exit(fail ? 1 : 0);
})();
