# Testing

## Automated suite

Requirements: Node 18+ and Playwright with Chromium (`require('playwright')` must resolve; `npm i -D playwright && npx playwright install chromium` on a fresh machine).

```bash
bash tests/run-all.sh
```

| Script | What it proves |
|---|---|
| `tools/build.js` | Every `src/*.js` file and the concatenated bundle parse; no literal closing script tag in source; writes `index.html` + `dist/DomainBreaker.html`. |
| `tests/smoke.js` | **All 30 fighters** start in Training and use primary, secondary, Q, E, R (twice each), guard (incl. press hooks), then expand their Domain/Ultimate and fight through it for ~7s next to a sparring sorcerer and curses — zero runtime errors required. Then every mode is simulated with an autopilot player: all 10 campaign chapters, Survival (40s), each boss individually, the Gauntlet, and two Duels. |
| `tests/campaign.js` | For every chapter: red key reachable from the start, exit gate reachable with the key **and unreachable without it** on locked chapters, boss reachable, every enemy reachable, every secret wall adjacent to reachable floor; then completing the chapter (boss killed, step onto gate) ends the run, records progress and unlocks fighters (21/30 after a full campaign; the rest come from duels, survival and account level). |
| `tests/download.js` | Clicks **Download Game → Download DomainBreaker.html**, saves the file, verifies it is byte-identical to the build, opens it from `file://` in a fresh **offline** browser context, starts Training and simulates 2s: boots with zero errors and **zero network requests**. |
| `tests/save.js` | Progress and settings survive a reload; export → reset → import round-trip restores everything; invalid codes are rejected. |
| `tests/embed.js [dir]` | Serves the site over HTTP like GitHub Pages: standalone page returns 200, all 30 fighter sprites/portraits and textures generated, zero external requests. Then embeds it cross-origin in three iframes — Google-Sites-like sandbox without pointer lock, a sandbox that blocks storage, and a permissive iframe — and in each: dismisses the splash, starts Training via clicks, moves with W, casts Q, checks free-mouse look (when capture is blocked), storage fallback and the "Open full game" link. |
| `tests/input.js` | Real browser keyboard/mouse events at 1366×768: menu clicks into Training, W moves, LMB attacks, Shift dashes, G guards, Q casts, Tab opens the training panel, Esc pauses, Resume works. |
| `tests/settings.js` | Settings opens from the title and the pause menu with no errors (reproduces the v1.1.0 `reading 'map'` crash when pointed at `releases/DomainBreaker-v1.1.0.html`); remapping by real key presses, duplicate-key handling, Esc cancels a rebind; master volume, mouse sensitivity, screen shake and turn-speed sliders; Back/close; persistence across reload; Reset key bindings / Reset all settings; six kinds of old or malformed saves and a corrupt-JSON save load with DEFAULT_KEYS fallbacks and keep valid values. 27 checks. |
| `tests/combat.js` | Stepped simulation: hazard warning + named damage source, no direction arrows for DoT ticks, subtle DoT tint; direct hits add an indicator pointing at the attacker; damage screen effects setting (off / brief); faster default turn speed, migration of v1.1 saves, turn speed follows the setting; input buffering; Shellback keeps its facing when its swing lands and blocks frontal (not rear) hits, with feedback and hint. 23 checks. |
| `tests/ui.js` | Quit and Restart ask for confirmation; Cancel and Esc return to the paused run with time, position and HP unchanged; Esc backs out of pause > Settings; Resume continues the run; in-game notice placement (top-left, clear of score/timer/minimap/HUD bars), ✕ closes, "Don't show again" persists across reloads. 12 checks. |
| `tests/touch.js` | Emulated **Pixel 7** (touch, coarse pointer) with real multi-touch through CDP: auto-detection, Low preset, tap-to-start, menus by tap, joystick movement, drag-to-look, attack hold, **move + aim + attack simultaneously**, release stops everything, Q button casts and shows its cooldown, no scroll/zoom from swipes or pinches, pause/resume buttons, portrait layout; desktop context: touch layer never shown, keyboard speed unchanged, AUTO hides on keyboard use, OFF forces it off. 23 checks. |
| `tests/touch-engines.js` | Touch play on the engine `DB_BROWSER` names (Pixel 7 on Chromium, iPhone 13 on **WebKit**, skipped on Firefox, which has no touch emulation): real Playwright taps for the splash, menus, an ability button, pause and Resume; synthetic touch pointers for joystick + look; no scroll or zoom; portrait layout; no errors. The WebKit run is CI's stand-in for iOS Safari. 11 checks. |
| `tests/qa.js` | Character select (30 cards, locked ones unpickable, selected fighter is used), domain clash starts and resolves with mashing, victory → results with XP + achievements → Main Menu, defeat → results → Retry, mastery + cosmetics from XP, Fullscreen button (real click) enters/leaves fullscreen, Download byte-identical. 14 checks. |
| `tests/fixes.js` | v1.3 regression tests: late mouse capture while paused is released (Resume clickable), and the KNOWN_ISSUES bugs — Survival death counted as a death not a win (full XP, neutral results), touch-aware prompts (button names instead of keys), corrupt save kept as a backup + notice, Esc after a capture glitch still pauses, input buffering for dash/dodge/domain; Tab/Esc close the Training panel; run-start warm-up leaves no state behind; textured domain barriers; barriers stop projectiles without reshaping them; preset guess (B6); a stun drops buffered presses; armed key rebind cleared (B7); no pause over the upgrade picker (B8); the splash tap does not press the title button under it (B9, touch tap and long press; skipped on Firefox); no Canvas2D readback warning; generated art identical on every load; run performance summary (maths, pause/results display). 38 checks. |
| `tests/a11y.js` | Accessibility settings: defaults and sanitising, Settings section and controls, Reduce flashing & motion, persistence, and measured effects on real frames (flash off draws nothing, HUD text size changes the drawn size, hazard patterns change only hazard floor pixels and switch off cleanly). 10 checks. |
| `tests/gamepad.js` | Controller support with a mocked `navigator.getGamepads()`: inactive until used, menu focus walk (D-pad), A select, B back, left-stick movement and dead zone, right-stick look, RT/A/B/LB/RB/X actions and release, controller button labels in prompts, MENU pause/resume, VIEW training panel, rebinding (Pause protected, conflicts moved), persistence, reset, sanitising junk bindings, keyboard takes over again, held MENU doesn't resume, leaving Settings cancels a rebind. 31 checks. |
| `tests/monkey.js [seed] [chunks] [touch]` | Seeded random input through the real frame loop (`touch`: a landscape phone with real multi-touch through CDP: joystick thumb, look drags, on-screen buttons, up to three fingers): keys, mouse, a fake controller (connect/disconnect, buttons, sticks), random menu clicks (not downloads, file dialogs, resets), pause/resume, random mode × fighter starts, window resizes. Fails on any runtime error, NaN positions, the player inside a wall, runaway entity counts a blank screen outside a run (no button anywhere), or a finished run whose results never appear (allowed 2 s of wall clock: the results screen waits on a timer); prints the seed to reproduce. `run-all.sh` and CI run seed 1234 for 4 800 frames, plus 3 600 frames in `touch` mode. 34 desktop and 10 touch seeds passed during development. |
| `tests/compat.js [previous.html]` | Save compatibility with the previous release (`releases/DomainBreaker-v1.2.0.html`), i.e. rollback safety: a save from this build with every new setting changed loads, opens Settings and plays there; what the old release writes back loads here with the new settings intact; a save made by the old release loads here with defaults for new settings; export codes import both ways. 8 checks. |
| `tests/audio.js` | Every sound and music theme named in the sources (and every sound requested while all 30 fighters use every technique) exists; every effect and theme renders offline to audible, finite, unclipped samples (prints the loudest and quietest effects); volume settings reach the mixer; a burst of 200 world sounds stays within the voice cap while menu/player sounds still play; finished voices are released. 12 checks (incl. silence while the page unloads); the voice-cap checks are skipped on an engine that won't start audio headless. |
| `tests/soak.js [min] [preset]` | Long stepped Survival run with an immortal autopilot, rendering and drawing the HUD every frame; per simulated minute: JS heap after GC, ms/frame, entity counts. The autopilot walks a grid path to enemies it cannot see. Fails on heap growth ≥35 %, unbounded arrays, errors, a >3× frame-time rise, no domain expansion, or any object (actors, `Game`, `Render`) gaining properties mid-run (keeps V8 from deoptimising hot code). `run-all.sh` runs 3 minutes. |

