/* craft mini-games: each building plays its own craft; a sensible player does well, frantic tapping does badly,
   later stages add hazards; tap opens, drags do not; pens open only when standing at them; payout, streak, cooldown */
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
  await g(() => { const G = __g; G.S.daily.last = G.dayKey(); G.achAllDone(); G.setPaused(true); G.S.intro = true; G.S.money = 1e12; });
  /* the craft map */
  const map = await g(() => { const G = __g, out = {}; G.CHAINS.forEach((c, i) => { out[c.id] = [G.craftOf(G.W.procs[i][0]), G.craftOf(G.W.procs[i][1])]; }); return out; });
  const want = { wheat: ['mill', 'oven'], berry: ['vat', 'oven'], pumpkin: ['sort', 'oven'], flowers: ['hive', 'oven'], cocoa: ['roast', 'oven'], sunflower: ['roast', 'press'],
    hens: ['whisk', 'oven'], cows: ['cheese', 'oven'], sheep: ['spin', 'spin'], fish: ['smoke', 'can'], pigs: ['stuff', 'oven'], horses: ['roller', 'bars'] };
  ok(JSON.stringify(map) === JSON.stringify(want), 'each of the 12 districts plays its own crafts ' + JSON.stringify(map));
  /* simulate every game with a sensible player and a frantic random tapper */
  const sim = await g(() => {
    const G = __g, MG = G.MG, dt = 1 / 30, res = {};
    const policies = {
      mill(st, m) { const [lo, hi] = m.bands[st.stage]; if (st.stall) return; if (st.stone) { m.up(st); m.down(st, 80, 32); return; }
        if (st.fine >= lo + (hi - lo) * 0.45) { m.up(st); m.down(st, 88, 84); return; }
        if (st.hold && st.H > 0.85) m.up(st); else if (!st.hold && st.H < 0.4) m.down(st, 45, 62); },
      oven(st, m) { const [lo, hi] = m.bands[st.stage], mid = (lo + hi) / 2; if (st.T < mid - 0.03 && !st.hold) m.down(st, 15, 82); else if (st.T >= mid && st.hold) m.up(st);
        const xs = m.xs(st.slots.length); st.slots.forEach((s, k) => { if (s.w <= 0 && s.b >= 0.9 && s.b <= 1.04) m.down(st, xs[k], 52); }); },
      vat(st, m) { const [lo, hi] = m.band(st); m.down(st, 88, 86 - 60 * ((lo + hi) / 2)); m.up(st); st._t = (st._t || 0) - dt;
        if (st.foam.length >= 2 && st._t <= 0) { const f = st.foam.reduce((a, b) => (b.r > a.r ? b : a)); m.down(st, f.x, f.y - 10); st._t = 0.25; }
        st._a = (st._a || 0) + 0.5; m.down(st, 46 + Math.cos(st._a) * 20, 50 + Math.sin(st._a) * 9); m.move(st, 46 + Math.cos(st._a + 0.5) * 20, 50 + Math.sin(st._a + 0.5) * 9); m.up(st); },
      press(st, m) { const [lo, hi] = m.bands[st.stage], mid = (lo + hi) / 2; if (st.jug >= 0.92) { if (st.hold) m.up(st); m.down(st, 84, 76); return; }
        if (st.P > 0.9 && !st.spin) { m.down(st, 84, 46); return; }
        if (st.P < mid - 0.04 && !st.hold) m.down(st, 40, 50); else if (st.P >= mid && st.hold) m.up(st); },
      smoke(st, m) { if (st.F < 0.62) m.down(st, 15, 84);
        st._t = (st._t || 0) - dt;
        st.racks.forEach((it, k) => { if (it.c >= 1.02 && it.c <= 1.2) m.down(st, 52, m.ys[k]); });
        if (st._t <= 0) { st._t = 2.5; const bot = st.racks[0]; if (bot.c < 1 && bot.c > 0.5) m.down(st, 52, m.ys[0]); } },
      hive(st, m) { st._t = (st._t || 0) - dt; if (st._t > 0) return;
        if (st.wasp) { m.down(st, st.wasp.x, st.wasp.y); st._t = 0.2; return; }
        if (st.A >= 0.38 && st.S < 0.5) { m.down(st, 15, 84); st._t = 0.35; return; }
        const k = st.frames.findIndex(f => f.f >= 0.85); if (k >= 0 && st.A < 0.4) { m.down(st, m.xs[k], 54); st._t = 0.25; } },
      pen(st, m) { st._t = (st._t || 0) - dt; if (st._t > 0) return;
        if (st.A >= 0.4) { const a = st.animals[0]; m.down(st, a.x, a.y); st._t = 0.3; return; }
        const it = st.items.find(i => !i.bad && !st.animals.some(a => a.angry > 0 && Math.hypot(i.x - a.x, i.y - a.y) < 14));
        if (it) { m.down(st, it.x, it.y); st._t = 0.28; } },
      sort(st, m) { st._t = (st._t || 0) - dt; if (st._t > 0) return; const it = st.items.find(i => i.k !== 'green' && i.x > 8); if (it) { m.down(st, it.x, it.y); st._t = 0.12; } },
      roast(st, m) { if (st.phase === 'roast') { const [lo, hi] = m.wins[st.stage]; if (st.r >= lo + (hi - lo) * 0.4) { m.up(st); m.down(st, 50, 52); return; }
          if (st.T < 0.65 && !st.hold) m.down(st, 15, 84); else if (st.T >= 0.72 && st.hold) m.up(st); return; }
        st._t = (st._t || 0) - dt; if (st._t > 0) return; const b = st.tray.find(q => q.bad && !q.gone); if (b) { m.down(st, b.x, b.y); st._t = 0.15; } },
      whisk(st, m) { const [lo, hi] = m.bands[st.stage]; st._t = (st._t || 0) - dt; if (st._t <= 0) { m.down(st, 45, 58); st._t = 1 / ((lo + hi) / 2); }
        const inb = st.pace >= lo + 0.2 && st.pace <= hi - 0.2; if (inb !== st.oil && (inb || st.pace < lo || st.pace > hi)) m.down(st, 84, 80); },
      chutes(st, m) { if (st.e - st.last < 0.55) return; let best = -1, n = 0;
        st.lanes.forEach((q, k) => { if (q[0] && q[0].y >= m.GATE - 1 && Math.abs(st.bx - m.xs[k]) < 4.5 && q.length > n) { n = q.length; best = k; } }); if (best >= 0) m.down(st, m.xs[best], 70); },
      cheese(st, m) { const [lo, hi] = m.band, mid = (lo + hi) / 2; st._t = (st._t || 0) - dt;
        if (st._t <= 0) { if (st.T < mid - 0.04) { m.down(st, 12, 40); st._t = 0.25; } else if (st.T > mid + 0.04) { m.down(st, 12, 80); st._t = 0.25; } }
        st.molds.forEach((q, k) => { if (q.s === 'press' || q.s === 'flip') m.down(st, m.xs[k], 58); }); },
      stuff(st, m) { const big = st.bubbles.find(b => b.r > 2.4); if (big) { m.up(st); m.down(st, big.x, 56); return; }
        if (st.fill >= 0.88) { m.up(st); m.down(st, 86, 80); return; } if (!st.hold) m.down(st, 15, 60); },
      roller(st, m) { const next = st.clumps.filter(k => k.x < 70).sort((a, b) => b.x - a.x)[0]; if (!next) return;
        if (st.gap < next.s) m.down(st, 44, 84); else if (st.gap > next.s) m.down(st, 22, 84); },
      bars(st, m) { const h = st.molds.find(q => Math.abs(q.x - m.HOP) < 4 && !q.add); if (h) m.down(st, m.HOP, 32);
        const pm = st.molds.find(q => Math.abs(q.x - m.PRESS) < 6 && !q.crushed); if (pm && pm.d < 0.82) { if (!st.hold) m.down(st, m.PRESS, 32); } else if (st.hold) m.up(st); },
      can(st, m) { const k = st.cans.find(q => !q.sealed && !q.crushed && !q.dent && Math.abs(q.x - m.HEAD) < 1.5); if (k) m.down(st, m.HEAD, 50); },
    };
    policies.spin = policies.press;
    const runOne = (kind, smart) => {
      const OUT = { mill: 'flour', oven: 'bread', vat: 'jam', press: 'oil', spin: 'yarn', smoke: 'smoked', pen: 'milk', sort: 'puree', roast: 'choco', whisk: 'mayo', chutes: 'egg', cheese: 'cheese', stuff: 'sausage', roller: 'flakes', bars: 'granola', can: 'canned' };
      const m = MG[kind], cx = { out: OUT[kind] || 'bread', an: 'cow' };
      const st = m.init(cx); let n = 0, rnd = 0, stages = new Set(), hz = {};
      while (n++ < 40 * 30) {
        if (m.update(st, dt)) break;
        stages.add(st.stage);
        if (smart) policies[kind](st, m);
        else { /* frantic: taps all over, holds now and then */ if (Math.random() < 0.35) { const x = Math.random() * 100, y = 20 + Math.random() * 75; m.down && m.down(st, x, y); if (Math.random() < 0.7) m.up && m.up(st, x, y); } }
        if (st.stone) hz.stone = Math.min(hz.stone ?? 9, st.stage);
        if (st.slots && st.slots.length === 3) hz.slot3 = 1;
        if (st.wasp) hz.wasp = Math.min(hz.wasp ?? 9, st.stage);
        if (st.animals && st.animals.some(a => a.angry > 0)) hz.angry = Math.min(hz.angry ?? 9, st.stage);
        if (st.items && st.items.some(i => i.bad)) hz.bad = 1;
        if (st.cans && st.cans.some(k => k.dent)) hz.dent = Math.min(hz.dent ?? 9, st.stage);
        if (st.lanes && st.lanes.some(q => q.some(e => e.bad))) hz.cracked = Math.min(hz.cracked ?? 9, st.stage);
        if (st.fl && /Узел|комок|Скачок/.test(st.fl.s)) hz.knot = Math.min(hz.knot ?? 9, st.stage);
        if (st.fl && /Сквозняк/.test(st.fl.s)) hz.draft = Math.min(hz.draft ?? 9, st.stage);
      }
      return { q: +Math.min(1, st.pts / st.goal).toFixed(2), best: st.best, bad: st.bad, stages: [...stages].length, hz };
    };
    for (const kind of ['mill', 'oven', 'vat', 'press', 'spin', 'smoke', 'hive', 'pen', 'sort', 'roast', 'whisk', 'chutes', 'cheese', 'stuff', 'roller', 'bars', 'can']) {
      const sm = [], rn = []; let hz = {}, stages = 0, best = 0;
      for (let r = 0; r < 3; r++) { const a = runOne(kind, true); sm.push(a.q); hz = Object.assign(hz, a.hz); stages = Math.max(stages, a.stages); best = Math.max(best, a.best); rn.push(runOne(kind, false).q); }
      res[kind] = { smart: +(sm.reduce((a, b) => a + b) / 3).toFixed(2), random: +(rn.reduce((a, b) => a + b) / 3).toFixed(2), stages, best, hz };
    }
    return res;
  });
  for (const k in sim) {
    const r = sim[k];
    console.log(k, JSON.stringify(r));
    ok(r.smart >= 0.65, k + ': a sensible player does well (' + r.smart + ')');
    ok(r.random <= 0.5 && r.random < r.smart - 0.25, k + ': frantic random tapping does badly (' + r.random + ')');
    ok(r.stages === 3 && r.best >= 3, k + ': three stages, streaks possible (best ' + r.best + ')');
  }
  ok(sim.mill.hz.stone >= 1, 'mill: stones only from stage 2');
  ok(sim.oven.hz.slot3 === 1, 'oven: a third loaf in the last stage');
  ok(sim.press.hz.knot >= 1, 'press: hard lumps only from stage 2');
  ok(sim.smoke.hz.draft >= 1, 'smokehouse: draughts only from stage 2');
  ok(sim.hive.hz.wasp >= 1, 'hive: wasps only from stage 2');
  ok(sim.pen.hz.angry >= 1 && sim.pen.hz.bad === 1, 'pen: cranky animals from stage 2, spoiled produce late');
  ok(sim.can.hz.dent >= 1, 'cannery: dented cans only from stage 2');
  ok(sim.chutes.hz.cracked === 2, 'coop: cracked eggs in the last stage');
  /* the real flow: tap a built workshop, play, get paid with the streak bonus, cooldown; drags do not open */
  const spot = await g(() => { const G = __g, pr = G.W.procs[0][1]; pr.st.built = true; G.S.mg = {}; G.setPaused(true);
    const s = G.worldToScreen((pr.fp.x0 + pr.fp.x1) / 2, (pr.fp.y0 + pr.fp.y1) / 2); return { x: s.x, y: s.y }; });
  await p.mouse.move(spot.x - 60, spot.y); await p.mouse.down(); await p.mouse.move(spot.x, spot.y, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(150);
  ok(!(await p.$('#mini.on')), 'a joystick drag across a workshop does not open it');
  await p.mouse.click(spot.x, spot.y); await p.waitForTimeout(200);
  const kind = await g(() => __g.MINI.kind);
  ok(await p.$('#mini.on') && kind === 'oven', 'tapping the bakery opens the oven game (' + kind + ')');
  /* real pointer input on the canvas: hold the fire button, the oven heats up */
  const box = await p.$eval('#mini canvas', el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  const T0 = await g(() => __g.MINI.st.T);
  await p.mouse.move(box.x + box.w * 0.15, box.y + box.h * 0.82); await p.mouse.down(); await p.waitForTimeout(700); await p.mouse.up();
  const T1 = await g(() => __g.MINI.st.T);
  ok(T1 > T0 + 0.15, 'holding the fire button on screen heats the oven (' + T0.toFixed(2) + ' → ' + T1.toFixed(2) + ')');
  await p.screenshot({ path: '/tmp/craft_oven.png' });
  const m0 = await g(() => __g.S.money);
  await g(() => { const st = __g.MINI.st; st.pts = st.goal; st.best = 6; st.time = 0.01; });
  await p.waitForTimeout(300);
  const res = await g(() => __g.MINI.res); const m1 = await g(() => __g.S.money);
  ok(res && res.q === 1 && res.bonus === 0.48 && m1 > m0, 'a full score with a streak of 6 pays the +48% streak bonus ($' + Math.round(m1 - m0) + ')');
  await p.click('#mini .mgr button'); await p.waitForTimeout(100);
  await p.mouse.click(spot.x, spot.y); await p.waitForTimeout(200);
  ok(!(await p.$('#mini.on')), 'the bakery is on its 60 s cooldown');
  /* closing early pays nothing */
  const early = await g(() => { const G = __g, w = G.W.procs[0][0]; w.st.built = true; G.S.mg = {}; const m0 = G.S.money; G.openMini(w); G.MINI.st.pts = 5; G.miniClose(); return { paid: G.S.money - m0, cd: !!G.S.mg['0_0'] }; });
  ok(early.paid === 0 && !early.cd, 'closing early pays nothing and sets no cooldown');
  /* pens: only when standing at them */
  const pen = await g(() => {
    const G = __g, i = G.CHAINS.findIndex(c => c.id === 'hens'), f = G.W.fields.find(q => q.ch === i); G.S.ch[i].unlocked = true; G.S.mg = {};
    for (const t of f.tiles.slice(0, 6)) t.active = true;
    G.P.x = 0; G.P.y = 0; let s = G.worldToScreen(f.cx, f.cy); G.onWorldTap(s.x, s.y); const far = G.MINI.open;
    G.P.x = f.cx; G.P.y = f.y1 + 30; G.render(); s = G.worldToScreen(f.cx, f.cy); G.onWorldTap(s.x, s.y);
    return { far, near: G.MINI.open, kind: G.MINI.kind, an: G.MINI.st && G.MINI.st.an };
  });
  ok(!pen.far, 'tapping a pen from far away does not open it');
  ok(pen.near && pen.kind === 'chutes', 'standing at the coop, a tap opens the egg-chute game');
  await p.waitForTimeout(1500); await p.screenshot({ path: '/tmp/craft_pen.png' });
  await g(() => __g.miniClose());
  ok(!errs.length, 'no errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS');
})();
