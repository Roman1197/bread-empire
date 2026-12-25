/* one event at a time, new things step by step, cards spaced out, old saves not lectured */
const { chromium } = require('playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__g && document.getElementById('bPlay'));
  await p.click('#bPlay', { force: true }); await p.waitForTimeout(300);
  const g = (f, a) => p.evaluate(f, a);
  const run = (n, sec) => g(([n, sec]) => { const G = __g, sv = G.newState(); for (let i = 0; i < n; i++) { sv.ch[i].unlocked = true; sv.ch[i].procs[0].built = sv.ch[i].procs[1].built = true; }
    sv.goal = 99; sv.lv = 8; sv.daily.last = G.dayKey(); sv.stats.harvested = 500; G.loadSave(sv); G.achAllDone(); G.setPaused(true);
    const o = { two: 0, gapBad: 0, n: 0, kinds: {} }; let prev = '', end = -99;
    for (let k = 0; k < sec * 20; k++) { G.update(1 / 20); const on = []; if (G.PEST.flock.on) on.push('crow'); if (G.PEST.fox.on && G.PEST.fox.st !== 'flee') on.push('fox'); if (G.WX.type) on.push(G.WX.type); if (G.TREAS.on) on.push('dig'); if (G.FAIR.left > 0) on.push('fair');
      if (on.length > 1) o.two++; const s = on.join(); if (s && s !== prev) { o.n++; for (const x of on) o.kinds[x] = (o.kinds[x] | 0) + 1; if (s !== 'fox' && k / 20 - end < 24.5) o.gapBad++; } if (s) end = k / 20; prev = s; if (k % 300 === 0) { G.P.x = Math.cos(k) * 300; G.P.y = Math.sin(k) * 300; } }
    return o; }, [n, sec]);
  const full = await run(8, 3600); console.log(JSON.stringify(full));
  ok(full.two === 0, 'an hour on a big farm: never two events at once');
  ok(full.gapBad === 0, 'and at least 25 quiet seconds before the next one');
  ok(['crow', 'fox', 'storm', 'heat', 'rain', 'dig', 'fair'].every(k => full.kinds[k] >= 1) && full.n > 35, 'every kind still gets its turn (' + full.n + ' events)');
  const one = await run(1, 900), two = await run(2, 1500), three = await run(3, 2400); console.log(JSON.stringify([one.kinds, two.kinds, three.kinds]));
  ok(one.n === 0, 'first district: no events');
  ok(two.kinds.crow && two.kinds.dig && two.kinds.fair && !two.kinds.storm && !two.kinds.rain && !two.kinds.heat, 'second: crows, treasure and the fair');
  ok(three.kinds.storm && three.kinds.rain && !three.kinds.heat, 'third: storms and rain, no heat waves yet');
  const c = await g(() => { const G = __g, o = {}; G.PACE.card = 0; G.PEST.flock.on = false; G.WX.type = ''; G.PEST.fox.on = false; o.a = G.paceCard(); o.b = G.paceCard(); G.paceTick(46); G.WX.type = 'storm'; o.c = G.paceCard(); G.WX.type = ''; o.d = G.paceCard();
    const id = s => Object.keys(s).filter(k => k.startsWith('p_')).sort().join();
    const old = JSON.parse(JSON.stringify(G.newState())); delete old.paced; old.seen = { d1: 1 }; old.life = { rush: 3, dig: 1, wx: 4 }; old.stats.scared = 2; old.stats.mgPlayed = 3; old.alb = { wheat: 1 }; G.loadSave(old); o.old = id(G.S.seen); o.paced = G.S.paced;
    const nw = JSON.parse(JSON.stringify(G.S)); nw.seen = {}; G.loadSave(nw); o.nw = id(G.S.seen); return o; });
  console.log(JSON.stringify(c));
  ok(c.a && !c.b && !c.c && c.d, 'cards that can wait come one at a time, never during an emergency');
  ok(c.old === 'p_crow,p_dig,p_gold,p_heat,p_mini,p_rush,p_storm' && c.paced === 1 && c.nw === '', 'an older save gets cards only for what it has not met, once');
  ok(!errs.length, 'no page errors ' + (errs[0] || ''));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
