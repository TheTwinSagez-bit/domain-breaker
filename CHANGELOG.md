# Changelog

## 1.0.0 — 2026-12-14
First complete release.

### Added
- Software raycasting engine: textured walls/floors/ceilings, skies, fog, coloured dynamic lights, doors, push-wall secrets, hazards, billboard sprites, domain interiors.
- 30 data-driven fighters with procedural portraits, sprites and first-person hands; 210 abilities, 30 passives, 30 domains/ultimates.
- Domain engine: cast/interrupt, closed/open/transform types, sure-hit, trapping barriers, barrier HP, clashes, Hollow Veil, burnout.
- Combat: combos, finishers, Rift Flash, guard/parry/Infinity/reflect guards, dash/dodge, focus, knockback, wall slams, poise/stagger, crits/backstabs, 25+ statuses, summons, transformations, explosive props.
- Curses, summons and 5 bosses with phases and domains; flow-field AI; sorcerer AI with guard/parry/dodge/domain logic.
- Modes: Campaign (10 chapters), Endless Survival, Boss Rush + Gauntlet, Training, Sorcerer Duel.
- Progression: XP, levels, mastery, palette cosmetics, 27 achievements, records, statistics, difficulty unlocks, save export/import.
- Menus: animated raycast title, character select/collection, settings with presets and rebinding, records, how-to-play, credits, pause, results, upgrade picker, training panel, toasts.
- Procedural Web Audio SFX and per-theme generative music.
- Single-file build (`tools/build.js`) and in-game Download button producing an offline copy.
- Automated tests: smoke (all fighters, all modes), campaign structure/completion, download/offline, save system.

### Balance / fixes during release testing
- Rift Flash now requires a fresh click on the beat (holding attack could trigger it every swing).
- Sorcerer-vs-sorcerer damage ×0.55 and AI primary-attack pacing so duels last long enough for guards, parries and domains.
- Domains are sealed for the first 7s of each duel round.
- Locked campaign chapters retry seeds deterministically until the key/lock layout is valid (chapters 3, 4, 6, 8 previously lost their lock).
- Copied techniques (Yuto's Mimicry) now carry the per-fighter state they need.
- AI no longer crashes when a wind-up ends without a queued attack.
- Download button no longer loses the embedded source.
- "Untouchable" requires at least 8 kills; chapter clears award a score bonus.
- Ability bar moved to the bottom-right so it no longer overlaps the health/energy bars.
