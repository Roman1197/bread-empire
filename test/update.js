/* app update keeps progress; backup code survives an uninstall */
const { chromium } = require('playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  /* the app injects its build number like www.js does; build 41 first, then the "update" to 42 */
  await ctx.addInitScript(() => { window.BREAD_APP = { build: +(localStorage.getItem('__b') || 41) }; });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const go = async () => { await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(500); };
  await go();
  await p.click('#bPlay', { force: true }); await p.waitForTimeout(300);
  await p.evaluate(() => { const g = __g; g.S.daily.last = g.dayKey(); g.achAllDone(); g.S.money = 98765; g.S.totalEarned = 500000; g.S.ch[0].procs[0].built = true; g.saveGame(); });
  ok(await p.evaluate(() => __g.S.appBuild === 41), 'first run remembers build 41');

  await p.evaluate(() => localStorage.setItem('__b', '42'));
  await p.waitForTimeout(800);   /* let the storage write reach the browser before the page is replaced (a real update comes long after the last save) */
  await go();
  /* wait for the new page to boot and show its notice (it comes 1.2 s after start); a busy machine boots slower */
  await p.waitForFunction(() => window.__g && __g.S && __g.S.appBuild === 42 && document.getElementById('toasts').textContent.includes('Весь прогресс на месте'), null, { timeout: 10000 }).catch(() => {});
  const st = await p.evaluate(() => ({ money: __g.S.money, built: __g.S.ch[0].procs[0].built, b: __g.S.appBuild, toast: document.getElementById('toasts').textContent.includes('Весь прогресс на месте') }));
  ok(st.money === 98765 && st.built, 'update to build 42: progress kept ' + JSON.stringify(st));
  ok(st.b === 42 && st.toast, 'update notice shown and build remembered');

  /* backup code -> wipe (uninstall) -> restore */
  await p.click('#bPlay', { force: true }); await p.waitForTimeout(300);
  await p.evaluate(() => __g.bkMake()); await p.waitForTimeout(400);
  const code = await p.inputValue('#bkOut');
  ok(code.startsWith('BREAD1.z') && code.length < 20000, 'backup code made, gzip, ' + code.length + ' chars');
  await p.getByRole('button', { name: 'Скопировать', exact: true }).click(); await p.waitForTimeout(300);
  const clip = await p.evaluate(() => navigator.clipboard.readText());
  ok(clip === code, 'copy button puts the code on the clipboard');
  const ctx2 = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 } });   /* reinstalled app: empty storage */
  await ctx2.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p2 = await ctx2.newPage(); p2.on('pageerror', e => errs.push(e.message));
  await p2.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' }); await p2.waitForTimeout(500);
  ok(await p2.evaluate(() => __g.S.money < 1000), 'after "uninstall" the game starts fresh');
  await p2.click('#bPlay', { force: true }); await p2.waitForTimeout(300);
  await p2.evaluate(() => { __g.S.daily.last = __g.dayKey(); __g.achAllDone(); __g.bkAsk(); }); await p2.waitForTimeout(400);
  await p2.fill('#bkIn', 'BREAD1.zgarbage'); await p2.getByRole('button', { name: 'Восстановить', exact: true }).click(); await p2.waitForTimeout(300);
  ok(await p2.evaluate(() => __g.S.money < 1000 && document.getElementById('modal').classList.contains('on')), 'bad code is refused, nothing replaced');
  await p2.fill('#bkIn', code.slice(0, 40) + '\n ' + code.slice(40)); await p2.getByRole('button', { name: 'Восстановить', exact: true }).click(); await p2.waitForTimeout(600);
  const r = await p2.evaluate(() => ({ money: __g.S.money, built: __g.S.ch[0].procs[0].built, ls: JSON.parse(localStorage.getItem('bread-empire-v1')).money }));
  ok(r.money === 98765 && r.built && r.ls === 98765, 'pasted code (with stray spaces) restores and saves ' + JSON.stringify(r));
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS');
})();
