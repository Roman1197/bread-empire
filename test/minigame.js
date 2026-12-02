/* tap a built workshop to play a mini-game there: it opens, plays, pays out, and has a cooldown */
const { chromium } = require('playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(400);
  await p.click('#bPlay', { force: true }); await p.waitForTimeout(300);
  const g = (f, a) => p.evaluate(f, a);
  await g(() => { const G = __g; G.S.daily.last = G.dayKey(); G.achAllDone(); G.S.intro = true; G.S.money = 1e12; G.S.totalEarned = 1e12; G.S.stats = G.S.stats || {}; G.S.ch[0].procs[0].built = true; G.S.ch[0].procs[0].built = true; });
  /* a built workshop: find its place on the screen and tap it */
  const spot = await g(() => { const G = __g; const pr = G.W.procs[0][0]; pr.st.built = true; pr.style = 'barn'; G.setPaused(true);
    const s = G.worldToScreen(pr.fp.x0 + (pr.fp.x1 - pr.fp.x0) / 2, pr.fp.y0 + (pr.fp.y1 - pr.fp.y0) / 2); return { x: s.x, y: s.y }; });
  /* tap empty grass first: nothing opens */
  const empty = await g(() => { const G = __g; const s = G.worldToScreen(-1400, -900); return { x: s.x, y: s.y }; });
  await p.mouse.click(empty.x, empty.y); await p.waitForTimeout(150);
  ok(!(await p.$('#mini.on')), 'tapping empty grass opens nothing');
  await p.mouse.click(spot.x, spot.y); await p.waitForTimeout(200);
  ok(await p.$('#mini.on'), 'tapping a built workshop opens its mini-game');
  const title = await p.textContent('#mini .mgt b');
  console.log('title:', title);
  ok(/·/.test(title), 'the game shows the workshop name and the game');
  /* timing: stop in the green zone on each of the five rounds */
  let money0 = await g(() => __g.S.money);
  for (let r = 0; r < 5; r++) {
    await g(() => { const st = __g.MINI.st; st.pos = st.zc; });
    await p.mouse.click(spot.x, spot.y + 2).catch(() => {});   /* a tap on the canvas */
    await p.evaluate(() => { const cv = document.querySelector('#mini canvas'); const r = cv.getBoundingClientRect(); cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true })); });
    await p.waitForTimeout(800);
    if (r === 2) { await p.waitForTimeout(100); await p.screenshot({ path: '/tmp/mini_timing.png' }); }
  }
  await p.waitForTimeout(300);
  const res = await p.textContent('#mini .mgr').catch(() => '');
  console.log('result:', res);
  ok(/Результат/.test(res) && /Заработано/.test(res), 'the game ends with a result and a payout');
  const money1 = await g(() => __g.S.money);
  ok(money1 > money0, 'the payout is added to money (' + money0 + ' -> ' + money1 + ')');
  await p.screenshot({ path: '/tmp/mini_result.png' });
  await p.click('#mini .mgr button'); await p.waitForTimeout(150);
  ok(!(await p.$('#mini.on')), 'the close button closes the game');
  /* cooldown: the same workshop cannot be played again right away */
  await p.mouse.click(spot.x, spot.y); await p.waitForTimeout(200);
  ok(!(await p.$('#mini.on')), 'the same workshop is on cooldown right after playing');
  /* the catch game: basket moves, items fall; ends with a payout */
  await g(() => { const G = __g; G.S.mg = {}; const pr = Object.assign({}, G.W.procs[1][0], { style: 'house' }); G.openMini(pr); });
  await p.waitForTimeout(150);
  ok(await p.$('#mini.on'), 'the catch game opens for a house');
  await p.mouse.move(120, 300); await p.mouse.down(); await p.mouse.move(200, 320, { steps: 4 }); await p.mouse.up();
  await p.waitForTimeout(2200);
  const st1 = await g(() => ({ kind: __g.MINI.kind, items: __g.MINI.st.items.length, time: __g.MINI.st.time }));
  ok(st1.kind === 'catch' && st1.time < 30, 'the catch game runs (' + st1.items + ' items, ' + Math.ceil(st1.time) + ' s left)');
  await p.screenshot({ path: '/tmp/mini_catch.png' });
  await g(() => { __g.MINI.st.time = 0.01; });
  await p.waitForTimeout(300);
  ok(await p.$('#mini .mgr button'), 'the catch game ends with a result');
  await p.click('#mini .mgr button'); await p.waitForTimeout(100);
  /* the whack game: tapping the popped animal scores */
  await g(() => { __g.openMini(Object.assign({}, __g.W.procs[1][1], { style: 'windmill' })); });
  await p.waitForTimeout(150);
  await g(() => { const st = __g.MINI.st; st.ups = [{ h: 4, pop: 5, a: '🐔', fox: false }]; st.next = 99; });
  await p.evaluate(() => { const cv = document.querySelector('#mini canvas'); const r = cv.getBoundingClientRect(); cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: r.left + r.width * 0.5, clientY: r.top + r.height * 0.5, bubbles: true })); });
  const hits = await g(() => __g.MINI.st.hit);
  ok(hits === 1, 'tapping the popped animal scores (' + hits + ')');
  await g(() => { __g.MINI.st.time = 0.01; }); await p.waitForTimeout(300);
  ok(await p.$('#mini .mgr button'), 'the whack game ends with a result');
  await p.screenshot({ path: '/tmp/mini_whack.png' });
  await p.click('#mini .mgr button'); await p.waitForTimeout(100);
  ok(!errs.length, 'no errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS');
})();
