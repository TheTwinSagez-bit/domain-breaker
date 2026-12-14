// ===== progression.js — saves, XP, unlocks, achievements, mastery, statistics, export/import =====
const ACHIEVEMENTS = [
  ['firstblood', 'First Exorcism', 'Defeat your first curse.'],
  ['domain', 'Domain Expansion', 'Activate a domain expansion or ultimate.'],
  ['clash', 'Refinement', 'Win a domain clash.'],
  ['veil', 'Hollow Veil', 'Raise a Hollow Veil inside an enemy domain.'],
  ['rift', 'Rift Flash', 'Land a perfectly timed Rift Flash.'],
  ['rift5', 'Chain of Sparks', 'Land 5 Rift Flashes in a single run.'],
  ['parry', 'Perfect Guard', 'Perform a perfect parry.'],
  ['combo20', 'Twenty Blows', 'Reach a 20-hit combo.'],
  ['secret', 'Secret Hunter', 'Discover a secret room.'],
  ['allsecrets', 'Cartographer', 'Find every secret in a campaign level.'],
  ['untouched', 'Untouchable', 'Clear a campaign chapter without taking damage (at least 8 kills).'],
  ['jackpot', 'Immortal Jackpot', 'Hit the jackpot as Hikaro.'],
  ['ch1', 'Last Train', 'Clear Chapter 1.'],
  ['ch5', 'Ward Closed', 'Clear Chapter 5.'],
  ['campaign', 'Domain Breaker', 'Defeat the Hollow Sovereign and clear the campaign.'],
  ['hardclear', 'Hardened', 'Clear the campaign finale on Hard or Nightmare.'],
  ['nightmare', 'Nightmare\'s End', 'Clear the campaign finale on Nightmare.'],
  ['wave10', 'Holding the Line', 'Reach wave 10 in Endless Survival.'],
  ['wave20', 'Endless', 'Reach wave 20 in Endless Survival.'],
  ['wave30', 'Eternal Exorcist', 'Reach wave 30 in Endless Survival.'],
  ['bossrush', 'Gauntlet', 'Complete the full Boss Rush gauntlet.'],
  ['duel', 'Sorcerer Duelist', 'Win a Sorcerer Duel.'],
  ['duelmaster', 'Grandmaster', 'Win a Sorcerer Duel on Master difficulty.'],
  ['collector', 'Full Roster', 'Unlock all 30 sorcerers.'],
  ['mastery', 'Mastery', 'Reach mastery level 5 with any sorcerer.'],
  ['variety', 'Versatile', 'Play as 10 different sorcerers.'],
  ['kills1000', 'Thousand Curses', 'Exorcise 1000 curses in total.'],
];
const Progress = {
  d: null, noDamage: true, toastQ: [],
  fresh() {
    return { version: 1, xp: 0, mastery: {}, duelWins: {}, campaign: { cleared: 0, best: {}, diffCleared: {} }, ach: {}, scores: { survival: [], bossrush: [], duel: [] }, stats: { kills: 0, deaths: 0, domains: 0, clashesWon: 0, rifts: 0, parries: 0, secrets: 0, bossKills: 0, playtime: 0, runs: 0 }, cosmetic: {}, played: {}, settings: null, bestWave: 0, last: { char: 'juyi' } };
  },
  load() { const s = Store.load(); this.d = Object.assign(this.fresh(), s || {}); for (const k of ['campaign', 'scores', 'stats']) this.d[k] = Object.assign(this.fresh()[k], this.d[k] || {}); return this.d; },
  save() { if (this.d) Store.save(this.d); },
  level() { return 1 + Math.floor(this.d.xp / 400); },
  levelProgress() { return (this.d.xp % 400) / 400; },
  stat(k, n) { this.d.stats[k] = (this.d.stats[k] || 0) + n; if (k === 'kills' && this.d.stats.kills >= 1000) this.unlockAch('kills1000'); },
  charStat(id, k, n) { const m = this.d.mastery[id] || (this.d.mastery[id] = { xp: 0, kills: 0, techs: 0, domains: 0, wins: 0 }); m[k] = (m[k] || 0) + n; },
  mastery(id) { const m = this.d.mastery[id]; return m ? Math.min(5, Math.floor(Math.sqrt(m.xp / 80))) : 0; },
  addXP(id, n) {
    n = Math.round(n); if (n <= 0) return; const before = this.level(); this.d.xp += n; this.charStat(id, 'xp', n);
    if (this.level() > before) { this.toast('ACCOUNT LEVEL ' + this.level() + '!', '#ffd84a'); Audio.play('levelup'); }
    if (this.mastery(id) >= 5) this.unlockAch('mastery');
  },
  unlockAch(id) {
    if (!this.d || this.d.ach[id]) return; const A = ACHIEVEMENTS.find(a => a[0] === id); if (!A) return;
    this.d.ach[id] = Date.now(); this.toast('ACHIEVEMENT: ' + A[1], '#c9a0ff'); Audio.play('achieve'); this.save();
  },
  toast(text, col) { this.toastQ.push({ text, col }); if (typeof UI !== 'undefined') UI.flushToasts(); },
  isUnlocked(id) {
    const c = CHAR[id]; if (!c) return false; const u = c.unlock, d = this.d;
    if (u.type === 'start') return true;
    if (u.type === 'campaign') return d.campaign.cleared >= u.v;
    if (u.type === 'duel') return !!d.duelWins[u.v] || this.level() >= 30;
    if (u.type === 'level') return this.level() >= u.v;
    if (u.type === 'survival') return d.bestWave >= u.v;
    return false;
  },
  unlockText(id) {
    const u = CHAR[id].unlock;
    if (u.type === 'start') return 'Available from the start';
    if (u.type === 'campaign') return 'Clear Campaign Chapter ' + u.v;
    if (u.type === 'duel') return 'Defeat ' + CHAR[id].name + ' in a Sorcerer Duel (or reach account level 30)';
    if (u.type === 'level') return 'Reach account level ' + u.v;
    if (u.type === 'survival') return 'Reach wave ' + u.v + ' in Endless Survival';
    return '';
  },
  unlockedList() { return CHARACTERS.filter(c => this.isUnlocked(c.id)).map(c => c.id); },
  // compare unlocks before/after an action and announce new ones
  snapshot() { return new Set(this.unlockedList()); },
  announce(before) {
    for (const id of this.unlockedList()) if (!before.has(id)) this.toast('NEW SORCERER UNLOCKED: ' + CHAR[id].name.toUpperCase(), CHAR[id].vis.fx);
    if (this.unlockedList().length >= CHARACTERS.length) this.unlockAch('collector');
  },
  diffUnlocked(k) { const c = this.d.campaign; if (k === 'easy' || k === 'normal') return true; if (k === 'hard') return c.cleared >= 5; if (k === 'nightmare') return c.cleared >= 10; return false; },
  played(id) { this.d.played[id] = 1; if (Object.keys(this.d.played).length >= 10) this.unlockAch('variety'); },
  recordScore(mode, entry) { const L = this.d.scores[mode]; L.push(entry); L.sort((a, b) => b.score - a.score); L.length = Math.min(L.length, 10); this.save(); return L.indexOf(entry); },
  cosmetics(id) { const m = this.mastery(id); const out = [{ i: 0, name: 'Default' }]; if (m >= 2) out.push({ i: 1, name: 'Ivory (Mastery 2)' }); if (m >= 3) out.push({ i: 2, name: 'Crimson (Mastery 3)' }); if (m >= 5) out.push({ i: 3, name: 'Abyssal (Mastery 5)' }); return out; },
  exportStr() { const d = Object.assign({}, this.d, { settings: Settings.s }); return 'DBSAVE1:' + btoa(unescape(encodeURIComponent(JSON.stringify(d)))); },
  importStr(str) {
    try {
      str = str.trim(); let json = str;
      if (str.startsWith('DBSAVE1:')) json = decodeURIComponent(escape(atob(str.slice(8))));
      const d = JSON.parse(json); if (!d || d.version !== 1 || typeof d.xp !== 'number') throw new Error('bad');
      this.d = Object.assign(this.fresh(), d); if (d.settings) { Settings.init(d.settings); Audio.applyVolume(); }
      this.save(); return true;
    } catch (e) { return false; }
  },
  reset() { Store.clear(); this.d = this.fresh(); this.save(); },
};
