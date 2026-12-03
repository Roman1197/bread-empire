/* smaller teams and tired workers: caps, refund for old saves, breaks, cheering, managers never tire */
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
  const r = await g(() => {
    const G = __g, out = {}, dt = 1 / 30;
    out.caps = ['hh0', 'hc1_0', 'hc2_0'].map(id => G.UPGM[id].max);
    /* an old save with a big team: levels come down, the extra hires are paid back, the extra workers leave */
    const old = JSON.parse(JSON.stringify(G.S)); old.upg.hh0 = 6; old.upg.hc1_0 = 4; old.upg.hc2_0 = 4; old.money = 1000; old.ch[0].procs[0].built = old.ch[0].procs[1].built = true;
    const expect = [['hh0', 3, 6], ['hc1_0', 2, 4], ['hc2_0', 2, 4]].reduce((s, [id, a, b2]) => { for (let l = a; l < b2; l++) s += G.UPGM[id].costF(l); return s; }, 0);
    G.loadSave(old); G.setPaused(true);
    out.lv = [G.S.upg.hh0, G.S.upg.hc1_0, G.S.upg.hc2_0]; out.refund = G.S.money - 1000; out.expect = expect;
    out.team = G.W.workers.filter(w => w.ch === 0).length;
    /* breaks: a harvester works a while, then sits down and waits */
    const w = G.W.workers.find(q => q.ch === 0 && q.role === 'h'); G.P.x = 1300; G.P.y = 1100;
    let restAt = 0; for (let k = 0; k < 30 * 200 && !w.rest; k++) { G.update(dt); restAt = (k + 1) * dt; }
    out.restAt = Math.round(restAt); out.rested = !!w.rest;
    const x0 = w.x, y0 = w.y; for (let k = 0; k < 30 * 5; k++) G.update(dt);
    out.stays = Math.hypot(w.x - x0, w.y - y0) < 1;
    /* the player walks up: the worker gets going again */
    const c0 = G.S.stats.cheered | 0; G.P.x = w.x + 20; G.P.y = w.y; G.update(dt);
    out.cheered = !w.rest && (G.S.stats.cheered | 0) >= c0 + 1;   /* other tired workers close by get cheered too */
    const c1 = G.S.stats.cheered | 0;
    /* left alone, a worker gets up by himself after the nap, so the farm never stops */
    w.rest = true; w.restT = 0; G.P.x = 1300; G.P.y = 1100;
    let up = 0; for (let k = 0; k < 30 * 200 && w.rest; k++) { G.update(dt); up = (k + 1) * dt; }
    out.selfWake = Math.round(up); out.cheeredStill = (G.S.stats.cheered | 0) === c1;
    /* a manager never tires */
    G.S.upg.mg0 = 1; G.S.ch[0].unlocked = true; G.syncWorkers(); const m = G.W.workers.find(q => q.role === 'm');
    for (let k = 0; k < 30 * 300; k++) G.update(dt);
    out.mgr = !!m && !m.rest;
    /* draw a resting worker without errors */
    w.rest = true; w.restT = 40; G.P.x = w.x - 120; G.P.y = w.y + 60; G.setPaused(false); G.render();
    return out;
  });
  console.log(JSON.stringify(r));
  ok(JSON.stringify(r.caps) === '[3,2,2]', 'teams are smaller: 3 harvesters, 2 couriers, 2 loaders per district');
  ok(JSON.stringify(r.lv) === '[3,2,2]' && r.team === 7, 'an old save with a big team keeps the new maximum (' + r.team + ' workers)');
  ok(Math.abs(r.refund - r.expect) < 1 && r.refund > 0, 'the extra hires are paid back ($' + Math.round(r.refund) + ')');
  ok(r.rested && r.restAt >= 30 && r.restAt <= 140, 'a worker takes a break after a spell of work (' + r.restAt + ' s)');
  ok(r.stays, 'while resting he stops working');
  ok(r.cheered, 'the player walking up gets him going again');
  ok(r.selfWake >= 140 && r.selfWake <= 160 && r.cheeredStill, 'left alone he gets up after the nap (' + r.selfWake + ' s), not counted as cheered');
  ok(r.mgr, 'managers never tire');
  await p.waitForTimeout(200); await p.screenshot({ path: '/tmp/workers_rest.png' });
  ok(!errs.length, 'no errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS');
})();
