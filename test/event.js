/* Hanukkah event: dates and nights, doughnut stand, helpers bring flour + jam, doughnut orders, tasks, preview */
const { chromium } = require('playwright');
let fails = 0;
const check = (ok, name, info) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + info : '')); };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const open = async (url, date) => {
    const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    const p = await ctx.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push('PAGEERROR: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 3).join('\n')));
    if (date) await p.clock.setFixedTime(new Date(date));
    await p.goto(url, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(400);
    await p.click('#bPlay', { force: true }); await p.waitForTimeout(400);
    await p.evaluate(() => { __g.S.daily.last = __g.dayKey(); __g.achAllDone(); });
    return p;
  };
  const URL = 'file:///home/claude/game/index.html?debug';
  const errs = [];
  // dates
  const nights = [];
  for (const d of ['2026-11-25T12:00', '2026-12-04T12:00', '2026-12-06T12:00', '2026-12-12T12:00', '2026-12-13T12:00', '2027-12-25T12:00', '2028-01-01T12:00', '2028-12-20T12:00']) {
    const p = await open(URL, d);
    await p.waitForTimeout(400);
    const r = await p.evaluate(() => ({ on: __g.EV.on, n: __g.EV.night, stand: !!__g.W.ev, btn: getComputedStyle(document.getElementById('bEvent')).display !== 'none' }));
    nights.push(d.slice(0, 10) + ':' + (r.on ? r.n : 'off') + (r.stand === r.on && r.btn === r.on ? '' : '!'));
    errs.push(...p.errs); await p.context().close();
  }
  check(nights.join(' ') === '2026-11-25:off 2026-12-04:1 2026-12-06:3 2026-12-12:8 2026-12-13:off 2027-12-25:2 2028-01-01:8 2028-12-20:8', '1 event runs on the Hanukkah dates with the right night', nights.join(' '));

  const p = await open(URL + '&event=hanukkah&shopdemo');
  await p.waitForTimeout(1500);
  const r2 = await p.evaluate(() => { const g = __g; return { on: g.EV.on, n: g.EV.night, v: g.ITEMS.sufgan.v, toast: document.body.innerText.includes('Ханука') }; });
  check(r2.on && r2.n === 3 && r2.v === 60, '2 preview link opens the event (night 3, doughnut price follows progress)', JSON.stringify(r2));

  // stand makes doughnuts from flour + jam; price grows with progress
  const r3 = await p.evaluate(() => {
    const g = __g, S = g.S; g.setPaused(true);
    S.ch[0].procs[0].built = true; S.ch[0].procs[1].built = true; S.ch[1].unlocked = true; S.ch[1].procs[0].built = true; S.ch[1].procs[1].built = true;
    g.evTick();
    const st = g.W.ev.st; st.in = 5; st.in2 = 0; st.out = 0;
    g.P.x = -500; g.P.y = 300;
    for (let i = 0; i < 30 * 5; i++) g.update(1 / 30);
    const noJam = st.out;
    st.in2 = 5; for (let i = 0; i < 30 * 6; i++) g.update(1 / 30);
    return { ex: g.W.ev.exType, noJam, out: st.out, price: g.ITEMS.sufgan.v, cake: g.ITEMS.cake.v };
  });
  check(r3.ex === 'jam' && r3.noJam === 0 && r3.out === 5 && r3.price === r3.cake * 1.5, '3 stand: flour + jam -> doughnuts; worth 1.5× the best product', JSON.stringify(r3));

  // helpers bring flour and jam by themselves
  const r4 = await p.evaluate(() => {
    const g = __g, S = g.S, st = g.W.ev.st; st.in = 0; st.in2 = 0; st.out = 0;
    const want = { plots0: 9, hh0: 6, hc1_0: 4, hc2_0: 3, plots1: 9, hh1: 6, hc1_1: 4, hc2_1: 3, wspd: 12, wcap: 6, rate1_0: 8, rate1_1: 8 };
    for (const id in want) while ((S.upg[id] | 0) < Math.min(want[id], g.UPGM[id].max)) g.buyUpg(id, true);   /* teams are capped */
    for (let i = 0; i < 30 * 240; i++) { g.WX.t = 1e9; g.update(1 / 30); }   /* no storm: this is about the helpers */
    return { made: (S.life.made && S.life.made.sufgan) | 0, out: st.out, bread: S.stats.made.bread | 0, cake: S.stats.made.cake | 0 };
  });
  check(r4.made > 40 && r4.bread > 40 && r4.cake > 40, '4 helpers keep the stand supplied; bread and cake still made', JSON.stringify(r4));

  // selling doughnuts: tasks pay out; customers ask for doughnuts
  const r5 = await p.evaluate(() => {
    const g = __g, S = g.S, P = g.P; const gb = S.gbuy | 0, m0 = S.money;
    g.W.orders.length = 0; g.ORD.t = 9999;
    for (let k = 0; k < 3; k++) { P.carry.length = 0; for (let i = 0; i < 10; i++) P.carry.push({ t: 'sufgan', a: 1 }); P.x = g.W.market.zx; P.y = g.W.market.zy; for (let i = 0; i < 30 * 2; i++) g.update(1 / 30); }
    P.x = -500; P.y = 300; g.evTick();
    let asked = 0; for (let k = 0; k < 40; k++) { g.W.orders.length = 0; const o = g.newOrder(); if (o && o.t === 'sufgan') asked++; }
    g.W.orders.length = 0;
    return { sold: S.ev.sold, got: S.ev.got, ears: (S.gbuy | 0) - gb, asked };
  });
  check(r5.sold === 30 && r5.got[0] === 1 && r5.ears === 2, '5 selling 20 doughnuts completes the first holiday task (+2 ears)', JSON.stringify(r5));
  check(r5.asked >= 8, '6 customers often ask for doughnuts', r5.asked + '/40');

  await p.evaluate(() => { const g = __g; g.P.x = 70; g.P.y = 60; g.P.carry.length = 0; for (let i = 0; i < 60; i++) g.update(1 / 30); g.render(); document.querySelectorAll('.toast').forEach(t => t.remove()); });
  await p.waitForTimeout(200);
  await p.screenshot({ path: '/tmp/shots/event_map.png' });
  await p.evaluate(() => __g.openEvent()); await p.waitForTimeout(300);
  await p.screenshot({ path: '/tmp/shots/event_modal.png' });
  await p.evaluate(() => document.querySelector('#mbox .mbtn.main').click()); await p.waitForTimeout(300);

  // survives a new farm; stand comes back for the new save
  const r7 = await p.evaluate(() => { const g = __g; g.S.runEarned = g.PRESTIGE_BASE * 4; g.doPrestige(); g.evTick(); return { sold: g.S.ev.sold, stand: !!g.W.ev, same: g.W.ev.st === g.S.ev.stand }; });
  check(r7.sold === 30 && r7.stand && r7.same, '7 holiday progress kept on a new farm; stand rebuilt for it', JSON.stringify(r7));
  errs.push(...p.errs);
  // owner preview from the menu (demo mode), normal date
  const q = await open(URL + '&shopdemo', '2026-11-25T12:00');
  await q.evaluate(() => __g.openMenu()); await q.waitForTimeout(250);
  await q.click('#mbox .mbtn >> text=Предпросмотр Хануки'); await q.waitForTimeout(500);
  const r8 = await q.evaluate(() => ({ on: __g.EV.on, stand: !!__g.W.ev }));
  check(r8.on && r8.stand, '8 owner can preview the event from the menu before it starts', JSON.stringify(r8));
  errs.push(...q.errs);
  check(errs.length === 0, '9 no page errors', errs.join('\n'));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
