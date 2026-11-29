/* animals wander: they move, stay in the pen, keep apart, skip the trough, and are not in rows */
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
  await g(() => { const G = __g; G.S.daily.last = G.dayKey(); G.achAllDone(); G.setPaused(true); });
  /* open the four animal districts and plant their pens */
  await g(() => {
    const G = __g, S = G.S; S.money = 1e18;
    for (let i = 0; i < G.CHAINS.length; i++) {
      const u = G.W.pads.find(q => q.id === 'u' + i); if (u && u.visible()) u.buy();
      for (let n = 0; n < 6; n++) G.buyUpg('hh' + i, true);
      for (const k of [0, 1]) { const pd = G.W.pads.find(q => q.id === 'b' + (k + 1) + '_' + i); if (pd && pd.visible()) pd.buy(); }
      for (const u of ['plots', 'grow']) for (let n = 0; n < 12; n++) G.buyUpg(u + i, false);
    }
    G.setPaused(false);
  });
  const r = await g(() => {
    const G = __g, out = {};
    const snap = () => { const m = {}; for (const f of G.W.fields) if (f.c.animal) m[f.c.animal] = f.tiles.filter(t => t.active).map(t => [t.x, t.y]); return m; };
    const s0 = snap();
    for (let k = 0; k < 360; k++) G.update(1 / 30);   /* 12 seconds: cows pause for a while */
    const s1 = snap();
    for (const k in s1) {
      const moved = s1[k].filter((p, j) => Math.hypot(p[0] - s0[k][j][0], p[1] - s0[k][j][1]) > 0.5).length;
      const ys = new Set(s1[k].map(p => Math.round(p[1] / 4))).size;
      out[k] = { n: s1[k].length, moved, rows: ys };
    }
    /* long run: bounds, separation, trough */
    let minSep = 1e9, out2 = true, inTrough = 0, pondOut = 0;
    for (let k = 0; k < 2400; k++) {
      G.update(1 / 30);
      for (const f of G.W.fields) {
        if (!f.c.animal || !G.S.ch[f.ch].unlocked) continue;
        const live = f.tiles.filter(t => t.active);
        for (const t of live) {
          if (t.x < f.x0 - 1 || t.x > f.x1 + 1 || t.y < f.y0 - 1 || t.y > f.y1 + 1) out2 = false;
          const tr = G.troughRect ? G.troughRect(f) : null;
          if (tr && t.x > tr.x0 + 9 && t.x < tr.x1 - 9 && t.y > tr.y0 + 9 && t.y < tr.y1 - 9) inTrough++;
          if (f.c.animal === 'fish') { const rx = (f.x1 - f.x0) / 2 - 20, ry = (f.y1 - f.y0) / 2 - 18; if (((t.x - f.cx) / rx) ** 2 + ((t.y - f.y0 - (f.y1 - f.y0) / 2) / ry) ** 2 > 1.02) pondOut++; }
          for (const o of live) if (o !== t) minSep = Math.min(minSep, Math.hypot(t.x - o.x, t.y - o.y));
        }
      }
    }
    out.minSep = Math.round(minSep); out.inBounds = out2; out.inTrough = inTrough; out.pondOut = pondOut;
    /* cost of one frame of animals with everything on */
    const t0 = performance.now(); for (let k = 0; k < 300; k++) G.updateAnimals(1 / 30); out.msPerFrame = +((performance.now() - t0) / 300).toFixed(3);
    return out;
  });
  console.log(JSON.stringify(r));
  for (const k of ['hen', 'cow', 'sheep', 'fish']) if (r[k]) {
    ok(r[k].moved >= r[k].n * 0.7, k + ': most animals move within 12 s (' + r[k].moved + '/' + r[k].n + ')');
    ok(r[k].rows >= Math.min(4, r[k].n / 2), k + ': not standing in rows (' + r[k].rows + ' distinct lines)');
  }
  ok(r.inBounds, 'every animal stays inside its pen');
  ok(r.inTrough === 0, 'no animal stands in the trough');
  ok(r.pondOut === 0, 'fish stay in the pond');
  ok(r.minSep >= 8, 'neighbours keep apart, never overlap (closest ' + r.minSep + ' px)');
  ok(r.msPerFrame < 2, 'animal update is cheap (' + r.msPerFrame + ' ms per frame)');
  await g(() => __g.render()); await p.waitForTimeout(200);
  await p.screenshot({ path: '/tmp/wander.png' });
  ok(!errs.length, 'no errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS');
})();
