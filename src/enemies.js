// ===== enemies.js — curses, summons and bosses =====
// behavior: melee | ranged | fast | defensive | summoner | heavy | hexer | kamikaze | flyer | turret
const ENEMIES = {
  lurker: { name: 'Lurker', hp: 60, spd: 2.7, behavior: 'melee', atk: { dmg: 12, range: 1.25, windup: 0.38, cd: 1.1, kb: 3 }, score: 50, xp: 6, poise: 20, pitch: 1, growl: 'growl' },
  spitter: { name: 'Spitter', hp: 45, spd: 2.3, behavior: 'ranged', keep: [4, 8], atk: { dmg: 10, windup: 0.55, cd: 1.9, proj: { speed: 9, kind: 'orb', color: '#9f3', status: [['poison', 3, 3]], type: 'energy' } }, score: 60, xp: 7, poise: 12, pitch: 1.3, growl: 'shriek' },
  skitter: { name: 'Skitter', hp: 25, spd: 4.8, r: 0.22, behavior: 'fast', atk: { dmg: 7, range: 0.95, windup: 0.15, cd: 0.7, kb: 1 }, score: 30, xp: 3, poise: 4, pitch: 1.8, growl: 'shriek' },
  shellback: { name: 'Shellback', hp: 130, spd: 1.8, r: 0.38, behavior: 'defensive', armor: 0.15, frontBlock: 0.85, atk: { dmg: 16, range: 1.35, windup: 0.5, cd: 1.6, kb: 8 }, score: 90, xp: 10, poise: 60, mass: 2, pitch: 0.7, growl: 'growl',
    onHurt(a, src, dmg, o) { if (src && !o.unblockable && !o.sureHit && !o.dot && Math.abs(angDiff(a.a, angTo(a.x, a.y, o.x !== undefined ? o.x : src.x, o.y !== undefined ? o.y : src.y))) < 1.1 && !isStunned(a)) { if (!(a.shellT > Game.time)) { floatText(a.x, a.y, 'SHELL', '#9ab', 0.5); a.shellT = Game.time + 0.5; } Audio.play('block', 0.7, 0.4, a.x, a.y); const sa = src.owner || src; if (sa === Game.player) { Game.hitBlock = 0.2; if (!Game.shellHint) { Game.shellHint = true; Game.msg('Shellbacks block hits from the front — strike their sides or back', '#9ab', 4); } } return dmg * 0.15; } return dmg; } },
  brood: { name: 'Broodmother', hp: 110, spd: 1.5, r: 0.4, behavior: 'summoner', spawn: 'skitter', spawnCd: 4.5, maxSpawn: 4, keep: [5, 9], atk: { dmg: 10, range: 1.2, windup: 0.4, cd: 1.5 }, score: 120, xp: 14, poise: 40, mass: 2, pitch: 0.8, growl: 'growl' },
  brute: { name: 'Brute', hp: 260, spd: 1.9, r: 0.45, behavior: 'heavy', atk: { dmg: 28, range: 1.7, windup: 0.7, cd: 2.2, kb: 10, stag: 30 }, charge: { dmg: 30, cd: 6 }, slam: { dmg: 26, r: 2.4, cd: 7 }, score: 200, xp: 25, poise: 120, mass: 3, pitch: 0.55, growl: 'growl' },
  hexer: { name: 'Hexer', hp: 80, spd: 2.4, behavior: 'hexer', keep: [5, 9], atk: { dmg: 14, windup: 0.6, cd: 2.2, proj: { speed: 8, kind: 'orb', color: '#c6f', homing: 2, status: [['silence', 2], ['slow', 2, 0.3]] } }, score: 140, xp: 16, poise: 25, pitch: 1.4, growl: 'shriek' },
  dummy: { name: 'Training Dummy', hp: 500, spd: 0, behavior: 'dummy', score: 0, xp: 0, poise: 1e9, mass: 99, pitch: 1.2, init(a) { a.regenDummy = true; } },
  // summons (owned by players or enemies)
  hound: { name: 'Divine Hound', hp: 70, spd: 4.2, behavior: 'melee', atk: { dmg: 12, range: 1.1, windup: 0.18, cd: 0.8, kb: 2, status: [['bleed', 2, 2]] }, life: 20, poise: 15, pitch: 1.3, growl: 'growl' },
  nue: { name: 'Nue', hp: 50, spd: 4.5, fly: 0.55, behavior: 'flyer', atk: { dmg: 14, range: 1.2, windup: 0.3, cd: 1.3, type: 'elec', status: [['shock', 2]] }, life: 14, poise: 10, pitch: 1.6, growl: 'shriek' },
  polyp: { name: 'Polyp', hp: 30, spd: 4.0, r: 0.22, behavior: 'kamikaze', boom: { r: 1.6, dmg: 32 }, life: 8, poise: 5, pitch: 1.5, growl: 'shriek' },
  rika: { name: 'Rika', hp: 400, spd: 3.6, r: 0.55, behavior: 'heavy', atk: { dmg: 32, range: 1.9, windup: 0.35, cd: 1.0, kb: 9, stag: 30 }, slam: { dmg: 30, r: 2.4, cd: 4 }, life: 14, poise: 200, mass: 4, pitch: 0.6, growl: 'growl' },
  spirit: { name: 'Spirit', hp: 35, spd: 4.0, fly: 0.5, r: 0.22, behavior: 'flyer', atk: { dmg: 8, range: 1.0, windup: 0.2, cd: 0.9 }, life: 12, poise: 5, pitch: 1.7, growl: 'shriek' },
  worm: { name: 'Worm Spirit', hp: 90, spd: 2.6, behavior: 'melee', atk: { dmg: 16, range: 1.3, windup: 0.3, cd: 1.0, kb: 4, status: [['root', 0.5]] }, life: 12, poise: 30, pitch: 0.8, growl: 'growl' },
  leviathan: { name: 'Leviathan', hp: 320, spd: 3.0, r: 0.6, behavior: 'heavy', atk: { dmg: 30, range: 2.0, windup: 0.4, cd: 1.2, kb: 10, type: 'water', status: [['soak', 3]] }, life: 12, poise: 200, mass: 4, pitch: 0.5, growl: 'growl' },
  drone: { name: 'Turret', hp: 90, spd: 0, behavior: 'turret', atk: { dmg: 7, windup: 0.05, cd: 0.35, proj: { speed: 18, kind: 'orb', color: '#f44' } }, life: 15, poise: 1e9, mass: 99, pitch: 1.2 },
  minion: { name: 'Servant Curse', hp: 60, spd: 3.0, sprite: 'minion', behavior: 'melee', atk: { dmg: 12, range: 1.2, windup: 0.3, cd: 1.0, kb: 3 }, life: 20, poise: 15, pitch: 0.9, growl: 'growl' },
  // ---------------- bosses ----------------
  railmaw: {
    name: 'Rail Maw', boss: true, hp: 1800, spd: 2.3, r: 0.85, mass: 99, poise: 400, armor: 0.1, score: 3000, xp: 150, pitch: 0.5, growl: 'growl', immune: ['shock'],
    title: 'Devourer of the Last Train', music: 'boss',
    moves: [
      { name: 'Train Charge', w: 3, range: [3, 20], cd: 5, cast(a, t) { BossLib.charge(a, t, { speed: 13, dmg: 35, windup: 0.9, time: 1.1, col: '#ff3' }); } },
      { name: 'Acid Vomit', w: 3, range: [0, 9], cd: 3.5, cast(a, t) { BossLib.spray(a, t, { n: 7, spread: 0.9, speed: 9, dmg: 12, color: '#9f3', status: [['poison', 3, 4]], windup: 0.5 }); } },
      { name: 'Bite', w: 4, range: [0, 2.2], cd: 1.6, cast(a, t) { BossLib.swing(a, t, { dmg: 30, range: 2.3, arc: 1.4, windup: 0.45, kb: 10 }); } },
      { name: 'Brood', w: 1, range: [0, 30], cd: 14, phase: 1, cast(a) { BossLib.summon(a, 'skitter', 4); } },
    ],
    phases: [0.66, 0.33], onPhase(a, n) { a.spd *= 1.2; BossLib.summon(a, 'skitter', 3 + n); Game.msg('The Rail Maw shrieks!', '#ff3'); },
  },
  matron: {
    name: 'Matron Suture', boss: true, hp: 2100, spd: 2.6, r: 0.6, mass: 99, poise: 300, armor: 0.1, score: 3500, xp: 180, pitch: 0.9, growl: 'shriek', title: 'Head Nurse of Ward Seven', music: 'boss',
    moves: [
      { name: 'Scalpel Fan', w: 4, range: [2, 14], cd: 2.6, cast(a, t) { BossLib.spray(a, t, { n: 9, spread: 1.1, speed: 15, dmg: 11, color: '#cde', kind: 'knife', status: [['bleed', 3, 3]], windup: 0.45 }); } },
      { name: 'Surgery', w: 3, range: [0, 12], cd: 5, cast(a, t) { BossLib.blinkBehind(a, t); after(0.35, () => BossLib.swing(a, t, { dmg: 34, range: 2, arc: 1.6, windup: 0.25, kb: 6, status: [['bleed', 3, 5]] })); } },
      { name: 'Stitch Pull', w: 2, range: [0, 7], cd: 7, cast(a, t) { BossLib.tether(a, t, { dmg: 18, root: 1.2 }); } },
      { name: 'Patients', w: 1, range: [0, 30], cd: 13, cast(a) { BossLib.summon(a, 'lurker', 2); } },
      { name: 'Transfusion', w: 1, range: [4, 30], cd: 15, phase: 1, cast(a) { healActor(a, a.maxHp * 0.06); fxBurst(a.x, a.y, 0.8, 20, '#c11', 3); Audio.play('blood', 0.6, 1); } },
    ],
    phases: [0.6, 0.3], onPhase(a, n) { BossLib.summon(a, 'lurker', 2 + n); a.spd *= 1.15; Game.msg('"Visiting hours are OVER."', '#f88'); },
  },
  abbot: {
    name: 'Thousand-Eye Abbot', boss: true, hp: 2600, spd: 2.0, r: 0.7, mass: 99, poise: 350, armor: 0.15, score: 4500, xp: 230, pitch: 0.7, growl: 'growl', title: 'Keeper of the Thousand Steps', music: 'boss', en: 200, enRegen: 12,
    moves: [
      { name: 'Gaze Sweep', w: 3, range: [2, 14], cd: 5.5, cast(a, t) { BossLib.sweep(a, t, { dmg: 10, len: 13, dur: 1.4, arc: 1.6, color: '#ffd84a' }); } },
      { name: 'Eye Orbs', w: 3, range: [0, 16], cd: 3.2, cast(a, t) { BossLib.spray(a, t, { n: 5, spread: 1.6, speed: 7, dmg: 14, color: '#ffd84a', homing: 2.2, windup: 0.4, life: 4, status: [['mark', 3]] }); } },
      { name: 'Temple Bell', w: 2, range: [0, 4.5], cd: 4, cast(a, t) { BossLib.nova(a, { r: 4.2, dmg: 28, windup: 0.8, color: '#c9a23a', sound: 'bell', kb: 10 }); } },
      { name: 'Shift', w: 1, range: [0, 3], cd: 6, cast(a, t) { BossLib.blinkAway(a, t, 6); } },
    ],
    phases: [0.55, 0.25], onPhase(a, n) { Game.msg('The Abbot opens every eye...', '#ffd84a'); },
    domain: { name: 'Hall of Ten Thousand Gazes', type: 'domain', cost: 150, dur: 7, cd: 45, r: 7, strength: 85, color: '#ffd84a', color2: '#100a00', sky: 'void', wall: 'eyes',
      desc: 'Every surface opens an eye.', mech: 'Sure-hit 12 dmg/s and Mark. Every 2s the Gaze stuns anyone not guarding.',
      tick(D) { D.every(0.5, () => { for (const t of D.targets()) Dhit(D, t, 6, { status: [['mark', 1]] }); }); D.every2(2, () => { Audio.play('shriek', 0.5, 0.8); for (const t of D.targets()) { if (!t.guard.on) { Dstat(D, t, 'stun', 0.7); floatText(t.x, t.y, 'GAZED', '#ffd84a', 0.8); } else floatText(t.x, t.y, 'AVERTED', '#cde', 0.6); } }); } },
  },
  colossus: {
    name: 'Ashen Colossus', boss: true, hp: 3600, spd: 1.6, r: 1.0, mass: 99, poise: 600, armor: 0.25, score: 5500, xp: 280, pitch: 0.4, growl: 'growl', title: 'Heart of the Caldera', music: 'boss', immune: ['burn', 'lava'], en: 200, enRegen: 10,
    moves: [
      { name: 'Caldera Slam', w: 4, range: [0, 3.5], cd: 3.2, cast(a, t) { BossLib.nova(a, { r: 3.4, dmg: 38, windup: 0.9, color: '#ff6a10', type: 'fire', kb: 12, status: [['burn', 3, 6]] }); } },
      { name: 'Meteor Rain', w: 3, range: [0, 20], cd: 6, cast(a, t) { for (let i = 0; i < 6; i++) after(i * 0.25, () => AB.erupt(a, t.x + rand(-2.5, 2.5), t.y + rand(-2.5, 2.5), { r: 1.4, dmg: 26, delay: 0.9, color: '#ff4a10', type: 'fire', status: [['burn', 2, 6]] })); a.anim = 'atk'; a.animT = 0.6; } },
      { name: 'Lava Ring', w: 2, range: [0, 12], cd: 5, cast(a, t) { BossLib.ring(a, { n: 16, speed: 7, dmg: 16, color: '#ff6a10', type: 'fire', windup: 0.6, status: [['burn', 2, 5]] }); } },
      { name: 'Magma Lob', w: 3, range: [3, 16], cd: 2.8, cast(a, t) { BossLib.spray(a, t, { n: 3, spread: 0.5, speed: 10, dmg: 18, color: '#ff6a10', kind: 'fire', type: 'fire', windup: 0.4, explode: { r: 1.4, dmg: 16, type: 'fire', col: '#ff6a10' } }); } },
    ],
    phases: [0.5, 0.25], onPhase(a, n) { a.spd *= 1.15; Game.msg('The caldera erupts!', '#ff6a10'); for (let i = 0; i < 8; i++) { const ang = i / 8 * TAU; AB.erupt(a, a.x + Math.cos(ang) * 4, a.y + Math.sin(ang) * 4, { r: 1.5, dmg: 25, delay: 0.8, color: '#ff4a10', type: 'fire' }); } },
    domain: { name: 'Ashfall Crown', type: 'domain', cost: 160, dur: 7, cd: 50, r: 8, strength: 82, envTheme: 'volcano', color: '#ff6a10', color2: '#200600', sky: 'ember', wall: 'magma',
      desc: 'Burning ash falls without end.', mech: 'Sure-hit 12 fire dmg/s; eruptions chase every target.',
      tick(D) { D.every(0.5, () => { for (const t of D.targets()) Dhit(D, t, 6, { type: 'fire', status: [['burn', 1, 4]] }); }); D.every2(1.2, () => { for (const t of D.targets()) AB.erupt(D.caster, t.x, t.y, { r: 1.2, dmg: 18, delay: 0.6, color: '#ff4a10', type: 'fire', sureHit: true }); }); } },
  },
  sovereign: {
    name: 'The Hollow Sovereign', boss: true, hp: 4400, spd: 3.3, r: 0.5, mass: 99, poise: 500, armor: 0.15, score: 9000, xp: 450, pitch: 0.6, growl: 'growl', title: 'Throne of the Severed Domain', music: 'boss', en: 240, enRegen: 16, sorcLike: true,
    moves: [
      { name: 'Severance', w: 4, range: [2, 16], cd: 2.2, cast(a, t) { BossLib.spray(a, t, { n: 5, spread: 0.8, speed: 17, dmg: 15, color: '#b48cff', kind: 'slash', windup: 0.3, pierce: 1 }); } },
      { name: 'Phantom Step', w: 3, range: [0, 14], cd: 4, cast(a, t) { BossLib.blinkBehind(a, t); after(0.3, () => BossLib.swing(a, t, { dmg: 32, range: 2, arc: 1.6, windup: 0.2, kb: 8, unblockable: false })); } },
      { name: 'Void Orb', w: 2, range: [3, 20], cd: 7, cast(a, t) { BossLib.spray(a, t, { n: 1, speed: 5, dmg: 50, color: '#6a2aff', size: 2.2, r: 0.55, pierce: 99, windup: 0.7, life: 5, homing: 0.8 }); } },
      { name: 'Court of Curses', w: 1, range: [0, 30], cd: 16, cast(a) { BossLib.summon(a, 'hexer', 2); } },
      { name: 'Severing Nova', w: 2, range: [0, 4], cd: 5, cast(a) { BossLib.nova(a, { r: 3.6, dmg: 30, windup: 0.6, color: '#b48cff', kb: 12 }); } },
    ],
    phases: [0.6, 0.3], onPhase(a, n) { BossLib.summon(a, n === 1 ? 'hexer' : 'brute', n === 1 ? 2 : 1); a.spd *= 1.15; Game.msg(n === 1 ? '"You have earned my full attention."' : '"KNEEL."', '#b48cff', 3); },
    domain: { name: 'Throne of Severance', type: 'domain', cost: 200, dur: 8, cd: 35, r: 8, strength: 96, color: '#b48cff', color2: '#08020e', sky: 'void', wall: 'throne',
      desc: 'A throne room where every boundary is severed.', mech: 'Sure-hit severing: 20 dmg/s and slow. Counter with your own domain (clash) or a Hollow Veil.',
      tick(D) { D.every(0.5, () => { for (const t of D.targets()) { Dhit(D, t, 10, { status: [['slow', 0.6, 0.3]] }); fxLine(t.x - 0.5, t.y + 0.4, t.x + 0.5, t.y - 0.4, '#b48cff', 0.5, 3); } Audio.play('slash', 0.7, 0.35); }); } },
  },
};
// rough sprite keys for bosses
['railmaw', 'matron', 'abbot', 'colossus'].forEach(k => ENEMIES[k].sprite = k);
ENEMIES.sovereign.sprite = 'sovereign';
ENEMIES.sovereign.vis = { skin: '#cfc8d8', hair: '#1a0a2a', hairStyle: 'long', eyes: 'glow', eyeCol: '#b48cff', outfit: '#1a0a2a', accent: '#b48cff', fx: '#b48cff', weapon: 'sword', extra: ['crown', 'cape', 'stitches'], size: 1.6 };
const BOSS_LIST = ['railmaw', 'matron', 'abbot', 'colossus', 'sovereign'];

