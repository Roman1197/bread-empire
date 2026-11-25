const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(300);
  await p.click('#bPlay', { force: true });
  await p.evaluate(() => { __g.S.money = 4000; __g.S.runEarned = 4000; __g.S.upg.spd = 2; });
  await p.waitForTimeout(500);
  await p.click('#bShop');
  await p.waitForTimeout(700);
  await p.screenshot({ path: '/tmp/shots/o_desktop_shop.png' });
  console.log('errors:', errs.length ? errs.join(' | ') : 'none');
  await b.close();
})();
