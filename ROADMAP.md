# Roadmap

Status key: ✅ done and covered by automated tests · 🟡 done, needs human verification · ⬜ not done

## Milestones
| Version | Scope | Status |
|---|---|---|
| v0.1 | Raycaster, textures, movement, collision, doors | ✅ |
| v0.2 | Combat core: melee/ranged, damage pipeline, statuses, particles, HUD | ✅ |
| v0.3 | Enemy roster + AI (flow-field pathing), level generator, pickups, hazards, secrets | ✅ |
| v0.4 | 30 fighters with full kits, domain engine, clashes, veils, transforms | ✅ |
| v0.5 | Modes (campaign, survival, boss rush, training, duel), bosses, menus, progression | ✅ |
| v0.6 | Settings, rebinding, presets, diagnostics, save export/import | ✅ |
| v0.7 | Single-file build + in-game download, offline verification | ✅ |
| v0.8 | Automated test suite (smoke, campaign, download, save) | ✅ |
| v0.9 | Balance pass (duel TTK, Rift Flash timing, AI pacing), UI polish | ✅ (first pass) |
| v1.0 | Docs, release notes, IP notes | ✅ |
| v1.1 | GitHub Pages CI/CD, loading screen, start splash, embed (Google Sites) support, adaptive resolution | ✅ (automated); 🟡 live Google Sites embed needs a human check |
| v1.2 | Settings crash fix + save hardening, damage/hazard feedback, Chapter 2 Shellback fix, turning/buffering, quit confirmation, notice placement, touch controls, QA/soak tests | ✅ **in production** (commit `0cbde4a`, 2026-12-14; automated/simulated); 🟡 real touch devices, live Google Sites, hand-played Chapter 2: see ACCEPTANCE_TESTING.md |
| v1.3 | *Proposed, not started:* see below | ⬜ |

## Feature checklist
- ✅ 30 playable fighters, each with 7 abilities + passive + domain/ultimate; all exercised by `tests/smoke.js`
- ✅ Domain clashes, Hollow Veil, barrier breaking, cast interruption, burnout
- ✅ Campaign 10 chapters with 5 bosses and 3 rogue-sorcerer chapters; structure validated by `tests/campaign.js`
- ✅ Endless Survival with upgrades, boss waves, high scores
- ✅ Boss Rush (single + Gauntlet), Training (toggles, spawns, clash test), Sorcerer Duel (4 AI levels)
- ✅ Progression: unlocks, XP, mastery, cosmetics, achievements, stats, high scores, difficulty unlocks
- ✅ Download button → offline single HTML (byte-identical, boots offline)
- ✅ Settings persistence, save export/import
- 🟡 Audio balance and music (procedural; no automated perceptual test)
- 🟡 Performance on real low-spec hardware (only headless measurements exist)
- 🟡 Hand-played difficulty curve across the full campaign
- 🟡 Gamepad support — implemented for v1.3.0 (`src/gamepad.js`, mocked-controller test `tests/gamepad.js`); needs a human test on a real controller
- 🟡 Touch controls (v1.2) — automated on an emulated phone; needs real iOS/Android devices
- ✅ Directional damage indicators, damage-source readout, hazard warnings, damage screen-effect setting (v1.2)
- ✅ Quit/restart confirmation, dismissible notices (v1.2)
- ⬜ Final, non-derivative character names (required before public release — see README)

## Proposed v1.3.0 roadmap (not started; needs the owner's approval)
Theme: **verify, harden and polish what exists** (driven by the v1.2.0 acceptance results), plus one input addition. No roster expansion or new game systems. Each milestone ends with its own tests and a commit; the release goes through a PR and the owner's approval as in v1.2.

