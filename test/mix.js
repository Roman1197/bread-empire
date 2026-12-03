/* production mix: routing follows the chosen percentages, UI card works, setting survives reload and prestige */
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

  // before the mill: no mix card
  await p.evaluate(() => { __g.setPaused(true); __g.setShop(true); });
  await p.click('text=Ферма'); await p.waitForTimeout(300);
  check(await p.$('.mixc') === null, '1 no mix card before the first workshop');
  await p.evaluate(() => __g.setShop(false));

  // run chain 0 with full automation; returns sold shares of what was harvested
  const sim = mix => p.evaluate(mix => {
    const g = __g, S = g.S;
    S.ch[0].procs[0].built = true; S.ch[0].procs[1].built = true;
    const want = { plots0: 9, hh0: 6, hc1_0: 4, hc2_0: 4, rate1_0: 14, rate2_0: 14, wspd: 12, wcap: 6, grow0: 10 };
    for (const id in want) while ((S.upg[id] | 0) < Math.min(want[id], g.UPGM[id].max)) g.buyUpg(id, true);   /* teams are capped */
    if (mix) g.setMix(0, mix);
    for (const w of g.W.workers) { w.tire = 1e9; w.rest = false; }   /* this test is about the mix, not about breaks: a player keeps them going */
    for (let i = 0; i < 30 * 90; i++) g.update(1 / 30);   /* warm-up: goods left over from the previous mix clear first */
    S.stats.soldBy = {}; S.stats.harvested = 0; S.stats.made = {};
    g.P.x = 0; g.P.y = 600; g.inp.x = 0; g.inp.y = 0;
    for (let i = 0; i < 30 * 900; i++) g.update(1 / 30);
    const sb = S.stats.soldBy, w = sb.wheat | 0, f = sb.flour | 0, br = sb.bread | 0, tot = w + f + br;
    return { mix: S.mix[0].join('/'), sold: [w, f, br], pct: [w, f, br].map(x => Math.round(x / tot * 100)), workers: g.W.workers.length };
  }, mix);
  // expose helpers through the debug API if missing
  const r0 = await p.evaluate(() => !!(window.__g && __g.S));
  check(r0, '2 debug api ready');
  const a = await sim(null);
  check(a.pct[2] >= 97, '3a default mix: almost everything becomes bread', JSON.stringify(a));
  const bmix = await sim([30, 20, 50]);
  const ok = Math.abs(bmix.pct[0] - 30) <= 4 && Math.abs(bmix.pct[1] - 20) <= 4 && Math.abs(bmix.pct[2] - 50) <= 5;
  check(ok, '3b 30/20/50 mix is followed by the helpers', JSON.stringify(bmix));
  const c = await sim([100, 0, 0]);
  check(c.pct[0] >= 98, '3c 100% raw: everything sold as wheat', JSON.stringify(c));
  const d = await sim([0, 100, 0]);
  check(d.pct[1] >= 95, '3d 100% flour: bakery left out', JSON.stringify(d));

  // UI: card exists, slider moves and rebalances to 100
  await p.evaluate(() => { __g.S.mix[0] = [0, 0, 100]; __g.setShop(true); });
  await p.click('text=Ферма'); await p.waitForTimeout(300);
  check(await p.$('.mixc[data-ch="0"]') !== null, '4a mix card shown once the mill is built');
  await p.evaluate(() => {
    const inp = document.querySelector('.mixc[data-ch="0"] input[data-k="0"]');
    inp.value = 30; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
    const inp2 = document.querySelector('.mixc[data-ch="0"] input[data-k="1"]');
    inp2.value = 20; inp2.dispatchEvent(new Event('input', { bubbles: true })); inp2.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await p.waitForTimeout(400);
  const ui = await p.evaluate(() => ({ mix: __g.S.mix[0].slice(), labels: [...document.querySelectorAll('.mixc[data-ch="0"] .mxp')].map(x => x.textContent), head: document.querySelector('.mixc[data-ch="0"] .mxv').textContent }));
  check(ui.mix.reduce((x, y) => x + y, 0) === 100 && ui.mix[1] === 20, '4b sliders keep the total at 100%', JSON.stringify(ui));
  await p.screenshot({ path: '/tmp/shots/mix_card.png' });
  await p.evaluate(() => { document.querySelector('#list').scrollTop = 0; });

  // persistence: reload
  await p.evaluate(() => __g.saveGame());
  await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(400);
  const after = await p.evaluate(() => __g.S.mix[0].slice());
  check(JSON.stringify(after) === JSON.stringify(ui.mix), '5 mix survives reload', JSON.stringify(after));
  await p.click('#bPlay', { force: true }); await p.waitForTimeout(200);
  const pr = await p.evaluate(() => { const g = __g; g.S.runEarned = g.PRESTIGE_BASE * 4; g.doPrestige(); return { mix: g.S.mix[0].slice(), built: g.S.ch[0].procs[0].built }; });
  check(JSON.stringify(pr.mix) === JSON.stringify(ui.mix) && !pr.built, '6 mix survives a new farm', JSON.stringify(pr));
  check(errs.length === 0, '7 no page errors', errs.join('\n'));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
