const { chromium } = require('playwright');
const URL = 'file:///home/claude/game/index.html?debug';
const MOCK = (o) => `
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  window.__db = { store: ${JSON.stringify(o.store || {})}, sets: [], failSet: ${JSON.stringify(o.failSet || null)}, failGet: ${!!o.failGet}, nullDb: ${!!o.nullDb} };
  const names = ${JSON.stringify(o.names || {})};
  function docOf(path) { return { id: path.split('/').pop(), exists: __db.store[path] !== undefined, data: () => __db.store[path], metadata: {} }; }
  function colQuery(prefix) {
    let ord = null, lim = 1e9;
    const q = {
      orderBy(f, d) { ord = [f, d || 'asc']; return q; }, limit(n) { lim = n; return q; },
      async get() {
        if (__db.failGet) throw { code: 'unavailable', message: 'x' };
        let docs = Object.keys(__db.store).filter(k => k.startsWith(prefix + '/') && k.split('/').length === 2).map(docOf);
        if (ord) docs.sort((a, b) => ((a.data()[ord[0]] || 0) - (b.data()[ord[0]] || 0)) * (ord[1] === 'desc' ? -1 : 1));
        docs = docs.slice(0, lim); return { docs, size: docs.length, empty: !docs.length };
      },
    };
    return q;
  }
  window.claude = { use: async (name) => {
    if (name === 'user') return { id: async () => 'u_test', isOwner: async () => ${o.owner !== false},
      profiles: async (ids) => { if (${!!o.failProfiles}) throw new Error('x'); const out = {}; ids.forEach(i => out[i] = { id: i, name: names[i] || '', isMe: i === 'u_test' }); return out; } };
    if (name === 'db') {
      if (__db.nullDb) return null;
      return { doc: (path) => ({ path,
          get: async () => docOf(path),
          set: async (d) => { if (__db.failSet) throw { code: __db.failSet, message: 'x' }; __db.sets.push(path); __db.store[path] = JSON.parse(JSON.stringify(d)); } }),
        collection: (p) => Object.assign(colQuery(p), { path: p }) };
    }
    return null;
  } };`;
