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
| v1.2 | Settings crash fix + save hardening, damage/hazard feedback, Chapter 2 Shellback fix, turning/buffering, quit confirmation, notice placement, touch controls, QA/soak tests | ✅ (automated/simulated); 🟡 real touch devices, live Google Sites, hand-played Chapter 2 |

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
- ⬜ Gamepad support
- 🟡 Touch controls (v1.2) — automated on an emulated phone; needs real iOS/Android devices
- ✅ Directional damage indicators, damage-source readout, hazard warnings, damage screen-effect setting (v1.2)
- ✅ Quit/restart confirmation, dismissible notices (v1.2)
- ⬜ Final, non-derivative character names (required before public release — see README)

## Ideas after 1.0
- Gamepad (Gamepad API)
- Hand-authored set-piece rooms mixed into generated levels
- More enemy families per theme; elite modifiers in Survival
- Replays / ghost runs for Boss Rush
- Per-fighter challenge missions for mastery
