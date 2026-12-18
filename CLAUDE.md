# CLAUDE.md — contributor / agent guide

## What this is
Domain Breaker: a single-file, offline, browser FPS (software raycaster) with 30 data-driven sorcerers, a domain-clash system and five modes. Status: **v1.2.0** in production (PR #1, merge commit `0cbde4a`, 2026-12-14; v1.1.0 = `8a46f0e`, rollback snapshot in `releases/`; open issues in KNOWN_ISSUES.md) — deployed to GitHub Pages from `main` by `.github/workflows/deploy.yml` (https://thetwinsagez-bit.github.io/domain-breaker/); all automated tests pass.

## Ground rules
- Plain classic scripts sharing one global scope — **no ES modules, no bundler, no runtime dependencies** (must run from `file://`).
- Never write a literal closing script tag inside `src/*.js` (the build refuses it; split the string as in `UI.buildOffline`).
- Don't add inline `//` comments mid-line after code: the build refuses lines whose `//` comment contains code (it once commented out live code; see KNOWN_ISSUES B6).
- No external assets. All art/audio is procedural (`textures.js`, `sprites.js`, `audio.js`).
- Do not mark features complete in ROADMAP.md unless a test or a human verified them.
- The page shell (head, loading screen) lives in `PAGE` in `src/util.js`; never hand-edit `index.html`.
- `main` is production: every push to it deploys. Work on a branch; CI must pass.
- After changing `src/`, run `node tools/build.js` — `index.html` and `dist/DomainBreaker.html` are committed build outputs and must stay in sync.
- After changing fighter data run `node tools/gen-characters-md.js` to refresh CHARACTERS.md.

## Layout (load order = build order, see `tools/build.js`)
| File | Role |
|---|---|
| `util.js` | math, RNG, colours, `el()` DOM helper, `Store`, `downloadBlob`, `VERSION` |
| `config.js` | presets, default settings/keys, `Settings`, `DIFFICULTY`, `Input` (keys, mouse, pointer lock, rebinding) |
| `audio.js` | Web Audio SFX presets (`Audio.play`) + generative `Music` |
| `textures.js` / `sprites.js` | procedural wall/floor textures, skies, creature/prop/character sprites, portraits, palette swaps |
| `maps.js` | themes, hazards, seeded level generator `genLevel`, `genArena`, `mapReach` |
| `world.js` | `Game` state, actor factories, statuses, damage pipeline `hit()`, kill/explode, particles, projectiles, physics, doors, interact |
| `abilities.js` | `AB` technique primitives, `useAbility`, `bindKit` |
| `characters.js` | the 30 fighters (`CHARACTERS`, `CHAR`) |
| `enemies.js` | curses, summons, bosses (`ENEMIES`, `BOSS_LIST`, `BossLib`) |
| `domains.js` | domain engine (`Domains`, `Dhit`, `Dstat`) |
| `ai.js` | flow field + curse / boss / sorcerer AI |
| `render.js` | raycaster `Render.frame`, domain textures, first-person hands `drawHands` |
| `hud.js` | HUD overlay (960×540 canvas) |
| `progression.js` | achievements, `Progress` (save, XP, unlocks, scores, export/import) |
| `modes.js` | `CAMPAIGN`, `UPGRADES`, `Modes.start/end`, Campaign/Survival/BossRush/Training/Duel modes, spawn helpers |
| `ui.js` | all DOM menus (`UI`), training panel, download, notices, quit confirmation |
| `touch.js` | touchscreen controls (`Touch`): joystick, look, buttons → `Input.vdown/vpressed/tmove`; auto-detect |
| `gamepad.js` | controller support (`Pad`): polls the Gamepad API each frame → `Input.vdown/vpressed/pmove/mdx`; menu focus navigation; rebindable (`Settings.s.padKeys`, `DEFAULT_PAD`); auto-detect |
| `main.js` | boot, game loop, player controller, per-actor update, zones/particles |

## Adding a fighter
Append an object to `CHARACTERS` in `characters.js` (copy an existing one): `id, name, title, role, diff, desc, lore, stats, vis, strengths, weaknesses, unlock, primary, secondary, q, e, r, g, passive, domain` (+ optional `init(a)` for per-fighter `a.data` state). Use `AB.*` primitives. Then build, run `node tests/smoke.js` (it automatically covers every entry in `CHARACTERS`), and regenerate CHARACTERS.md.

## Testing
`bash tests/run-all.sh` (build + site + smoke + campaign + download + save + settings + combat + ui + touch + touch-engines + qa + fixes + a11y + gamepad + audio + compat + monkey (desktop + touch) + soak + input + embed; CI also runs ten suites on Firefox and WebKit with `DB_BROWSER`). See TESTING.md. `tests/sim.js` runs deterministic stepped simulations for balance work, e.g.
`node tests/sim.js "Modes.start(DuelMode('jojo','master'),'kusuna',{diff:'normal'})" 3000 "AUTO()" "Game.player.hp+' '+Game.mode.opp.hp" 300`.
Headless frame rate is meaningless in the container (software compositing); measure JS cost by timing `Render.frame`/`Main.update` directly — compare builds with `node tests/abbench.js <a.html> <b.html>` (interleaved, far less noisy than separate runs). `tests/dmgsources.js` breaks down damage taken per source in a chapter.
Stepped simulations: headless focus/pointer-lock events can set `Game.paused`; long sims should clear it each frame (see `tests/soak.js`). Click pause-menu buttons by coordinates (`boundingBox` + `mouse.click`), not `locator.click`.

## Continuation notes (for the next session)
Everything in the original directive is implemented and tested except what ROADMAP.md marks 🟡/⬜. Highest-value next steps:
0. **v1.3.0 work is on `claude/stoic-pascal-zxjfw1`, not deployed** (owner said to continue development following ROADMAP.md). Done there: B1–B9 fixes, faster loading (`willReadFrequently` generator canvases), cheaper sprite drawing, WebKit touch test (`tests/touch-engines.js`), Pages address stamped at build time, controller support (`gamepad.js`), accessibility settings, audio voice cap, first-domain stall reduction, Firefox/WebKit CI, audio / compat / monkey tests, `releases/DomainBreaker-v1.2.0.html` rollback snapshot. See CHANGELOG → Unreleased and the ROADMAP progress table. Releasing needs the owner: bump `VERSION`, PR to `main` (only when asked), merge only with approval; the deploy then tags `v1.3.0` itself.
   Owner tasks still open: acceptance testing (ACCEPTANCE_TESTING.md, incl. section 9 for v1.3), a real controller, tags `v1.1.0` (`8a46f0e`) / `v1.2.0` (`0cbde4a`) (automated sessions are refused tag pushes), decisions on Brood spawn caps and provisional names. Rollback steps: DEPLOYMENT.md.
1. Human playtest notes → balance (per-fighter damage numbers live in `characters.js`; enemy stats in `enemies.js`; global sorc-vs-sorc scale in `hit()` in `world.js`).
2. Real-hardware performance pass on a Chromebook (Low preset). JS is ~1–2 ms/frame in the container; the rest is canvas/compositing, which only real devices can measure. Keep object shapes stable (the soak test fails if properties are added mid-run).
3. Replace provisional fighter names before any public release (data-only change).
4. Real-device checks for touch controls (iOS Safari, Android Chrome) and controllers (Xbox / PlayStation).
5. Editing hazard seen three times: an inline `//` comment added mid-line swallowed the code after it (one reached production as B6). Put comments on their own line or use `/* */`. `tools/build.js` now refuses `src` files with statements inside a `//` comment (heuristic; rephrase a comment that trips it).
Commit on `claude/stoic-pascal-zxjfw1`; do not open a PR unless asked.
