/* background music and vibration: plays after a tap, follows its switch, the sound switch and the background; vibration on key moments */
const { chromium } = require('playwright');
let fails = 0;
const check = (ok, name, info) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + info : '')); };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await ctx.addInitScript(() => {
    window.__osc = 0; window.__vib = [];
    const AC = window.AudioContext; const orig = AC.prototype.createOscillator;
    AC.prototype.createOscillator = function () { window.__osc++; return orig.call(this); };
    navigator.vibrate = p => { window.__vib.push(JSON.stringify(p)); return true; };
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(400);
  await p.click('#bPlay', { force: true }); await p.waitForTimeout(400);
  const notes = async ms => { const a = await p.evaluate(() => __osc); await p.waitForTimeout(ms); return (await p.evaluate(() => __osc)) - a; };
  await p.evaluate(() => { __g.S.daily.last = __g.dayKey(); });
  const n1 = await notes(2000);
  const on1 = await p.evaluate(() => __g.Sfx.playing());
  check(on1 && n1 >= 8, '1 music plays after the first tap', JSON.stringify({ on1, notes: n1 }));

  // menu switch
  await p.evaluate(() => __g.openMenu()); await p.waitForTimeout(200);
  await p.click('#mbox .mbtn >> text=Музыка: включена'); await p.waitForTimeout(300);
  const r2 = await p.evaluate(() => ({ playing: __g.Sfx.playing(), music: __g.S.music, label: document.getElementById('mbox').textContent.includes('Музыка: выключена') }));
  const n2 = await notes(1500);
  check(!r2.playing && r2.music === false && r2.label && n2 <= 2, '2 music switch turns it off', JSON.stringify({ ...r2, notes: n2 }));
  await p.click('#mbox .mbtn >> text=Музыка: выключена'); await p.waitForTimeout(300);
  check(await p.evaluate(() => __g.Sfx.playing()), '3 and back on');
  await p.evaluate(() => document.querySelector('#mbox .mbtn.main').click()); await p.waitForTimeout(300);

  // sound switch stops music, background stops music
  await p.click('#bSound'); await p.waitForTimeout(200);
  const r4 = await p.evaluate(() => __g.Sfx.playing());
  await p.click('#bSound'); await p.waitForTimeout(200);
  const r5 = await p.evaluate(() => __g.Sfx.playing());
  check(!r4 && r5, '4 sound off silences the music too; sound on brings it back', JSON.stringify({ off: r4, on: r5 }));
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  const r6 = await p.evaluate(() => __g.Sfx.playing());
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  const r7 = await p.evaluate(() => __g.Sfx.playing());
  check(!r6 && r7, '5 music pauses in the background and resumes', JSON.stringify({ hidden: r6, back: r7 }));

  // vibration
  const r8 = await p.evaluate(() => {
    const g = __g, S = g.S; __vib.length = 0;
    S.money = 1e6; g.buyUpg('spd', false); g.Sfx.play('buy');
    const withOn = __vib.slice();
    S.vib = false; __vib.length = 0; g.Sfx.play('unlock');
    const withOff = __vib.slice();
    S.vib = true;
    return { withOn, withOff };
  });
  check(r8.withOn.length >= 1 && r8.withOff.length === 0, '6 vibration on key moments; its switch turns it off', JSON.stringify(r8));
  await p.evaluate(() => __g.openMenu()); await p.waitForTimeout(200);
  const menu = await p.evaluate(() => document.getElementById('mbox').textContent);
  check(/Вибрация: включена/.test(menu) && /Музыка/.test(menu), '7 menu shows music and vibration switches');
  // reload keeps the music choice
  await p.evaluate(() => { __g.S.music = false; __g.saveGame(); });
  await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(400);
  await p.click('#bPlay', { force: true }); await p.waitForTimeout(500);
  check(!(await p.evaluate(() => __g.Sfx.playing())), '8 music choice remembered after a reload');
  check(errs.length === 0, '9 no page errors', errs.join('\n'));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
