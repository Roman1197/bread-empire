/* ===== 05 physics: surfaces under the feet, friction and inertia, sliding along walls, small physical juice =====
   One surface lookup per frame for the player; nothing here allocates in the hot path. */

/* how each ground type feels: sp = top speed factor, acc = how fast you speed up, dec = how fast you stop */
const SURF = {
  grass: { id: 'grass', sp: 1,    acc: 13, dec: 10 },
  path:  { id: 'path',  sp: 1.1,  acc: 15, dec: 12 },   /* packed earth: firm and quick */
  wet:   { id: 'wet',   sp: 1.02, acc: 9,  dec: 5 },    /* rain-soaked path: slippery, you slide on */
  field: { id: 'field', sp: 0.94, acc: 12, dec: 11 },   /* soft crop beds */
  straw: { id: 'straw', sp: 0.96, acc: 12, dec: 11 },
  water: { id: 'water', sp: 0.7,  acc: 6,  dec: 4 },    /* wading: slow to start, drifts on */
  mud:   { id: 'mud',   sp: 0.58, acc: 5,  dec: 14 },   /* sticky: slow to start, stops at once */
};

/* the three mud pools of a pigsty: the same spots paintPen paints, worked out once */
function mudPools(f) {
  if (f._mud) return f._mud;
  const w = f.x1 - f.x0, h = f.y1 - f.y0;
  f._mud = [[-0.45, 0.3, 26], [0.25, -0.3, 22], [0.5, 0.35, 16]].map(([mx, my, mr]) => ({ x: f.cx + mx * w / 2, y: f.cy + my * h / 2, rx: mr, ry: mr * 0.55 }));
  return f._mud;
}
const inEll = (x, y, e, pad) => ((x - e.x) / (e.rx + pad)) ** 2 + ((y - e.y) / (e.ry + pad)) ** 2 < 1;

function surfaceAt(x, y) {
  for (const f of W.fields) {
    if (x < f.x0 || x > f.x1 || y < f.y0 || y > f.y1 || !S.ch[f.ch].unlocked) continue;
    const an = f.c.animal;
    if (an === 'fish') { const rx = (f.x1 - f.x0) / 2, ry = (f.y1 - f.y0) / 2; if (((x - f.cx) / rx) ** 2 + ((y - f.cy) / ry) ** 2 < 1) return SURF.water; return SURF.grass; }
    if (an === 'pig') { for (const m of mudPools(f)) if (inEll(x, y, m, 0)) return SURF.mud; return SURF.field; }
    if (an === 'hen') return SURF.straw;
    if (an) return SURF.grass;
    return SURF.field;
  }
  if (inPond(x, y, -6)) return SURF.water;
  for (const p of PATHS) for (let j = 0; j < p.length - 1; j++) if (distSeg(x, y, p[j], p[j + 1]) < 18) return regionNow().mods.wet ? SURF.wet : SURF.path;
  return SURF.grass;
}

/* push a moving circle out of rectangles and cancel only the part of its velocity that goes into the wall,
   so it slides along walls and rounds corners instead of sticking. Two passes settle corners. */
function slideCollide(a, rad, rects) {
  for (let pass = 0; pass < 2; pass++) {
    let hit = false;
    for (const r of rects) {
      const cx = clamp(a.x, r.x0, r.x1), cy = clamp(a.y, r.y0, r.y1);
      let nx = a.x - cx, ny = a.y - cy;
      const d2 = nx * nx + ny * ny;
      if (d2 >= rad * rad) continue;
      hit = true;
      if (d2 > 1e-6) { const d = Math.sqrt(d2); nx /= d; ny /= d; a.x = cx + nx * rad; a.y = cy + ny * rad; }
      else {   /* centre inside the box: leave by the nearest side */
        const l = a.x - r.x0, rr = r.x1 - a.x, t = a.y - r.y0, b = r.y1 - a.y, m = Math.min(l, rr, t, b);
        nx = m === l ? -1 : m === rr ? 1 : 0; ny = nx ? 0 : m === t ? -1 : 1;
        if (nx) a.x = nx < 0 ? r.x0 - rad : r.x1 + rad; else a.y = ny < 0 ? r.y0 - rad : r.y1 + rad;
      }
      const vn = a.vx * nx + a.vy * ny;
      if (vn < 0) { a.vx -= vn * nx; a.vy -= vn * ny; }
    }
    if (!hit) break;
  }
}

/* rings on water and mud, splashes of mud; rate-limited by the caller */
function fxRipple(x, y, mud, big) {
  part(x, y, { kind: 'ring', life: big ? 0.9 : 0.7, size: big ? 5 : 3, grow: big ? 26 : 18, color: mud ? 'rgba(70,45,25,.55)' : 'rgba(255,255,255,.7)' });
  if (mud) for (let i = 0; i < (big ? 4 : 2); i++) part(x, y - 2, { vx: rnd(-40, 40), vy: rnd(-70, -30), g: 300, life: rnd(0.35, 0.6), size: rnd(1.6, 2.8), color: '#5c4128', gy: y + rnd(-2, 4), bn: 0.2 });
}

/* crates fall from the sky and settle with a couple of soft bounces */
function crateDrop(c) { c.z = 70; c.vz = 0; c.sq = 0; }
function updateCrateFall(c, dt) {
  if (!(c.z > 0) && !c.vz) { c.sq = Math.max(0, (c.sq || 0) - dt * 4); return; }
  c.vz -= 900 * dt; c.z += c.vz * dt;
  if (c.z <= 0) {
    c.z = 0;
    const imp = -c.vz;
    if (imp > 60) { c.vz = imp * 0.36; c.sq = Math.min(1, imp / 380); fxPoof(c.x, c.y, imp > 200 ? 4 : 2); }
    else c.vz = 0;
  }
  c.sq = Math.max(0, (c.sq || 0) - dt * 4);
}
