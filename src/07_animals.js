/* ===== 07 animals: every animal on a farm district walks its pen on its own ===== */
/* Each animal keeps its own position and velocity. It picks a spot near its home slot, walks there with smooth
   acceleration and turning, pauses (cows and hens graze), keeps apart from its neighbours and stays out of the
   water trough. The tile is still the logical slot for production and pickup: tl.x / tl.y follow the animal,
   tl.hx / tl.hy stay at home. Nothing here is saved; a reload simply starts the animals at home. */
const ANIMAL_MOVE = {
  hen:   { sp: 24, leash: 44, walk: [0.8, 2.4], pause: [0.8, 3.2], turn: 6,   sep: 22 },
  cow:   { sp: 14, leash: 66, walk: [1.6, 4.2], pause: [2.5, 7],   turn: 2.4, sep: 34 },
  sheep: { sp: 18, leash: 66, walk: [1.2, 3.4], pause: [1.5, 5],   turn: 3.2, sep: 28 },
  fish:  { sp: 28, leash: 0,  walk: [1, 3],     pause: [0.3, 1.2], turn: 4,   sep: 26 },
  pig:   { sp: 15, leash: 58, walk: [1.2, 3.4], pause: [2, 6],       turn: 2.6, sep: 36 },
  horse: { sp: 30, leash: 110, walk: [1.8, 4.5], pause: [2.5, 7],    turn: 2,   sep: 44 },
};
const aRand = (a, b) => a + Math.random() * (b - a);

/* the area an animal may walk in: inside the fence, clear of the field edge */
function penBox(f) { return { x0: f.x0 + 10, x1: f.x1 - 10, y0: f.y0 + 8, y1: f.y1 - 8 }; }
/* the water trough sits on the top edge of cow and sheep pens (same spot as paintPen) */
function troughRect(f) {
  if (f.c.animal !== 'cow' && f.c.animal !== 'sheep' && f.c.animal !== 'horse') return null;
  const tx = f.ent === 'e' ? f.x0 + 10 : f.x1 - 50, ty = f.y0 - 4;
  return { x0: tx - 4, y0: ty - 2, x1: tx + 44, y1: ty + 14 };
}
/* the pond is round: fish stay inside an ellipse that sits within the bank */
function clampPond(f, a) {
  const rx = (f.x1 - f.x0) / 2 - 20, ry = (f.y1 - f.y0) / 2 - 18;
  const dx = (a.x - f.cx) / rx, dy = (a.y - f.cy) / ry, d = Math.hypot(dx, dy);
  if (d > 1) { a.x = f.cx + dx / d * rx; a.y = f.cy + dy / d * ry; }
}

function animalInit(tl, mv) {
  tl.an = { x: tl.hx, y: tl.hy, vx: 0, vy: 0, face: Math.random() < 0.5 ? 1 : -1, st: 'pause', t: aRand(0, mv.pause[1]),
    tx: tl.hx, ty: tl.hy, gz: 0, wk: Math.random() * TAU, moving: false };
  return tl.an;
}
function pickTarget(f, tl, a, mv) {
  if (f.c.animal === 'fish') {
    const rx = (f.x1 - f.x0) / 2 - 22, ry = (f.y1 - f.y0) / 2 - 20, ang = Math.random() * TAU, r = Math.sqrt(Math.random());
    a.tx = f.cx + Math.cos(ang) * rx * r; a.ty = f.cy + Math.sin(ang) * ry * r;
    return;
  }
  const ang = Math.random() * TAU, r = Math.sqrt(Math.random()) * mv.leash;
  const box = penBox(f);
  a.tx = clamp(tl.hx + Math.cos(ang) * r, box.x0, box.x1);
  a.ty = clamp(tl.hy + Math.sin(ang) * r * 0.8, box.y0, box.y1);
}

function updateAnimals(dt) {
  for (const f of W.fields) {
    const kind = f.c.animal;
    if (!kind || !S.ch[f.ch].unlocked) continue;
    const mv = ANIMAL_MOVE[kind], box = penBox(f), tr = troughRect(f), live = f.tiles.filter(t => t.active);
    for (const tl of live) stepAnimal(f, tl, mv, box, tr, live, dt);
  }
}

function stepAnimal(f, tl, mv, box, tr, live, dt) {
  const a = tl.an || animalInit(tl, mv);
  a.t -= dt;
  if (a.t <= 0) {   /* switch between walking and standing still */
    if (a.st === 'walk') { a.st = 'pause'; a.t = aRand(mv.pause[0], mv.pause[1]); }
    else { a.st = 'walk'; pickTarget(f, tl, a, mv); a.t = aRand(mv.walk[0], mv.walk[1]); }
  }
  let dx = 0, dy = 0;
  if (a.st === 'walk') {
    const ex = a.tx - a.x, ey = a.ty - a.y, d = Math.hypot(ex, ey);
    if (d < 3) { a.st = 'pause'; a.t = aRand(mv.pause[0], mv.pause[1]); }
    else { const k = mv.sp / d; dx = ex * k; dy = ey * k; }
  }
  /* keep apart from the neighbours: a soft push that grows the closer they get */
  for (const o of live) {
    if (o === tl) continue;
    const ox = a.x - o.x, oy = a.y - o.y, d2 = ox * ox + oy * oy;
    if (d2 < mv.sep * mv.sep && d2 > 1e-4) { const d = Math.sqrt(d2), push = (mv.sep - d) / mv.sep * 60; dx += ox / d * push; dy += oy / d * push; }
  }
  /* no two animals may overlap: a hard limit, shared between the pair */
  const minD = mv.sep * 0.5;
  for (const o of live) {
    if (o === tl) continue;
    const ox = a.x - o.x, oy = a.y - o.y, d = Math.hypot(ox, oy);
    if (d < minD && d > 1e-3) {
      const k = (minD - d) / 2 / d, oa = o.an || animalInit(o, mv);
      a.x += ox * k; a.y += oy * k; oa.x -= ox * k; oa.y -= oy * k;
      oa.x = clamp(oa.x, box.x0, box.x1); oa.y = clamp(oa.y, box.y0, box.y1); o.x = oa.x; o.y = oa.y;
    }
  }
  /* smooth acceleration: the animal turns and speeds up gradually instead of snapping */
  const k = Math.min(1, dt * mv.turn);
  a.vx += (dx - a.vx) * k; a.vy += (dy - a.vy) * k;
  a.x += a.vx * dt; a.y += a.vy * dt;
  if (tr) collideCircle(a, 9, [tr]);
  if (f.c.animal === 'fish') clampPond(f, a);
  a.x = clamp(a.x, box.x0, box.x1); a.y = clamp(a.y, box.y0, box.y1);
  const sp = Math.hypot(a.vx, a.vy);
  a.moving = sp > 3;
  if (a.moving && Math.abs(a.vx) > 2) a.face = a.vx > 0 ? 1 : -1;
  a.wk += dt * (3 + sp * 0.35);
  a.gz += ((a.st === 'pause' && !a.moving ? 1 : 0) - a.gz) * Math.min(1, dt * 2);   /* head goes down while grazing */
  tl.x = a.x; tl.y = a.y;
}
