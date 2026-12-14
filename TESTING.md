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

`tests/perf.js [rate]` — CPU-throttled (default ×4) per-frame JS cost for each preset in a busy scene with an active domain. Results in this container vary run to run by ±40%; use them as rough guidance only.

Helper scripts for manual investigation: `tests/boot.js` (boot + screenshot), `tests/shot.js` (run JS then screenshot), `tests/sim.js` (deterministic stepped simulation with logging).

### Latest results (v1.0.0 build)

- `tests/run-all.sh`: **ALL TESTS PASSED** (smoke: 30/30 fighters, 0 runtime errors across all modes; campaign: 10/10 chapters valid and completable; download: identical, boots offline, 0 external requests; save: pass; input: pass).

## Balance checks performed (stepped simulation)
- Sorcerer-vs-sorcerer damage is scaled ×0.55 and the AI paces its primary attacks; with a naive non-guarding autopilot, duel rounds last ~8–15s. A human using guard/dodge lasts considerably longer.
- Domain clash verified: AI expands, player counter-expands, clash meter resolves, loser's domain shatters with burnout.
- Rift Flash cannot be triggered by holding the attack button (requires a fresh click on the beat).

## Performance

Measured in **headless Chromium on the build container (4 vCPU, no GPU)**, per frame, JavaScript only:

| Preset | Internal res | Render | Simulation | HUD |
|---|---|---|---|---|
| Low | 320×180 | 1.2 ms | ~0.3 ms | ~0.4 ms |
| Medium | 426×240 | 2.0 ms | ~0.3 ms | ~0.3 ms |
| High | 640×360 | 3.6 ms | ~0.2 ms | ~0.3 ms |

The headless browser's own frame rate is limited by software compositing in the container and is **not** representative. **Real-hardware performance (including low-spec Chromebooks) has NOT been measured.** The Low preset is designed for that target; please test on real hardware and report.

## Manual test checklist (needs a human with mouse, speakers and real hardware)
- [ ] Pointer lock capture/release, mouse feel at default sensitivity
- [ ] Audio mix: SFX/music volumes, music per theme, domain music override
- [ ] Full campaign playthrough on Normal by hand (navigation, difficulty curve)
- [ ] Each boss beaten by hand; telegraphs readable
- [ ] 60 FPS on a mid-range laptop at Medium; ≥30 FPS on a Chromebook at Low
- [ ] Key rebinding for every action, including mouse buttons
- [ ] Firefox and Safari smoke check (automated tests use Chromium only)
