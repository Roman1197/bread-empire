/* lifelike animals: each species turns smoothly within its own limit, moves at its own pace and shows its own behaviour */
const { chromium } = require('playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(400);
  await p.click('#bPlay', { force: true }); await p.waitForTimeout(300);
  const g = (f, a) => p.evaluate(f, a);
  await g(() => { const G = __g; G.S.daily.last = G.dayKey(); G.achAllDone(); G.setPaused(true); G.S.intro = true;
    const S = G.S; S.money = 1e18;
    for (let i = 0; i < G.CHAINS.length; i++) { const u = G.W.pads.find(q => q.id === 'u' + i); if (u && u.visible()) u.buy();
      for (let n = 0; n < 6; n++) G.buyUpg('hh' + i, true);
      for (const k of [0, 1]) { const pd = G.W.pads.find(q => q.id === 'b' + (k + 1) + '_' + i); if (pd && pd.visible()) pd.buy(); }
      for (const u of ['plots', 'grow']) for (let n = 0; n < 12; n++) G.buyUpg(u + i, false); } });
  const r = await g(() => {
    const G = __g, dt = 1 / 30, out = {}, prev = new Map();
    const stat = {};
    const fields = G.W.fields.filter(f => f.c.animal && G.S.ch[f.ch].unlocked);
    for (const f of fields) stat[f.c.animal] = { maxTurn: 0, maxSp: 0, maxJump: 0, lie: 0, mud: 0, toss: 0, scr: 0, graze: 0, trot: 0, spread: 0, n: 0, wallow: 0 };
    for (let k = 0; k < 2700; k++) {   /* 90 seconds */
      G.update(dt);
      for (const f of fields) {
        const s = stat[f.c.animal], live = f.tiles.filter(t => t.active && t.an);
        let cx = 0, cy = 0; for (const t of live) { cx += t.x; cy += t.y; } cx /= live.length || 1; cy /= live.length || 1;
        let sp = 0; for (const t of live) sp += Math.hypot(t.x - cx, t.y - cy); s.spread += sp / (live.length || 1); s.n++;
        for (const t of live) {
          const a = t.an, q = prev.get(t);
          if (q && k > 30) {
            let dh = a.h - q.h; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
            s.maxTurn = Math.max(s.maxTurn, Math.abs(dh) / dt);
            s.maxJump = Math.max(s.maxJump, Math.abs(a.s - q.s));
          }
          prev.set(t, { h: a.h, s: a.s });
          s.maxSp = Math.max(s.maxSp, a.s);
          if (a.lie > 0.8) s.lie++; if (a.mud > 0.3) s.mud++; if (a.toss > 0.5) s.toss++; if (a.scr > 0.5) s.scr++;
          if (a.st === 'graze' && a.gz > 0.8) s.graze++; if (a.st === 'trot') s.trot++; if (a.st === 'wallow' && a.lie > 0.8) s.wallow++;
        }
      }
    }
    for (const k in stat) { stat[k].spread = Math.round(stat[k].spread / stat[k].n); stat[k].maxTurn = +stat[k].maxTurn.toFixed(2); stat[k].maxSp = Math.round(stat[k].maxSp); stat[k].maxJump = +stat[k].maxJump.toFixed(2); }
    out.stat = stat; out.turn = {}; for (const k in G.SPECIES) out.turn[k] = G.SPECIES[k].turn;
    const pen = G.W.fields.find(f => f.c.animal === 'sheep'); out.sheepDiag = Math.round(Math.hypot(pen.x1 - pen.x0, pen.y1 - pen.y0));
    return out;
  });
  const s = r.stat; console.log(JSON.stringify(s));
  for (const k in s) ok(s[k].maxTurn <= r.turn[k] * 1.05 + 0.01, k + ': turns smoothly, never faster than ' + r.turn[k] + ' rad/s (max ' + s[k].maxTurn + ')');
  for (const k in s) ok(s[k].maxJump < 4, k + ': speed changes gradually (largest step ' + s[k].maxJump + ' per frame)');
  ok(s.horse.maxSp > 40 && s.horse.trot > 0, 'horses break into a trot (top ' + s.horse.maxSp + ')');
  ok(s.cow.maxSp <= 14, 'cows keep a slow, heavy pace (top ' + s.cow.maxSp + ')');
  ok(s.hen.maxSp > s.cow.maxSp, 'hens are quicker than cows');
  ok(s.horse.toss > 0, 'horses toss their heads');
  ok(s.hen.scr > 0 && s.hen.graze > 0, 'hens peck and scratch');
  ok(s.pig.mud > 0 && s.pig.wallow > 0, 'pigs wallow in mud and get muddy');
  ok(s.cow.lie > 0 && s.sheep.lie > 0, 'cows and sheep lie down to rest');
  ok(s.cow.graze > 0 && s.sheep.graze > 0, 'cows and sheep graze with their heads down');
  ok(s.sheep.spread < r.sheepDiag * 0.3, 'the flock stays together (spread ' + s.sheep.spread + ' in a pen ' + r.sheepDiag + ' across)');
  await g(() => { const G = __g; G.setPaused(false); });
  for (const [n, x, y] of [['pigs', 0, 1000], ['horses', 1150, -1000], ['fish', 1150, 330], ['hens', -1150, -230]]) {
    await g(([x, y]) => { const G = __g; G.P.x = x; G.P.y = y; G.P.vx = G.P.vy = 0; for (let k = 0; k < 30; k++) G.update(1 / 30); G.render(); }, [x, y]);
    await p.waitForTimeout(200); await p.screenshot({ path: '/tmp/behave_' + n + '.png' });
  }
  ok(!errs.length, 'no errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS');
})();
