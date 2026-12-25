/* baby animals: birth, care, growing up, saves */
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
  await g(() => { window.calm = () => { const G = __g; G.PEST.crowT = 1e9; G.PEST.foxNight = true; G.PEST.foxT = -1; G.TREAS.t = 1e9; G.ORD.t = 1e9; G.WX.t = 1e9; for (const q of G.W.pads) q.visible = () => false; }; window.run = s => { for (let k = 0; k < s * 30; k++) { calm(); __g.update(1 / 30); } }; });
  const farm = n => g(n => { const G = __g, sv = G.newState(); for (let i = 0; i <= n; i++) { sv.ch[i].unlocked = true; sv.ch[i].procs[0].built = true; sv.ch[i].procs[1].built = true; }
    sv.money = 1000; sv.daily.last = G.dayKey(); sv.goal = 99; sv.dogMet = 1; sv.lv = 9; sv.stats.harvested = 50; G.INTRO.off = true; G.loadSave(sv); G.achAllDone(); G.setPaused(true); G.setSky(0.2); }, n);
  const pens = await g(() => __g.CHAINS.map((c, i) => c.animal ? i + ':' + c.animal : '').filter(Boolean));
  await farm(3);
  ok(await g(() => { __g.BABY.t = 0; run(3); return !Object.keys(__g.S.baby).length; }), 'no babies without an animal pen');
  await farm(11);
  const r = await g(() => { const G = __g, out = {}; G.P.x = 0; G.P.y = 160; G.BABY.t = 0; run(0.1); out.ids = Object.keys(G.S.baby); const ch = out.ids[0], a = G.babyLive(ch), f = G.W.fields[ch]; out.kind = G.CHAINS[ch].animal;
    out.quiet = G.babyTarget(); out.out = 0; out.jump = 0; let px = a.x, py = a.y; for (let k = 0; k < 30 * 90; k++) { calm(); G.BABY.t = 99; G.update(1 / 30); if (a.x < f.x0 || a.x > f.x1 || a.y < f.y0 || a.y > f.y1) out.out++; out.jump = Math.max(out.jump, Math.hypot(a.x - px, a.y - py)); px = a.x; py = a.y; }
    out.still = G.S.baby[ch].c; out.w = G.S.baby[ch].w; const mom = a.mom; out.mom = Math.hypot(mom.x - a.x, mom.y - a.y);
    const m0 = G.S.money, base = G.herdMult(ch); out.steps = []; let t = 0;
    while (G.S.baby[ch] && t < 30 * 600) { calm(); G.BABY.t = 99; G.P.carry.length = 0; const q = G.babyLive(ch); G.P.x = q.x + 34; G.P.y = q.y; G.P.vx = G.P.vy = 0; const c0 = G.S.baby[ch].c; G.update(1 / 30); t++; const c1 = G.S.baby[ch] ? G.S.baby[ch].c : 4; if (c1 !== c0) out.steps.push(Math.round(t / 30)); }
    out.raised = G.raised(ch); out.mult = G.herdMult(ch) / base; out.pay = G.S.money - m0; out.life = G.S.life.baby; return out; });
  console.log(pens.join(' '), JSON.stringify(r));
  ok(r.ids.length === 1 && r.kind !== 'fish' && !r.quiet, 'a baby is born in an open pen');
  ok(r.out === 0 && r.jump < 4 && r.mom < 90, 'it stays in the pen, moves smoothly and keeps near its mother');
  ok(r.still === 0 && r.w === 0, 'left alone it only waits');
  ok(r.steps.length === 4 && r.steps[1] - r.steps[0] >= 45, 'four visits, about a minute apart (' + r.steps.join(', ') + ' s)');
  ok(r.raised === 1 && Math.abs(r.mult - 1.02) < 1e-9 && r.pay > 0 && r.life === 1, 'then it is grown: coins and +2% for the pen');
  const q = await g(() => { const G = __g, out = {}, ch = +Object.keys(G.S.raised)[0]; G.S.raised[ch] = 30; out.cap = G.herdMult(ch); for (let i = 0; i < 12; i++) G.babyBorn(); out.pens = Object.keys(G.S.baby).map(k => G.CHAINS[k].animal).sort().join(); out.more = G.babyBorn();
    out.names = Object.values(G.S.baby).every(b => G.babyName(b).length > 1); const k = Object.keys(G.S.baby)[0], a = G.babyLive(k), w = G.S.baby[k].w; out.tap = G.babyTap(a.x, a.y - 10); out.tapw = G.S.baby[k].w === w && G.S.baby[k].c === 0;
    G.S.baby[k].w = 0; G.P.x = a.x + 20; G.P.y = a.y; G.MINI.open = true; for (let i = 0; i < 60; i++) G.updateBabies(1 / 30); out.mini = G.S.baby[k].c; G.MINI.open = false; G.render();
    G.S.runEarned = 1e15; G.doPrestige(); G.setPaused(true); G.update(1 / 30); G.render(); out.kept = [Object.keys(G.S.baby).length, G.S.raised[ch]];
    const s = JSON.parse(JSON.stringify(G.newState())); s.baby = { 0: { n: 1, c: 1, w: 3 }, 6: { n: 'x', c: 99, w: -5 }, 7: null, zz: {} }; s.raised = { 6: 4, 0: 3, 9: 'q' }; G.loadSave(s); out.clean = JSON.stringify([G.S.baby, G.S.raised]);
    const o = JSON.parse(JSON.stringify(G.newState())); delete o.baby; delete o.raised; G.loadSave(o); G.update(1 / 30); out.old = Object.keys(G.S.baby).length; return out; });
  console.log(JSON.stringify(q));
  ok(q.cap === 1.2, 'the bonus stops at 10 raised per pen'); ok(q.pens === 'cow,hen,horse,pig,sheep' && !q.more, 'one baby per pen, none for the fish');
  ok(q.tap && q.tapw && q.names, 'a tap cuddles it and shows its name, no more'); ok(q.mini === 0, 'they wait while a mini-game is open');
  ok(q.kept[0] === 5 && q.kept[1] === 30, 'babies and raised ones are kept on a new farm'); ok(q.old === 0 && !/NaN|null/.test(q.clean) && q.clean.startsWith('[{"6":{"n":0,"c":3,"w":0}}'), 'broken and older saves load cleanly');
  if (SH) for (const [i, ch] of pens.filter(x => !x.includes('fish')).map(x => +x.split(':')[0]).entries()) {
    if (!i) { await farm(11); await g(() => { __g.S.raised = { 6: 3, 7: 5, 5: 2, 8: 1, 10: 4, 11: 6 }; __g.setPaused(false); setInterval(() => { calm(); __g.P.carry.length = 0; }, 50); }); }
    await g(ch => { const G = __g; if (!G.S.baby[ch]) G.babyBorn(ch); G.S.baby[ch].c = [0, 1, 2, 1, 3][ch % 5]; G.S.baby[ch].w = 0; const a = G.babyLive(ch); G.P.x = a.x - 60; G.P.y = a.y + 24; G.camSnap(); }, ch); await p.waitForTimeout(900); await p.screenshot({ path: SH + '/b' + i + '.png', clip: { x: 0, y: 170, width: 390, height: 500 } });
  }
  ok(!errs.length, 'no page errors ' + (errs[0] || ''));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
