# Changelog

## 1.1.0 — 2026-12-14
Web deployment release.

### Added
- GitHub Pages deployment workflow (build → test → publish on every push to `main`) and a CI workflow for pull requests.
- `tools/site.js` assembles the static site (`index.html`, `DomainBreaker.html`, `version.json`, `404.html`, `.nojekyll`, `robots.txt`).
- Loading screen with progress bar (asset generation is staged so it paints on slow machines) and a "click or press any key to start" title splash that unlocks audio and gives the page keyboard focus (needed inside iframes).
- Version + build commit shown on the title, splash, credits and diagnostics overlay.
- Embedding support (Google Sites): pointer-lock fallback to free-mouse look with edge turning, pause on focus loss, storage-blocked detection with in-memory saves and a warning, Fullscreen and "Open full game ↗" buttons.
- Automatic resolution scaling (on by default) — lowers internal resolution when the frame cap can't be held and restores it when performance recovers.
- Chromebooks (CrOS) default to the Low preset; the Low preset renders the HUD at 640×360.
- Tests: `tests/embed.js` (standalone over HTTP + three iframe sandboxes), `tests/perf.js` (CPU-throttled probe).
- SEO/social meta tags and an inline favicon (no extra requests).

### Changed
- Page shell (`PAGE` in `src/util.js`) is shared by the build and the Download button, so downloads stay byte-identical to the hosted page.
- Domain floor rendering uses a per-frame lookup table (removes a sqrt+sin per pixel); sprite drawing uses incremental texture stepping.

### Fixed
- Embed detection was wrong because a global `self()` helper shadows `window.self`.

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
