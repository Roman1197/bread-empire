/* ===== 05 logic: one simulation step ===== */
const P = { isP: true, id: 0, x: -110, y: 56, vx: 0, vy: 0, face: 1, walk: 0, carry: [], hcd: 0, tcd: 0, swing: 0, still: 0, combo: 0, comboT: 0, fullT: 0, dust: 0, zone: null };
const inp = { x: 0, y: 0 };
const inc = { acc: 0, work: 0, t: 0, rate: 0 };
const FX = { parts: [], texts: [], fly: [], coins: [], shake: 0 };
const T = { t: 0 };
const GAME = { crateT: 45, goalT: 0 };

/* ---------- effects ---------- */
function part(x, y, o) {
  if (FX.parts.length > 700) return;
  const p = { x, y, vx: 0, vy: 0, g: 0, life: 0.6, age: 0, size: 3, color: '#fff', kind: 'dot', rot: 0, vr: 0, grow: 0, gy: 1e9, bn: 0 };   /* gy, bn: ground line and bounce (05_physics.js) */
  for (const k in o) p[k] = o[k];
  FX.parts.push(p);
}
function fxPoof(x, y, n) {
  for (let i = 0; i < n; i++) {
    const a = rnd(TAU), s = rnd(20, 70);
    part(x, y, { vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.5 - 10, life: rnd(0.35, 0.7), size: rnd(4, 9), color: 'rgba(255,255,255,.8)', kind: 'smoke', grow: 14 });
  }
}
function fxConfetti(x, y, n) {
  const cols = ['#ffc72c', '#ff5b4a', '#38c26b', '#47a7ff', '#ff8fc0', '#ffffff'];
  for (let i = 0; i < n; i++) {
    const a = rnd(TAU), s = rnd(60, 190);
    part(x, y, { vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, g: 380, life: rnd(0.8, 1.5), size: rnd(3, 5.5), color: cols[i % cols.length], kind: 'conf', rot: rnd(TAU), vr: rnd(-9, 9) });
  }
}
function ftext(x, y, str, o) {
  const t = { x, y, str, age: 0, life: 1, vy: -36, color: '#fff', size: 15 };
  if (o) for (const k in o) t[k] = o[k];
  FX.texts.push(t);
  if (FX.texts.length > 50) FX.texts.shift();
}
function fly(type, x0, y0, tgt, dy) {
  if (FX.fly.length > 90) return;
  FX.fly.push({ t: type, x0, y0, tgt, dy: dy || 0, age: 0, dur: 0.3 });
}
function coinsToHud(n, wx, wy) {
  if (FX.coins.length > 40) return;
  const s = worldToScreen(wx, wy);
  for (let i = 0; i < n; i++) FX.coins.push({ x0: s.x + rnd(-14, 14), y0: s.y + rnd(-10, 10), age: -i * 0.05, dur: rnd(0.55, 0.8), arc: rnd(30, 70) });
}

/* ---------- items & money ---------- */
function addMoney(v, a) {
  S.money += v; S.totalEarned += v; S.runEarned += v;
  dq('earn', v);
  inc.acc += v;
  if (a && !a.isP) inc.work += v;
}
function giftMoney(v) { S.money += v; S.totalEarned += v; S.runEarned += v; }

/* the market refuses goods that a workshop is meant to process, unless that workshop's input is full (overflow valve) */
/* workshops that use t as their second ingredient and want more of it now.
   Several workshops can share one ingredient (flour: cake shop and pizzeria), so loads take turns between them.
   The item's own next workshop joins the turns only when its product is itself needed elsewhere (bread for sandwiches). */
const EXRR = {};
function exNeed(t) {
  const list = [];
  for (const pr of allProcs()) {
    if (pr.ev && t === pr.inType && pr.st.in < 24) return pr;   /* holiday stand: keep some flour there */
    if (pr.exType === t && pr.st.built && pr.st.in2 < 24) list.push(pr);   /* keep a small buffer each */
  }
  if (!list.length) return null;
  const info = ITEM_CHAIN[t];
  if (info && info.st < 2) {   /* its own workshop takes a turn too when what it makes is someone's second ingredient (bread for sandwiches) */
    const own = W.procs[info.ch][info.st];
    if (own.st.built && own.st.in < own.inCap && mixQ(info.ch, info.st) > 0 && allProcs().some(q => q.exType === own.outType && q.st.built)) list.push(null);
  }
  EXRR[t] = ((EXRR[t] | 0) + 1) % list.length;
  return list[EXRR[t]];
}
const takes = (pr, t) => (t === pr.inType && pr.st.in < pr.inCap) || (t === pr.exType && pr.st.in2 < pr.exCap);
function marketAccepts(t) {
  const info = ITEM_CHAIN[t];
  if (!info) return false;
  if (info.st === 2) return true;
  const pr = W.procs[info.ch][info.st];
  return !pr.st.built || pr.st.in >= pr.inCap || mixQ(info.ch, info.st) < 1;   /* the production mix asks to sell some of it */
}
function sinkFor(t) {
  const info = ITEM_CHAIN[t];
  if (!info) return null;
  const ex = exNeed(t); if (ex) return { kind: 'proc', pr: ex };
  if (info.st < 2 && mixQ(info.ch, info.st) > 0) { const pr = W.procs[info.ch][info.st]; if (pr.st.built && pr.st.in < pr.inCap) return { kind: 'proc', pr }; }
  return marketAccepts(t) ? { kind: 'market' } : null;
}
/* helpers split their loads between the workshop and the market so the totals follow the production mix */
function routeFor(t, n) {
  const info = ITEM_CHAIN[t];
  const ex = exNeed(t); if (ex) return { kind: 'proc', pr: ex };   /* a second-ingredient workshop is short: feed it first */
  if (!info || info.st === 2) return { kind: 'market' };
  const pr = W.procs[info.ch][info.st];
  if (!pr.st.built) return { kind: 'market' };
  const q = mixQ(info.ch, info.st), c = MIXN[info.ch][info.st];
  if (c[1] > 400) { c[0] *= 0.5; c[1] *= 0.5; }
  const toProc = q >= 1 || (q > 0 && c[0] + n / 2 <= q * (c[1] + n) + 1e-9);
  c[1] += n; if (toProc) c[0] += n;
  if (toProc && pr.st.in < pr.inCap) return { kind: 'proc', pr };
  return { kind: 'market' };
}
const capOf = a => (a.isP ? pCap() : a.role === 'c1' || a.role === 'c2' ? cCap() : wCap());
function stackTop(a) {
  const s = a.isP ? 1 : 0.88;
  return { x: a.x, y: a.y - (44 + Math.min(a.carry.length, 14) * 4.5) * s };
}
function takeOne(a, pred) {
  for (let i = a.carry.length - 1; i >= 0; i--) if (pred(a.carry[i].t)) return a.carry.splice(i, 1)[0];
  return null;
}
function giveItem(a, type, sx, sy) { a.carry.push({ t: type, a: 0, sx, sy }); }

