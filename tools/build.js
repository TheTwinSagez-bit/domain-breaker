#!/usr/bin/env node
// Builds the single-file offline game: index.html (repo root, playable via GitHub Pages / file://) and dist/DomainBreaker.html.
// Usage: node tools/build.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const ORDER = ['util', 'config', 'audio', 'textures', 'sprites', 'maps', 'world', 'abilities', 'characters', 'enemies', 'domains', 'ai', 'render', 'hud', 'progression', 'modes', 'ui', 'main'];
let js = '"use strict";\n';
for (const f of ORDER) {
  const code = fs.readFileSync(path.join(ROOT, 'src', f + '.js'), 'utf8');
  try { new vm.Script(code, { filename: f + '.js' }); } catch (e) { console.error('Syntax error in src/' + f + '.js:', e.message); process.exit(1); }
  js += '\n// ---- ' + f + '.js ----\n' + code + '\n';
}
try { new vm.Script(js, { filename: 'bundle.js' }); } catch (e) { console.error('Bundle syntax error:', e.message); process.exit(1); }
if (/<\/script/i.test(js)) { console.error('Source contains a closing script tag literal; split it.'); process.exit(1); }
const css = fs.readFileSync(path.join(ROOT, 'src', 'style.css'), 'utf8');
const html = '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>Domain Breaker</title>\n<style id="db-style">' + css + '</style>\n</head>\n<body>\n<script id="db-src">' + js + '</script>\n</body>\n</html>\n';
fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'index.html'), html);
fs.writeFileSync(path.join(ROOT, 'dist', 'DomainBreaker.html'), html);
console.log('Built index.html and dist/DomainBreaker.html (' + (html.length / 1024).toFixed(1) + ' KiB)');
