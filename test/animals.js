/* animal districts: unlock, build, hire, produce; screenshots of each */
const { chromium } = require('playwright');
const fs = require('fs'); const OUT = '/tmp/animals'; fs.mkdirSync(OUT, { recursive: true });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(400);
  await p.click('#bPlay', { force: true }); await p.waitForTimeout(300);
  const g = (f, a) => p.evaluate(f, a);
  await g(() => { const G = __g; G.S.daily.last = G.dayKey(); G.achAllDone(); G.setPaused(true); });
  ok(await g(() => __g.CHAINS.length === 12 && __g.S.ch.length === 12), '12 districts in config and state');
  /* open everything in order through the real pads */
  const res = await g(() => {
    const G = __g, S = G.S, out = [];
    S.money = 1e18;
    for (let i = 0; i < G.CHAINS.length; i++) {
      const u = G.W.pads.find(q => q.id === 'u' + i); if (u && u.visible()) u.buy();
      for (let n = 0; n < 6; n++) G.buyUpg('hh' + i, true);
      for (const k of [0, 1]) { const pd = G.W.pads.find(q => q.id === 'b' + (k + 1) + '_' + i); if (pd && pd.visible()) pd.buy(); }
      for (const role of ['hc1_', 'hc2_']) for (let n = 0; n < 3; n++) G.buyUpg(role + i, true);
      for (const u of ['plots', 'grow', 'rate1_', 'rate2_']) for (let n = 0; n < 12; n++) G.buyUpg(u + i, false);
      out.push(S.ch[i].unlocked && S.ch[i].procs[0].built && S.ch[i].procs[1].built);
    }
    return out;
  });
  ok(res.every(Boolean), 'every district unlocks and builds through its pads ' + JSON.stringify(res));
  await g(() => __g.setPaused(false));
  /* let the farm run: animals produce, helpers carry */
  await g(() => { for (let k = 0; k < 7200; k++) __g.update(1 / 30); });
  const sold = await g(() => { const s = __g.S.stats.soldBy || {}; return ['egg', 'mayo', 'sandwich', 'milk', 'cheese', 'pizza', 'wool', 'yarn', 'sweater', 'fish', 'smoked', 'canned', 'sausage', 'hotdog', 'flakes', 'granola'].map(t => [t, s[t] | 0]); });
  
  const made = sold.filter(([, n]) => n > 0).map(([t]) => t);
  ok(made.includes('sandwich') && made.includes('pizza') && made.includes('sweater') && made.includes('canned'), 'helpers produce and sell the top products: ' + made.join(','));
  ok(made.includes('hotdog') && made.includes('granola'), 'pig and horse districts make hot dogs and muesli bars: ' + made.join(','));
  const shots = [['hens', -1150, -230], ['cows', -1150, 330], ['sheep', 1150, -230], ['fish', 1150, 330], ['horses', 1150, -1000], ['pigs', 0, 1000], ['west', -900, 80]];
  for (const [n, x, y] of shots) {
    await g(([x, y]) => { const G = __g; G.P.x = x; G.P.y = y; for (let k = 0; k < 40; k++) G.update(1 / 30); G.render(); }, [x, y]);
    await p.waitForTimeout(250);
    await p.screenshot({ path: OUT + '/' + n + '.png' });
  }
  /* item icons */
  await g(() => {
    const cv = document.createElement('canvas'); cv.width = 920; cv.height = 90; cv.id = 'icons'; cv.style.cssText = 'position:fixed;left:0;top:0;z-index:99;background:#fff';
    document.body.appendChild(cv); const c = cv.getContext('2d');
    ['egg', 'mayo', 'sandwich', 'milk', 'cheese', 'pizza', 'wool', 'yarn', 'sweater', 'fish', 'smoked', 'canned', 'pork', 'sausage', 'hotdog', 'oat', 'flakes', 'granola'].forEach((t, k) => __g.drawItem(c, t, 26 + k * 50, 45, 3));
  });
  await p.locator('#icons').screenshot({ path: OUT + '/icons.png' });
  ok(!errs.length, 'no errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS');
})();