function transfer(a, dt, fn, interval) {
  a.tcd = Math.max(a.tcd - dt, -0.06);
  let n = 0;
  while (a.tcd <= 0 && n < 5) {
    if (!fn()) break;
    n++; a.tcd += interval;
  }
  return n;
}
function doSell(a, force) {
  const it = takeOne(a, force ? () => true : t => marketAccepts(t) || (a.isP && orderFor(t)));
  if (!it) return false;
  const m = W.market, v0 = ITEMS[it.t].v * priceMult() * fairMult(it.t), v = a.isP && RUSH.on ? v0 * 2 : v0;   /* a rush doubles what the player sells by hand */
  addMoney(v, a);
  if (a.isP) { if (RUSH.on) RUSH.earned += v0; else rushLoad(0.055); orderProgress(it.t); }
  S.stats.sold++; dq('sell', 1, it.t); evSold(it.t); S.stats.soldBy[it.t] = (S.stats.soldBy[it.t] | 0) + 1;
  m.bounce = 1; m.pend += v; m.pendN++;
  const top = stackTop(a);
  fly(it.t, top.x, top.y, { x: m.x, y: m.y - 30 }, 0);
  m.combo = Math.min(m.combo + 1, 14); m.comboT = 0.5;
  Sfx.play('coin', 1 + m.combo * 0.035);
  if (W.customers.length < 4 && Math.random() < 0.3) spawnCustomer();
  return true;
}
function doDeposit(a, pr) {
  const it = takeOne(a, t => takes(pr, t));
  if (!it) return false;
  if (a.isP) rushLoad(0.035);
  if (it.t === pr.inType) pr.st.in++; else pr.st.in2++;
  pr.pulse = 1;
  const top = stackTop(a);
  fly(it.t, top.x, top.y, { x: pr.x, y: pr.y - 10 }, 0);
  Sfx.play('drop');
  return true;
}
function doCollect(a, pr) {
  if (pr.st.out < 1 || a.carry.length >= capOf(a)) return false;
  pr.st.out--;
  giveItem(a, pr.outType, pr.x, pr.y + pr.h / 2 + 8);
  if (a.isP) goldRoll(pr.outType);
  Sfx.play('tick', 1 + Math.min(0.5, a.carry.length * 0.02));
  return true;
}

/* ---------- farming ---------- */
function findRipe(x, y, rad, field) {
  let best = null, bd = rad * rad;
  const fs = field ? [field] : W.fields;
  for (const f of fs) {
    if (!S.ch[f.ch].unlocked) continue;
    if (x < f.x0 - rad || x > f.x1 + rad || y < f.y0 - rad || y > f.y1 + rad) continue;
    for (const t of f.tiles) {
      if (!t.active || t.g < 1) continue;
      const d2 = (t.x - x) * (t.x - x) + (t.y - y) * (t.y - y);
      if (d2 < bd) { bd = d2; best = { f, t }; }
    }
  }
  return best;
}
function harvest(a, f, t) {
  t.g = 0; t.shake = 0.25;
  S.stats.harvested++; dq('harvest', 1);
  giveItem(a, f.c.crop, t.x, t.y);
  if (a.isP) { rushLoad(0.055); goldRoll(f.c.crop); }
  if (f.c.animal) { for (let i = 0; i < 4; i++) part(t.x, t.y - 6, { vx: rnd(-55, 55), vy: rnd(-95, -35), g: 280, life: rnd(0.35, 0.6), size: rnd(2, 3.6), color: i % 2 ? f.c.col : '#fff6c0' }); return; }
  /* cut stalks fly up, land and bounce on the bed */
  for (let i = 0; i < 5; i++) part(t.x + rnd(-4, 4), t.y, { kind: 'stalk', vx: rnd(-60, 60), vy: rnd(-130, -60), g: 420, life: rnd(0.7, 1), size: rnd(3, 5), rot: rnd(TAU), vr: rnd(-14, 14), color: i % 2 ? f.c.col : '#d9b44a', gy: t.y + 6 + rnd(-3, 3), bn: 0.42 });
}

function updateFields(dt) {
  for (const f of W.fields) {
    if (!S.ch[f.ch].unlocked) continue;
    const k = dt / growTime(f.ch) * regionGrow(f) * wxGrow(f) * (f.c.animal ? mgMaster(MGKEYS[f.ch][2]) * herdMult(f.ch) : 1);   /* the region speeds or slows growth (06_regions.js) */
    for (const t of f.tiles) {
      if (!t.active) continue;
      if (t.g < 1) t.g = Math.min(1, t.g + k);
      if (t.pop > 0) t.pop = Math.max(0, t.pop - dt * 3);
      if (t.shake > 0) t.shake = Math.max(0, t.shake - dt);
    }
  }
}

/* ---------- workshops ---------- */
function updateStand(dt) {   /* holiday doughnut stand: flour (+ jam) -> doughnuts */
  const pr = W.ev; if (!pr) return;
  const st = pr.st;
  if (pr.spawn < 1) pr.spawn = Math.min(1, pr.spawn + dt * 2.2);
  pr.pulse = Math.max(0, pr.pulse - dt * 4);
  const ok = () => st.in >= 1 && (!pr.exType || st.in2 >= 1) && st.out < pr.outCap;
  pr.working = ok();
  if (pr.working) {
    st.prog += dt * 1.2 * pval('pproc');
    while (st.prog >= 1 && ok()) { st.prog -= 1; st.in -= 1; if (pr.exType) st.in2 -= 1; st.out += 1; dq('make', 1, 'sufgan'); pr.pulse = 1; }
    if (!ok()) st.prog = Math.min(st.prog, 0.99);
  }
  pr.full = st.out >= pr.outCap ? 1 : 0;
}
function updateProcs(dt) {
  updateStand(dt);
  for (let i = 0; i < CHAINS.length; i++) for (let k = 0; k < 2; k++) {
    const pr = W.procs[i][k], st = pr.st;
    if (pr.spawn < 1) pr.spawn = Math.min(1, pr.spawn + dt * 2.2);
    pr.pulse = Math.max(0, pr.pulse - dt * 4);
    if (!st.built) continue;
    pr.working = false;
    if (pr.burnT > 0) { pr.burnT -= dt; pr.ang += dt * 0.45; continue; }   /* burnt: out of action for a moment (05_load.js) */
    const exOk = () => !pr.exType || st.in2 >= 1;
    if (st.in >= 1 && exOk() && st.out < pr.outCap) {
      pr.working = true;
      st.prog += dt * procRate(i, k);
      while (st.prog >= 1 && st.in >= 1 && exOk() && st.out < pr.outCap) {
        st.prog -= 1; st.in -= 1; st.out += 1; if (pr.exType) st.in2 -= 1;
        S.stats.made[pr.outType] = (S.stats.made[pr.outType] | 0) + 1; dq('make', 1, pr.outType);
        pr.pulse = 1;
      }
      if (st.in < 1 || !exOk() || st.out >= pr.outCap) st.prog = Math.min(st.prog, 0.99);
    }
    heatStep(pr, i, dt); supplyStep(pr, i, dt);
    pr.ang += dt * (pr.working ? 2.6 : 0.45);
    pr.full = st.out >= pr.outCap ? 1 : 0;
    if (pr.working) {
      pr.smokeT -= dt;
      if (pr.smokeT <= 0) {
        pr.smokeT = 0.32;
        if (pr.style === 'house') part(pr.x + 30, pr.y + pr.h / 2 - 100, { vx: rnd(-6, 6), vy: -rnd(22, 34), life: 1.1, size: 5, color: 'rgba(240,240,240,.7)', kind: 'smoke', grow: 9 });
        else if (pr.style === 'cauldron') part(pr.x + rnd(-14, 14), pr.y + pr.h / 2 - 54, { vx: rnd(-6, 6), vy: -rnd(20, 32), life: 1, size: 5, color: 'rgba(255,230,240,.65)', kind: 'smoke', grow: 9 });
        else if (pr.style === 'hives') part(pr.x + rnd(-40, 40), pr.y + pr.h / 2 - rnd(20, 60), { vx: rnd(-10, 10), vy: -rnd(8, 18), life: 0.9, size: 2.4, color: 'rgba(255,214,70,.9)' });
        else if (pr.style === 'vat') part(pr.x + rnd(-14, 14), pr.y + pr.h / 2 - 86, { vx: rnd(-6, 6), vy: -rnd(18, 28), life: 1, size: 4.5, color: 'rgba(140,90,60,.5)', kind: 'smoke', grow: 8 });
      }
    }
  }
}

