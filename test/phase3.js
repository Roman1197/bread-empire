/* phase 3: order kinds (rush, bulk), region modifiers, escalating mini-games */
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
    const G = __g, S = G.S, P = G.P, out = {}, dt = 1 / 30;
    /* ---- orders ---- */
    const count = () => { const c = { normal: 0, rush: 0, bulk: 0 }; for (let k = 0; k < 3000; k++) c[G.orderKind()]++; return c; };
    out.early = count();
    for (let i = 0; i < 3; i++) S.ch[i].unlocked = true;
    S.ch[0].procs[0].built = S.ch[0].procs[1].built = S.ch[1].procs[0].built = true;
    out.mid = count();
    for (let i = 0; i < G.CHAINS.length; i++) S.ch[i].unlocked = true; S.rg = 3;
    out.late = count(); S.rg = 0;
    for (let i = 3; i < G.CHAINS.length; i++) S.ch[i].unlocked = false;
    G.W.orders.length = 0;
    const on = G.newOrder('normal'), or = G.newOrder('rush');
    out.patRatio = +((or.patMax / (75 + or.n * 2.5)) / (on.patMax / (75 + on.n * 2.5))).toFixed(2);
    or.t = on.t; or.n = on.n;
    out.tipRatio = +(G.orderTip(or) / G.orderTip(on)).toFixed(2);
    /* a rush order that runs out costs a small fine */
    S.money = 100000; or.st = 'wait'; or.pat = 0.001; G.update(dt);
    out.fine = 100000 - S.money; out.fineOk = out.fine > 0 && out.fine <= 1000;
    /* bulk: two goods, done only when both are delivered */
    G.W.orders.length = 0;
    const ob = G.newOrder('bulk'); ob.st = 'wait';
    out.bulkTwo = !!ob.t2 && ob.t2 !== ob.t && ob.n2 > 0;
    out.findsBoth = G.orderFor(ob.t) === ob && G.orderFor(ob.t2) === ob;
    const m0 = S.money;
    for (let k = 0; k < ob.n; k++) G.orderFor(ob.t) && (ob.got++);
    out.notDoneHalf = !G.orderDone(ob);
    ob.got = ob.n - 1; ob.got2 = ob.n2;
    S.money = 0; const tip = G.orderTip(ob);
    out.bulkTipVsNormal = +(tip / Math.max(1, G.orderTip({ t: ob.t, n: ob.n, kind: 'normal' }) + G.orderTip({ t: ob.t2, n: ob.n2, kind: 'normal' }) - 0)).toFixed(2);
    /* ---- regions ---- */
    const wheat = G.W.fields[0], hens = G.W.fields.find(f => f.c.animal === 'hen');
    const reg = {};
    for (let rg = 0; rg < 4; rg++) {
      S.rg = rg; const id = G.regionNow().id;
      let pathPt = null; for (let x = -800; x < 800 && !pathPt; x += 7) for (let y = -300; y < 300; y += 7) { const s = G.surfaceAt(x, y).id; if (s === 'path' || s === 'wet') { pathPt = s; break; } }
      reg[id] = { plant: G.regionGrow(wheat), animal: G.regionGrow(hens), heat: G.regionMod('heat'), price: +G.priceMult().toPrecision(4), tip: G.regionMod('tip'), pat: G.regionMod('pat'), path: pathPt, text: G.regionModText() };
    }
    S.rg = 0; out.reg = reg;
    /* growth really follows the region: the same field, the same time */
    const grow = rg => { S.rg = rg; const tl = wheat.tiles.find(t => t.active); tl.g = 0; for (let k = 0; k < 30; k++) G.update(dt); const v = tl.g; return v; };
    out.growMeadow = grow(0); out.growSnow = grow(1); out.growRain = grow(3); S.rg = 0;
    return out;
  });
  console.log(JSON.stringify(r));
  ok(r.early.rush === 0 && r.early.bulk === 0, 'the first field only gets plain orders');
  ok(r.mid.rush > 0 && r.mid.bulk > 0, 'rush and bulk orders appear once the farm grows (' + JSON.stringify(r.mid) + ')');
  ok(r.late.rush > r.mid.rush && r.late.bulk > r.mid.bulk && r.late.normal > 1000, 'they get more common with districts and regions, plain orders stay the majority (' + JSON.stringify(r.late) + ')');
  ok(r.tipRatio === 2 && r.patRatio === 0.5, 'a rush order pays double with half the patience');
  ok(r.fineOk, 'a missed rush order costs a small fine (' + r.fine + ' of 100000)');
  ok(r.bulkTwo && r.findsBoth, 'a bulk order asks for two different goods');
  ok(r.notDoneHalf, 'a bulk order is not done with only one of them');
  ok(r.bulkTipVsNormal > 1.4, 'a bulk order pays more than the two goods separately (×' + r.bulkTipVsNormal + ')');
  const R = r.reg;
  ok(R.meadow.plant === 1 && R.meadow.heat === 1 && /Без/.test(R.meadow.text), 'the summer meadow is the plain baseline');
  ok(R.snow.plant < 1 && R.snow.heat < 1 && R.snow.tip > 1, 'winter: crops grow slower, ovens cool, tips are better');
  ok(R.desert.plant < 1 && R.desert.heat > 1 && R.desert.price > R.meadow.price, 'desert: dry fields, hot ovens, better prices');
  ok(R.rain.plant > 1 && R.rain.pat < 1 && R.rain.path === 'wet', 'rain: crops grow faster, customers hurry, paths are slippery');
  ok(r.growSnow < r.growMeadow && r.growRain > r.growMeadow, 'growth really follows the region (' + [r.growSnow, r.growMeadow, r.growRain].map(v => v.toFixed(3)).join(' < ') + ')');
  ok(Object.values(R).every(x => x.text.length > 3), 'every region describes its effects');
  /* the mini-games' own escalation is checked in crafts.js */
  /* menu shows the region line; a rush order bubble draws */
  await g(() => { const G = __g; G.S.rg = 1; G.setPaused(false); });
  await p.click('#bMenu', { force: true }).catch(() => {}); await p.waitForTimeout(300);
  const menu = await p.textContent('#mbox').catch(() => '');
  ok(/Зимняя ферма/.test(menu) && /Чаевые/.test(menu), 'the menu shows the region and its effects');
  await p.keyboard.press('Escape').catch(() => {}); await g(() => { const m = document.getElementById('modal'); if (m) m.classList.remove('on'); });
  await g(() => { const G = __g; G.W.orders.length = 0; const a = G.newOrder('rush'), b2 = G.newOrder('bulk'); for (const o of [a, b2]) if (o) { o.st = 'wait'; const sp = [[-104, 40], [104, 40], [-164, 74]][o.spot]; o.x = sp[0]; o.y = sp[1]; o.pat = o.patMax * 0.2; } G.P.x = 0; G.P.y = 120; for (let k = 0; k < 10; k++) G.update(1 / 30); G.render(); });
  await p.waitForTimeout(250); await p.screenshot({ path: '/tmp/phase3_orders.png' });
  ok(!errs.length, 'no errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS');
})();
