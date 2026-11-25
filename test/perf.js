const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(400);
  await p.click('#bPlay', { force: true });
  const r = await p.evaluate(() => {
    const g = __g, S = g.S;
    for (const c of S.ch) { c.unlocked = true; c.procs[0].built = true; c.procs[1].built = true; }
    g.W.trees = g.W.trees.filter(t => t.ch < 0);
    const maxAll = id => { while (g.buyUpg(id, true)) {} };
    for (let i = 0; i < 3; i++) { maxAll('hh' + i); maxAll('hc1_' + i); maxAll('hc2_' + i); S.upg['plots' + i] = 9; S.upg['grow' + i] = 12; S.upg['rate1_' + i] = 10; S.upg['rate2_' + i] = 10; }
    S.upg.cap = 16; S.upg.spd = 8; S.money = 1e9; S.runEarned = 1e8;
    g.setPaused(true);
    for (let i = 0; i < 30 * 90; i++) { g.update(1 / 30); }
    const out = { workers: g.W.workers.length, parts: g.FX.parts.length };
    // time update + render
    let t0 = performance.now();
    for (let i = 0; i < 300; i++) g.update(1 / 60);
    out.updateMs = +((performance.now() - t0) / 300).toFixed(3);
    t0 = performance.now();
    for (let i = 0; i < 120; i++) g.render();
    out.renderMs = +((performance.now() - t0) / 120).toFixed(2);
    g.setPaused(false);
    return out;
  });
  console.log(JSON.stringify(r));
  // real frame rate
  const fps = await p.evaluate(() => new Promise(res => { let n = 0; const t0 = performance.now(); function f() { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res(n / 2); } requestAnimationFrame(f); }));
  console.log('rAF fps (headless, software GL):', fps);
  await p.evaluate(() => { __g.spawnCrate(); __g.applyBoost('speed'); __g.applyBoost('income'); __g.P.x = 0; __g.P.y = 120; });
  await p.waitForTimeout(900);
  await p.screenshot({ path: '/tmp/shots/n_crate_chips.png' });
  console.log('errors:', errs.length ? '\n' + errs.join('\n') : 'none');
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
