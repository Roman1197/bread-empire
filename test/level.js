/* player levels: XP from tasks, level-ups with rewards, endless tasks after the story, old-save seeding, new farm keeps the level */
const { chromium } = require('playwright');
const fs = require('fs'); const OUT = '/tmp/level'; fs.mkdirSync(OUT, { recursive: true });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const mk = async (q, lang, save) => {
    const ctx = await b.newContext({ locale: lang === 'he' ? 'he-IL' : 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    if (save) await ctx.addInitScript(s => { if (!sessionStorage.getItem('p')) { sessionStorage.setItem('p', '1'); localStorage.setItem('bread-empire-v1', s); } }, JSON.stringify(save));
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto('file:///home/claude/game/index.html?debug' + (q || ''), { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(400);
    await p.click('#bPlay', { force: true }); await p.waitForTimeout(300);
    await p.evaluate(() => { __g.S.daily.last = __g.dayKey(); __g.achAllDone(); });
    return p;
  };
  const g = (p, f, a) => p.evaluate(f, a);

  const p = await mk('');
  ok(await g(p, () => __g.S.lv === 1 && __g.S.xp === 0), 'new player starts at level 1');
  ok(await g(p, () => document.getElementById('goalLbl').textContent.includes('+20 XP')), 'task card shows the XP it gives');
  await g(p, () => { __g.S.stats.harvested = 10; });
  await p.waitForTimeout(800);
  ok(await g(p, () => __g.S.goal === 1 && __g.S.xp === 20), 'first task done -> +20 XP');
  await p.waitForTimeout(1200);
  ok(await g(p, () => document.querySelectorAll('.xpf').length === 0 && document.getElementById('bLevel').style.getPropertyValue('--p') === '25'), 'stars flew to the badge, ring at 25%');

  /* level-up rewards */
  const r = await g(p, () => { const s = __g.S, m0 = s.money, e0 = s.gbuy | 0; __g.addXP(__g.xpNeed(1) - s.xp); return { lv: s.lv, xp: s.xp, coins: s.money - m0, ears: (s.gbuy | 0) - e0 }; });
  ok(r.lv === 2 && r.xp === 0 && r.coins >= 200, 'level 2 reached, coins given ' + JSON.stringify(r));
  const r5 = await g(p, () => { const s = __g.S, e0 = s.gbuy | 0; let need = 0; for (let l = s.lv; l < 5; l++) need += __g.xpNeed(l); __g.addXP(need - s.xp); return { lv: s.lv, ears: (s.gbuy | 0) - e0 }; });
  ok(r5.lv === 5 && r5.ears === 1, 'level 5 gives a golden ear ' + JSON.stringify(r5));
  ok(await g(p, () => Math.abs(__g.lvMult() - 1.08) < 1e-9), 'level 5 = +8% on sales');
  await p.waitForTimeout(1200);
  ok(await g(p, () => document.getElementById('lvNum').textContent === '5'), 'badge shows 5');

  /* story done -> endless tasks */
  const e = await g(p, () => { const s = __g.S; s.goal = __g.GOALS.length; s.lt = null; const gi = __g.goalInfo(); return { text: gi.text, prog: gi.prog, kind: s.lt.kind, xp: gi.xp }; });
  ok(e.text && e.prog && e.prog[1] > 0 && e.xp === 75, 'after the story an endless task appears: ' + e.text + ' ' + JSON.stringify(e.prog));
  const done = await g(p, () => { const s = __g.S, t = s.lt, x0 = s.xp, l0 = s.lv, n0 = s.ltn;
    if (t.kind === 'sell') s.stats.soldBy[t.item] = (s.stats.soldBy[t.item] | 0) + t.n; else s.stats.harvested += t.n;
    return { x0, l0, n0 }; });
  await p.waitForTimeout(800);
  const after = await g(p, () => ({ xp: __g.S.xp, lv: __g.S.lv, ltn: __g.S.ltn, next: __g.S.lt && __g.S.lt.kind }));
  ok(after.ltn === done.n0 + 1 && (after.xp > done.x0 || after.lv > done.l0), 'endless task completes, gives XP, next one: ' + JSON.stringify(after));
  const kinds = await g(p, () => { const out = new Set(); for (let i = 0; i < 7; i++) { __g.S.ltn = i; out.add(__g.ltMake().kind); } return [...out]; });
  ok(kinds.includes('sell') && kinds.includes('earn') && kinds.length >= 5, 'endless tasks vary: ' + kinds.join(','));

  /* daily quest XP */
  const dx = await g(p, () => { const s = __g.S; __g.openDaily(); const q = s.daily.q[0]; q.done = true; q.claimed = false; const x0 = s.xp, l0 = s.lv; __g.claimQuest(0); return s.lv > l0 || s.xp === x0 + 25; });
  ok(dx, 'daily quest gives +25 XP');
  await g(p, () => document.getElementById('modal').classList.remove('on'));

  /* level window */
  await p.click('#bLevel', { force: true }); await p.waitForTimeout(400);
  const mt = await g(p, () => document.getElementById('mbox').innerText);
  ok(mt.includes('Уровень 5') && mt.includes('XP') && mt.includes('Награды впереди'), 'badge opens the level window');
  await p.screenshot({ path: OUT + '/window_ru.png' });
  await g(p, () => document.getElementById('modal').classList.remove('on'));

  /* new farm keeps the level */
  const pr = await g(p, () => { const s = __g.S; s.runEarned = __g.PRESTIGE_BASE * 4; const lv = s.lv, xp = s.xp; __g.doPrestige(); return { ok: __g.S.lv === lv && __g.S.xp === xp && __g.S.goal === 4 }; });
  ok(pr.ok, 'new farm keeps level and XP');
  ok(!p.errs.length, 'no errors ' + p.errs.join(' | '));

  /* old save without levels: level from progress, no free coins */
  const old = await g(p, () => { const s = JSON.parse(JSON.stringify(__g.S)); delete s.lv; delete s.xp; delete s.ltn; delete s.lt; s.goal = 20; s.prestiges = 0; s.money = 12345; return s; });
  const p2 = await mk('', 'ru', old);
  const s2 = await g(p2, () => ({ lv: __g.S.lv, money: __g.S.money }));
  ok(s2.lv >= 6 && s2.money === 12345, 'old save gets its level, no money added ' + JSON.stringify(s2));

  /* level-up card (intro cards on) */
  const p3 = await mk('&intro');
  await g(p3, () => { __g.S.seen = Object.assign(__g.S.seen || {}, { crate: 1, hh: 1 }); __g.addXP(__g.xpNeed(1)); });
  await p3.waitForTimeout(1800);
  const card = await g(p3, () => document.getElementById('intro') && document.getElementById('intro').classList.contains('on') && document.querySelector('#ibox h2').textContent);
  ok(card && card.includes('Уровень 2'), 'level-up card: ' + card);
  await p3.waitForTimeout(1500);
  await p3.locator('#ibox').screenshot({ path: OUT + '/card_ru.png' });
  await p3.click('#iok', { force: true }); await p3.waitForTimeout(500);
  await p3.screenshot({ path: OUT + '/hud_ru.png', clip: { x: 0, y: 0, width: 390, height: 200 } });

  /* Hebrew */
  const p4 = await mk('&lang=he&intro', 'he');
  await g(p4, () => { __g.S.seen = Object.assign(__g.S.seen || {}, { crate: 1 }); __g.addXP(__g.xpNeed(1) + __g.xpNeed(2)); });
  await p4.waitForTimeout(3300);
  await p4.locator('#ibox').screenshot({ path: OUT + '/card_he.png' });
  const he = await g(p4, () => document.getElementById('ibox').innerText);
  ok(!/[а-яё]/i.test(he), 'Hebrew level card has no Russian ' + (he.match(/[а-яё][^\n]*/i) || [''])[0]);
  await p4.click('#iok', { force: true }); await p4.waitForTimeout(300);
  await g(p4, () => { document.getElementById('intro').classList.remove('on'); __g.openLevel(); }); await p4.waitForTimeout(400);
  const hw = await g(p4, () => document.getElementById('mbox').innerText + document.getElementById('goalLbl').textContent);
  ok(!/[а-яё]/i.test(hw), 'Hebrew level window and task label have no Russian ' + (hw.match(/[а-яё][^\n]*/i) || [''])[0]);
  await p4.screenshot({ path: OUT + '/window_he.png' });
  ok(![p2, p3, p4].some(x => x.errs.length), 'no errors in other pages ' + [p2, p3, p4].map(x => x.errs.join(' ')).join(''));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS');
})();
