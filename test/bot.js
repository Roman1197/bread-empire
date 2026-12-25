/* Economy simulation: a bot plays through window.__g (debug build) with rendering paused. */
const { chromium } = require('playwright');
const fs = require('fs');

const maxSec = +(process.argv[2] || 3600);
const cheapFrac = +(process.argv[3] || 0.25);

function botMain(opts) {
  const g = window.__g;
  { let a = (opts.seed || 1) >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  g.startGame(); g.setPaused(true);
  const dt = 1 / 30;
  const out = { events: [], snaps: [], end: null };
  let mc = {}; let t = 0, nextSnap = 60, lastGoal = g.S.goal, mode = 'init', idleT = 0;
  const lvlSnap = () => {
    const S = g.S, W = g.W;
    return {
      t: Math.round(t), money: Math.round(S.money), earned: Math.round(S.runEarned), rate: +g.inc.rate.toFixed(1), auto: +S.autoRate.toFixed(1),
      goal: S.goal, workers: W.workers.length,
      built: S.ch.map(c => (c.unlocked ? 'U' : '-') + (c.procs[0].built ? 'M' : '-') + (c.procs[1].built ? 'B' : '-')).join(' '),
      cap: g.pCap(), spd: Math.round(S.upg.spd | 0), plots: S.ch.map((c, i) => g.UPGM['plots' + i] ? (S.upg['plots' + i] | 0) : 0).join('/'),
    };
  };
  const ev = (s) => out.events.push(Math.round(t) + 's: ' + s);

  const dist = (a, b, c, d) => Math.hypot(a - c, b - d);
  let route = null;
  let unstick = null, prog = null;   /* a short sidestep when the bot makes no headway, like a person stepping round a corner */
  const goTo = (x, y, stopR) => {
    const P = g.P;
    if (unstick) { unstick.t -= 8 / 30; if (unstick.t > 0) { g.inp.x = unstick.x; g.inp.y = unstick.y; return false; } unstick = null; route = null; }
    if (!route || Math.hypot(route.tx - x, route.ty - y) > 30 || route.age > 4) route = { tx: x, ty: y, age: 0, pts: g.planRoute(P.x, P.y, x, y) };
    route.age += 8 / 30;
    if (!prog || Math.hypot(prog.tx - x, prog.ty - y) > 30) prog = { tx: x, ty: y, best: 1e9, bestAt: t };
    const dNow = Math.hypot(x - P.x, y - P.y);
    if (dNow < prog.best - 8) { prog.best = dNow; prog.bestAt = t; }
    else if (t - prog.bestAt > 4 && dNow > (stopR || 4) + 10) { const a = Math.atan2(y - P.y, x - P.x) + (Math.random() < 0.5 ? 1.6 : -1.6); unstick = { x: Math.cos(a), y: Math.sin(a), t: 1.2 }; prog.bestAt = t; prog.best = dNow; }
    while (route.pts.length && Math.hypot(route.pts[0][0] - P.x, route.pts[0][1] - P.y) < 9) route.pts.shift();
    const w = route.pts.length ? route.pts[0] : null;
    const tx = w ? w[0] : x, ty = w ? w[1] : y;
    const dx = tx - P.x, dy = ty - P.y, d = Math.hypot(dx, dy);
    if (!w && d <= (stopR || 4)) { g.inp.x = 0; g.inp.y = 0; return true; }
    const m = w ? 1 : Math.min(1, d / 45); g.inp.x = dx / d * m; g.inp.y = dy / d * m; return false;
  };
  const stop = () => { g.inp.x = 0; g.inp.y = 0; };

  function milestone() {
    let best = null;
    for (const p of g.W.pads) {
      if (p.kind === 'hire' || !p.visible()) continue;
      if (!best || p.cost() < best.cost()) best = p;
    }
    return best;
  }
  function spendTarget() {
    const S = g.S;
    const ms = milestone();
    const msCost = ms ? ms.cost() - (S.pads[ms.id] || 0) : 0;
    if (ms && S.money >= msCost) return { type: 'pad', pad: ms, cost0: ms.cost() };
    const limit = ms ? ms.cost() * opts.cheapFrac : Infinity;
    let best = null, bc = Infinity;
    for (const p of g.W.pads) {
      if (p.kind !== 'hire' || !p.visible()) continue;
      const c = p.cost() - (S.pads[p.id] || 0);
      if (c <= S.money && c <= limit && c < bc) { bc = c; best = { type: 'pad', pad: p, cost0: p.cost() }; }
    }
    for (const u of g.UPG) {
      if (u.hire || !g.upgVisible(u) || g.upgMaxed(u.id)) continue;
      const c = g.upgCost(u.id);
      if (c <= S.money && c <= limit && c < bc) { bc = c; best = { type: 'upg', u }; }
    }
    return best;
  }

  function focusChain() {
    const S = g.S; let fc = 0;
    for (let i = 0; i < g.CHAINS.length; i++) if (S.ch[i].unlocked) fc = i;
    return fc;
  }
  function manual() {
    const S = g.S, W = g.W, P = g.P, cap = g.pCap();
    const fc = focusChain(), f = W.fields[fc];
    // crates
    if (W.crates.length) { const c = W.crates[0]; if (dist(P.x, P.y, c.x, c.y) < 360) { goTo(c.x, c.y, 2); mode = 'crate'; return; } }
    // a full meter: start a rush with a loaded backpack; treasure the dog found nearby: go and dig
    if (g.RUSH && g.RUSH.ready && P.carry.length >= cap * 0.6) g.rushStart();
    if (g.TREAS && g.TREAS.on && !g.RUSH.on && dist(P.x, P.y, g.TREAS.x, g.TREAS.y) < 900) { goTo(g.TREAS.x, g.TREAS.y, 20); mode = 'dig'; return; }
    // a storm or a heat wave: cover the fields, visit the hottest oven
    { const wt = g.wxTarget && g.wxTarget(); if (wt && dist(P.x, P.y, wt.x, wt.y) < 1500) { goTo(wt.x, wt.y, 14); mode = 'weather'; return; } }
    // a baby animal wants something nearby
    { const bt = g.babyTarget && g.babyTarget(); if (bt && dist(P.x, P.y, bt.x, bt.y) < 600) { goTo(bt.x, bt.y, 24); mode = 'baby'; return; } }
    // crows on a field or a fox at a pen: an attentive player runs over and chases them off
    { const pt = g.pestTarget && g.pestTarget(); if (pt && dist(P.x, P.y, pt.x, pt.y) < 1400) { goTo(pt.x, pt.y, 40); mode = 'chase'; return; } }
    // tired workers: an attentive player goes and cheers them on when not in the middle of a delivery
    if (P.carry.length < cap * 0.5) { const tw = W.workers.filter(w => w.rest).sort((a, b) => dist(P.x, P.y, a.x, a.y) - dist(P.x, P.y, b.x, b.y))[0];
      if (tw && dist(P.x, P.y, tw.x, tw.y) < 900) { goTo(tw.x, tw.y, 30); mode = 'cheer'; return; } }
    // stay in a zone while something can still be transferred
    const z = P.zone;
    if (z) {
      if (z === W.market) { if (P.carry.some(it => g.sinkFor(it.t) && g.sinkFor(it.t).kind === 'market')) { stop(); mode = 'sell'; return; } }
      else {
        const can = (P.carry.some(it => (it.t === z.inType && z.st.in < z.inCap) || (it.t === z.exType && z.st.in2 < z.exCap))) || (z.st.out >= 1 && P.carry.length < cap);
        if (can) { stop(); mode = 'proc'; return; }
      }
    }
    // pick a delivery target
    if (P.carry.length) {
      const top = P.carry[P.carry.length - 1].t;
      const sink = g.sinkFor(top);
      let ripe = null, bd = 1e12;
      for (const t of f.tiles) { if (!t.active || t.g < 1) continue; const d = dist(P.x, P.y, t.x, t.y); if (d < bd) { bd = d; ripe = t; } }
      const isCrop = top === g.CHAINS[fc].crop;
      const full = P.carry.length >= cap;
      if (sink && (full || !isCrop || !ripe || P.carry.length >= cap * 0.7)) {
        const zz = sink.kind === 'market' ? W.market : sink.pr;
        goTo(zz.zx, zz.zy, 14); mode = 'deliver'; return;
      }
    }
    // collect outputs
    let bestPr = null, bv = 0;
    for (const row of W.procs) for (const pr of row) {
      if (!pr.st.built) continue;
      const v = pr.st.out;
      if (v > bv && P.carry.length < cap) { bv = v; bestPr = pr; }
    }
    if (bestPr && (bv >= Math.min(cap, 6) || P.carry.length === 0)) { goTo(bestPr.zx, bestPr.zy, 14); mode = 'collect'; return; }
    // harvest
    let ripe = null, bd = 1e12;
    for (const t of f.tiles) { if (!t.active || t.g < 1 || t.res) continue; const d = dist(P.x, P.y, t.x, t.y); if (d < bd) { bd = d; ripe = t; } }
    if (ripe && P.carry.length < cap) { goTo(ripe.x, ripe.y, 10); mode = 'harvest'; return; }
    if (P.carry.length) {
      const top = P.carry[P.carry.length - 1].t, sink = g.sinkFor(top);
      if (sink) { const zz = sink.kind === 'market' ? W.market : sink.pr; goTo(zz.zx, zz.zy, 14); mode = 'deliver2'; return; }
    }
    goTo(f.ex, f.ey, 30); mode = 'wait';
  }

  let cur = null, curT = 0;
  const total = Math.round(opts.maxSec / dt);
  const trail = [];
  for (let n = 0; n < total; n++) {
    const S = g.S, P = g.P;
    if (n % 30 === 0) { trail.push([Math.round(P.x), Math.round(P.y), mode]); if (trail.length > 12) trail.shift(); }
    if (n % 8 === 0) {
      if (!cur) cur = spendTarget();
      if (cur) {
        curT += 8 * dt;
        if (cur.type === 'upg') {
          if (g.buyUpg(cur.u.id, false)) ev('upgrade ' + cur.u.id + ' -> ' + (S.upg[cur.u.id] | 0));
          cur = null;
        } else {
          const pd = cur.pad;
          const done = !pd.visible() || (S.pads[pd.id] || 0) === 0 && curT > 3;
          if (!pd.visible() || pd.cost() !== cur.cost0) { ev('pad done ' + pd.id); cur = null; curT = 0; }
          else if (curT > 90) { cur = null; curT = 0; }
          else { goTo(pd.x, pd.y, 6); mode = 'pad'; }
        }
        if (!cur) curT = 0;
      }
      if (!cur) manual();
      mc[cur ? 'cur:' + cur.type : mode] = (mc[cur ? 'cur:' + cur.type : mode] || 0) + 1;
    }
    g.update(dt); t += dt;
    if (g.S.goal !== lastGoal) { ev('goal ' + lastGoal + ' -> ' + g.S.goal); lastGoal = g.S.goal; }
    if (t >= nextSnap) { const sn = lvlSnap(); sn.stk = g.W.procs.map(r => r.map(pr => pr.st.in + '/' + pr.st.out).join(' ')).join(' | '); sn.made = JSON.stringify(g.S.stats.made); sn.hv = g.S.stats.harvested; sn.sold = JSON.stringify(g.S.stats.soldBy); sn.ws = JSON.stringify(g.W.workers.reduce((a, w) => { const k = w.ch + w.role + ':' + w.st; a[k] = (a[k] || 0) + 1; return a; }, {})); sn.mode = mode; sn.mc = JSON.stringify(mc); mc = {}; sn.pos = Math.round(g.P.x) + ',' + Math.round(g.P.y); sn.still = +g.P.still.toFixed(1); sn.cur = cur ? (cur.type === 'pad' ? 'pad:' + cur.pad.id + ' paid=' + Math.round(g.S.pads[cur.pad.id] || 0) + '/' + cur.pad.cost() : 'upg:' + cur.u.id) : '-'; out.snaps.push(sn); nextSnap += 60; }
    if (opts.stuckCheck && n % 900 === 0) {
      const S2 = g.S;
      if (S2.runEarned - (out._le || 0) < 1 && t > 400 && t - (out._pt || -999) > 120) { out.stuck = { t: Math.round(t), mode, carry: g.P.carry.map(c => c.t).join(','), trail: trail.slice(), near: g.OBST.filter(r => g.P.x > r.x0 - 25 && g.P.x < r.x1 + 25 && g.P.y > r.y0 - 25 && g.P.y < r.y1 + 25).map(r => [r.x0, r.y0, r.x1, r.y1].map(Math.round)), pos: [Math.round(g.P.x), Math.round(g.P.y)], mv: { vx: Math.round(g.P.vx), vy: Math.round(g.P.vy), ix: +g.inp.x.toFixed(2), iy: +g.inp.y.toFixed(2), stam: +(g.P.stam ?? 1).toFixed(2), m: +g.loadSpeedMult().toFixed(2), surf: g.P.surf, zone: g.P.zone ? (g.P.zone.id || g.P.zone.name || 'zone') : null }, procs: g.W.procs.map(r => r.map(pr => pr.st.in + '/' + pr.st.out)), workers: g.W.workers.map(w => w.role + ':' + w.st + ':' + w.carry.length + (w.rest ? ':rest' : '')), pad: cur && cur.pad ? { id: cur.pad.id, cost: cur.pad.cost(), paid: S2.pads[cur.pad.id] || 0, money: Math.round(S2.money), d: Math.round(dist(g.P.x, g.P.y, cur.pad.x, cur.pad.y)), vis: cur.pad.visible() } : null }; break; }
      out._le = S2.runEarned;
    }
    if (opts.all) {
      const last = g.S.ch[g.S.ch.length - 1];
      if (last.procs[1].built && out.allAt === undefined) { ev('ALL BUILT'); out.reached = Math.round(t); out.allAt = t; }
      if (out.allAt !== undefined && t >= out.allAt + (opts.extra || 0)) break;
    } else if (g.S.runEarned >= g.PRESTIGE_BASE * opts.ears * opts.ears && g.S.prestiges < (opts.maxPrestiges || 1) ) {
      ev('REACHED ' + opts.ears + ' ears (gain ' + g.prestigeGain() + ')'); out.reached = out.reached || Math.round(t);
      if (opts.stopAtPrestige) break;
      g.doPrestige(); ev('PRESTIGE #' + g.S.prestiges + ' gold=' + g.S.gold); cur = null; route = null; out._le = 0; out._pt = t;
    }
  }
  out.end = lvlSnap();
  return out;
}

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 5).join('\n')));
  await p.goto((process.env.GAME || 'file:///home/claude/game/index.html') + '?debug', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(500);
  const res = await p.evaluate(botMain, { maxSec, cheapFrac, stopAtPrestige: !process.argv[8], maxPrestiges: +(process.argv[8] || 1), stuckCheck: true, all: process.argv[9] === 'all', extra: +(process.argv[10] || 0), ears: +(process.argv[11] || 3), seed: +(process.argv[5] || 1) });
  fs.writeFileSync(process.env.OUT || '/tmp/bot_result.json', JSON.stringify(res, null, 1));
  const quiet = process.argv[4] === 'q';
  const keyEv = res.events.filter(e => /pad done (b1|b2|u)|REACHED|goal/.test(e) && !/phh|phc/.test(e));
  console.log(quiet ? keyEv.filter(e => /pad done|REACHED/.test(e)).join(' | ') : res.events.filter(e => !/upgrade/.test(e)).join('\n'));
  console.log('--- upgrades bought:', res.events.filter(e => /upgrade/.test(e)).length);
  if (!quiet) { console.log('--- snapshots (every 60s)'); for (const s of res.snaps) console.log(JSON.stringify(s)); }
  else for (const s of res.snaps.filter(x => x.t % +(process.argv[6] || 300) === 0)) console.log(s.t, process.argv[7] ? s.stk + ' made=' + s.made + ' hv=' + s.hv + ' sold=' + s.sold + ' ws=' + s.ws + ' ::: ' : '', s.mc, s.pos, 'money', s.money, 'earned', s.earned, 'rate', s.rate, 'workers', s.workers, s.built, 'cap', s.cap, 'plots', s.plots);
  if (res.stuck) console.log('STUCK', JSON.stringify(res.stuck));
  console.log('END', JSON.stringify(res.end), 'reached prestige base at', res.reached);
  console.log('errors:', errs.length ? '\n' + errs.join('\n') : 'none');
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
