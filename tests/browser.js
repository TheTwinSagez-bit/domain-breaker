// Picks the Playwright engine for a test run: DB_BROWSER=chromium (default) | firefox | webkit.
// Suites import `chromium` from here so the same code runs on every engine (see the cross-browser CI job).
const pw = require('playwright');
const name = (process.env.DB_BROWSER || 'chromium').toLowerCase();
if (!pw[name] || !pw[name].launch) throw new Error('Unknown DB_BROWSER "' + name + '" (use chromium, firefox or webkit)');
module.exports = { name, chromium: pw[name], devices: pw.devices };
