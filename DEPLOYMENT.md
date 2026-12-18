# Deployment

**Live game:** https://thetwinsagez-bit.github.io/domain-breaker/
**Deployed version:** https://thetwinsagez-bit.github.io/domain-breaker/version.json

## Production status
| | |
|---|---|
| Current production | **v1.2.0**: merge commit `0cbde4a` (PR #1), deployed 2026-12-14 18:28 UTC |
| Deploy run | *Deploy to GitHub Pages* run 49360165568: `build-test` ✅ (full suite incl. embed test against the published `_site/`, which reported `version 1.2.0`, `build 0cbde4a`), `deploy` ✅; Pages deployment status `success` |
| Previous production | v1.1.0: commit `8a46f0e`, preserved as `releases/DomainBreaker-v1.1.0.html` (445,361 bytes, byte-identical to what was live) |
| Release tags | `v1.1.0` → `8a46f0e`, `v1.2.0` → `0cbde4a`. **Must be created by the owner** (automated sessions may not create tags or releases); see below. |

### Creating the release tags (owner)
**From v1.3.0 on this is automatic** (once the updated `deploy.yml` is on `main`): the deploy workflow's `tag-release` job creates `v<VERSION>` on the deployed merge commit when that push changed `VERSION` in `src/util.js`. Docs-only merges and manual re-runs create no tag, and an existing tag is never moved. If the job fails (e.g. a repository rule forbids tag pushes by Actions), the site is already deployed; create the tag by hand as below. `v1.1.0` and `v1.2.0` predate this and still need the owner:

Either in GitHub: **Releases → Draft a new release → Choose a tag → type `v1.2.0` → "Create new tag on publish" → Target: `main`** (currently `0cbde4a`) → Publish. For `v1.1.0` the target must be commit `8a46f0e`: run the commands below, then draft the release from the existing tag. Or from any clone:
```bash
git fetch origin
```
```bash
git tag -a v1.1.0 8a46f0ee5097b8000a55bb836ca283c43061ebd9 -m "Domain Breaker v1.1.0"
```
```bash
git tag -a v1.2.0 0cbde4a3324094235f446824443320758bac33e2 -m "Domain Breaker v1.2.0"
```
```bash
git push origin v1.1.0 v1.2.0
```

## How releases happen
1. Work on a feature branch; open a pull request into `main`. The **CI** workflow runs the full test suite on it.
2. Merging (or pushing) into `main` triggers **Deploy to GitHub Pages**: build → assemble `_site/` → all tests (including the embed test against `_site/`) → publish. If any test fails nothing is published and the previous version stays live.
3. Manual re-deploy: Actions → *Deploy to GitHub Pages* → *Run workflow* (on `main`).

One-time repository setting (already done): Settings → Pages → Source: **GitHub Actions**.

## Embedding in Google Sites
1. Open your site in Google Sites → **Insert** (right panel) → **Embed**.
2. Choose the **By URL** tab and paste `https://thetwinsagez-bit.github.io/domain-breaker/` → **Insert**. (If Sites offers "Whole page" vs "Content", pick **Whole page**.)
3. Drag the embed's corner handles to make it as large as possible (full section width; tall enough for a 16:9 view — the game letterboxes itself to any size).
4. Optionally add a **Button** next to it (Insert → Button) labelled "Play full screen" linking to the same URL, opened in a new tab.
5. Publish the site.

**Do not** use *Embed code* with your own `<iframe>` unless needed — Google Sites wraps custom code in an extra sandboxed frame, which tends to block more features. If you must, use:
```html
<iframe src="https://thetwinsagez-bit.github.io/domain-breaker/" allow="fullscreen; pointer-lock; autoplay; gamepad" allowfullscreen style="width:100%;height:100%;min-height:540px;border:0"></iframe>
```

### What works inside the embed
| Feature | Embedded | Notes |
|---|---|---|
| Keyboard | ✅ after one click in the game | The start splash ("click or press any key") gives the frame focus. Clicking outside the game pauses it. |
| Audio | ✅ after that first click | Browsers require a click inside the frame before sound can play. |
| Mouse look | ✅ capture if the host allows it; otherwise automatic **free-mouse look** | Move the mouse over the game to look; holding it near the left/right edge keeps turning; ←/→ also turn. A dismissible notice (top-left) explains this. |
| Touch (phones/tablets) | ✅ on-screen controls appear automatically | Verified in an emulated phone only. |
| Fullscreen | Depends on the host | The **⛶ Fullscreen** button tries; if blocked it says so. |
| Saves | ✅ usually; if the browser blocks storage for embedded pages, progress lasts for the session and a warning is shown | Saves in the embed and on the standalone page are stored separately by the browser. Use Settings → Export/Import to move them. |
| Standalone option | ✅ large **Open full game in a new tab ↗** button (plus the plain address) on the start splash, and on the title and pause screens | Opens the GitHub Pages URL in a new tab with full mouse capture, fullscreen and persistent saves. |

### Prepared for the next release (development branch, not deployed)
- `releases/DomainBreaker-v1.2.0.html`: v1.2.0 exactly as the deploy built it (merge commit `0cbde4a` rebuilt with the deploy's commit stamp and date; 470,825 bytes; identical to the committed v1.2.0 build except the embedded commit id). Rollback option B for v1.3.0.
- `tests/compat.js` (run-all and CI) checks saves both ways between the current build and that file: a v1.3 save, with every new setting changed, loads and plays in v1.2.0 with 0 errors; v1.2.0 keeps the unknown v1.3 settings when it saves, so rolling forward again loses nothing; export codes import both ways.
- Rolling v1.3.0 back to v1.2.0 would bring back B1–B7 (KNOWN_ISSUES.md) and remove controller support and the accessibility settings (their values stay in the save).

## Rollback procedures
Rollback replaces what players get at the GitHub Pages URL (and therefore inside the Google Sites embed, which just loads that URL). Player saves live in each browser and are **not** deleted by a rollback.

**A. Preferred: revert through a pull request (keeps history; the normal pipeline tests and deploys it).**
1. On GitHub, open the merged release PR (v1.2.0 = PR #1) → **Revert** → this opens a revert PR.
   From a clone instead: `git checkout -b revert-v1.2.0 origin/main` then `git revert -m 1 0cbde4a` (`-m 1` keeps `main`'s side of the merge), push, open a PR.
2. Wait for CI, merge. *Deploy to GitHub Pages* rebuilds, tests and publishes the previous version (about 2–3 minutes).
3. Verify: `/version.json` shows `"version":"1.1.0"`; the title screen shows `v1.1.0`.

**B. Emergency fallback if the pipeline itself is broken.** The deploy always rebuilds from `src/`, so swapping `index.html` alone has no effect; A is the only way to change the GitHub Pages site. While A is blocked, `releases/DomainBreaker-v1.1.0.html` is the complete offline v1.1.0 game: it can be shared as a file or put on any static host, and players can open it directly.

**C. Redeploy a known-good commit without changing `main`:** Actions → *Deploy to GitHub Pages* → *Run workflow* deploys the chosen ref. The `github-pages` environment normally only accepts `main`, so A is the reliable route.

### Known effects of rolling back to v1.1.0
- **Saves are compatible both ways** (verified: a v1.2.0 save, including new settings and a remapped key, loads in v1.1.0 with 0 load errors, and its export code imports).
- **The v1.1.0 Settings crash returns**: opening Settings shows an empty key list and logs `TypeError … reading 'map'` (verified). Players can still play; only Settings is affected.
- Touch controls, damage feedback, quit confirmation and the Shellback fix disappear; keyboard turn speed stays at the saved value (3.4 for migrated players, within v1.1.0's slider range).
- To re-apply v1.2.0 after a rollback, revert the revert commit (again through a PR).

## Verifying a deployment
- Open `/version.json`: `commit` should match the latest commit on `main` (v1.2.0: `0cbde4a`).
- GitHub → Actions → *Deploy to GitHub Pages*: both jobs green; Settings → Environments → `github-pages` shows the commit.
- In Google Sites: open the published page (not the editor), hard-refresh (Ctrl+Shift+R). GitHub Pages caches for up to ~10 minutes. The splash should show `v1.2.0 (0cbde4a)` and an "Open full game in a new tab" button.
- The title screen footer and the splash show `v<version> · <commit>`; Settings → "Show FPS / diagnostics" also shows it in-game.
