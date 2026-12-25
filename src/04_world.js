/* ===== 04 world: entities built from config + state ===== */
const W = { fields: [], procs: [], pads: [], trees: [], decor: [], market: null, workers: [], customers: [], orders: [], crates: [] };
let nextId = 1;

function buildWorld() {
  W.ev = null;   /* the event stand is re-made by evTick for the current save */
  const m = { x: 0, y: 0, w: 120, h: 44, zx: 0, zy: 80, zr: 62, bounce: 0, pend: 0, pendN: 0, pendT: 0, combo: 0, comboT: 0 };
  m.fp = { x0: -60, y0: -22, x1: 60, y1: 22 };
  W.market = m;
  W.fields = CHAINS.map(makeField);
  W.procs = CHAINS.map((c, i) => [makeProc(c, i, 0), makeProc(c, i, 1)]);
  W.pads = [];
  CHAINS.forEach(makePads);
  W.workers = []; W.customers = []; W.orders = []; W.crates = [];
  makeTrees();
  makeDecor();
  syncActiveTiles(false);
  syncWorkers(false);
}

function makeField(c, i) {
  const f = c.field, w = COLS * TILE, h = ROWS * TILE;
  const x0 = f.cx - w / 2, y0 = f.cy - h / 2, x1 = x0 + w, y1 = y0 + h;
  const tiles = [];
  for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) {
    const hx = x0 + q * TILE + TILE / 2, hy = y0 + r * TILE + TILE / 2;
    tiles.push({ x: hx, y: hy, hx, hy, g: 1, active: false, ph: rnd(TAU), res: null, pop: 0, shake: 0, an: null });   /* hx, hy: home slot; x, y follow an animal that wanders */
  }
  const ex = f.ent === 'e' ? x1 : f.ent === 'w' ? x0 : f.cx;
  const ey = f.ent === 'n' ? y0 : f.ent === 's' ? y1 : f.cy;
  const order = tiles.map((_, k) => k).sort((a, b) => dist(tiles[a].x, tiles[a].y, ex, ey) - dist(tiles[b].x, tiles[b].y, ex, ey));
  const home = { x: f.ent === 'e' ? x1 + 34 : f.ent === 'w' ? x0 - 34 : f.cx, y: f.ent === 'n' ? y0 - 34 : f.ent === 's' ? y1 + 34 : f.cy };
  return { ch: i, c, cx: f.cx, cy: f.cy, x0, y0, x1, y1, tiles, order, ex, ey, home, nAct: 0, ent: f.ent };
}

function makeProc(c, i, k) {
  const b = k === 0 ? c.b1 : c.b2;
  return {
    ch: i, k, c, x: b.x, y: b.y, w: b.w, h: b.h, zx: b.zx, zy: b.zy, zr: 58,
    st: S.ch[i].procs[k],
    inType: k === 0 ? c.crop : c.it1, outType: k === 0 ? c.it1 : c.it2,
    inCap: 60, outCap: 100,
    exType: k === 1 ? (c.ex2 || null) : null, exCap: 60,
    style: k === 0 ? c.s1 : c.s2, name: k === 0 ? c.n1 : c.n2, hs: c.hs,
    ang: rnd(TAU), working: false, spawn: 1, pulse: 0, smokeT: 0, full: 0,
    fp: { x0: b.x - b.w / 2, y0: b.y - b.h / 2, x1: b.x + b.w / 2, y1: b.y + b.h / 2 },
  };
}

function addPad(o) { W.pads.push(Object.assign({ r: 32, active: false, armed: true, shown: 0, pulse: rnd(TAU), coinT: 0 }, o)); }
function makePads(c, i) {
  if (i > 0) {
    addPad({
      id: 'u' + i, ch: i, kind: 'unlock', x: c.pads.unlock[0], y: c.pads.unlock[1], r: 42,
      label: c.name, sub: L('Открыть район'), cost: () => c.unlock,
      visible: () => !S.ch[i].unlocked && S.ch[i - 1].procs[1].built, buy: () => unlockChain(i),
    });
  }
  addPad({
    id: 'b1_' + i, ch: i, kind: 'build', k: 0, x: c.b1.zx, y: c.b1.zy, r: 44,
    label: c.n1, sub: ITEMS[c.crop].n + '' + ARW + '' + ITEMS[c.it1].n, cost: () => c.cost1,
    visible: () => S.ch[i].unlocked && !S.ch[i].procs[0].built && (i > 0 || lvl('hh0') >= 1), buy: () => buildProc(i, 0),
  });
  addPad({
    id: 'b2_' + i, ch: i, kind: 'build', k: 1, x: c.b2.zx, y: c.b2.zy, r: 44,
    label: c.n2, sub: ITEMS[c.it1].n + '' + ARW + '' + ITEMS[c.it2].n, cost: () => c.cost2,
    visible: () => S.ch[i].unlocked && S.ch[i].procs[0].built && !S.ch[i].procs[1].built, buy: () => buildProc(i, 1),
  });
  ['h', 'c1', 'c2'].forEach(role => {
    const id = hireId(role, i), R = ROLES[role], pp = c.pads[role];
    addPad({
      id: 'p' + id, ch: i, kind: 'hire', role, x: pp[0], y: pp[1], r: 30,
      label: R.name, sub: () => L('Нанять ') + lvl(id) + '/' + R.max, cost: () => upgCost(id),
      visible: () => S.ch[i].unlocked && !upgMaxed(id) && upgVisible(UPGM[id]),
      buy: () => { buyUpg(id, true); },
    });
  });
}
const padById = id => W.pads.find(p => p.id === id);

