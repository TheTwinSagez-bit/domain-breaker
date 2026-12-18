# Manual acceptance testing: Domain Breaker v1.2.0

This checklist covers what automated tests **cannot** prove: real hardware, real browsers, real touch screens, the live Google Sites page, sound and how the game *feels*. Automated results are in [TESTING.md](TESTING.md).

**How to use it:** copy this file (or print it), tick each box, and write a note for anything that fails. For each failure record the **device, OS, browser + version, preset, fighter, mode/chapter** and what you did just before. A screenshot or short video helps a lot. Press **Settings → Show FPS / diagnostics** before testing performance; it shows FPS, internal resolution, version and commit.

**Priority:** **P1** must pass before calling v1.2.0 accepted · **P2** should pass · **P3** nice to confirm.

---

## 0. Setup & version (P1)
- [ ] Live page https://thetwinsagez-bit.github.io/domain-breaker/ loads; the loading bar completes; the splash shows **v1.2.0 (0cbde4a)**.
- [ ] `https://thetwinsagez-bit.github.io/domain-breaker/version.json` shows `"version":"1.2.0"` and commit `0cbde4a…`.
- [ ] The published **Google Sites** page (not the editor, after a hard refresh) shows the same version on the splash.
- [ ] Browser developer console (F12 → Console) shows **no red errors** during boot (desktop only).

## 1. The reported v1.1.0 problems (P1)
- [ ] **Settings opens** from the title screen and from the pause menu; the key list is filled in; no error.
- [ ] Remap a key (e.g. Dash → C), close Settings, reload the page: the new key is kept and works in game.
- [ ] Press Esc while "Press a key…" is showing: the rebind is cancelled and Settings **stays open**.
- [ ] Reset key bindings and Reset all settings restore defaults.
- [ ] An existing save from v1.1.0 (same browser) still has its progress, unlocks and settings after the update.
- [ ] **Chapter 2 (Beneath the Lines)** on Normal, played by hand:
  - [ ] When health drops you can tell **what** is hurting you (red arcs point at attackers; list above the portrait names the source).
  - [ ] Toxic sludge floors are clearly visible on **Low** and **Medium**, pulse, and show "⚠ STANDING IN TOXIC SLUDGE" while you stand in one.
  - [ ] A Shellback shows "SHELL"/grey crosshair ring when hit from the front, the hint appears once, and **circling it to hit its side/back works**.
  - [ ] Overall: does Chapter 2 now feel fair? (Note anything still frustrating.)
- [ ] Capture warning (embedded only): it sits top-left and does **not** cover score, timer or minimap; ✕ closes it; "Don't show again" works after a reload.
- [ ] Pause → Quit to Menu asks for confirmation; **Cancel** returns to the pause menu with the run intact; Resume continues it. Same for Restart.

## 2. Keyboard & mouse, desktop (P1)
- [ ] Click captures the mouse; mouse look feels right at default sensitivity; Esc pauses and releases the mouse.
- [ ] ←/→ turning is fast enough by default; Settings → Keyboard turn speed changes it (try 1, 3.4, 8).
- [ ] Every action works with its default key: move, look, LMB/J, RMB/K, Q, E, R (focus or utility), F, G (hold), Shift, Space, T, Esc/P, Tab (Training).
- [ ] Rebind every action once, including to mouse buttons; all still work; reset afterwards.
- [ ] Pressing Q/E just before the cooldown ends still casts (input buffering feels responsive, not "laggy").
- [ ] Damage screen effects: try 100%, 50% and Off. The flash is brief, and Off means no flash or damage shake.
- [ ] Damage direction indicators toggle works.
- [ ] Fullscreen button enters and leaves fullscreen; the game scales correctly.

