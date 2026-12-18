#!/usr/bin/env node
// Builds the single-file offline game: index.html (repo root, playable via GitHub Pages / file://) and dist/DomainBreaker.html.
// Usage: node tools/build.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const ORDER = ['util', 'config', 'audio', 'textures', 'sprites', 'maps', 'world', 'abilities', 'characters', 'enemies', 'domains', 'ai', 'render', 'hud', 'progression', 'modes', 'ui', 'touch', 'gamepad', 'main'];
const { execSync } = require('child_process');
let commit = process.env.GITHUB_SHA || ''; try { if (!commit) commit = execSync('git rev-parse HEAD', { cwd: ROOT }).toString().trim(); } catch (e) { commit = 'local'; }
const date = new Date().toISOString().slice(0, 10);
// GitHub Actions names the repository: its Pages address is https://<owner>.github.io/<repo>/ (the root for <owner>.github.io)
const pagesUrl = repo => { const m = /^([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+)$/.exec(repo || ''); if (!m) return ''; const host = m[1].toLowerCase() + '.github.io'; return 'https://' + host + '/' + (m[2].toLowerCase() === host ? '' : m[2] + '/'); };
const info = { commit: commit.slice(0, 7), date }; const pages = pagesUrl(process.env.GITHUB_REPOSITORY); if (pages) info.pages = pages;
let js = '"use strict";\nconst BUILD_INFO = ' + JSON.stringify(info) + ';\n';
// Code swallowed by a // comment: an inline comment added mid-line silently turns the rest of the line into comment text
// (three times in v1.2/v1.3; one reached production as KNOWN_ISSUES B6). When the result still parses, only this check
// notices. It looks for statements inside line comments; rephrase a comment that trips it, or put it on its own line.
const SWALLOWED = /(\bif \([^)]*\) *(return|[a-zA-Z_.]+ *=)|\breturn [^;]*;|[;)] *[a-zA-Z_.\[\]]+ *(=|\+=|-=) *[^=;]*;|\}, *\{ *passive|\b(const|let|var) [a-zA-Z_]+ *=|\b[a-zA-Z_]+\.[a-zA-Z_]+\([^)]*\);|\b[a-zA-Z_]+ = \(\(|\) \{$|\}\);?$|\bawait [a-zA-Z_]|; *\} *$)/;
function swallowedCode(code) {
  const out = []; code.split('\n').forEach((line, i) => {
    const s = line.replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, "''"); if (/https?:/.test(s)) return;
    const m = s.match(/(?<![:/])\/\/(.*)$/); if (m && SWALLOWED.test(m[1])) out.push((i + 1) + ': ' + line.trim().slice(0, 140));
  }); return out;
}
for (const f of ORDER) {
  const code = fs.readFileSync(path.join(ROOT, 'src', f + '.js'), 'utf8');
  try { new vm.Script(code, { filename: f + '.js' }); } catch (e) { console.error('Syntax error in src/' + f + '.js:', e.message); process.exit(1); }
  const sw = swallowedCode(code); if (sw.length) { console.error('Code inside a // comment in src/' + f + '.js (move the comment to its own line or use /* */):\n  ' + sw.join('\n  ')); process.exit(1); }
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