`tests/perf.js [rate]` — CPU-throttled (default ×4) per-frame JS cost for each preset in a busy scene with an active domain. Results in this container vary run to run by ±40%; use them as rough guidance only.

Helper scripts for manual investigation: `tests/boot.js` (boot + screenshot), `tests/shot.js` (run JS then screenshot), `tests/sim.js` (deterministic stepped simulation with logging), `tests/dmgsources.js <chapter> <fighter> <seconds>` (per-source damage taken by an autopilot in a campaign chapter), `tests/bench.js [builds…]` (per-preset frame cost, heap, size), `tests/abbench.js <buildA> <buildB>` (interleaved A/B renderer benchmark — use this to compare builds; it is much less noisy).

### Production verification (v1.2.0, 2026-12-14)
- *Deploy to GitHub Pages* run 49360165568 for merge commit `0cbde4a`: `build-test` ran the full suite (all ✅) and the embed test against the assembled `_site/` reported `version 1.2.0`, `build 0cbde4a`; `deploy` ✅; the GitHub Pages deployment status is `success` at https://thetwinsagez-bit.github.io/domain-breaker/.
- The build container cannot reach github.io, so the live URL and the live Google Sites page were **not** loaded from here: confirm them with ACCEPTANCE_TESTING.md §0 and §4.
- Rollback compatibility (v1.2.0 save → v1.1.0 snapshot): progress, remapped keys and settings load with 0 load errors and v1.2 export codes import; v1.1.0's Settings crash reappears as expected. See DEPLOYMENT.md → Rollback.

