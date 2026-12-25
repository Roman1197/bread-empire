/* the rush, the dog and his treasure, golden finds, outfits */
const { chromium } = require('playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__g && document.getElementById('bPlay'));
  await p.click('#bPlay', { force: true }); await p.waitForTimeout(300);
  const g = (f, a) => p.evaluate(f, a);
  const farm = () => g(() => {
    const G = __g, sv = G.newState();
    for (let i = 0; i <= 6; i++) { sv.ch[i].unlocked = true; sv.ch[i].procs[0].built = true; sv.ch[i].procs[1].built = true; }
    sv.money = 1000; sv.intro = true; sv.stats.harvested = 150; sv.daily.last = G.dayKey(); sv.goal = 20;
    G.INTRO.off = true; G.loadSave(sv); G.achAllDone(); G.setPaused(true); G.setSky(0.2); G.PEST.crowT = 1e9;
  });

  /* new farm: no dog, empty meter */
  const nw = await g(() => { const G = __g; G.setPaused(true); G.S.daily.last = G.dayKey(); for (let k = 0; k < 60; k++) G.update(1 / 30); return { dog: G.DOG.on, v: G.RUSH.v, tr: G.TREAS.on, alb: G.albCount() }; });
  ok(!nw.dog && !nw.tr && nw.v === 0 && nw.alb === 0, 'a brand-new farm has no dog, no treasure and an empty meter');

  await farm();
  /* rush: charged by hand only */
  const ru = await g(() => {
    const G = __g, P = G.P, f = G.W.fields[0], out = {};
    G.S.life.rush = 1; G.S.alb = { wheat: 1 }; G.setRandom = Math.random; Math.random = () => 0.999;   /* no finds in the sums */
    P.x = f.x1 - 50; P.y = f.cy; for (let k = 0; k < 90; k++) G.update(1 / 30);
    out.cut = P.carry.length; out.v1 = G.RUSH.v;
    out.refuse = G.rushStart();
    const sell = () => { P.x = G.W.market.zx; P.y = G.W.market.zy; P.carry = Array.from({ length: 10 }, () => ({ t: 'bread', a: 1 })); G.FAIR.left = 0; G.W.orders.length = 0; G.ORD.t = 1e9; const m = G.S.money; for (let k = 0; k < 45; k++) G.update(1 / 30); return G.S.money - m; };
    const plain = sell(); G.rushAdd(2); out.ready = G.RUSH.ready; out.on = G.rushStart();
    const dbl = sell(); out.ratio = dbl / plain; out.earned = G.RUSH.earned / plain;
    G.RUSH.idle = 0; for (let k = 0; k < 30 * 13; k++) G.update(1 / 30);
    out.over = !G.RUSH.on && G.RUSH.v < 0.2; out.count = G.S.life.rush;
    /* workers do not charge it */
    G.RUSH.v = 0.5; P.x = 0; P.y = 700; P.carry.length = 0; G.S.upg.hh0 = 3; G.syncWorkers(false); for (let k = 0; k < 30 * 20; k++) G.update(1 / 30);
    out.work = G.RUSH.v; out.sold = G.S.stats.harvested;
    /* idle: it cools, but a full one waits */
    G.RUSH.idle = 100; for (let k = 0; k < 150; k++) G.update(1 / 30); out.cool = G.RUSH.v;
    G.rushAdd(2); G.RUSH.idle = 100; for (let k = 0; k < 150; k++) G.update(1 / 30); out.keep = G.RUSH.v;
    Math.random = G.setRandom || Math.random;
    return out;
  });
  console.log(JSON.stringify(ru));
  ok(ru.cut >= 3 && Math.abs(ru.v1 - ru.cut * 0.0055) < 1e-6, 'cutting by hand charges the meter');
  ok(ru.refuse === false && ru.ready && ru.on, 'it starts only when full');
  ok(Math.abs(ru.ratio - 2) < 0.05 && Math.abs(ru.earned - 1) < 0.05, 'sales by hand pay double in a rush (×' + ru.ratio.toFixed(2) + ')');
  ok(ru.over && ru.count === 2, 'it ends after 12 seconds and is counted');
  ok(ru.work <= 0.5, 'workers do not charge it');
  ok(ru.cool < ru.work && ru.keep === 1, 'it cools when idle; a full one waits for the player');

  await farm();
  /* dog */
  const dg = await g(() => {
    const G = __g, P = G.P, D = G.DOG, out = {};
    G.TREAS.t = 1e9; G.update(1 / 30); out.on = D.on; out.met = G.S.dogMet;
    P.x = 0; P.y = 700; for (let k = 0; k < 30 * 9; k++) { G.ORD.t = 1e9; G.update(1 / 30); }
    out.near = Math.hypot(D.x - P.x, D.y - P.y); out.sit = D.st;
    out.inWall = 0;
    for (let n = 0; n < 24; n++) { const a = n * 2.4; P.x = Math.cos(a) * 600; P.y = Math.sin(a) * 600; for (let k = 0; k < 45; k++) { G.update(1 / 30); for (const r of G.OBST) if (D.x > r.x0 && D.x < r.x1 && D.y > r.y0 && D.y < r.y1) out.inWall++; } }
    /* he holds the fox up */
    const f = G.W.fields[6], race = dog => {
      G.pestsReset(); G.setSky(0.78); G.PEST.foxNight = true; G.PEST.foxT = -1; P.x = f.cx + 100; P.y = f.cy + 480; for (const t of f.tiles) if (t.active) t.g = 1;
      if (dog) { D.x = P.x; D.y = P.y; } G.spawnFox(6); let k = 0; for (; k < 30 * 60 && G.PEST.fox.on && G.PEST.fox.st !== 'flee'; k++) { if (!dog) D.on = true, D.x = 1400, D.y = 1200, D.st = 'sit'; G.update(1 / 30); } return k / 30; };
    out.alone = race(false); out.held = race(true); G.setSky(0.2); G.pestsReset(); G.PEST.crowT = 1e9;
    G.RUSH.v = 0; G.RUSH.ready = false; G.dogPet(); out.pet = G.RUSH.v; G.dogPet(); out.pet2 = G.RUSH.v;
    return out;
  });
  console.log(JSON.stringify(dg));
  ok(dg.on && dg.met === 1, 'the dog moves in after the mill, once some work is done');
  ok(dg.near < 90 && dg.sit === 'sit', 'he follows the player and sits down beside him');
  ok(dg.inWall === 0, 'he never walks through a building');
  ok(dg.held > dg.alone + 4, 'he holds the fox up (' + dg.alone.toFixed(0) + ' s → ' + dg.held.toFixed(0) + ' s)');
  ok(dg.pet > 0 && dg.pet2 === dg.pet, 'petting him charges the rush a little, once a minute');

  /* treasure */
  const tr = await g(() => {
    const G = __g, P = G.P, T = G.TREAS, out = { bad: 0, n: 0 };
    for (let n = 0; n < 60; n++) { T.on = false; P.x = Math.cos(n) * 500; P.y = Math.sin(n) * 500; if (!G.treasSpawn()) continue; out.n++; for (const r of G.OBST) if (T.x > r.x0 - 10 && T.x < r.x1 + 10 && T.y > r.y0 - 10 && T.y < r.y1 + 10) out.bad++; }
    G.ALB_ITEMS.forEach(t => { G.S.alb[t] = 1; });
    P.carry.length = 0; const m = G.S.money, d = G.S.life.dig | 0; P.x = T.x; P.y = T.y; P.vx = P.vy = 0; for (let k = 0; k < 15; k++) G.update(1 / 30); out.early = T.on; for (let k = 0; k < 30; k++) G.update(1 / 30);
    out.paid = G.S.money - m; out.dug = (G.S.life.dig | 0) - d; out.off = !T.on;
    P.x = 0; P.y = 160; while (!G.treasSpawn()); const again = T.on; for (let k = 0; k < 30 * 80; k++) { P.x = -T.x; P.y = -T.y; G.update(1 / 30); if (!T.on) break; } out.gone = again && !T.on;
    return out;
  });
  console.log(JSON.stringify(tr));
  ok(tr.n >= 45 && tr.bad === 0, 'treasure is buried in the open, never under a building');
  ok(tr.early && tr.off && tr.paid >= 60 && tr.dug === 1, 'standing on it for a second digs it up (+' + tr.paid + ')');
  ok(tr.gone, 'nobody came: it is gone after a while');

  await farm();
  /* golden finds */
  const al = await g(() => {
    const G = __g, out = {}, base = G.priceMult();
    for (let i = 0; i < 260; i++) G.goldRoll('wheat'); out.first = G.albCount();
    out.mult = G.priceMult() / base;
    const e0 = G.S.gbuy; G.goldFind('flour'); G.goldFind('bread'); out.ears = G.S.gbuy - e0; out.n = G.albCount();
    const m = G.S.money; G.goldFind('bread'); out.dup = G.S.money - m; out.n2 = G.albCount(); out.x2 = G.S.alb.bread;
    let k = 0; while (G.albCount() < 36 && k < 400000) { for (const t of G.ALB_ITEMS) { G.goldRoll(t); k++; } } out.all = G.albCount(); out.rolls = Math.round(k / 33);
    G.goldRoll('sufgan'); out.suf = 'sufgan' in G.S.alb;
    return out;
  });
  console.log(JSON.stringify(al));
  ok(al.first === 1 && Math.abs(al.mult - 1.01) < 1e-9, 'the first golden find comes within 260 goods and adds 1%');
  ok(al.ears === 3 && al.n === 3, 'a full page pays 3 golden ears, once');
  ok(al.dup > 0 && al.n2 === 3 && al.x2 === 2, 'finding one again pays coins');
  ok(al.all === 36 && al.rolls > 60 && al.rolls < 1200 && !al.suf, 'all 36 can be found (about ' + al.rolls + ' goods each)');

  /* outfits, screens, new farm, broken saves */
  const ft = await g(() => {
    const G = __g, out = {}; G.update(1 / 30); G.S.lv = 5; for (let i = 0; i < 12; i++) G.fitCheck(); out.got = G.FITS.filter(f => G.fitGot(f.id)).map(f => f.id).join();
    G.fitWear('king'); out.locked = G.S.fit; G.fitWear('baker'); out.worn = G.S.fit; out.hat = G.heroLook().hat;
    out.cards = document.querySelectorAll('.fitc').length; G.openAlbum('gold'); out.icons = document.querySelectorAll('.albi img').length;
    document.querySelector('#modal').classList.remove('on');
    for (const f of G.FITS) { G.S.fitGot[f.id] = 1; G.S.fit = f.id; G.render(); }
    G.S.fit = 'baker'; G.S.runEarned = 1e15; G.doPrestige(); out.kept = [G.albCount(), G.S.fit, G.S.dogMet];
    const s = JSON.parse(JSON.stringify(G.S)); s.alb = { wheat: 2, junk: 4, bread: -1, flour: 'x' }; s.fit = 'nope'; s.fitGot = []; s.albMiss = 'q'; G.loadSave(s);
    out.clean = JSON.stringify([G.S.alb, G.S.fit, G.S.albMiss]);
    const o = JSON.parse(JSON.stringify(G.newState())); ['alb', 'albMiss', 'fit', 'fitGot', 'dogMet'].forEach(k => delete o[k]); G.loadSave(o); out.old = G.S.fit + G.albCount();
    return out;
  });
  console.log(JSON.stringify(ft));
  ok(ft.got === 'farmer,baker,gold', 'outfits unlock from what was achieved');
  ok(ft.locked === 'farmer' && ft.worn === 'baker' && ft.hat === 'chef', 'a locked outfit cannot be worn, an unlocked one can');
  ok(ft.cards === 10 && ft.icons === 36, 'the book shows 36 finds and 10 outfits');
  ok(ft.kept[0] === 36 && ft.kept[1] === 'baker' && ft.kept[2] === 1, 'book, outfit and dog move to a new farm');
  ok(ft.clean === '[{"wheat":2},"farmer",0]' && ft.old === 'farmer0', 'broken and older saves load cleanly');

  /* the real button */
  await farm(); await g(() => { __g.S.life.rush = 1; __g.rushAdd(2); }); await p.waitForTimeout(500);
  await p.click('#bRush', { force: true }); await p.waitForTimeout(300);
  ok(await g(() => __g.RUSH.on && document.body.classList.contains('rushing')), 'the lightning button starts a rush');
  ok(!errs.length, 'no page errors ' + (errs[0] || ''));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
