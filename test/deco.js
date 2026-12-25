/* decorations: buying, placing, moving, rules for where they fit, tips, saves */
const { chromium } = require('playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__g && document.getElementById('bPlay'));
  await p.click('#bPlay', { force: true }); await p.waitForTimeout(300);
  const g = (f, a) => p.evaluate(f, a);
  await g(() => {
    const G = __g, sv = G.newState();
    for (let i = 0; i <= 4; i++) { sv.ch[i].unlocked = true; sv.ch[i].procs[0].built = true; sv.ch[i].procs[1].built = true; }
    sv.money = 1000; sv.stats.harvested = 50; sv.daily.last = G.dayKey(); sv.goal = 99; sv.dogMet = 1; sv.lv = 9;
    G.INTRO.off = true; G.loadSave(sv); G.achAllDone(); G.setSky(0.2); G.PEST.crowT = 1e9; G.TREAS.t = 1e9; G.ORD.t = 1e9; G.P.x = 580; G.P.y = -340; G.camSnap();
  });
  await p.waitForTimeout(3200);

  /* the real way: book, card, tap on the grass, the button */
  await g(() => { __g.S.money = 1000; __g.openAlbum('deco'); }); await p.waitForTimeout(200);
  ok(await g(() => document.querySelectorAll('.decoc').length === 12), 'the book offers 12 decorations');
  await p.click('.decoc[data-d="bush"]'); await p.waitForTimeout(150);
  ok(await g(() => !__g.PLC.on && !__g.S.deco.length), 'one that costs too much cannot be taken');
  await p.click('.decoc[data-d="flowers"]'); await p.waitForTimeout(200);
  const pl = await g(() => ({ on: __g.PLC.on, bar: getComputedStyle(document.getElementById('placeBar')).display, money: __g.S.money }));
  ok(pl.on && pl.bar === 'grid' && pl.money === 1000, 'it is carried first, nothing is paid yet');
  await p.mouse.click(300, 520); await p.waitForTimeout(150);
  await p.click('#placeBar .pok'); await p.waitForTimeout(150);
  const a = await g(() => ({ d: __g.S.deco.slice(), money: __g.S.money, on: __g.PLC.on, cost: __g.decoCost('flowers'), score: __g.decoScore() }));
  console.log(JSON.stringify(a));
  ok(a.d.length === 1 && a.money === 700 && !a.on && a.cost === 600 && a.score === 1, 'placed with a tap: 300 paid, the next one costs double');
  /* cancel */
  await g(() => __g.decoPick('flowers')); await p.waitForTimeout(150); await p.click('#placeBar .pno');
  ok(await g(() => !__g.PLC.on && __g.S.deco.length === 1 && __g.S.money === 700), 'cancelling costs nothing');
  /* tap on it: move, put away, take back for free */
  await p.mouse.click(300, 512); await p.waitForTimeout(250);
  ok(await g(() => document.getElementById('modal').classList.contains('on') && document.querySelectorAll('#mbox .mbtn').length === 3), 'a tap on a decoration offers to move it or put it away');
  await p.click('#mbox .mbtn.main'); await p.waitForTimeout(150); await p.mouse.click(120, 560); await p.waitForTimeout(100); await p.click('#placeBar .pok');
  const mv = await g(x => ({ n: __g.S.deco.length, moved: Math.abs(__g.S.deco[0].x - x) > 60, money: __g.S.money }), a.d[0].x);
  ok(mv.n === 1 && mv.moved && mv.money === 700, 'moving is free');
  const bg = await g(() => { const G = __g, d = G.S.deco[0]; G.decoAway(d); const o = [G.S.deco.length, G.S.decoBag.flowers, G.decoCost('flowers')]; G.decoPick('flowers'); G.PLC.pin = true; G.PLC.x = d.x; G.PLC.y = d.y; G.placeDone(); return [...o, G.S.deco.length, G.S.decoBag.flowers || 0, G.S.money]; });
  ok(JSON.stringify(bg) === '[0,1,600,1,0,700]', 'put away and taken back without paying again ' + JSON.stringify(bg));

  /* where things may stand */
  const w = await g(() => {
    const G = __g, out = { bad: 0, free: 0 }; G.setPaused(true); G.S.deco = []; G.decoSync();
    for (const d of G.DECO) for (let y = -1230; y <= 1230; y += 45) for (let x = -1480; x <= 1480; x += 45) {
      if (!G.decoFits(d.id, x, y)) continue; out.free++;
      const near = (r, m) => x > r.x0 - m && x < r.x1 + m && y > r.y0 - m && y < r.y1 + m;
      if (G.OBST.some(r => near(r, 10)) || G.W.fields.some(f => near(f, 10)) || G.W.pads.some(q => Math.hypot(q.x - x, q.y - y) < 40) || G.lamps().some(l => Math.hypot(l.x - x, l.y - y) < 14)) out.bad++;
    }
    out.path = G.decoFits('flowers', 0, 160); out.locked = G.decoFits('flowers', (G.CHAINS[8].cover.x0 + G.CHAINS[8].cover.x1) / 2, G.CHAINS[8].cover.y0 + 30);
    /* fill the farm by force: solid pieces always leave a gap the player fits through */
    let n = 0; for (let k = 0; k < 6000 && G.S.deco.length < 60; k++) { const id = G.DECO[k % 12].id, x = 300 + Math.random() * 600, y = -700 + Math.random() * 500; if (G.decoFits(id, x, y)) { G.S.deco.push({ t: id, x, y }); n++; } }
    G.decoSync(); out.n = n; out.tight = 0;
    for (let i = 0; i < G.DSOL.length; i++) for (let j = 0; j < i; j++) { const p = G.DSOL[i], q = G.DSOL[j], dx = Math.max(0, p.x0 - q.x1, q.x0 - p.x1), dy = Math.max(0, p.y0 - q.y1, q.y0 - p.y1); if (Math.hypot(dx, dy) < 23) out.tight++; }
    out.score = G.decoScore();
    /* the player walks around them */
    out.inside = 0; const P = G.P; G.setPaused(false); G.setPaused(true);
    for (let r = 0; r < 12; r++) { P.x = 300; P.y = -700 + r * 45; G.inp.ov = true; G.inp.x = 1; G.inp.y = 0.02; for (let k = 0; k < 150; k++) { G.update(1 / 30); for (const q of G.DSOL) if (P.x > q.x0 && P.x < q.x1 && P.y > q.y0 && P.y < q.y1) out.inside++; } }
    G.inp.x = G.inp.y = 0; G.inp.ov = false;
    const t0 = performance.now(); for (let i = 0; i < 30; i++) G.render(); out.ms = +((performance.now() - t0) / 30).toFixed(1);
    return out;
  });
  console.log(JSON.stringify(w));
  ok(w.free > 5000 && w.bad === 0, 'free grass only: never on buildings, fields, hire plates or lamps');
  ok(!w.path && !w.locked, 'not on a path, not in a locked district');
  ok(w.n > 15 && w.tight === 0, 'solid pieces leave gaps the player fits through (' + w.n + ' placed)');
  ok(w.inside === 0, 'the player walks around them');

  /* effects */
  const ef = await g(() => {
    const G = __g, out = {}; G.S.deco = []; G.decoSync();
    const o = { t: 'bread', n: 5, kind: 'normal' }, base = G.orderTip(o);
    for (let i = 0; i < 5; i++) G.S.deco.push({ t: 'fountain', x: 500 + i * 100, y: -400 }); out.score = G.decoScore(); G.decoSync(); out.tip = G.orderTip(o) / base;
    G.S.deco = [{ t: 'scare', x: G.W.fields[0].cx, y: G.W.fields[0].y0 - 40 }]; G.decoSync(); out.near = G.scareNear(G.W.fields[0].cx, G.W.fields[0].cy); out.far = G.scareNear(G.W.fields[0].cx + 500, G.W.fields[0].cy);
    return out;
  });
  console.log(JSON.stringify(ef));
  ok(ef.score === 15 && Math.abs(ef.tip - 1.15) < 0.02, 'cosiness raises tips; only three of a kind count');
  ok(ef.near && !ef.far, 'a scarecrow guards the field beside it');

  /* new farm, reload, broken saves */
  const sv = await g(() => {
    const G = __g, out = {}, f = G.W.fields[4];
    G.S.deco = [{ t: 'gnome', x: 580, y: -340 }, { t: 'bush', x: (G.CHAINS[4].cover.x0 + G.CHAINS[4].cover.x1) / 2, y: G.CHAINS[4].cover.y1 - 20 }]; G.S.decoBag = { bench: 2 }; G.decoSync(); out.sol = G.DSOL.length;
    G.S.runEarned = 1e15; G.doPrestige(); G.setPaused(true); G.update(1 / 30); out.kept = [G.S.deco.length, G.S.decoBag.bench, G.DSOL.length, !!G.S.deco[1].hid];
    const s = JSON.parse(JSON.stringify(G.S)); s.deco = [{ t: 'gnome', x: 580, y: -340 }, { t: 'nope', x: 1, y: 1 }, null, { t: 'bush', x: 'a', y: 2 }, { t: 'bush', x: 99999, y: 2 }]; s.decoBag = { bench: 2, junk: 1, bush: -3 }; G.loadSave(s);
    out.clean = JSON.stringify([G.S.deco.map(d => d.t), G.S.decoBag]);
    const o = JSON.parse(JSON.stringify(G.newState())); delete o.deco; delete o.decoBag; G.loadSave(o); out.old = [G.S.deco.length, Object.keys(G.S.decoBag).length];
    G.render(); return out;
  });
  console.log(JSON.stringify(sv));
  ok(JSON.stringify(sv.kept) === '[2,2,1,true]' && sv.sol === 2, 'they move to a new farm; one in a locked district waits unseen');
  ok(sv.clean === '[["gnome"],{"bench":2}]' && sv.old[0] === 0 && sv.old[1] === 0, 'broken and older saves load cleanly');
  await g(() => { const G = __g; G.S.deco = [{ t: 'gnome', x: 580, y: -340 }, { t: 'statue', x: 480, y: -340 }]; G.S.intro = true; G.S.daily.qday = G.dayKey(); G.S.daily.qon = true; G.S.daily.q = [{ k: 'harvest', n: 90, t: null, got: 40, done: false, claimed: false, r: 400 }]; G.saveGame(); });
  await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__g && __g.S);
  ok(await g(() => __g.S.deco.map(d => d.t).join() === 'gnome,statue'), 'decorations are still there after closing and opening the game');
  ok(await g(() => __g.S.daily.q.length === 1 && __g.S.daily.q[0].got >= 40), 'and so is the progress of the daily quests');
  ok(!errs.length, 'no page errors ' + (errs[0] || ''));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