### Latest results (v1.2.0 build)

`tests/run-all.sh` — **ALL TESTS PASSED** locally (headless Chromium in the build container) and in GitHub Actions CI:
smoke 30/30 fighters + every mode with 0 runtime errors · campaign 10/10 chapters valid and completable · download identical and boots offline with 0 external requests · save pass · settings 27/27 · combat 23/23 · ui 12/12 · touch 23/23 · qa 14/14 · soak (3 min) pass · input pass · embed pass (standalone + Google-Sites-like sandbox + storage-blocked + permissive iframe).

### What kind of evidence each area has (v1.2.0)

| Area | Automated (real browser events or page checks) | Simulated (stepped game logic) | Needs a human |
|---|---|---|---|
| 30 fighters, all abilities and domains | — | ✅ smoke | feel, balance |
| 10 campaign chapters | structure ✅ campaign | ✅ smoke (autopilot), completion ✅ campaign | full hand playthrough |
| Bosses, Boss Rush, Gauntlet | victory screen ✅ qa | ✅ smoke | telegraph readability |
| Domain clashes | — | ✅ qa, smoke | mash feel |
| Endless Survival | — | ✅ smoke, soak (10 min, wave 8) | difficulty curve |
| Duel, Training | Training via clicks ✅ input, embed | ✅ smoke | AI feel |
| Achievements, mastery, unlocks, records | ✅ qa, campaign | — | — |
| Character selection | ✅ qa | — | — |
| Download / offline | ✅ download, qa | — | — |
| Settings, key bindings, saves | ✅ settings, save | — | rebinding every action by hand |
| Pause / resume / quit confirmation | ✅ ui, input | — | — |
| Victory / defeat | ✅ qa | — | — |
| Fullscreen | ✅ qa (headless Chromium) | — | real browsers |
| Google Sites embedding, standalone | ✅ embed (local iframes that mimic the sandbox) | — | **live Google Sites page** |
| Touch controls | ✅ touch (emulated Pixel 7) | — | **real phones/tablets (iOS Safari, Android Chrome)** |
| Memory / long sessions | ✅ soak heap + bounded arrays | ✅ soak | hour-long real session |
| Frame rate | JS cost only (abbench, bench) | — | **real Chromebook / phone FPS** |
| Audio | — | — | **all of it** |
| Chapter 2 health loss | — | ✅ dmgsources (cause found), combat (fix) | does Chapter 2 now feel fair? |

