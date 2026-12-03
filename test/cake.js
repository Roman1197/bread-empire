/* cake = jam + flour: workshop waits for both, helpers bring flour from the wheat mill, player can drop flour */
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

  const r1 = await p.evaluate(() => {
    const g = __g, S = g.S; g.setPaused(true);
    for (let i = 0; i < 2; i++) { S.ch[i].unlocked = true; S.ch[i].procs[0].built = true; S.ch[i].procs[1].built = true; }
    g.W.trees = g.W.trees.filter(t => t.ch !== 1);
    const cs = g.W.procs[1][1];
    g.P.x = 0; g.P.y = 600;
    cs.st.in = 10; cs.st.in2 = 0; cs.st.out = 0;
    for (let i = 0; i < 30 * 20; i++) g.update(1 / 30);
    const noFlour = cs.st.out;
    cs.st.in2 = 4;
    for (let i = 0; i < 30 * 20; i++) g.update(1 / 30);
    return { noFlour, out: cs.st.out, jam: cs.st.in, flour: cs.st.in2, ex: cs.exType };
  });
  check(r1.noFlour === 0, '1a no flour: no cakes', JSON.stringify(r1));
  check(r1.out === 4 && r1.jam === 6 && r1.flour === 0, '1b each cake uses 1 jam + 1 flour', JSON.stringify(r1));

  // player drops flour at the cake shop
  const r2 = await p.evaluate(() => {
    const g = __g, P = g.P, cs = g.W.procs[1][1], m0 = g.S.stats.made.cake | 0;
    P.carry.length = 0; for (let i = 0; i < 8; i++) P.carry.push({ t: 'flour', a: 1, sx: P.x, sy: P.y });
    P.x = cs.zx; P.y = cs.zy;
    for (let i = 0; i < 30 * 3; i++) g.update(1 / 30);
    const left = P.carry.filter(c => c.t === 'flour').length;
    P.x = 0; P.y = 600;
    return { left, flour: cs.st.in2 + ((g.S.stats.made.cake | 0) - m0) };
  });
  check(r2.left === 0 && r2.flour === 8, '2 player can drop flour at the cake shop', JSON.stringify(r2));

  // full automation: wheat helpers feed flour to the cake shop, berry helpers bring jam
  const r3 = await p.evaluate(() => {
    const g = __g, S = g.S;
    const want = { plots0: 9, hh0: 6, hc1_0: 4, hc2_0: 4, rate1_0: 14, rate2_0: 10, plots1: 9, hh1: 6, hc1_1: 4, hc2_1: 4, rate1_1: 10, rate2_1: 8, wspd: 12, wcap: 6, grow0: 10, grow1: 10 };
    for (const id in want) while ((S.upg[id] | 0) < Math.min(want[id], g.UPGM[id].max)) g.buyUpg(id, true);   /* teams are capped */
    S.stats.soldBy = {}; S.stats.made = {};
    const cs = g.W.procs[1][1]; cs.st.in = 0; cs.st.in2 = 0; cs.st.out = 0;
    g.P.x = 0; g.P.y = 600; g.inp.x = 0; g.inp.y = 0;
    for (let i = 0; i < 30 * 600; i++) g.update(1 / 30);
    return { made: S.stats.made, sold: S.stats.soldBy, cs: [cs.st.in, cs.st.in2, cs.st.out] };
  });
  const ok3 = (r3.made.cake | 0) > 200 && (r3.sold.cake | 0) > 150 && (r3.made.bread | 0) > 100;   /* smaller teams that take breaks: less bread, but both keep going */
  check(ok3, '3 helpers keep both cake and bread going', JSON.stringify(r3));

  // picture of the cake shop
  await p.evaluate(() => { const g = __g, cs = g.W.procs[1][1]; cs.st.in = 7; cs.st.in2 = 3; g.P.carry.length = 0; g.P.x = cs.zx + 60; g.P.y = cs.zy - 120; for (let i = 0; i < 200; i++) g.update(1 / 30); g.render(); document.querySelectorAll('.toast').forEach(t => t.remove()); });
  await p.waitForTimeout(200);
  await p.screenshot({ path: '/tmp/shots/cake_shop.png' });
  check(errs.length === 0, '4 no page errors', errs.join('\n'));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
