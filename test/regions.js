/* farm levels: region challenges every few tasks; finishing one moves the farm to the next region and raises the goal */
const { chromium } = require('playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(400);
  await p.click('#bPlay', { force: true }); await p.waitForTimeout(300);
  const g = (f, a) => p.evaluate(f, a);
  await g(() => { const G = __g; G.S.daily.last = G.dayKey(); G.achAllDone(); G.setPaused(true); G.S.intro = true; });
  const r1 = await g(() => {
    const G = __g, S = G.S; const out = {};
    out.start = G.regionNow().id; out.bigger = false;
    S.ltn = 6; S.lt = null;                       /* the sixth endless task */
    const t = G.ltMake(); S.lt = t; out.kind = t.kind; out.goal = t.n;
    out.text = G.ltInfo(t).text;
    S.runEarned += t.n;                          /* earn the target */
    const before = S.rg | 0;
    out.done = G.ltTick();
    out.rg = S.rg; out.ltn = S.ltn; out.opened = before + 1 === (S.rg | 0);
    out.now = G.regionNow().id;
    S.ltn = 12; S.lt = null;                     /* the next region asks for more */
    S.rg = 1; const t2 = G.ltMake(); out.goal2 = t2.n; out.bigger = t2.n > t.n;
    S.lt = null; S.ltn = 13;
    G.setPaused(false);
    return out;
  });
  console.log(JSON.stringify(r1));
  ok(r1.start === 'meadow', 'the farm starts in the summer meadow');
  ok(r1.kind === 'region', 'the sixth endless task is a region challenge');
  ok(/Испытание/.test(r1.text) && /Зимняя/.test(r1.text), 'the challenge names the next region: ' + r1.text);
  ok(r1.done === true && r1.rg === 1, 'finishing it opens the next region');
  ok(r1.now === 'snow', 'the farm now looks like the winter farm');
  ok(r1.bigger, 'the next region challenge asks for more (' + r1.goal2 + ' > ' + r1.goal + ')');
  /* run the farm in the new region for a few seconds and look at it */
  await g(() => { for (let k = 0; k < 60; k++) __g.update(1 / 30); __g.render(); });
  await p.waitForTimeout(300);
  await p.screenshot({ path: '/tmp/region_snow.png' });
  /* the save keeps the region */
  const kept = await g(() => { const s = JSON.parse(localStorage.getItem('bread-empire-v1') || '{}'); __g.saveGame(); return (JSON.parse(localStorage.getItem('bread-empire-v1') || '{}')).rg; });
  ok(kept === 1, 'the region is saved (' + kept + ')');
  ok(!errs.length, 'no errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS');
})();
