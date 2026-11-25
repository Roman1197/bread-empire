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
  await p.waitForTimeout(500);
  await p.click('#bPlay', { force: true });
  await p.waitForTimeout(300);
  // ---- touch drag via CDP
  const cdp = await ctx.newCDPSession(p);
  const x0 = await p.evaluate(() => __g.P.x);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 250, y: 650, id: 1 }] });
  for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 250 - i * 14, y: 650, id: 1 }] }); await p.waitForTimeout(100); }
  await p.waitForTimeout(600);
  const x1 = await p.evaluate(() => __g.P.x);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.waitForTimeout(300);
  const x2 = await p.evaluate(() => __g.P.x);
  console.log('touch drag: x0', Math.round(x0), 'x during drag', Math.round(x1), 'x after release', Math.round(x2), '=> moved left:', x1 < x0 - 40);
  // ---- save & reload
  await p.evaluate(() => { __g.S.money = 777; __g.S.autoRate = 50; __g.S.upg.offl = 0; __g.saveGame(); });
  await p.addInitScript(() => { try { const k = 'bread-empire-v1'; const raw = localStorage.getItem(k); if (raw && !window.__shifted) { const o = JSON.parse(raw); o.saved = Date.now() - 2 * 3600 * 1000; localStorage.setItem(k, JSON.stringify(o)); } } catch (e) {} });
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(500);
  const label = await p.textContent('#playLabel');
  const info = await p.textContent('#startInfo');
  console.log('after reload: label=', label, '| info=', info);
  await p.screenshot({ path: '/tmp/shots/g_continue.png' });
  await p.click('#bPlay', { force: true });
  await p.waitForTimeout(700);
  const mon = await p.evaluate(() => Math.round(__g.S.money));
  console.log('money after offline claim (777 + 50*7200*0.35 = 126777 expected):', mon);
  await p.screenshot({ path: '/tmp/shots/h_offline.png' });
  await p.evaluate(() => document.getElementById('modal').classList.remove('on'));
  // ---- unlock chain 1 through the pad
  await p.evaluate(() => {
    const g = __g, S = g.S;
    S.ch[0].procs[0].built = true; S.ch[0].procs[1].built = true; S.money = 50000; S.runEarned = 60000;
    g.setPaused(true);
    for (let i = 0; i < 20; i++) g.update(1 / 30);
    const pd = g.W.pads.find(x => x.id === 'u1');
    g.P.x = pd.x; g.P.y = pd.y; g.P.vx = 0; g.P.vy = 0;
    g.setPaused(false);
  });
  await p.waitForTimeout(500);
  await p.screenshot({ path: '/tmp/shots/i_unlocking.png' });
  await p.waitForTimeout(1800);
  const u1 = await p.evaluate(() => ({ unl: __g.S.ch[1].unlocked, trees: __g.W.trees.filter(t => t.ch === 1).length }));
  console.log('chain1 unlocked:', JSON.stringify(u1));
  await p.evaluate(() => { __g.P.x = 330; __g.P.y = 60; });
  await p.waitForTimeout(1500);
  await p.screenshot({ path: '/tmp/shots/j_chain1.png' });
  // ---- chain 2: unlock + look at it
  await p.evaluate(() => {
    const g = __g, S = g.S;
    S.ch[1].procs[0].built = true; S.ch[1].procs[1].built = true; S.money = 1e7; S.runEarned = 1.4e6;
    g.setPaused(true); for (let i = 0; i < 20; i++) g.update(1 / 30);
    const pd = g.W.pads.find(x => x.id === 'u2'); g.P.x = pd.x; g.P.y = pd.y; g.P.vx = 0; g.P.vy = 0; g.setPaused(false);
  });
  await p.waitForTimeout(2500);
  await p.evaluate(() => { __g.P.x = 0; __g.P.y = 420; });
  await p.waitForTimeout(1500);
  await p.screenshot({ path: '/tmp/shots/k_chain2.png' });
  // ---- prestige via UI
  await p.evaluate(() => { __g.S.runEarned = 1.4e6; });
  await p.click('#bShop'); await p.waitForTimeout(500);
  await p.evaluate(() => { document.querySelector('.tab[data-tab="gold"]') && 0; });
  const hasGold = await p.$('.tab[data-tab="gold"]');
  console.log('gold tab present:', !!hasGold);
  if (hasGold) { await p.click('.tab[data-tab="gold"]'); await p.waitForTimeout(400); await p.screenshot({ path: '/tmp/shots/l_gold.png' }); await p.click('#bPrestige'); await p.waitForTimeout(400); await p.screenshot({ path: '/tmp/shots/m_prestige_modal.png' }); }
  console.log('errors:', errs.length ? '\n' + errs.join('\n') : 'none');
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
