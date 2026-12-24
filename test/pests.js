/* crows and the fox, mini-game stars and the game of the day, the sound of the farm */
const { chromium } = require('playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const SHOTS = process.env.SHOTS;
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__g && document.getElementById('bPlay'));
  await p.click('#bPlay', { force: true }); await p.waitForTimeout(300);
  const g = (f, a) => p.evaluate(f, a);
  await g(() => { const G = __g; G.S.daily.last = G.dayKey(); G.achAllDone(); G.setPaused(true); G.S.intro = true; });

  /* no pests on a brand-new farm */
  const calm = await g(() => { const G = __g; G.PEST.crowT = 0; G.setSky(0.2); for (let k = 0; k < 60; k++) G.update(1 / 30); return G.PEST.flock.on || G.PEST.fox.on; });
  ok(!calm, 'no crows or foxes before the second district opens');

  /* a farm with seven districts */
  await g(() => {
    const G = __g, sv = G.newState();
    for (let i = 0; i <= 6; i++) { sv.ch[i].unlocked = true; sv.ch[i].procs[0].built = true; sv.ch[i].procs[1].built = true; }
    sv.money = 1000; sv.intro = true; sv.daily.last = G.dayKey(); sv.mgDay = { d: '', key: '' };
    G.loadSave(sv); G.achAllDone(); G.setPaused(true);
    for (const w of G.W.workers) w.tire = 1e9;
  });

  /* crows: they land, peck the crop away, and fly off when the player runs up */
  const cr = await g(() => {
    const G = __g, f = G.W.fields[0], out = {};
    G.setSky(0.2); G.P.x = f.cx + 900; G.P.y = f.cy;
    for (const t of f.tiles) if (t.active) t.g = 1;
    out.spawned = G.spawnCrows(0);
    out.n = G.PEST.crows.filter(c => c.on).length;
    const ripe0 = f.tiles.filter(t => t.active && t.g >= 1).length;
    for (let k = 0; k < 30 * 9; k++) { G.P.x = f.cx + 900; G.update(1 / 30); }
    out.landed = G.PEST.flock.landed; out.eaten = G.PEST.flock.eaten; out.pecked = G.S.stats.pecked;
    out.lost = ripe0 - f.tiles.filter(t => t.active && t.g >= 1).length;
    out.arrow = !!G.pestTarget();
    /* while a mini-game is open, nothing moves */
    G.MINI.open = true; const c0 = G.PEST.crows.find(c => c.on), x0 = [c0.x, c0.y, c0.peck]; for (let k = 0; k < 30; k++) G.update(1 / 30);
    out.frozen = c0.x === x0[0] && c0.y === x0[1] && c0.peck === x0[2]; G.MINI.open = false;
    const m0 = G.S.money; G.P.x = c0.x + 40; G.P.y = c0.y; G.P.vx = G.P.vy = 0;
    for (let k = 0; k < 3; k++) G.update(1 / 30);
    out.paid = G.S.money - m0; out.scared = G.S.stats.scared; out.off = G.PEST.crows.filter(c => c.on).every(c => c.st === 'off');
    for (let k = 0; k < 30 * 5; k++) G.update(1 / 30);
    out.gone = !G.PEST.crows.some(c => c.on) && !G.PEST.flock.on; out.life = G.S.life.guard;
    return out;
  });
  console.log(JSON.stringify(cr));
  ok(cr.spawned && cr.n >= 2, 'a flock of crows flies in to a ripe field');
  ok(cr.landed && cr.eaten >= 1 && cr.lost >= cr.eaten && cr.pecked >= 1, 'left alone, they peck the crop away (' + cr.eaten + ' plants)');
  ok(cr.arrow, 'a red arrow points to them');
  ok(cr.frozen, 'they wait while a mini-game is open');
  ok(cr.paid > 0 && cr.scared === 1 && cr.off, 'running up scares the flock off and pays a reward (' + cr.paid + ')');
  ok(cr.gone && cr.life === 1, 'they fly away and the watchman count goes up');

  /* the fox: steals when nobody comes, runs when the player does */
  const fx = await g(() => {
    const G = __g, i = 6, f = G.W.fields[i], out = {};
    G.setSky(0.78); G.PEST.foxNight = true; G.PEST.foxT = -1;
    G.P.x = f.cx + (f.cx < 0 ? 1200 : -1200); G.P.y = f.cy;
    for (const t of f.tiles) if (t.active) t.g = 1;
    out.spawned = G.spawnFox(i);
    const d0 = Math.hypot(G.PEST.fox.x - f.cx, G.PEST.fox.y - f.cy);
    let maxT = 0;
    for (let k = 0; k < 30 * 25 && G.PEST.fox.on; k++) { G.update(1 / 30); if (G.PEST.fox.st === 'steal') maxT = Math.max(maxT, G.PEST.fox.t); }
    out.d0 = Math.round(d0); out.stole = G.S.stats.foxStole; out.stealT = +maxT.toFixed(1);
    for (let k = 0; k < 30 * 4; k++) G.update(1 / 30);
    out.gone1 = !G.PEST.fox.on;
    /* a second one: the player waits by the pen */
    for (const t of f.tiles) if (t.active) t.g = 1;
    for (const pd of G.W.pads) pd.visible = () => false;   /* waiting here must not pay for a hire plate */
    G.spawnFox(i); const m0 = G.S.money, s0 = G.S.stats.foxStole;
    G.P.x = G.PEST.fox.x < f.cx ? f.x0 - 40 : f.x1 + 40; G.P.y = G.PEST.fox.y;
    for (let k = 0; k < 30 * 20 && G.PEST.fox.on && G.PEST.fox.st !== 'flee'; k++) G.update(1 / 30);
    out.fled = G.PEST.fox.st === 'flee'; out.paid = G.S.money - m0; out.safe = G.S.stats.foxStole === s0;
    for (let k = 0; k < 30 * 4; k++) G.update(1 / 30);
    out.gone2 = !G.PEST.fox.on;
    /* night comes on its own: a fox shows up most nights */
    let seen = 0;
    for (let n = 0; n < 6; n++) { G.setSky(0.2); for (let k = 0; k < 10; k++) G.update(1 / 30); G.setSky(0.78); for (let k = 0; k < 30 * 34 && !G.PEST.fox.on; k++) G.update(1 / 30); if (G.PEST.fox.on) seen++; G.pestsReset(); }
    out.nights = seen;
    return out;
  });
  console.log(JSON.stringify(fx));
  ok(fx.spawned && fx.d0 > 300, 'a fox comes out of the woods at night');
  ok(fx.stole >= 1 && fx.stealT >= 2.5, 'left alone, it reaches the pen and carries off goods (' + fx.stole + ')');
  ok(fx.gone1 && fx.gone2, 'then it is gone');
  ok(fx.fled && fx.paid > 0 && fx.safe, 'a player by the pen chases it off before it takes anything (+' + fx.paid + ')');
  ok(fx.nights >= 3, 'a fox comes most nights (' + fx.nights + ' of 6)');

  /* stars and records */
  const st = await g(() => {
    const G = __g, out = {};
    out.th = [[1, 0], [1, 4], [0.85, 0], [0.5, 9], [0.3, 0]].map(([q, b]) => G.mgStars(q, b));
    const base = G.procRate(0, 0);
    G.S.mgs = {}; const r1 = G.mgRecord('0_0', { pts: 9, goal: 10, bad: 1 }, 0.9), r2 = G.mgRecord('0_0', { pts: 4, goal: 10, bad: 0 }, 0.4);
    out.r1 = [r1.s, r1.pct, r1.newStars]; out.keep = [G.S.mgs['0_0'].s, G.S.mgs['0_0'].b, r2.newStars];
    out.slow = +(G.procRate(0, 0) / base).toFixed(3);
    G.mgRecord('0_0', { pts: 12, goal: 10, bad: 0 }, 1);
    out.fast = +(G.procRate(0, 0) / base).toFixed(3);
    out.feat = G.mgFeatured(); out.same = G.mgFeatured() === out.feat; out.playable = G.mgPlayable().includes(out.feat);
    return out;
  });
  console.log(JSON.stringify(st));
  ok(JSON.stringify(st.th) === '[3,2,2,1,0]', 'stars: 50 %, 80 %, and the goal with no more than 3 slips');
  ok(st.r1[0] === 2 && st.r1[1] === 90 && st.r1[2] === 2 && st.keep[0] === 2 && st.keep[1] === 90 && st.keep[2] === 0, 'the best stars and score are kept');
  ok(st.slow === 1 && st.fast === 1.1, 'three stars make the workshop 10% faster');
  ok(st.feat && st.same && st.playable, 'a game of the day is picked among the games the player can play');

  /* the featured game pays double, from the real mini-game window */
  const fp = await g(() => {
    const G = __g, key = G.mgFeatured(), [i, k] = key.split('_'), out = {};
    const pr = k === 'f' ? G.penTarget(G.W.fields[+i]) : G.W.procs[+i][+k];
    G.S.mg = {}; G.openMini(pr); out.title = document.querySelector('#mini b').textContent;
    const s = G.MINI.st; s.pts = s.goal * 1.2; s.bad = 0; s.best = 0; G.miniFinish();
    out.res = G.MINI.res; out.text = document.querySelector('#mini .mgr').textContent;
    G.miniClose();
    /* the same game again (not featured) pays the normal amount */
    const other = G.mgPlayable().find(x => x !== key), [i2, k2] = other.split('_');
    const pr2 = k2 === 'f' ? G.penTarget(G.W.fields[+i2]) : G.W.procs[+i2][+k2];
    G.openMini(pr2); const s2 = G.MINI.st; s2.pts = s2.goal * 1.2; s2.bad = 0; s2.best = 0; G.miniFinish(); out.res2 = G.MINI.res; G.miniClose();
    return out;
  });
  console.log(JSON.stringify(fp));
  ok(fp.title.includes('×2') && fp.res.feat === 2 && Math.abs(fp.res.reward - 2 * fp.res2.reward) <= 2, 'the game of the day pays double (' + fp.res.reward + ' vs ' + fp.res2.reward + ')');
  ok(fp.res.stars === 3 && fp.res.newStars === 3 && fp.text.includes('10%'), 'a perfect round shows three stars');

  /* stars stay through a new farm; junk in a save is cleaned */
  const sv = await g(() => {
    const G = __g, out = {};
    G.S.runEarned = 1e15; G.doPrestige(); out.kept = JSON.stringify(G.S.mgs).length > 2 && G.mgStarTotal() >= 3;
    const s = G.newState(); s.mgs = { x: 1, '0_0': { s: 9, b: -5 }, '1_f': 'bad', '2_1': { s: 2, b: 140 } }; s.mgDay = 7; s.intro = true; s.daily.last = G.dayKey();
    G.loadSave(JSON.parse(JSON.stringify(s)));
    out.clean = JSON.stringify(G.S.mgs); out.day = JSON.stringify(G.S.mgDay);
    return out;
  });
  console.log(JSON.stringify(sv));
  ok(sv.kept, 'mini-game stars survive a new farm');
  ok(sv.clean === '{"0_0":{"s":3,"b":0},"2_1":{"s":2,"b":140}}' && sv.day === '{"d":"","key":""}', 'broken star records in a save are cleaned');

  /* the sound of the farm */
  const au = await g(async () => {
    const G = __g; G.S.sound = true; G.Sfx.set(true); G.Sfx.init();
    for (let k = 0; k < 40; k++) { await new Promise(r => setTimeout(r, 25)); }
    const A = G.Sfx.AMB, a0 = Object.assign({}, A);
    for (let k = 0; k < 300; k++) G.Sfx.amb(0.1, 0, 0, 0, false);   /* 30 s of day */
    const day = Object.assign({}, A);
    for (let k = 0; k < 600; k++) G.Sfx.amb(0.1, 1, 0, 0, false);   /* 60 s of night */
    const night = Object.assign({}, A);
    G.Sfx.amb(0.1, 0, 1, 0, false); G.Sfx.amb(0.1, 0, 1, 0, false);
    for (let k = 0; k < 50; k++) G.Sfx.amb(0.1, 0, 0, 1, true);
    return { a0, day, night, end: Object.assign({}, A) };
  });
  console.log(JSON.stringify(au));
  ok(au.day.birds - au.a0.birds >= 5 && au.day.crickets === au.a0.crickets, 'birds sing by day, the crickets are quiet');
  ok(au.night.crickets - au.day.crickets >= 30 && au.night.owls - au.day.owls >= 1 && au.night.birds - au.day.birds <= 1, 'crickets and an owl at night, no birds');
  ok(au.end.rooster === 1 && au.end.fire - au.night.fire >= 5, 'a rooster at dawn (once), crackling near a hot oven');

  /* drawn without errors, cheaply */
  const dr = await g(() => {
    const G = __g, sv = G.newState();
    for (let i = 0; i <= 6; i++) { sv.ch[i].unlocked = true; sv.ch[i].procs[0].built = true; sv.ch[i].procs[1].built = true; }
    sv.intro = true; sv.daily.last = G.dayKey(); sv.mgs = { '0_0': { s: 3, b: 120 }, '0_1': { s: 1, b: 60 } };
    G.loadSave(sv); G.achAllDone(); G.setPaused(true);
    const f = G.W.fields[0]; for (const t of f.tiles) if (t.active) t.g = 1;
    G.setSky(0.2); G.spawnCrows(0); for (let k = 0; k < 120; k++) G.update(1 / 30);
    const cost = () => { let m = 1e9; for (let r = 0; r < 4; r++) { const t0 = performance.now(); for (let i = 0; i < 20; i++) G.render(); m = Math.min(m, (performance.now() - t0) / 20); } return +m.toFixed(2); };
    G.P.x = f.cx + 150; G.P.y = f.cy + 20; G.camSnap(); const busy = cost();
    G.pestsReset(); const calm = cost();
    return { busy, calm };
  });
  console.log(JSON.stringify(dr));
  ok(dr.busy < dr.calm + 1.5, 'crows cost little to draw (' + dr.calm + ' → ' + dr.busy + ' ms)');
  ok(!errs.length, 'no page errors ' + (errs[0] || ''));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