async function open(b, opts) {
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await ctx.addInitScript(MOCK(opts));
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(300);
  await p.click('#bPlay', { force: true });
  await p.waitForTimeout(300);
  return { ctx, p, errs };
}
async function openBoard(p) {
  await p.evaluate(() => __g.openMenu());
  await p.click('.mbtn:has-text("Таблица лидеров")');
  await p.waitForTimeout(600);
}
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const row = (gold, earned) => ({ v: 1, gold, earned, rank: gold * 1e13 + earned, t: 1 });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });

  // A. board with three players, malicious name, own row present
  const names = { u_anna: 'Anna', u_bob: '<img src=x onerror="window.__pwn=1">Bob', u_test: 'Dana' };
  let { ctx, p, errs } = await open(b, { names, store: { 'board/u_anna': row(3, 1.4e6), 'board/u_bob': row(3, 2.1e6), 'board/u_test': row(1, 9e5), 'board/u_zed': row(0, 5000) } });
  await p.evaluate(() => { __g.S.gold = 1; __g.S.totalEarned = 9e5; });
  await openBoard(p);
  let rows = await p.$$eval('#mbox .lb .row', els => els.map(e => ({ rk: e.querySelector('.rk').textContent, nm: e.querySelector('.nm').textContent, sc: e.querySelector('.sc').textContent, me: e.classList.contains('me'), top: e.classList.contains('top') })));
  console.log(JSON.stringify(rows));
  ok(rows.length === 4 && rows[0].nm.endsWith('Bob') && rows[1].nm === 'Anna' && rows[2].nm === 'Dana (ты)' && rows[3].nm === 'Игрок', 'A1 sorted by golden ears then earned, names resolved, unknown -> Игрок');
  ok(rows[2].me && rows[0].top && !rows[3].top, 'A2 own row highlighted, top-3 badges');
  ok(!(await p.evaluate(() => window.__pwn)) && (await p.$$('#mbox .lb img')).length === 0, 'A3 hostile name is plain text (no HTML injected)');
  ok((await p.textContent('#mbox .lb')).includes('Contributor'), 'A4 owner sees the invite hint');
  await p.screenshot({ path: '/tmp/shots/p_board.png' });
  ok(errs.length === 0, 'A5 no page errors ' + errs.join('|'));
  await ctx.close();

  // B. 55 other players, own doc absent: own row appended after a gap
  const big = {}; for (let i = 0; i < 55; i++) big['board/u_' + i] = row(5, 1e6 + i);
  ({ ctx, p, errs } = await open(b, { store: big }));
  await p.evaluate(() => { __g.S.gold = 0; __g.S.totalEarned = 1234; });
  await openBoard(p);
  rows = await p.$$eval('#mbox .lb .row', els => els.map(e => e.querySelector('.rk').textContent));
  ok(rows.length === 51 && rows[50] === '·' && (await p.$$('#mbox .lb .gap')).length === 1, 'B top-50 only, then a gap and my own row (rows=' + rows.length + ')');
  await ctx.close();

  // C. publishing: written once, throttled, forced on prestige/reset; rank formula
  ({ ctx, p, errs } = await open(b, {}));
  await p.evaluate(() => { __g.S.totalEarned = 4321; __g.S.gold = 2; __g.saveGame(); });
  await p.waitForTimeout(300);
  let c = await p.evaluate(() => ({ sets: __db.sets.filter(s => s === 'board/u_test').length, rec: __db.store['board/u_test'] }));
  ok(c.sets === 1 && c.rec.gold === 2 && c.rec.earned === 4321 && c.rec.rank === 2 * 1e13 + 4321 && c.rec.v === 1, 'C1 own result written to board/<id>: ' + JSON.stringify(c.rec));
  ok(!JSON.stringify(c.rec).match(/name|email/i), 'C2 no name or email stored');
  await p.evaluate(() => { __g.S.totalEarned = 5000; __g.saveGame(); });
  await p.waitForTimeout(200);
  c = await p.evaluate(() => __db.sets.filter(s => s === 'board/u_test').length);
  ok(c === 1, 'C3 second write within 60 s is throttled (writes=' + c + ')');
  await p.evaluate(() => { __g.S.runEarned = 5e9; __g.S.money = 5e9; __g.doPrestige(); });
  await p.waitForTimeout(300);
  c = await p.evaluate(() => ({ n: __db.sets.filter(s => s === 'board/u_test').length, rec: __db.store['board/u_test'] }));
  ok(c.n === 2 && c.rec.gold >= 3, 'C4 prestige forces a write (gold=' + c.rec.gold + ')');
  await p.evaluate(() => __g.resetAll());
  await p.waitForTimeout(300);
  c = await p.evaluate(() => __db.store['board/u_test']);
  ok(c.gold === 0 && c.earned === 0, 'C5 reset updates the board entry');
  ok(errs.length === 0, 'C6 no page errors ' + errs.join('|'));
  await ctx.close();

  // D. write rejected (read-only viewer): board still readable, note shown, no own row faked
  ({ ctx, p, errs } = await open(b, { failSet: 'invalid_argument', owner: false, store: { 'board/u_anna': row(1, 100) }, names }));
  await p.evaluate(() => { __g.S.gold = 7; __g.saveGame(); });
  await p.waitForTimeout(300);
  await openBoard(p);
  const dTxt = await p.textContent('#mbox .lb');
  rows = await p.$$('#mbox .lb .row');
  ok(rows.length === 1 && dTxt.includes('не записывается') && !dTxt.includes('Contributor'), 'D read-only viewer sees board + explanation, own score not faked');
  await ctx.close();

  // E. db unavailable / read failure / profiles failure
  ({ ctx, p, errs } = await open(b, { nullDb: true }));
  await openBoard(p);
  ok((await p.textContent('#mbox .lb')).includes('под твоим аккаунтом'), 'E1 db unavailable: friendly note');
  await ctx.close();
  ({ ctx, p, errs } = await open(b, { failGet: true }));
  await openBoard(p);
  ok((await p.textContent('#mbox .lb')).includes('Не удалось загрузить'), 'E2 read error: friendly note');
  await ctx.close();
  ({ ctx, p, errs } = await open(b, { failProfiles: true, store: { 'board/u_anna': row(1, 100) }, names }));
  await openBoard(p);
  ok((await p.textContent('#mbox .lb')).includes('Игрок'), 'E3 profiles failure: falls back to Игрок');
  ok(errs.length === 0, 'E4 no page errors ' + errs.join('|'));
  await ctx.close();

  await b.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