/* ---------- actors ---------- */
function moveTo(a, tx, ty, spd, dt) {
  const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
  if (d < 2) { a.vx = 0; a.vy = 0; return d; }
  const s = Math.min(spd, d / dt * 0.9);
  a.vx = dx / d * s; a.vy = dy / d * s;
  a.x += a.vx * dt; a.y += a.vy * dt;
  if (Math.abs(a.vx) > 8) a.face = a.vx > 0 ? 1 : -1;
  a.walk += dt * s * 0.055;
  return Math.hypot(tx - a.x, ty - a.y);
}

/* helpers keeping workers from walking through the market and workshops (tiny visibility graph over rect corners) */
let OBST = [], OBSTV = 0;
function segHitsRect(ax, ay, bx, by, r) {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dy = by - ay;
  for (let k = 0; k < 2; k++) {
    const p = k ? ay : ax, q = k ? dy : dx, lo = k ? r.y0 : r.x0, hi = k ? r.y1 : r.x1;
    if (Math.abs(q) < 1e-9) { if (p <= lo || p >= hi) return false; continue; }
    let u = (lo - p) / q, v = (hi - p) / q;
    if (u > v) { const tmp = u; u = v; v = tmp; }
    t0 = Math.max(t0, u); t1 = Math.min(t1, v);
    if (t0 >= t1) return false;
  }
  return true;
}
function planRoute(ax, ay, tx, ty) {
  const m = 20, E = [];
  for (const r of OBST) E.push({ x0: r.x0 - m + 0.5, y0: r.y0 - m + 0.5, x1: r.x1 + m - 0.5, y1: r.y1 + m - 0.5 });
  const free = (x1, y1, x2, y2) => { for (const e of E) if (segHitsRect(x1, y1, x2, y2, e)) return false; return true; };
  if (free(ax, ay, tx, ty)) return [];
  const N = [[ax, ay], [tx, ty]];
  for (const r of OBST) {
    for (const c of [[r.x0 - m, r.y0 - m], [r.x1 + m, r.y0 - m], [r.x1 + m, r.y1 + m], [r.x0 - m, r.y1 + m]]) {
      let ok = true;
      for (const e of E) if (c[0] > e.x0 && c[0] < e.x1 && c[1] > e.y0 && c[1] < e.y1) { ok = false; break; }
      if (ok) N.push(c);
    }
  }
  const n = N.length, d = new Array(n).fill(1e12), prev = new Array(n).fill(-1), done = new Array(n).fill(false);
  d[0] = 0;
  for (let it = 0; it < n; it++) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!done[i] && (u < 0 || d[i] < d[u])) u = i;
    if (u < 0 || d[u] >= 1e12) break;
    done[u] = true;
    if (u === 1) break;
    for (let v = 0; v < n; v++) {
      if (done[v]) continue;
      const nd = d[u] + Math.hypot(N[u][0] - N[v][0], N[u][1] - N[v][1]);
      if (nd < d[v] && free(N[u][0], N[u][1], N[v][0], N[v][1])) { d[v] = nd; prev[v] = u; }
    }
  }
  if (prev[1] < 0) return [];
  const pts = [];
  for (let v = prev[1]; v > 0; v = prev[v]) pts.unshift(N[v]);
  return pts;
}
function walkTo(a, tx, ty, spd, dt) {
  let rt = a.rt;
  if (!rt || rt.v !== OBSTV || rt.age > 0.8 || Math.abs(rt.tx - tx) > 30 || Math.abs(rt.ty - ty) > 30) {
    rt = a.rt = { tx, ty, v: OBSTV, age: 0, pts: planRoute(a.x, a.y, tx, ty) };
  }
  rt.age += dt;
  while (rt.pts.length && Math.hypot(rt.pts[0][0] - a.x, rt.pts[0][1] - a.y) < 7) rt.pts.shift();
  if (rt.pts.length) { moveTo(a, rt.pts[0][0], rt.pts[0][1], spd, dt); return Math.hypot(tx - a.x, ty - a.y); }
  return moveTo(a, tx, ty, spd, dt);
}

function updatePlayer(dt) {
  /* inertia and friction depend on the ground (05_physics.js); turning round is always quick so the controls stay crisp */
  const sf = surfaceAt(P.x, P.y), spd = pSpeed() * sf.sp * loadSpeedMult(), tx = inp.x * spd, ty = inp.y * spd, has = inp.x !== 0 || inp.y !== 0;
  let rate = has ? sf.acc : sf.dec;
  if (has && P.vx * tx + P.vy * ty < 0) rate *= 1.8;
  const acc = 1 - Math.exp(-dt * rate);
  P.vx += (tx - P.vx) * acc;
  P.vy += (ty - P.vy) * acc;
  if (!has && P.vx * P.vx + P.vy * P.vy < 4) { P.vx = 0; P.vy = 0; }
  P.x += P.vx * dt; P.y += P.vy * dt;
  slideCollide(P, 11, OBST);
  if (DSOL.length) slideCollide(P, 11, DSOL);   /* decorations (49_deco.js) */
  if (P.x < WORLD.x0 + 14 || P.x > WORLD.x1 - 14) { P.x = clamp(P.x, WORLD.x0 + 14, WORLD.x1 - 14); P.vx = 0; }
  if (P.y < WORLD.y0 + 14 || P.y > WORLD.y1 - 14) { P.y = clamp(P.y, WORLD.y0 + 14, WORLD.y1 - 14); P.vy = 0; }
  P.surf = sf.id;
  const sp = Math.hypot(P.vx, P.vy);
  updateStamina(dt, sp > 20);
  if ((sf.id === 'water' || sf.id === 'mud') && sp > 20) { P.rip = (P.rip || 0) - dt; if (P.rip <= 0) { P.rip = sf.id === 'mud' ? 0.22 : 0.16; fxRipple(P.x, P.y + 2, sf.id === 'mud', false); } }
  if (sp > 10) {
    P.walk += dt * sp * 0.055;
    if (Math.abs(P.vx) > 8) P.face = P.vx > 0 ? 1 : -1;
    P.dust -= dt;
    if (P.dust <= 0 && sp > 60 && sf.id !== 'water' && sf.id !== 'mud') {
      P.dust = 0.11;
      part(P.x - P.vx * 0.04, P.y, { vx: rnd(-10, 10), vy: rnd(-12, -4), life: 0.4, size: rnd(2.5, 4.5), color: 'rgba(120,90,50,.4)', kind: 'smoke', grow: 8 });
    }
  }
  P.still = sp < 22 ? P.still + dt : 0;
  P.swing = Math.max(0, P.swing - dt * 5);
  for (const it of P.carry) if (it.a < 1) it.a = Math.min(1, it.a + dt * 4.2);
  P.hcd -= dt;
  if (P.hcd <= 0 && P.carry.length < pCap()) {
    const hit = findRipe(P.x, P.y, pHRad(), null);
    if (hit) {
      harvest(P, hit.f, hit.t);
      P.sdir = Math.atan2(hit.t.y - P.y, hit.t.x - P.x);   /* the scythe sweeps toward what it cut */
      P.hcd = pHInt(); P.swing = 1; P.comboT = 0.7; P.combo = Math.min(P.combo + 1, 12);
      Sfx.play('pop', 1 + P.combo * 0.04);
    }
  }
  P.comboT -= dt; if (P.comboT <= 0) P.combo = 0;
  P.fullT = Math.max(0, P.fullT - dt);
}

