#!/usr/bin/env bash
# Builds the game and site and runs every automated check. Requires Node 18+ and Playwright with Chromium.
set -e
cd "$(dirname "$0")/.."
node tools/build.js
node tools/site.js _site
node tests/smoke.js
node tests/campaign.js
node tests/download.js
node tests/save.js
node tests/settings.js
node tests/combat.js
node tests/ui.js
node tests/touch.js
node tests/touch-engines.js
node tests/qa.js
node tests/fixes.js
node tests/a11y.js
node tests/gamepad.js
node tests/audio.js
node tests/compat.js
node tests/monkey.js 1234 8
node tests/monkey.js 21 10   # regression seed: stale Training panel handler
node tests/monkey.js 1234 6 touch
node tests/soak.js 3
node tests/input.js
node tests/embed.js _site
echo "ALL TESTS PASSED"
