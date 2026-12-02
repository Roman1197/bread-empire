/* ===== 07 animals: lifelike animals in their pens =====
   Every animal has a heading and a speed. It steers toward what it wants (a grazing spot, a mud pool, the herd)
   and away from what it must not touch (neighbours, the fence, the trough), and it can only turn so fast, so
   heavy animals swing round in wide, slow arcs and hens dart about. Each species has its own behaviour states:
     idle   - stands and looks around (horses toss their heads)
     graze  - head down: cows and sheep crop the grass and creep forward, hens peck and scratch, pigs root
     walk   - to a new spot; trot - horses (and hens) break into a faster gait
     rest   - lies down (sits, for hens) and dozes
     wallow - pigs roll in a mud pool and come out muddy
   Fish swim on smooth curves with a turning radius and drift between strokes.
   tl.x / tl.y follow the animal; tl.hx / tl.hy stay the home slot. Nothing here is saved. */

const SPECIES = {
  hen:   { sp: 22, fast: 44, turn: 7,   acc: 9,   space: 16, coh: 0,    amax: 110, rad: 6,
           st: { idle: 0.2, graze: 0.45, walk: 0.27, trot: 0.04, rest: 0.04 }, dur: { idle: [0.6, 2], graze: [1.5, 4], walk: [0.6, 1.8], trot: [0.4, 0.9], rest: [4, 9] }, reach: 45 },
  cow:   { sp: 12, fast: 12, turn: 1.6, acc: 2.2, space: 30, coh: 0.35, amax: 30, rad: 12,
           st: { idle: 0.2, graze: 0.47, walk: 0.24, rest: 0.09 }, dur: { idle: [2, 5], graze: [4, 10], walk: [2, 5], rest: [8, 16] }, reach: 90 },
  sheep: { sp: 15, fast: 15, turn: 2.4, acc: 3,   space: 24, coh: 0.5,  amax: 40, rad: 10,
           st: { idle: 0.2, graze: 0.47, walk: 0.26, rest: 0.07 }, dur: { idle: [1.5, 4], graze: [3, 8], walk: [1.5, 4], rest: [6, 12] }, reach: 70 },
  pig:   { sp: 13, fast: 13, turn: 2.6, acc: 3,   space: 26, coh: 0,    amax: 35, rad: 11,
           st: { idle: 0.18, graze: 0.34, walk: 0.24, wallow: 0.17, rest: 0.07 }, dur: { idle: [1.5, 4], graze: [3, 7], walk: [1.5, 4], wallow: [5, 10], rest: [6, 12] }, reach: 90 },
  horse: { sp: 24, fast: 58, turn: 1.7, acc: 2.4, space: 40, coh: 0.15, amax: 100, rad: 14,
           st: { idle: 0.25, graze: 0.33, walk: 0.26, trot: 0.13, rest: 0.03 }, dur: { idle: [2, 5], graze: [3, 8], walk: [2, 5], trot: [2, 4], rest: [6, 12] }, reach: 200 },
  fish:  { sp: 22, fast: 40, turn: 1.8, acc: 2,   space: 18, coh: 0,    amax: 60, rad: 5 },
};
const aRand = (a, b) => a + Math.random() * (b - a);
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
let animalFx = 0;   /* particles the animals may still start this frame */