| # | Milestone | Scope | Done when |
|---|---|---|---|
| 1 | **Acceptance triage** | Collect results from [ACCEPTANCE_TESTING.md](ACCEPTANCE_TESTING.md) (real phones/tablets, live Google Sites, Chromebook FPS, Chapter 2 by hand, audio, Firefox/Safari). Turn each failure into an issue with a severity. | Every P1 row has a result; issues filed and prioritised with the owner. |
| 2 | **Fix confirmed bugs** | KNOWN_ISSUES B1 (Survival death counted as a win), B2 (keyboard key names shown to touch players), B3 (keep a backup copy of a corrupt save), B4 (Esc within 300 ms of capture), B5 (buffer dash/dodge/domain); plus whatever milestone 1 finds (iOS zoom/gesture handling is the likeliest). | Regression test per fix; all suites green. |
| 3 | **CI maintenance** | Move GitHub Actions to Node-24-based action versions; keep Playwright pinned; optional: automate tag creation in the deploy workflow (`v$VERSION` on successful deploy) so tags never go missing again. | Deploy log free of deprecation warnings; tag created by CI on the next release. |
| 4 | **Low-end performance** | Use real Chromebook/phone FPS from milestone 1. Candidates: cap or merge Brood spawns at high live-enemy counts (needs a balance decision), cheaper floor casting on Low (half-res floor / row skipping), throttle HUD gradients. Re-measure with `tests/abbench.js`. | Low preset ≥30 FPS in the worst Survival scene on the reference Chromebook (owner to name the device). |
| 5 | **Gamepad support** | Gamepad API mapped onto the existing `Input` actions (the same path touch uses): sticks for move/look, buttons for all actions, rebindable, auto-detected, menu navigation. Long-standing ⬜ item. | Automated test with a mocked `navigator.getGamepads`; human test on an Xbox/PlayStation controller. |
| 6 | **Accessibility pass** | Colour-blind-safe option for hazard floors and damage indicators (shape/pattern, not colour only), text-size option for HUD messages, "reduce flashing" preset combining existing settings. | Settings exist, persist, and are covered by tests. |
| 7 | **Firefox & Safari in CI** | Add Playwright Firefox and WebKit runs for the core suites (smoke, settings, ui, touch). | Green on all three engines or documented exceptions. |
| 8 | **Release v1.3.0** | Version bump, changelog, docs, acceptance checklist update, PR, owner approval, deploy, tags. | Deployed and verified; tags present. |

**Progress on `claude/stoic-pascal-zxjfw1` (not deployed; see CHANGELOG → Unreleased):** started on the owner's instruction to continue development following this roadmap.
| # | Status |
|---|---|
| 1 Acceptance triage | ⬜ waiting for human test results (ACCEPTANCE_TESTING.md, now with a v1.3 section) |
| 2 Fix confirmed bugs | ✅ B1–B9 fixed with regression tests (B6–B9 found on the branch: preset guess, armed key rebind, Survival freeze after Esc on the upgrade picker, splash tap pressing a title button on touch); a seeded monkey test (desktop + touch) now hunts for more; also fixed: mouse stuck captured on the pause menu, Tab not closing the Training panel, false "page blocks mouse capture" after Esc, ranged curses jittering behind walls, notices covering the Settings Back button |
| 3 CI maintenance | ✅ checkout/setup-node v5 (Node 24); automatic release tag on version-bump deploys (`tag-release` job, runs on the next release); 🟡 Pages actions re-checked at next deploy |
| 4 Low-end performance | 🟡 stable object shapes (fewer V8 deopts), per-column domain-wall allocation removed, shape guard in the soak, first-domain stall roughly halved (run-start warm-up), sound voice cap, sprite drawing skips transparent rows (−8 % Low / −32 % Medium render time in a 40-curse crowd), faster art generation (CPU-side canvases, one readback per sprite frame: time-to-ready ~310 → 250 ms in the container). Real-device FPS still needed; Brood cap still needs decision (c) |
| 5 Gamepad | 🟡 implemented and tested with a mocked controller (`tests/gamepad.js`); needs a real-controller test |
| 6 Accessibility | ✅ screen-flash intensity, HUD text size, hazard floor patterns, Reduce flashing & motion (`tests/a11y.js`) |
| 7 Firefox & Safari in CI | ✅ cross-browser job: smoke, save, settings, combat, ui, fixes, a11y, gamepad, audio, touch-engines on Firefox and WebKit (touch on WebKit only: Firefox has no touch emulation; multi-touch `tests/touch.js` stays Chromium-only, it needs CDP) |
| 8 Release v1.3.0 | ⬜ not started (version bump, PR and deploy need the owner's approval) |

**Decisions needed from the owner before starting:** (a) which acceptance failures are in scope; (b) the reference low-end device and FPS target; (c) whether Brood spawn caps (a gameplay/balance change) are acceptable; (d) whether gamepad is wanted in 1.3 or later; (e) timing of the separate character-name / IP review, which must happen before any wider public promotion.

## Ideas after 1.0
- Gamepad (Gamepad API)
- Hand-authored set-piece rooms mixed into generated levels
- More enemy families per theme; elite modifiers in Survival
- Replays / ghost runs for Boss Rush
- Per-fighter challenge missions for mastery
