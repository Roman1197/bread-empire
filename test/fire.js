/* app cloud via Firebase (mocked in memory, shared by two "phones"): save backup, leaderboard names, transfer code */
const { chromium } = require('playwright');
let fails = 0;
const check = (ok, name, info) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + info : '')); };
const store = {};   /* path -> object */
const FAKE = () => {
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: {} };
  window.BREAD_APP = { admob: { test: true }, revenuecat: {}, firebase: { apiKey: 'k', projectId: 'p', authDomain: 'a', appId: 'x' } };
  const wrapSnap = o => ({ exists: () => !!o, data: () => o });
  const mods = {
    'firebase-app.js': { initializeApp: cfg => ({ cfg }) },
    'firebase-auth.js': {
      getAuth: () => window.__auth || (window.__auth = { currentUser: localStorage.getItem('fakeUid') ? { uid: localStorage.getItem('fakeUid') } : null, authStateReady: async () => {} }),
      signInAnonymously: async a => { const u = 'u' + Math.random().toString(36).slice(2, 10); localStorage.setItem('fakeUid', u); a.currentUser = { uid: u }; },
    },
    'firebase-firestore.js': {
      getFirestore: () => ({}),
      doc: (fs, p) => ({ p }),
      getDoc: async r => wrapSnap(await window.fsCall('get', r.p)),
      setDoc: async (r, b) => { await window.fsCall('set', r.p, JSON.parse(JSON.stringify(b))); },
      deleteDoc: async r => { await window.fsCall('del', r.p); },
      collection: (fs, name) => ({ coll: name }),
      orderBy: (f, d) => ({ orderBy: [f, d] }),
      limit: n => ({ limit: n }),
      query: (...parts) => ({ parts }),
      getDocs: async q => { const rows = await window.fsCall('query', JSON.stringify(q.parts)); return { docs: rows.map(r => ({ id: r.id, data: () => r.data })) }; },
    },
  };
  window.__fireImport = async u => mods[u.split('/').pop()];
};
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const phone = async () => {
    const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await ctx.exposeFunction('fsCall', (op, path, data) => {
      if (op === 'get') return store[path] || null;
      if (op === 'set') { store[path] = data; return null; }
      if (op === 'del') { delete store[path]; return null; }
      if (op === 'query') {
        const parts = JSON.parse(path), coll = parts[0].coll, ob = parts.find(x => x.orderBy), lim = parts.find(x => x.limit);
        let rows = Object.keys(store).filter(k => k.startsWith(coll + '/')).map(k => ({ id: k.slice(coll.length + 1), data: store[k] }));
        if (ob) rows.sort((x, y) => (y.data[ob.orderBy[0]] - x.data[ob.orderBy[0]]) * (ob.orderBy[1] === 'desc' ? 1 : -1));
        return rows.slice(0, lim ? lim.limit : 50);
      }
    });
    await ctx.addInitScript(FAKE);
    const p = await ctx.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(600);
    return p;
  };

  const A = await phone();
  await A.click('#bPlay', { force: true }); await A.waitForTimeout(300);
  await A.evaluate(() => { const g = __g, S = g.S; S.money = 777777; S.gold = 3; S.totalEarned = 5e6; S.goal = 8; S.daily.last = g.dayKey(); g.saveGame(); g.Cloud.lastPush = 0; });
  await A.evaluate(() => __g.cloudInit(0)); await A.waitForTimeout(500);
  const r1 = await A.evaluate(() => ({ kind: __g.Cloud.kind, state: __g.Cloud.state, uid: __g.Cloud.uid }));
  const saved = store['saves/' + r1.uid];
  check(r1.kind === 'fb' && r1.state === 'on' && saved && /777777/.test(saved.json), '1 app uses Firebase: save backed up under the player id', JSON.stringify(r1));
  check(store['board/' + r1.uid] && store['board/' + r1.uid].gold === 3, '2 leaderboard row written', JSON.stringify(store['board/' + r1.uid]));

  // name: typed by the player, cleaned, shown on the board
  await A.evaluate(() => __g.openBoard()); await A.waitForTimeout(400);
  await A.fill('#nIn', 'Рома!!<b>  Farm'); await A.click('#nSave'); await A.waitForTimeout(1300);
  const r3 = await A.evaluate(() => ({ name: __g.S.name, rows: [...document.querySelectorAll('.lb .row .nm')].map(e => e.textContent), html: document.querySelector('.lb').innerHTML.includes('<b>  Farm') }));
  check(r3.name === 'Ромаb Farm' && store['board/' + r1.uid].name === 'Ромаb Farm' && r3.rows.some(x => x.includes('Ромаb Farm')) && !r3.html, '3 player name cleaned, saved and shown as plain text', JSON.stringify(r3));
  await A.screenshot({ path: '/tmp/shots/fire_board.png' });
  await A.evaluate(() => document.querySelector('#mbox .mbtn.main').click()); await A.waitForTimeout(300);

  // menu has the transfer buttons; make a code
  await A.evaluate(() => __g.openMenu()); await A.waitForTimeout(250);
  const menu = await A.evaluate(() => document.getElementById('mbox').textContent);
  check(/Перенести на другой телефон/.test(menu) && /У меня есть код/.test(menu), '4 menu offers moving to another phone');
  await A.evaluate(() => document.querySelector('#mbox .mbtn.main').click()); await A.waitForTimeout(300);
  await A.evaluate(() => __g.xferMake()); await A.waitForTimeout(400);
  const code = await A.evaluate(() => document.querySelector('.xcode').textContent);
  check(/^[A-Z2-9]{8}$/.test(code) && store['transfer/' + code], '5 transfer code created', code);
  await A.screenshot({ path: '/tmp/shots/fire_code.png' });

  // phone B: new player, enters the code
  const B = await phone();
  await B.click('#bPlay', { force: true }); await B.waitForTimeout(800);
  const uidB = await B.evaluate(() => __g.Cloud.uid);
  await B.evaluate(() => __g.xferAsk()); await B.waitForTimeout(300);
  await B.fill('#xIn', code.toLowerCase()); await B.click('#mbox .mbtn.gold'); await B.waitForTimeout(800);
  const r6 = await B.evaluate(() => ({ money: Math.round(__g.S.money), gold: __g.S.gold, name: __g.S.name, uid: __g.Cloud.uid }));
  check(uidB !== r1.uid && r6.money >= 777777 && r6.gold === 3 && r6.name === 'Ромаb Farm' && !store['transfer/' + code], '6 new phone loads the game with the code; code used up', JSON.stringify(r6));
  check(store['saves/' + uidB] && /"gold":3/.test(store['saves/' + uidB].json), '7 new phone backs up the moved game', !!store['saves/' + uidB]);
  await B.evaluate(() => __g.xferAsk()); await B.waitForTimeout(300);
  await B.fill('#xIn', code); await B.click('#mbox .mbtn.gold'); await B.waitForTimeout(500);
  const t8 = await B.evaluate(() => document.getElementById('toasts').textContent);
  check(/не найден/.test(t8), '8 the same code does not work twice', t8.slice(-40));

  // app without Firebase settings: offline, no transfer, friendly board note
  const ctx3 = await b.newContext({ locale: 'ru-RU' });
  await ctx3.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await ctx3.addInitScript(() => { window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: {} }; window.BREAD_APP = { admob: {}, revenuecat: {}, firebase: null }; });
  const C = await ctx3.newPage(); C.errs = []; C.on('pageerror', e => C.errs.push(e.message));
  await C.goto('file:///home/claude/game/index.html?debug'); await C.waitForTimeout(500);
  await C.click('#bPlay', { force: true }); await C.waitForTimeout(300);
  await C.evaluate(() => { __g.S.daily.last = __g.dayKey(); __g.openMenu(); }); await C.waitForTimeout(200);
  const m9 = await C.evaluate(() => document.getElementById('mbox').textContent);
  await C.evaluate(() => { document.querySelector('#mbox .mbtn.main').click(); }); await C.waitForTimeout(300);
  await C.evaluate(() => __g.openBoard()); await C.waitForTimeout(300);
  const b9 = await C.evaluate(() => document.querySelector('.lb').textContent);
  check(!/Перенести/.test(m9) && /появится/.test(b9) && !(await C.$('#nIn')), '9 app without Firebase: plays offline, no transfer, clear note', b9);

  const errs = [...A.errs, ...B.errs, ...C.errs];
  check(errs.length === 0, '10 no page errors', errs.join('\n'));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
