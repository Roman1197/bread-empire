/* the day on the farm, lamps and lights, the camera flight to a new district, tidier messages, the living title */
const { chromium } = require('playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(600);
  ok((await p.$$('#grains i')).length === 16, 'golden grains drift behind the title');
  const c0 = await p.evaluate(() => [__g.cam.x, __g.cam.y]); await p.waitForTimeout(1500); const c1 = await p.evaluate(() => [__g.cam.x, __g.cam.y]);
  ok(Math.hypot(c1[0] - c0[0], c1[1] - c0[1]) > 1, 'the camera drifts slowly over the farm behind the title');
  await p.click('#bPlay', { force: true }); await p.waitForTimeout(300);
  const g = (f, a) => p.evaluate(f, a);
  await g(() => { const G = __g; G.S.daily.last = G.dayKey(); G.achAllDone(); G.setPaused(true); G.S.intro = true; });
  const r = await g(() => {
    const G = __g, out = {};
    out.phases = [0.2, 0.55, 0.78, 0.925].map(ph => { G.setSky(ph); return [+G.SKY.night.toFixed(2), +G.SKY.gold.toFixed(2), +G.SKY.dawn.toFixed(2)]; });
    G.setSky(-1);
    out.start = +G.dayPhase().toFixed(2);
    const L = G.lamps(); out.lamps = L.length;
    out.lampClear = L.every(l => !G.W.procs.some(ch => ch.some(pr => l.x > pr.fp.x0 && l.x < pr.fp.x1 && l.y > pr.fp.y0 && l.y < pr.fp.y1)) && !G.W.fields.some(f => l.x > f.x0 && l.x < f.x1 && l.y > f.y0 && l.y < f.y1));   /* also where buildings will go */
    /* draws at every hour without errors; the night costs little */
    const cost = ph => { G.setSky(ph); let m = 1e9; for (let r = 0; r < 4; r++) { const t0 = performance.now(); for (let i = 0; i < 30; i++) G.render(); m = Math.min(m, (performance.now() - t0) / 30); } return m; };
    out.day = +cost(0.2).toFixed(2); out.night = +cost(0.78).toFixed(2); cost(0.55); cost(0.925); G.setSky(-1);
    /* a full day passes in DAY_LEN seconds of play */
    G.setPaused(false); const ph0 = G.dayPhase(); for (let k = 0; k < 30 * 60; k++) G.update(1 / 30); out.dPh = +(G.dayPhase() - ph0).toFixed(3);
    /* opening a district flies the camera there and back */
    G.setPaused(true); const i = 1, f = G.W.fields[i]; G.S.money = 1e12; G.P.x = 0; G.P.y = 200; G.camSnap && G.camSnap();
    const u = G.W.pads.find(q => q.id === 'u' + i); u.buy();
    out.fly = G.CAMFLY.on;
    let near = 1e9; for (let k = 0; k < 60; k++) { G.updateCamera ? G.updateCamera(1 / 30) : 0; near = Math.min(near, Math.hypot(G.cam.x - f.cx, G.cam.y - f.cy)); }
    for (let k = 0; k < 120; k++) G.updateCamera && G.updateCamera(1 / 30);
    out.flyNear = Math.round(near); out.back = Math.round(Math.hypot(G.cam.x - G.P.x, G.cam.y - (G.P.y - 14))); out.flyDone = !G.CAMFLY.on;
    return out;
  });
  console.log(JSON.stringify(r));
  ok(r.phases[0][0] === 0 && r.phases[0][1] === 0, 'midday: no tint');
  ok(r.phases[1][1] > 0.8, 'golden hour glows');
  ok(r.phases[2][0] === 1, 'night falls');
  ok(r.phases[3][2] > 0.5 && r.phases[3][0] < 0.6, 'a pink dawn follows');
  ok(r.start < 0.2, 'the game opens in the morning');
  ok(Math.abs(r.dPh - 60 / 420) < 0.01, 'a day lasts 7 minutes of play');
  ok(r.lamps >= 6 && r.lampClear, 'lamp posts line the roads, clear of buildings and fields (' + r.lamps + ')');
  ok(r.night < r.day + 1.5, 'the night pass costs little (' + r.day + ' → ' + r.night + ' ms per frame)');
  ok(r.fly && r.flyNear < 120 && r.flyDone && r.back < 60, 'opening a district flies the camera there and back (closest ' + r.flyNear + ' px)');
  /* messages: at most two toasts, the same one refreshes, and they step back for a banner */
  const t = await g(() => { const G = __g; document.getElementById('toasts').innerHTML = '';
    G.toast('a'); G.toast('b'); G.toast('c'); G.toast('c'); const n = document.getElementById('toasts').children.length, txt = [...document.getElementById('toasts').children].map(e => e.textContent).join('');
    G.banner('X', 'y'); return { n, txt, hide: document.body.classList.contains('bannering') }; });
  ok(t.n === 2 && t.txt === 'bc', 'at most two toasts, a repeat refreshes instead of stacking (' + t.txt + ')');
  ok(t.hide, 'toasts step back while a banner shows');
  await p.waitForTimeout(2700);
  ok(!(await g(() => document.body.classList.contains('bannering'))), 'and come back after it');
  ok(!errs.length, 'no errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS');
})();
