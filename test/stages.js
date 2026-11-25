/* New districts: old-save migration, buying chains 3/4 through the real pads, screenshots. */
const { chromium } = require('playwright');
const fs = require('fs');
fs.mkdirSync('/tmp/shots', { recursive: true });

const OLD_SAVE = {
  v: 1, money: 2600000, totalEarned: 4000000, runEarned: 4000000, gold: 1, prestiges: 1,
  time: 3600, saved: Date.now() - 30000, goal: 19, upg: { plots0: 9, plots1: 9, plots2: 5, hh0: 3, hh1: 3, hh2: 3, cap: 8, spd: 8 }, pads: {},
  ch: [0, 1, 2].map(() => ({ unlocked: true, procs: [{ built: true, in: 0, out: 0, prog: 0 }, { built: true, in: 0, out: 0, prog: 0 }] })),
  stats: { harvested: 5000, sold: 4000, soldBy: { wheat: 100, flour: 10, bread: 10 }, made: { flour: 10 }, crates: 3 },
  autoRate: 3000, sound: false, intro: true,
};

let fails = 0;
const check = (ok, name, info) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + info : '')); };

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await ctx.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('bread-empire-v1', s); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(OLD_SAVE));
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(500);
  const label = await p.textContent('#bPlay');
  await p.click('#bPlay', { force: true });
  await p.waitForTimeout(300);
  await p.evaluate(() => { __g.S.daily.last = __g.dayKey(); });   // keep the daily gift from popping up over the test
  // close an offline-income popup if one shows
  await p.evaluate(() => { const m = document.querySelector('.modal.on button, .modal button'); if (m && m.offsetParent) m.click(); });

  const st = await p.evaluate(() => {
    const g = __g, S = g.S;
    return { goal: S.goal, gv: S.gv, n: S.ch.length, l3: S.ch[3].unlocked, l4: S.ch[4].unlocked, money: S.money, gold: S.gold,
      u3: !!g.W.pads.find(x => x.id === 'u3' && x.visible()), u4: !!g.W.pads.find(x => x.id === 'u4' && x.visible()), text: g.goalInfo().text };
  });
  check(/Продолжить/.test(label), '1a old save shows Continue', label);
  check(st.n === 6 && !st.l3 && !st.l4, '1b old save gets the two new districts, locked', JSON.stringify({ n: st.n, l3: st.l3, l4: st.l4 }));
  check(st.goal === 18 && st.gv === 3, '1c goal index migrated to the new list', 'goal=' + st.goal + ' gv=' + st.gv);
  check(/Цветочный луг/.test(st.text), '1d task points to the new district', st.text);
  check(st.u3 && !st.u4, '1e honey unlock pad visible, chocolate pad hidden', JSON.stringify({ u3: st.u3, u4: st.u4 }));
  check(st.gold === 1, '1f golden ears kept', st.gold);

  // buy a pad the way a player does: stand on it until it is paid
  const buy = id => p.evaluate(id => {
    const g = __g, S = g.S; g.setPaused(true);
    const pd = g.W.pads.find(x => x.id === id);
    if (!pd || !pd.visible()) return 'not visible';
    const c0 = pd.cost();
    if (S.money < c0) S.money = c0 * 1.2;
    g.P.x = pd.x; g.P.y = pd.y; g.inp.x = 0; g.inp.y = 0;
    for (let i = 0; i < 30 * 30; i++) { g.update(1 / 30); if (!pd.visible() || pd.cost() !== c0) { for (let k = 0; k < 30; k++) g.update(1 / 30); return 'ok ' + (i / 30).toFixed(1) + 's'; } }
    return 'timeout';
  }, id);
  const shot = async (x, y, name) => {
    await p.evaluate(({ x, y }) => { const g = __g; g.P.x = x; g.P.y = y; g.inp.x = 0; g.inp.y = 0; for (let i = 0; i < 90; i++) g.update(1 / 30); g.render(); }, { x, y });
    await p.waitForTimeout(150);
    await p.screenshot({ path: '/tmp/shots/' + name + '.png' });
  };

  await shot(-190, 215, 's_u3');
  const r1 = await buy('u3');
  const t3 = await p.evaluate(() => { const g = __g; return { unl: g.S.ch[3].unlocked, trees: g.W.trees.filter(t => t.ch === 3 && !t.fall).length, goal: g.S.goal, text: g.goalInfo().text }; });
  check(/^ok/.test(r1) && t3.unl, '2a honey district bought on its pad', r1);
  check(t3.goal === 19 && /Пасека/.test(t3.text), '2b next task: build the apiary', t3.text);
  for (let i = 0; i < 60; i++) await p.evaluate(() => { for (let k = 0; k < 30; k++) __g.update(1 / 30); });
  const trees3 = await p.evaluate(() => __g.W.trees.filter(t => t.ch === 3).length);
  check(trees3 === 0, '2c forest over the honey district is cleared', trees3);
  const r2 = await buy('b1_3'), r3 = await buy('b2_3');
  check(/^ok/.test(r2) && /^ok/.test(r3), '2d apiary and honey bakery built', r2 + ' / ' + r3);
  const u4 = await p.evaluate(() => !!__g.W.pads.find(x => x.id === 'u4' && x.visible()));
  check(u4, '2e chocolate unlock pad appears after the honey bakery');
  await shot(190, 215, 's_u4');
  const r4 = await buy('u4');
  for (let i = 0; i < 60; i++) await p.evaluate(() => { for (let k = 0; k < 30; k++) __g.update(1 / 30); });
  const r5 = await buy('b1_4'), r6 = await buy('b2_4');
  await p.evaluate(() => { for (let k = 0; k < 60; k++) __g.update(1 / 30); });
  const t4 = await p.evaluate(() => { const g = __g, S = g.S; return { b: S.ch[4].procs.map(x => x.built), goal: S.goal, text: g.goalInfo().text, trees: g.W.trees.filter(t => t.ch === 4).length }; });
  check(/^ok/.test(r4) && t4.b[0] && t4.b[1] && t4.trees === 0, '3a chocolate district unlocked and built', [r4, r5, r6].join(' / '));
  check(t4.goal === 24 && /Подсолнечное поле/.test(t4.text), '3b next task: the sunflower-oil district', t4.goal + ': ' + t4.text);

  // the player alone can run the new chains: carry sunflowers to the apiary
  const hand = await p.evaluate(() => {
    const g = __g, S = g.S, W = g.W, P = g.P;
    const f = W.fields[3]; let n = 0;
    for (const t of f.tiles) if (t.active) { t.g = 1; n++; }
    const before = S.stats.harvested;
    for (const t of f.tiles) { if (!t.active) continue; P.x = t.x; P.y = t.y; for (let i = 0; i < 6; i++) g.update(1 / 30); }
    const got = S.stats.harvested - before;
    const pr = W.procs[3][0];
    P.x = pr.zx; P.y = pr.zy; for (let i = 0; i < 30 * 8; i++) g.update(1 / 30);
    return { active: n, got, inHive: pr.st.in + pr.st.out + (S.stats.made.honey | 0), carry: P.carry.map(c => c.t).join(',') };
  });
  check(hand.got > 0 && hand.inHive > 0, '4 hand-harvested sunflowers go into the apiary', JSON.stringify(hand));

  await shot(-470, 420, 's_chain3');
  await shot(470, 420, 's_chain4');
  // shop shows both new districts
  await p.evaluate(() => __g.setShop(true));
  await p.waitForTimeout(300);
  console.log('modal:', await p.evaluate(() => document.getElementById('modal').classList.contains('on') ? document.getElementById('mbox').textContent.slice(0, 80) : 'none'));
  await p.click('.tab[data-tab="farm"]');
  await p.waitForTimeout(300);
  const shop = await p.evaluate(() => document.body.innerText);
  const iA = shop.search(/Какао-плантация/i), iB = shop.search(/Цветочный луг/i), iC = shop.search(/Пшеничное поле/i);
  check(iA >= 0 && iB > iA && iC > iB, '5 upgrades list has both new districts, newest first', [iA, iB, iC].join(' < '));
  await p.screenshot({ path: '/tmp/shots/s_shop.png' });

  check(errs.length === 0, '6 no page errors', errs.join('\n'));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
