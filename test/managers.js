/* managers: fill their district's orders, make goods when the workshop is idle, cost coins or come with the premium pack */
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
  await p.goto('file:///home/claude/game/index.html?debug&shopdemo', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(400);
  await p.click('#bPlay', { force: true });
  await p.waitForTimeout(300);
  await p.evaluate(() => {
    const g = __g, S = g.S; g.setPaused(true);
    S.ch[0].procs[0].built = true; S.ch[0].procs[1].built = true; S.ch[1].unlocked = true;
    g.W.trees = g.W.trees.filter(t => t.ch !== 1);
    g.ORD.t = 9999; g.FAIR.t = 9999; g.P.x = 0; g.P.y = 560;
  });
  const order = (t, n) => p.evaluate(({ t, n }) => { const g = __g; g.W.orders.length = 0; const o = g.newOrder(); o.t = t; o.n = n; o.got = 0; o.t2 = null; o.kind = 'normal'; /* bulk orders are the player's job */ o.pat = o.patMax = 400; for (let i = 0; i < 30 * 5; i++) g.update(1 / 30); return o.st; }, { t, n });
  const run = (sec) => p.evaluate(sec => { const g = __g, o = g.W.orders[0]; for (let i = 0; i < 30 * sec && o.st === 'wait'; i++) g.update(1 / 30); return { st: o.st, got: o.got, n: o.n, mg: !!o.mg }; }, sec);

  await order('bread', 6);
  const r0 = await run(20);
  check(r0.st === 'wait' && r0.got === 0, '1 without a manager nobody fills the order', JSON.stringify(r0));

  const r1 = await p.evaluate(() => {
    const g = __g, S = g.S, u = g.UPGM.mg0;
    const cost = g.upgCost('mg0'); S.money = cost; const ok = g.buyUpg('mg0', false);
    return { cost, ok, mgrs: g.W.workers.filter(w => w.role === 'm').length, visible: g.upgVisible(u) };
  });
  check(r1.ok && r1.mgrs === 1 && r1.cost >= 9000, '2a manager is hired for coins (expensive)', JSON.stringify(r1));
  // bakery has bread ready: manager collects and delivers
  await p.evaluate(() => { const pr = __g.W.procs[0][1]; pr.st.out = 20; });
  const m0 = await p.evaluate(() => __g.S.money);
  const r2 = await run(60);
  const m1 = await p.evaluate(() => __g.S.money);
  check(r2.st === 'out' && r2.got === 6, '2b manager brings bread to the customer', JSON.stringify(r2));
  check(m1 - m0 > 6 * 24, '2c order paid with tip', Math.round(m1 - m0));

  // flour wanted, mill idle and empty: manager harvests wheat, feeds the mill, brings flour
  await p.evaluate(() => { const g = __g; const m = g.W.procs[0][0]; m.st.in = 0; m.st.out = 0; for (const w of g.W.workers) if (w.role !== 'm') w.carry.length = 0; });
  await order('flour', 5);
  const r3 = await run(120);
  check(r3.st === 'out' && r3.got === 5, '3 manager makes flour himself when the mill is idle', JSON.stringify(r3));
  await order('wheat', 7);
  const r4 = await run(90);
  check(r4.st === 'out' && r4.got === 7, '4 manager harvests wheat for a wheat order', JSON.stringify(r4));
  // berry order is not his
  await order('jam', 4);
  const r5 = await run(30);
  check(r5.st === 'wait' && !r5.mg, '5 wheat manager ignores another district', JSON.stringify(r5));

  // premium pack: every open district gets one, coin card disappears, survives a new farm
  const r6 = await p.evaluate(() => {
    const g = __g, S = g.S; S.prem.mgr = true; g.syncWorkers(true);
    const n = g.W.workers.filter(w => w.role === 'm').length, vis = g.upgVisible(g.UPGM.mg1);
    S.runEarned = g.PRESTIGE_BASE * 4; g.doPrestige();
    return { n, vis, after: g.W.workers.filter(w => w.role === 'm').length, prem: !!g.S.prem.mgr };
  });
  check(r6.n === 2 && !r6.vis && r6.after === 1 && r6.prem, '6 premium pack: a manager in each open district, kept on a new farm', JSON.stringify(r6));
  await p.evaluate(() => { const g = __g, S = g.S; S.ch[0].procs[0].built = true; S.ch[0].procs[1].built = true; g.syncWorkers(); g.W.orders.length = 0; const o = g.newOrder(); o.t = 'bread'; g.W.procs[0][1].st.out = 9; g.P.x = 60; g.P.y = -60; for (let i = 0; i < 30 * 3; i++) g.update(1 / 30); g.render(); document.querySelectorAll('.toast').forEach(t => t.remove()); });
  await p.waitForTimeout(200);
  await p.screenshot({ path: '/tmp/shots/manager.png' });
  check(errs.length === 0, '7 no page errors', errs.join('\n'));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
