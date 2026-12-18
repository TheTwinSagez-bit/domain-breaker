// ===== modes.js — Campaign, Endless Survival, Boss Rush, Training, Sorcerer Duel =====
const CAMPAIGN = [
  { n: 1, name: 'Last Train', theme: 'subway', seed: 1101, rooms: 7, pool: ['lurker', 'lurker', 'spitter'], density: [0.7, 1.2], lock: true, secrets: 2,
    story: 'Midnight. The last train never reached the terminal. Something has nested in the abandoned station beneath the city — and it is spreading. Descend, exorcise every curse you meet, and find the sealed gate out.',
    tip: 'Tip: Time your next punch to the closing ring for a RIFT FLASH. Hold G to guard; guard just before a hit to PARRY.' },
  { n: 2, name: 'Beneath the Lines', theme: 'tunnels', seed: 2202, rooms: 8, pool: ['lurker', 'spitter', 'skitter', 'shellback'], density: [0.8, 1.3], boss: 'railmaw', secrets: 2,
    story: 'The infestation runs deeper — into the maintenance tunnels where toxic runoff pools. At the end of the line waits the thing that ate the last train.',
    tip: 'Tip: Shellbacks block from the front. Flank them, or use techniques that ignore guards.' },
  { n: 3, name: 'Ash Avenue', theme: 'city', seed: 3303, rooms: 8, pool: ['lurker', 'skitter', 'brute', 'brood', 'spitter'], density: [0.8, 1.4], lock: true, secrets: 2,
    story: 'You surface into a city district reduced to rubble. Broodmothers are seeding new curses in the ruins faster than anyone can exorcise them.',
    tip: 'Tip: Knock enemies into walls for SLAM damage. Explosive barrels hurt everything nearby — including you.' },
  { n: 4, name: 'Skyline Hunt', theme: 'rooftops', seed: 4404, rooms: 8, pool: ['hexer', 'spitter', 'skitter', 'lurker'], density: [0.8, 1.3], elites: 'kashuma', lock: true, secrets: 2,
    story: 'Under a blood-red sky, a rogue sorcerer stalks the rooftops, hunting curses and exorcists alike. He will not let you pass quietly.',
    tip: 'Tip: Hexers silence your techniques. Close the distance — or dodge (SPACE) their orbs.' },
  { n: 5, name: 'Ward Seven', theme: 'hospital', seed: 5505, rooms: 9, pool: ['lurker', 'shellback', 'spitter', 'brood'], density: [0.9, 1.4], boss: 'matron', secrets: 3,
    story: 'The trail leads to a hospital abandoned decades ago. The patients never left. Their head nurse is still making her rounds.',
    tip: 'Tip: Bosses telegraph attacks with red ground markers. Dodge out of them.' },
  { n: 6, name: 'Hollowmere Academy', theme: 'academy', seed: 6606, rooms: 9, pool: ['hexer', 'shellback', 'brute', 'lurker'], density: [0.9, 1.4], elites: 'tado', lock: true, secrets: 3,
    story: 'The sorcery academy that trained you has gone silent. A rogue graduate has turned the halls into a proving ground.',
    tip: 'Tip: Enemy sorcerers can expand domains. Press F inside one to clash with your own, or to raise a Hollow Veil.' },
  { n: 7, name: 'The Thousand Steps', theme: 'temple', seed: 7707, rooms: 9, pool: ['hexer', 'brute', 'shellback', 'spitter'], density: [1.0, 1.5], boss: 'abbot', secrets: 3,
    story: 'An ancient temple on the mountain, older than the city below. Its abbot traded his eyes for a thousand more.',
    tip: 'Tip: The Abbot\'s domain stuns anyone not guarding when the Gaze opens. Hold G at the right moment.' },
  { n: 8, name: 'The Whispering Wood', theme: 'forest', seed: 8808, rooms: 10, pool: ['skitter', 'brood', 'hexer', 'brute', 'lurker'], density: [1.0, 1.5], elites: 'gato', lock: true, secrets: 3,
    story: 'Beyond the temple, a forest where the trees remember every cut. A spirit collector is harvesting the curses that grow here.',
    tip: 'Tip: Cursed thorns make you bleed. Dashing and dodging over hazards avoids their damage.' },
  { n: 9, name: 'Caldera Heart', theme: 'volcano', seed: 9909, rooms: 10, pool: ['brute', 'hexer', 'spitter', 'shellback'], density: [1.0, 1.6], boss: 'colossus', secrets: 3,
    story: 'The source of the surge: a volcano waking beneath the mountain, and a colossus of ash guarding its heart.',
    tip: 'Tip: Lava burns quickly. The Colossus is too heavy to knock back — keep moving.' },
  { n: 10, name: 'Throne of the Severed', theme: 'arena', seed: 10010, rooms: 8, pool: ['hexer', 'brute', 'shellback', 'lurker'], density: [1.0, 1.5], boss: 'sovereign', secrets: 2,
    story: 'At the bottom of everything: a throne room that should not exist. The Hollow Sovereign has been severing the boundaries between our world and the curses. End it.',
    tip: 'Tip: The Sovereign\'s domain is the strongest you will face. Save your energy for the clash.' },
];
const UPGRADES = [
  { id: 'power', name: 'Power', desc: '+12% damage', mods: { dmg: 1.12 } }, { id: 'vital', name: 'Vitality', desc: '+25 max health and heal', fn: p => { p.maxHp += 25; p.hp += 25; } },
  { id: 'reserve', name: 'Reserves', desc: '+30 max energy', fn: p => { if (p.maxEn > 0) { p.maxEn += 30; p.en += 30; } else p.adren = 100; } }, { id: 'flow', name: 'Flow', desc: '+30% energy regeneration', mods: { enRegen: 1.3 } },
  { id: 'haste', name: 'Haste', desc: '+8% movement speed', mods: { spd: 1.08 } }, { id: 'quick', name: 'Quickening', desc: '-10% cooldowns', mods: { cdMul: 0.9 } },
  { id: 'crit', name: 'Critical Eye', desc: '+6% critical chance', mods: { crit: 0.06 } }, { id: 'vamp', name: 'Vampirism', desc: '+3% lifesteal', mods: { lifesteal: 0.03 } },
  { id: 'skin', name: 'Thick Skin', desc: '+6% armour', mods: { armor: 0.06 } }, { id: 'heal', name: 'Second Wind', desc: 'Fully restore health and energy', fn: p => { p.hp = p.maxHp; p.en = p.maxEn; } },
];
function spawnPlayer(ch, x, y, a, cosmetic) {
  const p = makeSorcerer(ch, x, y, 0, 'player', { a }); p.a = a; bindKit(p); p.bobT = 0; p.bobAmp = 0; p.ghostHp = p.hp;
  if (cosmetic) { p.cosmetic = cosmetic; }
  Game.player = p; addActor(p); Progress.played(ch.id); return p;
}
function spawnRogue(id, x, y, opt = {}) {
  const ch = CHAR[id]; const a = makeSorcerer(ch, x, y, opt.team !== undefined ? opt.team : 1, 'sorc', { hpMul: opt.hpMul || 1.6 }); bindKit(a);
  a.ai = { state: 'idle', t: 0, strafe: chance(0.5) ? 1 : -1, alert: !!opt.alert, skill: opt.skill }; a.score = 800; a.xp = 60; a.name = opt.name || ('Rogue ' + ch.name);
  return addActor(a);
}
function spawnBoss(kind, x, y) {
  const a = makeCurse(kind, x, y, 1); a.kind = 'sorc'; a.ctrl = 'boss'; a.boss = true; a.dormant = true;
  if (a.def.domain) a.k = { f: a.def.domain };
  a.ai.alert = false;
  return addActor(a);
}
function spawnEnts(m) {
  for (const e of m.ents) {
    if (e.t === 'prop') addActor(makeProp(e.kind, e.x, e.y));
    else if (e.t === 'gate') { const g = addActor(makeProp('gate', e.x, e.y)); g.gate = true; Game.gate = g; }
    else if (e.t === 'enemy') addActor(makeCurse(e.kind, e.x, e.y, 1));
    else if (e.t === 'rogue') spawnRogue(e.kind, e.x, e.y);
    else if (e.t === 'boss') Game.boss = spawnBoss(e.kind, e.x, e.y);
    else addActor(makePickup(e.t, e.x, e.y));
  }
}
function openSpot(m, awayFrom, minD = 6) {
  for (let i = 0; i < 200; i++) { const x = randi(1, m.w - 2) + 0.5, y = randi(1, m.h - 2) + 0.5; if (mapSolid(m, x | 0, y | 0) || m.floor[(y | 0) * m.w + (x | 0)]) continue; if (awayFrom && dist(x, y, awayFrom.x, awayFrom.y) < minD) continue; return { x, y }; }
  return { x: m.w / 2, y: m.h / 2 };
}
// ---------------------------------------------------------------- base flow
const Modes = {
  start(mode, charId, opts = {}) {
    const ch = CHAR[charId];
    Progress.d.last.char = charId; Progress.save();
    Game.diff = DIFFICULTY[opts.diff || Settings.s.difficulty] || DIFFICULTY.normal;
    Game.training = { on: false };
    Game.mode = mode; Game.gate = null; Game.boss = null; Game.objective = '';
    const m = mode.makeMap(opts); resetWorld(m); mode.opts = opts;
    const cos = Progress.d.cosmetic[charId] || 0;
    if (cos) { const vis = paletteSwap(CHAR[charId].vis, cos); const tmp = Object.assign({}, CHAR[charId], { vis }); genCharacterSprites(tmp); }
    else genCharacterSprites(ch);
    spawnPlayer(ch, m.start.x, m.start.y, m.start.a);
    mode.setup(opts);
    Game.active = true; Game.over = false; Game.paused = false; Game.uiOpen = false; Progress.noDamage = true;
    Music.override = null; Music.play(mode.music ? mode.music() : THEMES[m.theme].music);
    UI.enterGame(); Progress.d.stats.runs++;
    AI.updateFlow();
    primeActorShapes(); Render.warmDomain(); Main.perfReset();
  },
  end(result) {
    const G = Game; if (G.over) return; G.over = true; G.active = false;
    Input.unlock(); Music.override = null;
    const p = G.player; const before = Progress.snapshot();
    // Survival is a scored run that always ends in death: full XP, but it is a death, not a win (v1.3 B1).
    const scored = !!result.survival;
    const xp = Math.round((G.run.xp + (result.bonusXp || 0)) * (result.win || scored ? 1 : 0.6));
    Progress.addXP(p.kit.id, xp); Progress.stat('playtime', G.run.time); if (!result.win || scored) Progress.stat('deaths', 1);
    if (result.win && !scored) Progress.charStat(p.kit.id, 'wins', 1);
    Progress.save(); Progress.announce(before); Progress.save();
    setTimeout(() => UI.results(Object.assign({ xp, kills: G.run.kills, time: G.run.time, score: G.score, rifts: G.run.rifts, domains: G.run.domains, clashes: G.run.clashesWon, secrets: G.run.secrets, maxCombo: G.run.maxCombo, dmg: G.run.dmgDealt }, result)), result.win || scored ? 900 : 1400);
  },
};
// ---------------------------------------------------------------- campaign
function CampaignMode(chapter) {
  const L = CAMPAIGN[chapter - 1];
  return {
    id: 'campaign', chapter, L,
    makeMap() {
      const gen = seed => genLevel({ seed, theme: L.theme, rooms: L.rooms, pool: L.pool, density: L.density, lock: L.lock, secrets: L.secrets, bossRoom: !!L.boss, boss: L.boss, elites: L.elites, name: L.name, w: 46, h: 46 });
      let m = gen(L.seed); // deterministic retry until a locked chapter really has a valid key/lock layout
      for (let k = 1; L.lock && m.lockAt <= 0 && k < 40; k++) m = gen(L.seed + k * 7919);
      return m;
    },
    music() { return THEMES[L.theme].music; },
    setup() {
      spawnEnts(Game.map); const m = Game.map;
      Game.objective = L.boss ? 'Defeat the guardian, then reach the seal gate' : (m.lockAt > 0 ? 'Find the red seal key and reach the seal gate' : 'Reach the seal gate');
      Game.banner = { text: 'CHAPTER ' + L.n + ': ' + L.name.toUpperCase(), sub: THEMES[L.theme].name + ' — ' + DIFFICULTY[Settings.s.difficulty].name, col: '#c9a0ff', t: 3.5 };
    },
    gateOpen() { return !Game.boss || Game.boss.dead; },
    update(dt) {
      const G = Game, b = G.boss;
      if (b && b.dormant && !b.dead && dist(b.x, b.y, G.player.x, G.player.y) < 8 && losClear(b.x, b.y, G.player.x, G.player.y)) {
        b.dormant = false; b.ai.alert = true; G.bossBar = b; Music.play('boss'); G.banner = { text: b.name.toUpperCase(), sub: b.def.title, col: '#f4a', t: 3 }; Audio.play('growl', 0.4, 1);
      }
      if (G.gate) G.gate.sprite = this.gateOpen() ? 'prop_gate' : 'prop_gateOff';
      if (G.gate && this.gateOpen() && dist(G.gate.x, G.gate.y, G.player.x, G.player.y) < 0.9) this.tryExit();
    },
    info() { return 'CH ' + L.n + '  ' + Game.run.secrets + '/' + Game.map.secretsTotal + ' secrets'; },
    tryExit() {
      if (!this.gateOpen()) { Game.msg('The seal holds while its guardian lives', '#f66'); return; }
      const G = Game; Audio.play('secret'); const d = Progress.d.campaign; G.score += Math.round((500 + L.n * 250) * G.diff.score); const diff = Settings.s.difficulty;
      d.cleared = Math.max(d.cleared, L.n); d.diffCleared[diff] = Math.max(d.diffCleared[diff] || 0, L.n);
      const best = d.best[L.n] || {}; if (!best.score || G.score > best.score) d.best[L.n] = { score: G.score, time: G.run.time, char: G.player.kit.id, diff };
      if (L.n === 1) Progress.unlockAch('ch1'); if (L.n === 5) Progress.unlockAch('ch5');
      if (L.n === 10) { Progress.unlockAch('campaign'); if (diff === 'hard' || diff === 'nightmare') Progress.unlockAch('hardclear'); if (diff === 'nightmare') Progress.unlockAch('nightmare'); }
      if (Progress.noDamage && G.run.kills >= 8) Progress.unlockAch('untouched');
      if (G.map.secretsTotal && G.run.secrets >= G.map.secretsTotal) Progress.unlockAch('allsecrets');
      Modes.end({ win: true, title: 'CHAPTER ' + L.n + ' CLEARED', sub: L.name, bonusXp: 150 + L.n * 60, next: L.n < 10 ? () => UI.chapterIntro(L.n + 1) : null, final: L.n === 10 });
    },
    onKill(t, k) { if (t === Game.boss) { Game.msg('The seal gate opens!', '#c9a0ff', 3); Game.bossBar = null; Music.play(THEMES[L.theme].music); } },
    onPlayerDeath() { Modes.end({ win: false, title: 'YOU HAVE FALLEN', sub: 'Chapter ' + L.n + ': ' + L.name, retry: () => UI.startCampaign(L.n) }); },
    onPickup(kind) { },
  };
}
// ---------------------------------------------------------------- survival
function SurvivalMode() {
  const themes = ['subway', 'city', 'temple', 'forest', 'volcano', 'arena'];
  return {
    id: 'survival', wave: 0, state: 'pre', t: 3, ups: {},
    makeMap(o) { this.theme = o.theme || choice(themes); return genArena(this.theme, 777 + randi(0, 999), 26); },
    setup() { Game.objective = 'Survive the waves'; Game.banner = { text: 'ENDLESS SURVIVAL', sub: THEMES[this.theme].name, col: '#ff6a5a', t: 2.5 }; },
    info() { return 'WAVE ' + this.wave + '  ALIVE ' + this.alive(); },
    alive() { return Game.actors.filter(a => !a.dead && a.team === 1 && (a.kind === 'curse' || a.kind === 'sorc')).length; },
    spawnWave() {
      const G = Game, n = this.wave; const pool = ['lurker', 'skitter', 'spitter'];
      if (n >= 3) pool.push('shellback', 'brood'); if (n >= 5) pool.push('hexer', 'brute'); if (n >= 9) pool.push('brute', 'hexer');
      const hpMul = 1 + n * 0.07;
      if (n % 5 === 0) { const bk = BOSS_LIST[((n / 5) - 1) % (n >= 25 ? 5 : 4)]; const sp = openSpot(G.map, G.player, 8); const b = spawnBoss(bk, sp.x, sp.y); b.dormant = false; b.ai.alert = true; b.hp = b.maxHp = b.maxHp * (0.55 + n * 0.03); G.bossBar = b; G.banner = { text: 'WAVE ' + n + ' — ' + b.name.toUpperCase(), sub: b.def.title, col: '#f4a', t: 2.5 }; Music.play('boss'); }
      else G.banner = { text: 'WAVE ' + n, sub: '', col: '#ff6a5a', t: 1.6 };
      const count = Math.round(4 + n * 1.6);
      for (let i = 0; i < count; i++) after(i * 0.35, () => { if (G.over || !G.active) return; const sp = openSpot(G.map, G.player, 7); const e = addActor(makeCurse(choice(pool), sp.x, sp.y, 1, { hpMul, alert: true })); fxBurst(sp.x, sp.y, 0.5, 14, '#a6f', 3); });
      if (n >= 7 && n % 4 === 3) { const sp = openSpot(G.map, G.player, 8); spawnRogue(choice(CHARACTERS).id, sp.x, sp.y, { hpMul: 1 + n * 0.05, alert: true }); }
      this.spawned = count;
    },
    update(dt) {
      const G = Game;
      if (this.state === 'pre') { this.t -= dt; if (this.t <= 0) { this.wave++; this.spawnWave(); this.state = 'fight'; this.t = 1.5; } return; }
      if (this.state === 'fight') { this.t -= dt; if (this.t <= 0 && this.alive() === 0) { this.state = 'rest'; this.t = 2; G.score += this.wave * 100; G.run.xp += 15 + this.wave * 4; Music.play(THEMES[this.theme].music);
          if (this.wave >= 10) Progress.unlockAch('wave10'); if (this.wave >= 20) Progress.unlockAch('wave20'); if (this.wave >= 30) Progress.unlockAch('wave30');
          if (this.wave > Progress.d.bestWave) { const before = Progress.snapshot(); Progress.d.bestWave = this.wave; Progress.announce(before); }
          for (let i = 0; i < 2; i++) { const sp = openSpot(G.map, null); addActor(makePickup(choice(['health', 'energy', 'bighealth']), sp.x, sp.y)); }
        } return; }
      if (this.state === 'rest') { this.t -= dt; if (this.t <= 0) { this.state = 'upgrade'; UI.upgradePick(this); } return; }
    },
    applyUpgrade(u) {
      const p = Game.player; this.ups[u.id] = (this.ups[u.id] || 0) + 1;
      if (u.fn) u.fn(p);
      if (u.mods) { const b = hasBuff(p, 'upgrades') || addBuff(p, 'upgrades', 1e9, {}); for (const k in u.mods) { if (k === 'crit' || k === 'lifesteal' || k === 'armor') b.mods[k] = (b.mods[k] || 0) + u.mods[k]; else b.mods[k] = (b.mods[k] || 1) * u.mods[k]; } }
      this.state = 'pre'; this.t = 3; Game.msg('Upgrade: ' + u.name, '#ffd84a');
    },
    onKill() { },
    onPlayerDeath() { const p = Game.player; const pos = Progress.recordScore('survival', { score: Game.score, wave: this.wave, char: p.kit.id, date: Date.now() }); Modes.end({ win: false, survival: true, title: 'OVERWHELMED', sub: 'You survived to wave ' + this.wave + (pos === 0 ? ' — NEW HIGH SCORE!' : ''), bonusXp: this.wave * 25, retry: () => UI.startSurvival(p.kit.id) }); },
  };
}
// ---------------------------------------------------------------- boss rush
const BOSS_THEME = { railmaw: 'tunnels', matron: 'hospital', abbot: 'temple', colossus: 'volcano', sovereign: 'arena' };
function BossRushMode(list) {
  return {
    id: 'bossrush', list, idx: 0, gauntlet: list.length > 1,
    makeMap() { return genArena(BOSS_THEME[list[0]], 4242, 24, { noHazard: list[0] !== 'colossus' }); },
    setup() { this.spawnNext(); },
    spawnNext() {
      const G = Game; const k = this.list[this.idx]; const sp = { x: G.map.w / 2 + 0.5, y: 5.5 };
      const b = spawnBoss(k, sp.x, sp.y); b.dormant = false; b.ai.alert = true; G.bossBar = b; G.boss = b;
      G.banner = { text: (this.gauntlet ? 'BOSS ' + (this.idx + 1) + '/' + this.list.length + ': ' : '') + b.name.toUpperCase(), sub: b.def.title, col: '#f4a', t: 3 };
      G.objective = 'Defeat ' + b.name;
    },
    music() { return 'boss'; },
    info() { return 'BOSS ' + (this.idx + 1) + '/' + this.list.length; },
    update() { },
    onKill(t) {
      if (t !== Game.boss) return; const G = Game; this.idx++;
      if (this.idx >= this.list.length) {
        if (this.gauntlet) { Progress.unlockAch('bossrush'); Progress.recordScore('bossrush', { score: Math.round(100000 / Math.max(1, G.run.time)) + G.score, time: G.run.time, char: G.player.kit.id, date: Date.now() }); }
        after(1.2, () => Modes.end({ win: true, title: this.gauntlet ? 'GAUNTLET COMPLETE' : 'BOSS DEFEATED', sub: 'Time ' + fmtTime(G.run.time), bonusXp: 120 * this.list.length, retry: () => UI.startBossRush(this.list, G.player.kit.id) }));
      } else {
        after(2.5, () => { if (G.over) return; const p = G.player; p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.5); p.en = p.maxEn; p.cd = {}; G.msg('Recovered — next boss incoming', '#4f8'); for (const a of G.actors) if (a.team === 1 && !a.dead) killActor(a, null); after(1.5, () => { if (!G.over) this.spawnNext(); }); });
      }
    },
    onPlayerDeath() { Modes.end({ win: false, title: 'DEFEATED', sub: 'Reached boss ' + (this.idx + 1) + ' of ' + this.list.length, retry: () => UI.startBossRush(this.list, Game.player.kit.id) }); },
  };
}
// ---------------------------------------------------------------- training
function TrainingMode() {
  return {
    id: 'training', minimap: false,
    makeMap(o) { return genArena(o.theme || 'arena', 99, 22, { open: false, noHazard: true, noProps: false }); },
    music() { return 'menu'; },
    setup() {
      const G = Game; G.training = { on: true, infEnergy: false, noCd: false, god: false };
      this.spawnDummies(); G.objective = () => 'Training — ' + (Touch.active() ? 'tap [' : 'press [') + actLabel('panel') + '] for options';
      G.banner = { text: 'TRAINING GROUND', sub: 'Test every technique, transformation and domain', col: '#9cf', t: 2.5 };
    },
    spawnDummies() { const G = Game, m = G.map; const pts = [[m.w / 2 - 3, 6], [m.w / 2, 5], [m.w / 2 + 3, 6]]; pts.forEach(([x, y], i) => { const d = addActor(makeCurse('dummy', x + 0.5, y + 0.5, 1)); if (i === 2) d.data.atkDummy = true; }); },
    info() { const t = Game.training; return (t.infEnergy ? '∞EN ' : '') + (t.noCd ? 'NOCD ' : '') + (t.god ? 'GOD' : ''); },
    update() { },
    onKill() { },
    onPlayerDeath() { const p = Game.player; p.dead = false; p.hp = p.maxHp; Game.msg('Revived (training)', '#9cf'); },
  };
}
// ---------------------------------------------------------------- duel
const DUEL_SKILL = { easy: 0.3, normal: 0.55, hard: 0.8, master: 1.0 };
function DuelMode(oppId, aiDiff, theme) {
  return {
    id: 'duel', oppId, aiDiff, theme, round: 1, wins: [0, 0], opp: null, between: 0,
    makeMap() { return genArena(theme || 'arena', 31337, 20, { noHazard: true }); },
    music() { return 'boss'; },
    setup() { this.spawnOpp(); Game.objective = 'Sorcerer Duel — best of 3'; },
    spawnOpp() {
      const G = Game, m = G.map; if (this.opp) { G.actors = G.actors.filter(a => a !== this.opp && a.owner !== this.opp); }
      const o = spawnRogue(this.oppId, m.w / 2 + 0.5, 4.5, { hpMul: this.aiDiff === 'master' ? 1.3 : 1, alert: true, skill: DUEL_SKILL[this.aiDiff], name: CHAR[this.oppId].name });
      o.a = Math.PI / 2; o.score = 0; o.cd.f = 7; Game.player.cd.f = Math.max(Game.player.cd.f || 0, 7); this.opp = o; G.bossBar = o; o.def = { title: 'Sorcerer Duel — ' + this.aiDiff.toUpperCase() };
      G.banner = { text: 'ROUND ' + this.round, sub: Game.player.kit.name + '  vs  ' + CHAR[this.oppId].name, col: '#ff6a5a', t: 2.2 };
    },
    info() { return 'ROUND ' + this.round + '  ' + this.wins[0] + '-' + this.wins[1]; },
    update(dt) { if (this.between > 0) { this.between -= dt; if (this.between <= 0) this.nextRound(); } },
    nextRound() {
      const G = Game, p = G.player, m = G.map;
      if (this.wins[0] >= 2 || this.wins[1] >= 2) return this.finish();
      this.round++; for (const D of G.domains.slice()) Domains.collapse(D, 'reset'); G.domains.length = 0; G.clash = null; G.projs.length = 0; G.zones.length = 0;
      G.actors = G.actors.filter(a => a.kind === 'prop' || a === p); p.dead = false; p.hp = p.maxHp; p.en = p.maxEn; p.cd = {}; p.st = {}; p.buffs = []; p.transform = null; p.burnout = 0; p.adren = 0; p.summons = []; p.data.revived = false;
      if (p.kit.init) p.kit.init(p);
      p.x = m.start.x; p.y = m.start.y; p.a = m.start.a; this.spawnOpp();
    },
    finish() {
      const win = this.wins[0] >= 2; const p = Game.player;
      if (win) { const before = Progress.snapshot(); Progress.d.duelWins[this.oppId] = true; Progress.unlockAch('duel'); if (this.aiDiff === 'master') Progress.unlockAch('duelmaster'); Progress.recordScore('duel', { score: Game.score, opp: this.oppId, char: p.kit.id, diff: this.aiDiff, date: Date.now() }); Progress.announce(before); }
      Modes.end({ win, title: win ? 'DUEL VICTORY' : 'DUEL LOST', sub: p.kit.name + ' vs ' + CHAR[this.oppId].name + ' (' + this.wins[0] + '-' + this.wins[1] + ')', bonusXp: win ? 200 : 40, retry: () => UI.startDuel(p.kit.id, this.oppId, this.aiDiff) });
    },
    onKill(t) { if (t === this.opp && this.between <= 0) { this.wins[0]++; Game.score += 1000; Game.banner = { text: 'ROUND WON', sub: this.wins[0] + ' - ' + this.wins[1], col: '#4f8', t: 2 }; this.between = 2.5; } },
    onPlayerDeath() { if (this.between > 0) { Game.player.dead = false; Game.player.hp = 1; return; } this.wins[1]++; Game.banner = { text: 'ROUND LOST', sub: this.wins[0] + ' - ' + this.wins[1], col: '#f44', t: 2 }; this.between = 2.5; const p = Game.player; p.dead = false; p.hp = 1; p.invuln = true; after(2.4, () => { p.invuln = false; }); },
  };
}
