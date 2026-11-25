/* app notifications (mocked plugin): permission once after the tutorial, planned on background, cleared on return, switch */
const { chromium } = require('playwright');
let fails = 0;
const check = (ok, name, info) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + info : '')); };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await ctx.addInitScript(() => {
    window.__n = { asked: 0, sched: [], cancels: 0 };
    const LocalNotifications = {
      checkPermissions: async () => ({ display: 'prompt' }),
      requestPermissions: async () => { __n.asked++; return { display: 'granted' }; },
      schedule: async o => { __n.sched.push(o.notifications.map(n => ({ id: n.id, title: n.title, body: n.body, at: +n.schedule.at }))); },
      cancel: async () => { __n.cancels++; },
    };
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { LocalNotifications } };
    window.BREAD_APP = { admob: {}, revenuecat: {}, firebase: null };
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(400);
  await p.click('#bPlay', { force: true }); await p.waitForTimeout(1200);
  const a0 = await p.evaluate(() => __n.asked);
  check(a0 === 0, '1 no permission request during the first steps');
  await p.evaluate(() => { const g = __g; g.S.goal = 6; g.S.ch[0].procs[0].built = true; g.S.ch[0].procs[1].built = true; g.S.autoRate = 40; });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const m = document.getElementById('modal'); if (m.classList.contains('on')) document.querySelector('#mbox .mbtn.main').click(); });
  await p.waitForTimeout(1500);
  const a1 = await p.evaluate(() => __n.asked);
  check(a1 === 1, '2 permission asked once, after the tutorial', a1);

  const hide = v => p.evaluate(v => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, v);
  await hide(true); await p.waitForTimeout(300);
  const s = await p.evaluate(() => __n.sched[__n.sched.length - 1] || []);
  const now = Date.now(), farm = s.find(x => x.id === 101), gift = s.find(x => x.id === 102);
  check(farm && /\$/.test(farm.body) && Math.abs(farm.at - (now + 3 * 3600e3)) < 60e3, '3 going to the background plans "farm earned $X" in 3 hours', JSON.stringify(farm));
  const gd = gift && new Date(gift.at);
  check(gift && (gd.getHours() === 18 || gd.getHours() === 10) && gift.at > now, '4 and a daily-gift reminder at 18:00 or 10:00', gift && (gift.title + ' @ ' + gd.toString().slice(0, 21)));
  const c0 = await p.evaluate(() => __n.cancels);
  await hide(false); await p.waitForTimeout(300);
  check((await p.evaluate(() => __n.cancels)) > c0, '5 coming back clears the reminders');

  const r6 = await p.evaluate(() => {
    const g = __g, S = g.S, at = (h, m) => { const d = new Date(); d.setHours(h, m, 0, 0); return d; };
    S.daily.last = ''; const morning = new Date(g.giftTime(at(9, 0))).getHours(), late = new Date(g.giftTime(at(17, 30)));
    S.daily.last = g.dayKey(); S.daily.streak = 1; const claimed = new Date(g.giftTime(at(9, 0)));
    return { morning, late: [late.getDate() !== new Date().getDate(), late.getHours()], claimed: [claimed.getDate() !== new Date().getDate(), claimed.getHours()] };
  });
  check(r6.morning === 18 && r6.late[0] && r6.late[1] === 10 && r6.claimed[0] && r6.claimed[1] === 10, '6 gift reminder time: 18:00 today, or 10:00 tomorrow when too late or already taken', JSON.stringify(r6));

  // switch off
  await p.evaluate(() => __g.openMenu()); await p.waitForTimeout(200);
  await p.click('#mbox .mbtn >> text=Уведомления: включены'); await p.waitForTimeout(200);
  const n0 = await p.evaluate(() => __n.sched.length);
  await hide(true); await p.waitForTimeout(300); await hide(false);
  const n1 = await p.evaluate(() => ({ n: __n.sched.length, off: __g.S.notif }));
  check(n1.n === n0 && n1.off === false, '7 switch off: nothing planned', JSON.stringify(n1));
  await p.evaluate(() => { const g = __g; g.S.notif = true; g.S.notifAsked = true; g.applyOffline && 0; });
  // English text
  check(errs.length === 0, '8 no page errors', errs.join('\n'));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
