/* steady-state render cost on a busy late farm, with each new effect switched off in turn (CPU slowed 4x like a mid phone) */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(600);
  await p.click('#bPlay', { force: true }); await p.waitForTimeout(400);
  await p.evaluate(() => { const g = __g, S = g.S; g.setPaused(true); S.daily.last = g.dayKey(); g.achAllDone();
    for (let i = 0; i < 6; i++) { S.ch[i].unlocked = true; S.ch[i].procs[0].built = true; S.ch[i].procs[1].built = true; for (const id of ['hh'+i,'hh'+i,'hh'+i,'hc1_'+i,'hc2_'+i,'plots'+i,'plots'+i]) g.buyUpg(id, true); }
    g.W.trees = g.W.trees.filter(t => t.ch < 0); g.syncWorkers(true); g.P.x = 0; g.P.y = 200; for (let i = 0; i < 200; i++) { g.update(1 / 30); g.render(); } });
  const run = label => p.evaluate(label => { const g = __g; const t0 = performance.now(); for (let i = 0; i < 40; i++) { g.update(1 / 60); g.render(); } return label + ': ' + ((performance.now() - t0) / 40).toFixed(1) + ' ms'; }, label);
  console.log(await run('all on'));
  for (const k of ['light', 'clouds', 'fence', 'ducks', 'ground']) { await p.evaluate(k => { __g.GFX[k] = false; }, k); console.log(await run('  without ' + k)); await p.evaluate(k => { __g.GFX[k] = true; }, k); }
  await p.evaluate(() => { for (const k in __g.GFX) __g.GFX[k] = false; }); console.log(await run('all off'));
  await b.close();
})();