function updateZones(dt) {
  const m = W.market;
  P.zone = null;
  if (dist(P.x, P.y, m.zx, m.zy) < m.zr) {
    P.zone = m;
    const sold = transfer(P, dt, () => doSell(P), 0.06);
    if (!sold && P.carry.length && P.fullT <= 0 && !P.carry.some(it => marketAccepts(it.t) || orderFor(it.t))) {
      const sk = sinkFor(P.carry[P.carry.length - 1].t);
      if (sk && sk.pr) { ftext(P.x, P.y - 78, sk.pr.name + L(' ждёт этот товар'), { color: '#ffe9a8', size: 14, life: 1.5 }); P.fullT = 2; }
    }
    return;
  }
  for (const pr of allProcs()) {
    if (!pr.st.built || dist(P.x, P.y, pr.zx, pr.zy) >= pr.zr) continue;
    P.zone = pr;
    const moved = transfer(P, dt, () => { if (doDeposit(P, pr)) { stoke(pr); return true; } return doCollect(P, pr); }, 0.05);
    if (!moved && P.fullT <= 0) {
      if (P.carry.some(it => it.t === pr.inType || it.t === pr.exType) && !P.carry.some(it => takes(pr, it.t))) { ftext(pr.zx, pr.zy - 52, L('Склад полон'), { color: '#ffb3a8', size: 14 }); P.fullT = 1.6; }
      else if (pr.exType && pr.st.in >= 1 && pr.st.in2 < 1) { const src = exSource(pr.exType); ftext(pr.zx, pr.zy - 52, L('Привези сюда: ') + ITEMS[pr.exType].n + (src ? ' (' + src.name + ')' : ''), { color: '#ffe9a8', size: 14, life: 1.6 }); P.fullT = 2.5; }
      else if (pr.st.out >= 1 && P.carry.length >= pCap()) { ftext(P.x, P.y - 70, L('Рюкзак полон'), { color: '#ffb3a8', size: 14 }); P.fullT = 1.6; }
    }
    return;
  }
}

/* ---------- pads (stand still to pay) ---------- */
function updatePads(dt) {
  for (const pd of W.pads) {
    const vis = pd.visible();
    pd.shown += ((vis ? 1 : 0) - pd.shown) * Math.min(1, dt * 8);
    if (!vis) { pd.active = false; continue; }
    const cost = pd.cost(), dd = dist(P.x, P.y, pd.x, pd.y);
    if (dd > pd.r + 18) pd.armed = true;          /* after a purchase, step off the plate to use it again */
    pd.active = dd < pd.r + 6 && pd.armed && P.still > 0.1;
    if (!pd.active) continue;
    let paid = S.pads[pd.id] || 0;
    if (S.money <= 0 || paid >= cost) continue;
    const pay = Math.min(S.money, cost - paid, Math.max(cost / 0.9, 60) * dt);
    S.money -= pay; paid += pay; S.pads[pd.id] = paid;
    pd.coinT -= dt;
    if (pd.coinT <= 0) {
      pd.coinT = 0.07;
      fly('coin', P.x, P.y - 30, pd, 0);
      Sfx.play('tick', 1 + clamp(paid / cost, 0, 1) * 0.8);
    }
    if (paid >= cost - 0.001) {
      S.pads[pd.id] = 0;
      fxPoof(pd.x, pd.y, 12);
      Sfx.play('buy');
      pd.armed = false;
      pd.buy();
      if (navigator.vibrate) { try { navigator.vibrate(20); } catch (e) { /* ignore */ } }
    }
  }
}

