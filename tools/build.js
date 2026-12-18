#!/usr/bin/env node
// Builds the single-file offline game: index.html (repo root, playable via GitHub Pages / file://) and dist/DomainBreaker.html.
// Usage: node tools/build.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const ORDER = ['util', 'config', 'audio', 'textures', 'sprites', 'maps', 'world', 'abilities', 'characters', 'enemies', 'domains', 'ai', 'render', 'hud', 'progression', 'modes', 'ui', 'touch', 'gamepad', 'main'];
const { execSync } = require('child_process');
let commit = process.env.GITHUB_SHA || ''; try { if (!commit) commit = execSync('git rev-parse HEAD', { cwd: ROOT }).toString().trim(); } catch (e) { commit = 'local'; }
const date = new Date().toISOString().slice(0, 10);
let js = '"use strict";\nconst BUILD_INFO = ' + JSON.stringify({ commit: commit.slice(0, 7), date }) + ';\n';
for (const f of ORDER) {
  const code = fs.readFileSync(path.join(ROOT, 'src', f + '.js'), 'utf8');
  try { new vm.Script(code, { filename: f + '.js' }); } catch (e) { console.error('Syntax error in src/' + f + '.js:', e.message); process.exit(1); }
  js += '\n// ---- ' + f + '.js ----\n' + code + '\n';
}
try { new vm.Script(js, { filename: 'bundle.js' }); } catch (e) { console.error('Bundle syntax error:', e.message); process.exit(1); }
if (/<\/script/i.test(js)) { console.error('Source contains a closing script tag literal; split it.'); process.exit(1); }
const css = fs.readFileSync(path.join(ROOT, 'src', 'style.css'), 'utf8');
// the page shell lives in src/util.js (PAGE) so the in-game Download button reproduces this file exactly
const PAGE = vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'src', 'util.js'), 'utf8') + '\n;PAGE', {});
const html = PAGE.html(css, js);
fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'index.html'), html);
fs.writeFileSync(path.join(ROOT, 'dist', 'DomainBreaker.html'), html);
console.log('Built index.html and dist/DomainBreaker.html (' + (html.length / 1024).toFixed(1) + ' KiB)');
