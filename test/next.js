/* golden-ear shop, fairs, truffles = chocolate + honey */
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

  // ---- perks
  const r1 = await p.evaluate(() => {
    const g = __g, S = g.S; g.setPaused(true); g.achAllDone(); S.daily.last = g.dayKey();
    S.gold = 10;
    const cap0 = g.pCap();
    const a = g.buyPerk('pbag'), b = g.buyPerk('pbag');   // 2 + 4
    const c = g.buyPerk('pbag');                          // needs 7, only 4 left
    return { a, b, c, free: g.goldFree(), spent: S.gspent, lvl: S.perk.pbag, capGain: g.pCap() - cap0 };
  });
  check(r1.a && r1.b && !r1.c && r1.free === 4 && r1.lvl === 2 && r1.capGain === 12, '1a perks cost ears and stack; too expensive is refused', JSON.stringify(r1));
  const r2 = await p.evaluate(() => {
    const g = __g, S = g.S;
    S.gold = 30; g.buyPerk('pstart'); g.buyPerk('pstart');   // start money level 2
    S.runEarned = g.PRESTIGE_BASE * 4;
    g.doPrestige();
    const N = g.S;
    return { gold: N.gold, spent: N.gspent, perk: N.perk, money: N.money, free: g.goldFree() };
  });
  check(r2.gold === 32 && r2.perk.pbag === 2 && r2.perk.pstart === 2 && r2.money === 20000 && r2.spent === 12, '1b perks survive a new farm and give starting money', JSON.stringify(r2));

  // UI: gold tab lists the perks, buying through the button works
  await p.evaluate(() => { const S = __g.S; S.ch[1].unlocked = true; __g.setShop(true); });
  await p.click('.tab[data-tab="gold"]'); await p.waitForTimeout(300);
  const nCards = await p.$$eval('.perk', x => x.length);
  await p.click('.perk[data-perk="pteam"] .buy'); await p.waitForTimeout(200);
  const r3 = await p.evaluate(() => ({ lvl: __g.S.perk.pteam, free: __g.goldFree(), txt: document.querySelector('.perk[data-perk="pteam"] .ef').textContent }));
  check(nCards === 5 && r3.lvl === 1 && r3.free === 18, '1c Gold tab shows 5 perks and the buy button works', JSON.stringify(r3));
  await p.evaluate(() => { document.querySelector('#list').scrollTop = 9999; });
  await p.waitForTimeout(200);
  await p.screenshot({ path: '/tmp/shots/perks.png' });
  await p.evaluate(() => __g.setShop(false));

  // ---- fair
  const r4 = await p.evaluate(() => {
    const g = __g, S = g.S, P = g.P;
    S.ch[0].procs[0].built = true; S.ch[0].procs[1].built = true;
    g.startFair('bread');
    P.carry.length = 0; for (let i = 0; i < 10; i++) P.carry.push({ t: 'bread', a: 1 });
    g.W.orders.length = 0;
    const m0 = S.money; P.x = g.W.market.zx; P.y = g.W.market.zy;
    for (let i = 0; i < 30 * 2; i++) g.update(1 / 30);
    const gain = S.money - m0, unit = g.ITEMS.bread.v * 1 * (1 + 0.2 * S.gold);
    P.x = -400; P.y = 40;
    return { gain: Math.round(gain), expect: Math.round(unit * 10 * 3) };
  });
  await p.waitForTimeout(500);
  r4.chip = await p.evaluate(() => document.getElementById('boosts').textContent);
  Object.assign(r4, await p.evaluate(() => { const g = __g; for (let i = 0; i < 30 * 50; i++) g.update(1 / 30); return { after: g.FAIR.left, item: g.FAIR.item }; }));
  check(Math.abs(r4.gain - r4.expect) <= r4.expect * 0.01 && /Ярмарка/.test(r4.chip) && r4.after === 0 && r4.item === null, '2 fair: triple price, chip shown, ends after 45 s', JSON.stringify(r4));

  // ---- truffles need honey
  const r5 = await p.evaluate(() => {
    const g = __g, S = g.S;
    for (let i = 0; i < 5; i++) { S.ch[i].unlocked = true; S.ch[i].procs[0].built = true; S.ch[i].procs[1].built = true; }
    g.W.trees = g.W.trees.filter(t => t.ch < 0);
    const cf = g.W.procs[4][1];
    cf.st.in = 10; cf.st.in2 = 0; cf.st.out = 0;
    g.P.x = -400; g.P.y = 40;
    for (let i = 0; i < 30 * 10; i++) g.update(1 / 30);
    const none = cf.st.out;
    // automate the honey and chocolate districts and let helpers feed it
    const want = { hh3: 6, hc1_3: 4, hc2_3: 2, plots3: 6, hh4: 6, hc1_4: 4, hc2_4: 2, plots4: 6, grow3: 8, grow4: 8, wspd: 12, wcap: 8 };
    for (const id in want) while ((S.upg[id] | 0) < Math.min(want[id], g.UPGM[id].max)) g.buyUpg(id, true);   /* teams are capped */
    const m0 = S.stats.made.truffle | 0;
    for (let i = 0; i < 30 * 400; i++) g.update(1 / 30);
    return { none, ex: cf.exType, made: (S.stats.made.truffle | 0) - m0, honeyCake: S.stats.made.medovik | 0, honeyIn: cf.st.in2 };
  });
  check(r5.none === 0 && r5.ex === 'honey', '3a no honey: no truffles', JSON.stringify(r5));
  check(r5.made > 30 && r5.honeyCake > 30, '3b helpers bring honey across the map; honey cakes still made', JSON.stringify(r5));

  check(errs.length === 0, '4 no page errors', errs.join('\n'));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
