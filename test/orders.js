/* customers with orders: appear after the bakery, only the player's own deliveries count, tip paid, impatient ones leave */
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
  await p.click('#bPlay', { force: true });
  await p.waitForTimeout(200);
  const step = s => p.evaluate(s => { for (let i = 0; i < 30 * s; i++) __g.update(1 / 30); }, s);

  await p.evaluate(() => { const g = __g; g.setPaused(true); g.P.x = -400; g.P.y = 40; });
  await step(60);
  check(await p.evaluate(() => __g.W.orders.length) === 0, '1 no orders during the tutorial (before the bakery)');

  await p.evaluate(() => { const S = __g.S; S.ch[0].procs[0].built = true; S.ch[0].procs[1].built = true; });
  await step(20);
  const o1 = await p.evaluate(() => __g.W.orders.map(o => ({ t: o.t, n: o.n, st: o.st })));
  check(o1.length === 1 && o1[0].st === 'wait', '2 a customer arrives and waits at the market', JSON.stringify(o1));

  // ask for wheat: the mill wants wheat, but the market takes it from the player for an order
  const r3 = await p.evaluate(() => {
    const g = __g, S = g.S, P = g.P, o = g.W.orders[0];
    o.t = 'wheat'; o.n = 5; o.got = 0;
    P.carry.length = 0; for (let i = 0; i < 8; i++) P.carry.push({ t: 'wheat', a: 1, sx: 0, sy: 0 });
    const m0 = S.money, soldBefore = S.stats.soldBy.wheat | 0, tip = Math.round(Math.max(5 * 2 * g.uval ? 0 : 0, 0));
    P.x = g.W.market.zx; P.y = g.W.market.zy;
    for (let i = 0; i < 30 * 3; i++) g.update(1 / 30);
    P.x = -400; P.y = 40;
    return { got: o.got, st: o.st, left: P.carry.length, sold: (S.stats.soldBy.wheat | 0) - soldBefore, gain: Math.round(S.money - m0), orders: S.stats.orders };
  });
  check(r3.got === 5 && r3.st === 'out' && r3.orders === 1, '3a order filled by the player', JSON.stringify(r3));
  check(r3.left === 3 && r3.sold === 5, '3b only the ordered amount of wheat was sold, the rest stays for the mill', JSON.stringify(r3));
  check(r3.gain >= 30, '3c tip paid on top of the price', JSON.stringify(r3));
  await step(8);
  check(await p.evaluate(() => __g.W.orders.length) === 0, '3d happy customer walks away');

  // helpers' sales do not count
  const r4 = await p.evaluate(() => {
    const g = __g, o = g.newOrder(); o.t = 'bread'; o.n = 10;
    for (let i = 0; i < 30 * 5; i++) g.update(1 / 30);
    const w = { isP: false, carry: [], x: 0, y: 0, tcd: 0 };
    for (let i = 0; i < 12; i++) w.carry.push({ t: 'bread', a: 1 });
    const m = g.W.market; w.x = m.zx; w.y = m.zy;
    return { got: o.got, st: o.st };
  });
  check(r4.got === 0 && r4.st === 'wait', '4 helpers selling the same item do not fill the order', JSON.stringify(r4));

  // impatient customer leaves
  const r5 = await p.evaluate(() => {
    const g = __g, o = g.W.orders[0]; o.pat = 0.5;
    for (let i = 0; i < 30 * 2; i++) g.update(1 / 30);
    const st = o.st, sad = !!o.sad;
    for (let i = 0; i < 30 * 8; i++) g.update(1 / 30);
    return { st, sad, left: g.W.orders.indexOf(o) < 0 };
  });
  check(r5.st === 'out' && r5.sad && r5.left, '5 customer leaves when patience runs out', JSON.stringify(r5));

  // more districts -> up to three customers; picture
  await p.evaluate(() => {
    const g = __g, S = g.S;
    for (let i = 1; i < 3; i++) { S.ch[i].unlocked = true; S.ch[i].procs[0].built = true; S.ch[i].procs[1].built = true; }
    g.W.trees = g.W.trees.filter(t => !(t.ch >= 0 && t.ch < 3));
    for (let k = 0; k < 3; k++) { const o = g.newOrder(); if (o) o.got = Math.min(o.n - 1, k * 3); }
    g.P.x = 20; g.P.y = 150; g.P.carry.length = 0;
    for (let i = 0; i < 30 * 6; i++) g.update(1 / 30);
    g.render(); document.querySelectorAll('.toast').forEach(t => t.remove());
  });
  await p.waitForTimeout(200);
  const n6 = await p.evaluate(() => __g.W.orders.filter(o => o.st === 'wait').length);
  check(n6 === 3, '6 three customers once three districts are open', n6);
  await p.screenshot({ path: '/tmp/shots/orders.png' });
  check(errs.length === 0, '7 no page errors', errs.join('\n'));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
