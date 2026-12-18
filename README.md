# Domain Breaker

Retro first-person supernatural sorcery combat — a DOOM-style raycaster where 30 sorcerers trade techniques, clash domains and tear through cursed districts. Runs in any modern browser, fully offline, from a single HTML file.

## Play

- **Online:** **https://thetwinsagez-bit.github.io/domain-breaker/** (GitHub Pages, deployed automatically from `main`). **Current production version: v1.2.0** (commit `0cbde4a`, 2026-12-14); see [CHANGELOG.md](CHANGELOG.md) and [KNOWN_ISSUES.md](KNOWN_ISSUES.md).
- **Local:** open `index.html` (repo root) in Chrome, Edge or Firefox. No server, install or internet needed — `file://` works.
- **Offline copy:** in the game choose **Download Game → Download DomainBreaker.html**, or take `dist/DomainBreaker.html`. It is one self-contained file (~450 KiB).
- **Chromebook / older laptops:** Settings → Preset **LOW** (320×180 internal resolution, 30 FPS cap). The game picks a preset automatically on first launch.
- **Phones & tablets:** open the online link and tap to start — on-screen touch controls appear automatically (landscape recommended; portrait works too).

## Features

- Software raycaster: textured walls, floors and ceilings, sky panoramas, fog, dynamic coloured lights, sliding doors, push-wall secrets, hazard floors, billboard sprites.
- **30 playable sorcerers**, each with a primary, secondary, two specials, a utility, a defense, a passive and a Domain Expansion / open domain / ultimate transformation. All art (portraits, sprites, first-person hands) and all sound is generated procedurally at runtime.
- **Domain system:** interruptible cast, closed barriers that trap and make techniques sure-hit, open domains, breakable barriers, Hollow Veil counter, burnout, and **domain clashes** (energy, strength, environment, timing and button-mash tug-of-war).
- **Combat:** combos and finishers, **Rift Flash** precision strikes, guard/perfect parry, dash, dodge with i-frames, energy reinforcement, focus to recover energy, knockback and wall slams, stagger/poise, crits and backstabs, 25+ status effects, summons, transformations, explosive barrels.
- **Modes:** 10-chapter Campaign with 5 bosses and rogue sorcerers; Endless Survival with upgrades and boss waves; Boss Rush (single or 5-boss Gauntlet); Training (unlimited energy, no cooldowns, invulnerability, spawn panel, sparring and domain-clash test); Sorcerer Duel (best of 3 vs AI, four AI levels).
- **Progression:** unlocks, account XP/levels, per-fighter mastery with palette cosmetics, 27 achievements, high scores, statistics, difficulty unlocks, save export/import — all in `localStorage`, no accounts, no purchases.
- Settings: presets, render resolution, FOV, particles, lighting, sky, floor textures, frame cap, shake, **damage screen effects (or off)**, damage direction indicators, head-bob, hit-stop, damage numbers, minimap, mouse sensitivity, keyboard turn speed, full key rebinding, touch controls (auto/on/off, look speed, button size), volumes, FPS/diagnostics overlay.
- **Readable danger:** directional damage indicators, a "what hit me" readout (e.g. `-14 Shellback`, `-5 Toxic sludge`), pulsing hazard floors and an on-screen warning while you stand in one.
- **Controller support** *(v1.3.0, in development)*: standard gamepads, rebindable, menu navigation.
- **Touchscreen play:** virtual joystick, drag-to-look, attack/ability/domain/guard/dash/dodge buttons with cooldowns, full multi-touch.

## Controls (default, rebindable)

| Action | Key |
|---|---|
| Move | W A S D (↑/↓ also move) |
| Look | Mouse (click the game to capture) — ←/→ also turn (speed adjustable in Settings) |
| Primary / Secondary | LMB / RMB (or J / K) |
| Specials | Q, E |
| Utility / Focus energy | R |
| Domain Expansion / Ultimate (also clash & Hollow Veil) | F |
| Defense (hold) | G |
| Dash / Dodge | Shift / Space |
| Interact (doors, secrets, exit gate) | T |
| Pause | Esc |
| Training panel | Tab |

