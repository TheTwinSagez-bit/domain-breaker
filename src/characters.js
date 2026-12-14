// ===== characters.js — 30 data-driven playable fighters =====
// Each fighter: stats, visuals, 7 ability slots (primary, secondary, q, e, r, g, domain) + passive.
// Ability fields: name, desc, cd, cost, cast(a). Guard (g): type, red, parry, onParry/onBlock, press.
const FOCUS = { name: 'Focus', desc: 'Hold to channel and rapidly recover energy. You move slowly while focusing.', focus: true, cd: 0, cost: 0, cast() { } };
const guard = (o = {}) => Object.assign({ name: 'Guard', desc: 'Hold to block frontal damage (energy reinforced). Block just before impact to PARRY and stagger melee attackers.', type: 'guard', red: 0.6, parry: 1, cd: 0, cost: 0, cast() { } }, o);
const finisher = a => a.comboT > 0 && (a.combo % 4) === 3;
function meleeP(name, desc, dmg, o = {}) {
  return { name, desc, cd: o.cd || 0.34, cost: 0, cast(a) { AB.melee(a, Object.assign({ primary: true, dmg, finisher: finisher(a), sound: o.sound || 'swing', col: a.kit.vis.fx }, o)); } };
}
function shotP(name, desc, o) {
  return { name, desc, cd: o.cd || 0.3, cost: 0, ranged: true, cast(a) { AB.proj(a, Object.assign({ anim: 'primary' }, o, { dmg: o.dmg * (a.transform && a.transform.double ? 1 : 1) })); if (a.transform && a.transform.double) after(0.06, () => { if (!a.dead) AB.proj(a, Object.assign({ noAnim: true, sound: null }, o)); }); } };
}
function riftFx(a, t) {
  floatText(t.x, t.y, 'RIFT FLASH', '#ff2040', 1.2, true); Audio.play('rift', 1, 0.9); addShake(0.6);
  fxBurst(t.x, t.y, 0.5, 26, '#e01030', 6); addLight(t.x, t.y, 5, '#ff2040', 0.3);
  if (a === Game.player) { Game.run.rifts++; Progress.stat('rifts', 1); Progress.unlockAch('rift'); }
  if (a.kit.passive.onRift) a.kit.passive.onRift(a);
}
function cone(a, range, arc, fn) {
  const out = [];
  for (const t of queryActors(a.x, a.y, range)) {
    if (!canHit(a, t)) continue; if (Math.abs(angDiff(a.a, angTo(a.x, a.y, t.x, t.y))) > arc / 2 + 0.15) continue;
    if (!losClear(a.x, a.y, t.x, t.y)) continue; out.push(t); if (fn) fn(t);
  }
  fxCone(a, range, arc, a.kit ? a.kit.vis.fx : '#fff');
  return out;
}
function fxCone(a, range, arc, col) { for (let i = 0; i < 14 * Settings.s.particles + 4; i++) { const ang = a.a + rand(-arc / 2, arc / 2), d = rand(0.4, range); fxTrail(a.x + Math.cos(ang) * d, a.y + Math.sin(ang) * d, rand(0.2, 0.7), col, { life: 0.35 }); } }
function placeWallProps(a, kind, n, life, distAhead = 2) {
  const out = []; const px_ = -Math.sin(a.a), py_ = Math.cos(a.a);
  for (let i = 0; i < n; i++) {
    const off = (i - (n - 1) / 2) * 0.75; const x = a.x + Math.cos(a.a) * distAhead + px_ * off, y = a.y + Math.sin(a.a) * distAhead + py_ * off;
    if (mapSolid(Game.map, x | 0, y | 0)) continue;
    const p = addActor(makeProp(kind, x, y)); p.lifeT = life; p.ownerId = a.id; out.push(p); fxBurst(x, y, 0.5, 8, '#cef', 2);
  }
  return out;
}
// Mimicry: copy another kit's secondary, seeding any per-fighter state that technique relies on
function copyTech(a, kit) {
  if (a.data.copied === kit.secondary) return; a.data.copied = kit.secondary;
  if (kit.init) { const tmp = { data: {} }; kit.init(tmp); for (const k in tmp.data) if (!(k in a.data)) a.data[k] = tmp.data[k]; }
}
function self(a, dmg) { if (a.hp > dmg + 1) { a.hp -= dmg; floatText(a.x, a.y, '-' + dmg, '#c88', 0.5); } }
function stockSlot(a, key) { return a.data[key]; }

