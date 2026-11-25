#!/usr/bin/env python3
"""variant.py NAME JSON  -> copies the game to /tmp/g_NAME, patches chain 3/4 economy, builds it."""
import sys, json, shutil, re, os, subprocess
name, cfg = sys.argv[1], json.loads(sys.argv[2])
dst = '/tmp/g_' + name
if os.path.exists(dst): shutil.rmtree(dst)
shutil.copytree('/home/claude/game', dst, ignore=shutil.ignore_patterns('test', 'build', 'index.html'))
p = dst + '/src/02_config.js'
s = open(p, encoding='utf8').read()
def patch(cid, d):
    global s
    m = re.search(r"(id: '%s'.*?)(grow: )(\d+)(, r1: [\d.]+, r2: [\d.]+, )unlock: \d+, cost1: \d+, cost2: \d+, cs: \d+" % cid, s, re.S)
    assert m, cid
    new = "%sgrow: %s%sunlock: %d, cost1: %d, cost2: %d, cs: %d" % (m.group(1), d.get('grow', m.group(3)), m.group(4), d['unlock'], d['cost1'], d['cost2'], d['cs'])
    s = s[:m.start()] + new + s[m.end():]
for cid, key in (('sunflower', 'c3'), ('cocoa', 'c4')):
    if key in cfg: patch(cid, cfg[key])
if 'base' in cfg:
    s = re.sub(r"const PRESTIGE_BASE = \d+;", "const PRESTIGE_BASE = %d;" % cfg['base'], s)
open(p, 'w', encoding='utf8').write(s)
out = subprocess.run(['node', 'build.js'], cwd=dst, capture_output=True, text=True)
print(out.stdout.strip(), out.stderr.strip())
