/* graphics review shots: title, early farm, mid farm, late farm, shop; also measures frame time */
const { chromium } = require('playwright');
const tag = process.argv[2] || 'before';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(600);
  await p.screenshot({ path: `/tmp/gfx/${tag}_0title.png` });
  await p.click('#bPlay', { force: true }); await p.waitForTimeout(400);
  const shot = async (name, setup, x, y) => {
    await p.evaluate(({ setup, x, y }) => {
      const g = __g, S = g.S; g.setPaused(true); S.daily.last = g.dayKey(); g.achAllDone(); g.ORD.t = 9999; g.FAIR.t = 9999;
      if (setup) eval(setup);
      g.P.x = x; g.P.y = y; g.inp.x = 0; g.inp.y = 0;
      for (let i = 0; i < 240; i++) g.update(1 / 30);
      g.P.vx = 60; g.render(); document.querySelectorAll('.toast,.banner').forEach(t => t.remove());
    }, { setup, x, y });
    await p.waitForTimeout(250);
    await p.screenshot({ path: `/tmp/gfx/${tag}_${name}.png` });
  };
  await shot('1early', 'S.goal = 3; for (const t of g.W.fields[0].tiles) t.g = Math.random();', -330, 60);
  await shot('2mid', `for (let i = 0; i < 2; i++) { S.ch[i].unlocked = true; S.ch[i].procs[0].built = true; S.ch[i].procs[1].built = true; }
    g.W.trees = g.W.trees.filter(t => !(t.ch >= 0 && t.ch < 2)); for (const id of ['hh0','hh0','hh0','hc1_0','hc2_0','hh1','hh1','hc1_1','hc2_1','plots0','plots0','plots1']) g.buyUpg(id, true); S.goal = 12; g.newOrder(); g.ORD.t = 9999;`, 0, -60);
  await shot('3late', `for (let i = 0; i < 6; i++) { S.ch[i].unlocked = true; S.ch[i].procs[0].built = true; S.ch[i].procs[1].built = true; }
    g.W.trees = g.W.trees.filter(t => !(t.ch >= 0)); for (let i = 2; i < 6; i++) for (const id of ['hh'+i,'hh'+i,'hc1_'+i,'hc2_'+i,'plots'+i]) g.buyUpg(id, true); g.syncWorkers(true);`, 0, 330);
  // frame cost of render() on the late farm
  const ms = await p.evaluate(() => { const g = __g; const t0 = performance.now(); for (let i = 0; i < 60; i++) { g.update(1 / 60); g.render(); } return ((performance.now() - t0) / 60).toFixed(2); });
  await p.evaluate(() => { __g.setShop(true); }); await p.waitForTimeout(300);
  await p.screenshot({ path: `/tmp/gfx/${tag}_4shop.png` });
  console.log('frame ms (update+render, desktop CPU):', ms, ' errors:', errs.length ? errs.join('\n') : 'none');
  await b.close();
})();
