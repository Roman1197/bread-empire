const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage();
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(400);
  await p.click('#bPlay', { force: true });
  await p.evaluate(() => {
    const g = __g, S = g.S;
    for (const c of S.ch) { c.unlocked = true; c.procs[0].built = true; c.procs[1].built = true; }
    g.W.trees = g.W.trees.filter(t => t.ch < 0);
    const maxAll = id => { while (g.buyUpg(id, true)) {} };
    for (let i = 0; i < 3; i++) { maxAll('hh' + i); maxAll('hc1_' + i); maxAll('hc2_' + i); S.upg['plots' + i] = 9; }
    S.money = 1e9; g.setPaused(true);
    for (let i = 0; i < 30 * 60; i++) g.update(1 / 30);
    g.P.x = -100; g.P.y = -60;
  });
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  await cdp.send('Profiler.start');
  await p.evaluate(() => { for (let i = 0; i < 300; i++) __g.render(); });
  const { profile } = await cdp.send('Profiler.stop');
  const self = {};
  const dt = profile.timeDeltas; const idIdx = {}; profile.nodes.forEach(n => idIdx[n.id] = n);
  profile.samples.forEach((id, i) => { const n = idIdx[id]; const k = n.callFrame.functionName + ':' + n.callFrame.lineNumber; self[k] = (self[k] || 0) + (dt[i] || 0); });
  const tot = Object.values(self).reduce((a, b) => a + b, 0);
  Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 18).forEach(([k, v]) => console.log((v / tot * 100).toFixed(1).padStart(5) + '%  ' + k));
  await b.close();
})();