function makeTrees() {
  const r = mkRng(4242);
  W.trees = [];
  const add = (x, y, ch) => { if (inPond(x, y, 26)) return; W.trees.push({ x, y, s: 0.85 + r() * 0.5, ch: ch === undefined ? -1 : ch, fall: 0, delay: r() * 0.6, k: r() < 0.3 ? 1 : 0 }); };
  for (let layer = 0; layer < 3; layer++) {
    const off = layer * 34;
    for (let x = WORLD.x0 - 50; x <= WORLD.x1 + 50; x += 46) {
      add(x + r() * 18 - 9, WORLD.y0 - 8 - off - r() * 12);
      add(x + r() * 18 - 9, WORLD.y1 + 14 + off + r() * 12);
    }
    for (let y = WORLD.y0 - 40; y <= WORLD.y1 + 40; y += 46) {
      add(WORLD.x0 - 8 - off - r() * 12, y + r() * 18 - 9);
      add(WORLD.x1 + 8 + off + r() * 12, y + r() * 18 - 9);
    }
  }
  CHAINS.forEach((c, i) => {
    if (!c.cover) return;
    const cv = c.cover, u = c.pads.unlock;
    for (let y = cv.y0; y <= cv.y1; y += 38) for (let x = cv.x0; x <= cv.x1; x += 38) {
      const tx = x + r() * 20 - 10, ty = y + r() * 20 - 10;
      if (u && Math.hypot(tx - u[0], ty - u[1]) < 105) continue;   /* tall crowns would hide the unlock pad */
      add(tx, ty, i);
    }
  });
  W.trees = W.trees.filter(t => t.ch < 0 || !S.ch[t.ch].unlocked);
}

function distSeg(px, py, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  let t = l2 ? ((px - a[0]) * dx + (py - a[1]) * dy) / l2 : 0;
  t = clamp(t, 0, 1);
  return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
}
function nearStation(x, y, opened) {   /* opened: the forest over a district does not count, for decorating one that is open */
  for (const f of W.fields) if (x > f.x0 - 24 && x < f.x1 + 24 && y > f.y0 - 24 && y < f.y1 + 24) return true;
  for (const c of CHAINS) {
    for (const b of [c.b1, c.b2]) {
      if (Math.abs(x - b.x) < b.w / 2 + 34 && y > b.y - b.h / 2 - 100 && y < b.y + b.h / 2 + 34) return true;
      if (dist(x, y, b.zx, b.zy) < 84) return true;
    }
    for (const k in c.pads) if (dist(x, y, c.pads[k][0], c.pads[k][1]) < 54) return true;
    if (!opened && c.cover && x > c.cover.x0 - 10 && x < c.cover.x1 + 10 && y > c.cover.y0 - 10 && y < c.cover.y1 + 10) return true;
  }
  if (Math.abs(x) < 110 && y > -140 && y < 150) return true;
  for (const p of PATHS) for (let j = 0; j < p.length - 1; j++) if (distSeg(x, y, p[j], p[j + 1]) < 30) return true;
  return false;
}
function makeDecor() {
  const r = mkRng(777);
  groundReset();
  W.decor = [];
  const nDecor = Math.round(560 * (WORLD.x1 - WORLD.x0) / 1560);   /* same density on a wider map */
  for (let n = 0; n < nDecor; n++) {
    const x = WORLD.x0 + 10 + r() * (WORLD.x1 - WORLD.x0 - 20), y = WORLD.y0 + 10 + r() * (WORLD.y1 - WORLD.y0 - 20);
    if (nearStation(x, y) || inPond(x, y, 14)) continue;
    const q = r();
    W.decor.push({ x, y, k: q < 0.42 ? 0 : q < 0.7 ? 1 : q < 0.84 ? 2 : q < 0.92 ? 3 : 4, s: 0.7 + r() * 0.7, c: (r() * 4) | 0 });
  }
}

