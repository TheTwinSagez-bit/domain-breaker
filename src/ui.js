// ===== ui.js — DOM menus: title, character select, modes, settings, records, pause, results, training panel, download =====
const SLOT_ACTION = { primary: 'primary', secondary: 'secondary', q: 'q', e: 'e', r: 'r', g: 'guard', f: 'domain' };
const SLOT_LABEL = { primary: 'Primary', secondary: 'Secondary', q: 'Special 1', e: 'Special 2', r: 'Utility', g: 'Defense', f: 'Domain' };
const UI = {
  root: null, screen: null, stack: [], demoT: 0, toastEl: null, sel: null, pending: null,
  init() {
    const stage = el('div', { id: 'stage' }, el('canvas', { id: 'view' }), el('canvas', { id: 'hud' }));
    this.root = el('div', { id: 'ui' }); this.toastEl = el('div', { id: 'toasts' });
    document.body.append(stage, this.root, this.toastEl);
    Render.init(document.getElementById('view')); HUD.init(document.getElementById('hud')); Input.init(stage);
    const resume = () => { Audio.init(); Audio.resume(); };
    window.addEventListener('pointerdown', resume); window.addEventListener('keydown', resume);
    this.root.addEventListener('click', e => { if (e.target.closest('button')) { Audio.init(); Audio.play('menu', 1, 0.5); } });
    window.addEventListener('keydown', e => { if (e.code === 'Escape' && !e.dbRebind && (!Game.active || Game.paused) && this.stack.length > 1 && !Input.rebinding) this.back(); });
    this.title();
    this.splash();
    this.flushToasts();
  },
  // ------------------------------------------------------------------ hosting / embedding helpers
  standaloneUrl() { const h = location.href.split('#')[0]; return /^https?:/.test(location.protocol) && !/googleusercontent|about:|blob:/.test(h) ? h : CANONICAL_URL; },
  // dismissible notice (warnings that are not essential): ✕ closes it, "Don't show again" remembers that in the save
  notice(id, text, col, t = 9) {
    const dis = Progress.d && (Progress.d.dismissed || (Progress.d.dismissed = {})); if (dis && dis[id]) return null;
    if (document.querySelector('.notice[data-id="' + id + '"]')) return null;
    const close = () => { d.classList.add('out'); setTimeout(() => d.remove(), 400); };
    const d = el('div', { class: 'toast notice', 'data-id': id, style: 'border-color:' + col + ';color:' + col }, el('div', {}, text),
      el('div', { class: 'nrow' }, this.btn('Don\u2019t show again', () => { if (dis) { dis[id] = 1; Progress.save(); } close(); }, 'small'), this.btn('✕', close, 'small nclose')));
    this.toastEl.append(d); if (t) setTimeout(close, t * 1000); return d;
  },
  splash() {
    const sp = el('div', { id: 'splash' },
      el('div', { class: 'spin' }, Touch.coarse() ? 'TAP TO START' : 'CLICK OR PRESS ANY KEY TO START'),
      el('div', { class: 'small' }, (Touch.coarse() ? 'Touch controls ready · keyboard & mouse also supported · v' : 'Best with keyboard & mouse · touch supported · v') + VERSION + (BUILD.commit !== 'dev' ? ' (' + BUILD.commit + ')' : '')),
      Input.embedded ? this.standaloneBox() : '');
    const go = e => {
      if (e && e.type === 'keydown' && (e.ctrlKey || e.metaKey || e.altKey)) return;
      window.removeEventListener('keydown', go, true); sp.removeEventListener('pointerdown', onDown);
      Audio.init(); Audio.resume(); try { window.focus(); } catch (er) { } Music.play('menu');
      sp.classList.add('out'); document.body.classList.remove('presplash'); setTimeout(() => sp.remove(), 400);
      if (Store.corrupt) this.notice('corrupt', 'Your saved progress could not be read, so a fresh profile was started. The unreadable data was kept in this browser (storage key "' + Store.corrupt + '") for recovery.', '#fb4', 15);
      if (!Store.ok) this.notice('storage', 'Saving is blocked on this page — progress lasts this session only. Use "Open full game ↗" to keep progress.', '#fb4', 12);
      if (e) { e.preventDefault(); e.stopPropagation(); }
    };
    // the splash stops catching the pointer as soon as it is pressed, so the click that ends the same tap / mouse click would
    // land on the title button underneath (it opened a random menu): swallow that one click
    // (some browsers send no click for it: a new press, or 400 ms after the release, also ends the guard so a real tap is never
    // eaten; timed from the release so a long press is still covered, with a 10 s cap if no release ever arrives)
    const unguard = () => { window.removeEventListener('click', swallow, true); window.removeEventListener('pointerdown', unguard, true); window.removeEventListener('pointerup', onUp, true); };
    const swallow = ev => { ev.preventDefault(); ev.stopPropagation(); unguard(); };
    const onUp = () => { window.removeEventListener('pointerup', onUp, true); setTimeout(unguard, 400); };
    const onDown = e => { if (e.target.closest && e.target.closest('.standalone, .standalone-link')) return; window.addEventListener('click', swallow, true); window.addEventListener('pointerup', onUp, true); setTimeout(() => window.addEventListener('pointerdown', unguard, true), 0); setTimeout(unguard, 10000); go(e); };
    sp.addEventListener('pointerdown', onDown); window.addEventListener('keydown', go, true);
    document.body.classList.add('presplash'); document.body.append(sp);
  },
  fullscreen() {
    const d = document;
    if (d.fullscreenElement) { d.exitFullscreen && d.exitFullscreen(); return; }
    const r = d.documentElement.requestFullscreen ? d.documentElement.requestFullscreen() : null;
    const fail = () => this.toastNow(Input.embedded ? 'Fullscreen is blocked by the host page — use "Open full game ↗".' : 'Fullscreen is not available here.', '#fb4');
    if (r && r.catch) r.catch(fail); else if (!r) fail();
  },
  hostBar() {
    const row = el('div', { class: 'row hostbar' }, this.btn('⛶ Fullscreen', () => this.fullscreen(), 'small'));
    if (Input.embedded) row.append(el('a', { class: 'btn small primary standalone-link', href: this.standaloneUrl(), target: '_blank', rel: 'noopener' }, 'Open full game in a new tab ↗'));
    return row;
  },
  // prominent standalone link for embedded play (Google Sites etc.): button + the plain address in case pop-ups are blocked
  standaloneBox() {
    const u = this.standaloneUrl();
    return el('div', { class: 'standalone' }, el('a', { class: 'btn primary', href: u, target: '_blank', rel: 'noopener' }, '▶ Open full game in a new tab ↗'),
      el('div', { class: 'small' }, 'Best controls & saving · ' + u.replace(/^https?:\/\//, '')));
  },
  lockBlocked() {
    this.notice('lockwarn', 'This page blocks mouse capture: move the mouse to look (screen edges keep turning) or use ←/→. For full mouse control use "Open full game ↗".', '#fb4', 10);
    const h = document.getElementById('clickhint'); if (h) h.textContent = 'Move the mouse to look (screen edges keep turning) · ←/→ also turn · ESC to pause';
  },
  // ------------------------------------------------------------------ helpers
  show(build, push = true) { Pad.rebinding = null; Input.rebinding = null; /* leaving or redrawing a screen cancels a pending key / controller rebind */ if (push) this.stack.push(build); else this.stack[this.stack.length - 1] = build; this.root.innerHTML = ''; this.root.className = 'menu'; const s = build(); this.root.append(s); this.root.scrollTop = 0; },
  back() { if (this.stack.length > 1) { this.stack.pop(); this.show(this.stack[this.stack.length - 1], false); } else this.title(); },
  home() { this.stack = []; this.title(); },
  btn(label, fn, cls = '', attrs = {}) { const b = el('button', Object.assign({ class: 'btn ' + cls }, attrs), label); b.onclick = fn; return b; },
  panel(title, ...kids) { return el('div', { class: 'panel' }, el('div', { class: 'phead' }, this.btn('◀ Back', () => this.back(), 'small'), el('h2', {}, title)), ...kids); },
  portrait(id, cls = '') { const c = PORTRAIT[id]; const img = el('img', { class: 'portrait ' + cls, alt: CHAR[id].name }); img.src = c.toDataURL(); return img; },
  stars(n, max = 5) { return '★'.repeat(n) + '☆'.repeat(max - n); },
  tick(dt) {
    const G = Game;
    if (G.demo && G.player) { this.demoT += dt; const p = G.player; p.a += dt * 0.12; const r = 3.5; p.x = G.map.w / 2 + Math.cos(this.demoT * 0.1) * r; p.y = G.map.h / 2 + Math.sin(this.demoT * 0.1) * r; G.time += dt;
      if (chance(dt * 3)) fxTrail(p.x + rand(-6, 6), p.y + rand(-6, 6), rand(0, 1), choice(['#a6f', '#f44', '#6cf']), { vz: 0.6, life: 1.5 });
      updateParticles(dt); }
  },
  // ------------------------------------------------------------------ title
  demo() {
    const themes = ['temple', 'city', 'volcano', 'forest', 'arena', 'subway'];
    const m = genArena(choice(themes), randi(1, 9999), 24, { noHazard: false }); resetWorld(m);
    for (let i = 0; i < 6; i++) { const sp = openSpot(m, null); addActor(makeCurse(choice(['lurker', 'brute', 'hexer', 'spitter', 'brood']), sp.x, sp.y, 1)); }
    const p = baseActor({ kind: 'sorc', x: m.w / 2, y: m.h / 2, a: 0, kit: CHAR.juyi, team: 0 }); p.bobT = 0; p.bobAmp = 0; p.ghostHp = 100;
    Game.player = p; Game.demo = true; Game.active = false; Game.over = false; rebuildGrid();
  },
  title() {
    Game.active = false; Game.paused = false; Game.uiOpen = false; this.demo(); Music.play('menu'); Input.unlock();
    this.stack = [];
    this.show(() => {
      const lvl = Progress.level();
      const nextCh = Math.min(10, Progress.d.campaign.cleared + 1);
      const wrap = el('div', { class: 'title' },
        el('div', { class: 'logo' }, el('span', { class: 'l1' }, 'DOMAIN'), el('span', { class: 'l2' }, 'BREAKER')),
        el('div', { class: 'tag' }, 'Retro first-person sorcery combat'),
        el('div', { class: 'tmenu' },
          this.btn('▶ PLAY', () => this.playQuick(), 'big primary'),
          this.btn('Campaign', () => this.campaignMenu()),
          this.btn('Endless Survival', () => this.survivalMenu()),
          this.btn('Boss Rush', () => this.bossRushMenu()),
          this.btn('Sorcerer Duel', () => this.duelMenu()),
          this.btn('Training', () => this.charSelect({ mode: 'Training', go: id => Modes.start(TrainingMode(), id) })),
          this.btn('Character Collection', () => this.collection()),
          this.btn('Records & Achievements', () => this.records()),
          this.btn('Settings', () => this.settings()),
          this.btn('How to Play', () => this.howTo()),
          this.btn('Download Game', () => this.downloadScreen()),
          this.btn('Credits', () => this.credits()),
        ),
        el('div', { class: 'tfoot' },
          el('span', {}, 'Account Lv ' + lvl), el('div', { class: 'xpbar' }, el('div', { style: 'width:' + Math.round(Progress.levelProgress() * 100) + '%' })),
          el('span', {}, Progress.unlockedList().length + '/30 sorcerers'), el('span', {}, 'Next: Chapter ' + nextCh), el('span', { class: 'ver', title: 'Build ' + BUILD.commit + (BUILD.date ? ' · ' + BUILD.date : '') }, 'v' + VERSION + (BUILD.commit !== 'dev' ? ' · ' + BUILD.commit : ''))),
        this.hostBar(),
      );
      return wrap;
    }, true);
    this.root.className = 'menu titlebg';
  },
  playQuick() {
    const d = Progress.d; const ch = Math.min(10, d.campaign.cleared + 1); const last = Progress.isUnlocked(d.last.char) ? d.last.char : 'juyi';
    this.chapterIntro(ch, last);
  },
  // ------------------------------------------------------------------ character select / collection
  charSelect(o) {
    // o: { mode, go(id), extra(node) }
    this.show(() => {
      let cur = Progress.isUnlocked(Progress.d.last.char) ? Progress.d.last.char : 'juyi';
      const detail = el('div', { class: 'cdetail' }); const grid = el('div', { class: 'cgrid' });
      const confirm = this.btn('', () => { if (!Progress.isUnlocked(cur)) return; Progress.d.last.char = cur; Progress.save(); o.go(cur); }, 'big primary');
      const pick = id => { cur = id; for (const c of grid.children) c.classList.toggle('sel', c.dataset.id === id); detail.innerHTML = ''; detail.append(this.charInfo(id, !!o.collection)); const u = Progress.isUnlocked(id); confirm.disabled = !u; confirm.textContent = u ? (o.collection ? 'Try in Training' : 'Fight as ' + CHAR[id].name) : '🔒 Locked'; };
      for (const ch of CHARACTERS) {
        const u = Progress.isUnlocked(ch.id); const card = el('div', { class: 'ccard' + (u ? '' : ' locked'), 'data-id': ch.id, title: ch.name }, this.portrait(ch.id), el('div', { class: 'cname' }, u ? ch.name : '???'), Progress.mastery(ch.id) ? el('div', { class: 'cm' }, 'M' + Progress.mastery(ch.id)) : '');
        card.onclick = () => { pick(ch.id); Audio.play('select', 1, 0.4); }; card.ondblclick = () => { if (Progress.isUnlocked(ch.id)) confirm.click(); };
        grid.append(card);
      }
      const p = this.panel(o.collection ? 'Character Collection' : 'Choose Your Sorcerer — ' + o.mode, el('div', { class: 'csel' }, grid, el('div', { class: 'cside' }, detail, o.extra ? o.extra() : '', el('div', { class: 'row' }, confirm))));
      setTimeout(() => pick(cur), 0); return p;
    });
  },
  collection() { this.charSelect({ collection: true, mode: 'Collection', go: id => Modes.start(TrainingMode(), id) }); },
  charInfo(id, full) {
    const c = CHAR[id], u = Progress.isUnlocked(id), M = Progress.mastery(id); const ms = Progress.d.mastery[id] || {};
    const S = c.stats; const statRow = (n, v, max) => el('div', { class: 'stat' }, el('span', {}, n), el('div', { class: 'sbar' }, el('div', { style: 'width:' + clamp(v / max * 100, 4, 100) + '%' })));
    const abil = el('div', { class: 'abil' });
    for (const s of ['primary', 'secondary', 'q', 'e', 'r', 'g']) { const ab = c[s]; if (!ab) continue; abil.append(el('div', { class: 'ab' }, el('b', {}, '[' + keyName(Settings.s.keys[SLOT_ACTION[s]][0]) + '] ' + ab.name), el('span', { class: 'abm' }, SLOT_LABEL[s] + (ab.cost ? ' · ' + ab.cost + ' CE' : '') + (ab.cd > 1 ? ' · ' + ab.cd + 's' : '')), el('div', {}, ab.desc))); }
    const D = c.domain;
    const cos = el('div', { class: 'row cos' });
    if (u) for (const k of Progress.cosmetics(id)) { const b = this.btn(k.name, () => { Progress.d.cosmetic[id] = k.i; Progress.save(); for (const x of cos.children) x.classList.remove('on'); b.classList.add('on'); }, 'small' + ((Progress.d.cosmetic[id] || 0) === k.i ? ' on' : '')); cos.append(b); }
    return el('div', {},
      el('div', { class: 'chead' }, this.portrait(id, 'big' + (u ? '' : ' dim')), el('div', {}, el('h3', {}, c.name), el('div', { class: 'ctitle' }, c.title + ' — ' + c.role), el('div', { class: 'diff' }, 'Difficulty ' + this.stars(c.diff)), el('div', { class: 'mast' }, 'Mastery ' + M + '/5  ·  ' + (ms.kills || 0) + ' kills  ·  ' + (ms.wins || 0) + ' wins'),
        u ? '' : el('div', { class: 'lock' }, '🔒 ' + Progress.unlockText(id)))),
      el('p', {}, c.desc), full ? el('p', { class: 'lore' }, c.lore) : '',
      el('div', { class: 'stats' }, statRow('Health', S.hp, 200), statRow('Energy', S.en || 0, 200), statRow('Regen', S.regen || 0, 20), statRow('Speed', (S.speed || 1) * 100, 130), statRow('Armour', (S.armor || 0) * 100, 30), statRow('Crit', (S.crit || 0.05) * 100, 20)),
      el('div', { class: 'sw' }, el('div', { class: 'good' }, el('b', {}, 'Strengths'), ...c.strengths.map(x => el('div', {}, '+ ' + x))), el('div', { class: 'bad' }, el('b', {}, 'Weaknesses'), ...c.weaknesses.map(x => el('div', {}, '− ' + x)))),
      abil,
      el('div', { class: 'ab passive' }, el('b', {}, 'Passive: ' + c.passive.name), el('div', {}, c.passive.desc)),
      el('div', { class: 'ab dom', style: 'border-color:' + D.color }, el('b', { style: 'color:' + D.color }, '[' + keyName(Settings.s.keys.domain[0]) + '] ' + (D.type === 'transform' ? 'Ultimate: ' : D.type === 'open' ? 'Open Domain: ' : 'Domain Expansion: ') + D.name),
        el('span', { class: 'abm' }, (D.adren ? 'Needs 100 adrenaline' : D.cost + ' CE') + ' · ' + D.dur + 's · cooldown ' + D.cd + 's' + (D.strength ? ' · strength ' + D.strength : '')), el('div', {}, D.desc), el('div', { class: 'mech' }, D.mech || '')),
      u && Progress.cosmetics(id).length > 1 ? el('div', {}, el('b', {}, 'Palette'), cos) : (u ? el('div', { class: 'hint' }, 'Reach mastery 2 / 3 / 5 to unlock alternate palettes.') : ''),
    );
  },
  diffPicker(onChange) {
    const row = el('div', { class: 'row diffs' }, el('b', {}, 'Difficulty: '));
    for (const k in DIFFICULTY) { const ok = Progress.diffUnlocked(k); const b = this.btn(DIFFICULTY[k].name + (ok ? '' : ' 🔒'), () => { if (!ok) return; Settings.s.difficulty = k; this.saveSettings(); for (const x of row.querySelectorAll('button')) x.classList.remove('on'); b.classList.add('on'); onChange && onChange(k); }, 'small' + (Settings.s.difficulty === k ? ' on' : ''), ok ? {} : { title: k === 'hard' ? 'Clear Campaign Chapter 5 to unlock' : 'Clear the Campaign to unlock', disabled: true }); row.append(b); }
    return row;
  },
  // ------------------------------------------------------------------ campaign
  campaignMenu() {
    this.show(() => {
      const d = Progress.d.campaign; const list = el('div', { class: 'chapters' });
      for (const L of CAMPAIGN) {
        const open = L.n <= d.cleared + 1; const best = d.best[L.n];
        const card = el('div', { class: 'chap' + (open ? '' : ' locked') + (L.n <= d.cleared ? ' done' : '') },
          el('div', { class: 'cn' }, String(L.n)), el('div', {}, el('b', {}, L.name), el('div', { class: 'small' }, THEMES[L.theme].name + (L.boss ? ' · BOSS: ' + ENEMIES[L.boss].name : '') + (L.elites ? ' · Rogue sorcerer' : '')),
            best ? el('div', { class: 'small gold' }, 'Best ' + best.score + ' · ' + fmtTime(best.time) + ' · ' + CHAR[best.char].name + ' (' + best.diff + ')') : ''),
          open ? this.btn(L.n <= d.cleared ? 'Replay' : 'Start', () => this.charSelect({ mode: 'Chapter ' + L.n, go: id => this.chapterIntro(L.n, id) }), 'small') : el('span', { class: 'small' }, '🔒'));
        list.append(card);
      }
      return this.panel('Campaign', el('p', {}, 'Ten interconnected chapters lead from a haunted subway to the Throne of the Severed. Clearing chapters unlocks new sorcerers, harder difficulties and Boss Rush records.'), this.diffPicker(), list);
    });
  },
  startCampaign(n, id) { Modes.start(CampaignMode(n), id || Progress.d.last.char); },
  chapterIntro(n, id) {
    id = id || (Progress.isUnlocked(Progress.d.last.char) ? Progress.d.last.char : 'juyi'); const L = CAMPAIGN[n - 1];
    if (Game.active) Game.active = false; this.stack = this.stack.length ? this.stack : [() => el('div')];
    this.show(() => el('div', { class: 'panel story' }, el('div', { class: 'small gold' }, 'CHAPTER ' + n + ' / 10'), el('h2', {}, L.name), el('div', { class: 'small' }, THEMES[L.theme].name + ' · ' + DIFFICULTY[Settings.s.difficulty].name),
      el('p', { class: 'storytext' }, L.story), el('p', { class: 'hint' }, L.tip), el('div', { class: 'chead' }, this.portrait(id), el('div', {}, el('b', {}, CHAR[id].name), el('div', { class: 'small' }, CHAR[id].title))),
      el('div', { class: 'row' }, this.btn('Begin', () => this.startCampaign(n, id), 'big primary'), this.btn('Change sorcerer', () => this.charSelect({ mode: 'Chapter ' + n, go: nid => this.chapterIntro(n, nid) })), this.btn('Main menu', () => this.home()))));
  },
  // ------------------------------------------------------------------ survival
  survivalMenu() {
    this.show(() => {
      let theme = null; const themes = ['subway', 'city', 'temple', 'forest', 'volcano', 'arena'];
      const tr = el('div', { class: 'row' }, el('b', {}, 'Arena: '));
      const mk = (k, label) => { const b = this.btn(label, () => { theme = k; for (const x of tr.querySelectorAll('button')) x.classList.remove('on'); b.classList.add('on'); }, 'small' + (k === null ? ' on' : '')); tr.append(b); };
      mk(null, 'Random'); for (const t of themes) mk(t, THEMES[t].name);
      return this.panel('Endless Survival', el('p', {}, 'Hold out against escalating waves. Every 5th wave brings a boss; rogue sorcerers appear later. Between waves pick one of three upgrades. Reach wave 10 to unlock Hikaro.'),
        el('div', { class: 'small gold' }, 'Best wave: ' + Progress.d.bestWave), this.scoreTable('survival'), this.diffPicker(), tr,
        el('div', { class: 'row' }, this.btn('Choose sorcerer ▶', () => this.charSelect({ mode: 'Survival', go: id => Modes.start(SurvivalMode(), id, { theme }) }), 'big primary')));
    });
  },
  startSurvival(id) { Modes.start(SurvivalMode(), id); },
  upgradePick(mode) {
    const G = Game; G.uiOpen = true; Input.unlock();
    const opts = []; const pool = UPGRADES.slice(); while (opts.length < 3 && pool.length) opts.push(pool.splice(randi(0, pool.length - 1), 1)[0]);
    const box = el('div', { class: 'overlay' }, el('div', { class: 'panel upg' }, el('h2', {}, 'WAVE ' + mode.wave + ' CLEARED'), el('p', {}, 'Choose an upgrade'),
      el('div', { class: 'row cards' }, ...opts.map((u, i) => { const b = this.btn('', () => { box.remove(); G.uiOpen = false; mode.applyUpgrade(u); Input.lock(); }, 'card'); b.append(el('b', {}, (i + 1) + '. ' + u.name), el('div', {}, u.desc), el('div', { class: 'small' }, 'Taken ×' + (mode.ups[u.id] || 0))); return b; })),
      el('p', { class: 'hint' }, 'Press 1, 2 or 3 — or click')));
    const key = e => { const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code); if (i >= 0 && box.isConnected) { window.removeEventListener('keydown', key); box.querySelectorAll('.card')[i].click(); } };
    window.addEventListener('keydown', key);
    this.root.className = 'ingame'; this.root.append(box);
  },
  scoreTable(mode) {
    const L = Progress.d.scores[mode] || []; if (!L.length) return el('div', { class: 'small' }, 'No records yet.');
    return el('table', { class: 'scores' }, el('tr', {}, el('th', {}, '#'), el('th', {}, 'Score'), el('th', {}, mode === 'survival' ? 'Wave' : mode === 'duel' ? 'Opponent' : 'Time'), el('th', {}, 'Sorcerer')),
      ...L.slice(0, 5).map((r, i) => el('tr', {}, el('td', {}, String(i + 1)), el('td', {}, String(r.score)), el('td', {}, mode === 'survival' ? String(r.wave) : mode === 'duel' ? (CHAR[r.opp] ? CHAR[r.opp].name + ' (' + r.diff + ')' : '') : fmtTime(r.time || 0)), el('td', {}, CHAR[r.char] ? CHAR[r.char].name : r.char))));
  },
  // ------------------------------------------------------------------ boss rush
  bossRushMenu() {
    this.show(() => {
      const list = el('div', { class: 'chapters' });
      BOSS_LIST.forEach((k, i) => { const E = ENEMIES[k]; list.append(el('div', { class: 'chap' }, el('div', { class: 'cn' }, String(i + 1)), el('div', {}, el('b', {}, E.name), el('div', { class: 'small' }, E.title + (E.domain ? ' · Domain: ' + E.domain.name : ''))),
        this.btn('Fight', () => this.charSelect({ mode: 'Boss Rush', go: id => Modes.start(BossRushMode([k]), id) }), 'small'))); });
      return this.panel('Boss Rush', el('p', {}, 'Fight any boss individually, or take on the Gauntlet: all five back-to-back with 50% recovery between fights.'), this.scoreTable('bossrush'), this.diffPicker(),
        el('div', { class: 'row' }, this.btn('⚔ GAUNTLET — all 5 bosses', () => this.charSelect({ mode: 'Gauntlet', go: id => Modes.start(BossRushMode(BOSS_LIST.slice()), id) }), 'big primary')), list);
    });
  },
  startBossRush(list, id) { Modes.start(BossRushMode(list), id); },
  // ------------------------------------------------------------------ duel
  duelMenu() {
    this.show(() => {
      let opp = 'yuto', diff = 'normal'; const grid = el('div', { class: 'cgrid small' }); const info = el('div', { class: 'oppinfo' });
      const setOpp = id => { opp = id; for (const c of grid.children) c.classList.toggle('sel', c.dataset.id === id); info.innerHTML = ''; info.append(el('b', {}, 'Opponent: ' + CHAR[id].name), el('div', { class: 'small' }, CHAR[id].title + ' — ' + CHAR[id].role), el('div', { class: 'small' }, (CHAR[id].unlock.type === 'duel' ? (Progress.d.duelWins[id] ? '✔ Defeated — unlocked' : 'Defeat to unlock ' + CHAR[id].name) : Progress.d.duelWins[id] ? '✔ Defeated' : ''))); };
      for (const ch of CHARACTERS) { const c = el('div', { class: 'ccard', 'data-id': ch.id, title: ch.name }, this.portrait(ch.id), el('div', { class: 'cname' }, ch.name)); c.onclick = () => setOpp(ch.id); grid.append(c); }
      const dr = el('div', { class: 'row' }, el('b', {}, 'AI: '));
      for (const k of ['easy', 'normal', 'hard', 'master']) { const b = this.btn(k[0].toUpperCase() + k.slice(1), () => { diff = k; for (const x of dr.querySelectorAll('button')) x.classList.remove('on'); b.classList.add('on'); }, 'small' + (k === diff ? ' on' : '')); dr.append(b); }
      setTimeout(() => setOpp(opp), 0);
      return this.panel('Sorcerer Duel', el('p', {}, 'Best-of-three against an AI sorcerer who guards, parries, dodges, uses every technique and expands their domain — clash with yours! Beating a locked sorcerer unlocks them.'),
        grid, info, dr, el('div', { class: 'row' }, this.btn('Choose your sorcerer ▶', () => this.charSelect({ mode: 'Duel', go: id => Modes.start(DuelMode(opp, diff), id, { diff: 'normal' }) }), 'big primary')), this.scoreTable('duel'));
    });
  },
  startDuel(id, opp, diff) { Modes.start(DuelMode(opp, diff), id, { diff: 'normal' }); },
  // ------------------------------------------------------------------ in-game transitions
  enterGame() {
    Game.demo = false; this.stack = []; this.root.innerHTML = ''; this.root.className = 'ingame'; Pad.rebinding = null; Input.rebinding = null;
    this.root.append(el('div', { class: 'clickhint', id: 'clickhint' }, Touch.active() ? 'Left thumb: move  ·  drag on the right: look  ·  II pauses' : Pad.active ? 'Left stick: move  ·  right stick: look  ·  MENU pauses' : Input.freeLook ? 'Move the mouse to look (screen edges keep turning) · ←/→ also turn · ESC to pause' : 'Click to capture the mouse  ·  ESC to pause'));
    Input.lock();
  },
  showPause() {
    const G = Game, p = G.player; this.root.className = 'menu dim';
    const moves = el('div', { class: 'abil compact' }); for (const s of ['primary', 'secondary', 'q', 'e', 'r', 'g', 'f']) { const ab = s === 'f' ? p.kit.domain : p.kit[s]; if (ab) moves.append(el('div', { class: 'ab' }, el('b', {}, '[' + keyName(Settings.s.keys[SLOT_ACTION[s]][0]) + '] ' + ab.name), el('div', {}, ab.desc))); }
    const doQuit = () => { G.active = false; G.over = true; G.paused = false; Music.override = null; this.home(); };
    // confirmation: Cancel (or Esc) returns to this pause menu with the run untouched
    const confirmBox = (title, text, yes, act) => this.show(() => el('div', { class: 'panel pause confirm' }, el('h2', {}, title), el('p', {}, text),
      el('div', { class: 'row' }, this.btn('Cancel — keep playing', () => this.back(), 'big primary'), this.btn(yes, act, 'big danger'))));
    const quitTo = () => confirmBox('Quit this run?', 'Your progress in this run will be lost. Unlocks, achievements and records already earned are kept.', 'Quit to Menu', doQuit);
    const restart = () => { G.paused = false; const m = G.mode; const id = p.kit.id; G.active = false; G.over = true;
      if (m.id === 'campaign') this.startCampaign(m.chapter, id); else if (m.id === 'survival') Modes.start(SurvivalMode(), id, m.opts); else if (m.id === 'bossrush') Modes.start(BossRushMode(m.list), id); else if (m.id === 'duel') Modes.start(DuelMode(m.oppId, m.aiDiff), id, { diff: 'normal' }); else Modes.start(TrainingMode(), id); };
    this.stack = [() => el('div', { class: 'panel pause' }, el('h2', {}, 'PAUSED'), el('div', { class: 'small' }, (G.mode.id === 'campaign' ? 'Chapter ' + G.mode.chapter + ': ' + G.mode.L.name : G.mode.id.toUpperCase()) + ' · ' + p.kit.name + ' · ' + fmtTime(G.run.time)), this.perfLine(),
      el('div', { class: 'col' }, this.btn('Resume', () => G.pause(false), 'big primary'), this.btn('Restart', () => confirmBox('Restart this run?', 'The current run starts over from the beginning.', 'Restart', restart)), this.btn('Settings', () => this.settings()), this.btn('How to Play', () => this.howTo()), this.btn('Quit to Menu', quitTo), this.hostBar()),
      el('h3', {}, 'Moveset — ' + p.kit.name), moves)];
    this.show(this.stack[0], false);
  },
  /* the run's frame-rate summary, shown with diagnostics on (Settings → Show FPS / diagnostics) for test reports */
  perfLine() {
    const s = Settings.s.showFps && Main.perfSummary(); if (!s) return '';
    return el('div', { class: 'small perfline' }, 'Performance: ' + s.avgFps.toFixed(0) + ' FPS average · 1% low ' + s.lowFps.toFixed(0) + ' · longest frame ' + Math.round(s.maxMs) + ' ms · ' + s.slow + ' frames over 50 ms · ' + Settings.s.preset + ' ' + Render.W + 'x' + Render.H + ' · v' + VERSION + ' ' + BUILD.commit);
  },
  hidePause() { Pad.rebinding = null; Input.rebinding = null; this.stack = []; this.root.innerHTML = ''; this.root.className = 'ingame'; },
  results(r) {
    Input.unlock(); this.root.className = 'menu dim'; this.stack = [];
    const p = Game.player;
    const row = (k, v) => el('tr', {}, el('td', {}, k), el('td', {}, String(v)));
    this.show(() => el('div', { class: 'panel results ' + (r.survival ? 'scored' : r.win ? 'win' : 'lose') }, el('h2', {}, r.title), el('div', { class: 'small' }, r.sub || ''),
      el('table', { class: 'res' }, row('Score', r.score), row('Time', fmtTime(r.time)), row('Kills', r.kills), row('Damage dealt', Math.round(r.dmg)), row('Max combo', r.maxCombo), row('Rift Flashes', r.rifts), row('Domains expanded', r.domains), row('Clashes won', r.clashes), row('Secrets', r.secrets), row('XP earned', '+' + r.xp)),
      el('div', { class: 'small' }, p.kit.name + ' mastery ' + Progress.mastery(p.kit.id) + '/5 · Account level ' + Progress.level()), this.perfLine(),
      r.final ? el('p', { class: 'storytext' }, 'The Sovereign falls, and with it the boundary heals. The city wakes to an ordinary morning, never knowing how close it came. Your name is spoken quietly among sorcerers now. Try a harder difficulty — or master another fighter.') : '',
      el('div', { class: 'row' }, r.next ? this.btn('Next Chapter ▶', () => r.next(), 'big primary') : '', r.retry ? this.btn(r.win || r.survival ? 'Play Again' : 'Retry', () => r.retry(), r.next ? '' : 'big primary') : '', this.btn('Main Menu', () => this.home()))));
  },
  // ------------------------------------------------------------------ training panel
  trainingPanel() {
    const G = Game; if (G.uiOpen || G.paused || !G.active || G.over) return; /* only over live play: opened from the pause menu it was left behind */ G.uiOpen = true; Input.unlock();
    const T = G.training; const p = G.player; const m = G.map;
    const close = () => { box.remove(); G.uiOpen = false; Input.endFrame(); Input.lock(); window.removeEventListener('keydown', kh); }; // endFrame: the Tab/Esc that closed the panel must not reopen it (or pause) next frame
    // a panel removed by a screen change (Quit, a new run) must not close a later panel when its key handler fires: drop the handler
    const kh = e => { if (!box.isConnected) { window.removeEventListener('keydown', kh); return; } if (e.code === 'Tab' || e.code === 'Escape') { e.preventDefault(); close(); } };
    setTimeout(() => window.addEventListener('keydown', kh), 0);
    const tog = (k, label) => { const b = this.btn(label + ': ' + (T[k] ? 'ON' : 'OFF'), () => { T[k] = !T[k]; b.textContent = label + ': ' + (T[k] ? 'ON' : 'OFF'); b.classList.toggle('on', T[k]); }, 'small' + (T[k] ? ' on' : '')); return b; };
    const spot = () => { const d = 4; return { x: clamp(p.x + Math.cos(p.a) * d, 2, m.w - 2), y: clamp(p.y + Math.sin(p.a) * d, 2, m.h - 2) }; };
    const spawnC = k => { const s = spot(); addActor(makeCurse(k, s.x, s.y, 1, { alert: true })); };
    const opp = el('select', {}, ...CHARACTERS.map(c => el('option', { value: c.id }, c.name)));
    const box = el('div', { class: 'overlay' }, el('div', { class: 'panel training' }, el('h2', {}, 'TRAINING OPTIONS'),
      el('div', { class: 'row' }, tog('infEnergy', 'Unlimited energy'), tog('noCd', 'No cooldowns'), tog('god', 'Invulnerable')),
      el('h3', {}, 'Spawn curses'), el('div', { class: 'row' }, ...['lurker', 'skitter', 'spitter', 'shellback', 'brood', 'brute', 'hexer', 'dummy'].map(k => this.btn(ENEMIES[k].name, () => spawnC(k), 'small'))),
      el('h3', {}, 'Spawn a boss'), el('div', { class: 'row' }, ...BOSS_LIST.map(k => this.btn(ENEMIES[k].name, () => { const s = spot(); const b = spawnBoss(k, s.x, s.y); b.dormant = false; b.ai.alert = true; G.bossBar = b; close(); }, 'small'))),
      el('h3', {}, 'Sparring sorcerer'), el('div', { class: 'row' }, opp, this.btn('Spawn sparring partner', () => { const s = spot(); spawnRogue(opp.value, s.x, s.y, { hpMul: 1, alert: true, skill: 0.6 }); close(); }, 'small'),
        this.btn('Enemy domain test (clash)', () => { const s = spot(); const r = spawnRogue(opp.value, s.x, s.y, { hpMul: 2, alert: true, skill: 0.7 }); r.en = r.maxEn; r.adren = 100; r.cd = {}; after(0.6, () => { if (!r.dead && Domains.ready(r)) Domains.expand(r); }); G.msg('Enemy expands their domain — ' + (Touch.active() ? 'tap ' : 'press ') + actLabel('domain') + ' to clash or veil!', '#f8f', 3); close(); }, 'small')),
      el('h3', {}, 'Utility'), el('div', { class: 'row' },
        this.btn('Clear enemies', () => { for (const a of G.actors) if (a.team === 1 && !a.dead) { a.dead = true; a.removeMe = true; } for (const D of G.domains) if (D.caster !== p) Domains.collapse(D, 'caster'); G.bossBar = null; TrainingMode().spawnDummies(); }, 'small'),
        this.btn('Refill & reset cooldowns', () => { p.hp = p.maxHp; p.en = p.maxEn; p.cd = {}; p.adren = 100; p.burnout = 0; p.st = {}; }, 'small'),
        this.btn('Switch sorcerer', () => { close(); G.active = false; G.over = true; this.charSelect({ mode: 'Training', go: id => Modes.start(TrainingMode(), id) }); }, 'small'),
        this.btn('Quit to menu', () => { close(); G.active = false; G.over = true; this.home(); }, 'small')),
      el('div', { class: 'row' }, this.btn('Close [TAB]', close, 'primary'))));
    this.root.append(box);
  },
  // ------------------------------------------------------------------ settings
  saveSettings() { Progress.d.settings = Settings.s; Progress.save(); Audio.applyVolume && Audio.applyVolume(); },
  settings() {
    this.show(() => {
      const s = Settings.s; const body = el('div', { class: 'settings' });
      const rerender = () => { if (this.stack.length) this.show(this.stack[this.stack.length - 1], false); };
      const slider = (label, key, min, max, step, fmt = v => v) => { const val = el('span', { class: 'val' }, String(fmt(s[key]))); const i = el('input', { type: 'range', min, max, step, value: s[key] }); i.oninput = () => { s[key] = parseFloat(i.value); val.textContent = fmt(s[key]); if (key === 'renderW') s.preset = 'custom'; this.saveSettings(); }; return el('label', { class: 'set' }, el('span', {}, label), i, val); };
      const check = (label, key) => { const i = el('input', { type: 'checkbox' }); i.checked = !!s[key]; i.onchange = () => { s[key] = i.checked; this.saveSettings(); }; return el('label', { class: 'set' }, el('span', {}, label), i); };
      const pr = el('div', { class: 'row' }, el('b', {}, 'Preset: ')); for (const k of ['low', 'medium', 'high']) pr.append(this.btn(k.toUpperCase(), () => { Settings.applyPreset(k); this.saveSettings(); rerender(); }, 'small' + (s.preset === k ? ' on' : '')));
      const fps = el('div', { class: 'row' }, el('b', {}, 'Frame limit: ')); for (const v of [30, 60, 144]) fps.append(this.btn(v + ' FPS', () => { s.fpsCap = v; this.saveSettings(); rerender(); }, 'small' + (s.fpsCap === v ? ' on' : '')));
      body.append(el('h3', {}, 'Graphics'), pr, el('p', { class: 'hint' }, 'LOW is recommended for Chromebooks and older laptops.'), slider('Render width', 'renderW', 240, 800, 2, v => v + 'px (' + Math.round(v * 9 / 16) + 'p)'), slider('Field of view', 'fov', 55, 100, 1, v => v + '°'), slider('Particles', 'particles', 0, 1, 0.05, v => Math.round(v * 100) + '%'), fps,
        check('Automatic resolution scaling (recommended)', 'autoRes'), check('Textured floors', 'floorTex'), check('Dynamic lighting', 'lighting'), check('Sky panoramas', 'sky'), check('Show FPS / diagnostics', 'showFps'),
        el('h3', {}, 'Feedback'), slider('Screen shake', 'shake', 0, 1.5, 0.05, v => Math.round(v * 100) + '%'), slider('Damage screen effects', 'dmgFx', 0, 1, 0.05, v => v ? Math.round(v * 100) + '%' : 'Off'), check('Damage direction indicators', 'hurtDir'), check('Head bob', 'headBob'), check('Hit-stop', 'hitstop'), check('Damage numbers', 'dmgNumbers'), check('Crosshair', 'crosshair'), check('Minimap', 'minimap'),
        el('h3', {}, 'Accessibility'), el('div', { class: 'row' }, this.btn('Reduce flashing & motion', () => { Object.assign(s, { flashFx: 0.2, dmgFx: 0.3, shake: 0, headBob: false, hitstop: false }); this.saveSettings(); rerender(); }, 'small')),
        el('p', { class: 'hint' }, 'Turns screen flashes and damage effects down and switches off shake, head bob and hit-stop. Adjust each one below or under Feedback.'),
        slider('Screen flashes', 'flashFx', 0, 1, 0.05, v => v ? Math.round(v * 100) + '%' : 'Off'), slider('HUD text size', 'hudText', 0.8, 1.5, 0.05, v => Math.round(v * 100) + '%'), check('Hazard floor patterns (colour-blind friendly)', 'hzPattern'),
        el('h3', {}, 'Audio'), slider('Master volume', 'master', 0, 1, 0.05, v => Math.round(v * 100) + '%'), slider('Effects', 'sfx', 0, 1, 0.05, v => Math.round(v * 100) + '%'), slider('Music', 'music', 0, 1, 0.05, v => Math.round(v * 100) + '%'),
        el('h3', {}, 'Controls'), slider('Mouse sensitivity', 'sens', 0.2, 3, 0.05, v => v.toFixed(2)), slider('Keyboard turn speed', 'keyTurn', 1, 8, 0.1, v => v.toFixed(1)));
      const tm = el('div', { class: 'row' }, el('b', {}, 'Touch controls: ')); for (const [v, l] of [['auto', 'AUTO'], ['on', 'ON'], ['off', 'OFF']]) tm.append(this.btn(l, () => { s.touchUi = v; this.saveSettings(); rerender(); }, 'small' + (s.touchUi === v ? ' on' : '')));
      body.append(el('h3', {}, 'Touchscreen'), tm, el('p', { class: 'hint' }, 'AUTO shows on-screen controls when you touch the screen and hides them when you use a keyboard or mouse.'),
        slider('Touch look speed', 'touchSens', 0.3, 3, 0.05, v => v.toFixed(2)), slider('Touch button size', 'touchSize', 0.7, 1.4, 0.05, v => Math.round(v * 100) + '%'));
      // controller: look speed + rebindable buttons (press a controller button to bind)
      const pk = el('div', { class: 'padkeys' });
      const padNames = { primary: 'Primary attack', secondary: 'Secondary', q: 'Special 1 (Q)', e: 'Special 2 (E)', r: 'Utility / energy (R)', domain: 'Domain / Ultimate', guard: 'Defense', dash: 'Dash', dodge: 'Dodge', interact: 'Interact', panel: 'Training options', pause: 'Pause' };
      for (const a of PAD_ACTIONS) {
        const b = this.btn(Pad.binds(a).map(i => PAD_BTN_NAMES[i] || 'B' + i).join(' / ') || '— (unbound)', () => {
          b.textContent = 'Press a controller button…'; b.classList.add('on');
          Pad.rebinding = function rb(i) { if (a !== 'pause' && Pad.binds('pause').length === 1 && Pad.binds('pause')[0] === i) { b.textContent = PAD_BTN_NAMES[i] + ' is Pause — press another button…'; Pad.rebinding = rb; return; } const cur = {}; for (const o of PAD_ACTIONS) cur[o] = Pad.binds(o).filter(x => x !== i); cur[a] = [i].concat(cur[a]).slice(0, 2); s.padKeys = Settings.sanitizePad(cur); UI.saveSettings(); rerender(); }; // a button belongs to one action
        }, 'small');
        pk.append(el('div', { class: 'krow' }, el('span', {}, padNames[a] || a), b));
      }
      body.append(el('h3', {}, 'Controller'), el('p', { class: 'hint' }, Pad.get() ? 'Controller detected. ' : 'Connect a controller and press any button. ', 'Left stick moves, right stick looks. In menus: D-pad / left stick to move, A to select, B to go back, LB / RB to adjust sliders, MENU to resume.'),
        slider('Controller look speed', 'padSens', 0.3, 3, 0.05, v => v.toFixed(2)), pk,
        el('div', { class: 'row' }, this.btn('Reset controller buttons', () => { s.padKeys = null; this.saveSettings(); rerender(); }, 'small')));
      const kb = el('div', { class: 'keys' });
      const names = { forward: 'Move forward', back: 'Move back', left: 'Strafe left', right: 'Strafe right', primary: 'Primary attack', secondary: 'Secondary', q: 'Special 1 (Q)', e: 'Special 2 (E)', r: 'Utility / energy (R)', domain: 'Domain / Ultimate', guard: 'Defense', dash: 'Dash', dodge: 'Dodge', interact: 'Interact', turnL: 'Turn left', turnR: 'Turn right', pause: 'Pause', panel: 'Training panel' };
      for (const [a, label] of ACTIONS) {
        if (!Array.isArray(s.keys[a]) || !s.keys[a].length) s.keys[a] = (DEFAULT_KEYS[a] || []).slice();
        const b = this.btn(s.keys[a].map(keyName).join(' / '), () => { b.textContent = 'Press a key or mouse button…'; b.classList.add('rebind-target', 'on'); Input.rebinding = code => { if (code !== 'Escape') { for (const o in s.keys) if (o !== a) s.keys[o] = s.keys[o].filter(c => c !== code); s.keys[a] = [code].concat(s.keys[a].filter(c => c !== code)).slice(0, 2); this.saveSettings(); } rerender(); }; }, 'small rebind-target');
        kb.append(el('div', { class: 'krow' }, el('span', {}, names[a] || label || a), b));
      }
      body.append(kb, el('div', { class: 'row' }, this.btn('Reset key bindings', () => { for (const a in DEFAULT_KEYS) s.keys[a] = DEFAULT_KEYS[a].slice(); this.saveSettings(); rerender(); }, 'small'), this.btn('Reset all settings', () => { Settings.init(null); Settings.applyPreset(Main.guessPreset()); this.saveSettings(); rerender(); }, 'small')));
      body.append(el('h3', {}, 'Save data'), el('p', { class: 'hint' }, 'Progress is saved automatically in this browser. Export a save code to back it up or move it to another computer.'));
      const ta = el('textarea', { rows: 3, placeholder: 'Save code appears here / paste a code to import' });
      body.append(ta, el('div', { class: 'row' }, this.btn('Export save', () => { ta.value = Progress.exportStr(); ta.select(); try { navigator.clipboard.writeText(ta.value); } catch (e) { } }, 'small'),
        this.btn('Download save file', () => downloadBlob('domain-breaker-save.txt', Progress.exportStr(), 'text/plain'), 'small'),
        this.btn('Import save', () => { if (Progress.importStr(ta.value.trim())) { alertBox('Save imported.'); rerender(); } else alertBox('That save code is not valid.'); }, 'small'),
        this.btn('Reset ALL progress', () => { if (confirm('Erase all progress, unlocks and records? This cannot be undone.')) { Progress.reset(); Settings.init(null); this.saveSettings(); this.home(); } }, 'small danger')));
      return this.panel('Settings', body);
    });
  },
  // ------------------------------------------------------------------ records
  records() {
    this.show(() => {
      const d = Progress.d; const st = d.stats;
      const ach = el('div', { class: 'achs' }, ...ACHIEVEMENTS.map(A => el('div', { class: 'ach' + (d.ach[A[0]] ? ' got' : '') }, el('b', {}, (d.ach[A[0]] ? '🏆 ' : '🔒 ') + A[1]), el('div', { class: 'small' }, A[2]))));
      const stats = el('table', { class: 'res' }, ...[['Account level', Progress.level()], ['Total XP', d.xp], ['Kills', st.kills], ['Boss kills', st.bossKills], ['Deaths', st.deaths], ['Domains expanded', st.domains], ['Clashes won', st.clashesWon], ['Rift Flashes', st.rifts], ['Parries', st.parries], ['Secrets found', st.secrets], ['Runs', st.runs], ['Play time', fmtTime(st.playtime || 0)], ['Campaign cleared', d.campaign.cleared + '/10'], ['Best survival wave', d.bestWave], ['Duel victories', Object.keys(d.duelWins).length + '/30']].map(([k, v]) => el('tr', {}, el('td', {}, k), el('td', {}, String(v)))));
      return this.panel('Records & Achievements', el('div', { class: 'small gold' }, Object.keys(d.ach).length + '/' + ACHIEVEMENTS.length + ' achievements'), ach,
        el('div', { class: 'cols' }, el('div', {}, el('h3', {}, 'Statistics'), stats), el('div', {}, el('h3', {}, 'Survival'), this.scoreTable('survival'), el('h3', {}, 'Boss Gauntlet'), this.scoreTable('bossrush'), el('h3', {}, 'Duels'), this.scoreTable('duel'))));
    });
  },
  // ------------------------------------------------------------------ static pages
  howTo() {
    const K = a => keyName(((Settings.s.keys[a] || DEFAULT_KEYS[a] || [])[0]) || '');
    this.show(() => this.panel('How to Play',
      el('div', { class: 'cols' },
        el('div', {}, el('h3', {}, 'Controls'), el('table', { class: 'res' }, ...[['Move', K('forward') + K('left') + K('back') + K('right')], ['Look', 'Mouse (click the game to capture) · ' + K('turnL') + ' / ' + K('turnR') + ' turn (speed in Settings)'], ['Primary attack', K('primary')], ['Secondary', K('secondary')], ['Special techniques', K('q') + ' / ' + K('e')], ['Utility / Focus energy', K('r')], ['Domain Expansion / Ultimate', K('domain')], ['Defense (hold)', K('guard')], ['Dash', K('dash')], ['Dodge (i-frames)', K('dodge')], ['Interact (doors, secrets, gate)', K('interact')], ['Pause', K('pause')]].map(([a, b]) => el('tr', {}, el('td', {}, a), el('td', {}, b)))),
          el('h3', {}, 'Touchscreen'), el('table', { class: 'res' }, ...[['Move', 'Left thumb: drag anywhere on the left side'], ['Look', 'Drag anywhere on the right side'], ['Attack', 'ATK (hold) — drag from it to aim while attacking'], ['Techniques', 'Buttons show each technique\u2019s initials and cooldown'], ['Guard / Dash / Dodge', 'GRD (hold) · DASH · DODGE'], ['Domain', 'DOMAIN — glows gold when ready; tap fast in a clash'], ['Doors, secrets, gate', 'USE'], ['Pause', 'II (top-left)']].map(([a, b]) => el('tr', {}, el('td', {}, a), el('td', {}, b)))),
          el('p', { class: 'hint' }, 'Touch controls appear automatically when you touch the screen. Settings → Touchscreen changes look speed and button size.'),
          el('h3', {}, 'Controller'), el('table', { class: 'res' }, ...[['Move / look', 'Left stick / right stick'], ['Attack · secondary', 'RT · LT'], ['Special 1 · 2 · utility', 'RB · X · R3 or D-pad ↑'], ['Domain', 'Y'], ['Guard · dash · dodge', 'LB · A · B'], ['Interact', 'L3 or D-pad ↓'], ['Pause · training options', 'MENU · VIEW'], ['Menus', 'D-pad / left stick, A select, B back']].map(([k, v]) => el('tr', {}, el('td', {}, k), el('td', {}, v)))),
          el('p', { class: 'hint' }, 'Any standard controller works once you press a button. Settings → Controller rebinds buttons and changes look speed.')),
        el('div', {}, el('h3', {}, 'Core combat'),
          el('p', {}, el('b', {}, 'Rift Flash: '), 'after a melee hit, a red ring closes on your crosshair. Strike again exactly as it closes for a 2.5× unblockable critical that restores energy and puts you "in the zone".'),
          el('p', {}, el('b', {}, 'Guard & Parry: '), 'hold Defense to block frontal damage using cursed energy. Start guarding just before a hit lands to PARRY — the attacker is staggered.'),
          el('p', {}, el('b', {}, 'Energy: '), 'techniques cost cursed energy (CE). Hold R to Focus on most fighters for rapid recovery. Fighters without CE build ADRENALINE by fighting instead.'),
          el('p', {}, el('b', {}, 'Stagger & knockback: '), 'heavy hits break poise and stun. Enemies knocked into walls take SLAM damage. Explosive barrels hurt everyone.'),
          el('p', {}, el('b', {}, 'Statuses: '), 'burn, bleed, poison, chill → freeze, shock → stun, root, slow, silence, weaken, vulnerability, mark and more. Watch the pips over enemy health bars.'),
          el('p', {}, el('b', {}, 'What is hurting me? '), 'red arcs around the crosshair point toward attackers; the list above your portrait names recent damage sources ("-14 Shellback", "-5 Toxic sludge"). Glowing, pulsing floors are hazards — a warning appears while you stand in one. Screen flash/shake from damage can be reduced or turned off in Settings → Feedback.'),
          el('p', {}, el('b', {}, 'Shelled curses: '), 'Shellbacks block most damage from the front and turn slowly — circle around and strike their sides or back.'))),
      el('h3', {}, 'Domains'),
      el('p', {}, 'Press ' + K('domain') + ' with enough energy to cast your Domain Expansion (a short interruptible hand-sign). Closed domains raise a barrier that traps everyone inside and makes your technique a SURE HIT. Open domains have no barrier but a wide area. Some fighters have Ultimates or Transformations instead.'),
      el('p', {}, 'If an enemy domain closes on you: press ' + K('domain') + ' to counter-expand and start a DOMAIN CLASH — mash ' + K('domain') + ' to push the meter. Energy, domain strength, environment and timing all matter. The loser is shattered and suffers burnout. No energy for a domain? ' + K('domain') + ' raises a Hollow Veil that blocks most sure-hit damage for 5s. Projectiles fired from outside can break a barrier. After a domain ends its caster suffers BURNOUT: techniques are sealed briefly.'),
      el('h3', {}, 'Exploring'),
      el('p', {}, 'Press ' + K('interact') + ' to open doors. Red doors need the red seal key. Suspicious walls may be secret passages — press ' + K('interact') + ' against them. Reach the glowing seal gate to finish a chapter (defeat the guardian first on boss chapters). Lava, toxic sludge, live rails and thorns hurt; dashing over them is safe.'),
    ));
  },
  credits() {
    this.show(() => this.panel('Credits',
      el('p', {}, el('b', {}, 'DOMAIN BREAKER'), ' v' + VERSION),
      el('p', {}, 'Design, code, procedural art, procedural audio and music generated for this project. Every texture, sprite, portrait, sound and track is drawn or synthesised at runtime by the game itself — no external assets are used.'),
      el('p', {}, 'Built with plain HTML5 canvas and the Web Audio API: a software raycasting renderer, data-driven fighters and a domain-clash engine.'),
      el('p', {}, 'Inspired by classic 1990s first-person shooters and by modern supernatural-battle manga. All characters, names and lore here are original placeholders written for this game; see the README for notes on intellectual property before any public release.'),
      el('p', { class: 'small' }, 'Released under the MIT licence (see LICENSE). Thanks for playing.')));
  },
  downloadScreen() {
    this.show(() => this.panel('Download Game',
      el('p', {}, 'Download Domain Breaker as one self-contained HTML file. It runs completely offline: open it in Chrome, Edge or Firefox on any computer (including Chromebooks) — no install, no internet, no account.'),
      el('p', { class: 'hint' }, 'Your saves stay in the browser profile that opened the file. Use Settings → Export save to move progress between copies.'),
      el('div', { class: 'row' }, this.btn('⬇ Download DomainBreaker.html', () => this.download(), 'big primary'))));
  },
  buildOffline() {
    const src = document.getElementById('db-src'), sty = document.getElementById('db-style');
    if (!src || !sty) return null;
    return PAGE.html(sty.textContent, src.textContent);
  },
  download() {
    const html = this.buildOffline();
    if (html) { downloadBlob('DomainBreaker.html', html, 'text/html'); Game.msg && this.toastNow('Download started', '#4f8'); return; }
    fetch('index.html').then(r => r.text()).then(t => downloadBlob('DomainBreaker.html', t, 'text/html')).catch(() => alertBox('Download needs the built game (index.html). Run: node tools/build.js'));
  },
  // ------------------------------------------------------------------ toasts
  toastNow(text, col) { Progress.toastQ.push({ text, col }); this.flushToasts(); },
  flushToasts() {
    if (!this.toastEl) return;
    while (Progress.toastQ.length) {
      const t = Progress.toastQ.shift(); const d = el('div', { class: 'toast', style: 'border-color:' + t.col + ';color:' + t.col }, t.text); this.toastEl.append(d);
      setTimeout(() => d.classList.add('out'), 3600); setTimeout(() => d.remove(), 4200);
    }
  },
};
function alertBox(msg) { UI.toastNow(msg, '#fff'); }
