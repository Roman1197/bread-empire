/* languages: phone language picked, existing players stay Russian, menu switch, Hebrew right-to-left, no Russian left on screen */
const { chromium } = require('playwright');
let fails = 0;
const check = (ok, name, info) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + info : '')); };
const CYR = /[А-Яа-яЁё]/;
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const mk = async (locale, init) => {
    const ctx = await b.newContext({ locale, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    if (init) await ctx.addInitScript(init);
    const p = await ctx.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    return p;
  };
  // texts that the player can see on many screens
  const visibleRussian = p => p.evaluate(async () => {
    const g = __g, S = g.S, bad = new Set();
    S.daily.last = g.dayKey();
    const scan = () => { const t = document.body.innerText; for (const line of t.split('\n')) if (/[А-Яа-яЁё]/.test(line) && line.trim() !== 'Русский') bad.add(line.trim().slice(0, 70)); };
    scan();
    for (let i = 0; i < 6; i++) { S.ch[i].unlocked = true; S.ch[i].procs[0].built = true; S.ch[i].procs[1].built = true; }
    S.gold = 5; S.money = 1e12; g.syncWorkers(true);
    for (const tab of ['hero', 'farm', 'team', 'biz', 'gold', 'prem']) {
      g.setShop(true); const tb = document.querySelector('.tab[data-tab="' + tab + '"]'); if (tb) tb.click();
      await new Promise(r => setTimeout(r, 120)); scan();
    }
    g.setShop(false);
    g.openMenu(); await new Promise(r => setTimeout(r, 100)); scan(); document.querySelector('.mbtn.main').click();
    S.goal = 8; S.daily.last = ''; g.openDaily(); await new Promise(r => setTimeout(r, 100)); scan(); document.querySelector('.mbtn.main').click(); S.daily.last = g.dayKey(); await new Promise(r => setTimeout(r, 350));
    g.EV.preview = true; g.evTick(); g.openEvent(); await new Promise(r => setTimeout(r, 100)); scan(); document.querySelector('.mbtn.main').click(); await new Promise(r => setTimeout(r, 350));
    g.openAch(); await new Promise(r => setTimeout(r, 100)); scan(); document.querySelector('.mbtn.main').click(); await new Promise(r => setTimeout(r, 350));
    S.runEarned = g.PRESTIGE_BASE * 4; g.openPrestige(); await new Promise(r => setTimeout(r, 100)); scan(); document.querySelectorAll('.mbtn')[1].click(); await new Promise(r => setTimeout(r, 350));
    S.autoRate = 50; g.applyOffline(3600); await new Promise(r => setTimeout(r, 100)); scan(); document.querySelector('.mbtn').click();
    for (let k = 0; k < 40; k++) { S.goal = k; await new Promise(r => setTimeout(r, 0)); g.update(1 / 30); scan(); }
    const o = g.newOrder(); g.startFair('bread'); await new Promise(r => setTimeout(r, 300)); scan();
    return [...bad];
  });

  // 1. English phone, new player
  const p1 = await mk('en-US');
  await p1.goto('file:///home/claude/game/index.html?debug&shopdemo', { waitUntil: 'domcontentloaded' }); await p1.waitForTimeout(500);
  const t1 = await p1.evaluate(() => ({ lang: document.documentElement.lang, play: document.getElementById('playLabel').textContent, h1: document.querySelector('#start h1').textContent, title: document.title }));
  check(t1.lang === 'en' && t1.play === 'Play' && t1.h1 === 'Bread Empire', '1a English phone: English game', JSON.stringify(t1));
  await p1.screenshot({ path: '/tmp/shots/l_en_title.png' });
  await p1.click('#bPlay', { force: true }); await p1.waitForTimeout(300);
  const left1 = await visibleRussian(p1);
  check(left1.length === 0, '1b no Russian text left on English screens', JSON.stringify(left1));
  await p1.evaluate(() => { const g = __g; g.setShop(true); document.querySelector('.tab[data-tab="farm"]').click(); });
  await p1.waitForTimeout(250);
  await p1.screenshot({ path: '/tmp/shots/l_en_shop.png' });

  // 2. Hebrew phone: right-to-left
  const p2 = await mk('he-IL');
  await p2.goto('file:///home/claude/game/index.html?debug&shopdemo', { waitUntil: 'domcontentloaded' }); await p2.waitForTimeout(500);
  const t2 = await p2.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir, play: document.getElementById('playLabel').textContent }));
  check(t2.lang === 'he' && t2.dir === 'rtl' && t2.play === 'לשחק', '2a Hebrew phone: Hebrew, right-to-left', JSON.stringify(t2));
  await p2.click('#bPlay', { force: true }); await p2.waitForTimeout(300);
  await p2.evaluate(() => { const g = __g; g.setPaused(true); g.S.ch[0].procs[0].built = true; g.P.x = -250; g.P.y = -60; for (let i = 0; i < 60; i++) g.update(1 / 30); g.render(); });
  await p2.waitForTimeout(200);
  await p2.screenshot({ path: '/tmp/shots/l_he_game.png' });
  const left2 = await visibleRussian(p2);
  check(left2.length === 0, '2b no Russian text left on Hebrew screens', JSON.stringify(left2));
  await p2.evaluate(() => { const g = __g; g.setShop(true); document.querySelector('.tab[data-tab="team"]').click(); });
  await p2.waitForTimeout(250);
  await p2.screenshot({ path: '/tmp/shots/l_he_shop.png' });

  // 3. existing Russian player on an English phone keeps Russian; menu switch changes language and keeps progress
  const p3 = await mk('en-US', () => { if (!sessionStorage.getItem('x')) { localStorage.setItem('bread-empire-v1', JSON.stringify({ v: 1, ch: [], money: 1234, intro: true, saved: Date.now() })); sessionStorage.setItem('x', '1'); } });
  await p3.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' }); await p3.waitForTimeout(500);
  const t3 = await p3.evaluate(() => document.documentElement.lang);
  check(t3 === 'ru', '3a existing player keeps Russian', t3);
  await p3.click('#bPlay', { force: true }); await p3.waitForTimeout(300);
  await p3.evaluate(() => __g.openMenu()); await p3.waitForTimeout(200);
  await Promise.all([p3.waitForNavigation(), p3.click('.langs .lg[data-lang="en"]')]);
  await p3.waitForTimeout(500);
  const t4 = await p3.evaluate(() => ({ lang: document.documentElement.lang, play: document.getElementById('playLabel').textContent }));
  check(t4.lang === 'en' && t4.play === 'Continue', '3b menu switch: English after reload, save kept', JSON.stringify(t4));

  const errs = [...p1.errs, ...p2.errs, ...p3.errs];
  check(errs.length === 0, '4 no page errors', errs.join('\n'));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
