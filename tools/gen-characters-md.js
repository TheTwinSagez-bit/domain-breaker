// Regenerates CHARACTERS.md from the game's own data. node tools/gen-characters-md.js
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage();
  await pg.goto('file://' + path.join(__dirname, '..', 'index.html')); await pg.waitForFunction(() => typeof Main !== 'undefined' && Main.ready, null, { timeout: 60000 });
  const md = await pg.evaluate(() => {
    const K = { primary: 'LMB', secondary: 'RMB', q: 'Q', e: 'E', r: 'R', g: 'G' };
    let s = '# Characters\n\nAll 30 fighters are defined data-first in `src/characters.js`. This file is generated from that data by `node tools/gen-characters-md.js` — do not edit by hand.\n\n';
    s += '> Names are **provisional placeholders**. See README → Intellectual property before any public release.\n\n';
    s += '| # | Name | Title | Role | Difficulty | HP | CE | Domain / Ultimate | Unlock |\n|---|---|---|---|---|---|---|---|---|\n';
    CHARACTERS.forEach((c, i) => { s += `| ${i + 1} | ${c.name} | ${c.title} | ${c.role} | ${'★'.repeat(c.diff)} | ${c.stats.hp} | ${c.stats.en || '— (adrenaline)'} | ${c.domain.name} (${c.domain.type}) | ${Progress.unlockText(c.id)} |\n`; });
    for (const c of CHARACTERS) {
      const S = c.stats, D = c.domain;
      s += `\n## ${c.name} — ${c.title}\n\n*${c.role}* · Difficulty ${'★'.repeat(c.diff)}${'☆'.repeat(5 - c.diff)} · Unlock: ${Progress.unlockText(c.id)}\n\n${c.desc}\n\n> ${c.lore}\n\n`;
      s += `**Stats:** HP ${S.hp} · CE ${S.en || 0} · regen ${S.regen || 0}/s · speed ${S.speed || 1}× · armour ${Math.round((S.armor || 0) * 100)}% · crit ${Math.round((S.crit || 0.05) * 100)}%\n\n`;
      s += `**Strengths:** ${c.strengths.join('; ')}  \n**Weaknesses:** ${c.weaknesses.join('; ')}\n\n| Key | Ability | Cost | Cooldown | Description |\n|---|---|---|---|---|\n`;
      for (const k of ['primary', 'secondary', 'q', 'e', 'r', 'g']) { const a = c[k]; if (a) s += `| ${K[k]} | ${a.name} | ${a.cost || 0} | ${a.cd || 0}s | ${a.desc} |\n`; }
      s += `| F | **${D.name}** (${D.type}) | ${D.adren ? '100 adrenaline' : D.cost} | ${D.cd}s | ${D.desc} ${D.mech || ''} Duration ${D.dur}s${D.strength ? ', clash strength ' + D.strength : ''}. |\n`;
      s += `\n**Passive — ${c.passive.name}:** ${c.passive.desc}\n`;
    }
    return s;
  });
  fs.writeFileSync(path.join(__dirname, '..', 'CHARACTERS.md'), md); console.log('CHARACTERS.md written', md.length); await b.close();
})();
