# Known issues & limitations: v1.2.0 (production)

Confirmed by reading the code or from test/CI logs. **None are fixed in v1.2.0**; the release-finalization rule was "no gameplay changes". Severity: **High** blocks or misleads players · **Medium** noticeable · **Low** cosmetic or internal. Proposed fixes are scheduled in the v1.3.0 proposal in [ROADMAP.md](ROADMAP.md).

## Unverified (needs a human; see ACCEPTANCE_TESTING.md)
| Area | Risk | Severity |
|---|---|---|
| Touch controls on real iOS/Android devices | Only tested in Chromium's phone emulation. iOS Safari ignores `user-scalable=no` and handles some gestures differently; pinch/double-tap zoom may still be possible there. | High until tested |
| Live Google Sites page | Embedding only tested with local iframes that mimic the Sites sandbox. | Medium |
| Real-hardware frame rate (Chromebook, phones) | Only JavaScript cost in a headless container has been measured; no real FPS figures exist. | Medium |
| Audio mix | *(dev branch: `tests/audio.js` now checks that every sound exists, renders and doesn't clip, and that volumes and the voice cap work.)* Whether the mix *sounds* right (balance, fatigue, the voice cap in a crowded wave) still needs ears. | Medium |
| Firefox / Safari | *(dev branch: CI now runs ten suites on Firefox and WebKit as well, including touch play on WebKit; all pass.)* Real Safari on Mac / iPad and real Firefox still untested by a human. | Medium |
| Chapter 2 difficulty after the fix | Simulation shows the Shellback can now be flanked; whether the chapter *feels* fair needs a human. | Medium |

## Bugs (confirmed)
B1–B9 are **fixed on the development branch** (v1.3.0, not yet deployed; regression tests in `tests/fixes.js`). They remain in production v1.2.0 until the next release.

| # | Issue | Where | Severity |
|---|---|---|---|
| B1 | Dying in **Endless Survival** is recorded as a *win*: it counts toward the fighter's mastery "wins", does not add to the Deaths statistic, and the results panel uses the victory style (title "OVERWHELMED"). Pre-existing since v1.0. | `SurvivalMode.onPlayerDeath` → `Modes.end({ win: true })` in `src/modes.js` | Low |
| B2 | On touch, some on-screen text still names keyboard keys: Training's objective "press [TAB] for options", and "MASH [F]!" during a domain clash. | `src/modes.js` (Training objective), `src/hud.js` (clash prompt) | Low |
| B3 | A corrupt save (unreadable JSON) starts a fresh profile and is **overwritten** at the next save; there is no copy kept for recovery. | `Store.load` in `src/util.js` | Low |
| B4 | If the browser grants mouse capture and the player presses Esc within 300 ms, the game releases the mouse but does not pause (guard added for a headless-browser glitch). | `pointerlockchange` handler in `src/config.js` | Low |
| B5 | Input buffering covers secondary/Q/E/R only; dash, dodge and domain presses made a moment too early are dropped. | `controlPlayer` in `src/main.js` | Low |
| B6 | On a first visit, only low-spec devices got a preset: every other machine was left on Medium values with *no* preset selected (and fast machines never got High), because the rest of the preset guess had been commented out by an editing slip in v1.2.0 M5. Found on the dev branch. Players can still pick a preset in Settings. | `Main.guessPreset` in `src/main.js` | Low |
| B7 | Settings → click a key to rebind it, then leave Settings with the mouse (Back, or start a run) without pressing a key: the rebind stayed armed. The next key pressed, even mid-run, was silently bound to that action, and redrawing the closed Settings screen threw an error that could leave the menu blank. Found by the new monkey test. | `UI.settings` / `UI.show` in `src/ui.js` | Medium |
| B8 | **Endless Survival can freeze for good:** pressing Esc (or the touch ‖ button) while the *Wave cleared, choose an upgrade* picker is open opens the pause menu, which removes the picker; after **Resume** nothing moves and nothing can be clicked (the run waits for a pick that is no longer on screen). Esc → Quit to Menu still gets out, losing the run. Found by the monkey test. | `Game.pause` in `src/world.js` (pause allowed over an in-game overlay) | **High** |
| B9 | **Touch:** the tap that dismisses the *Tap to start* screen also pressed the title-menu button under the finger (the browser's click for that tap lands after the splash stops catching touches), so the first tap could open a random menu or start a run. Mouse clicks were not affected. Found as a flaky touch test in CI | `UI.splash` in `src/ui.js` | Medium |

## Limitations
- **No gamepad support** in production v1.2.0 (added on the development branch for v1.3.0; still needs a test on a real Xbox/PlayStation controller).
- **Fullscreen on iPhone:** Safari on iPhone does not offer the Fullscreen API; the button reports "not available". (iPad: untested.)
- **Saves are per browser and per site:** the Google Sites embed and the standalone page keep separate saves (Export/Import moves them).
- `CANONICAL_URL` (the "Open full game" fallback inside sandboxed embeds) is hard-coded to this repository's GitHub Pages address; a fork or a renamed repo must change it in `src/util.js`. *(dev branch: builds in GitHub Actions now stamp the Pages address of the repository they run in, so forks and renames need no edit; local builds keep the default.)*
- **Character names are provisional** and the intellectual-property review is still pending (outside this release; see README).

## Performance concerns
- **Survival late waves:** summoner curses (Brood) keep spawning, so later waves can hold 70+ live enemies (soak test, wave 8). JS cost stayed ~2 ms/frame on Low in the container, but this is the scene most likely to drop below 30 FPS on a low-spec Chromebook.
- **Low preset + active domain** was 0.64 → 0.73 ms/frame in the A/B benchmark: within noise (±15 %) but the only figure that did not improve.
- **First domain expansion of a session** hitched (V8 re-optimising the renderer): 27–37 ms worst frame in the container. *(dev branch: 13–18 ms after the run-start warm-up; the remaining spike is JIT compilation and needs a real-device check.)*
- **File size** grew 5.6 % (445 → 470 KB raw, 131 → 139 KB gzip) in v1.2.0; still a single file with no dependencies.
- ~~The soak test's autopilot never expands a domain~~ — corrected on the dev branch: it does (about once a simulated minute; the per-minute snapshot just rarely caught one active). The soak now reports `domainsUsed` and fails if none was expanded.

## Tooling / CI
- *(dev branch: `checkout` and `setup-node` moved to v5, which removed the warnings from CI runs; the Pages actions are re-checked on the next deploy.)* GitHub Actions warns that `actions/checkout@v4`, `setup-node@v4`, `configure-pages@v5`, `upload-artifact@v4` (via upload-pages-artifact) and `deploy-pages@v4` target the deprecated **Node.js 20** runtime (currently forced onto Node 24). Update to the next major versions before GitHub removes Node 20; the deploy will fail when that happens.
- Node prints `punycode` / `url.parse()` deprecation warnings during tests (from dependencies; harmless).
- Headless-browser timing: pause-menu clicks must use coordinates (`tests/ui.js`, `tests/input.js`). *(dev branch: the intermittent `ui.js`/`input.js` Resume failures were traced to a real bug — a mouse capture granted just after pausing kept the cursor captured on the pause menu — and fixed; `touch.js` now reports and retries a missed splash tap.)*
- Release tags `v1.1.0` and `v1.2.0` could not be created by the automated session (see DEPLOYMENT.md → *Creating the release tags*). From v1.3.0 the deploy workflow creates the tag itself.
