#!/usr/bin/env bash
# Builds the game and runs every automated check. Requires Node 18+ and Playwright with Chromium.
set -e
cd "$(dirname "$0")/.."
node tools/build.js
node tests/smoke.js
node tests/campaign.js
node tests/download.js
node tests/save.js
node tests/input.js
echo "ALL TESTS PASSED"
