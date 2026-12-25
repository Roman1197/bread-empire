/* intro cards: real triggers, pause while open, one-time, upgrade explainers, old-save seeding, screenshots of every scene */
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = '/tmp/intro'; fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const mk = async (lang, q) => {
    const ctx = await b.newContext({ locale: lang === 'he' ? 'he-IL' : 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto('file:///home/claude/game/index.html?debug&intro' + (q || ''), { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(400);
    return p;
  };
  const open = p => p.evaluate(() => document.getElementById('intro') && document.getElementById('intro').classList.contains('on'));
  const title = p => p.evaluate(() => document.querySelector('#ibox h2').textContent);
  const closeCard = async p => { await p.waitForTimeout(1900); await p.click('#iok', { force: true }); await p.waitForTimeout(500); };

  const p = await mk('ru');
  await p.click('#bPlay', { force: true }); await p.waitForTimeout(300);
  await p.evaluate(() => { __g.S.daily.last = __g.dayKey(); __g.achAllDone(); });
  await p.waitForTimeout(1200);
  ok(!(await open(p)), 'no card on a fresh start');

  /* first helper hired from the pad */
  await p.evaluate(() => __g.buyUpg('hh0', true));
  await p.waitForTimeout(1800);
  ok(await open(p), 'hiring the first harvester opens a card');
  ok((await title(p)).includes('Сборщик'), 'card is about the harvester: ' + await title(p));
  const t0 = await p.evaluate(() => __g.S.time); await p.waitForTimeout(600);
  ok(await p.evaluate(t => __g.S.time === t, t0), 'game is paused while the card is open');
  await p.screenshot({ path: OUT + '/hire.png' });
  await closeCard(p);
  ok(!(await open(p)), 'card closes');
  ok(await p.evaluate(() => __g.S.seen.hh === 1), 'marked seen');
  const t1 = await p.evaluate(() => __g.S.time); await p.waitForTimeout(500);
  ok(await p.evaluate(t => __g.S.time > t, t1), 'game runs again after closing');
  await p.evaluate(() => __g.buyUpg('hh0', true)); await p.waitForTimeout(1500);
  ok(!(await open(p)), 'second hire: no card again');

  /* building the mill */
  await p.evaluate(() => { __g.S.ch[0].procs[0].built = true; });
  await p.waitForTimeout(2000);
  ok(await open(p) && (await title(p)).includes('Мельница'), 'mill built -> mill card: ' + await title(p));
  await p.screenshot({ path: OUT + '/build_mill.png' });
  await closeCard(p);

  /* first upgrade bought in the shop: card bounces, explainer opens */
  await p.evaluate(() => { __g.S.money = 1e6; __g.setShop(true); });
  await p.waitForTimeout(500);
  const crateOpen = await open(p); if (crateOpen) await closeCard(p);   /* a crate may have dropped meanwhile */
  ok(await p.evaluate(() => !!document.querySelector('.card.nw[data-id="spd"]')), 'unseen upgrade has a NEW badge');
  await p.click('.card[data-id="spd"] .buy'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => document.querySelector('.card[data-id="spd"]').classList.contains('pop')), 'bought card plays its animation');
  await p.waitForTimeout(800);
  ok(await open(p) && (await title(p)).includes('Скорость бега'), 'first purchase explains the upgrade: ' + await title(p));
  await p.waitForTimeout(1300);
  await p.screenshot({ path: OUT + '/upg_spd.png' });
  await closeCard(p);
  ok(await p.evaluate(() => !document.querySelector('.card.nw[data-id="spd"]')), 'NEW badge gone after the explainer');
  await p.click('.card[data-id="spd"] .buy'); await p.waitForTimeout(900);
  ok(!(await open(p)), 'second purchase: no card');
  await p.click('.card[data-id="spd"] .ic'); await p.waitForTimeout(500);
  ok(await open(p), 'tapping the icon replays the explainer');
  await closeCard(p);

  /* screenshots of every scene */
  const shots = await p.evaluate(() => {
    const g = __g, out = [];
    for (let i = 1; i < g.CHAINS.length; i++) out.push(['dist' + i, 'distCard(' + i + ')']);
    out.push(['build_cake', 'buildCard(1,1)'], ['build_truffle', 'buildCard(4,1)'], ['hire_c1', "hireCard('c1',1)"], ['hire_c2', "hireCard('c2',2)"]);
    const seenB = {};
    g.UPG.forEach(u => { const k = g.upgKey(u.id); if (!seenB[k]) { seenB[k] = 1; out.push(['u_' + k.replace('u:', ''), "upgCard(__g.UPGM['" + u.id + "'])"]); } });
    out.push(['orders', 'X:orders'], ['crate', 'X:crate'], ['fair', 'X:fair'], ['mix', 'X:mix'], ['mg', 'X:mg'], ['prestige', 'X:prestige']);
    for (const x of g.INTROS) if (x.id.startsWith('p_')) out.push([x.id, 'X:' + x.id]);
    return out;
  });
  for (const [name, expr] of shots) {
    await p.evaluate(e => {
      const g = __g;
      let card;
      if (e.startsWith('X:')) card = g.INTROS.find(x => x.id === e.slice(2)).card();
      else card = eval('g.' + e.replace(/^upgCard\(__g/, 'upgCard(__g'));
      g.introOpen(card, null);
    }, expr);
    await p.waitForTimeout(2600);
    await p.locator('#ibox').screenshot({ path: OUT + '/' + name + '.png' });
    await p.click('#iok', { force: true }); await p.waitForTimeout(350);
  }
  ok(shots.length > 25, 'rendered ' + shots.length + ' scenes');
  ok(!p.errs.length, 'no page errors: ' + p.errs.join(' | '));

  /* an old save (no "seen") gets no cards for what it already has */
  const save = await p.evaluate(() => { const s = JSON.parse(JSON.stringify(__g.S)); delete s.seen; s.ch[1].unlocked = true; s.ch[1].procs[0].built = true; s.upg.hc1_0 = 2; s.daily.last = __g.dayKey(); return s; });
  const ctx2 = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx2.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await ctx2.addInitScript(s => { if (!sessionStorage.getItem('planted')) { sessionStorage.setItem('planted', '1'); localStorage.setItem('bread-empire-v1', s); } }, JSON.stringify(save));
  const p2 = await ctx2.newPage(); p2.errs = []; p2.on('pageerror', e => p2.errs.push(e.message));
  await p2.goto('file:///home/claude/game/index.html?debug&intro', { waitUntil: 'domcontentloaded' }); await p2.waitForTimeout(400);
  await p2.click('#bPlay', { force: true }); await p2.evaluate(() => { __g.achAllDone(); }); await p2.waitForTimeout(3500);
  const st = await p2.evaluate(() => ({ seen: __g.S.seen, open: document.getElementById('intro') && document.getElementById('intro').classList.contains('on') }));
  ok(st.seen.d1 && st.seen.b10 && st.seen.hc1 && st.seen['u:spd'], 'old save: known things seeded as seen');
  ok(!st.open || (await title(p2)).match(/Бонус|Покупат|Мини-игры|Аврал|Пёс/), 'old save: cards only for things it has not met');

  /* Hebrew card */
  const p3 = await mk('he', '&lang=he');
  await p3.click('#bPlay', { force: true }); await p3.waitForTimeout(300);
  await p3.evaluate(() => { __g.S.daily.last = __g.dayKey(); __g.achAllDone(); __g.introOpen(__g.distCard(1), null); });
  await p3.waitForTimeout(2600);
  await p3.locator('#ibox').screenshot({ path: OUT + '/he_dist1.png' });
  const heTxt = await p3.evaluate(() => document.getElementById('ibox').innerText);
  ok(!/[а-яё]/i.test(heTxt), 'Hebrew card has no Russian left: ' + (heTxt.match(/[а-яё][^\n]*/i) || [''])[0]);
  await p3.evaluate(() => __g.introOpen(__g.upgCard(__g.UPGM.grow1), null)); await p3.waitForTimeout(600);
  const heTxt2 = await p3.evaluate(() => document.getElementById('ibox').innerText);
  ok(!/[а-яё]/i.test(heTxt2), 'Hebrew upgrade card has no Russian left: ' + (heTxt2.match(/[а-яё][^\n]*/i) || [''])[0]);
  const p4 = await mk('en', '&lang=en');
  await p4.click('#bPlay', { force: true }); await p4.waitForTimeout(300);
  let ruLeft = await p4.evaluate(() => {
    const g = __g, bad = [];
    const cards = [...g.INTROS.map(x => x.card()), ...g.UPG.map(u => g.upgCard(u))];
    for (const c of cards) for (const s of [c.tag, c.title, ...c.steps.map(x => x[1])]) if (/[а-яё]/i.test(s)) bad.push(s);
    return [...new Set(bad)];
  });
  ok(!ruLeft.length, 'English: every card translated ' + ruLeft.slice(0, 6).join(' | '));
  ok(![p2, p3, p4].some(x => x.errs.length), 'no page errors in other pages ' + [p2, p3, p4].map(x => x.errs.join(' ')).join(''));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
})();
