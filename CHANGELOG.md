# Changelog

## Unreleased (v1.3.0 in development on `claude/stoic-pascal-zxjfw1`; not deployed)

### Added
- **Controller support** (`src/gamepad.js`): any standard-mapping gamepad, auto-detected on first use (the Gamepad API is not touched until the browser reports a controller). Sticks move and look (dead zone, analog movement, look speed setting), every action on a button (RT attack, LT secondary, RB/X/R3 specials, Y domain, LB guard, A dash, B dodge, L3/D-pad ↓ interact, MENU pause/resume, VIEW training panel), prompts and HUD show controller button names, no mouse capture while using it, unplugging pauses the run. Menus: D-pad / left stick move a visible focus ring, A selects, B goes back, LB/RB adjust sliders. **Settings → Controller** rebinds every action (a button belongs to one action; Pause can't be left unbound) and persists. Keyboard or mouse use hands control straight back. Needs a human test on a real controller.
- **Accessibility** section in Settings: **Screen flashes** (0–100%; full-screen flashes from domains, clashes, parries, hits), **HUD text size** (80–150%; messages, objective, banner subtitles, damage-source readout), **Hazard floor patterns** (lava stripes, toxic dots, live-rail bars, thorn cross-hatch, so hazards don't rely on colour alone), and a **Reduce flashing & motion** button (flashes 20%, damage effects 30%, shake/head bob/hit-stop off). All persist and are sanitised on load. No measurable render cost with patterns off (`tests/abbench.js`).
- **Performance summary for test reports:** with *Show FPS / diagnostics* on, the pause menu and the results screen show the run's average FPS, 1% low, longest frame and number of frames over 50 ms (live play only; pauses and tab switches are left out), with preset, resolution and build. Real-device testers can copy one line instead of watching the counter.

### Fixed
- The *pipes* wall texture placed its slime patch with unseeded randomness, so it differed on every load; it is now seeded like every other generated texture (a check in `tests/fixes.js` keeps all generated art identical across loads).
- **B1** Dying in Endless Survival was recorded as a win. It now counts as a death (Deaths statistic) and not as a mastery win; the run still earns full XP and keeps its high-score entry; the results title uses a neutral gold style with "Play Again".
- **B2** Touch players were shown keyboard keys. The Training objective, the domain-clash prompt, the sure-hit warning and the Training-panel domain test now name the on-screen buttons (`☰`, `DOMAIN`, `GRD`, "TAP") while touch controls are in use (`actLabel()` in `config.js`).
- **B3** An unreadable save is now copied to `domainBreaker.save.v1.corrupt` (later ones get a timestamp suffix, the first copy is never overwritten) before a fresh profile starts, and a notice tells the player.
- **B4** Pressing Esc within 300 ms of mouse capture released the mouse without pausing; the Esc keyup that follows now pauses.
- **B5** Dash and dodge pressed during a dash/dodge (or ≤0.2 s before dodge is ready) and Domain pressed during a technique cast are buffered instead of dropped.
- **B6:** the first-visit graphics preset guess only ever returned Low (the High / Medium branches had been commented out by mistake in v1.2.0), so other machines started on Medium values with no preset selected. `Settings.applyPreset` now ignores unknown names. Test in `tests/fixes.js`.
- **B8:** pressing Esc (or the touch pause button) during Endless Survival's upgrade picker opened the pause menu over it and removed the picker, so after Resume the run stayed frozen for good. The game no longer pauses over an in-game overlay (pick an upgrade, or close the Training panel, first). Found by the monkey test; regression test in `tests/fixes.js`.
- **B9:** on touch screens, the tap that dismissed the *Tap to start* screen also pressed the title-menu button under the finger, opening a random menu. The click from that tap is now swallowed. Found as a flaky touch test in CI; regression test in `tests/fixes.js`.
- **B7:** a key rebind started in Settings stayed armed after leaving the screen without pressing a key; the next key pressed (even in a run) was silently rebound and the game threw an error that could blank the menu. Leaving or redrawing any screen now cancels a pending key or controller rebind. Found by the new monkey test; regression test in `tests/fixes.js`.
- A Training panel removed by a screen change kept its key handler, which could later reset the game's overlay state under a newer panel (panel on screen but the game running underneath). Detached panels now drop their handler; the panel can also no longer be opened from the pause menu (touch ☰). Found by the monkey test (seed 21, now in run-all and CI).
- Firefox: music and sound effects could throw `InvalidStateError: Navigated away from page` while the page was reloading or closing (new audio nodes on a page being unloaded). Audio now goes quiet on `pagehide` and resumes on `pageshow`.
- Touch: the page no longer tries to cancel touch moves that can't be cancelled (Chrome logged an intervention warning for each during scrolls).
- Controller (branch-only): holding MENU for more than a frame while moving could pause and immediately resume; a pending controller rebind survived leaving Settings and captured the next in-game button. Both fixed with tests.
- Presses buffered just before being stunned (techniques since v1.2.0; domain and dash/dodge buffers added on the branch) fired when the stun ended, seconds later. A stun now drops them. Test in `tests/fixes.js`.
- The Training hint in the corner showed the keyboard key while using a controller; it now shows the controller button.
- Closed-domain barriers recorded which side each projectile started on as a new property named after the domain (`d17`, `d18`, …) on the projectile itself, so every domain gave projectiles a new hidden class; this is now kept in a per-domain `WeakMap`. Regression test: a barrier stops a projectile from outside and takes its damage.
- Closed-domain barrier walls drew as flat colour on the development branch (a refactor left the texture column unset); regression test added. Never in production.
- A mouse capture granted just after the game paused (e.g. Esc right after closing the Training panel) kept the mouse captured on the pause menu, so clicks such as **Resume** went nowhere; the capture is now released immediately. Resuming also discards presses made in the menus, so a stale Esc/P can't re-pause the run. (Root cause of the intermittent `input.js`/`ui.js` CI failures.)
- Browsers refuse a mouse re-capture for about a second after the player leaves it with Esc; the game treated that like a page that blocks capture (permanent free-look plus the "This page blocks mouse capture" warning). A refusal now only counts as a block if capture has never worked in the session; otherwise the next click simply captures again.
- **Tab could not close the Training options panel** (it closed and reopened on the next frame; Esc closed it and opened the pause menu). Pre-existing since v1.1.0. Closing the panel now discards that frame's key presses.
- Ranged curses (Spitters, Hexers) backed away from a target they could not see when it was inside their minimum range, so one behind a wall could jitter there indefinitely and stall a Survival wave. They now only back off with line of sight, and otherwise reposition to regain it.
- Notices had no width limit and could cover the Settings **Back** button during a run; they are now at most 420 px wide, and sit bottom-right while a pause/results menu is open.

### Performance
- **First domain expansion no longer stalls as hard:** V8 was throwing away the optimised renderer the first time a domain opened (the floor, wall and barrier paths had never run, and actor fields changed kind: `domain` null → object, counters integer → fraction). At run start (behind the loading banner) the game now generalises those hidden classes once (`primeShape`) and renders one frame for each domain view: opening, open, seen from outside (`Render.warmDomain`). Container measurements: worst frame of the first expansion 27–37 → 13–18 ms, average frame during it 1.35–1.55 → 0.85–0.95 ms, second expansion 10–13 → 2–6 ms; cost: about 60 ms once, at the first run start of a session. Domains are built by `Domains.make` with every field declared.
- **Sound voice cap:** at most 28 overlapping world sound effects (44 for menu / player sounds); crowded late Survival waves could stack 60+ at once (measured), which costs low-end devices audio-thread time and only adds mush. Distant positional sounds are dropped first.
- Fewer JIT deoptimisations: actor objects, `Game` and `Render` now declare every property they ever get (17 actor fields such as `domain`, `kbSrc`, `dashDir`, `_vis`; `Game.gate/boss/dtStep`; the renderer's scratch tables). Adding them mid-fight changed object shapes and made V8 discard optimised code for the renderer and update loop, typically on the first domain expansion. Verified: no object gains properties during Survival, Duel or Campaign runs; deopt invalidations at the first expansion dropped from 42 to ~25. Frame-time effect is within the container's measurement noise; real-device check pending.
- Domain barrier walls no longer rebuild a texture-cache key string for every screen column on every frame.
- **Faster loading:** the procedural texture and sprite generators read their canvases back many times; those canvases are now created CPU-side (`willReadFrequently`), which removes Chrome's console warning; sprite frames are now post-processed (alpha threshold + outline) on a single readback instead of three, and the noise generator computes its per-column terms once. Same pixels (checked texture by texture). Time-to-ready in the container: about 310 → 250 ms (median of 6, interleaved). Expect a larger gain on devices with a real GPU, where each readback was a GPU round trip.
- **Cheaper sprites in crowds:** each sprite column now skips its transparent rows (opaque spans cached per texture) and the tint/fog maths is folded out of the per-pixel loop. Render time with 40 curses in view (headless, median): Low 1.80 → 1.65 ms, Medium 4.6 → 3.1 ms, High 9.1 → 7.4 ms. A few edge pixels per frame may pick the neighbouring texel row (rounding), nothing visible.

### Deployment
- The "Open full game" address used inside sandboxed embeds is now taken from the repository the deploy runs in (`GITHUB_REPOSITORY` → `https://<owner>.github.io/<repo>/`, stamped into `BUILD_INFO.pages`), so a fork or a renamed repository links to its own copy. Local builds keep the hard-coded default.

### Tests
- `tools/build.js` refuses source lines whose `//` comment contains code (catches the editing slip behind B6 and two branch-only regressions).
- New `tests/compat.js`: save compatibility with the previous release both ways (rollback safety), against the new `releases/DomainBreaker-v1.2.0.html` snapshot.
- New `tests/monkey.js`: seeded random keyboard / mouse / controller / menu input across every mode and fighter, plus a `touch` mode (real multi-touch on a landscape phone); in run-all and both workflows.
- `tests/soak.js`: when nothing is in sight the autopilot now walks a grid path to the nearest enemy, as a player would (a straggler out of sight used to stall the run). `tests/touch.js` reports what covers the Training button if the tap fails.
- New `tests/audio.js` (12 checks): first automated audio coverage, in run-all, both workflows and the cross-browser job.
- New `tests/gamepad.js` (31 checks, mocked `navigator.getGamepads`) in run-all, both workflows and the cross-browser job.
- New `tests/a11y.js` (10 checks) in run-all, both workflows and the cross-browser job.
- New `tests/touch-engines.js` (11 checks): touch play by taps and touch pointers on Chromium and on WebKit (CI's stand-in for iOS Safari), in run-all, both workflows and the cross-browser job.
- New cross-browser CI job: smoke, save, settings, combat, ui, fixes, a11y, gamepad, audio and touch-engines on **Firefox** and **WebKit** (`DB_BROWSER=firefox|webkit`, helper `tests/browser.js`).
- Deploy workflow: new `tag-release` job creates the `v<VERSION>` tag on the deployed commit when a push to `main` changes `VERSION` (never on docs-only merges, never moves a tag).
- GitHub Actions moved to `actions/checkout@v5` / `actions/setup-node@v5` (Node 24 runtime).
- New `tests/fixes.js` (37 checks) in run-all and both workflows.

## 1.2.0 — 2026-12-14 (production)
**Released to production 2026-12-14 18:28 UTC**: PR #1, merge commit `0cbde4a`, *Deploy to GitHub Pages* run 49360165568 (all tests and deploy green). Tag `v1.2.0` → `0cbde4a` (to be created by the owner; see DEPLOYMENT.md). Known issues: [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

Performance, stability & accessibility update (Development Order 001). No characters, names, portraits, lore, terminology, chapters, modes or achievements were changed or removed.

### Fixed
- **Settings crash** — `TypeError: Cannot read properties of undefined (reading 'map')` when opening Settings. `ACTIONS` holds `[id, label]` pairs but the key-binding loop used the whole pair as a key; it now destructures `[id, label]`.
- Saved key bindings are validated: missing, malformed (strings, numbers, nulls, empty lists) or outdated entries fall back to `DEFAULT_KEYS`; unknown actions are dropped; wrong-typed settings fall back to defaults. Existing saves keep every valid value.
- A corrupt save no longer disables saving for the whole session (it starts fresh and storage keeps working).
- Pressing Esc to cancel a key rebind also closed the Settings screen.
- Resuming could immediately re-pause if the browser granted mouse capture and dropped it again within a moment (seen in headless CI); a capture lost within 300 ms of being granted no longer pauses.
- **Chapter 2 rapid health loss** — investigated with `tests/dmgsources.js`: almost all damage comes from the **Shellback**, first met in Chapter 2 (16 damage + knockback, blocks 85% of frontal damage). Its intended counter is flanking (it turns slowly), but it snapped to face its target every time a swing landed, so its shell faced you again after each attack. It now keeps its slow facing. Circle-strafing one Shellback: v1.1.0 5.8 s / 6–17 damage taken → v1.2.0 3.6 s / 0. Head-on fights are unchanged. Toxic sludge (12 dps + poison) in the tunnels also gave no cue about what was hurting you (see Added).
- Damage-over-time ticks (poison, sludge, burn…) flashed the whole screen red every tick.
- Low preset: hazard floors used a single texel when flat-shaded, which made lava nearly black.

### Added
- **Damage feedback:** directional damage arcs + arrows (bigger for heavy hits; toggle in Settings), a "what hit me" readout above the portrait (`-14 Shellback`, `-5 Toxic sludge`, `-3 Poison (Spitter)`), a grey ring on the crosshair when a hit is blocked by a shell, and a one-time "strike their sides or back" hint.
- **Damage screen effects** setting (0–100 %, Off) for flash and shake caused by damage; DoT ticks only tint faintly; flashes are shorter.
- **Hazards:** damaging floors pulse; standing in one shows a coloured edge glow and "⚠ STANDING IN TOXIC SLUDGE — MOVE OFF IT".
- **Keyboard turning:** faster default (2.6 → 3.4 rad/s), adjustable 1–8; saves still on the old default are moved to the new one.
- **Input buffering:** a technique pressed during a cast or in the last 0.3 s of its cooldown fires as soon as it can.
- **Quit/Restart confirmation** in the pause menu; Cancel or Esc returns to the paused run untouched. Esc also backs out of pause sub-menus.
- **Touchscreen controls** (phones, tablets, touch Chromebooks): floating joystick, drag-to-look, attack (hold, drag to aim), secondary, Q, E, R, guard, dash, dodge, domain, interact, pause and training-panel buttons with cooldown/energy/domain-ready indicators, full multi-touch; automatic detection (and automatic hiding when you go back to keyboard/mouse); Settings → Touchscreen (Auto/On/Off, look speed, button size); portrait layout (view on top, controls below); no page scroll, pinch/double-tap zoom or long-press menus during play; phones and tablets start on the Low preset; "TAP TO START".
- Embedded play: large **Open full game in a new tab ↗** button and the plain address on the splash; the link falls back to the public GitHub Pages address inside sandboxed/srcdoc embeds.
- How to Play: touch controls, turn keys, "what is hurting me?" and Shellback tips.
- Tests: `settings.js` (27 checks), `combat.js` (23), `ui.js` (12), `touch.js` (23, emulated Pixel 7 with CDP multi-touch), `qa.js` (14: clash, victory/defeat, achievements, mastery, character select, fullscreen, download), `soak.js` (long Survival run: heap, frame time, bounded arrays); balance/perf helpers `dmgsources.js`, `abbench.js`, `bench.js`.
- `releases/DomainBreaker-v1.1.0.html` — the v1.1.0 production build preserved for rollback and comparison.

### Changed
- Mouse-capture and storage warnings moved from the top-right (they covered the score, timer and minimap) to the top-left, smaller, with ✕ and "Don't show again".
- Without mouse capture the game keeps free-look and quietly retries capture on later clicks.
- Floor renderer: domain-distance math only runs while a domain floor is visible and hazard lighting uses per-frame lookup tables (Render.frame median vs v1.1.0: Low −29 %, Medium −8 %, High −3 %; see TESTING.md).
- Build is ~459 KiB (+24 KiB, +5.6 %; gzip 131 → 139 KB) for the touch layer, new feedback and settings.

## 1.1.0 — 2026-12-14
Commit `8a46f0e` (tag `v1.1.0`, to be created by the owner). Preserved for rollback as `releases/DomainBreaker-v1.1.0.html`.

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
