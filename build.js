/* concatenates src/*.js into one IIFE inside src/00_head.html + src/99_tail.html */
const fs = require('fs'), path = require('path');
const dir = __dirname, src = path.join(dir, 'src');
const head = fs.readFileSync(path.join(src, '00_head.html'), 'utf8');
const tail = fs.readFileSync(path.join(src, '99_tail.html'), 'utf8');
const parts = fs.readdirSync(src).filter(f => /^(0[1-9]|[1-8]\d)_.*\.js$/.test(f)).sort();
const js = parts.map(f => '/* >>> ' + f + ' */\n' + fs.readFileSync(path.join(src, f), 'utf8')).join('\n');
fs.mkdirSync(path.join(dir, 'build'), { recursive: true });
fs.writeFileSync(path.join(dir, 'build', 'game.js'), "'use strict';\n(function(){\n" + js + '\n})();\n');
fs.writeFileSync(path.join(dir, 'index.html'), head + js + '\n' + tail);
console.log('built', parts.join(', '), (fs.statSync(path.join(dir, 'index.html')).size / 1024).toFixed(1) + ' KB');
