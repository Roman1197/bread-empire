/* close-ups of the two new unlock pads (camera settled, no toasts) */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(400);
  await p.click('#bPlay', { force: true });
  const go = async (x, y, name, setup) => {
    await p.evaluate(({ x, y, setup }) => {
      const g = __g, S = g.S; g.setPaused(true);
      if (setup) eval(setup);
      g.P.x = x; g.P.y = y; g.inp.x = 0; g.inp.y = 0;
      for (let i = 0; i < 300; i++) g.update(1 / 30);
      g.render();
    }, { x, y, setup });
    await p.waitForTimeout(200);
    await p.screenshot({ path: '/tmp/shots/' + name + '.png' });
  };
  const built = n => `for (let i = 0; i < ${n}; i++) { S.ch[i].unlocked = true; S.ch[i].procs[0].built = true; S.ch[i].procs[1].built = true; S.upg['plots' + i] = 4; }
    g.W.trees = g.W.trees.filter(t => !(t.ch >= 0 && t.ch < ${n})); S.goal = 99; S.money = 1e6;`;
  await go(-200, 225, 't_u3', built(3));
  await go(200, 225, 't_u4', built(4));
  console.log('errors:', errs.length ? errs.join('\n') : 'none');
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
