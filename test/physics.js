/* player and world physics: inertia per surface, crisp turning, sliding along walls, bounces, ripples */
const { chromium } = require('playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(400);
  await p.click('#bPlay', { force: true }); await p.waitForTimeout(300);
  const g = (f, a) => p.evaluate(f, a);
  await g(() => { const G = __g; G.S.daily.last = G.dayKey(); G.achAllDone(); G.setPaused(true); G.S.intro = true; });
  const r = await g(() => {
    const G = __g, P = G.P, out = {}, dt = 1 / 60;
    const run = (n, ix, iy) => { G.inp.x = ix; G.inp.y = iy; for (let k = 0; k < n; k++) G.update(dt); };
    const free = () => { G.W.crates.length = 0; };
    /* surfaces */
    const pth = G.W.market; out.surfMarketPath = G.surfaceAt(pth.zx, pth.zy + 40).id;
    out.surfGrass = G.surfaceAt(-1450, -1200).id;
    /* acceleration on grass: quick but not instant; stops with a little glide */
    P.x = -1300; P.y = -1150; P.vx = P.vy = 0; free();
    const top = G.pSpeed();
    G.inp.x = 1; G.inp.y = 0; G.update(dt); out.firstFrame = P.vx / top;
    let t90 = 0; for (let k = 1; k < 120; k++) { G.update(dt); if (P.vx >= top * 0.9) { t90 = (k + 1) * dt; break; } }
    out.t90 = +t90.toFixed(3);
    const x0 = P.x; run(60, 0, 0); out.glide = Math.round(P.x - x0); out.stopped = Math.abs(P.vx) < 0.01;
    /* reversing direction is quicker than starting */
    run(60, 1, 0); let tRev = 0; G.inp.x = -1; for (let k = 0; k < 60; k++) { G.update(dt); if (P.vx <= 0) { tRev = (k + 1) * dt; break; } }
    out.tRev = +tRev.toFixed(3);
    /* mud and water are slower than a path */
    const sty = G.W.fields.find(f => f.c.animal === 'pig'), fish = G.W.fields.find(f => f.c.animal === 'fish');
    G.S.ch[sty.ch].unlocked = true; G.S.ch[fish.ch].unlocked = true;
    const m = G.mudPools(sty)[0];
    out.surfMud = G.surfaceAt(m.x, m.y).id; out.surfWater = G.surfaceAt(fish.cx, fish.cy).id;
    const speedOn = (x, y) => { P.x = x; P.y = y; P.vx = P.vy = 0; G.inp.x = 0.0001; G.inp.y = 0; let mx = 0; for (let k = 0; k < 90; k++) { P.x = x; P.y = y; G.inp.x = 1; G.update(dt); mx = Math.max(mx, Math.hypot(P.vx, P.vy)); } return mx; };
    out.vMud = Math.round(speedOn(m.x, m.y)); out.vWater = Math.round(speedOn(fish.cx, fish.cy)); out.vGrass = Math.round(speedOn(-1300, -1150));
    const pathPt = (() => { for (let x = -800; x < 800; x += 7) for (let y = -300; y < 300; y += 7) if (G.surfaceAt(x, y).id === 'path') return [x, y]; return null; })();
    out.vPath = pathPt ? Math.round(speedOn(pathPt[0], pathPt[1])) : 0;
    /* ripples while wading */
    const before = G.FX.parts.filter(q => q.kind === 'ring').length;
    P.x = fish.cx - 60; P.y = fish.cy; P.vx = P.vy = 0; run(60, 1, 0);
    out.ripples = G.FX.parts.filter(q => q.kind === 'ring').length - before;
    /* sliding: push diagonally into the market wall; the player slides along it and never gets inside */
    const r0 = G.W.market.fp; P.x = r0.x0 - 30; P.y = (r0.y0 + r0.y1) / 2; P.vx = P.vy = 0;
    let inside = 0, minX = 1e9, vxTouch = 0, touch = 0; const yStart = P.y;
    for (let k = 0; k < 60; k++) { G.inp.x = 0.8; G.inp.y = 0.6; G.update(dt); if (P.x > r0.x0 && P.x < r0.x1 && P.y > r0.y0 && P.y < r0.y1) inside++; minX = Math.min(minX, P.x);
      if (Math.abs(P.x - (r0.x0 - 11)) < 0.5 && P.y > r0.y0 && P.y < r0.y1) { touch++; vxTouch = Math.max(vxTouch, Math.abs(P.vx)); } }
    out.inside = inside; out.slid = Math.round(P.y - yStart); out.vyAlongWall = Math.round(P.vy); out.vxIntoWall = Math.round(vxTouch); out.touch = touch;
    G.inp.x = 0; G.inp.y = 0;
    /* a crate falls, bounces and settles */
    free(); G.spawnCrate(); const cr = G.W.crates[0]; out.crate = !!cr;
    if (cr) { cr.x = P.x + 400; cr.y = P.y; let bounces = 0, prev = cr.vz; out.z0 = cr.z;
      for (let k = 0; k < 180; k++) { G.update(dt); if (prev < 0 && cr.vz > 0) bounces++; prev = cr.vz; }
      out.crateZ = cr.z; out.bounces = bounces; }
    /* harvest stalks land and stop on the bed */
    G.FX.parts.length = 0;
    const wf = G.W.fields[0], tl = wf.tiles.find(t => t.active) || wf.tiles[0]; tl.active = true; tl.g = 1;
    P.x = tl.x; P.y = tl.y; P.hcd = 0; G.update(dt);
    const st = G.FX.parts.filter(q => q.kind === 'stalk'); out.stalks = st.length;
    for (let k = 0; k < 40; k++) G.update(dt);
    out.stalksLanded = G.FX.parts.filter(q => q.kind === 'stalk' && q.y <= q.gy + 0.01).length;
    out.stalksBelow = G.FX.parts.filter(q => q.kind === 'stalk' && q.y > q.gy + 0.01).length;
    return out;
  });
  console.log(JSON.stringify(r));
  ok(r.surfGrass === 'grass' && r.surfMud === 'mud' && r.surfWater === 'water', 'surfaces: grass, mud and water are told apart');
  ok(r.firstFrame > 0.05 && r.firstFrame < 0.5, 'the player speeds up, not instantly (' + r.firstFrame.toFixed(2) + ' of top speed in the first frame)');
  ok(r.t90 > 0 && r.t90 < 0.3, 'still responsive: 90% speed in ' + r.t90 + ' s');
  ok(r.glide > 2 && r.glide < 40 && r.stopped, 'glides a little after letting go and stops (' + r.glide + ' px)');
  ok(r.tRev > 0 && r.tRev < 0.15, 'turning round is quick (' + r.tRev + ' s)');
  ok(r.vMud < r.vGrass * 0.7 && r.vWater < r.vGrass * 0.8, 'mud and water slow the player (mud ' + r.vMud + ', water ' + r.vWater + ', grass ' + r.vGrass + ')');
  ok(r.vPath > r.vGrass, 'paths are a little faster (' + r.vPath + ' > ' + r.vGrass + ')');
  ok(r.ripples > 0, 'wading leaves ripples (' + r.ripples + ')');
  ok(r.inside === 0, 'never inside a building');
  ok(Math.abs(r.slid) > 40 && Math.abs(r.vyAlongWall) > 30, 'slides along the wall instead of sticking (' + r.slid + ' px, v=' + r.vyAlongWall + ')');
  ok(r.touch > 5 && r.vxIntoWall < 1, 'no speed left pushing into the wall while touching it (' + r.vxIntoWall + ' over ' + r.touch + ' frames)');
  ok(r.crate && r.z0 > 0 && r.crateZ === 0 && r.bounces >= 1, 'a crate falls, bounces ' + r.bounces + ' time(s) and settles');
  ok(r.stalks > 0 && r.stalksBelow === 0 && r.stalksLanded > 0, 'cut stalks land on the bed and do not fall through (' + r.stalksLanded + '/' + r.stalks + ')');
  ok(!errs.length, 'no errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS');
})();
