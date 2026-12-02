/* phase 2: carry weight and stamina, workshop heat and burning, second-ingredient shortages */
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
  await g(() => { const G = __g; G.S.daily.last = G.dayKey(); G.achAllDone(); G.setPaused(true); G.S.intro = true; });
  const r = await g(() => {
    const G = __g, P = G.P, S = G.S, out = {}, dt = 1 / 30;
    const fill = (t, n) => { P.carry.length = 0; for (let k = 0; k < n; k++) P.carry.push({ t, a: 1 }); };
    const topSpeed = () => { P.x = -1300; P.y = -1150; P.vx = P.vy = 0; G.inp.x = 1; G.inp.y = 0; let mx = 0; for (let k = 0; k < 40; k++) { P.x = -1300; P.y = -1150; G.update(dt); mx = Math.max(mx, Math.hypot(P.vx, P.vy)); } G.inp.x = 0; return mx; };
    /* weight: none on the first field, then it counts */
    P.stam = 1; fill('flour', G.pCap()); out.firstFree = G.loadHeavy(P) === 0;
    S.ch[1].unlocked = true;
    out.wFlour = G.itemW('flour'); out.wWheat = G.itemW('wheat');
    P.stam = 1; fill('wheat', G.pCap()); out.vLight = Math.round(topSpeed());
    P.stam = 1; fill('flour', G.pCap()); out.vFlour = Math.round(topSpeed()); P.stam = 1; fill('milk', G.pCap()); out.vHeavy = Math.round(topSpeed()); out.heavy = +G.loadHeavy(P).toFixed(2);
    S.upg.stam = 10; P.stam = 1; out.vHeavyStam = Math.round(topSpeed()); S.upg.stam = 0;
    S.upg.tractor = 1; P.stam = 1; out.vTractorMult = G.loadSpeedMult(); S.upg.tractor = 0;
    /* stamina drains while hauling heavy and comes back at rest */
    P.stam = 1; fill('milk', G.pCap()); P.x = -1300; P.y = -1150; G.inp.x = 1;
    for (let k = 0; k < 900; k++) { if (P.x > 1200) P.x = -1300; G.update(dt); }
    out.stamAfter = +P.stam.toFixed(2); out.tiredMult = +G.loadSpeedMult().toFixed(2);
    G.inp.x = 0; for (let k = 0; k < 300; k++) G.update(dt); out.stamRest = +P.stam.toFixed(2);
    P.carry.length = 0;
    /* heat: a running oven left alone overheats and burns; standing in its zone cools it */
    const pr = G.allProcs().find(q => q.style === 'house' && q.ch === 0);   /* the bakery */
    pr.st.built = true; S.ch[0].unlocked = true; pr.st.in = 60; pr.st.out = 10; pr.heat = 0; out.style = pr.style;
    P.x = 1300; P.y = 1100;
    const b0 = S.stats.burned | 0; let maxHeat = 0, stalled = false;
    for (let k = 0; k < 30 * 150; k++) { pr.st.in = 60; if (pr.st.out > 50) pr.st.out = 10; G.update(dt); maxHeat = Math.max(maxHeat, pr.heat); if (pr.burnT > 0) stalled = true; }
    out.burned = (S.stats.burned | 0) - b0; out.maxHeat = +maxHeat.toFixed(2); out.stalled = stalled;
    pr.heat = 0.9; pr.burnT = 0; P.x = pr.zx; P.y = pr.zy; P.carry.length = 0; for (let k = 0; k < 60; k++) G.update(dt); out.heatTended = +pr.heat.toFixed(2);
    /* a manager keeps it steady */
    S.upg['mg0'] = 1; P.x = 1300; P.y = 1100; pr.heat = 0; const b1 = S.stats.burned | 0; let mh = 0;
    for (let k = 0; k < 30 * 100; k++) { pr.st.in = 60; if (pr.st.out > 50) pr.st.out = 10; G.update(dt); mh = Math.max(mh, pr.heat); }
    out.mgrBurned = (S.stats.burned | 0) - b1; out.mgrMaxHeat = +mh.toFixed(2); S.upg['mg0'] = 0;
    /* the mini-game tends it */
    S.mg = {}; G.openMini(pr); pr.heat = 0.8; G.MINI.st.total = 5;
    try { G.miniFinish(); } catch (e) { out.miniErr = e.message; } G.miniClose(); out.heatAfterMini = pr.heat;
    /* shortage: the sandwich shop waits for bread, shows it, then the market delivers a batch */
    const hens = G.CHAINS.findIndex(c => c.id === 'hens'); S.ch[hens].unlocked = true;
    const sw = G.W.procs[hens][1]; sw.st.built = true; sw.st.in = 20; sw.st.in2 = 0; sw.st.out = 0; sw.waitT = 0;
    const bakery = G.W.procs[0][1]; bakery.st.built = false;   /* the bread workshop is not built: help comes sooner */
    S.money = 1e12; const m0 = S.money;
    for (let k = 0; k < 30 * 5; k++) G.update(dt);
    out.shortFlag = !!sw.short;
    for (let k = 0; k < 30 * 10; k++) G.update(dt);
    out.in2After = sw.st.in2; out.made = sw.st.out; out.paid = Math.round(m0 - S.money) > 0;
    /* no money: no purchase, no crash */
    sw.st.in2 = 0; sw.waitT = 0; S.money = 0; for (let k = 0; k < 30 * 15; k++) G.update(dt);
    out.boughtBroke = sw.st.in2;
    out.stamUpg = !!G.UPGM.stam;
    S.money = 1e12; sw.st.in2 = 0; sw.waitT = 10; sw.short = true;
    return out;
  });
  console.log(JSON.stringify(r));
  ok(r.wFlour > 1 && r.wWheat === 1, 'flour is heavier than wheat');
  ok(r.firstFree, 'no weight while the farm is just the first field');
  ok(r.vFlour < r.vLight && r.vFlour > r.vLight * 0.9, 'a pack of flour slows only a little (' + r.vFlour + ')');
  ok(r.vHeavy < r.vLight * 0.9 && r.vHeavy > r.vLight * 0.75, 'a full backpack of milk churns slows the player more (' + r.vHeavy + ' vs ' + r.vLight + ')');
  ok(r.vHeavyStam > r.vHeavy, 'the Stamina upgrade softens it (' + r.vHeavyStam + ')');
  ok(r.vTractorMult === 1, 'the tractor carries the weight');
  ok(r.stamAfter < 0.5, 'stamina drains while hauling heavy goods (' + r.stamAfter + ')');
  ok(r.stamRest > r.stamAfter + 0.3, 'and comes back at rest (' + r.stamRest + ')');
  ok(r.burned >= 1 && r.stalled, 'an oven left alone overheats and burns (' + r.burned + ' time(s))');
  ok(r.heatTended < 0.5, 'standing at the workshop cools it (' + r.heatTended + ')');
  ok(r.mgrBurned === 0 && r.mgrMaxHeat <= 0.6, 'a manager keeps it steady (max heat ' + r.mgrMaxHeat + ')');
  ok(r.heatAfterMini === 0 && !r.miniErr, 'playing the mini-game tends the workshop');
  ok(r.shortFlag, 'the sandwich shop shows that bread is missing');
  ok(r.in2After > 0 && r.paid, 'the market delivers bread when the bakery is missing (' + r.in2After + ' left, ' + r.made + ' made)');
  ok(r.boughtBroke === 0, 'nothing is bought without money');
  ok(r.stamUpg, 'the Stamina upgrade exists');
  /* how it looks */
  await g(() => { const G = __g, P = G.P; const pr = G.W.procs[0][1]; pr.st.built = true; pr.heat = 0.85; P.x = pr.zx - 140; P.y = pr.zy + 40; P.stam = 0.3; P.carry.length = 0; for (let k = 0; k < 12; k++) P.carry.push({ t: 'flour', a: 1 }); G.setPaused(false); for (let k = 0; k < 20; k++) G.update(1 / 30); G.render(); });
  await p.waitForTimeout(250); await p.screenshot({ path: '/tmp/load_bakery.png' });
  await g(() => { const G = __g, P = G.P; const hens = G.CHAINS.findIndex(c => c.id === 'hens'); const sw = G.W.procs[hens][1]; P.x = sw.zx; P.y = sw.zy + 120; for (let k = 0; k < 20; k++) G.update(1 / 30); G.render(); });
  await p.waitForTimeout(250); await p.screenshot({ path: '/tmp/load_short.png' });
  ok(!errs.length, 'no errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS');
})();
