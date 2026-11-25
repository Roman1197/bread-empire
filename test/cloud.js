const { chromium } = require('playwright');
const URL = 'file:///home/claude/game/index.html?debug';
const MOCK = (opts) => `
  window.__cloud = { store: ${JSON.stringify(opts.store || {})}, sets: 0, gets: 0, delay: ${opts.delay || 0}, failSet: ${JSON.stringify(opts.failSet || null)}, nullDb: ${!!opts.nullDb} };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  window.claude = { use: async (name) => {
    if (name === 'user') return { id: async () => 'u_test' };
    if (name === 'db') {
      if (__cloud.nullDb) return null;
      return { doc: (path) => ({ path,
        get: async () => { __cloud.gets++; await sleep(__cloud.delay); const v = __cloud.store[path]; return { exists: v !== undefined, data: () => v }; },
        set: async (d) => { if (path.startsWith('data/users/')) __cloud.sets++; if (__cloud.failSet) throw { code: __cloud.failSet, message: 'x' }; __cloud.store[path] = JSON.parse(JSON.stringify(d)); } }) };
    }
    return null;
  } };`;
async function open(b, opts, pre) {
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await ctx.addInitScript(MOCK(opts));
  if (pre) await ctx.addInitScript(pre);
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(300);
  return { ctx, p, errs };
}
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const KEY = 'bread-empire-v1', PATH = 'data/users/u_test/save';

  // 1. fresh device, empty cloud: play, then the save reaches the cloud
  let { ctx, p, errs } = await open(b, {});
  await p.click('#bPlay', { force: true });
  await p.evaluate(() => { __g.S.money = 5000; __g.S.runEarned = 5000; __g.saveGame(); });
  await p.waitForTimeout(400);
  let c = await p.evaluate(() => ({ sets: __cloud.sets, rec: __cloud.store['data/users/u_test/save'] }));
  ok(c.sets >= 1 && c.rec && c.rec.v === 1, '1a fresh game is pushed to the cloud (sets=' + c.sets + ')');
  const parsed = c.rec && JSON.parse(c.rec.json);
  ok(parsed && parsed.money >= 5000 && parsed.intro === true, '1b cloud copy holds the state (' + (c.rec ? c.rec.json.length : 0) + ' bytes)');
  const store1 = await p.evaluate(() => __cloud.store);
  await p.evaluate(() => __g.openMenu());
  ok((await p.textContent('#mbox')).includes('в облаке'), '1c menu says the save is in the cloud');
  ok(errs.length === 0, '1d no page errors ' + errs.join('|'));
  await ctx.close();

  // 2. new device (no local save), cloud has progress: title offers Continue with cloud data
  const rec2 = JSON.parse(JSON.stringify(store1));
  ({ ctx, p, errs } = await open(b, { store: rec2, delay: 100 }));
  await p.waitForTimeout(500);
  const t2 = await p.evaluate(() => ({ label: document.getElementById('playLabel').textContent, info: document.getElementById('startInfo').textContent, money: __g.S.money }));
  ok(t2.label === 'Продолжить' && t2.money >= 5000, '2a new device adopts cloud save at the title: ' + t2.label + ' / ' + t2.info);
  const sets0 = await p.evaluate(() => __cloud.sets);
  ok(sets0 === 0, '2b adopting does not write back (sets=' + sets0 + ')');
  await ctx.close();

  // 3. local save newer than cloud: keep local, overwrite cloud
  const old = JSON.parse(JSON.stringify(store1)); const oj = JSON.parse(old[PATH].json); oj.money = 10; oj.runEarned = 10; oj.saved = Date.now() - 3600e3; old[PATH] = { v: 1, saved: oj.saved, json: JSON.stringify(oj) };
  const localNew = { v: 1, money: 77777, runEarned: 77777, totalEarned: 77777, saved: Date.now() - 1000, intro: true, ch: [{ unlocked: true, procs: [{ built: false, in: 0, out: 0, prog: 0 }, { built: false, in: 0, out: 0, prog: 0 }] }, { unlocked: false, procs: [{}, {}] }, { unlocked: false, procs: [{}, {}] }], stats: { harvested: 3 } };
  ({ ctx, p, errs } = await open(b, { store: old, delay: 50 }, `localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(JSON.stringify(localNew))});`));
  await p.waitForTimeout(500);
  const t3 = await p.evaluate(() => ({ money: __g.S.money, sets: __cloud.sets, rec: JSON.parse(__cloud.store['data/users/u_test/save'].json).money }));
  ok(t3.money === 77777 && t3.rec === 77777 && t3.sets >= 1, '3 newer local wins and is pushed: local=' + t3.money + ' cloud=' + t3.rec);
  await ctx.close();

  // 4. game already running when a more advanced cloud save arrives: asks, then loads
  const adv = JSON.parse(JSON.stringify(store1)); const aj = JSON.parse(adv[PATH].json); aj.money = 9e6; aj.runEarned = 9e6; aj.prestiges = 1; aj.gold = 2; aj.saved = Date.now() + 5000; adv[PATH] = { v: 1, saved: aj.saved, json: JSON.stringify(aj) };
  ({ ctx, p, errs } = await open(b, { store: adv, delay: 900 }));
  await p.click('#bPlay', { force: true });
  await p.waitForTimeout(1500);
  const modal = await p.evaluate(() => ({ on: document.getElementById('modal').classList.contains('on'), txt: document.getElementById('mbox').textContent, sets: __cloud.sets }));
  ok(modal.on && modal.txt.includes('облачное'), '4a modal offered while running; no write before the answer (sets=' + modal.sets + ')');
  await p.click('.mbtn.main');
  await p.waitForTimeout(200);
  const t4 = await p.evaluate(() => ({ money: __g.S.money, gold: __g.S.gold }));
  ok(t4.money >= 9e6 && t4.gold === 2, '4b "Загрузить" replaces the running game: ' + JSON.stringify(t4));
  await ctx.close();

  // 4c. same but keep my game: cloud gets overwritten
  ({ ctx, p, errs } = await open(b, { store: JSON.parse(JSON.stringify(adv)), delay: 900 }));
  await p.click('#bPlay', { force: true });
  await p.waitForTimeout(1500);
  await p.click('.mbtn:not(.main)');
  await p.waitForTimeout(400);
  const t4c = await p.evaluate(() => ({ money: __g.S.money, rec: JSON.parse(__cloud.store['data/users/u_test/save'].json).money }));
  ok(t4c.money < 1e6 && t4c.rec < 1e6, '4c "Оставить мою игру" keeps local and overwrites cloud: ' + JSON.stringify(t4c));
  await ctx.close();

  // 5. write rejected (viewer without write access): game keeps working, status falls back
  ({ ctx, p, errs } = await open(b, { failSet: 'invalid_argument' }));
  await p.click('#bPlay', { force: true });
  await p.evaluate(() => { __g.S.money = 300; __g.saveGame(); });
  await p.waitForTimeout(300);
  await p.evaluate(() => { __g.saveGame(); });
  await p.waitForTimeout(200);
  const t5 = await p.evaluate(() => ({ sets: __cloud.sets, ls: !!localStorage.getItem('bread-empire-v1') }));
  await p.evaluate(() => __g.openMenu());
  const mt = await p.textContent('#mbox');
  ok(t5.sets === 1 && t5.ls && /Сохранение: на устройстве(?! \()/.test(mt.replace(/\s+/g, ' ')) && !mt.includes('облаке'), '5 rejected write disables cloud, local save stays (sets=' + t5.sets + ')');
  ok(errs.length === 0, '5b no page errors ' + errs.join('|'));
  await ctx.close();

  // 6. db unavailable (null) and no claude object at all
  ({ ctx, p, errs } = await open(b, { nullDb: true }));
  await p.click('#bPlay', { force: true });
  await p.evaluate(() => { __g.S.money = 42; __g.saveGame(); });
  await p.waitForTimeout(300);
  ok((await p.evaluate(() => __cloud.sets)) === 0 && errs.length === 0, '6a db=null: silent, no writes');
  await ctx.close();

  // 7. reset pushes a fresh game and keeps "Продолжить" after reload
  ({ ctx, p, errs } = await open(b, {}));
  await p.click('#bPlay', { force: true });
  await p.evaluate(() => { __g.S.money = 8000; __g.S.runEarned = 8000; __g.saveGame(); });
  await p.waitForTimeout(300);
  await p.evaluate(() => { __g.resetAll(); });
  await p.waitForTimeout(300);
  const t7 = await p.evaluate(() => ({ ls: JSON.parse(localStorage.getItem('bread-empire-v1')), rec: JSON.parse(__cloud.store['data/users/u_test/save'].json) }));
  ok(t7.ls.intro === true && t7.ls.money === 0 && t7.rec.money === 0, '7 reset: local intro=true and cloud overwritten (cloud money=' + t7.rec.money + ')');
  await ctx.close();

  await b.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