// Boss attack library (telegraphed so the player can react)
const BossLib = {
  face(a, t) { a.a = angTo(a.x, a.y, t.x, t.y); },
  windup(a, t, fn) { a.anim = 'atk'; a.animT = t + 0.2; a.ai.busy = t + 0.15; a.flashT = t; after(t, () => { if (!a.dead && !isStunned(a)) fn(); }); },
  swing(a, t, o) {
    BossLib.face(a, t); AB.zone({ x: a.x + Math.cos(a.a) * o.range * 0.5, y: a.y + Math.sin(a.a) * o.range * 0.5, r: o.range * 0.6, t: o.windup, kind: 'telegraph', color: '#f33' });
    BossLib.windup(a, o.windup, () => { BossLib.face(a, t); AB.melee(a, { dmg: o.dmg, range: o.range, arc: o.arc, kb: o.kb, stag: 25, status: o.status, sound: 'heavy', heavy: true, unblockable: o.unblockable }); });
  },
  spray(a, t, o) {
    BossLib.face(a, t);
    BossLib.windup(a, o.windup || 0.4, () => { BossLib.face(a, t); const lead = o.speed > 10 ? 0.15 : 0; a.a = angTo(a.x, a.y, t.x + (t.moveX || 0) * lead * 3, t.y + (t.moveY || 0) * lead * 3);
      AB.proj(a, { count: o.n, spread: o.spread || 0, speed: o.speed, dmg: o.dmg, kind: o.kind || 'orb', color: o.color, status: o.status, homing: o.homing, life: o.life || 2.5, explode: o.explode, type: o.type, size: o.size || 0.6, r: o.r || 0.18, pierce: o.pierce || 0, trail: true, target: o.homing ? true : false, sound: 'shoot', pitch: 0.6 }); });
  },
  ring(a, o) { BossLib.windup(a, o.windup || 0.5, () => { const s = a.a; for (let i = 0; i < o.n; i++) { a.a = s + i / o.n * TAU; AB.proj(a, { speed: o.speed, dmg: o.dmg, kind: 'fire', color: o.color, type: o.type, status: o.status, noAnim: true, sound: i ? null : 'fire', life: 3 }); } a.a = s; }); },
  nova(a, o) {
    AB.zone({ x: a.x, y: a.y, r: o.r, t: o.windup, kind: 'telegraph', color: o.color });
    BossLib.windup(a, o.windup, () => { AB.aoe(a, a.x, a.y, { r: o.r, dmg: o.dmg, kb: o.kb || 8, color: o.color, sound: o.sound || 'explode', shake: 0.7, type: o.type, status: o.status, stag: 30 }); });
  },
  charge(a, t, o) {
    BossLib.face(a, t); const ang = a.a; const L = 12;
    for (let s = 1; s < L; s += 1.2) { const x = a.x + Math.cos(ang) * s, y = a.y + Math.sin(ang) * s; if (mapSolid(Game.map, x | 0, y | 0)) break; AB.zone({ x, y, r: 0.7, t: o.windup, kind: 'telegraph', color: o.col || '#f33' }); }
    Audio.play('growl', 0.5, 1, a.x, a.y);
    BossLib.windup(a, o.windup, () => { a.a = ang; AB.dash(a, { ang, time: o.time, speed: o.speed, dmg: o.dmg, kb: 14, stag: 40, sound: 'dash' }); a.ai.busy = o.time + 0.2; });
  },
  sweep(a, t, o) {
    BossLib.face(a, t); const start = a.a - o.arc / 2; let k = 0; const steps = Math.round(o.dur / 0.1);
    BossLib.windup(a, 0.5, () => { a.ai.busy = o.dur + 0.2; for (let i = 0; i <= steps; i++) after(i * 0.1, () => { if (a.dead || isStunned(a)) return; a.a = start + o.arc * (i / steps); AB.beam(a, { dmg: o.dmg, len: o.len, width: 0.35, color: o.color, noAnim: true, sound: i % 3 ? null : 'laser' }); }); });
  },
  summon(a, type, n) { for (let i = 0; i < n; i++) { const ang = rand(0, TAU); let x = a.x + Math.cos(ang) * 1.5, y = a.y + Math.sin(ang) * 1.5; if (mapSolid(Game.map, x | 0, y | 0)) { x = a.x; y = a.y; } const s = addActor(makeCurse(type, x, y, a.team, { alert: true })); s.score = 10; s.xp = 1; fxBurst(x, y, 0.4, 14, '#a6f', 3); } Audio.play('summon', 0.7, 1, a.x, a.y); a.anim = 'cast'; a.animT = 0.5; },
  blinkBehind(a, t) { const ang = t.a + Math.PI; for (const d of [1.6, 1.1, 0.7]) { const x = t.x + Math.cos(ang) * d, y = t.y + Math.sin(ang) * d; if (!mapSolid(Game.map, x | 0, y | 0)) { AB.teleport(a, x, y); BossLib.face(a, t); Audio.play('swap', 0.6, 0.8, x, y); return; } } },
  blinkAway(a, t, d) { for (let k = 0; k < 8; k++) { const ang = rand(0, TAU); const x = t.x + Math.cos(ang) * d, y = t.y + Math.sin(ang) * d; if (!mapSolid(Game.map, x | 0, y | 0) && losClear(x, y, t.x, t.y)) { AB.teleport(a, x, y); return; } } },
  tether(a, t, o) { BossLib.windup(a, 0.4, () => { if (!losClear(a.x, a.y, t.x, t.y)) return; fxLine(a.x, a.y, t.x, t.y, '#c11', 0.6); hit(a, t, o.dmg, { kb: -8, status: [['root', o.root]] }); const ang = angTo(t.x, t.y, a.x, a.y); t.vx += Math.cos(ang) * 9; t.vy += Math.sin(ang) * 9; }); },
};
