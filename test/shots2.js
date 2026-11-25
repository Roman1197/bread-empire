const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(400);
  await p.click('#bPlay', { force: true });
  const go = async (x, y, name, extra) => {
    await p.evaluate(({ x, y, extra }) => {
      const g = __g; g.setPaused(true);
      g.P.x = x; g.P.y = y; g.inp.x = 0; g.inp.y = 0;
      if (extra) eval(extra);
      for (let i = 0; i < 120; i++) g.update(1 / 30);
      g.render();
    }, { x, y, extra });
    await p.waitForTimeout(200);
    await p.screenshot({ path: '/tmp/shots/' + name + '.png' });
  };
  // state: chains 0-2 fully built, chain 3 and 4 locked but pads visible for chain 3
  await p.evaluate(() => {
    const g = __g, S = g.S;
    for (let i = 0; i < 3; i++) { S.ch[i].unlocked = true; S.ch[i].procs[0].built = true; S.ch[i].procs[1].built = true; }
    g.W.trees = g.W.trees.filter(t => !(t.ch >= 0 && t.ch < 3));
    S.money = 5e9; S.goal = 99; S.intro = true;
    for (let i = 0; i < 3; i++) { S.upg['plots' + i] = 5; }
    g.setPaused(true);
  });
  await go(-250, 215, 'q_locked3');
  await go(250, 215, 'q_locked4');
  // unlock both and build everything
  await p.evaluate(() => {
    const g = __g, S = g.S;
    for (let i = 3; i < 5; i++) { S.ch[i].unlocked = true; S.ch[i].procs[0].built = true; S.ch[i].procs[1].built = true; S.upg['plots' + i] = 6; S.upg['hh' + i] = 2; S.upg['hc1_' + i] = 1; S.upg['hc2_' + i] = 1; }
    g.W.trees = g.W.trees.filter(t => t.ch < 0);
    g.resetAll && 0;
  });
  await go(-470, 420, 'r_chain3');
  await go(-560, 330, 'r_chain3_b');
  await go(470, 420, 'r_chain4');
  await go(560, 330, 'r_chain4_b');
  // far overview (zoom out by scaling the canvas camera) - just a wide look: world center
  console.log('errors:', errs.length ? '\n' + errs.join('\n') : 'none');
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