/* the area an animal may walk in: inside the fence */
function penBox(f) { return f._box || (f._box = { x0: f.x0 + 10, x1: f.x1 - 10, y0: f.y0 + 8, y1: f.y1 - 8 }); }
/* the water trough sits on the top edge of cow, sheep and horse pens (same spot as paintPen) */
function troughRect(f) {
  if (f._tr !== undefined) return f._tr;
  const an = f.c.animal;
  if (an !== 'cow' && an !== 'sheep' && an !== 'horse') return (f._tr = null);
  const tx = f.ent === 'e' ? f.x0 + 10 : f.x1 - 50, ty = f.y0 - 4;
  return (f._tr = { x0: tx - 4, y0: ty - 2, x1: tx + 44, y1: ty + 14 });
}
/* a few lush spots per pasture where the herd likes to graze; fixed per pen */
function grazePatches(f) {
  if (f._gp) return f._gp;
  const b = penBox(f), out = [];
  for (let i = 0; i < 3; i++) out.push({ x: lerp(b.x0 + 30, b.x1 - 30, hash2(f.ch, i, 31)), y: lerp(b.y0 + 30, b.y1 - 20, hash2(f.ch, i, 47)) });
  return (f._gp = out);
}
const pondR = f => f._pr || (f._pr = { rx: (f.x1 - f.x0) / 2 - 20, ry: (f.y1 - f.y0) / 2 - 18 });
function clampPond(f, a) {
  const r = pondR(f), dx = (a.x - f.cx) / r.rx, dy = (a.y - f.cy) / r.ry, d = Math.hypot(dx, dy);
  if (d > 1) { a.x = f.cx + dx / d * r.rx; a.y = f.cy + dy / d * r.ry; }
}

function animalInit(tl, kind) {
  const h = Math.random() * TAU;
  tl.an = { x: tl.hx, y: tl.hy, h, s: 0, vx: 0, vy: 0, face: Math.cos(h) >= 0 ? 1 : -1, st: 'idle', t: Math.random() * 2,
    tx: tl.hx, ty: tl.hy, gz: 0, lie: 0, mud: 0, toss: 0, look: 0, lookT: 0, scr: 0, wn: 0, wk: Math.random() * TAU, moving: false, kind };
  return tl.an;
}

function pickState(sp) {
  let r = Math.random();
  for (const k in sp.st) { r -= sp.st[k]; if (r <= 0) return k; }
  return 'idle';
}
/* where the next walk goes: depends on the species and on what the animal is about to do */
function pickTarget(f, a, sp, herd) {
  const b = penBox(f);
  if (a.st === 'wallow') { const m = mudPools(f), p = m[Math.floor(Math.random() * m.length)]; a.tx = p.x + aRand(-p.rx, p.rx) * 0.4; a.ty = p.y + aRand(-p.ry, p.ry) * 0.4; return; }
  let cx = a.x, cy = a.y, r = sp.reach;
  if (a.kind === 'cow' || a.kind === 'sheep') {   /* herds drift between grazing patches, staying near each other */
    const gp = grazePatches(f), p = gp[Math.floor(Math.random() * gp.length)];
    cx = herd.n > 1 ? lerp(p.x, herd.x, 0.5) : p.x; cy = herd.n > 1 ? lerp(p.y, herd.y, 0.5) : p.y; r = 40;
  } else if (a.st === 'trot') r = sp.reach * 1.4;
  for (let k = 0; k < 4; k++) {   /* horses that trot want somewhere well away from where they stand */
    const ang = Math.random() * TAU, d = Math.sqrt(Math.random()) * r;
    a.tx = clamp(cx + Math.cos(ang) * d, b.x0 + 6, b.x1 - 6); a.ty = clamp(cy + Math.sin(ang) * d * 0.8, b.y0 + 6, b.y1 - 6);
    if (a.st !== 'trot' || Math.hypot(a.tx - a.x, a.ty - a.y) > 100) break;
  }
}

function updateAnimals(dt) {
  animalFx = 6;
  for (const f of W.fields) {
    const kind = f.c.animal;
    if (!kind || !S.ch[f.ch].unlocked) continue;
    const sp = SPECIES[kind], live = f._live || (f._live = []);
    live.length = 0;
    for (const t of f.tiles) if (t.active) live.push(t);
    if (!live.length) continue;
    const herd = f._herd || (f._herd = { x: 0, y: 0, n: 0 });   /* the herd's centre, for cohesion */
    herd.x = 0; herd.y = 0; herd.n = live.length;
    for (const t of live) { const a = t.an || animalInit(t, kind); herd.x += a.x; herd.y += a.y; }
    herd.x /= herd.n; herd.y /= herd.n;
    if (kind === 'fish') for (const t of live) stepFish(f, t, sp, live, dt);
    else { const box = penBox(f), tr = troughRect(f); for (const t of live) stepAnimal(f, t, sp, box, tr, live, herd, dt); }
  }
}

