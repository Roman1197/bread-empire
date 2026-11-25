const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  fs.mkdirSync('/tmp/shots', { recursive: true });
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errs.push(m.text()); });
  p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(600);
  await p.screenshot({ path: '/tmp/shots/a_start.png' });
  await p.click('#bPlay', { force: true });
  await p.waitForTimeout(400);
  // mid-game chain 0 scenario
  await p.evaluate(() => {
    const g = __g, S = g.S;
    S.ch[0].procs[0].built = true; S.ch[0].procs[1].built = true;
    for (let i = 0; i < 3; i++) g.buyUpg('hh0', true);
    g.buyUpg('hc1_0', true); g.buyUpg('hc2_0', true);
    S.upg.plots0 = 3; S.upg.cap = 4; S.goal = 9; S.money = 4200; S.runEarned = 9000; S.totalEarned = 9000;
    g.setPaused(true);
    for (let i = 0; i < 30 * 40; i++) { g.inp.x = 0; g.inp.y = 0; g.update(1 / 30); }
    g.P.x = -230; g.P.y = -120;
    for (let i = 0; i < 30 * 2; i++) g.update(1 / 30);
    g.setPaused(false);
  });
  await p.waitForTimeout(1200);
  await p.screenshot({ path: '/tmp/shots/b_mid.png' });
  await p.click('#bShop');
  await p.waitForTimeout(700);
  await p.screenshot({ path: '/tmp/shots/c_shop_hero.png' });
  await p.click('.tab[data-tab="team"]');
  await p.waitForTimeout(300);
  await p.screenshot({ path: '/tmp/shots/d_shop_team.png' });
  await p.click('.tab[data-tab="farm"]');
  await p.waitForTimeout(300);
  await p.screenshot({ path: '/tmp/shots/e_shop_farm.png' });
  await p.click('#bClose');
  await p.waitForTimeout(500);
  await p.click('#bMenu');
  await p.waitForTimeout(400);
  await p.screenshot({ path: '/tmp/shots/f_menu.png' });
  console.log('errors:', errs.length ? '\n' + errs.join('\n') : 'none');
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
