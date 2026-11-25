/* vehicles: tractor for the hero, carts for couriers/porters */
const { chromium } = require('playwright');
let fails = 0;
const check = (ok, name, info) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + info : '')); };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(400);
  await p.click('#bPlay', { force: true }); await p.waitForTimeout(300);
  const r = await p.evaluate(() => {
    const g = __g, S = g.S; g.setPaused(true); S.daily.last = g.dayKey();
    const vis0 = g.upgVisible(g.UPGM.tractor);
    S.ch[1].unlocked = true; S.ch[2].unlocked = true;
    const vis1 = g.upgVisible(g.UPGM.tractor) && g.upgVisible(g.UPGM.carts);
    const a = { sp: g.pSpeed(), cap: g.pCap(), cs: g.cSpeed(), cc: g.cCap(), ws: g.wSpeed(), wc: g.wCap() };
    S.money = 1e7; const ok1 = g.buyUpg('tractor', false), ok2 = g.buyUpg('carts', false), again = g.buyUpg('tractor', false);
    const b2 = { sp: g.pSpeed(), cap: g.pCap(), cs: g.cSpeed(), cc: g.cCap(), ws: g.wSpeed(), wc: g.wCap() };
    return { vis0, vis1, ok1, ok2, again, a, b: b2, cost: [g.upgCost('tractor'), g.upgCost('carts')] };
  });
  check(!r.vis0 && r.vis1, '1 tractor and carts appear once the berry/pumpkin districts open', JSON.stringify({ v0: r.vis0, v1: r.vis1 }));
  check(r.ok1 && r.ok2 && !r.again, '2 one-time purchases', JSON.stringify({ ok1: r.ok1, ok2: r.ok2, again: r.again }));
  check(Math.abs(r.b.sp / r.a.sp - 1.35) < 0.01 && r.b.cap === Math.round(r.a.cap * 1.5), '3 tractor: hero 35% faster, 1.5× backpack', JSON.stringify([r.a.sp, r.b.sp, r.a.cap, r.b.cap]));
  check(Math.abs(r.b.cs / r.a.cs - 1.5) < 0.01 && r.b.cc === Math.round(r.a.cc * 1.5) && r.b.ws === r.a.ws && r.b.wc === r.a.wc, '4 carts: couriers/porters faster and bigger, others unchanged', JSON.stringify([r.a.cs, r.b.cs, r.a.cc, r.b.cc]));
  // carts work in play: a porter moves more bread per trip
  const r5 = await p.evaluate(() => {
    const g = __g, S = g.S;
    S.ch[0].procs[0].built = true; S.ch[0].procs[1].built = true;
    while ((S.upg.hc2_0 | 0) < 1) g.buyUpg('hc2_0', true);
    g.W.procs[0][1].st.out = 60;
    const w = g.W.workers.find(x => x.role === 'c2' && x.ch === 0);
    let most = 0; g.P.x = -300; g.P.y = 120; g.P.vx = 100;
    for (let i = 0; i < 30 * 12; i++) { g.update(1 / 30); most = Math.max(most, w.carry.length); }
    return { most, cap: g.cCap() };
  });
  check(r5.most === r5.cap, '5 porter loads a full cart', JSON.stringify(r5));
  await p.evaluate(() => { const g = __g, P = g.P; P.x = -120; P.y = -110; P.vx = 120; P.vy = 0; g.inp.x = 1; for (let i = 0; i < 20; i++) g.update(1 / 30); g.inp.x = 0; P.vx = 120; g.render(); document.querySelectorAll('.toast').forEach(t => t.remove()); });
  await p.waitForTimeout(200);
  await p.screenshot({ path: '/tmp/shots/veh.png' });
  check(errs.length === 0, '6 no page errors', errs.join('\n'));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