## Balance checks performed (stepped simulation)
- Sorcerer-vs-sorcerer damage is scaled ×0.55 and the AI paces its primary attacks; with a naive non-guarding autopilot, duel rounds last ~8–15s. A human using guard/dodge lasts considerably longer.
- Domain clash verified: AI expands, player counter-expands, clash meter resolves, loser's domain shatters with burnout.
- Rift Flash cannot be triggered by holding the attack button (requires a fresh click on the beat).

## Performance

### v1.2.0 vs v1.1.0 (interleaved A/B, `tests/abbench.js`, same Chapter 2 scene, medians of 3 runs × 8 rounds, ms per `Render.frame`)

| Preset | v1.1.0 | v1.2.0 |
|---|---|---|
| Low | 0.72 | 0.51 |
| Medium | 1.96 | 1.81 |
| High | 3.88 | 3.75 |
| Low + active domain | 0.64 | 0.73 |
| High + active domain | 2.99 | 2.86 |

Run-to-run spread is about ±15 % even interleaved (an A/A control of two identical v1.1.0 builds differed by up to 25 % in a single run), so read this as "no regression; Low is faster". A first version of the v1.2 hazard lighting cost ~15 % on High; it was rewritten before release.
File size: 445,361 → ~470,000 bytes raw (+5.6 %), 131.0 → 139.1 KB gzip. Soak (10 simulated minutes of Survival on Low, render + HUD every frame): JS heap after GC 11.7 → 12.2 MB, entity arrays bounded, 0 errors; frame cost follows enemy count (70+ live enemies at wave 8), not elapsed time.

### Earlier breakdown (v1.0.0)

Measured in **headless Chromium on the build container (4 vCPU, no GPU)**, per frame, JavaScript only:

| Preset | Internal res | Render | Simulation | HUD |
|---|---|---|---|---|
| Low | 320×180 | 1.2 ms | ~0.3 ms | ~0.4 ms |
| Medium | 426×240 | 2.0 ms | ~0.3 ms | ~0.3 ms |
| High | 640×360 | 3.6 ms | ~0.2 ms | ~0.3 ms |

The headless browser's own frame rate is limited by software compositing in the container and is **not** representative. **Real-hardware performance (including low-spec Chromebooks) has NOT been measured.** The Low preset is designed for that target; please test on real hardware and report.

## Manual test checklist (needs a human with mouse, speakers and real hardware)

The full, prioritised acceptance checklist for v1.2.0 is **[ACCEPTANCE_TESTING.md](ACCEPTANCE_TESTING.md)**; open issues are in **[KNOWN_ISSUES.md](KNOWN_ISSUES.md)**. Short version:

- [ ] Pointer lock capture/release, mouse feel at default sensitivity
- [ ] Audio mix: SFX/music volumes, music per theme, domain music override
- [ ] Full campaign playthrough on Normal by hand (navigation, difficulty curve)
- [ ] Each boss beaten by hand; telegraphs readable
- [ ] 60 FPS on a mid-range laptop at Medium; ≥30 FPS on a Chromebook at Low
- [ ] Key rebinding for every action, including mouse buttons
- [ ] Firefox and Safari smoke check (automated tests use Chromium only)
- [ ] **v1.2:** touch controls on a real phone and tablet (iOS Safari, Android Chrome): joystick, look, buttons, portrait, no accidental zoom/scroll
- [ ] **v1.2:** the live Google Sites page: warning placement and dismissal, "Open full game" button, quit confirmation
- [ ] **v1.2:** Chapter 2 by hand — is the health loss now understandable and fair? Are hazards and damage arcs readable?
- [ ] **v1.2:** keyboard turning speed default (3.4) feels right; damage screen effects at 0 % / 50 % / 100 %