function stepAnimal(f, tl, sp, box, tr, live, herd, dt) {
  const a = tl.an;
  a.t -= dt;
  if (a.t <= 0) {   /* the next thing to do */
    a.st = pickState(sp); a.t = aRand(sp.dur[a.st][0], sp.dur[a.st][1]);
    if (a.st === 'walk' || a.st === 'trot' || a.st === 'wallow') pickTarget(f, a, sp, herd);
    else { a.tx = a.x; a.ty = a.y; }
  }
  const st = a.st, kind = a.kind;
  /* --- where it wants to go, and how fast --- */
  let dx = 0, dy = 0, want = 0;
  if (st === 'walk' || st === 'trot' || (st === 'wallow' && a.lie < 0.5)) {
    const ex = a.tx - a.x, ey = a.ty - a.y, d = Math.hypot(ex, ey);
    if (d > 4) { dx = ex / d; dy = ey / d; want = (st === 'trot' ? sp.fast : sp.sp) * Math.min(1, d / 30 + 0.25); }   /* slows down on arrival */
    else if (st !== 'wallow') { a.st = 'graze'; a.t = aRand(sp.dur.graze[0], sp.dur.graze[1]); }
  } else if (st === 'graze' && (kind === 'cow' || kind === 'sheep' || kind === 'horse')) { dx = Math.cos(a.h); dy = Math.sin(a.h); want = sp.sp * 0.12; }   /* crops grass and creeps forward */
  /* personal space: a push away from close neighbours, stronger the closer they are */
  for (const o of live) {
    if (o === tl) continue;
    const ox = a.x - o.x, oy = a.y - o.y, d2 = ox * ox + oy * oy, r = sp.space;
    if (d2 < r * r && d2 > 1e-4) { const d = Math.sqrt(d2), k = (r - d) / r; dx += ox / d * k * 1.6; dy += oy / d * k * 1.6; if (want < sp.sp * 0.5) want = Math.max(want, sp.sp * 0.5 * k); }
  }
  /* herd cohesion: cows and sheep drift back toward the herd when they stray */
  if (sp.coh && herd.n > 2) {
    const hx = herd.x - a.x, hy = herd.y - a.y, d = Math.hypot(hx, hy), far = 50 + herd.n * 4;
    if (d > far) { dx += hx / d * sp.coh * Math.min(1, (d - far) / 60); dy += hy / d * sp.coh * Math.min(1, (d - far) / 60); if (want < sp.sp * 0.6 && st !== 'rest') want = sp.sp * 0.6; }
  }
  /* the fence: steer away before reaching it */
  const m = 18;
  if (a.x < box.x0 + m) dx += (box.x0 + m - a.x) / m * 1.5;
  if (a.x > box.x1 - m) dx -= (a.x - box.x1 + m) / m * 1.5;
  if (a.y < box.y0 + m) dy += (box.y0 + m - a.y) / m * 1.5;
  if (a.y > box.y1 - m) dy -= (a.y - box.y1 + m) / m * 1.5;
  /* the trough: steer round it */
  if (tr) {
    const cx = clamp(a.x, tr.x0, tr.x1), cy = clamp(a.y, tr.y0, tr.y1), ox = a.x - cx, oy = a.y - cy, d = Math.hypot(ox, oy), r = sp.rad + 14;
    if (d < r && d > 1e-3) { dx += ox / d * (r - d) / r * 2; dy += oy / d * (r - d) / r * 2; }
  }
  /* --- turn toward the wish, only so fast; big turns are made almost on the spot --- */
  const wl = Math.hypot(dx, dy);
  if (wl > 0.05 && want > 0.5) {
    const err = angDiff(Math.atan2(dy, dx), a.h), mx = sp.turn * dt;
    a.h += clamp(err, -mx, mx);
    want *= Math.max(0.25, Math.cos(Math.min(Math.abs(err), Math.PI / 2)));
  } else want = 0;
  if (a.lie > 0.3) want = 0;   /* gets up before walking */
  /* mud slows everything; pigs love it and get muddy */
  let inMud = false;
  if (kind === 'pig') { for (const p of mudPools(f)) if (inEll(a.x, a.y, p, 0)) { inMud = true; break; } }
  if (inMud) want *= 0.5;
  /* hens move in quick hops: their speed pulses with each step */
  if (kind === 'hen' && want > 0) want *= 0.45 + 1.1 * Math.max(0, Math.sin(a.wk * 1.3));
  a.s += clamp((want - a.s) * Math.min(1, dt * sp.acc), -sp.amax * dt, sp.amax * dt);   /* body mass: no sudden jumps in speed */
  a.vx = Math.cos(a.h) * a.s; a.vy = Math.sin(a.h) * a.s;
  a.x += a.vx * dt; a.y += a.vy * dt;
  /* --- hard limits: no overlap, never through the trough or the fence --- */
  const minD = sp.space * 0.5;
  for (const o of live) {
    if (o === tl) continue;
    const ox = a.x - o.x, oy = a.y - o.y, d = Math.hypot(ox, oy);
    if (d < minD && d > 1e-3) {
      const k = (minD - d) / 2 / d, oa = o.an;
      a.x += ox * k; a.y += oy * k; oa.x -= ox * k; oa.y -= oy * k;
      oa.x = clamp(oa.x, box.x0, box.x1); oa.y = clamp(oa.y, box.y0, box.y1); o.x = oa.x; o.y = oa.y;
    }
  }
  if (tr) collideCircle(a, 9, [tr]);
  a.x = clamp(a.x, box.x0, box.x1); a.y = clamp(a.y, box.y0, box.y1);
  /* --- body language --- */
  a.moving = a.s > 2.5;
  const c = Math.cos(a.h);
  if (Math.abs(c) > 0.25 && (a.moving || a.s > 0.5)) a.face = c > 0 ? 1 : -1;   /* no flicker when walking up or down */
  a.wk += dt * (2.5 + a.s * (kind === 'horse' ? 0.22 : 0.35));
  const down = st === 'graze' || (st === 'wallow' && inMud) ? 1 : 0;
  a.gz += (down - a.gz) * Math.min(1, dt * 2.5);
  const lie = st === 'rest' || (st === 'wallow' && inMud) ? 1 : 0;
  a.lie += (lie - a.lie) * Math.min(1, dt * 1.6);
  if (st === 'idle') { a.lookT -= dt; if (a.lookT <= 0) { a.lookT = aRand(0.8, 2.2); a.look = aRand(-1, 1); } } else a.look *= Math.max(0, 1 - dt * 3);
  if (kind === 'horse') { if (st === 'idle' && a.toss <= 0 && Math.random() < dt * 0.25) a.toss = 1; a.toss = Math.max(0, a.toss - dt * 1.6); }
  if (kind === 'hen') {   /* scratch the straw now and then while pecking */
    if (st === 'graze' && a.scr <= 0 && Math.random() < dt * 0.4) a.scr = 1;
    if (a.scr > 0) { a.scr = Math.max(0, a.scr - dt * 1.8); if (a.scr > 0.9 && animalFx > 0 && Math.random() < 0.3) { animalFx--; part(a.x - a.face * 6, a.y + 5, { vx: -a.face * rnd(20, 50), vy: rnd(-50, -20), g: 260, life: 0.4, size: 1.4, color: '#c99a4a', gy: a.y + 7, bn: 0.3 }); } }
  }
  if (kind === 'pig') {
    if (inMud) { a.mud = Math.min(1, a.mud + dt * 0.5); if (animalFx > 0 && Math.random() < dt * (a.lie > 0.5 ? 0.9 : 1.8)) { animalFx--; fxRipple(a.x, a.y + 3, true, a.lie > 0.5); } }
    else a.mud = Math.max(0, a.mud - dt * 0.015);   /* dries off slowly */
    if (st === 'graze' && animalFx > 0 && Math.random() < dt * 0.5) { animalFx--; part(a.x + a.face * 15, a.y + 3, { vx: a.face * rnd(5, 30), vy: rnd(-40, -15), g: 240, life: 0.4, size: 1.6, color: '#7a5a3a', gy: a.y + 5, bn: 0.2 }); }
  }
  tl.x = a.x; tl.y = a.y;
}