**Touchscreen** (shown automatically on phones/tablets, or Settings → Touchscreen → ON): left thumb anywhere on the left side = movement joystick · drag anywhere on the right = look · **ATK** (hold; drag from it to aim while attacking) · ability buttons labelled with the technique's initials · **GRD** guard (hold) · **DASH** / **DODGE** · **DOMAIN** (glows gold when ready; tap repeatedly in a clash) · **USE** doors/secrets/gate · **II** pause · **☰** training panel.

**Controller** (any standard gamepad; press a button to start using it): left stick move · right stick look · **RT** attack · **LT** secondary · **RB** / **X** / **R3** specials · **Y** domain · **LB** guard (hold) · **A** dash · **B** dodge · **L3** / D-pad ↓ interact · **MENU** pause · **VIEW** training panel. Menus: D-pad or left stick, **A** select, **B** back. Rebind in Settings → Controller. *(In development for v1.3.0; not in the live v1.2.0 yet.)*

## Hosting & deployment

- **Releases & rollback:** [DEPLOYMENT.md](DEPLOYMENT.md) covers production status, verification, release tags and step-by-step rollback to v1.1.0 (kept as `releases/DomainBreaker-v1.1.0.html`).

- **GitHub Pages:** `.github/workflows/deploy.yml` runs on every push to `main` (i.e. every merged pull request): build → assemble `_site/` (`tools/site.js`) → full test suite incl. an HTTP/iframe embed test → publish. A failing test blocks the release. `version.json` on the site reports the deployed version and commit.
- **CI:** `.github/workflows/ci.yml` runs the same tests on every pull request and on pushes to other branches.
- **Google Sites:** Insert → **Embed** → **By URL** → paste `https://thetwinsagez-bit.github.io/domain-breaker/` → choose *Whole page*/resize to full width. Inside the embed the game works with keyboard, mouse and audio after one click; if the host blocks mouse capture it automatically switches to free-mouse look (screen edges keep turning, ←/→ turn) and shows an **Open full game ↗** button that opens the standalone page with full mouse capture, fullscreen and saves. See `DEPLOYMENT.md`.

## Development

```bash
node tools/build.js
```

```bash
bash tests/run-all.sh
```

- Source lives in `src/*.js` as plain classic scripts sharing one global scope (no modules, so the game runs from `file://`). `tools/build.js` concatenates them with `src/style.css` into `index.html` and `dist/DomainBreaker.html`.
- `dev.html` loads the source files directly for quick iteration (no build needed).
- Tests use Playwright + Chromium (see `TESTING.md`).
- Docs: `GAME_DESIGN.md`, `CHARACTERS.md` (generated), `TESTING.md` (automated results), `ACCEPTANCE_TESTING.md` (manual checklist), `KNOWN_ISSUES.md`, `ROADMAP.md` (incl. proposed v1.3.0), `CHANGELOG.md`, `RELEASE_NOTES.md`, `DEPLOYMENT.md` (deploy, rollback, tags), `CLAUDE.md` (contributor/agent guide).

## Intellectual property — read before public distribution

Domain Breaker contains **no copied assets**: every texture, sprite, portrait, sound effect and music track is generated by the game's own code, and all characters, lore and ability names were written for this project. However:

- The **provisional character names** (e.g. Jojo, Kusuna, Juyi, Gemumi, Yuto, Nobira…) and several **character concepts, roles and domain themes deliberately echo a well-known supernatural-battle manga/anime**. Names that closely resemble existing characters, together with similar powers, can raise trademark and copyright (character) concerns even when no assets are copied.
- The gameplay presentation is inspired by classic 1990s first-person shooters; no code, maps, sprites or sounds from any such game are used.
- **Before any public or commercial release**, rename all 30 fighters and their domains (names are data-only in `src/characters.js`; renaming does not affect code), review designs that map one-to-one onto existing characters, and get legal advice if in doubt. Private/personal use and learning are the intended use of this build.

## Licence

Code and generated content: MIT (see `LICENSE`). The IP note above still applies to names and concepts.