/* ---------- helpers (workers) ---------- */
function releaseTile(w) { if (w.tile && w.tile.res === w) w.tile.res = null; w.tile = null; }
function pickTile(f, w) {
  let best = null, bd = 1e12;
  for (const t of f.tiles) {
    if (!t.active || t.g < 1 || t.res) continue;
    const d = (t.x - w.x) * (t.x - w.x) + (t.y - w.y) * (t.y - w.y);
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}
function workerDeliver(w, dt) {
  if (!w.carry.length) { w.dest = null; return true; }
  const top = w.carry[w.carry.length - 1].t;
  if (!w.dest || w.dest.t !== top) {
    const s = routeFor(top, w.carry.reduce((k, it) => k + (it.t === top ? 1 : 0), 0));
    w.dest = s ? { t: top, kind: s.kind, pr: s.pr } : null;
    if (!w.dest) { w.carry.pop(); return !w.carry.length; }   /* nothing takes it: drop so the worker never freezes */
  }
  const d = w.dest, z = d.kind === 'market' ? W.market : d.pr;
  walkTo(w, z.zx + w.ox * 0.6, z.zy + w.oy * 0.6, wSpeed(), dt);
  if (dist(w.x, w.y, z.zx, z.zy) < z.zr * 0.85) {
    const n = transfer(w, dt, () => (d.kind === 'market' ? doSell(w, true) : doDeposit(w, d.pr)), 0.08);
    if (!n && d.kind === 'proc' && !takes(d.pr, top)) {   /* workshop is full: try the item's own workshop, else sell the surplus */
      const info = ITEM_CHAIN[top], own = info && info.st < 2 ? W.procs[info.ch][info.st] : null;
      w.dest = own && own !== d.pr && own.st.built && takes(own, top) ? { t: top, kind: 'proc', pr: own } : { t: top, kind: 'market' };
    }   /* workshop is full: sell the surplus instead */
  }
  if (!w.carry.length) { w.dest = null; return true; }   /* next load gets a fresh route (production mix) */
  return false;
}
function updateHarvester(w, dt) {
  const f = W.fields[w.ch], cap = wCap();
  if (w.st === 'seek') {
    if (w.carry.length >= cap) { releaseTile(w); w.st = 'deliver'; return; }
    const tile = pickTile(f, w);
    if (tile) { w.tile = tile; tile.res = w; w.st = 'go'; w.wait = 0; w.hcd = 0.18; return; }
    w.wait += dt;
    walkTo(w, f.home.x + w.ox, f.home.y + w.oy, wSpeed() * 0.6, dt);
    if (w.carry.length > 0 && w.wait > 1.2) w.st = 'deliver';
  } else if (w.st === 'go') {
    const t = w.tile;
    if (!t || t.g < 1 || !t.active) { releaseTile(w); w.st = 'seek'; return; }
    const d = walkTo(w, t.x, t.y + 6, wSpeed(), dt);
    if (d < 10) {
      w.swing = 1; w.hcd -= dt;
      if (w.hcd <= 0) { harvest(w, f, t); releaseTile(w); w.st = 'seek'; }
    }
  } else if (w.st === 'deliver') {
    if (workerDeliver(w, dt)) w.st = 'seek';
  }
}
function updateCourier(w, dt) {
  const pr = W.procs[w.ch][w.role === 'c1' ? 0 : 1], cap = cCap();
  if (w.st === 'idle') {
    walkTo(w, pr.zx + w.ox, pr.zy + 22 + w.oy * 0.4, cSpeed() * 0.6, dt);
    if (pr.st.built && pr.st.out >= 1) { w.st = 'load'; w.wait = 0; }
  } else if (w.st === 'load') {
    walkTo(w, pr.zx + w.ox * 0.4, pr.zy + w.oy * 0.4, cSpeed(), dt);
    if (dist(w.x, w.y, pr.zx, pr.zy) < pr.zr * 0.85) {
      const got = transfer(w, dt, () => doCollect(w, pr), 0.07);
      if (w.carry.length >= cap) w.st = 'deliver';
      else if (got) w.wait = 0;
      else {
        w.wait += dt;
        if (w.carry.length > 0 && w.wait > 3) w.st = 'deliver';
        else if (w.carry.length === 0 && w.wait > 4) w.st = 'idle';
      }
    }
  } else if (w.st === 'deliver') {
    if (workerDeliver(w, dt)) { w.st = 'idle'; w.wait = 0; }
  }
}
/* workers get tired: after a stretch of work they sit down and wait for the player to come by and cheer them on.
   Left alone they get back up after WORK_NAP seconds, so the farm never stops, it only slows down. Managers never tire. */
const WORK_SPELL = [70, 130], WORK_NAP = 150, CHEER_R = 75;
function workerTire(w, dt) {
  if (w.role === 'm') return false;
  if (w.rest) {
    w.restT += dt;
    if (Math.hypot(P.x - w.x, P.y - w.y) < CHEER_R || w.restT > WORK_NAP) {
      const cheered = w.restT <= WORK_NAP;
      w.rest = false; w.work = 0; w.tire = rnd(WORK_SPELL[0], WORK_SPELL[1]);
      if (cheered) { rushAdd(0.06); S.stats.cheered = (S.stats.cheered | 0) + 1; ftext(w.x, w.y - 50, L('Снова за работу!'), { color: '#c8ffb0', size: 13, life: 1.2 }); fxConfetti(w.x, w.y - 30, 8); Sfx.play('pop'); }
      return false;
    }
    return true;
  }
  w.work = (w.work || 0) + dt;
  if (w.tire === undefined) w.tire = rnd(WORK_SPELL[0] * 0.5, WORK_SPELL[1]);   /* staggered so they do not all stop at once */
  if (w.work > w.tire) {
    w.rest = true; w.restT = 0;
    ftext(w.x, w.y - 50, L('Устал… помоги!'), { color: '#ffd9a8', size: 13, life: 1.4 });
    if (!S.stats.restTip) { S.stats.restTip = 1; toast(L('Работник устал: подойди к нему, чтобы он снова взялся за дело'), 'good'); }
  }
  return false;
}
function updateWorkers(dt) {
  for (const w of W.workers) {
    if (w.spawn < 1) w.spawn = Math.min(1, w.spawn + dt * 3);
    w.swing = Math.max(0, w.swing - dt * 5);
    if (workerTire(w, dt)) continue;
    for (const it of w.carry) if (it.a < 1) it.a = Math.min(1, it.a + dt * 4.2);
    if (w.role === 'h') updateHarvester(w, dt); else if (w.role === 'm') updateManager(w, dt); else updateCourier(w, dt);
  }
}

/* ---------- market & customers ---------- */
function spawnCustomer() {
  const side = Math.random() < 0.5 ? -1 : 1;
  const cols = ['#5b8def', '#e0568f', '#38c26b', '#a56cf0', '#ff8a3d'];
  W.customers.push({
    id: nextId++, isP: false, x: side * rnd(230, 290), y: rnd(96, 150), vx: 0, vy: 0, face: -side, walk: 0, st: 'in', t: 0,
    tx: rnd(-40, 40), ty: 46, side, carry: [], col: cols[rndi(0, 4)], skin: rndi(0, 3), spawn: 1, swing: 0,
  });
}
function updateMarket(dt) {
  const m = W.market;
  m.bounce = Math.max(0, m.bounce - dt * 5);
  m.comboT -= dt; if (m.comboT <= 0) m.combo = 0;
  m.pendT += dt;
  if (m.pend > 0 && m.pendT >= 0.3) {
    ftext(m.x, m.y - 80, '+' + fmt(m.pend), { color: '#ffe066', size: 20, life: 1.1 });
    coinsToHud(Math.min(7, 1 + (m.pendN >> 1)), m.x, m.y - 40);
    m.pend = 0; m.pendN = 0; m.pendT = 0;
  }
  for (let i = W.customers.length - 1; i >= 0; i--) {
    const c = W.customers[i];
    if (c.st === 'in') { if (moveTo(c, c.tx, c.ty, 90, dt) < 6) { c.st = 'buy'; c.t = 0; } }
    else if (c.st === 'buy') {
      c.t += dt; c.vx = 0; c.vy = 0;
      if (c.t > 0.9) { c.st = 'out'; part(c.x, c.y - 50, { vy: -30, life: 0.8, size: 6, color: '#ff5b7a', kind: 'heart' }); }
    } else if (moveTo(c, c.side * 320, 150, 100, dt) < 8 || Math.abs(c.x) > 300) W.customers.splice(i, 1);
  }
}

/* ---------- customers with orders: bring what they ask for yourself, get a tip ---------- */
const ORDER_SPOTS = [[-104, 40], [104, 40], [-164, 74]];
const ORD = { t: 12 };
const ordersOn = () => S.ch[0].procs[1].built || S.prestiges > 0;
const orderMax = () => 1 + (S.ch[1].unlocked ? 1 : 0) + (S.ch[2].unlocked ? 1 : 0);
/* order kinds: normal; rush - half the patience, double the tip, a small fine if it runs out; bulk - two goods at once, 1.6x tip.
   Rush and bulk orders start with the second district and grow more common with every district and region. */
const ORDER_KIND = { normal: { tip: 1, pat: 1 }, rush: { tip: 2, pat: 0.5 }, bulk: { tip: 1.6, pat: 1.3 } };
const orderDone = o => o.got >= o.n && (!o.t2 || o.got2 >= o.n2);
function orderFor(t) {
  for (const o of W.orders) if (o.st === 'wait' && ((o.t === t && o.got < o.n) || (o.t2 === t && o.got2 < o.n2))) return o;
  return null;
}
function orderTip(o) {
  const val = o.n * ITEMS[o.t].v + (o.t2 ? o.n2 * ITEMS[o.t2].v : 0), k = ORDER_KIND[o.kind || 'normal'];
  return Math.round(Math.max(val * priceMult() * 2, inc.rate * 12, 30) * pval('ptip') * decoTip() * wxTip() * k.tip * regionMod('tip'));
}
function orderKind() {
  if (!S.ch[1].unlocked) return 'normal';   /* the first field only ever gets plain orders */
  const n = S.ch.filter(c => c.unlocked).length, rg = S.rg | 0, r = Math.random();
  const rush = Math.min(0.3, 0.04 * n + 0.04 * rg), bulk = Math.min(0.28, 0.03 * n + 0.04 * rg);
  return r < rush ? 'rush' : r < rush + bulk ? 'bulk' : 'normal';
}
function orderTypes() {
  const out = [];
  CHAINS.forEach((c, i) => {
    if (!S.ch[i].unlocked) return;
    const w = 1 + i;                                    /* newer districts are asked for more often */
    out.push([c.crop, w]);
    if (S.ch[i].procs[0].built) out.push([c.it1, 2 * w]);
    if (S.ch[i].procs[1].built) out.push([c.it2, 3 * w]);
  });
  if (W.ev) out.push(['sufgan', 10]);   /* everyone wants doughnuts at Hanukkah */
  return out.filter(([t]) => !W.orders.some(o => (o.t === t || o.t2 === t) && o.st !== 'out'));
}
function newOrder(kind) {
  const spot = ORDER_SPOTS.findIndex((s, k) => !W.orders.some(o => o.spot === k));
  const types = orderTypes();
  if (spot < 0 || !types.length) return null;
  let r = Math.random() * types.reduce((a, x) => a + x[1], 0), t = types[0][0];
  for (const [tt, w] of types) { r -= w; if (r <= 0) { t = tt; break; } }
  kind = kind || orderKind();
  let n = clamp(Math.round(pCap() * rnd(0.3, 0.65)), 4, 40), t2 = null, n2 = 0;
  if (kind === 'bulk') {
    const rest = types.filter(([tt]) => tt !== t);
    if (rest.length) { t2 = rest[rndi(0, rest.length - 1)][0]; n = Math.max(3, Math.round(n * 0.6)); n2 = Math.max(3, Math.round(n * 0.8)); }
    else kind = 'normal';
  }
  const sx = ORDER_SPOTS[spot][0] < 0 ? -1 : 1, cols = ['#5b8def', '#e0568f', '#38c26b', '#a56cf0', '#ff8a3d', '#2bb5a0'];
  const o = {
    id: nextId++, isP: false, x: sx * rnd(300, 340), y: rnd(110, 160), vx: 0, vy: 0, face: -sx, walk: 0, spawn: 1, swing: 0, carry: [],
    col: cols[rndi(0, cols.length - 1)], skin: rndi(0, 3), spot, t, n, got: 0, t2, n2, got2: 0, kind, st: 'in', pat: 0,
    patMax: (75 + (n + n2) * 2.5) * (1 + 0.2 * plvl('ptip')) * ORDER_KIND[kind].pat * regionMod('pat'), side: sx, pop: 0,
  };
  o.pat = o.patMax;
  W.orders.push(o);
  const what = n + ' × ' + ITEMS[t].n + (t2 ? ' + ' + n2 + ' × ' + ITEMS[t2].n : '');
  toast((kind === 'rush' ? L('⚡ Срочный заказ: ') : kind === 'bulk' ? L('📦 Большой заказ: ') : L('Покупатель ждёт у рынка: ')) + what, 'good');
  Sfx.play('pop');
  return o;
}
function orderProgress(t, a) {
  const o = orderFor(t);
  if (!o) return;
  if (o.t === t && o.got < o.n) o.got++; else o.got2++;
  o.pop = 1;
  if (!orderDone(o)) return;
  const tip = orderTip(o);
  addMoney(tip, a || P);
  if (!a) rushAdd(0.15);
  S.stats.orders = (S.stats.orders | 0) + 1; dq('order', 1);
  if (o.kind === 'rush') S.stats.ordRush = (S.stats.ordRush | 0) + 1;
  if (o.kind === 'bulk') S.stats.ordBulk = (S.stats.ordBulk | 0) + 1;
  o.st = 'out';
  ftext(o.x, o.y - 96, '+$' + fmt(tip) + L(' чаевые'), { color: '#ffe066', size: 20, life: 1.6 });
  coinsToHud(7, o.x, o.y - 50); fxConfetti(o.x, o.y - 60, 16);
  for (let i = 0; i < 3; i++) part(o.x + rnd(-10, 10), o.y - 50, { vy: -rnd(25, 45), life: 1, size: 6, color: '#ff5b7a', kind: 'heart' });
  Sfx.play('goal');
}
function updateOrders(dt) {
  if (ordersOn()) {
    ORD.t -= dt;
    if (ORD.t <= 0) {
      ORD.t = rnd(22, 40);
      if (W.orders.filter(o => o.st !== 'out').length < orderMax()) newOrder();
    }
  }
  for (let i = W.orders.length - 1; i >= 0; i--) {
    const o = W.orders[i], sp = ORDER_SPOTS[o.spot];
    o.pop = Math.max(0, o.pop - dt * 4);
    if (o.st === 'in') { if (moveTo(o, sp[0], sp[1], 95, dt) < 5) { o.st = 'wait'; o.face = sp[0] < 0 ? 1 : -1; } }
    else if (o.st === 'wait') {
      o.vx = 0; o.vy = 0; o.pat -= dt;
      if (o.pat <= 0) {
        o.st = 'out'; o.sad = true; ftext(o.x, o.y - 80, L('Не дождался…'), { color: '#ffb3a8', size: 14, life: 1.4 });
        if (o.kind === 'rush') {   /* a missed rush order costs a small fine: never more than 1% of the money */
          const fine = Math.round(Math.min(orderTip(o) * 0.1, S.money * 0.01));
          if (fine > 0) { S.money -= fine; ftext(o.x, o.y - 100, L('Штраф −$') + fmt(fine), { color: '#ff8a7a', size: 14, life: 1.6 }); }
          S.stats.ordMiss = (S.stats.ordMiss | 0) + 1;
        }
      }
    } else if (moveTo(o, o.side * 340, 150, 105, dt) < 8 || Math.abs(o.x) > 330) W.orders.splice(i, 1);
  }
}

/* ---------- managers: take a waiting order of their district, get or make the goods, hand them over ---------- */
function doSellOrder(a, o) {
  const it = takeOne(a, t => t === o.t);
  if (!it) return false;
  const v = ITEMS[it.t].v * priceMult() * fairMult(it.t);
  addMoney(v, a);
  S.stats.sold++; dq('sell', 1, it.t); evSold(it.t); S.stats.soldBy[it.t] = (S.stats.soldBy[it.t] | 0) + 1;
  const top = stackTop(a);
  fly(it.t, top.x, top.y, { x: o.x, y: o.y - 34 }, 0);
  Sfx.play('coin', 1.15);
  orderProgress(it.t, a);
  return true;
}
function mgrHarvest(w, dt, spd) {
  const f = W.fields[w.ch];
  if (!w.tile || w.tile.res !== w || w.tile.g < 1 || !w.tile.active) {
    releaseTile(w);
    const tl = pickTile(f, w);
    if (!tl) { walkTo(w, f.home.x + w.ox, f.home.y + w.oy, spd * 0.6, dt); return; }
    w.tile = tl; tl.res = w; w.hcd = 0.15;
  }
  if (walkTo(w, w.tile.x, w.tile.y + 6, spd, dt) < 10) {
    w.swing = 1; w.hcd -= dt;
    if (w.hcd <= 0) { harvest(w, f, w.tile); releaseTile(w); }
  }
}
/* move one step towards having n items of type t: collect it, or make it by feeding the workshop upstream */
function mgrFetch(w, t, n, dt, spd) {
  const info = ITEM_CHAIN[t];
  if (info.st === 0) { mgrHarvest(w, dt, spd); return; }
  const pr = W.procs[w.ch][info.st - 1];
  const holdsIn = w.carry.some(c => c.t === pr.inType);
  if (pr.st.out >= 1 || pr.st.in >= 1 || holdsIn) {
    releaseTile(w);
    if (walkTo(w, pr.zx + w.ox * 0.4, pr.zy + w.oy * 0.4, spd, dt) < pr.zr * 0.8) {
      transfer(w, dt, () => doDeposit(w, pr) || (w.carry.filter(c => c.t === t).length < n && doCollect(w, pr)), 0.07);
    }
    return;
  }
  mgrFetch(w, pr.inType, n, dt, spd);   /* workshop is idle: bring it what it needs */
}
function updateManager(w, dt) {
  const spd = wSpeed() * 1.1, cap = wCap();
  let o = w.ord;
  if (o && (o.st !== 'wait' || W.orders.indexOf(o) < 0)) { if (o.mg === w) o.mg = null; o = w.ord = null; w.st = 'idle'; }
  if (!o) {
    o = W.orders.find(x => x.st === 'wait' && !x.mg && !x.t2 && ITEM_CHAIN[x.t] && ITEM_CHAIN[x.t].ch === w.ch);   /* bulk orders are the player's job */
    if (o) { o.mg = w; w.ord = o; w.st = 'get'; ftext(w.x, w.y - 62, L('Заказ: ') + ITEMS[o.t].n, { color: '#ffe9a8', size: 13, life: 1.3 }); }
  }
  if (!o) {
    releaseTile(w);
    if (w.carry.length) {   /* leftovers from a finished order go to the market */
      const m = W.market;
      if (walkTo(w, m.zx + w.ox * 0.5, m.zy + w.oy * 0.5, spd, dt) < m.zr * 0.85) transfer(w, dt, () => doSell(w, true), 0.08);
      return;
    }
    const h = mgrHome(w.ch);
    walkTo(w, h.x, h.y, spd * 0.6, dt);
    return;
  }
  const t = o.t, have = w.carry.filter(c => c.t === t).length, need = o.n - o.got - have;
  if (w.st === 'go' || need <= 0 || (o.pat < 10 && have > 0) || (w.carry.length >= cap && have > 0)) {
    w.st = 'go'; releaseTile(w);
    if (walkTo(w, o.x - o.side * 24, o.y + 8, spd, dt) < 18) {
      transfer(w, dt, () => doSellOrder(w, o), 0.08);
      if (!w.carry.some(c => c.t === t)) w.st = 'get';
    }
    return;
  }
  if (w.carry.length >= cap) { w.carry.length = 0; return; }   /* stuck with unrelated goods: never freeze */
  mgrFetch(w, t, have + need, dt, spd);
}

/* ---------- fair: one product sells at triple price for a short while ---------- */
const FAIR = { t: 150, item: null, left: 0, dur: 45 };
const fairMult = t => (FAIR.left > 0 && FAIR.item === t ? 3 : 1);
function startFair(t) {
  if (!t) {
    const types = [];
    CHAINS.forEach((c, i) => {
      if (!S.ch[i].unlocked) return;
      if (S.ch[i].procs[0].built) types.push(c.it1);
      if (S.ch[i].procs[1].built) types.push(c.it2);
    });
    if (!types.length) return false;
    t = types[rndi(0, types.length - 1)];
  }
  FAIR.item = t; FAIR.left = FAIR.dur;
  banner(L('Ярмарка!'), ITEMS[t].n + L(' продаётся втрое дороже'));
  toast(L('Ярмарка: ') + ITEMS[t].n + L(' ×3 на ') + FAIR.dur + L(' с. Неси на рынок!'), 'good');
  Sfx.play('boost');
  return true;
}
function updateFair(dt) {
  if (FAIR.left > 0) { FAIR.left = Math.max(0, FAIR.left - dt); if (FAIR.left === 0) FAIR.item = null; return; }
  if (!ordersOn() || !known(1)) return;
  FAIR.t -= dt;
  if (FAIR.t <= 0 && paceAsk('fair')) { FAIR.t = rnd(150, 240); startFair(); }
}

/* ---------- crates & boosts ---------- */
function insideRects(x, y, rects, m) {
  for (const r of rects) if (x > r.x0 - m && x < r.x1 + m && y > r.y0 - m && y < r.y1 + m) return true;
  return false;
}
function spawnCrate() {
  const rects = obstacleRects();
  const types = ['speed', 'income', 'income', 'grow', 'work', 'cash', 'cash'];
  for (let n = 0; n < 14; n++) {
    const a = rnd(TAU), d = rnd(130, 280);
    const x = clamp(P.x + Math.cos(a) * d, WORLD.x0 + 40, WORLD.x1 - 40), y = clamp(P.y + Math.sin(a) * d, WORLD.y0 + 40, WORLD.y1 - 40);
    if (insideRects(x, y, rects, 34) || nearPads(x, y)) continue;
    const cr = { id: nextId++, x, y, life: 30, type: types[rndi(0, types.length - 1)], t: 0 }; crateDrop(cr); W.crates.push(cr);
    toast(L('Упал бонус-ящик! Беги за ним'), 'bonus');
    Sfx.play('whoosh');
    return;
  }
}
function nearPads(x, y) { for (const p of W.pads) if (p.shown > 0.5 && dist(x, y, p.x, p.y) < p.r + 24) return true; return false; }
function applyBoost(type) {
  const b = BOOSTS[type];
  S.stats.crates++; dq('crate', 1);
  Sfx.play('boost');
  if (type === 'cash') {
    const amt = Math.max(60, Math.round(inc.rate * 45));
    giftMoney(amt);
    ftext(P.x, P.y - 80, '+' + fmt(amt), { color: '#ffe066', size: 22, life: 1.3 });
    coinsToHud(8, P.x, P.y - 30);
    toast(b.ic + ' ' + b.name + ': +' + fmt(amt), 'bonus');
  } else {
    BO[type] = Math.max(BO[type], b.dur);
    toast(b.ic + ' ' + b.name + '!', 'bonus');
  }
  fxConfetti(P.x, P.y - 20, 30);
}
function updateCrates(dt) {
  if (S.runEarned > 60 && played(215)) {
    GAME.crateT -= dt;
    if (GAME.crateT <= 0 && !paceUrgent()) {
      GAME.crateT = uval('bonus') * rnd(0.8, 1.25);
      if (W.crates.length < 1) spawnCrate();
    }
  }
  for (let i = W.crates.length - 1; i >= 0; i--) {
    const c = W.crates[i];
    updateCrateFall(c, dt);
    c.t += dt; c.life -= dt;
    if (dist(P.x, P.y, c.x, c.y) < 30) { applyBoost(c.type); W.crates.splice(i, 1); continue; }
    if (c.life <= 0) W.crates.splice(i, 1);
  }
}
function updateBoosts(dt) { for (const k in BO) if (BO[k] > 0) BO[k] = Math.max(0, BO[k] - dt); }

/* ---------- economy bookkeeping ---------- */
function updateInc(dt) {
  inc.t += dt;
  if (inc.t >= 1) {
    inc.rate += (inc.acc / inc.t - inc.rate) * (1 - Math.exp(-1 / 10));
    S.autoRate += (inc.work / inc.t - S.autoRate) * (1 - Math.exp(-1 / 45));
    inc.acc = 0; inc.work = 0; inc.t = 0;
  }
}

/* ---------- fx update ---------- */
function updateFx(dt) {
  for (let i = FX.parts.length - 1; i >= 0; i--) {
    const p = FX.parts[i];
    p.age += dt;
    if (p.age >= p.life) { FX.parts[i] = FX.parts[FX.parts.length - 1]; FX.parts.pop(); continue; }
    p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.size += p.grow * dt;
    if (p.y > p.gy && p.vy > 0) { p.y = p.gy; p.vy *= -p.bn; p.vx *= 0.55; p.vr *= 0.5; if (p.vy > -12) { p.vy = 0; p.g = 0; p.vx = 0; p.vr = 0; } }   /* lands and bounces */
  }
  for (let i = FX.texts.length - 1; i >= 0; i--) {
    const t = FX.texts[i];
    t.age += dt; t.y += t.vy * dt; t.vy *= Math.exp(-dt * 2.2);
    if (t.age >= t.life) FX.texts.splice(i, 1);
  }
  for (let i = FX.fly.length - 1; i >= 0; i--) { const f = FX.fly[i]; f.age += dt; if (f.age >= f.dur) FX.fly.splice(i, 1); }
  for (let i = FX.coins.length - 1; i >= 0; i--) {
    const c = FX.coins[i];
    c.age += dt;
    if (c.age >= c.dur) { FX.coins.splice(i, 1); UI.bump(); }
  }
  FX.shake *= Math.exp(-dt * 7);
  if (FX.shake < 0.2) FX.shake = 0;
}
function updateTrees(dt) {
  let dead = false;
  for (const t of W.trees) {
    if (!t.falling) continue;
    if (t.fallDelay > 0) { t.fallDelay -= dt; continue; }
    if (t.fall === 0) { part(t.x, t.y - 14, { vx: rnd(-30, 30), vy: -rnd(30, 80), g: 200, life: 0.7, size: 4, color: '#4cbf57', kind: 'dot' }); part(t.x, t.y - 20, { vx: rnd(-30, 30), vy: -rnd(30, 80), g: 200, life: 0.7, size: 3, color: '#2f8f46', kind: 'dot' }); }
    t.fall += dt * 2.4;
    if (t.fall >= 1) { t.dead = true; dead = true; }
  }
  if (dead) W.trees = W.trees.filter(t => !t.dead);
}

/* ---------- main step ---------- */
function update(dt) {
  T.t += dt; S.time += dt;
  OBST = obstacleRects(); if (OBSTV !== OBST.length) decoSync();   /* a district opened: its decorations show again */
  OBSTV = OBST.length;
  updatePlayer(dt);
  updateZones(dt);
  updatePads(dt);
  paceTick(dt); updateWx(dt);   /* storms, heat, rain (06_weather.js) */
  updateFields(dt);
  updateAnimals(dt); updateBabies(dt);
  updateSky(dt);
  updatePests(dt);   /* crows and the fox (07_pests.js) */
  masteryTick(dt);
  updatePlacing(); updateRush(dt); updateDog(dt); updateGoldFx(dt);   /* 05_rush.js, 07_dog.js, 47_album.js */
  ambTick(dt);   /* birds, crickets, ovens (07_sky.js) */
  updateProcs(dt);
  updateWorkers(dt);
  updateMarket(dt);
  updateOrders(dt);
  updateFair(dt);
  updateCrates(dt);
  updateBoosts(dt);
  updateInc(dt);
  updateGoals(dt);
  updateTrees(dt);
  updateFx(dt);
}

/* ---------- prestige & reset ---------- */
function resetRuntime() {
  if (typeof miniClose === 'function') miniClose();   /* a new farm or a loaded save never keeps a mini-game open */
  P.stam = 1; P.tiredShown = false;
  pestsReset(); wxReset(); paceReset(); babyReset(); rushReset(); dogReset(); GF.on = false; placeStop(); decoSync();
  ORD.t = 12; FAIR.t = 150; FAIR.left = 0; FAIR.item = null;
  for (const k in BO) BO[k] = 0;
  P.x = -110; P.y = 56; P.vx = P.vy = 0; P.carry = []; P.hcd = 0; P.tcd = 0;
  inc.acc = inc.work = inc.t = inc.rate = 0;
  FX.parts.length = 0; FX.texts.length = 0; FX.fly.length = 0; FX.coins.length = 0;
  GAME.crateT = 45;
}
function doPrestige() {
  const gain = prestigeGain();
  if (gain < 1) return false;
  const old = S;
  S = newState();
  S.gold = old.gold + gain; S.prestiges = old.prestiges + 1; S.sound = old.sound; S.intro = true;
  if (old.mix) S.mix = old.mix.map(m => m.slice());   /* the player's production mix survives a new farm */
  S.perk = Object.assign({}, old.perk || {}); S.gspent = old.gspent | 0;
  S.prem = Object.assign({}, old.prem || {}); S.gbuy = old.gbuy | 0;   /* purchases are never lost */
  if (old.daily) S.daily = old.daily;
  S.name = old.name || '';
  S.seen = old.seen || {};
  S.appBuild = old.appBuild || 0;
  S.lv = old.lv || 1; S.xp = old.xp || 0; S.ltn = old.ltn | 0; S.rg = old.rg | 0;
  S.mgs = old.mgs || {}; S.mgDay = old.mgDay || { d: '', key: '' };   /* mini-game stars stay with the player */   /* the region (farm look) is kept on a new farm too */
  S.alb = old.alb || {}; S.albMiss = old.albMiss | 0; S.fit = old.fit || 'farmer'; S.fitGot = old.fitGot || {}; S.dogMet = old.dogMet | 0; S.deco = old.deco || []; S.decoBag = old.decoBag || {}; S.decoSeen = old.decoSeen | 0; S.baby = old.baby || {}; S.raised = old.raised || {};   /* the book, the wardrobe and the dog move along */
  S.ev = old.ev || null;
  S.life = old.life || {}; S.ach = old.ach || {}; S.vib = old.vib !== false; S.music = old.music !== false; S.notif = old.notif !== false; S.notifAsked = !!old.notifAsked;
  S.money = pval('pstart');
  S.totalEarned = old.totalEarned; S.time = old.time;
  S.goal = 4;
  resetRuntime();
  buildWorld();
  saveGame();
  boardPush(true);
  return gain;
}