/* fish: always swimming; the heading wanders smoothly, the pond edge bends the path back inside */
function stepFish(f, tl, sp, live, dt) {
  const a = tl.an, r = pondR(f);
  a.wn = clamp(a.wn + (Math.random() - 0.5) * dt * 4, -0.9, 0.9);   /* a slowly changing wish to curve */
  let turn = a.wn;
  /* look ahead: if the path would leave the pond, bend toward the middle */
  const lx = a.x + Math.cos(a.h) * 34, ly = a.y + Math.sin(a.h) * 34, q = Math.hypot((lx - f.cx) / r.rx, (ly - f.cy) / r.ry);
  if (q > 0.82) { const err = angDiff(Math.atan2(f.cy - a.y, f.cx - a.x), a.h); turn = Math.sign(err) * Math.min(1, (q - 0.82) * 4 + 0.5); }
  /* keep a little space from the other fish */
  for (const o of live) {
    if (o === tl) continue;
    const ox = a.x - o.x, oy = a.y - o.y, d2 = ox * ox + oy * oy;
    if (d2 < sp.space * sp.space && d2 > 1e-4) turn += angDiff(Math.atan2(oy, ox), a.h) > 0 ? 0.4 : -0.4;
  }
  a.h += clamp(turn, -1, 1) * sp.turn * dt;
  /* strokes and glides: speed swells and fades */
  a.t -= dt;
  if (a.t <= 0) { a.t = aRand(1, 3); a.st = Math.random() < 0.25 ? 'dart' : 'swim'; }
  const want = a.st === 'dart' ? sp.fast : sp.sp * (0.45 + 0.55 * Math.max(0, Math.sin(a.wk * 0.5)));
  a.s += clamp((want - a.s) * Math.min(1, dt * sp.acc), -sp.amax * dt, sp.amax * dt);
  a.vx = Math.cos(a.h) * a.s; a.vy = Math.sin(a.h) * a.s;
  a.x += a.vx * dt; a.y += a.vy * dt;
  const minD = sp.space * 0.5;   /* never on top of each other */
  for (const o of live) {
    if (o === tl) continue;
    const ox = a.x - o.x, oy = a.y - o.y, d = Math.hypot(ox, oy);
    if (d < minD && d > 1e-3) { const k = (minD - d) / 2 / d, oa = o.an; a.x += ox * k; a.y += oy * k; oa.x -= ox * k; oa.y -= oy * k; clampPond(f, oa); o.x = oa.x; o.y = oa.y; }
    else if (d <= 1e-3) { a.x += minD * 0.5; }
  }
  clampPond(f, a);
  a.wk += dt * (3 + a.s * 0.2); a.moving = true;
  a.face = Math.cos(a.h) >= 0 ? 1 : -1;
  if (animalFx > 0 && a.st === 'dart' && Math.random() < dt * 0.8) { animalFx--; fxRipple(a.x, a.y - 4, false, false); }
  tl.x = a.x; tl.y = a.y;
}
