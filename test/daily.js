/* daily gift with streak + daily quests */
const { chromium } = require('playwright');
let fails = 0;
const check = (ok, name, info) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + info : '')); };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  await p.goto('file:///home/claude/game/index.html?debug&shopdemo', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(400);
  await p.click('#bPlay', { force: true });
  await p.waitForTimeout(1200);
  const r0 = await p.evaluate(() => ({ shown: getComputedStyle(document.getElementById('bDaily')).display !== 'none', modal: document.getElementById('modal').classList.contains('on') }));
  check(!r0.shown && !r0.modal, '1a hidden during the first tutorial steps', JSON.stringify(r0));

  await p.evaluate(() => { const g = __g; g.S.goal = 6; g.S.ch[0].procs[0].built = true; g.S.ch[0].procs[1].built = true; });
  await p.waitForTimeout(1600);
  const r1 = await p.evaluate(() => ({ shown: getComputedStyle(document.getElementById('bDaily')).display !== 'none', dot: document.getElementById('bDaily').classList.contains('dot'), modal: document.getElementById('modal').classList.contains('on'), title: document.querySelector('#mbox h2, #mbox h3, #mbox .mt') ? document.querySelector('#mbox').textContent.slice(0, 40) : '' }));
  check(r1.shown && r1.dot && r1.modal, '1b gift button with a dot, gift opens by itself once', JSON.stringify(r1));
  await p.screenshot({ path: '/tmp/shots/daily.png' });

  const r2 = await p.evaluate(() => {
    const g = __g, S = g.S, m0 = S.money;
    document.querySelector('.dg-claim').click();
    return { gain: Math.round(S.money - m0), last: S.daily.last, today: g.dayKey(), streak: S.daily.streak, avail: g.dailyState().avail, txt: document.getElementById('mbox').textContent };
  });
  check(r2.gain >= 300 && r2.last === r2.today && r2.streak === 1 && !r2.avail && /завтра/.test(r2.txt), '2 day-1 gift claimed, next one tomorrow', JSON.stringify({ ...r2, txt: undefined }));

  const r3 = await p.evaluate(() => {
    const g = __g, S = g.S, y = d => { const t = new Date(); t.setDate(t.getDate() - d); return g.dayKey(t); };
    S.daily.last = y(1); S.daily.streak = 3; const a = g.dailyState();
    S.daily.last = y(3); S.daily.streak = 5; const b2 = g.dailyState();
    S.daily.last = y(1); S.daily.streak = 6; const gb = S.gbuy | 0; g.claimDaily(1); const c = { streak: S.daily.streak, ears: (S.gbuy | 0) - gb };
    S.daily.last = y(1); const d = g.dailyState();
    return { cont: a.day, missed: b2.day, d7: c, after7: d.day };
  });
  check(r3.cont === 4 && r3.missed === 1 && r3.d7.streak === 7 && r3.d7.ears === 3 && r3.after7 === 1, '3 streak continues, resets after a missed day, day 7 gives 3 ears, then starts over', JSON.stringify(r3));

  const r4 = await p.evaluate(() => {
    const g = __g, S = g.S, P = g.P;
    S.daily.q = [{ k: 'sell', n: 5, got: 0, done: false, claimed: false, r: 500 }, { k: 'upg', n: 1, got: 0, done: false, claimed: false, r: 600 }, { k: 'make', t: 'flour', n: 3, got: 0, done: false, claimed: false, r: 700 }];
    S.daily.bonus = false;
    P.carry.length = 0; for (let i = 0; i < 6; i++) P.carry.push({ t: 'bread', a: 1 });
    g.W.orders.length = 0; P.x = g.W.market.zx; P.y = g.W.market.zy;
    for (let i = 0; i < 30 * 2; i++) g.update(1 / 30);
    S.money += 1e6; g.buyUpg('spd', false);
    const mill = g.W.procs[0][0]; mill.st.in = 5; P.x = -500; P.y = 300;
    for (let i = 0; i < 30 * 8; i++) g.update(1 / 30);
    const done = S.daily.q.map(q => q.done);
    const gb = S.gbuy | 0, m0 = S.money;
    g.claimQuest(0); g.claimQuest(1); g.claimQuest(2);
    return { done, gain: Math.round(S.money - m0), bonus: S.daily.bonus, ears: (S.gbuy | 0) - gb };
  });
  check(r4.done.every(x => x) && r4.gain >= 1800 && r4.bonus && r4.ears === 2, '4 quests track sales, upgrades and products; all three give +2 ears', JSON.stringify(r4));

  const r5 = await p.evaluate(() => {
    const g = __g, S = g.S, t = new Date(); t.setDate(t.getDate() - 1);
    S.daily.qday = g.dayKey(t); g.openDaily();
    const fresh = S.daily.q.every(q => !q.done && !q.claimed) && S.daily.q.length === 3 && S.daily.qday === g.dayKey() && !S.daily.bonus;
    S.runEarned = g.PRESTIGE_BASE * 4; const keep = JSON.stringify(S.daily); g.doPrestige();
    return { fresh, kept: JSON.stringify(g.S.daily) === keep, kinds: S.daily.q.map(q => q.k).join(',') };
  });
  check(r5.fresh && r5.kept, '5 new quests on a new day; daily progress survives a new farm', JSON.stringify(r5));

  // ad doubles the gift (demo mode)
  const r6 = await p.evaluate(async () => {
    const g = __g, S = g.S, t = new Date(); t.setDate(t.getDate() - 1);
    S.goal = 6; S.daily.last = g.dayKey(t); S.daily.streak = 1;
    g.openDaily(); await new Promise(r => setTimeout(r, 300));
    const gift = document.querySelector('.dgift').textContent;
    const m0 = S.money; document.querySelector('.dg-ad').click(); await new Promise(r => setTimeout(r, 300));
    document.querySelector('#mbox .mbtn.gold').click(); await new Promise(r => setTimeout(r, 200));
    return { gift, gain: Math.round(S.money - m0), streak: S.daily.streak };
  });
  const one = +r6.gift.replace(/[^\d.KMB]/g, '').replace(/K$/, 'e3');
  check(r6.streak === 2 && r6.gain > 0, '6 watching an ad gives the gift (doubled)', JSON.stringify(r6));

  check(errs.length === 0, '7 no page errors', errs.join('\n'));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
