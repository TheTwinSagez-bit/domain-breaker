#!/usr/bin/env node
// Assembles the static website for GitHub Pages into _site/ (run tools/build.js first).
// node tools/site.js [outDir]
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'); const OUT = path.resolve(process.argv[2] || path.join(ROOT, '_site'));
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const ver = (html.match(/const VERSION = '([^']+)'/) || [])[1]; const build = JSON.parse((html.match(/const BUILD_INFO = (\{[^}]*\})/) || [, '{}'])[1]);
if (!ver || !build.commit) { console.error('index.html is missing VERSION/BUILD_INFO — run node tools/build.js'); process.exit(1); }
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const w = (f, d) => fs.writeFileSync(path.join(OUT, f), d);
w('index.html', html);                       // the game
w('DomainBreaker.html', html);               // direct offline download link
w('.nojekyll', '');                          // serve files as-is
w('version.json', JSON.stringify({ name: 'Domain Breaker', version: ver, commit: build.commit, date: build.date }, null, 2) + '\n');
w('robots.txt', 'User-agent: *\nAllow: /\n');
// project pages live under /<repo>/ — send any unknown path back to the game root
w('404.html', '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Domain Breaker</title>'
  + '<scr' + 'ipt>var p=location.pathname.split("/");location.replace(location.hostname.endsWith("github.io")&&p.length>2?"/"+p[1]+"/":"/");</scr' + 'ipt></head>'
  + '<body style="background:#000;color:#c9a0ff;font-family:monospace;text-align:center;padding-top:20vh">Page not found — <a style="color:#ff3050" href="/">play Domain Breaker</a></body></html>\n');
console.log('Site assembled in ' + path.relative(ROOT, OUT) + '/ — v' + ver + ' (' + build.commit + ', ' + build.date + '), ' + (html.length / 1024).toFixed(1) + ' KiB');
