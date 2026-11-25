const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/game/index.html?debug&event=hanukkah', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(400);
  await p.click('#bPlay', { force: true }); await p.waitForTimeout(300);
  for (const [name, n] of [['ev_early', 1], ['ev_late', 3]]) {
    await p.evaluate(n => {
      const g = __g, S = g.S; g.setPaused(true); S.daily.last = g.dayKey(); g.achAllDone(); S.goal = 99;
      for (let i = 0; i < n; i++) { S.ch[i].unlocked = true; S.ch[i].procs[0].built = true; S.ch[i].procs[1].built = true; }
      g.W.trees = g.W.trees.filter(t => !(t.ch >= 0 && t.ch < n)); g.syncWorkers(true); g.evTick();
      g.W.ev.st.in = 10; g.W.ev.st.in2 = 6; g.W.ev.st.out = 14;
      g.P.x = 30; g.P.y = 40; g.P.carry.length = 0; g.ORD.t = 9999;
      for (let i = 0; i < 90; i++) g.update(1 / 30); g.render(); document.querySelectorAll('.toast,.banner').forEach(t => t.remove());
    }, n);
    await p.waitForTimeout(250);
    await p.screenshot({ path: '/tmp/shots/' + name + '.png', clip: { x: 0, y: 200, width: 390, height: 460 } });
  }
  console.log('errors:', errs.length ? errs.join('\n') : 'none'); await b.close();
})();