const CHARACTERS = [
  // 1 ------------------------------------------------------------------
  {
    id: 'jojo', name: 'Jojo', title: 'The Boundless', role: 'Spatial manipulation', diff: 4, pitch: 1.1,
    desc: 'A blindfolded prodigy who bends space itself. Controls the battlefield by pulling, repelling and erasing anything in range, protected by an untouchable field.',
    lore: 'Raised as the strongest of his generation, Jojo treats every fight like a lesson — for his opponent.',
    stats: { hp: 100, en: 160, regen: 11, speed: 1.05, crit: 0.08 },
    vis: { skin: '#f1d2b8', hair: '#eef4ff', hairStyle: 'spiky', eyes: 'blindfold', outfit: '#1b1f2e', accent: '#3a5aff', fx: '#7fd0ff', weapon: 'fists' },
    strengths: ['Best domain strength (100)', 'Infinity nullifies damage', 'Huge crowd control'], weaknesses: ['Low health', 'Infinity drains energy fast', 'Expensive techniques'],
    unlock: { type: 'campaign', v: 10 },
    primary: meleeP('Limitless Strikes', 'Fast space-warped punches. Every 4th hit is a finisher.', 13, { cd: 0.3, sound: 'punch' }),
    secondary: { name: 'Azure Pull', desc: 'Fires a blue point that implodes, dragging nearby enemies together.', cd: 1.6, cost: 12, cast(a) {
      const pull = p => AB.field(a, p.x, p.y, { r: 2.6, t: 0.6, pull: 8, dmg: 5, every: 0.2, color: '#4af' });
      AB.proj(a, { speed: 14, dmg: 12, kind: 'orb', color: '#3a8aff', r: 0.2, sound: 'orb', trail: true, light: true, onHit: pull, onWall: pull, onExpire: pull, life: 0.9 }); } },
    q: { name: 'Scarlet Repel', desc: 'A red orb that detonates in an outward blast, hurling enemies into walls.', cd: 6, cost: 28, cast(a) {
      AB.proj(a, { speed: 10, dmg: 10, kind: 'orb', color: '#ff3a3a', r: 0.3, size: 0.9, trail: true, light: true, sound: 'orb', pitch: 0.7, explode: { r: 2.4, dmg: 34, kb: 16, col: '#ff3a3a', type: 'energy' } }); } },
    e: { name: 'Hollow Violet', desc: 'Charge for 0.6s, then release an erasing sphere that pierces everything in its path.', cd: 16, cost: 65, cast(a) {
      AB.fp(a, 'cast', 0.7); Audio.play('cast', 0.6, 1, a.x, a.y);
      AB.channel(a, 0.6, 0.15, () => fxBurst(a.x + Math.cos(a.a) * 0.6, a.y + Math.sin(a.a) * 0.6, 0.5, 4, '#b05aff', 2), { onEnd() {
        AB.proj(a, { speed: 9, dmg: 90, kind: 'orb', color: '#a040ff', r: 0.6, size: 2.2, pierce: 99, kb: 10, stag: 60, life: 2.4, trail: '#d080ff', light: true, sound: 'void', reflectable: false, unblockable: true });
        addShake(0.5); } }); } },
    r: { name: 'Blink', desc: 'Instantly shift space to teleport forward up to 4 tiles.', cd: 3.5, cost: 8, cast(a) { AB.blink(a, 4); Audio.play('swap', 1.4, 0.6, a.x, a.y); } },
    g: guard({ name: 'Infinity', desc: 'Hold to stop ALL incoming attacks and projectiles. Continuously drains energy (18/s, more when struck).', type: 'infinity', drain: 18 }),
    passive: { name: 'Six Eyes', desc: 'Techniques cost 30% less energy. +5% critical chance.', mods(a, m) { m.costMul *= 0.7; } },
    domain: { name: 'Infinite Abyss', type: 'domain', cost: 140, dur: 5.5, cd: 60, r: 7, strength: 100, color: '#7fd0ff', color2: '#0a0a30', sky: 'void', wall: 'stars',
      desc: 'Floods the minds of everyone inside with infinite information. Enemies are paralysed and slowly crushed.',
      mech: 'Sure-hit: all enemies inside are stunned (bosses heavily slowed) and take 8 dmg/s.',
      tick(D, dt) { D.every(0.5, () => { for (const t of D.targets()) { if (t.boss) Dstat(D, t, 'slow', 0.6, 0.75); else Dstat(D, t, 'stun', 0.6); Dhit(D, t, 4); } }); } },
  },
  // 2 ------------------------------------------------------------------
  {
    id: 'kusuna', name: 'Kusuna', title: 'King of Calamity', role: 'Slashing and destruction', diff: 3, pitch: 0.8,
    desc: 'A four-eyed calamity who carves through crowds with invisible slashes. Sustains himself by feeding on the damage he deals.',
    lore: 'An ancient tyrant reborn in borrowed flesh. He does not fight — he dines.',
    stats: { hp: 120, en: 140, regen: 10, speed: 1.0, armor: 0.05, crit: 0.08, poise: 60 },
    vis: { skin: '#e8c6a8', hair: '#e88aa0', hairStyle: 'spiky', eyes: 'slit', eyeCol: '#c01020', outfit: '#f0ece0', accent: '#2a1a1a', fx: '#ff3a3a', weapon: 'claws', extra: ['marks', 'grin'] },
    strengths: ['High sustained damage', 'Lifesteal', 'Open domain cannot trap him'], weaknesses: ['Few defensive tools', 'Arrow requires precise aim'],
    unlock: { type: 'campaign', v: 10 },
    primary: meleeP('Rending Claws', 'Wide claw swipes that cause bleeding.', 14, { arc: 1.7, sound: 'slash', status: [['bleed', 2, 3]] }),
    secondary: { name: 'Dismantle', desc: 'A near-invisible cutting wave that pierces two targets.', cd: 0.7, cost: 8, cast(a) { AB.proj(a, { speed: 22, dmg: 14, kind: 'slash', color: '#ff4040', pierce: 2, r: 0.25, sound: 'slash', kb: 1 }); } },
    q: { name: 'Cleave', desc: 'A heavy rend that also deals 10% of the target\'s max health (up to 120).', cd: 5, cost: 20, cast(a) {
      AB.melee(a, { dmg: 20, range: 1.8, arc: 1.1, sound: 'slash', stag: 25, heavy: true, onHit: t => { if (t.kind !== 'prop') hit(a, t, Math.min(120, t.maxHp * 0.1), { type: 'true', noCrit: true, noKb: true, col: '#f33' }); } }); } },
    e: { name: 'Furnace Arrow', desc: 'Draw a flaming arrow (0.4s), then fire it for a huge burning explosion.', cd: 14, cost: 50, cast(a) {
      AB.fp(a, 'cast', 0.5); Audio.play('fire', 0.6, 0.7, a.x, a.y);
      AB.channel(a, 0.4, 0.1, () => fxTrail(a.x + Math.cos(a.a) * 0.5, a.y + Math.sin(a.a) * 0.5, 0.5, '#ff8a20'), { onEnd() { AB.proj(a, { speed: 17, dmg: 20, kind: 'arrow', color: '#ff7a18', r: 0.25, trail: '#ffb040', light: true, sound: 'fire', explode: { r: 3, dmg: 70, kb: 10, col: '#ff7a18', type: 'fire', status: [['burn', 4, 8]] } }); } }); } },
    r: FOCUS,
    g: guard({ red: 0.65, desc: 'Block frontal damage. A perfect parry answers with a free Dismantle.', onParry(a, src) { if (src && !src.dead) { const old = a.a; a.a = angTo(a.x, a.y, src.x, src.y); AB.proj(a, { speed: 22, dmg: 20, kind: 'slash', color: '#ff4040', pierce: 2, noAnim: true }); a.a = old; } } }),
    passive: { name: 'King\'s Appetite', desc: '+10% damage. Heals for 6% of damage dealt.', mods(a, m) { m.dmg *= 1.1; m.lifesteal += 0.06; } },
    domain: { name: 'Malevolent Sanctuary', type: 'open', cost: 120, dur: 6, cd: 60, r: 10, strength: 98, color: '#ff3a3a', color2: '#200404', sky: 'blood', wall: 'shrine',
      desc: 'An open domain: no barrier, a vast radius, and a storm of slashes against everything within.',
      mech: 'Sure-hit every 0.3s: Dismantle (7 dmg + bleed). Every 1.2s: Cleave (6% max HP). Destroys props. Open domains do not trap but gain +10% clash power.',
      tick(D, dt) {
        D.every(0.3, () => { for (const t of D.targets(true)) { Dhit(D, t, 7, { status: [['bleed', 2, 3]] }); fxLine(t.x - 0.4, t.y - 0.3, t.x + 0.4, t.y + 0.3, '#ff3030', 0.5, 4); } Audio.play('slash', rand(0.8, 1.3), 0.25); });
        D.every2(1.2, () => { for (const t of D.targets()) Dhit(D, t, Math.min(80, t.maxHp * 0.06), { type: 'true' }); });
      } },
  },
  // 3 ------------------------------------------------------------------
  {
    id: 'juyi', name: 'Juyi', title: 'The Unbreakable Vessel', role: 'Enhanced physical combat', diff: 1, pitch: 1.0, riftWindow: 0.12, aiRift: 0.12, immune: ['poison'],
    desc: 'A tireless brawler with monstrous physical power. The easiest fighter to land Rift Flashes with — and he grows stronger with each one.',
    lore: 'He swallowed something he shouldn\'t have. Now he fights so no one else has to.',
    stats: { hp: 140, en: 90, regen: 9, speed: 1.12, crit: 0.06, poise: 70 },
    vis: { skin: '#f0cba8', hair: '#d87a5a', hairStyle: 'messy', eyes: 'normal', eyeCol: '#6a3a1a', outfit: '#1a1a2a', accent: '#c8102e', fx: '#ff5050', weapon: 'fists', extra: ['scar'] },
    strengths: ['Widest Rift Flash window', 'High health and poise', 'Simple, strong melee'], weaknesses: ['Small energy pool', 'Weak at range'],
    unlock: { type: 'start' },
    primary: meleeP('Vessel Fists', 'Rapid punches. Time your next press to the closing ring for a RIFT FLASH.', 14, { cd: 0.3, sound: 'punch' }),
    secondary: { name: 'Divergent Fist', desc: 'A punch followed by a delayed second impact of cursed energy.', cd: 2, cost: 8, cast(a) {
      AB.melee(a, { dmg: 16, range: 1.5, sound: 'punch', onHit: t => after(0.25, () => { if (!t.dead) { hit(a, t, 16, { type: 'energy', kb: 5, stag: 20 }); fxBurst(t.x, t.y, 0.5, 12, '#5af', 3); Audio.play('heavy', 1.3, 0.6, t.x, t.y); } }) }); } },
    q: { name: 'Manji Kick', desc: 'Dash forward with a launching kick.', cd: 5, cost: 15, cast(a) { AB.dash(a, { time: 0.18, speed: 16, dmg: 22, kb: 12, stag: 25 }); } },
    e: { name: 'Rift Barrage', desc: 'A 1-second flurry of blows; each blow has a 30% chance to be a Rift Flash.', cd: 12, cost: 30, cast(a) {
      AB.channel(a, 1.0, 0.18, () => { const rf = chance(0.3); AB.melee(a, { dmg: rf ? 30 : 10, range: 1.6, arc: 1.4, noRift: true, stag: rf ? 30 : 10, crit: rf, sound: 'punch', onHit: t => { if (rf) riftFx(a, t); } }); }); } },
    r: FOCUS,
    g: guard({ parry: 1.3 }),
    passive: { name: 'Unbreakable Vessel', desc: 'Each Rift Flash permanently adds +5% damage for this fight (max 5 stacks). Immune to poison.', onRift(a) { a.data.vStacks = Math.min(5, (a.data.vStacks || 0) + 1); }, mods(a, m) { m.dmg *= 1 + 0.05 * (a.data.vStacks || 0); } },
    domain: { name: 'Soulbound Arena', type: 'domain', cost: 80, dur: 7, cd: 55, r: 6, strength: 70, color: '#ff5050', color2: '#1a0808', sky: 'blood', wall: 'ring',
      desc: 'A brawler\'s domain that binds souls to the ring. No one leaves until the fight is decided.',
      mech: 'Enemies inside become Soulbound (+50% damage taken, cannot dash). Juyi gains speed and a 4x wider Rift Flash window.',
      start(D) { D.caster.data.riftBonus = 4; }, end(D) { D.caster.data.riftBonus = 1; },
      tick(D) { addStatus(D.caster, 'haste', 0.5, 0.3); D.every(0.5, () => { for (const t of D.targets()) { Dstat(D, t, 'soulbound', 0.7); Dstat(D, t, 'vuln', 0.7, 0.5); } }); } },
  },
  // 4 ------------------------------------------------------------------
  {
    id: 'gemumi', name: 'Gemumi', title: 'Shadow Tamer', role: 'Shadow summoning', diff: 3, pitch: 1.0, summonDmg: 1.2, summonHp: 1.3,
    desc: 'Commands beasts born from his own shadow. Fights alongside hounds and a thunderbird while slipping between shadows.',
    lore: 'Quiet, stubborn and principled. He will save the people he chooses — no matter the cost.',
    stats: { hp: 95, en: 130, regen: 10, speed: 1.0 },
    vis: { skin: '#ecd0b8', hair: '#141414', hairStyle: 'spiky', eyes: 'normal', eyeCol: '#2a4a7a', outfit: '#121220', accent: '#4a4aa0', fx: '#6a5aff', weapon: 'blade' },
    strengths: ['Summons split enemy attention', 'Shadow Step escape', 'Strong area control'], weaknesses: ['Low health', 'Summons need setup'],
    unlock: { type: 'start' },
    primary: meleeP('Shadow Blade', 'A blade drawn from the shadows.', 12, { range: 1.5, sound: 'slash' }),
    secondary: { name: 'Divine Hound', desc: 'Summon a shadow hound (max 2) that hunts your enemies.', cd: 7, cost: 20, cast(a) { AB.summon(a, 'hound', { max: 2, life: 22 }); AB.fp(a, 'cast'); } },
    q: { name: 'Toad Tongue', desc: 'A shadow toad tongue that snags an enemy, stunning and dragging it to you.', cd: 6, cost: 15, cast(a) {
      AB.proj(a, { speed: 18, dmg: 8, kind: 'orb', color: '#4a8a4a', sound: 'water', onHit: (p, t) => { if (t.kind === 'prop') return; addStatus(t, 'stun', 0.9); const ang = angTo(t.x, t.y, a.x, a.y); const d = dist(a.x, a.y, t.x, t.y); t.vx += Math.cos(ang) * Math.min(12, d * 2.6) / t.mass; t.vy += Math.sin(ang) * Math.min(12, d * 2.6) / t.mass; } }); } },
    e: { name: 'Nue', desc: 'Summon a thunderbird (max 1) that dive-bombs enemies with shocks.', cd: 12, cost: 30, cast(a) { AB.summon(a, 'nue', { max: 1, life: 14 }); AB.fp(a, 'cast'); } },
    r: { name: 'Shadow Step', desc: 'Sink into shadow: teleport 5 tiles and become untargetable for 2s.', cd: 6, cost: 15, cast(a) { AB.blink(a, 5); a.data.invis = 2; Audio.play('dodge', 0.6, 0.8, a.x, a.y); } },
    g: guard(),
    passive: { name: 'Ten Shadows', desc: 'Summons deal +20% damage and have +30% health.', tick(a, dt) { if (a.data.invis > 0) a.data.invis -= dt; } },
    domain: { name: 'Chimera Shadow Realm', type: 'domain', cost: 110, dur: 8, cd: 60, r: 7, strength: 65, color: '#6a5aff', color2: '#05030c', sky: 'void', wall: 'shadow',
      desc: 'The floor becomes a bottomless sea of shadow from which endless beasts emerge.',
      mech: 'Spawns a shadow hound every second (up to 6). Enemies sink (40% slow). Shadow Step has no cooldown and Gemumi regenerates.',
      tick(D) { D.caster.cd.r = 0; addStatus(D.caster, 'regen', 0.5, 3); D.every(1, () => { if (D.caster.summons.filter(s => !s.dead).length < 6) { const s = AB.summon(D.caster, 'hound', { max: 8, life: D.left() + 1, at: D.randPoint() }); } }); D.every2(0.5, () => { for (const t of D.targets()) Dstat(D, t, 'slow', 0.6, 0.4); }); } },
  },
  // 5 ------------------------------------------------------------------
  {
    id: 'yuto', name: 'Yuto', title: 'The Devoted', role: 'Spirit companion and technique copying', diff: 4, pitch: 0.95,
    desc: 'Bottomless reserves and a vengeful spirit companion. Copies the techniques of sorcerers who strike him.',
    lore: 'A promise made as a child became a curse. He keeps it anyway.',
    stats: { hp: 110, en: 200, regen: 14, speed: 1.0 },
    vis: { skin: '#ecd2bc', hair: '#20222a', hairStyle: 'messy', eyes: 'normal', eyeCol: '#1a1a3a', outfit: '#e8e8ee', accent: '#2a2a3a', fx: '#d8d8ff', weapon: 'katana' },
    strengths: ['Largest energy pool', 'Self-healing', 'Copies enemy techniques'], weaknesses: ['Copy depends on the opponent', 'Slow ultimate summon'],
    unlock: { type: 'duel', v: 'yuto' },
    init(a) { a.data.copied = null; },
    primary: meleeP('Cursed Katana', 'Energy-reinforced sword strikes.', 15, { range: 1.6, sound: 'slash' }),
    secondary: { name: 'Mimicry', desc: 'Use the secondary technique copied from the last sorcerer you fought. Without a copy: a piercing spirit lance.', cd: 2.5, cost: 18, cast(a) {
      const c = a.data.copied; if (c && c !== a.kit.secondary) { c.cast(a, c); floatText(a.x, a.y, 'COPY: ' + c.name, '#d8d8ff', 0.8); }
      else AB.beam(a, { dmg: 30, len: 12, color: '#d8d8ff', color2: '#fff', pierce: true, width: 0.3 }); } },
    q: { name: 'Rika\'s Grasp', desc: 'Your spirit companion slams a giant hand down at the target area.', cd: 7, cost: 25, cast(a) { const p = AB.point(a, 10); AB.erupt(a, p.x, p.y, { r: 2, dmg: 40, delay: 0.35, color: '#e0e0ea', status: [['stun', 0.6]], kb: 6, sound: 'heavy' }); AB.fp(a, 'cast'); } },
    e: { name: 'Manifest Rika', desc: 'Fully manifest your spirit companion for 14 seconds.', cd: 30, cost: 60, cast(a) { AB.summon(a, 'rika', { max: 1, life: 14 }); AB.fp(a, 'cast', 0.5); addShake(0.4); } },
    r: FOCUS,
    g: guard({ red: 0.65 }),
    passive: { name: 'Boundless Reserve', desc: 'While above 50% energy, regenerate 2 HP/s. Copies the secondary technique of sorcerers who hit you or whom you hit.',
      mods(a, m) { if (a.en > a.maxEn * 0.5) m.regen += 2; },
      onHurt(a, src, dmg) { if (src && src.kind === 'sorc' && src.kit && src.kit.secondary && src.kit.id !== 'yuto') copyTech(a, src.kit); return dmg; },
      onHit(a, t) { if (t.kind === 'sorc' && t.kit && t.kit.secondary && t.kit.id !== 'yuto') copyTech(a, t.kit); } },
    domain: { name: 'Eternal Devotion', type: 'domain', cost: 160, dur: 8, cd: 60, r: 7, strength: 90, color: '#d8d8ff', color2: '#101018', sky: 'void', wall: 'swords',
      desc: 'A field of countless katanas, each carrying a copied technique, with Rika fully manifest.',
      mech: 'Katanas strike every enemy inside every 0.6s (12 dmg + bleed). Yuto\'s cooldowns are 75% shorter and techniques cost half. Rika manifests for the duration.',
      start(D) { AB.summon(D.caster, 'rika', { max: 1, life: D.def.dur }); },
      tick(D) { addBuff(D.caster, 'devotion', 0.5, { cdMul: 0.25, costMul: 0.5 }); D.every(0.6, () => { for (const t of D.targets()) { Dhit(D, t, 12, { status: [['bleed', 2, 3]] }); fxLine(t.x, t.y - 0.6, t.x, t.y, '#eef', 0.9, 5); } Audio.play('slash', 1.5, 0.3); }); } },
  },
  // 6 ------------------------------------------------------------------
  {
    id: 'nobira', name: 'Nobira', title: 'The Straw Effigy', role: 'Resonance attacks', diff: 2, pitch: 1.25,
    desc: 'Pins enemies with cursed nails, then detonates them all at once through resonance — damage that strikes the soul.',
    lore: 'A country girl who came to the city for one reason: to be herself, loudly.',
    stats: { hp: 90, en: 110, regen: 10, speed: 1.05 },
    vis: { skin: '#f2d4bc', hair: '#c8783a', hairStyle: 'bob', eyes: 'normal', eyeCol: '#6a3a1a', outfit: '#1a1a26', accent: '#c9a23a', fx: '#ff8ac0', weapon: 'hammer' },
    strengths: ['Soul damage ignores armor', 'Great at mid range', 'Traps for zoning'], weaknesses: ['Low health', 'Damage needs setup'],
    unlock: { type: 'start' },
    primary: meleeP('Hammer', 'Heavy hammer blows.', 16, { cd: 0.42, sound: 'punch', kb: 3 }),
    secondary: { name: 'Nail Shot', desc: 'Flick three nails that embed in enemies (stacking Nails).', cd: 0.9, cost: 6, cast(a) { AB.proj(a, { count: 3, spread: 0.18, speed: 18, dmg: 6, kind: 'nail', color: '#c8c8d0', status: [['nail', 14]], sound: 'shoot', pitch: 1.4 }); } },
    q: { name: 'Resonance', desc: 'Strike the straw doll: every nailed enemy takes 14 soul damage per nail, echoing 30% to other nailed foes.', cd: 5, cost: 18, cast(a) {
      const ts = Game.actors.filter(t => !t.dead && t.st.nail && canHit(a, t) && dist(a.x, a.y, t.x, t.y) < 18);
      AB.fp(a, 'cast', 0.4); Audio.play('bell', 1.8, 0.8);
      if (!ts.length) { if (a === Game.player) Game.msg('No nailed targets', '#c9a', 0.8); return; }
      let total = 0; for (const t of ts) { const n = t.st.nail.stacks; delete t.st.nail; const d = hit(a, t, 14 * n, { type: 'soul', stag: 8 * n, col: '#ff8ac0' }); total += d; fxBurst(t.x, t.y, 0.5, 14, '#ff8ac0', 4); }
      if (ts.length > 1) for (const t of ts) if (!t.dead) hit(a, t, total * 0.3 / ts.length, { type: 'soul', noCrit: true, col: '#ff8ac0' }); } },
    e: { name: 'Hairpin', desc: 'Scatter five nails that stick where they land and explode after a moment.', cd: 10, cost: 25, cast(a) {
      const boom = p => { const x = p.x, y = p.y; AB.zone({ x, y, r: 0.4, t: 1, kind: 'pin', color: '#ff8ac0' }); after(1, () => AB.aoe(a, x, y, { r: 1.6, dmg: 30, color: '#ff8ac0', sound: 'explode', type: 'soul' })); };
      AB.proj(a, { count: 5, spread: 0.7, speed: 13, dmg: 8, kind: 'nail', color: '#ff8ac0', life: 0.6, onHit: boom, onWall: boom, onExpire: boom }); } },
    r: FOCUS,
    g: guard(),
    passive: { name: 'Straw Grit', desc: 'Below 30% health, take 20% less damage.', onHurt(a, s, dmg) { return a.hp < a.maxHp * 0.3 ? dmg * 0.8 : dmg; } },
    domain: { name: 'Resonating Nightmare', type: 'domain', cost: 100, dur: 6, cd: 55, r: 6, strength: 55, color: '#ff8ac0', color2: '#1a0610', sky: 'blood', wall: 'dolls',
      desc: 'A shrine of straw effigies, each bound to an enemy inside.',
      mech: 'Adds a Nail to every enemy every 0.5s. Every 2s, an automatic Resonance deals 10 soul damage per Nail.',
      tick(D) { D.every(0.5, () => { for (const t of D.targets()) Dstat(D, t, 'nail', 10); }); D.every2(2, () => { for (const t of D.targets()) if (t.st.nail) { const n = t.st.nail.stacks; delete t.st.nail; Dhit(D, t, 10 * n, { type: 'soul' }); fxBurst(t.x, t.y, 0.5, 14, '#ff8ac0', 4); } Audio.play('bell', 1.6, 0.6); }); } },
  },
  // 7 ------------------------------------------------------------------
  {
    id: 'jogo', name: 'Jogo', title: 'The Living Caldera', role: 'Volcanic fire', diff: 2, pitch: 0.7, immune: ['burn', 'lava'],
    desc: 'A volcanic curse who fights entirely at range with fire bolts, insects of flame, eruptions and a devastating meteor.',
    lore: 'Born from humanity\'s fear of the earth itself. Short-tempered, and it shows.',
    stats: { hp: 100, en: 150, regen: 12, speed: 1.0 },
    vis: { skin: '#d8d0b8', hair: '#3a2a20', hairStyle: 'volcano', eyes: 'glow', eyeCol: '#ff6a10', outfit: '#e8e0c8', accent: '#8a2a10', fx: '#ff6a10', weapon: 'fists', extra: ['robe'] },
    strengths: ['Ranged primary attack', 'Huge area damage', 'Immune to burn and lava'], weaknesses: ['Weak in melee', 'Meteor is slow to land'],
    unlock: { type: 'campaign', v: 9 },
    primary: shotP('Ember Bolt', 'Rapid bolts of flame that ignite targets.', { cd: 0.3, speed: 16, dmg: 10, kind: 'fire', color: '#ff6a10', type: 'fire', status: [['burn', 2, 4]], trail: '#ffb040', sound: 'fire', pitch: 1.6 }),
    secondary: { name: 'Ember Insects', desc: 'Release three homing fire insects that burst on contact.', cd: 2.2, cost: 14, cast(a) { AB.proj(a, { count: 3, spread: 0.8, speed: 9, homing: 4, dmg: 8, kind: 'fire', color: '#ff8a20', type: 'fire', life: 3, trail: true, explode: { r: 1, dmg: 10, type: 'fire', col: '#ff8a20', kb: 2, status: [['burn', 2, 4]] }, stagger: 0.08, target: true, sound: 'fire' }); } },
    q: { name: 'Eruption', desc: 'Magma bursts from the ground at the target point.', cd: 6, cost: 25, cast(a) { const p = AB.point(a, 10); AB.erupt(a, p.x, p.y, { r: 1.9, dmg: 40, delay: 0.5, color: '#ff6a10', type: 'fire', status: [['burn', 3, 8]], kb: 8 }); AB.fp(a, 'cast'); } },
    e: { name: 'Maximum: Meteor', desc: 'Call down a colossal meteor (1.2s delay) — enormous damage in a wide area.', cd: 22, cost: 70, cast(a) {
      const p = AB.point(a, 12); AB.erupt(a, p.x, p.y, { r: 3.6, dmg: 120, delay: 1.2, color: '#ff3a10', type: 'fire', status: [['burn', 5, 10]], kb: 14, stag: 80, shake: 1 }); AB.fp(a, 'cast', 0.6); Audio.play('void', 0.5, 0.6); } },
    r: FOCUS,
    g: guard({ name: 'Magma Skin', desc: 'Block frontal damage. Melee attackers who strike your guard are set ablaze.', red: 0.55, onBlock(a, src, o) { if (src && o.melee) addStatus(src, 'burn', 3, 8, a); } }),
    passive: { name: 'Disaster Flame', desc: '+15% damage against burning targets. Immune to burn and lava.', modOut(a, t, dmg) { return t.st.burn ? dmg * 1.15 : dmg; } },
    domain: { name: 'Mountain of Inferno', type: 'domain', cost: 130, dur: 7, cd: 60, r: 7, strength: 80, envTheme: 'volcano', color: '#ff6a10', color2: '#2a0800', sky: 'ember', wall: 'magma',
      desc: 'The interior of an active volcano. Heat alone is lethal.',
      mech: 'Sure-hit heat: 14 fire dmg/s + burn. Every 1.1s an eruption targets a random enemy. +15% clash power in volcanic areas.',
      tick(D) { D.every(0.5, () => { for (const t of D.targets()) Dhit(D, t, 7, { type: 'fire', status: [['burn', 2, 4]] }); }); D.every2(1.1, () => { const ts = D.targets(); if (ts.length) { const t = choice(ts); AB.erupt(D.caster, t.x, t.y, { r: 1.5, dmg: 30, delay: 0.4, color: '#ff6a10', type: 'fire', sureHit: true }); } }); } },
  },
  // 8 ------------------------------------------------------------------
  {
    id: 'mihato', name: 'Mihato', title: 'The Patchwork Soul', role: 'Body and soul manipulation', diff: 3, pitch: 1.05,
    desc: 'Reshapes souls by touch. Deals soul damage that permanently erodes maximum health, regenerates constantly and shrugs off ordinary hits.',
    lore: 'A curse born of human hatred for one another. Endlessly curious. Endlessly cruel.',
    stats: { hp: 110, en: 130, regen: 10, speed: 1.05 },
    vis: { skin: '#d8d8e0', hair: '#6a7a9a', hairStyle: 'long', eyes: 'normal', eyeCol: '#5a9aaa', outfit: '#2a2a3a', accent: '#8a6a9a', fx: '#b070d0', weapon: 'blade', extra: ['stitches', 'grin'] },
    strengths: ['Constant regeneration', 'Resists non-soul damage', 'Max-health erosion'], weaknesses: ['Vulnerable to soul damage', 'Short range'],
    unlock: { type: 'campaign', v: 5 },
    primary: meleeP('Shapeshift Blade', 'An arm reshaped into a long blade.', 14, { range: 1.75, sound: 'slash' }),
    secondary: { name: 'Transfigured Spawn', desc: 'Toss out a mutated polyp (max 3) that charges an enemy and bursts.', cd: 3, cost: 14, cast(a) { AB.summon(a, 'polyp', { max: 3, life: 8 }); AB.fp(a, 'cast'); } },
    q: { name: 'Soul Touch', desc: 'Touch the soul directly: 30 soul damage and Mutation (slowed, +25% damage taken).', cd: 7, cost: 22, cast(a) { AB.melee(a, { dmg: 30, range: 1.5, type: 'soul', status: [['mutated', 4]], sound: 'blood', col: '#b070d0', stag: 20 }); } },
    e: { name: 'Body Repel', desc: 'Spikes erupt from your body, damaging and repelling everything nearby.', cd: 8, cost: 20, cast(a) { AB.aoe(a, a.x, a.y, { r: 2.3, dmg: 28, kb: 10, color: '#b070d0', sound: 'blood', stag: 20 }); AB.fp(a, 'cast'); } },
    r: { name: 'Reshape', desc: 'Reconstruct your body: heal 30% of max health.', cd: 18, cost: 25, cast(a) { AB.heal(a, a.maxHp * 0.3); AB.fp(a, 'cast'); } },
    g: guard({ red: 0.55 }),
    passive: { name: 'Idle Transfiguration', desc: 'Regenerate 2 HP/s. Non-soul damage taken is reduced by 20%.', mods(a, m) { m.regen += 2; }, onHurt(a, s, dmg, o) { return o.type === 'soul' ? dmg * 1.15 : dmg * 0.8; } },
    domain: { name: 'Realm of Mutation', type: 'domain', cost: 120, dur: 6, cd: 60, r: 6.5, strength: 85, color: '#b070d0', color2: '#100818', sky: 'void', wall: 'hands',
      desc: 'A cathedral of grasping hands. Every soul inside is within reach.',
      mech: 'Sure-hit soul touch: 18 soul dmg/s (erodes max health) and constant Mutation.',
      tick(D) { D.every(0.5, () => { for (const t of D.targets()) Dhit(D, t, 9, { type: 'soul', status: [['mutated', 1]] }); }); } },
  },
  // 9 ------------------------------------------------------------------
  {
    id: 'hikaro', name: 'Hikaro', title: 'The High Roller', role: 'Probability and regeneration', diff: 3, pitch: 1.0,
    desc: 'A gambler whose fortunes swing wildly. Lands a jackpot in his domain and becomes, briefly, impossible to kill.',
    lore: 'Suspended for running an underground fight club. Has never once walked away from a table.',
    stats: { hp: 120, en: 120, regen: 10, speed: 1.05 },
    vis: { skin: '#e8c8a8', hair: '#d8d0b0', hairStyle: 'slick', eyes: 'normal', eyeCol: '#3a3a2a', outfit: '#2a3a2a', accent: '#c9a23a', fx: '#40ff90', weapon: 'fists', extra: ['grin'] },
    strengths: ['Jackpot grants near-immortality', 'Bouncing ranged primary', 'Random buffs'], weaknesses: ['Unreliable', 'Mediocre without jackpot'],
    unlock: { type: 'survival', v: 10 },
    primary: shotP('Pachinko Shot', 'Fire steel balls that ricochet off walls.', { cd: 0.22, speed: 17, dmg: 7, kind: 'ball', color: '#ccd', bounce: 2, sound: 'coin', pitch: 0.8 }),
    secondary: { name: 'Rough Energy', desc: 'A spray of crude energy. Each pellet that hits has a 10% chance to refund 5 energy.', cd: 1.4, cost: 10, cast(a) { AB.proj(a, { count: 6, spread: 0.5, speed: 14, dmg: 6, kind: 'orb', color: '#40ff90', life: 0.6, onHit: () => { if (chance(0.1)) { a.en = Math.min(a.maxEn, a.en + 5); Audio.play('coin', 1.2, 0.3); } } }); } },
    q: { name: 'Shutter Doors', desc: 'Summon slamming doors at the target point: damage and stun.', cd: 7, cost: 20, cast(a) { const p = AB.point(a, 9); AB.erupt(a, p.x, p.y, { r: 1.6, dmg: 34, delay: 0.35, color: '#9aa', status: [['stun', 1.0]], kb: 2, sound: 'door' }); AB.fp(a, 'cast'); } },
    e: { name: 'Fever Spin', desc: 'Spin the reels: a random buff — haste & damage, full energy, heal, a Riichi (better jackpot odds), or nothing.', cd: 10, cost: 20, cast(a) {
      const r = Math.random(); AB.fp(a, 'cast'); Audio.play('jackpot', 0.8, 0.5);
      if (r < 0.3) { addBuff(a, 'fever', 6, { spd: 1.3, dmg: 1.25 }); floatText(a.x, a.y, 'FEVER!', '#40ff90', 1); }
      else if (r < 0.55) { a.en = a.maxEn; floatText(a.x, a.y, 'ENERGY MAX', '#6cf', 1); }
      else if (r < 0.75) { AB.heal(a, 35); floatText(a.x, a.y, 'LUCKY HEAL', '#4f8', 1); }
      else if (r < 0.9) { a.data.fever = (a.data.fever || 0) + 1; floatText(a.x, a.y, 'RIICHI x' + a.data.fever, '#ffd84a', 1); }
      else floatText(a.x, a.y, 'MISS...', '#888', 1); } },
    r: FOCUS,
    g: guard(),
    passive: { name: 'Gambler\'s Spirit', desc: 'Every hit has a 2% chance to trigger a mini-jackpot (+15 HP, +10 energy). Jackpot state persists after the domain ends.',
      onHit(a) { if (chance(0.02)) { healActor(a, 15); a.en = Math.min(a.maxEn, a.en + 10); floatText(a.x, a.y, 'MINI JACKPOT', '#ffd84a', 0.9); Audio.play('coin'); } },
      tick(a, dt) { if (a.data.jackpotT > 0) { a.data.jackpotT -= dt; a.en = a.maxEn; healActor(a, a.maxHp * 0.3 * dt, true); if (Math.random() < 0.3) fxTrail(a.x + rand(-0.3, 0.3), a.y + rand(-0.3, 0.3), rand(0, 0.9), '#40ff90'); } },
      mods(a, m) { if (a.data.jackpotT > 0) { m.costMul = 0; m.cdMul *= 0.5; } } },
    domain: { name: 'Immortal Jackpot', type: 'domain', cost: 110, dur: 8, cd: 55, r: 6, strength: 75, color: '#40ff90', color2: '#06140a', sky: 'night', wall: 'slots',
      desc: 'A neon pachinko parlour. The reels spin every 1.6 seconds. Hit the jackpot and you cannot die.',
      mech: 'Every roll fires steel balls at enemies (10 dmg) and may hit JACKPOT (odds rise each roll and with Riichi). Jackpot: 15s of infinite energy and 30% max-HP regeneration per second. Enemies inside are dazzled (30% slow).',
      start(D) { D.data.rolls = 0; },
      tick(D) {
        D.every(0.5, () => { for (const t of D.targets()) Dstat(D, t, 'slow', 0.6, 0.3); });
        D.every2(1.6, () => {
          const a = D.caster; D.data.rolls++; for (const t of D.targets()) Dhit(D, t, 10); Audio.play('coin', 1, 0.6);
          const p = 0.2 + 0.09 * D.data.rolls + 0.1 * (a.data.fever || 0);
          if (!(a.data.jackpotT > 0) && Math.random() < p) { a.data.jackpotT = 15; a.data.fever = 0; Game.banner = { text: 'JACKPOT!!', sub: '15s of immortality', col: '#40ff90', t: 2.5 }; Audio.play('jackpot'); fxBurst(a.x, a.y, 0.5, 40, '#40ff90', 6); if (a === Game.player) Progress.unlockAch('jackpot'); }
          else if (!(a.data.jackpotT > 0)) floatText(a.x, a.y, ['7 - 3 - 7', 'BAR - 7 - BAR', '3 - 3 - 1', '7 - 7 - 1'][D.data.rolls % 4], '#ffd84a', 1);
        }); } },
  },
  // 10 -----------------------------------------------------------------
  {
    id: 'taji', name: 'Taji', title: 'The Sorcerer Killer', role: 'Superhuman weapons combat', diff: 3, pitch: 0.85, pierceTech: true, sureHitMul: 0.5, immune: ['silence'], critMul: 2.0,
    desc: 'Born with zero cursed energy and a body beyond human limits. His spear dispels techniques, and domains barely register his presence.',
    lore: 'A hunter for hire with nothing left to lose — and nothing that can be taken from him.',
    stats: { hp: 150, en: 0, regen: 0, speed: 1.3, armor: 0.15, crit: 0.12, poise: 65 },
    vis: { skin: '#e0c0a0', hair: '#101010', hairStyle: 'messy', eyes: 'normal', eyeCol: '#2a2a2a', outfit: '#1e1e22', accent: '#4a4a4a', fx: '#c0c0c0', weapon: 'polearm', extra: ['scar'], bulk: 2 },
    strengths: ['No energy needed', 'Domains deal 50% to him', 'Spear pierces Infinity and barriers'], weaknesses: ['Cannot clash domains', 'Ultimate needs adrenaline'],
    unlock: { type: 'duel', v: 'taji' },
    primary: { name: 'Inverted Spear', desc: 'Spear thrusts that dispel buffs and shields and pierce technique-based defences.', cd: 0.36, cost: 0, cast(a) {
      AB.melee(a, { primary: true, dmg: 17, range: 1.8, arc: 1.0, sound: 'slash', finisher: finisher(a), unblockable: !!(a.transform), onHit: t => { if (t.kind === 'prop') return; t.buffs = t.buffs.filter(b => b.id === 'ult' || b.id === 'zone'); delete t.st.shield; if (t.kind === 'summon') hit(a, t, 17, { type: 'true', noCrit: true }); } }); } },
    secondary: { name: 'Chain Whip', desc: 'Lash the chain for a long-reaching strike.', cd: 1.2, cost: 0, cast(a) { AB.melee(a, { dmg: 18, range: 3.4, arc: 0.55, kb: 4, sound: 'swing', pitch: 0.7 }); } },
    q: { name: 'Playful Cloud', desc: 'A three-hit staff combo with crushing knockback.', cd: 6, cost: 0, cast(a) { AB.channel(a, 0.6, 0.2, () => AB.melee(a, { dmg: 20, kb: 7, stag: 25, heavy: true, range: 1.6, sound: 'punch' })); } },
    e: { name: 'Knife Fan', desc: 'Throw five knives that cause bleeding.', cd: 5, cost: 0, cast(a) { AB.proj(a, { count: 5, spread: 0.5, speed: 21, dmg: 9, kind: 'knife', color: '#ccd', status: [['bleed', 3, 4]], sound: 'swing' }); } },
    r: { name: 'Hunter\'s Sense', desc: 'Mark every enemy within 12 tiles (+20% damage taken) and gain a burst of speed.', cd: 15, cost: 0, cast(a) { for (const t of Game.actors) if (isEnemyOf(a, t) && dist(a.x, a.y, t.x, t.y) < 12) addStatus(t, 'mark', 6); addStatus(a, 'haste', 3, 0.25); fxRing(a.x, a.y, 4, '#ccc'); Audio.play('cast', 0.6, 0.6); } },
    g: guard({ name: 'Parry Stance', desc: 'Guard with a very wide perfect-parry window.', red: 0.5, parry: 2.2 }),
    passive: { name: 'Heavenly Restriction', desc: 'No cursed energy: techniques only have cooldowns. Sure-hit domain effects deal 50%. Immune to silence. Builds Adrenaline by fighting.' },
    domain: { name: 'Heavenly Awakening', type: 'transform', adren: true, cost: 0, dur: 10, cd: 30, strength: 0, color: '#e0e0e0',
      desc: 'Push the restricted body past its last limit.',
      mech: 'Requires 100 Adrenaline (gained by dealing/taking damage). 10s: +50% speed, +60% damage, +30% crit, 10% lifesteal, unblockable spear, immune to crowd control and knockback.',
      start(D) { const a = D.caster; a.transform = { id: 'awaken', ccImmune: true, kbImmune: true }; addBuff(a, 'ult', D.def.dur, { spd: 1.5, dmg: 1.6, crit: 0.3, lifesteal: 0.1 }, { onEnd: x => { x.transform = null; } }); } },
  },
  // 11 -----------------------------------------------------------------
  {
    id: 'mika', name: 'Mika', title: 'The Restricted Blade', role: 'Enhanced physical and weapons combat', diff: 3, pitch: 1.15, sureHitMul: 0.6,
    desc: 'A weapons master without cursed energy. Swaps between katana, naginata and mace, and stores blocked damage in her lance.',
    lore: 'Her family told her she was nothing. She intends to prove them catastrophically wrong.',
    stats: { hp: 140, en: 0, regen: 0, speed: 1.2, armor: 0.1, crit: 0.08, poise: 55 },
    vis: { skin: '#ecd0b4', hair: '#1a3a2a', hairStyle: 'ponytail', eyes: 'normal', eyeCol: '#2a3a2a', outfit: '#1a2a1a', accent: '#6a8a3a', fx: '#8aff60', weapon: 'naginata', extra: ['glasses'] },
    strengths: ['Three weapon styles', 'No energy needed', 'Resists domains'], weaknesses: ['Cannot clash domains', 'Requires weapon management'],
    unlock: { type: 'start' },
    init(a) { a.data.weapon = 0; a.data.stored = 0; },
    primary: { name: 'Arsenal', desc: 'Katana: fast bleeding cuts. Naginata: long reach. Mace: slow, staggering, heavy knockback.', cd: 0.3, cost: 0, cast(a) {
      const W = [{ dmg: 12, cd: 0.26, range: 1.5, status: [['bleed', 2, 3]], sound: 'slash' }, { dmg: 15, cd: 0.38, range: 2.2, arc: 0.9, sound: 'swing' }, { dmg: 24, cd: 0.55, range: 1.5, stag: 30, kb: 8, heavy: true, sound: 'punch' }];
      const all = a.transform && a.transform.allWeapons; const w = W[a.data.weapon];
      AB.melee(a, Object.assign({ primary: true, finisher: finisher(a) }, w, all ? { dmg: 22, range: 2.2, status: [['bleed', 2, 3]], stag: 25, kb: 6 } : {}));
      a.cd.primary = all ? 0.25 : w.cd; } },
    secondary: { name: 'Dragon-Bone Release', desc: 'Lunge and release all damage stored by blocking (up to 80 bonus).', cd: 4, cost: 0, cast(a) { const s = a.data.stored; AB.dash(a, { time: 0.14, speed: 15 }); after(0.12, () => { AB.melee(a, { dmg: 20 + s, range: 1.7, kb: 6 + s / 10, stag: 20 + s / 2, heavy: s > 20, sound: 'heavy' }); if (s > 0) floatText(a.x, a.y, 'RELEASE ' + Math.round(s), '#8aff60', 0.8); a.data.stored = 0; }); } },
    q: { name: 'Whirlwind', desc: 'Spin your weapon in a full circle.', cd: 6, cost: 0, cast(a) { AB.aoe(a, a.x, a.y, { r: 2, dmg: 26, kb: 6, color: '#8aff60', melee: true, sound: 'swing' }); AB.fp(a, 'primary', 0.4); } },
    e: { name: 'Javelin', desc: 'Hurl a spear that pierces three enemies.', cd: 7, cost: 0, cast(a) { AB.proj(a, { speed: 22, dmg: 40, kind: 'arrow', color: '#ccc', pierce: 3, kb: 6, stag: 30, sound: 'swing', pitch: 0.6 }); } },
    r: { name: 'Swap Weapon', desc: 'Cycle katana → naginata → mace.', cd: 0.5, cost: 0, cast(a) { a.data.weapon = (a.data.weapon + 1) % 3; floatText(a.x, a.y, ['KATANA', 'NAGINATA', 'MACE'][a.data.weapon], '#8aff60', 0.7); Audio.play('block', 0.8, 0.5); } },
    g: guard({ desc: 'Block frontal damage. Blocked damage is stored in Dragon-Bone (max 80).', onBlock(a, s, o, dmg) { a.data.stored = Math.min(80, a.data.stored + dmg * 2); } }),
    passive: { name: 'Restricted Body', desc: 'No cursed energy. Regenerates 1.5 HP/s. Sure-hit effects deal 60%. Builds Adrenaline.', mods(a, m) { m.regen += 1.5; } },
    domain: { name: 'Unrestricted Fury', type: 'transform', adren: true, cost: 0, dur: 12, cd: 30, strength: 0, color: '#8aff60',
      desc: 'All restraint falls away: every weapon at once.',
      mech: 'Requires 100 Adrenaline. 12s: +40% speed and damage, 30% evasion, and every swing combines all three weapons (reach, bleed and stagger).',
      start(D) { const a = D.caster; a.transform = { id: 'fury', allWeapons: true }; a.data.evadeChance = 0.3; addBuff(a, 'ult', D.def.dur, { spd: 1.4, dmg: 1.4 }, { onEnd: x => { x.transform = null; x.data.evadeChance = 0; } }); } },
  },
  // 12 -----------------------------------------------------------------
  {
    id: 'chosu', name: 'Chosu', title: 'The Eldest Brother', role: 'Blood manipulation', diff: 3, pitch: 0.85, immune: ['bleed', 'poison'],
    desc: 'Weaponises his own blood: rapid darts, a hypersonic piercing beam and an exploding nova. Grows more dangerous as he bleeds.',
    lore: 'A curse-born brother who protects his siblings with every drop he has.',
    stats: { hp: 115, en: 130, regen: 10, speed: 1.0 },
    vis: { skin: '#e0c4a8', hair: '#1a1010', hairStyle: 'bun', eyes: 'normal', eyeCol: '#4a1010', outfit: '#6a1a1a', accent: '#2a1010', fx: '#ff1030', weapon: 'fists', extra: ['marks'] },
    strengths: ['Long-range piercing beam', 'Self-healing', 'Immune to bleed and poison'], weaknesses: ['Piercing Blood costs health', 'Weak domain clash'],
    unlock: { type: 'campaign', v: 3 },
    primary: shotP('Blood Darts', 'Rapid hardened-blood darts that cause bleeding.', { cd: 0.2, speed: 19, dmg: 7, kind: 'blood', color: '#d01020', status: [['bleed', 2, 2]], sound: 'blood', pitch: 1.6 }),
    secondary: { name: 'Piercing Blood', desc: 'Compress blood for 0.3s and fire a hypersonic piercing beam (costs 3 HP).', cd: 3, cost: 15, cast(a) {
      AB.fp(a, 'cast', 0.4); if (!a.data.freeBlood) self(a, 3);
      AB.channel(a, 0.3, 0.1, () => fxTrail(a.x + Math.cos(a.a) * 0.5, a.y + Math.sin(a.a) * 0.5, 0.5, '#f12'), { onEnd() { AB.beam(a, { dmg: 42, len: 16, width: 0.3, color: '#ff1030', color2: '#600', pierce: true, status: [['bleed', 3, 4]], sound: 'laser' }); } }); } },
    q: { name: 'Supernova', desc: 'Orbs of blood burst from you in every direction.', cd: 8, cost: 25, cast(a) { const o = a.a; for (let i = 0; i < 10; i++) { a.a = o + i / 10 * TAU; AB.proj(a, { speed: 11, dmg: 14, kind: 'blood', color: '#d01020', status: [['bleed', 3, 3]], noAnim: i > 0, sound: i ? null : 'blood', life: 0.8 }); } a.a = o; } },
    e: { name: 'Convergence', desc: 'Harden your blood: +35% armor and +25% damage for 6s.', cd: 18, cost: 25, cast(a) { addBuff(a, 'convergence', 6, { armor: 0.35, dmg: 1.25 }); fxBurst(a.x, a.y, 0.5, 20, '#d01020', 3); Audio.play('blood', 0.6); AB.fp(a, 'cast'); } },
    r: { name: 'Blood Replenish', desc: 'Convert 25 energy into 20 health.', cd: 6, cost: 25, cast(a) { AB.heal(a, 20); } },
    g: guard({ red: 0.65 }),
    passive: { name: 'Blood Manipulation', desc: '+20% damage to bleeding targets and +20% damage below 40% health. Immune to bleed and poison.', modOut(a, t, dmg) { if (t.st.bleed) dmg *= 1.2; if (a.hp < a.maxHp * 0.4) dmg *= 1.2; return dmg; } },
    domain: { name: 'Crimson Tide', type: 'domain', cost: 110, dur: 7, cd: 55, r: 7, strength: 60, color: '#ff1030', color2: '#200004', sky: 'blood', wall: 'blood',
      desc: 'Blood floods the area, dragging at enemies and feeding the brothers\' technique.',
      mech: 'Enemies inside bleed heavily and are slowed 35% (10 dmg/s). Piercing Blood costs no health and recharges 65% faster.',
      tick(D) { const a = D.caster; a.data.freeBlood = true; addBuff(a, 'tide', 0.5, { cdMul: 0.35 }); D.every(0.5, () => { for (const t of D.targets()) Dhit(D, t, 5, { status: [['bleed', 2, 4], ['slow', 0.6, 0.35]] }); }); }, end(D) { D.caster.data.freeBlood = false; } },
  },
  // 13 -----------------------------------------------------------------
  {
    id: 'higamura', name: 'Higamura', title: 'The Final Verdict', role: 'Judgment and punishment', diff: 4, pitch: 0.9,
    desc: 'A lawyer whose cursed technique is a courtroom. Builds evidence with every hit, reflects attacks with objections and confiscates enemy techniques.',
    lore: 'He lost faith in the law. The law, apparently, did not lose faith in him.',
    stats: { hp: 105, en: 130, regen: 10, speed: 1.0 },
    vis: { skin: '#e8ccb0', hair: '#2a2a2a', hairStyle: 'slick', eyes: 'normal', eyeCol: '#2a2a2a', outfit: '#1a1a2a', accent: '#c9a23a', fx: '#ffd84a', weapon: 'gavel' },
    strengths: ['Silences enemy techniques', 'Domain can shut down enemy domains', 'Reflects projectiles'], weaknesses: ['Verdict needs evidence', 'Slow primary'],
    unlock: { type: 'campaign', v: 6 },
    init(a) { a.data.evidence = 0; },
    primary: { name: 'Gavel', desc: 'Heavy gavel strikes. At 10 Evidence the next strike is a GUILTY blow (x3). Executioner\'s Sword: x4.', cd: 0.45, cost: 0, cast(a) {
      let m = 1; if (a.data.evidence >= 10) { m = 3; a.data.evidence = 0; floatText(a.x, a.y, 'GUILTY!', '#ffd84a', 1); Audio.play('bell', 1, 1); }
      if (a.data.execT > 0) m *= 4;
      AB.melee(a, { primary: true, dmg: 18 * m, finisher: finisher(a), sound: 'punch', kb: 3 + m, stag: 10 * m, heavy: m > 1 }); } },
    secondary: { name: 'Gavel Shockwave', desc: 'Slam the gavel to send a shockwave that pierces three enemies.', cd: 1.5, cost: 10, cast(a) { AB.proj(a, { speed: 12, dmg: 16, kind: 'slash', color: '#ffd84a', pierce: 3, size: 0.9, sound: 'bell', pitch: 1.5 }); } },
    q: { name: 'Objection!', desc: 'For 1.2s reflect all projectiles, and push back nearby enemies.', cd: 7, cost: 15, cast(a) { a.reflectT = 1.2; AB.aoe(a, a.x, a.y, { r: 1.7, dmg: 8, kb: 9, color: '#ffd84a' }); floatText(a.x, a.y, 'OBJECTION!', '#ffd84a', 1); Audio.play('voice', 1.2, 0.8); AB.fp(a, 'cast'); } },
    e: { name: 'Confiscation', desc: 'A sentence that silences the target\'s techniques and seals their domain for 5s.', cd: 12, cost: 30, cast(a) { AB.proj(a, { speed: 16, dmg: 14, kind: 'orb', color: '#c9a23a', status: [['silence', 5], ['sealed', 5]], sound: 'bell', trail: true }); } },
    r: FOCUS,
    g: guard(),
    passive: { name: 'Evidence', desc: 'Each hit adds Evidence (max 10). At 10, your next Gavel strike deals triple damage.', onHit(a, t) { if (t.kind !== 'prop') a.data.evidence = Math.min(10, (a.data.evidence || 0) + 1); }, tick(a, dt) { if (a.data.execT > 0) a.data.execT -= dt; if (a.reflectT > 0) a.reflectT -= dt; } },
    domain: { name: 'Deadly Tribunal', type: 'domain', cost: 110, dur: 8, cd: 60, r: 6, strength: 72, color: '#ffd84a', color2: '#100c04', sky: 'void', wall: 'court',
      desc: 'A courtroom. Violence is forbidden during the trial. Then the verdict is read.',
      mech: 'Trial (2.5s): enemies inside are silenced and weakened. Verdict: anyone who harmed Higamura (and any sorcerer/boss) is GUILTY — Confiscation: silenced and domain-sealed for 10s (an active enemy domain collapses). Higamura then wields the Executioner\'s Sword (x4 gavel) for 10s.',
      start(D) { D.data.verdict = false; Audio.play('bell', 0.8, 1); },
      tick(D) {
        if (!D.data.verdict) { D.every(0.5, () => { for (const t of D.targets()) { Dstat(D, t, 'silence', 0.7); Dstat(D, t, 'weaken', 0.7); } }); }
        if (!D.data.verdict && D.t > 2.5) {
          D.data.verdict = true; let guilty = 0;
          for (const t of D.targets()) {
            if (t.lastHitBy === D.caster || t.kind === 'sorc' || t.boss || t.data.harmed) { guilty++; Dstat(D, t, 'silence', 10); Dstat(D, t, 'sealed', 10); floatText(t.x, t.y, 'GUILTY', '#ffd84a', 1.5, true); if (t.domain) Domains.collapse(t.domain, 'confiscated'); }
            else { Dstat(D, t, 'weaken', 6); floatText(t.x, t.y, 'NOT GUILTY', '#aaa', 1); }
          }
          D.caster.data.execT = 10; Game.banner = { text: 'VERDICT', sub: guilty ? 'Confiscation — Executioner\'s Sword granted' : 'No guilty parties', col: '#ffd84a', t: 2.2 }; Audio.play('bell', 0.6, 1);
        } } },
  },
  // 14 -----------------------------------------------------------------
  {
    id: 'kashuma', name: 'Kashuma', title: 'Thunder God of the Old Era', role: 'Electrical energy', diff: 3, pitch: 1.2, immune: ['shock'], dashes: 3,
    desc: 'A centuries-old sorcerer whose body is pure electricity. Charges foes so his lightning always finds them, then discharges in chains.',
    lore: 'He crossed four hundred years hoping to find someone strong enough to understand him.',
    stats: { hp: 95, en: 140, regen: 12, speed: 1.15, dashes: 3 },
    vis: { skin: '#e8d8d0', hair: '#8ad0ff', hairStyle: 'long', eyes: 'normal', eyeCol: '#4a6aaa', outfit: '#e0e0f0', accent: '#3a6aff', fx: '#66ccff', weapon: 'staff' },
    strengths: ['Very mobile (3 dashes)', 'Chain lightning', 'Homing attacks on charged targets'], weaknesses: ['Low health', 'Ultimate leaves him burnt out'],
    unlock: { type: 'campaign', v: 4 },
    primary: meleeP('Charged Staff', 'Electrified staff strikes that shock.', 12, { range: 1.6, cd: 0.28, status: [['shock', 2]], type: 'elec', sound: 'swing' }),
    secondary: { name: 'Charge Bolt', desc: 'A fast bolt that Charges its target. Bolts home in on charged enemies.', cd: 0.9, cost: 8, cast(a) { const anyCharged = Game.actors.some(t => t.st.charge && isEnemyOf(a, t)); AB.proj(a, { speed: 24, dmg: 12, kind: 'bolt', color: '#66ccff', type: 'elec', status: [['charge', 10]], homing: anyCharged || (a.transform && a.transform.id === 'thunder') ? 8 : 0, sound: 'elec' }); } },
    q: { name: 'Discharge', desc: 'Chain lightning jumps through up to 5 enemies; consumes Charge for +8 damage per stack.', cd: 6, cost: 22, cast(a) {
      let cur = AB.crosshair(a, 10, 0.3) || nearestEnemyOfTeam(a.team, a.x, a.y, 8, a); AB.fp(a, 'cast'); Audio.play('elec', 0.8, 1);
      if (!cur) return; let px0 = a.x, py0 = a.y; const done = new Set();
      for (let i = 0; i < 5 && cur; i++) { done.add(cur.id); const ch = cur.st.charge ? cur.st.charge.stacks : 0; delete cur.st.charge; fxLine(px0, py0, cur.x, cur.y, '#aef', 0.5); hit(a, cur, 26 + ch * 8, { type: 'elec', status: [['shock', 2]], stag: 15 }); px0 = cur.x; py0 = cur.y;
        let nx = null, nd = 16; for (const t of Game.actors) if (isEnemyOf(a, t) && !done.has(t.id)) { const d = dist2(cur.x, cur.y, t.x, t.y); if (d < nd) { nd = d; nx = t; } } cur = nx; } } },
    e: { name: 'Thunder Dash', desc: 'Become lightning and dash through enemies, shocking them.', cd: 4, cost: 15, cast(a) { AB.dash(a, { time: 0.2, speed: 21, iframes: 0.2, dmg: 22, kb: 4, type: 'elec', status: [['shock', 2]], sound: 'elec' }); } },
    r: FOCUS,
    g: guard(),
    passive: { name: 'Amber Conductivity', desc: '+25% electric damage to shocked targets. Immune to shock.', modOut(a, t, dmg, o) { return o.type === 'elec' && t.st.shock ? dmg * 1.25 : dmg; } },
    domain: { name: 'Thunder Incarnate', type: 'transform', cost: 120, dur: 12, cd: 55, strength: 0, color: '#66ccff',
      desc: 'Transform into a living storm — at a terrible price.',
      mech: '12s: +50% speed, +30% damage, 65% shorter cooldowns, all bolts home. Afterwards: 5s burnout (techniques sealed) and slowed.',
      start(D) { const a = D.caster; a.transform = { id: 'thunder', ccImmune: true }; addBuff(a, 'ult', D.def.dur, { spd: 1.5, dmg: 1.3, cdMul: 0.35 }, { tick(x) { if (Math.random() < 0.4) fxTrail(x.x + rand(-0.3, 0.3), x.y + rand(-0.3, 0.3), rand(0, 1), '#aef'); }, onEnd: x => { x.transform = null; x.burnout = 5; addStatus(x, 'slow', 4, 0.4); floatText(x.x, x.y, 'BURNOUT', '#888', 1.2); } }); } },
  },
  // 15 -----------------------------------------------------------------
  {
    id: 'kanjeku', name: 'Kanjeku', title: 'The Stitched Mastermind', role: 'Curse manipulation', diff: 5, pitch: 0.9, extraSummons: 1,
    desc: 'Absorbs weakened curses and releases them as servants. Sacrifices his collection for an annihilating spiral.',
    lore: 'A thousand-year schemer wearing a borrowed face. Every move is three moves ahead.',
    stats: { hp: 110, en: 170, regen: 12, speed: 0.95 },
    vis: { skin: '#e8d0b8', hair: '#1a1a1a', hairStyle: 'bun', eyes: 'slit', eyeCol: '#3a2a4a', outfit: '#2a2030', accent: '#6a3a8a', fx: '#a070ff', weapon: 'fists', extra: ['stitches', 'robe'] },
    strengths: ['Absorbs enemies into his army', 'Massive spiral burst', 'Confuses enemies in domain'], weaknesses: ['Complex to play', 'Weak without summons'],
    unlock: { type: 'duel', v: 'kanjeku' },
    init(a) { a.data.stock = []; },
    primary: shotP('Curse Orbs', 'Fire orbs of raw curse energy.', { cd: 0.35, speed: 13, dmg: 11, kind: 'orb', color: '#a070ff', sound: 'orb' }),
    secondary: { name: 'Curse Release', desc: 'Release a stored curse as a servant (absorbed curses first, otherwise a lesser curse). Max 4.', cd: 3, cost: 15, cast(a) { const t = a.data.stock.length ? a.data.stock.shift() : 'minion'; AB.summon(a, t, { max: 4, life: 20, hpMul: t === 'minion' ? 0.8 : 1 }); AB.fp(a, 'cast'); } },
    q: { name: 'Gravity Press', desc: 'A field of crushing pressure: slows, pulls and damages.', cd: 8, cost: 25, cast(a) { const p = AB.point(a, 10); AB.field(a, p.x, p.y, { r: 2.3, t: 2.5, every: 0.4, dmg: 6, pull: 2, status: [['slow', 0.6, 0.6]], color: '#6a3a8a' }); AB.fp(a, 'cast'); Audio.play('gravity', 1, 0.7); } },
    e: { name: 'Spiral Convergence', desc: 'Consume all your servants to fire a spiral beam: 40 damage + 30 per servant.', cd: 20, cost: 50, cast(a) { const ss = a.summons.filter(s => !s.dead); ss.forEach(s => { fxLine(s.x, s.y, a.x, a.y, '#a070ff', 0.5); s.life = 0; }); AB.beam(a, { dmg: 40 + 30 * ss.length, len: 16, width: 0.6, pierce: true, color: '#a070ff', color2: '#000', stag: 50, kb: 10 }); addShake(0.6); } },
    r: { name: 'Absorb', desc: 'Absorb a weakened curse (below 35% HP, not a boss) in your crosshair: it joins your stock (max 5) and heals you.', cd: 4, cost: 10, cast(a) {
      const t = AB.crosshair(a, 5, 0.3);
      if (t && t.kind === 'curse' && !t.boss && t.hp < t.maxHp * 0.35) { a.data.stock.push(t.etype); if (a.data.stock.length > 5) a.data.stock.shift(); fxLine(t.x, t.y, a.x, a.y, '#a070ff', 0.5); killActor(t, a); AB.heal(a, 15); floatText(a.x, a.y, 'ABSORBED', '#a070ff', 1); }
      else { a.cd.r = 0.3; a.en += 10; if (a === Game.player) Game.msg('Target a weakened curse (<35% HP)', '#a070ff', 1); } } },
    g: guard(),
    passive: { name: 'Mastermind', desc: '+1 maximum servant. Absorbed curses are released at full strength.' },
    domain: { name: 'Womb of Chaos', type: 'domain', cost: 150, dur: 8, cd: 60, r: 7, strength: 88, color: '#a070ff', color2: '#0c0614', sky: 'void', wall: 'flesh',
      desc: 'A womb where curses are born without end, and minds come loose.',
      mech: 'Births a servant curse every 1.2s. Each second, enemies have a 30% chance to be Confused (attacking their allies). 8 dmg/s sure-hit.',
      tick(D) { D.every(1.2, () => AB.summon(D.caster, 'minion', { max: 8, life: D.left() + 2, at: D.randPoint() })); D.every2(0.5, () => { for (const t of D.targets()) { Dhit(D, t, 4); if (Math.random() < 0.15) Dstat(D, t, 'confuse', 2); } }); } },
  },
  // 16 -----------------------------------------------------------------
  {
    id: 'gato', name: 'Gato', title: 'The Spirit Collector', role: 'Spirit summoning', diff: 4, pitch: 0.95, extraSummons: 1, summonHp: 1.5,
    desc: 'Commands a menagerie of captured spirits: burrowing worms, swarming flyers and an armoured dragon.',
    lore: 'Once the gentlest of his classmates. Something broke, quietly, and never healed.',
    stats: { hp: 100, en: 140, regen: 11, speed: 1.0 },
    vis: { skin: '#ecd4bc', hair: '#1a1a1a', hairStyle: 'bun', eyes: 'slit', eyeCol: '#2a2a2a', outfit: '#1a1a1a', accent: '#c9a23a', fx: '#a080ff', weapon: 'staff', extra: ['robe'] },
    strengths: ['Many summons', 'Barrier-style guard', 'Recovers energy from remains'], weaknesses: ['Lower personal damage', 'Summons can be dispelled'],
    unlock: { type: 'campaign', v: 7 },
    primary: meleeP('Monk\'s Staff', 'Sweeping staff strikes with long reach.', 13, { range: 1.75, sound: 'swing' }),
    secondary: { name: 'Worm Spirit', desc: 'Release a burrowing worm spirit (max 2) at the target point.', cd: 4, cost: 15, cast(a) { const p = AB.point(a, 8); AB.summon(a, 'worm', { max: 2, life: 12, at: p }); AB.fp(a, 'cast'); } },
    q: { name: 'Spirit Swarm', desc: 'Release three small flying spirits (max 6).', cd: 7, cost: 20, cast(a) { for (let i = 0; i < 3; i++) AB.summon(a, 'spirit', { max: 6, life: 12, offA: (i - 1) * 0.6 }); AB.fp(a, 'cast'); } },
    e: { name: 'Rainbow Dragon', desc: 'Loose an armoured dragon that ploughs through everything in a line.', cd: 16, cost: 40, cast(a) { AB.proj(a, { speed: 10, dmg: 55, kind: 'orb', color: '#3a9aaa', r: 0.6, size: 2, pierce: 99, kb: 12, stag: 40, life: 2, trail: '#8ef', sound: 'summon', pitch: 0.6 }); addShake(0.3); } },
    r: { name: 'Consume Remains', desc: 'Absorb the remains of a defeated curse nearby: +30 energy, +10 HP.', cd: 5, cost: 0, cast(a) {
      const c = Game.actors.find(t => t.dead && !t.consumed && (t.kind === 'curse' || t.kind === 'summon') && dist(a.x, a.y, t.x, t.y) < 3.2);
      if (c) { c.consumed = true; c.removeMe = true; a.en = Math.min(a.maxEn, a.en + 30); healActor(a, 10); fxLine(c.x, c.y, a.x, a.y, '#a080ff', 0.4); Audio.play('heal', 0.7, 0.6); }
      else { a.cd.r = 0.3; if (a === Game.player) Game.msg('No remains nearby', '#a080ff', 0.8); } } },
    g: guard({ name: 'Spirit Wall', desc: 'A wall of spirits blocks damage from every direction.', type: 'barrier', red: 0.7 }),
    passive: { name: 'Spirit Manipulation', desc: '+1 maximum summon of each type; summons have +50% health.' },
    domain: { name: 'Legion of Curses', type: 'open', cost: 120, dur: 8, cd: 60, r: 9, strength: 70, color: '#a080ff', color2: '#0a0612', sky: 'void', wall: 'flesh',
      desc: 'Release the entire collection at once.',
      mech: 'Summons a legion (worms, spirits and hounds). All your summons deal +50% damage. Spirits strike every enemy inside each second (8 dmg).',
      start(D) { const a = D.caster; ['worm', 'worm', 'spirit', 'spirit', 'spirit', 'hound'].forEach(t => AB.summon(a, t, { max: 9, life: D.def.dur + 2, at: D.randPoint() })); a.data.legion = true; },
      end(D) { D.caster.data.legion = false; },
      tick(D) { D.every(1, () => { for (const t of D.targets()) { Dhit(D, t, 8); fxTrail(t.x, t.y, 1, '#a080ff'); } }); } },
  },
  // 17 -----------------------------------------------------------------
  {
    id: 'nanimo', name: 'Nanimo', title: 'The Overtime Man', role: 'Precision strikes', diff: 2, pitch: 0.8, critMul: 2.2,
    desc: 'A meticulous professional who forces weak points onto anything he strikes. Precise aim at an enemy\'s centre guarantees critical hits.',
    lore: 'He returned to sorcery because it was marginally less tedious than finance. Clocks out at 6 sharp.',
    stats: { hp: 125, en: 110, regen: 9, speed: 1.0, armor: 0.1, crit: 0.05, poise: 60 },
    vis: { skin: '#e8c8a0', hair: '#d8c070', hairStyle: 'slick', eyes: 'normal', eyeCol: '#2a2a1a', outfit: '#d8d0b0', accent: '#3a6aaa', fx: '#ffd060', weapon: 'sword', extra: ['glasses'] },
    strengths: ['Guaranteed crits with precise aim', 'Strong armour', 'Excellent transformation'], weaknesses: ['Rewards precision only', 'No ranged attack'],
    unlock: { type: 'start' },
    primary: { name: 'Ratio Blade', desc: 'Blade strikes. Aiming precisely at an enemy\'s centre (7:3 point) guarantees a critical hit.', cd: 0.38, cost: 0, cast(a) {
      const t = AB.crosshair(a, 2.2, 0.3); let precise = false;
      if (t) { const da = Math.abs(angDiff(a.a, angTo(a.x, a.y, t.x, t.y))); precise = a === Game.player ? da < 0.07 : chance(0.25); }
      AB.melee(a, { primary: true, dmg: 15, finisher: finisher(a), crit: precise, sound: 'slash', stag: a.transform ? 20 : 8, onHit: (tt) => { if (precise) floatText(tt.x, tt.y, '7:3', '#ffd060', 0.6); } }); } },
    secondary: { name: 'Ratio Strike', desc: 'A deliberate blow that always critically hits and staggers.', cd: 4, cost: 15, cast(a) { AB.melee(a, { dmg: 28, crit: true, stag: 35, kb: 5, heavy: true, sound: 'heavy' }); } },
    q: { name: 'Collapse', desc: 'Shatter the environment in front of you: a cone of debris. +50% damage if a wall is close.', cd: 9, cost: 30, cast(a) {
      let wall = false; for (let s = 0.3; s < 2.2; s += 0.2) if (mapSolid(Game.map, (a.x + Math.cos(a.a) * s) | 0, (a.y + Math.sin(a.a) * s) | 0)) wall = true;
      const dmg = wall ? 68 : 45; cone(a, 3.6, 1.3, t => hit(a, t, dmg, { type: 'phys', status: [['stun', 0.8]], kb: 6, stag: 30, heavy: true }));
      fxBurst(a.x + Math.cos(a.a) * 1.5, a.y + Math.sin(a.a) * 1.5, 0.8, 30, '#887', 5); addShake(0.7); Audio.play('explode', 0.7, 0.9); AB.fp(a, 'primary', 0.4); if (wall) floatText(a.x, a.y, 'COLLAPSE', '#ffd060', 0.8); } },
    e: { name: 'Precision Barrage', desc: 'Three rapid guaranteed critical strikes.', cd: 10, cost: 25, cast(a) { AB.channel(a, 0.6, 0.2, () => AB.melee(a, { dmg: 16, crit: true, sound: 'slash', range: 1.6 })); } },
    r: FOCUS,
    g: guard({ red: 0.7 }),
    passive: { name: 'Ratio', desc: 'Critical hits deal 2.2x damage instead of 1.75x.' },
    domain: { name: 'Overtime Execution', type: 'transform', cost: 90, dur: 15, cd: 50, strength: 0, color: '#ffd060',
      desc: 'Working hours are over. The binding vow is lifted.',
      mech: '15s: +60% damage, +40% crit chance, every hit staggers, double energy regeneration. Each kill extends Overtime by 2s.',
      start(D) { const a = D.caster; a.transform = { id: 'overtime' }; addBuff(a, 'ult', D.def.dur, { dmg: 1.6, crit: 0.4, enRegen: 2 }, { onEnd: x => { x.transform = null; } }); } },
    onKillExt: true,
  },
  // 18 -----------------------------------------------------------------
  {
    id: 'tado', name: 'Tado', title: 'The Best Friend', role: 'Positional swapping', diff: 3, pitch: 0.75, riftWindow: 0.1, aiRift: 0.08,
    desc: 'A colossal brawler who swaps places with anything at the clap of his hands. Disorients enemies and sets up guaranteed crits.',
    lore: 'He judges everyone by their taste in partners. You probably fail.',
    stats: { hp: 140, en: 100, regen: 9, speed: 1.05, poise: 70, crit: 0.06, mass: 1.3 },
    vis: { skin: '#d8b08a', hair: '#2a1a10', hairStyle: 'bun', eyes: 'normal', eyeCol: '#2a1a10', outfit: '#e8e8e8', accent: '#3a3a3a', fx: '#ffcc40', weapon: 'fists', extra: ['scar'], bulk: 3 },
    strengths: ['Incredible mobility via swaps', 'Swaps cause backstab crits', 'Tanky'], weaknesses: ['Needs targets to swap with', 'Weak domain'],
    unlock: { type: 'start' },
    primary: meleeP('Brawler Fists', 'Crushing punches. After a swap, your next hit is a guaranteed crit.', 16, { cd: 0.36, kb: 4, sound: 'punch' }),
    secondary: { name: 'Boogie Woogie', desc: 'CLAP: swap places with the enemy in your crosshair. They are briefly disoriented.', cd: 1.0, cost: 6, cast(a) {
      const t = AB.crosshair(a, 14, 0.25); Audio.play('swap', 1, 0.9, a.x, a.y); AB.fp(a, 'cast', 0.2);
      if (!t || t.mass >= 50) { if (a === Game.player) floatText(a.x, a.y, 'CLAP', '#ffcc40', 0.5); return; }
      const ox = a.x, oy = a.y; a.x = t.x; a.y = t.y; t.x = ox; t.y = oy; a.a = angTo(a.x, a.y, t.x, t.y);
      addStatus(t, 'confuse', 0.7); a.data.swapCrit = 1.5; fxBurst(ox, oy, 0.5, 10, '#ffcc40', 3); fxBurst(a.x, a.y, 0.5, 10, '#ffcc40', 3); } },
    q: { name: 'Swap Strike', desc: 'Swap with the target and immediately deliver a crushing blow to its back.', cd: 5, cost: 15, cast(a) {
      const t = AB.crosshair(a, 12, 0.25); if (!t || t.mass >= 50) { a.cd.q = 0.3; a.en += 15; return; }
      const ox = a.x, oy = a.y; a.x = t.x; a.y = t.y; t.x = ox; t.y = oy; t.a = angTo(t.x, t.y, a.x, a.y) + Math.PI; a.a = angTo(a.x, a.y, t.x, t.y); Audio.play('swap', 0.8, 1);
      after(0.08, () => AB.melee(a, { dmg: 30, crit: true, kb: 9, stag: 30, heavy: true, sound: 'heavy' })); } },
    e: { name: 'Feint Clap', desc: 'Clap without swapping: enemies within 8 tiles flinch, expecting a swap (stunned 0.9s).', cd: 8, cost: 12, cast(a) { Audio.play('swap', 1.2, 1); for (const t of Game.actors) if (isEnemyOf(a, t) && dist(a.x, a.y, t.x, t.y) < 8 && losClear(a.x, a.y, t.x, t.y)) { addStatus(t, 'stun', 0.9); floatText(t.x, t.y, '?!', '#ffcc40', 0.7); } AB.fp(a, 'cast', 0.2); } },
    r: FOCUS,
    g: guard(),
    passive: { name: 'Best Friend', desc: 'Wider Rift Flash window. Within 1.5s of a swap your next melee hit is a guaranteed critical.', tick(a, dt) { if (a.data.swapCrit > 0) a.data.swapCrit -= dt; }, modOut(a, t, dmg, o) { if (o.melee && a.data.swapCrit > 0) { a.data.swapCrit = 0; o.crit = true; } return dmg; } },
    domain: { name: 'Spatial Disruption', type: 'open', cost: 90, dur: 6, cd: 50, r: 8, strength: 50, color: '#ffcc40', color2: '#140e02', sky: 'night', wall: 'hands',
      desc: 'Clap after clap after clap. Nobody knows where they are any more.',
      mech: 'Every 0.4s two enemies inside swap places, taking 6 damage and becoming disoriented.',
      tick(D) { D.every(0.4, () => { const ts = D.targets().filter(t => t.mass < 50); Audio.play('swap', rand(0.8, 1.3), 0.5); if (ts.length >= 2) { const a = choice(ts); let b = choice(ts); if (a === b) b = ts[(ts.indexOf(a) + 1) % ts.length]; const ox = a.x, oy = a.y; a.x = b.x; a.y = b.y; b.x = ox; b.y = oy; for (const t of [a, b]) { Dhit(D, t, 6); Dstat(D, t, 'confuse', 0.6); } } else if (ts.length === 1) { Dhit(D, ts[0], 6); Dstat(D, ts[0], 'stun', 0.3); } }); } },
  },
  // 19 -----------------------------------------------------------------
  {
    id: 'inamuki', name: 'Inamuki', title: 'The Cursed Voice', role: 'Command-based attacks', diff: 3, pitch: 1.1,
    desc: 'His words are commands that reality obeys: blast away, don\'t move, crush. Each command strains his throat and costs health.',
    lore: 'He speaks only in rice-ball ingredients to keep people safe. His friends understand him perfectly.',
    stats: { hp: 85, en: 150, regen: 12, speed: 1.05 },
    vis: { skin: '#f0d8c8', hair: '#e0e0d8', hairStyle: 'messy', eyes: 'normal', eyeCol: '#6a4aaa', outfit: '#1a1a26', accent: '#2a2a3a', fx: '#99ccff', weapon: 'fists', extra: ['mouthmask'] },
    strengths: ['Powerful crowd control', 'Hard-hitting commands', 'Domain chains commands'], weaknesses: ['Lowest health', 'Commands cost health'],
    unlock: { type: 'start' },
    primary: shotP('Murmur', 'Pulses of cursed voice.', { cd: 0.3, speed: 14, dmg: 9, kind: 'note', color: '#99ccff', sound: 'voice', pitch: 1.8 }),
    secondary: { name: 'Blast Away', desc: 'COMMAND: a cone shockwave that launches enemies (2 HP).', cd: 3, cost: 12, cast(a) { self(a, 2); Audio.play('voice', 1, 1); floatText(a.x, a.y, '"BLAST AWAY"', '#99ccff', 0.8); cone(a, 4.5, 1.0, t => hit(a, t, 18, { type: 'energy', kb: 15, stag: 20 })); AB.fp(a, 'cast', 0.3); } },
    q: { name: 'Don\'t Move', desc: 'COMMAND: roots and silences every enemy in a wide cone (4 HP).', cd: 8, cost: 20, cast(a) { self(a, 4); Audio.play('voice', 0.8, 1); floatText(a.x, a.y, '"DON\'T MOVE"', '#99ccff', 0.9); cone(a, 7, 1.2, t => { addStatus(t, 'root', 2.5); addStatus(t, 'silence', 1.2); }); AB.fp(a, 'cast', 0.3); } },
    e: { name: 'Crush', desc: 'COMMAND: crush the target in your crosshair for massive damage (8 HP). x1.5 vs weak foes.', cd: 10, cost: 30, cast(a) {
      self(a, 8); Audio.play('voice', 0.6, 1); floatText(a.x, a.y, '"CRUSH"', '#99ccff', 0.9); AB.fp(a, 'cast', 0.3);
      const t = AB.crosshair(a, 10, 0.25); if (t) { hit(a, t, 55 * (t.maxHp < 150 ? 1.5 : 1), { type: 'true', status: [['stun', 0.5]], stag: 40, heavy: true }); fxBurst(t.x, t.y, 0.5, 24, '#99ccff', 4); } } },
    r: { name: 'Throat Syrup', desc: 'Soothe your throat: heal 18 HP.', cd: 12, cost: 10, cast(a) { AB.heal(a, 18); } },
    g: guard({ name: 'Get Away!', desc: 'COMMAND on press (5s cooldown): repel everything within 3 tiles, then hold to guard.', red: 0.5, press(a) { if ((a.cd.gpress || 0) > 0 || a.en < 8) return; a.en -= 8; a.cd.gpress = 5; self(a, 2); Audio.play('voice', 1.3, 0.8); AB.aoe(a, a.x, a.y, { r: 3, dmg: 6, kb: 11, color: '#99ccff' }); } }),
    passive: { name: 'Cursed Speech', desc: 'Commands cost health but bypass armour where noted. Crush deals 50% more to weaker foes.' },
    domain: { name: 'Forbidden Speech', type: 'domain', cost: 130, dur: 6, cd: 55, r: 6, strength: 60, color: '#99ccff', color2: '#06080e', sky: 'night', wall: 'words',
      desc: 'A hall where every word carries weight. He finally speaks freely.',
      mech: 'Every 1.5s a command hits every enemy inside: STOP (stun), KNEEL (weaken + vulnerable), BURST (18 dmg). Costs 2 HP per command.',
      start(D) { D.data.cmd = 0; },
      tick(D) { D.every(1.5, () => { const c = ['STOP', 'KNEEL', 'BURST'][D.data.cmd++ % 3]; self(D.caster, 2); Audio.play('voice', 0.9, 1); floatText(D.caster.x, D.caster.y, '"' + c + '"', '#99ccff', 1); for (const t of D.targets()) { if (c === 'STOP') Dstat(D, t, 'stun', 0.8); else if (c === 'KNEEL') { Dstat(D, t, 'weaken', 3); Dstat(D, t, 'vuln', 3, 0.3); } else Dhit(D, t, 18); } }); } },
  },
  // 20 -----------------------------------------------------------------
  {
    id: 'hinami', name: 'Hinami', title: 'Voice of the Earth', role: 'Nature manipulation', diff: 2, pitch: 0.7,
    desc: 'A grove spirit with bark-hard skin. Roots enemies, saps their will to fight and heals from sunlight.',
    lore: 'The forest remembers every tree that was cut. So does she.',
    stats: { hp: 150, en: 120, regen: 10, speed: 0.92, armor: 0.2, poise: 80, mass: 1.3 },
    vis: { skin: '#d8d0c0', hair: '#e8e0d0', hairStyle: 'bald', eyes: 'glow', eyeCol: '#66cc44', outfit: '#e8e0d0', accent: '#2a5a2a', fx: '#66cc44', weapon: 'fists', extra: ['horns', 'robe'], size: 1.1 },
    strengths: ['Very tanky', 'Self-healing', 'Strong roots and debuffs'], weaknesses: ['Slow', 'Weak to fire (+30%)'],
    unlock: { type: 'campaign', v: 8 },
    primary: meleeP('Root Lash', 'Roots whip from the ground with long reach.', 14, { range: 1.95, arc: 0.9, sound: 'swing', pitch: 0.7 }),
    secondary: { name: 'Seed Volley', desc: 'Four seeds that may sprout into rooting vines (25%).', cd: 1.3, cost: 8, cast(a) { AB.proj(a, { count: 4, spread: 0.25, speed: 14, dmg: 7, kind: 'leaf', color: '#66cc44', onHit: (p, t) => { if (chance(0.25)) addStatus(t, 'root', 1.2); } }); } },
    q: { name: 'Flower Field', desc: 'A field of flowers that saps the will to fight: weaken and slow.', cd: 9, cost: 22, cast(a) { const p = AB.point(a, 9); AB.field(a, p.x, p.y, { r: 2.6, t: 4, every: 0.5, status: [['weaken', 0.8], ['slow', 0.8, 0.4]], color: '#ff9ad0' }); AB.fp(a, 'cast'); } },
    e: { name: 'Wooden Ball', desc: 'A huge wooden ball that bounces and rolls through enemies.', cd: 7, cost: 20, cast(a) { AB.proj(a, { speed: 9, dmg: 30, kind: 'ball', color: '#8a6a3a', r: 0.45, size: 1.5, bounce: 4, pierce: 3, kb: 9, stag: 25, life: 3, sound: 'heavy', pitch: 1.4, z: 0.3 }); } },
    r: { name: 'Photosynthesis', desc: 'Regenerate 6 HP/s for 5s.', cd: 12, cost: 0, cast(a) { addStatus(a, 'regen', 5, 6); AB.fp(a, 'cast'); Audio.play('heal', 0.7, 0.6); } },
    g: guard({ name: 'Bark Armor', red: 0.75, desc: 'Block 75% of frontal damage with bark-hard arms.' }),
    passive: { name: 'Nature\'s Body', desc: '20% armour. Regenerates 1.5 HP/s in forests and temples. Takes 30% more fire damage.', mods(a, m) { if (Game.map && (Game.map.theme === 'forest' || Game.map.theme === 'temple')) m.regen += 1.5; }, onHurt(a, s, dmg, o) { return o.type === 'fire' ? dmg * 1.3 : dmg; } },
    domain: { name: 'Garden of Extinction', type: 'domain', cost: 110, dur: 7, cd: 55, r: 7, strength: 68, color: '#66cc44', color2: '#041004', sky: 'canopy', wall: 'trees',
      desc: 'An endless primeval garden that drinks from every living thing inside.',
      mech: 'Every 0.8s: roots every enemy inside and drains 7 HP (Hinami heals 35% of the total).',
      tick(D) { D.every(0.8, () => { let tot = 0; for (const t of D.targets()) { Dstat(D, t, 'root', 0.7); tot += Dhit(D, t, 7); } if (tot) healActor(D.caster, tot * 0.35, true); }); } },
  },
  // 21 -----------------------------------------------------------------
  {
    id: 'dagan', name: 'Dagan', title: 'Lord of the Depths', role: 'Aquatic summoning', diff: 2, pitch: 0.6,
    desc: 'A disaster curse of the sea. Soaks foes with water, then overwhelms them with endless shikigami fish.',
    lore: 'Patient as the tide. Hungry as the deep.',
    stats: { hp: 130, en: 140, regen: 11, speed: 0.95, mass: 1.3 },
    vis: { skin: '#8a9a7a', hair: '#3a4a3a', hairStyle: 'bald', eyes: 'slit', eyeCol: '#cccc33', outfit: '#4a6a5a', accent: '#2a3a4a', fx: '#44aaff', weapon: 'fists', extra: ['grin'], bulk: 4 },
    strengths: ['Strong domain (82)', 'Homing swarms', 'Soaked enemies take +30%'], weaknesses: ['Slow', 'Weak up close'],
    unlock: { type: 'duel', v: 'dagan' },
    primary: shotP('Water Jet', 'Rapid water blasts that Soak.', { cd: 0.25, speed: 15, dmg: 8, kind: 'orb', color: '#44aaff', type: 'water', status: [['soak', 3]], sound: 'water', pitch: 1.5 }),
    secondary: { name: 'Shikigami School', desc: 'Five homing fish.', cd: 2.5, cost: 14, cast(a) { AB.proj(a, { count: 5, spread: 1, speed: 10, homing: 5, dmg: 8, kind: 'fish', color: '#3a7ac0', type: 'water', status: [['soak', 3]], life: 2.5, stagger: 0.05, target: true, sound: 'water' }); } },
    q: { name: 'Tidal Wave', desc: 'A wall of water that sweeps enemies away.', cd: 7, cost: 22, cast(a) { AB.proj(a, { count: 7, spread: 0.9, speed: 9, dmg: 16, kind: 'orb', color: '#44aaff', type: 'water', pierce: 99, kb: 11, size: 1.2, life: 1.1, status: [['soak', 4]], sound: 'water', pitch: 0.6 }); addShake(0.2); } },
    e: { name: 'Leviathan', desc: 'Summon a giant devouring fish for 12s.', cd: 25, cost: 55, cast(a) { AB.summon(a, 'leviathan', { max: 1, life: 12 }); AB.fp(a, 'cast', 0.5); } },
    r: FOCUS,
    g: guard({ name: 'Water Shell', red: 0.65 }),
    passive: { name: 'Aquatic', desc: 'Soaked enemies take 30% more damage from Dagan.', modOut(a, t, dmg) { return t.st.soak ? dmg * 1.3 : dmg; } },
    domain: { name: 'Endless Ocean', type: 'domain', cost: 130, dur: 7, cd: 60, r: 7, strength: 82, color: '#44aaff', color2: '#021020', sky: 'night', wall: 'ocean',
      desc: 'A sunlit beach with an infinite ocean. The shikigami never stop coming.',
      mech: 'Four fish per second strike random enemies inside (6 dmg + Soak, sure-hit).',
      tick(D) { D.every(0.25, () => { const ts = D.targets(); if (ts.length) { const t = choice(ts); Dhit(D, t, 6, { type: 'water', status: [['soak', 2]] }); fxLine(t.x + rand(-1, 1), t.y + rand(-1, 1), t.x, t.y, '#44aaff', 0.5, 4); } }); } },
  },
  // 22 -----------------------------------------------------------------
  {
    id: 'urami', name: 'Urami', title: 'The Frost Attendant', role: 'Ice manipulation', diff: 3, pitch: 1.15, immune: ['chill', 'freeze'],
    desc: 'Builds Chill until enemies freeze solid, then shatters them for double damage. Raises walls of ice to control the field.',
    lore: 'Loyal to one master for a thousand years. Cold to everyone else.',
    stats: { hp: 100, en: 140, regen: 11, speed: 1.0 },
    vis: { skin: '#f0e8e8', hair: '#f0f0ff', hairStyle: 'bob', eyes: 'normal', eyeCol: '#c03030', outfit: '#e8e8f8', accent: '#8ab0d0', fx: '#bbeeff', weapon: 'fists', extra: ['robe'] },
    strengths: ['Freeze locks enemies', 'Shatter doubles damage', 'Ice walls block attacks'], weaknesses: ['Damage depends on Chill', 'Average health'],
    unlock: { type: 'duel', v: 'urami' },
    primary: shotP('Ice Shards', 'Shards that Chill (4 stacks = Freeze).', { cd: 0.28, speed: 18, dmg: 8, kind: 'shard', color: '#bbeeff', status: [['chill', 3]], sound: 'ice', pitch: 1.4 }),
    secondary: { name: 'Frost Calm', desc: 'A freezing breath: cone damage and two Chill stacks.', cd: 2.5, cost: 14, cast(a) { Audio.play('ice', 0.8, 0.8); cone(a, 4, 1.1, t => { hit(a, t, 12, { type: 'ice', status: [['chill', 3], ['chill', 3]] }); }); AB.fp(a, 'cast'); } },
    q: { name: 'Icefall', desc: 'Ice pillars erupt in a line in front of you.', cd: 7, cost: 24, cast(a) { const ang = a.a; for (let i = 0; i < 5; i++) { const d = 1.5 + i * 1.5; const x = a.x + Math.cos(ang) * d, y = a.y + Math.sin(ang) * d; if (mapSolid(Game.map, x | 0, y | 0)) break; AB.erupt(a, x, y, { r: 1.1, dmg: 26, delay: 0.15 + i * 0.1, color: '#bbeeff', type: 'ice', status: [['chill', 3]], sound: 'ice', kb: 3 }); } AB.fp(a, 'cast'); } },
    e: { name: 'Glacier Wall', desc: 'Raise a wall of ice (3 blocks, 6s) that blocks movement and projectiles.', cd: 12, cost: 20, cast(a) { placeWallProps(a, 'icewall', 3, 6); Audio.play('ice', 0.6, 1); AB.fp(a, 'cast'); } },
    r: FOCUS,
    g: guard(),
    passive: { name: 'Cold Blood', desc: 'Hitting a Frozen enemy shatters the ice for double damage. Immune to chill and freeze.', modOut(a, t, dmg) { if (t.st.freeze) { delete t.st.freeze; floatText(t.x, t.y, 'SHATTER', '#bbeeff', 0.8); fxBurst(t.x, t.y, 0.5, 18, '#dff', 4); Audio.play('shatter', 1, 0.6, t.x, t.y); return dmg * 2; } return dmg; } },
    domain: { name: 'Frozen Eternity', type: 'domain', cost: 120, dur: 6, cd: 60, r: 6.5, strength: 74, color: '#bbeeff', color2: '#06101a', sky: 'night', wall: 'ice',
      desc: 'Absolute zero. Time itself seems to freeze.',
      mech: 'Every 0.5s every enemy inside gains Chill (freezing within 2s) and takes 4 damage.',
      tick(D) { D.every(0.5, () => { for (const t of D.targets()) { Dhit(D, t, 4, { type: 'ice' }); Dstat(D, t, 'chill', 3); } }); } },
  },
  // 23 -----------------------------------------------------------------
  {
    id: 'yuka', name: 'Yuka', title: 'Star of Ruin', role: 'Mass and gravity manipulation', diff: 3, pitch: 1.1, slamMul: 2, kbMul: 1.8,
    desc: 'Adds virtual mass to her blows. Enemies fly into walls for double slam damage — and her domain is a black hole.',
    lore: 'A special-grade wanderer chasing a world without curses. She takes the scenic route.',
    stats: { hp: 115, en: 140, regen: 11, speed: 1.0, poise: 60 },
    vis: { skin: '#ecc8a8', hair: '#e8c860', hairStyle: 'long', eyes: 'normal', eyeCol: '#3a2a1a', outfit: '#2a2a3a', accent: '#c9a23a', fx: '#ffb040', weapon: 'fists' },
    strengths: ['Huge knockback, double wall-slam damage', 'Black-hole domain', 'Leap slam mobility'], weaknesses: ['Slow projectiles', 'Average defence'],
    unlock: { type: 'duel', v: 'yuka' },
    primary: meleeP('Mass Fists', 'Punches carrying virtual mass: massive knockback.', 15, { cd: 0.36, kb: 5, sound: 'punch' }),
    secondary: { name: 'Mass Throw', desc: 'Throw an object whose mass (and damage) grows with distance travelled.', cd: 1.6, cost: 12, cast(a) { AB.proj(a, { speed: 11, accel: 0.8, dmg: 12, kind: 'rock', color: '#ffb040', size: 0.8, kb: 8, sound: 'swing', pitch: 0.6, update(p, dt) { p.dmg += dt * 40; p.size = Math.min(1.8, p.size + dt * 0.6); } }); } },
    q: { name: 'Gravity Well', desc: 'A point of heavy gravity that drags enemies in and grinds them.', cd: 9, cost: 25, cast(a) { const p = AB.point(a, 9); AB.field(a, p.x, p.y, { r: 2.7, t: 2.5, pull: 5, dmg: 4, every: 0.3, color: '#ffb040' }); AB.fp(a, 'cast'); Audio.play('gravity'); } },
    e: { name: 'Star Rage Slam', desc: 'Leap to the target point and crash down with enormous mass.', cd: 10, cost: 30, cast(a) {
      const p = AB.point(a, 8); a.iframes = 0.4; AB.fp(a, 'cast', 0.4); Audio.play('dash', 0.6, 0.8);
      after(0.35, () => { if (a.dead) return; if (!mapSolid(Game.map, p.x | 0, p.y | 0)) { const ang = angTo(a.x, a.y, p.x, p.y); const d = Math.max(0, dist(a.x, a.y, p.x, p.y) - 0.5); AB.blink(a, d, ang); } AB.aoe(a, a.x, a.y, { r: 2.7, dmg: 50, kb: 12, status: [['stun', 0.5]], color: '#ffb040', sound: 'explode', shake: 0.8, stag: 40 }); }); } },
    r: FOCUS,
    g: guard({ name: 'Mass Armor', kbImmune: true, desc: 'Guard with immovable mass: immune to knockback while guarding.' }),
    passive: { name: 'Virtual Mass', desc: '80% more knockback; enemies she slams into walls take double slam damage.' },
    domain: { name: 'Gravitational Collapse', type: 'domain', cost: 130, dur: 6, cd: 60, r: 7, strength: 86, color: '#ffb040', color2: '#0a0602', sky: 'void', wall: 'stars',
      desc: 'A star collapses into a black hole at the centre of the domain.',
      mech: 'Enemies are pulled to the centre and crushed (4-16 dmg every 0.5s, more near the core). When the domain ends, the core implodes for 40 damage.',
      tick(D, dt) { for (const t of D.targets()) if (t.mass < 50) { const ang = angTo(t.x, t.y, D.x, D.y); moveActor(t, Math.cos(ang) * 3.5 * dt, Math.sin(ang) * 3.5 * dt); } if (Math.random() < 0.5) fxTrail(D.x + rand(-0.3, 0.3), D.y + rand(-0.3, 0.3), 0.5, '#000'); D.every(0.5, () => { for (const t of D.targets()) Dhit(D, t, 4 + (1 - clamp(dist(t.x, t.y, D.x, D.y) / D.r, 0, 1)) * 12); }); },
      end(D) { for (const t of Game.actors) if (isEnemyOf(D.caster, t) && dist(t.x, t.y, D.x, D.y) < 3) hit(D.caster, t, 40, { sureHit: true, kb: 12, x: D.x, y: D.y }); fxBurst(D.x, D.y, 0.5, 40, '#ffb040', 7); Audio.play('explode', 0.5, 1); } },
  },
  // 24 -----------------------------------------------------------------
  {
    id: 'mihana', name: 'Mihana', title: 'The Silent Edge', role: 'Defensive swordsmanship', diff: 2, pitch: 1.3, sureHitMul: 0.8,
    desc: 'A counter-fighter. Draws her blade faster than the eye can follow whenever enemies enter her range, and her barrier neutralises domains.',
    lore: 'Works three jobs to support her brothers. Will not lose to you.',
    stats: { hp: 105, en: 100, regen: 10, speed: 1.1 },
    vis: { skin: '#f2dccc', hair: '#5ab0e8', hairStyle: 'long', eyes: 'normal', eyeCol: '#3a5a8a', outfit: '#1a1a2a', accent: '#d8d8e8', fx: '#99ccff', weapon: 'katana' },
    strengths: ['Best anti-domain tools', 'Auto-counters', 'Strong parries'], weaknesses: ['Low burst', 'Weak domain clash'],
    unlock: { type: 'campaign', v: 1 },
    primary: meleeP('Iai Slash', 'Lightning-fast draw cuts.', 13, { cd: 0.24, range: 1.6, arc: 1.0, sound: 'slash' }),
    secondary: { name: 'Battojutsu Stance', desc: 'For 1.5s, automatically cut any enemy that enters 2.4 tiles (26 dmg).', cd: 3, cost: 10, cast(a) {
      addStatus(a, 'slow', 1.5, 0.5); AB.fp(a, 'guard', 1.5); const hitT = {};
      AB.zone({ x: a.x, y: a.y, r: 2.4, t: 1.5, follow: a, kind: 'stance', color: '#99ccff', tick(z) { z.x = a.x; z.y = a.y; for (const t of queryActors(z.x, z.y, z.r)) if (isEnemyOf(a, t) && !(hitT[t.id] > Game.time)) { hitT[t.id] = Game.time + 0.4; hit(a, t, 26 * 1.5, { type: 'phys', melee: true, kb: 4, stag: 20 }); fxLine(a.x, a.y, t.x, t.y, '#dff', 0.5); Audio.play('slash', 1.4, 0.6); } } }); } },
    q: { name: 'Flash Draw', desc: 'Dash through enemies with a single cut.', cd: 5, cost: 15, cast(a) { AB.dash(a, { time: 0.16, speed: 20, iframes: 0.16, dmg: 28, status: [['bleed', 2, 4]], kb: 3, sound: 'slash' }); } },
    e: { name: 'Simple Barrier', desc: 'A 6s barrier (2.2 tiles): destroys hostile projectiles, cuts enemies inside, and makes you immune to domain sure-hit while inside.', cd: 18, cost: 30, cast(a) {
      const z = AB.zone({ x: a.x, y: a.y, r: 2.2, t: 6, kind: 'barrier', color: '#99ccff', owner: a, acc: 0,
        blockProj(zz, p) { return p.team !== a.team && dist(p.x, p.y, zz.x, zz.y) < zz.r; },
        tick(zz, dt) { a.data.antiDomain = dist(a.x, a.y, zz.x, zz.y) < zz.r; zz.acc += dt; if (zz.acc > 0.5) { zz.acc = 0; for (const t of queryActors(zz.x, zz.y, zz.r)) if (isEnemyOf(a, t)) { hit(a, t, 12 * 1.5, { melee: true, kb: 3 }); fxLine(zz.x, zz.y, t.x, t.y, '#dff', 0.5); } } },
        onEnd() { a.data.antiDomain = false; } }); AB.fp(a, 'cast'); Audio.play('block', 0.6, 1); } },
    r: FOCUS,
    g: guard({ name: 'Parry', desc: 'Huge parry window. A perfect parry counters for 45 damage.', red: 0.5, parry: 2.0, onParry(a, src) { if (src && !src.dead && src.kind !== 'prop') { hit(a, src, 45, { melee: true, kb: 5, stag: 30 }); fxLine(a.x, a.y, src.x, src.y, '#fff', 0.5); } } }),
    passive: { name: 'New Shadow Style', desc: 'Counters (stance, barrier, parry) deal +50% damage. Sure-hit effects deal 20% less.' },
    domain: { name: 'Silent Blade', type: 'open', cost: 90, dur: 7, cd: 50, r: 4.5, strength: 58, anti: true, color: '#99ccff', color2: '#060a10', sky: 'night', wall: 'ice',
      desc: 'An expanded counter-barrier. Everything that enters is cut.',
      mech: 'Slashes every enemy inside every 0.3s (7 dmg). Destroys hostile projectiles entering the radius. Mihana is immune to enemy sure-hit effects for the duration.',
      start(D) { D.caster.data.antiDomain = true; D.zone = AB.zone({ x: D.x, y: D.y, r: D.r, t: D.def.dur, kind: 'invisible', blockProj: (z, p) => p.team !== D.caster.team && dist(p.x, p.y, z.x, z.y) < z.r }); },
      end(D) { D.caster.data.antiDomain = false; if (D.zone) D.zone.t = 0; },
      tick(D) { D.every(0.3, () => { for (const t of D.targets()) { Dhit(D, t, 7); fxLine(t.x - 0.4, t.y, t.x + 0.4, t.y, '#dff', 0.5, 3); } }); } },
  },
  // 25 -----------------------------------------------------------------
  {
    id: 'mekamaru', name: 'Mekamaru', title: 'Puppet Vanguard', role: 'Mechanical ranged combat', diff: 2, pitch: 0.65, immune: ['bleed', 'poison'],
    desc: 'A heavily armed battle-puppet piloted remotely. Rapid arm cannon, missiles, turrets and an ultra beam.',
    lore: 'The body is a machine. The pilot behind it was born unable to leave his bed.',
    stats: { hp: 160, en: 150, regen: 12, speed: 0.9, armor: 0.1, poise: 90, mass: 1.6 },
    vis: { skin: '#8a96a0', hair: '#4a5560', hairStyle: 'bald', eyes: 'visor', outfit: '#5a6670', accent: '#ff3333', fx: '#ff4444', weapon: 'cannon', bulk: 3, size: 1.1 },
    strengths: ['High sustained ranged damage', 'Very durable', 'Deployable turrets'], weaknesses: ['Slow', 'Takes 50% more electric damage'],
    unlock: { type: 'campaign', v: 2 },
    primary: shotP('Arm Cannon', 'Rapid-fire energy rounds.', { cd: 0.14, speed: 22, dmg: 6, kind: 'orb', color: '#ff4444', jitter: 0.04, sound: 'shoot', r: 0.1 }),
    secondary: { name: 'Ultra Cannon', desc: 'Charge for 0.5s, then fire a piercing beam (50 dmg).', cd: 4, cost: 25, cast(a) { AB.fp(a, 'cast', 0.6); Audio.play('cast', 0.5, 0.7); AB.channel(a, 0.5, 0.1, () => fxTrail(a.x + Math.cos(a.a) * 0.5, a.y + Math.sin(a.a) * 0.5, 0.45, '#ff4444'), { onEnd() { AB.beam(a, { dmg: 50, len: 16, width: 0.5, pierce: true, color: '#ff4444', color2: '#ffcc00', kb: 6, stag: 30 }); } }); } },
    q: { name: 'Missile Salvo', desc: 'Six homing missiles.', cd: 8, cost: 25, cast(a) { AB.proj(a, { count: 6, spread: 1.4, speed: 9, homing: 3.5, dmg: 6, kind: 'missile', color: '#ccc', life: 3, stagger: 0.08, target: true, trail: '#888', explode: { r: 1.2, dmg: 14, col: '#ff8a20', kb: 3 }, sound: 'shoot', pitch: 0.6 }); } },
    e: { name: 'Deploy Turret', desc: 'Deploy an automated turret (max 2) for 15s.', cd: 15, cost: 25, cast(a) { AB.summon(a, 'drone', { max: 2, life: 15 }); } },
    r: { name: 'Self-Repair', desc: 'Repair 27 HP over 3s.', cd: 15, cost: 20, cast(a) { addStatus(a, 'regen', 3, 9); Audio.play('heal', 0.5, 0.6); } },
    g: guard({ name: 'Shield Mode', desc: 'Lock down behind plating: 85% frontal damage reduction but you cannot move.', red: 0.85 }),
    passive: { name: 'Puppet Body', desc: 'Immune to bleed and poison. Takes 50% more electric damage. Cannot move while guarding.', onHurt(a, s, dmg, o) { return o.type === 'elec' ? dmg * 1.5 : dmg; }, mods(a, m) { if (a.guard.on) m.spd = 0; } },
    domain: { name: 'Mechanical Overdrive', type: 'transform', cost: 130, dur: 10, cd: 55, strength: 0, color: '#ff4444',
      desc: 'Every safety limiter removed. Flight mode engaged.',
      mech: '10s: +35% speed, +25% damage, the arm cannon fires twice per shot and cooldowns are halved.',
      start(D) { const a = D.caster; a.transform = { id: 'overdrive', double: true }; addBuff(a, 'ult', D.def.dur, { spd: 1.35, dmg: 1.25, cdMul: 0.5 }, { onEnd: x => { x.transform = null; } }); } },
  },
  // 26 -----------------------------------------------------------------
  {
    id: 'pando', name: 'Pando', title: 'The Three-Core Bear', role: 'Transformative melee combat', diff: 2, pitch: 0.6,
    desc: 'A cursed corpse with three cores. Swaps between Panda, Gorilla and Rhino forms — and gets back up once when knocked down.',
    lore: 'He is a panda. Probably. Please stop asking.',
    stats: { hp: 170, en: 100, regen: 9, speed: 1.0, poise: 90, mass: 1.6 },
    vis: { skin: '#f0f0f0', hair: '#f0f0f0', hairStyle: 'bald', eyes: 'normal', eyeCol: '#111', outfit: '#1a1a1a', accent: '#e8e8e8', fx: '#ffe8a0', weapon: 'fists', extra: ['ears'], bulk: 4, size: 1.1 },
    strengths: ['Highest health', 'Revives once per fight', 'Three playstyles'], weaknesses: ['Large target', 'No ranged attacks'],
    unlock: { type: 'start' },
    init(a) { a.data.core = 0; a.data.revived = false; },
    primary: { name: 'Core Paws', desc: 'Panda: balanced. Gorilla: slow, unblockable, staggering. Rhino: fast, heavy knockback.', cd: 0.35, cost: 0, cast(a) {
      const C = [{ dmg: 15, cd: 0.35 }, { dmg: 22, cd: 0.5, unblockable: true, stag: 22, heavy: true }, { dmg: 14, cd: 0.3, kb: 8 }][a.data.core];
      AB.melee(a, Object.assign({ primary: true, finisher: finisher(a), sound: 'punch', pitch: 0.8 }, C, { onHit: t => { if (a.transform && a.transform.id === 'primal') AB.aoe(a, t.x, t.y, { r: 1.4, dmg: 10, kb: 5, color: '#ffe8a0', noFx: false }); } }));
      a.cd.primary = C.cd; } },
    secondary: { name: 'Core Technique', desc: 'Panda: Bear Hug (stun). Gorilla: Drumming Beat (unblockable true damage). Rhino: Rhino Charge.', cd: 3, cost: 12, cast(a) {
      if (a.data.core === 0) AB.melee(a, { dmg: 20, status: [['stun', 1.0]], sound: 'punch', range: 1.3 });
      else if (a.data.core === 1) AB.melee(a, { dmg: 34, type: 'true', unblockable: true, sound: 'heavy', stag: 30, heavy: true });
      else AB.dash(a, { time: 0.3, speed: 15, dmg: 26, kb: 14, stag: 30 }); } },
    q: { name: 'Ground Slam', desc: 'Smash the ground: area damage and stun.', cd: 7, cost: 20, cast(a) { AB.aoe(a, a.x, a.y, { r: 2.5, dmg: 30, kb: 7, status: [['stun', 0.5]], color: '#ffe8a0', sound: 'explode', shake: 0.6 }); AB.fp(a, 'primary', 0.4); } },
    e: { name: 'Body Toss', desc: 'Grab the nearest enemy (not bosses) and hurl it — into walls or other enemies.', cd: 9, cost: 18, cast(a) {
      let best = null, bd = 2.2; for (const t of Game.actors) if (isEnemyOf(a, t) && !t.boss && t.mass < 50) { const d = dist(a.x, a.y, t.x, t.y); if (d < bd) { bd = d; best = t; } }
      if (!best) { a.cd.e = 0.3; a.en += 18; return; } hit(a, best, 15, { noKb: true }); best.x = a.x + Math.cos(a.a) * 0.4; best.y = a.y + Math.sin(a.a) * 0.4; best.vx = Math.cos(a.a) * 22; best.vy = Math.sin(a.a) * 22; best.kbSrc = a; addStatus(best, 'stun', 0.8);
      best.thrown = 0.6; AB.fp(a, 'primary', 0.4); Audio.play('swing', 0.5, 1); } },
    r: { name: 'Core Swap', desc: 'Cycle Panda → Gorilla → Rhino core.', cd: 1, cost: 0, cast(a) { a.data.core = (a.data.core + 1) % 3; floatText(a.x, a.y, ['PANDA', 'GORILLA', 'RHINO'][a.data.core] + ' CORE', '#ffe8a0', 0.8); Audio.play('block', 0.5, 0.6); } },
    g: guard(),
    passive: { name: 'Spare Core', desc: 'Once per fight, when defeated, switch cores and revive with 40% health. Thrown enemies damage those they hit.',
      onDeath(a) { if (a.data.revived) return false; a.data.revived = true; a.hp = a.maxHp * 0.4; a.data.core = (a.data.core + 1) % 3; floatText(a.x, a.y, 'CORE SWAP!', '#ffe8a0', 1.5, true); Audio.play('levelup', 0.7, 0.8); fxBurst(a.x, a.y, 0.5, 30, '#ffe8a0', 5); return true; } },
    domain: { name: 'Primal Awakening', type: 'transform', cost: 90, dur: 12, cd: 55, strength: 0, color: '#ffe8a0',
      desc: 'All three cores awaken at once into a towering beast.',
      mech: '12s: +40% damage, +20% armour, 4 HP/s regeneration, immune to knockback, and every punch creates a shockwave.',
      start(D) { const a = D.caster; a.transform = { id: 'primal', kbImmune: true }; a.size = 1.35; addBuff(a, 'ult', D.def.dur, { dmg: 1.4, armor: 0.2, regen: 4 }, { onEnd: x => { x.transform = null; x.size = 1; } }); } },
  },
  // 27 -----------------------------------------------------------------
  {
    id: 'kirosa', name: 'Kirosa', title: 'The Glass Astronomer', role: 'Spatial barriers', diff: 4, pitch: 1.3,
    desc: 'Shapes space into glass-like barrier panes: cages, walls and constellations that cut anyone crossing between them.',
    lore: 'She maps the stars by drawing lines between them. She maps her enemies the same way.',
    stats: { hp: 100, en: 150, regen: 12, speed: 1.0 },
    vis: { skin: '#f0dcd0', hair: '#c0a0e0', hairStyle: 'ponytail', eyes: 'normal', eyeCol: '#6a4aaa', outfit: '#2a2040', accent: '#aaeeff', fx: '#aaeeff', weapon: 'fists', extra: ['halo'] },
    strengths: ['Superb battlefield control', 'All-direction barrier guard', 'Line damage between panes'], weaknesses: ['Low burst without setup', 'Fragile'],
    unlock: { type: 'duel', v: 'kirosa' },
    primary: { name: 'Barrier Shards', desc: 'Glass shards that ricochet off walls.', cd: 0.26, cost: 0, ranged: true, cast(a) { AB.proj(a, { anim: 'primary', speed: 18, dmg: 9, kind: 'shard', color: '#aaeeff', bounce: 1 + (a.data.bounceBonus || 0), sound: 'ice', pitch: 2 }); } },
    secondary: { name: 'Barrier Cage', desc: 'Encase the target in your crosshair in a cage: immobile and +25% damage taken for 2s.', cd: 5, cost: 18, cast(a) { const t = AB.crosshair(a, 12, 0.25); AB.fp(a, 'cast'); if (!t || t.kind === 'prop') { a.cd.secondary = 0.3; a.en += 18; return; } addStatus(t, 'caged', 2); AB.zone({ x: t.x, y: t.y, r: 0.5, t: t.boss ? 0.7 : 2, kind: 'cage', color: '#aaeeff' }); Audio.play('shatter', 1.5, 0.5); } },
    q: { name: 'Pane Wall', desc: 'Raise three barrier panes (7s) that block projectiles and movement.', cd: 7, cost: 15, cast(a) { const ps = placeWallProps(a, 'pane', 3, 7); a.data.panes = (a.data.panes || []).filter(p => !p.dead).concat(ps); Audio.play('block', 1.6, 0.6); AB.fp(a, 'cast'); } },
    e: { name: 'Shatter', desc: 'Detonate all your panes, cutting everything around each one (30 dmg).', cd: 4, cost: 15, cast(a) { const ps = (a.data.panes || []).filter(p => !p.dead); ps.forEach(p => { AB.aoe(a, p.x, p.y, { r: 1.8, dmg: 30, color: '#aaeeff', kb: 4 }); p.hp = 0; killActor(p, null); }); a.data.panes = []; Audio.play('shatter', 1, 1); AB.fp(a, 'cast'); if (!ps.length && a === Game.player) Game.msg('No panes to shatter', '#aef', 0.8); } },
    r: FOCUS,
    g: guard({ name: 'Bubble', desc: 'A spherical barrier: blocks 75% of damage from every direction.', type: 'barrier', red: 0.75 }),
    passive: { name: 'Constellation', desc: 'Enemies standing on lines between two of your panes take 15 damage per second.',
      tick(a, dt) { const ps = (a.data.panes || []).filter(p => !p.dead); if (ps.length < 2) return; a.data.cAcc = (a.data.cAcc || 0) + dt; if (a.data.cAcc < 0.25) return; a.data.cAcc = 0;
        for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) { const p = ps[i], q = ps[j]; const L = dist(p.x, p.y, q.x, q.y); if (L > 6) continue; if (Math.random() < 0.3) fxLine(p.x, p.y, q.x, q.y, '#aef', 0.6, 3);
          for (const t of Game.actors) { if (!isEnemyOf(a, t)) continue; const dx = q.x - p.x, dy = q.y - p.y; const u = clamp(((t.x - p.x) * dx + (t.y - p.y) * dy) / (L * L), 0, 1); if (dist(t.x, t.y, p.x + dx * u, p.y + dy * u) < t.r + 0.15) hit(a, t, 4, { noKb: true, noCrit: true, silent: true }); } } } },
    domain: { name: 'Fractured Constellation', type: 'domain', cost: 130, dur: 7, cd: 60, r: 7, strength: 78, color: '#aaeeff', color2: '#040814', sky: 'void', wall: 'glass',
      desc: 'A planetarium of glass. Every star is connected — and the lines cut.',
      mech: 'Every 2s every enemy inside is caged for 1s. Every 0.4s a cutting line flashes across the domain (10 dmg to enemies near it). Barrier Shards bounce 3 more times.',
      start(D) { D.caster.data.bounceBonus = 3; }, end(D) { D.caster.data.bounceBonus = 0; },
      tick(D) { D.every(2, () => { for (const t of D.targets()) Dstat(D, t, 'caged', 1); Audio.play('shatter', 1.4, 0.5); });
        D.every2(0.4, () => { const ts = D.targets(); if (!ts.length) return; const t = choice(ts); const ang = rand(0, Math.PI); const x0 = t.x + Math.cos(ang) * 3, y0 = t.y + Math.sin(ang) * 3, x1 = t.x - Math.cos(ang) * 3, y1 = t.y - Math.sin(ang) * 3; fxLine(x0, y0, x1, y1, '#dff', 0.5); for (const u of ts) { const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy; const k = clamp(((u.x - x0) * dx + (u.y - y0) * dy) / L2, 0, 1); if (dist(u.x, u.y, x0 + dx * k, y0 + dy * k) < 0.6) Dhit(D, u, 10); } }); } },
  },
  // 28 -----------------------------------------------------------------
  {
    id: 'takabo', name: 'Takabo', title: 'The Unfunny Comedian', role: 'Reality distortion', diff: 4, pitch: 1.2,
    desc: 'A failed comedian whose technique makes whatever he finds funny real. Cartoon bombs, springs, rewinds — and very hard to kill.',
    lore: 'Twelve years without a laugh. Then a curse finally got the joke.',
    stats: { hp: 120, en: 120, regen: 10, speed: 1.05 },
    vis: { skin: '#e8c8a8', hair: '#1a1a1a', hairStyle: 'slick', eyes: 'normal', eyeCol: '#2a2a2a', outfit: '#e8d040', accent: '#d02020', fx: '#ffe040', weapon: 'fists', extra: ['grin'] },
    strengths: ['Survives lethal blows', 'Rewinds his health', 'Chaotic crowd control'], weaknesses: ['Unpredictable', 'Average damage'],
    unlock: { type: 'level', v: 5 },
    init(a) { a.data.hpHist = []; a.data.luckCd = 0; },
    primary: { name: 'Punchline', desc: 'Punches with a 15% chance to also fling a rubber chicken.', cd: 0.34, cost: 0, cast(a) { AB.melee(a, { primary: true, dmg: 13, finisher: finisher(a), sound: 'punch' }); if (chance(0.15)) { AB.proj(a, { speed: 14, dmg: 12, kind: 'chicken', color: '#ff4', sound: 'honk', noAnim: true, kb: 5 }); } } },
    secondary: { name: 'Gag Bomb', desc: 'Lob a cartoon bomb that explodes on landing.', cd: 3, cost: 14, cast(a) { AB.proj(a, { speed: 8, vz: 3.5, grav: 8, z: 0.5, dmg: 0, kind: 'bomb', color: '#222', sound: 'boing', life: 3, onGround: p => explode(p.x, p.y, 2.2, 34, a, { col: '#ffe040', kb: 10 }), onWall: p => explode(p.x, p.y, 2.2, 34, a, { col: '#ffe040', kb: 10 }) }); } },
    q: { name: 'Spring Trap', desc: 'Place a spring pad (10s, 3 uses) that launches enemies who step on it.', cd: 6, cost: 12, cast(a) {
      const p = AB.point(a, 6); const pad = addActor(makeProp('springpad', p.x, p.y)); pad.lifeT = 10; pad.uses = 3; AB.fp(a, 'cast');
      AB.zone({ x: p.x, y: p.y, r: 0.6, t: 10, kind: 'invisible', tick(z) { if (pad.dead || pad.uses <= 0) { z.t = 0; pad.lifeT = 0; return; } for (const t of queryActors(z.x, z.y, 0.6)) if (isEnemyOf(a, t) && !(t.springT > Game.time)) { t.springT = Game.time + 1; pad.uses--; const ang = rand(0, TAU); hit(a, t, 15, { kbx: Math.cos(ang), kby: Math.sin(ang), kb: 18, status: [['stun', 1.0]] }); Audio.play('boing', 1, 0.9); floatText(t.x, t.y, 'BOING!', '#ffe040', 0.8); } } }); } },
    e: { name: 'Comeback', desc: 'For 1.5s, halve damage taken and reflect 150% of it back at attackers.', cd: 12, cost: 20, cast(a) { a.data.retort = 1.5; floatText(a.x, a.y, 'OH YEAH?!', '#ffe040', 0.8); Audio.play('honk', 0.8, 0.8); AB.fp(a, 'guard', 0.5); } },
    r: { name: 'Rewind Gag', desc: 'Rewind your health to what it was 3 seconds ago (if higher).', cd: 14, cost: 20, cast(a) { const h = a.data.hpHist[0]; if (h && h > a.hp) { const d = h - a.hp; a.hp = Math.min(a.maxHp, h); floatText(a.x, a.y, 'REWIND +' + Math.round(d), '#ffe040', 1); Audio.play('boing', 0.6, 0.8); } else { floatText(a.x, a.y, 'NOTHING TO REWIND', '#888', 0.8); a.cd.r = 1; } } },
    g: guard(),
    passive: { name: 'It\'s Funny, So It\'s Fine', desc: 'Lethal damage has a 30% chance to leave you at 1 HP instead (20s cooldown).',
      tick(a, dt) { a.data.histT = (a.data.histT || 0) + dt; if (a.data.histT > 0.25) { a.data.histT = 0; a.data.hpHist.push(a.hp); if (a.data.hpHist.length > 12) a.data.hpHist.shift(); } if (a.data.retort > 0) a.data.retort -= dt; if (a.data.luckCd > 0) a.data.luckCd -= dt; },
      onHurt(a, src, dmg) { if (a.data.absurd && chance(0.5)) { floatText(a.x, a.y, 'CONFETTI', '#ffe040', 0.6); fxBurst(a.x, a.y, 0.8, 10, choice(['#f44', '#4f4', '#44f', '#ff4']), 3); return 0; } if (a.data.retort > 0 && src && !src.dead && src !== a && src.kind !== 'prop') { hit(a, src, dmg * 1.5, { type: 'true', noKb: true }); return dmg * 0.5; } return dmg; },
      onDeath(a) { if (a.data.luckCd <= 0 && chance(0.3)) { a.hp = 1; a.data.luckCd = 20; floatText(a.x, a.y, 'NOT FUNNY!', '#ffe040', 1.4, true); Audio.play('honk'); return true; } return false; } },
    domain: { name: 'Absurd Reality', type: 'domain', cost: 110, dur: 7, cd: 55, r: 7, strength: 65, random: 0.3, color: '#ffe040', color2: '#140a1a', sky: 'night', wall: 'stage',
      desc: 'A comedy stage where only funny things are allowed to happen.',
      mech: 'Takabo cannot die inside, half of all damage to him becomes confetti, and anvils fall on enemies every second (30 dmg + stun). Clash power is wildly random (±30%).',
      start(D) { D.caster.data.cannotDie = true; D.caster.data.absurd = true; },
      end(D) { D.caster.data.cannotDie = false; D.caster.data.absurd = false; },
      tick(D) { D.every(1, () => { const ts = D.targets(); if (ts.length) { const t = choice(ts); AB.erupt(D.caster, t.x, t.y, { r: 1.1, dmg: 30, delay: 0.5, color: '#888', status: [['stun', 0.6]], sound: 'heavy', sureHit: true }); } }); } },
  },
  // 29 -----------------------------------------------------------------
  {
    id: 'kurasa', name: 'Kurasa', title: 'The Bastion', role: 'Defensive techniques', diff: 1, pitch: 0.8, sureHitMul: 0.4,
    desc: 'A veteran guardian with the strongest guard in the game. Counters attackers, shields himself and his domain cancels the sure-hit of others.',
    lore: 'He has no flashy technique. He has never needed one.',
    stats: { hp: 150, en: 120, regen: 10, speed: 0.95, armor: 0.15, poise: 85 },
    vis: { skin: '#e0c0a0', hair: '#3a2a1a', hairStyle: 'short', eyes: 'normal', eyeCol: '#2a2a2a', outfit: '#2a3a5a', accent: '#c9c9d9', fx: '#7fb0ff', weapon: 'shield', extra: ['headband'] },
    strengths: ['Best guard and parry reflect', 'Sure-hit deals only 40%', 'Anti-domain sanctuary'], weaknesses: ['Low mobility', 'Modest damage'],
    unlock: { type: 'level', v: 8 },
    primary: meleeP('Guardian Sword', 'Measured, reliable sword strikes.', 15, { cd: 0.36, sound: 'slash' }),
    secondary: { name: 'Counter Field', desc: 'For 1.2s melee attackers are countered for 22 damage and their hits are halved.', cd: 4, cost: 12, cast(a) { a.data.counterT = 1.2; AB.fp(a, 'guard', 0.6); Audio.play('block', 0.7, 0.7); } },
    q: { name: 'Fortify', desc: 'Gain a 45-point damage shield for 6s.', cd: 10, cost: 20, cast(a) { addStatus(a, 'shield', 6, 45); Audio.play('block', 0.5, 0.8); AB.fp(a, 'cast'); } },
    e: { name: 'Bastion Bash', desc: 'Charge with your shield: knockback and stun.', cd: 6, cost: 15, cast(a) { AB.dash(a, { time: 0.14, speed: 15, dmg: 24, kb: 12, status: [['stun', 0.8]], stag: 30 }); } },
    r: FOCUS,
    g: guard({ name: 'Absolute Guard', desc: 'Blocks 85% of frontal damage. Perfect parries reflect projectiles.', red: 0.85, parry: 1.3, reflect: true }),
    passive: { name: 'Unyielding', desc: '15% armour. Sure-hit domain effects deal only 40%.', tick(a, dt) { if (a.data.counterT > 0) a.data.counterT -= dt; }, onHurt(a, src, dmg, o) { if (a.data.counterT > 0 && o.melee && src && !src.dead) { hit(a, src, 22, { melee: true, kb: 4 }); fxLine(a.x, a.y, src.x, src.y, '#7fb0ff', 0.5); return dmg * 0.5; } if (a.data.sanct) dmg *= 0.5; return dmg; } },
    domain: { name: 'Absolute Sanctuary', type: 'open', cost: 100, dur: 8, cd: 55, r: 6, strength: 80, clashBonus: 1.25, anti: true, color: '#7fb0ff', color2: '#060a14', sky: 'night', wall: 'shrine',
      desc: 'An anti-domain sanctuary. Inside, no one\'s sure-hit is sure.',
      mech: 'Kurasa is immune to enemy sure-hit effects, takes 50% damage and regenerates 4 HP/s. Enemies inside are weakened. +25% clash power when contesting another domain.',
      start(D) { D.caster.data.antiDomain = true; D.caster.data.sanct = true; }, end(D) { D.caster.data.antiDomain = false; D.caster.data.sanct = false; },
      tick(D) { addStatus(D.caster, 'regen', 0.5, 4); D.every(0.5, () => { for (const t of D.targets()) Dstat(D, t, 'weaken', 0.7); }); } },
  },
  // 30 -----------------------------------------------------------------
  {
    id: 'naoya', name: 'Naoya', title: 'The 24-Frame Rule', role: 'Extreme-speed combat', diff: 4, pitch: 1.15, dashes: 3,
    desc: 'The fastest fighter alive. Builds momentum while moving and traps foes inside single frames of animation.',
    lore: 'Arrogant heir to an old clan. Unfortunately, also exactly as fast as he claims.',
    stats: { hp: 90, en: 120, regen: 11, speed: 1.35, dashes: 3 },
    vis: { skin: '#f0d8c0', hair: '#e8d070', hairStyle: 'slick', eyes: 'slit', eyeCol: '#3a3a5a', outfit: '#1a1a2a', accent: '#c9a23a', fx: '#ffe8a0', weapon: 'fists' },
    strengths: ['Fastest movement and momentum', 'Frame Lock stuns', '3 dash charges'], weaknesses: ['Lowest durability', 'Punishing if caught'],
    unlock: { type: 'duel', v: 'naoya' },
    primary: meleeP('Frame Palm', 'Rapid palm strikes.', 11, { cd: 0.22, sound: 'punch' }),
    secondary: { name: 'Projection Burst', desc: 'Dash through enemies at 24 frames per second, freezing them in a frame (1s).', cd: 2, cost: 10, cast(a) { AB.dash(a, { time: 0.18, speed: 22, iframes: 0.18, dmg: 18, status: [['framed', 1.0]], kb: 2 }); } },
    q: { name: 'Frame Lock', desc: 'Fire a projectile that freezes the target in a frame for 2s. Hitting a framed enemy shatters it for +20 damage.', cd: 6, cost: 18, cast(a) { AB.proj(a, { speed: 20, dmg: 10, kind: 'orb', color: '#ffe8a0', status: [['framed', 2]], sound: 'shoot', pitch: 1.5 }); } },
    e: { name: 'Acceleration', desc: '+35% speed for 5s; your next melee hit within 5s is a sonic boom (+40 area damage).', cd: 9, cost: 15, cast(a) { addStatus(a, 'haste', 5, 0.35); a.data.boom = 5; Audio.play('dash', 1.4, 0.8); AB.fp(a, 'cast', 0.2); } },
    r: FOCUS,
    g: guard({ name: 'Afterimage', desc: 'While guarding you have a 50% chance to evade attacks entirely.', red: 0.4 }),
    passive: { name: 'Projection Sorcery', desc: 'Gain up to +40% speed while moving continuously. Framed enemies hit again shatter for +20 damage.',
      tick(a, dt) { const moving = Math.abs(a.moveX) + Math.abs(a.moveY) > 0.1; a.data.mom = moving ? Math.min(0.4, (a.data.mom || 0) + dt * 0.25) : Math.max(0, (a.data.mom || 0) - dt * 2); if (a.data.boom > 0) a.data.boom -= dt; a.data.evadeChance = a.guard.on ? 0.5 : 0; },
      mods(a, m) { m.spd *= 1 + (a.data.mom || 0); },
      modOut(a, t, dmg, o) { if (t.st.framed && !o.dot) { delete t.st.framed; dmg += 20; floatText(t.x, t.y, 'FRAME BREAK', '#ffe8a0', 0.7); } if (o.melee && a.data.boom > 0) { a.data.boom = 0; after(0.01, () => AB.aoe(a, t.x, t.y, { r: 1.5, dmg: 40, kb: 9, color: '#ffe8a0', sound: 'explode' })); } return dmg; } },
    domain: { name: 'Temporal Fracture', type: 'domain', cost: 110, dur: 6, cd: 55, r: 6.5, strength: 76, color: '#ffe8a0', color2: '#0a0a04', sky: 'night', wall: 'film',
      desc: 'A film reel of time. Inside, everyone else is stuck at 24 frames per second.',
      mech: 'Enemies inside are slowed 75%. Every 0.6s any enemy that moved is frame-locked (0.5s) and takes 8 damage. Naoya gains +50% speed.',
      start(D) { D.data.pos = {}; },
      tick(D) { addStatus(D.caster, 'haste', 0.5, 0.5); D.every(0.6, () => { for (const t of D.targets()) { Dstat(D, t, 'slow', 0.7, 0.75); const p = D.data.pos[t.id]; if (p && dist(p[0], p[1], t.x, t.y) > 0.15) { Dstat(D, t, 'framed', 0.5); Dhit(D, t, 8); } D.data.pos[t.id] = [t.x, t.y]; } }); } },
  },
];
const CHAR = {}; CHARACTERS.forEach(c => CHAR[c.id] = c);