## 3. Touchscreen (P1: never tested on a real device)
Test on at least **one Android phone (Chrome)**, **one iPhone (Safari)** and **one tablet**; also a touch Chromebook if available.
- [ ] Splash says **TAP TO START**; tapping starts; menus can be scrolled and tapped.
- [ ] In a run, on-screen controls appear by themselves; no pointer-lock prompt.
- [ ] Left thumb joystick appears where you touch, moves smoothly, small pushes walk slowly.
- [ ] Dragging on the right turns the camera at a comfortable speed; Settings → Touch look speed changes it.
- [ ] **Move + aim + attack at the same time** (three fingers, or joystick + dragging from ATK).
- [ ] Q/E/R/SEC/GRD/DASH/DODGE/USE/DOMAIN all respond; cooldown shading and gold "domain ready" glow are visible.
- [ ] Domain clash: tapping DOMAIN quickly pushes the meter.
- [ ] **II** pauses; the pause menu works by tap; Resume returns to touch play.
- [ ] Training: ☰ opens the training panel.
- [ ] **Portrait:** the view sits at the top with the controls below; rotating mid-run keeps working; the rotate tip appears once.
- [ ] Page never scrolls, zooms (pinch / double-tap) or shows a long-press menu during play. (iOS Safari ignores some zoom blocks, so check carefully.)
- [ ] Buttons don't overlap anything important on a small phone; Settings → Touch button size 70%/140% both usable.
- [ ] iPhone: notches/home bar don't cover buttons (safe areas).
- [ ] Frame rate acceptable (note FPS from diagnostics, preset should be **Low**).
- [ ] Touch Chromebook / laptop with touch screen: using the keyboard or mouse hides the touch controls again; touching brings them back.

