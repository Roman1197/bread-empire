/* storms, heat waves and gentle rain */
const { chromium } = require('playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const SH = process.env.SHOTS;
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: process.env.LC_ || 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__g && document.getElementById('bPlay'));
  await p.click('#bPlay', { force: true }); await p.waitForTimeout(300);
  const g = (f, a) => p.evaluate(f, a);
  ok(await g(() => { const G = __g; G.setPaused(true); G.WX.t = 0; for (let k = 0; k < 60; k++) G.update(1 / 30); return !G.WX.type; }), 'no weather before the second district opens');
  const farm = () => g(() => {
    const G = __g, sv = G.newState();
    for (let i = 0; i <= 4; i++) { sv.ch[i].unlocked = true; sv.ch[i].procs[0].built = true; sv.ch[i].procs[1].built = true; }
    sv.money = 1000; sv.stats.harvested = 50; sv.daily.last = G.dayKey(); sv.goal = 99; sv.dogMet = 1; sv.lv = 9;
    G.INTRO.off = true; G.loadSave(sv); G.achAllDone(); G.setPaused(true); G.setSky(0.2);
    window.calm = () => { G.PEST.crowT = 1e9; G.TREAS.t = 1e9; G.ORD.t = 1e9; for (const q of G.W.pads) q.visible = () => false; }; calm();
    window.ripe = () => { for (const f of G.W.fields) for (const t of f.tiles) if (t.active) t.g = 1; };
    window.run = s => { for (let k = 0; k < s * 30; k++) { calm(); G.update(1 / 30); } };
  });
  await farm();
  const s1 = await g(() => {   /* nobody covers anything */
    const G = __g, W = G.WX, out = {}; G.P.x = 0; G.P.y = 160; ripe(); W.t = 0.01; const o = Math.random; W.last = 'heat'; Math.random = () => 0; run(0.1); Math.random = o;
    out.type = W.type; out.st = W.st; out.n = W.fields.length; out.crop = W.fields.every(o => !o.f.c.animal); out.arrow = !!G.wxTarget();
    ripe(); run(13); out.before = W.lost; ripe(); run(8); out.lost = W.lost; const m = G.S.money;
    G.MINI.open = true; const l = W.left; run(2); out.frozen = W.left === l; G.MINI.open = false;
    run(24); out.over = !W.type; out.pay = G.S.money - m; out.wet = W.wet > 0; out.grow = G.wxGrow(G.W.fields[0]); run(50); out.dry = G.wxGrow(G.W.fields[0]); return out; });
  console.log(JSON.stringify(s1));
  ok(s1.type === 'storm' && s1.st === 'warn' && s1.n === 3 && s1.crop && s1.arrow, 'a storm is announced for three crop fields, with an arrow');
  ok(s1.before === 0 && s1.lost >= 4 && s1.lost <= 12, 'nothing is lost during the warning; then lightning flattens crops (' + s1.lost + ')');
  ok(s1.frozen, 'it stands still while a mini-game is open');
  ok(s1.over && s1.pay === 0 && s1.wet && s1.grow === 1.5 && s1.dry === 1, 'no reward, but the wet soil grows faster for a while');
  const s2 = await g(() => {
    const G = __g, W = G.WX, out = {}; G.P.carry.length = 0; G.P.x = 0; G.P.y = 160; G.wxStart('storm'); const m = G.S.money, w = G.S.life.wx | 0; let k = 0;
    const sp = 170;   /* walking pace of a new farmer */
    for (; k < 30 * 45 && W.type; k++) { calm(); const t = G.wxTarget(); if (t) { const d = Math.hypot(t.x - G.P.x, t.y - G.P.y); if (d > 6) { G.P.x += (t.x - G.P.x) / d * sp / 30; G.P.y += (t.y - G.P.y) / d * sp / 30; } } else if (!out.t) out.t = k / 30; G.P.carry.length = 0; G.update(1 / 30); }
    out.lost = W.lost; out.over = !W.type; out.pay = G.S.money - m; out.life = (G.S.life.wx | 0) - w; out.bow = W.bow > 0; return out; });
  console.log(JSON.stringify(s2));
  ok(s2.t > 3 && s2.t < 22, 'a walking player can cover all three in time (' + (s2.t || 0).toFixed(0) + ' s)');
  ok(s2.life === (s2.lost ? 0 : 1) && (s2.lost || s2.pay > 0) && s2.bow, 'and is rewarded when nothing was lost; a rainbow follows');
  await farm();
  const h = await g(() => {
    const G = __g, W = G.WX, out = {}, ov = () => { const a = []; for (const c of G.W.procs) for (const q of c) if (q.st.built && q.heat !== undefined) a.push(q); return a; };
    const play = tend => { for (const q of ov()) { q.heat = 0.3; q.burnT = 0; } G.wxReset(); G.P.x = 0; G.P.y = 160; G.wxStart('heat'); const b0 = G.S.stats.burned | 0, m = G.S.money; let far = 0;
      for (let k = 0; k < 30 * 60 && W.type; k++) { calm(); for (const q of W.ovens) { q.st.in = 5; q.st.in2 = 5; q.st.out = 0; } G.P.carry.length = 0; const t = tend && G.wxTarget(); if (t) { const d = Math.hypot(t.x - G.P.x, t.y - G.P.y), s = Math.min(d, 240 / 30); if (d > 1) { G.P.x += (t.x - G.P.x) / d * s; G.P.y += (t.y - G.P.y) / d * s; } far++; } G.update(1 / 30); }
      return [(G.S.stats.burned | 0) - b0, Math.round(G.S.money - m)]; };
    G.P.x = 0; G.P.y = 160; run(1); out.ovens = ov().length; out.idle = play(false); out.care = play(true); G.wxReset(); G.wxStart('heat'); out.n = W.ovens.length; out.warn = G.wxHeat(W.ovens[0]); run(7); out.go = G.wxHeat(W.ovens[0]);
    const o = { t: 'bread', n: 5, kind: 'normal' }, t1 = G.orderTip(o); G.wxReset(); out.tip = t1 / G.orderTip(o); return out; });
  console.log(JSON.stringify(h));
  ok(h.n === 3 && h.warn === 1 && h.go === 3 && Math.abs(h.tip - 1.5) < 0.02, 'a heat wave: ovens heat 3× as fast, tips are 1.5×');
  ok(h.idle[0] >= 2 && h.idle[1] <= 0, 'left alone, ovens burn (' + h.idle[0] + ')');
  ok(h.care[0] === 0 && h.care[1] > 0, 'following the arrow saves all three and pays (+' + h.care[1] + ')');
  const r = await g(() => {
    const G = __g, out = {}; G.wxReset(); G.wxStart('rain'); out.g = [G.wxGrow(G.W.fields[0])]; run(36); out.end = !G.WX.type; out.t = G.WX.t;
    const seen = rg => { G.S.rg = rg; const s = new Set(); for (let i = 0; i < 80; i++) { G.WX.last = ['', 'storm', 'rain', 'heat'][i % 4]; s.add(G.wxPick()); } return [...s].sort().join(); };
    out.pick = [0, 1, 2, 3].map(seen); G.S.rg = 0; G.setSky(0.78); G.update(1 / 30); out.night = seen(0); G.setSky(0.2);
    G.wxStart('storm'); const t0 = performance.now(); G.resetRuntime && G.resetRuntime(); out.f = G.WX.type; return out; });
  console.log(JSON.stringify(r));
  ok(r.g[0] === 1.5 && r.end && r.t >= 165, 'gentle rain speeds growth, then a few quiet minutes');
  ok(r.pick[0] === 'heat,rain,storm' && !/heat|rain/.test(r.pick[1]) && !/rain/.test(r.pick[2]) && !/heat|rain/.test(r.pick[3]) && !/heat/.test(r.night), 'each region gets weather that fits; no heat wave at night');
  if (SH) {
    await farm(); await g(() => { const G = __g; G.setPaused(false); ripe(); G.P.x = -250; G.P.y = 20; G.camSnap(); G.wxStart('storm'); setInterval(calm, 50); }); await p.waitForTimeout(700); await p.screenshot({ path: SH + '/w1.png' });
    await g(() => { __g.P.x = -40; __g.P.y = 130; }); await p.waitForTimeout(2600); await g(() => { __g.WX.left = 0; ripe(); }); await p.waitForTimeout(1200); await g(() => { __g.WX.hit = 0; __g.WX.fields.reverse(); __g.P.x = 200; ripe(); }); await p.waitForTimeout(140); await p.screenshot({ path: SH + '/w2.png' });
    await g(() => { __g.WX.left = 0; }); await p.waitForTimeout(3500); await p.screenshot({ path: SH + '/w3.png' });
    await g(() => { __g.wxStart('heat'); __g.WX.left = 0; }); await p.waitForTimeout(4000); await p.screenshot({ path: SH + '/w4.png' });
  }
  ok(!errs.length, 'no page errors ' + (errs[0] || ''));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
