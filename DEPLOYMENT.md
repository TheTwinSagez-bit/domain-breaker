# Deployment

**Live game:** https://thetwinsagez-bit.github.io/domain-breaker/
**Deployed version:** https://thetwinsagez-bit.github.io/domain-breaker/version.json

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
| Mouse look | ✅ capture if the host allows it; otherwise automatic **free-mouse look** | Move the mouse over the game to look; holding it near the left/right edge keeps turning; ←/→ also turn. A notice explains this. |
| Fullscreen | Depends on the host | The **⛶ Fullscreen** button tries; if blocked it says so. |
| Saves | ✅ usually; if the browser blocks storage for embedded pages, progress lasts for the session and a warning is shown | Saves in the embed and on the standalone page are stored separately by the browser. Use Settings → Export/Import to move them. |
| Standalone option | ✅ **Open full game ↗** button on the title and pause screens | Opens the GitHub Pages URL in a new tab with full mouse capture, fullscreen and persistent saves. |

## Verifying a deployment
- Open `/version.json` — `commit` should match the latest commit on `main`.
- The title screen footer and the splash show `v<version> · <commit>`; Settings → "Show FPS / diagnostics" also shows it in-game.