## 4. Google Sites embed (P1)
- [ ] Embedded game loads; one click/tap starts it; keyboard and audio work after that.
- [ ] Mouse look: either capture works or free-mouse look + edge turning work, with the notice explaining it.
- [ ] "Open full game in a new tab" (splash, title, pause) opens the standalone page.
- [ ] Clicking outside the game pauses it; clicking back and Resume works.
- [ ] Progress made in the embed is kept after reloading the Sites page (or a "saving blocked" notice explains it isn't).
- [ ] Phone: the embedded game is usable or the "Open full game" button is an acceptable path.

## 5. Modes & content (P2)
- [ ] Campaign chapters 1–10 can be finished by hand on Normal (note any chapter that feels unfair or confusing, and any navigation dead-end).
- [ ] Each of the 5 bosses beaten by hand; attack telegraphs are readable.
- [ ] Endless Survival: waves, upgrade cards, boss waves, high-score entry.
- [ ] Boss Rush single and Gauntlet.
- [ ] Sorcerer Duel at each AI level; best-of-3 flow; unlocking a locked sorcerer by winning.
- [ ] Training: every toggle and spawn option, sparring, clash test.
- [ ] Try at least 10 different sorcerers; every ability does something visible and audible.
- [ ] Victory and defeat screens; Retry / Next Chapter / Main Menu.
- [ ] Achievements pop up and appear in Records; mastery levels and palette cosmetics unlock.
- [ ] Download Game → the downloaded `DomainBreaker.html` opens offline (Wi-Fi off) and plays.
- [ ] Save export → reset → import restores progress.

## 6. Performance & stability (P1 on Chromebook, P2 elsewhere)
- [ ] **Low-spec Chromebook**, Low preset: ≥30 FPS in a busy fight and inside a domain (record FPS and the diagnostics "res" value).
- [ ] Mid-range laptop, Medium preset: ~60 FPS.
- [ ] 30+ minute session (e.g. Survival): no growing stutter, no slowdown, fans/battery reasonable, no crash.
- [ ] Switching tabs/apps and returning pauses and resumes cleanly.

## 7. Audio (P2: no automated coverage)
- [ ] Music per area and in domains; volume sliders (master/effects/music) work; nothing is painfully loud or clipped.
- [ ] Hit, hurt, block, parry, domain and clash sounds are distinct.

## 8. Browsers (P2)
- [ ] Chrome (Windows/macOS/ChromeOS), Edge, **Firefox**, **Safari (macOS)**: boot, play a chapter, Settings, pause, fullscreen.

## 9. v1.3.0 additions (development branch; test once a v1.3.0 build is deployed or on a preview of `index.html` from the branch)
**Controller (P1 for v1.3.0)** — an Xbox and a PlayStation controller, Chrome and Firefox; also Safari if available.
- [ ] Pressing any button shows "Controller connected"; the title menu gets a yellow focus ring; D-pad / left stick move it sensibly in both columns; **A** selects, **B** goes back.
- [ ] In a run: left stick moves (gentle push = slow walk, no drift when released), right stick turns at a comfortable speed (Settings → Controller look speed changes it).
- [ ] RT attack, LT secondary, RB / X / R3 specials, **Y** domain (mash Y in a clash), LB guard (hold), A dash, B dodge, L3 / D-pad ↓ interact (door, key, secret).
- [ ] MENU pauses and resumes; VIEW opens / closes Training options; on-screen prompts show controller button names (e.g. "TAP [Y]" is not shown; "MASH [Y]" is).
- [ ] Settings → Controller: rebind Dash to Y, play, then Reset controller buttons. Pause cannot be rebound away.
- [ ] Unplugging the controller mid-run pauses; touching the keyboard or mouse hands control back immediately.
**Accessibility (P2)**
- [ ] Settings → Accessibility → **Reduce flashing & motion**: domain expansions, clashes and big hits no longer flash the whole screen harshly; no shake or head bob.
- [ ] **HUD text size** 150%: messages, objective and damage readout are larger and still fit on screen.
- [ ] **Hazard floor patterns** on: lava (stripes), toxic (dots), live rail (bars), thorns (cross-hatch) are distinguishable in greyscale (try a phone's greyscale mode or a colour-blindness simulator).
**Fixed bugs to re-check (P2)**
- [ ] Dying in Endless Survival: results title in gold, Records → Deaths goes up, the fighter's mastery wins don't.
- [ ] Training: **Tab** opens and closes the options panel (it used to reopen instantly); Esc closes it without opening the pause menu.
- [ ] Press Esc right after closing the Training panel or right after resuming: the pause menu's buttons are clickable straight away (the mouse is not stuck captured).
- [ ] Esc, then Resume quickly: no "This page blocks mouse capture" warning; the next click captures the mouse again.
- [ ] Endless Survival: when *Wave cleared, choose an upgrade* appears, press **Esc** (touch: tap ‖): the picker stays, nothing pauses; pick an upgrade and the next wave starts.
- [ ] Settings → Controls: click a key to rebind it, then press **Back** with the mouse without pressing a key; start a run and press W: you walk normally (no action was rebound) and the menus still work afterwards.
- [ ] Phone / tablet: open the game and tap *Tap to start* on the spot where a menu button sits underneath: you land on the title menu, nothing else opens; the next tap works normally.
- [ ] First visit on a fresh browser profile (or after *Reset all settings*): a fast desktop starts on **High**, an ordinary laptop on **Medium**, a Chromebook / phone on **Low**; one preset button is highlighted in Settings.
- [ ] First domain expansion of a session: note any visible hitch on a Chromebook (Low preset) — the v1.3 performance work targets it.
- [ ] Performance reports: turn on Settings → *Show FPS / diagnostics*, play a busy fight (and open a domain), then press Esc. Copy the **Performance:** line under the pause title (average FPS, 1% low, longest frame, frames over 50 ms, preset, resolution, build) into the report; the results screen shows the same for the whole run. Chromebook on Low: the 1% low is the number that matters for "≥30 FPS".

---

### Sign-off
| Area | Tester | Device / browser | Date | Pass / issues |
|---|---|---|---|---|
| 0–1 Release checks | | | | |
| 2 Keyboard & mouse | | | | |
| 3 Touch | | | | |
| 9 v1.3.0 controller / accessibility / fixes | | | | |
| 4 Google Sites | | | | |
| 5 Modes & content | | | | |
| 6 Performance | | | | |
| 7 Audio | | | | |
| 8 Browsers | | | | |
