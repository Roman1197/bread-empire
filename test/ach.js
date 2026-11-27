/* achievements: lifetime counters, tiers, ear rewards, batch message, kept on a new farm */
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
  const r1 = await p.evaluate(() => { const g = __g; g.S.daily.last = g.dayKey(); g.achCheck(); return { n: g.achCount(), gb: g.S.gbuy | 0 }; });
  check(r1.n[0] === 0 && r1.n[1] >= 40 && r1.gb === 0, '1 fresh game: nothing unlocked yet', JSON.stringify(r1));

  // sell 100 goods yourself
  const r2 = await p.evaluate(() => {
    const g = __g, S = g.S, P = g.P;
    g.setPaused(true);
    for (let k = 0; k < 10; k++) { P.carry.length = 0; for (let i = 0; i < 10; i++) P.carry.push({ t: 'wheat', a: 1 }); P.x = g.W.market.zx; P.y = g.W.market.zy; for (let i = 0; i < 30 * 2; i++) g.update(1 / 30); }
    g.achCheck();
    return { sell: S.life.sell, ach: Object.keys(S.ach), gb: S.gbuy | 0, toast: document.getElementById('toasts').textContent };
  });
  check(r2.sell >= 100 && r2.ach.includes('sell_0') && r2.gb >= 1 && /Торговец I/.test(r2.toast), '2 selling 100 goods unlocks «Торговец I» and pays an ear', JSON.stringify(r2));

  // a rich old save: several tiers at once, one message
  const r3 = await p.evaluate(() => {
    const g = __g, S = g.S; const gb = S.gbuy | 0;
    document.getElementById('toasts').textContent = '';
    S.totalEarned = 2e8; g.achCheck();
    return { rich: ['rich_0', 'rich_1', 'rich_2'].every(k => S.ach[k]), r3: !!S.ach.rich_3, ears: (S.gbuy | 0) - gb, toast: document.getElementById('toasts').textContent };
  });
  check(r3.rich && !r3.r3 && r3.ears === 6 && /Новые достижения: 3/.test(r3.toast), '3 several tiers at once: one message, ears summed', JSON.stringify(r3));

  // fair sales count; workshop products count; survives a new farm
  const r4 = await p.evaluate(() => {
    const g = __g, S = g.S, P = g.P;
    S.ch[0].procs[0].built = true; S.ch[0].procs[1].built = true;
    g.startFair('bread');
    P.carry.length = 0; for (let i = 0; i < 12; i++) P.carry.push({ t: 'bread', a: 1 });
    g.W.orders.length = 0; P.x = g.W.market.zx; P.y = g.W.market.zy; for (let i = 0; i < 30 * 2; i++) g.update(1 / 30);
    const bk = g.W.procs[0][1]; bk.st.in = 20; P.x = -500; P.y = 300; for (let i = 0; i < 30 * 30; i++) g.update(1 / 30);
    const fair = S.life.fair, bread = S.life.made.bread;
    S.runEarned = g.PRESTIGE_BASE * 4; g.doPrestige();
    const N = g.S;
    return { fair, bread, kept: N.life.fair === fair && N.life.made.bread === bread && !!N.ach.sell_0, gold: N.prestiges };
  });
  check(r4.fair >= 12 && r4.bread >= 10 && r4.kept, '4 fair sales and products counted; all kept on a new farm', JSON.stringify(r4));
  await p.evaluate(() => __g.achCheck());
  const r5 = await p.evaluate(() => !!__g.S.ach.gold_0);
  check(r5, '5 first new farm unlocks «Золотая жатва I»');

  await p.evaluate(() => { __g.openAch(); }); await p.waitForTimeout(300);
  const rows = await p.$$eval('.achs .dq', x => x.length);
  check(rows === 11 + await p.evaluate(() => __g.CHAINS.length), '6 screen lists every achievement family', rows);
  await p.screenshot({ path: '/tmp/shots/ach.png' });
  check(errs.length === 0, '7 no page errors', errs.join('\n'));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