function syncActiveTiles(anim) {
  W.fields.forEach((f, i) => {
    const n = Math.min(nPlots(i), f.tiles.length);
    f.order.forEach((idx, k) => {
      const t = f.tiles[idx], on = k < n;
      if (on && !t.active && anim) { t.g = 0; t.pop = 1; }
      t.active = on;
    });
    f.nAct = n;
  });
}

function mgrHome(i) {   /* manager waits beside the district's newest workshop */
  const p = W.procs[i], z = p[1].st.built ? p[1] : p[0].st.built ? p[0] : null;
  return z ? { x: z.zx + 40, y: z.zy + 30 } : W.fields[i].home;
}
function homeOf(role, i) {
  if (role === 'h') return W.fields[i].home;
  if (role === 'm') return mgrHome(i);
  const pr = W.procs[i][role === 'c1' ? 0 : 1];
  return { x: pr.zx, y: pr.zy };
}
function spawnWorker(role, i, anim) {
  const h = homeOf(role, i);
  const w = {
    id: nextId++, role, ch: i, isP: false, x: h.x + rnd(-10, 10), y: h.y + rnd(-10, 10), vx: 0, vy: 0, face: 1, walk: 0,
    carry: [], st: role === 'h' ? 'seek' : 'idle', tile: null, wait: 0, hcd: 0, tcd: 0, swing: 0,
    spawn: anim ? 0 : 1, ox: rnd(-26, 26), oy: rnd(-14, 14),
  };
  W.workers.push(w);
  if (anim) { fxPoof(w.x, w.y, 10); Sfx.play('whoosh'); }
}
function syncWorkers(anim) {
  CHAINS.forEach((c, i) => {
    ['h', 'c1', 'c2', 'm'].forEach(role => {
      const want = role === 'm' ? (mgrOwned(i) && S.ch[i].unlocked ? 1 : 0) : lvl(hireId(role, i));
      let have = 0;
      for (const w of W.workers) if (w.ch === i && w.role === role) have++;
      for (let n = have; n < want; n++) spawnWorker(role, i, anim);
      for (let n = have; n > want; n--) { const k = W.workers.findIndex(w => w.ch === i && w.role === role); if (k >= 0) W.workers.splice(k, 1); }   /* a smaller team after the caps came down */
    });
  });
}

function buildProc(i, k) {
  const pr = W.procs[i][k];
  pr.st.built = true; pr.spawn = 0;
  fxPoof(pr.x, pr.y + pr.h / 2, 18); fxConfetti(pr.x, pr.y - 20, 26);
  FX.shake = 7;
  Sfx.play('unlock');
  toast(L('Построено: ') + pr.name + '!', 'good');
  if (pr.exType) setTimeout(() => toast(ITEMS[pr.outType].n + ' = ' + ITEMS[pr.inType].n.toLowerCase() + ' + ' + ITEMS[pr.exType].n.toLowerCase() + L('. Вези ') + ITEMS[pr.exType].n.toLowerCase() + L(' сюда!'), 'good'), 1800);
}
function unlockChain(i) {
  S.ch[i].unlocked = true;
  W.trees.forEach(t => { if (t.ch === i) { t.falling = true; t.fallDelay = t.delay * 0.8; } });
  FX.shake = 10;
  Sfx.play('unlock');
  const c = CHAINS[i];
  banner(L('Новый район!'), c.name);
  const f = W.fields[i];
  fxConfetti(f.cx, f.cy, 40);
  if (typeof camFly === 'function' && running) camFly(f.cx, f.cy);   /* show the new district */
  setTimeout(() => { for (let k = 0; k < 3; k++) setTimeout(() => fxConfetti(f.cx + rnd(-120, 120), f.cy + rnd(-80, 80), 30), k * 350); }, 900);
}

function obstacleRects() {
  const r = [W.market.fp];
  for (let i = 0; i < CHAINS.length; i++) {
    for (let k = 0; k < 2; k++) if (S.ch[i].procs[k].built) r.push(W.procs[i][k].fp);
    if (CHAINS[i].cover && !S.ch[i].unlocked) r.push(CHAINS[i].cover);
  }
  return r;
}
function collideCircle(a, rad, rects) {
  for (const r of rects) {
    const cx = clamp(a.x, r.x0, r.x1), cy = clamp(a.y, r.y0, r.y1);
    const dx = a.x - cx, dy = a.y - cy, d2 = dx * dx + dy * dy;
    if (d2 < rad * rad) {
      if (d2 > 1e-6) { const d = Math.sqrt(d2); a.x = cx + dx / d * rad; a.y = cy + dy / d * rad; }
      else {
        const l = a.x - r.x0, rr = r.x1 - a.x, t = a.y - r.y0, b = r.y1 - a.y, m = Math.min(l, rr, t, b);
        if (m === l) a.x = r.x0 - rad; else if (m === rr) a.x = r.x1 + rad; else if (m === t) a.y = r.y0 - rad; else a.y = r.y1 + rad;
      }
    }
  }
}
