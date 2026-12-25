/* ===== 07 dog: the farm dog =====
   A puppy moves in a few minutes after the mill is built. He trots after the player, sits down when nothing happens, and earns his keep:
   he runs at crows and foxes and holds them up (chasing them off stays the player's job), and every few minutes he smells
   something buried and leads the way. Dig it up for coins, or for a golden find that is still missing from the book.
   A tap pets him. Nothing here is saved except S.dogMet and the lifetime counters. */
const DOG = { on: false, isDog: true, x: 0, y: 0, vx: 0, vy: 0, face: 1, walk: 0, st: 'sit', still: 0, bark: 0, happy: 0, petCd: 0, rt: null };
const TREAS = { on: false, x: 0, y: 0, left: 0, dig: 0, t: 90 };
const DIG_TIME = 1, TREAS_LIFE = 75, DOG_HOLD = 9;
const dogHome = () => (S.ch[0].procs[0].built && played(275)) || S.prestiges > 0 || S.dogMet;
function dogReset() { DOG.on = false; DOG.rt = null; DOG.bark = DOG.happy = DOG.petCd = 0; TREAS.on = false; TREAS.t = 90; TREAS.dig = 0; }
function dogArrive() {
  Object.assign(DOG, { on: true, x: P.x - 60, y: P.y + 14, vx: 0, vy: 0, st: 'sit', still: 0, rt: null });
  collideCircle(DOG, 9, OBST);
  if (S.dogMet) return;
  S.dogMet = 1; DOG.happy = 3; fxPoof(DOG.x, DOG.y, 8); Sfx.play('bark');
  setTimeout(() => { if (running) { toast('🐶 ' + L('На ферме новый друг: пёс Бублик! Погладь его'), 'bonus'); } }, 2600);
}
function dogPet() {
  DOG.happy = 2.5; Sfx.play('bark'); buzz('ok');
  for (let i = 0; i < 4; i++) part(DOG.x + rnd(-12, 12), DOG.y - 26, { vx: rnd(-10, 10), vy: rnd(-46, -24), life: rnd(0.7, 1.1), size: rnd(4, 6), color: '#ff5b7a', kind: 'heart' });
  if (DOG.petCd <= 0) { DOG.petCd = 60; rushAdd(0.1); lifeAdd('pet', 1); }
}
/* where to bury it: any free patch of meadow a short run away */
function treasSpawn() {
  for (let n = 0; n < 40; n++) {
    const d = W.decor[rndi(0, W.decor.length - 1)]; if (!d) return false;
    const r = Math.hypot(d.x - P.x, d.y - P.y);
    if (r < 220 || r > 640 || Math.abs(d.x) > WORLD.x1 - 60 || Math.abs(d.y) > WORLD.y1 - 60) continue;
    if (nearPads(d.x, d.y) || insideRects(d.x, d.y, OBST, 30)) continue;
    Object.assign(TREAS, { on: true, x: d.x, y: d.y, left: TREAS_LIFE, dig: 0 });
    toast('🐾 ' + L('Бублик учуял клад! Беги за ним и копай'), 'bonus'); Sfx.play('bark'); DOG.bark = 1.2;
    return true;
  }
  return false;
}
function treasTake() {
  TREAS.on = false; TREAS.t = rnd(150, 230) * (hasDeco('kennel') ? 0.7 : 1);
  lifeAdd('dig', 1); rushAdd(0.2); DOG.happy = 3; Sfx.play('unlock'); buzz('ok'); FX.shake = 4;
  for (let i = 0; i < 14; i++) part(TREAS.x, TREAS.y, { vx: rnd(-90, 90), vy: rnd(-190, -70), g: 480, life: rnd(0.6, 1), size: rnd(2, 4.5), color: i % 3 ? '#8a5a2b' : '#ffd23f', gy: TREAS.y + rnd(0, 10), bn: 0.35 });
  const miss = ALB_ITEMS.filter(t => {
    if (albHas(t)) return false;
    const k = ITEM_CHAIN[t], c = S.ch[k.ch]; return c.unlocked && (k.st === 0 || c.procs[k.st - 1].built);
  });
  if (miss.length && Math.random() < 0.35) { goldFind(miss[rndi(0, miss.length - 1)]); return; }
  const v = Math.round(Math.max(60 + 25 * (S.lv || 1), inc.rate * 30));
  giftMoney(v); coinsToHud(9, TREAS.x, TREAS.y - 10);
  ftext(TREAS.x, TREAS.y - 40, '+$' + fmt(v), { color: '#ffe066', size: 22, life: 1.6 });
  toast('💰 ' + L('Клад! ') + '+$' + fmt(v), 'bonus');
}
function updateTreasure(dt) {
  if (!TREAS.on) {
    if (!known(1)) return;
    TREAS.t -= dt;
    if (TREAS.t <= 0 && paceAsk('dig')) TREAS.t = treasSpawn() ? 0 : 10;
    return;
  }
  TREAS.left -= dt;
  if (TREAS.left <= 0) { TREAS.on = false; TREAS.t = rnd(120, 180); return; }
  if (Math.hypot(P.x - TREAS.x, P.y - TREAS.y) < 40) {
    TREAS.dig += dt;
    if (Math.random() < dt * 22) part(TREAS.x + rnd(-8, 8), TREAS.y, { vx: rnd(-60, 60), vy: rnd(-130, -50), g: 420, life: 0.6, size: rnd(2, 4), color: '#8a5a2b', gy: TREAS.y + 5, bn: 0.3 });
    if (TREAS.dig >= DIG_TIME) treasTake();
  } else TREAS.dig = Math.max(0, TREAS.dig - dt);
}
function updateDog(dt) {
  if (!dogHome()) return;
  if (!DOG.on) dogArrive();
  if (MINI.open) return;
  updateTreasure(dt);
  DOG.bark = Math.max(0, DOG.bark - dt); DOG.happy = Math.max(0, DOG.happy - dt); DOG.petCd = Math.max(0, DOG.petCd - dt);
  const dp = Math.hypot(P.x - DOG.x, P.y - DOG.y);
  if (dp > 1100 && !TREAS.on) { DOG.x = P.x - 50; DOG.y = P.y + 10; collideCircle(DOG, 9, OBST); fxPoof(DOG.x, DOG.y, 6); return; }
  let tx, ty, stop = 10, sp = Math.max(190, pSpeed() * 1.12), job = '';
  const pt = pestTarget();
  if (pt && Math.hypot(pt.x - DOG.x, pt.y - DOG.y) < 700) { tx = pt.x + (DOG.x < pt.x ? -34 : 34); ty = pt.y + 4; job = 'guard'; }
  else if (TREAS.on) { tx = TREAS.x - 26; ty = TREAS.y + 2; job = 'dig'; }
  else { const s = P.face || 1; tx = P.x - s * 44; ty = P.y + 12; stop = DOG.st === 'sit' ? 74 : 16; if (dp < 130) sp = Math.min(sp, 150 + dp); }
  const d = Math.hypot(tx - DOG.x, ty - DOG.y);
  if (d > stop) {
    walkTo(DOG, tx, ty, sp, dt); collideCircle(DOG, 8, OBST);
    DOG.st = 'run'; DOG.still = 0;
  } else {
    DOG.vx = DOG.vy = 0; DOG.still += dt;
    DOG.st = job === 'dig' ? 'dig' : job === 'guard' ? 'guard' : 'sit';
    if (job === 'guard') { DOG.face = pt.x > DOG.x ? 1 : -1; if (DOG.bark <= 0) { DOG.bark = 1.3; Sfx.play('bark'); } }
    else if (job === 'dig') { DOG.face = 1; if (Math.random() < dt * 9) part(DOG.x + 14, DOG.y, { vx: rnd(-90, -30), vy: rnd(-90, -40), g: 420, life: 0.5, size: rnd(1.5, 3), color: '#8a5a2b', gy: DOG.y + 5, bn: 0.3 }); if (DOG.bark <= 0) { DOG.bark = 4; if (dp < 500) Sfx.play('bark'); } }
    else if (dp > 4) DOG.face = P.x > DOG.x ? 1 : -1;
  }
}
/* pests near a barking dog hesitate, for a while: crows peck at half speed, the fox waits up to DOG_HOLD seconds */
const dogNear = (x, y) => DOG.on && DOG.st === 'guard' && Math.hypot(DOG.x - x, DOG.y - y) < 110;

function drawTreasure(c, t) {
  const x = TREAS.x, y = TREAS.y, p = TREAS.dig / DIG_TIME;
  ell(c, x, y + 3, 19, 8, '#6f4520'); ell(c, x, y, 17, 7.5, '#94622f'); ell(c, x - 4, y - 2, 8, 3, '#b07a41');
  c.strokeStyle = '#d9382c'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 7, y - 5); c.lineTo(x + 7, y + 3); c.moveTo(x + 7, y - 5); c.lineTo(x - 7, y + 3); c.stroke();
  star(c, x + 11, y - 12, 5 + Math.sin(t * 5) * 2, t); c.fillStyle = '#fff3b0'; c.fill();
  if (p > 0) { c.strokeStyle = 'rgba(20,32,24,.5)'; c.lineWidth = 6; c.beginPath(); c.arc(x, y - 34, 11, 0, TAU); c.stroke(); c.strokeStyle = '#ffd23f'; c.lineWidth = 4; c.beginPath(); c.arc(x, y - 34, 11, -Math.PI / 2, -Math.PI / 2 + TAU * p); c.stroke(); }
}
function drawDog(c, o, t) {
  const run = o.st === 'run', sit = o.st === 'sit', dig = o.st === 'dig', w = o.walk * 8, up = run ? Math.abs(Math.sin(w)) * 3 : 0;
  const A = '#c98242', B = '#f7e3c4', D = '#8a5226';
  ell(c, o.x, o.y + 1, 14, 4.5, 'rgba(18,48,14,.2)');
  c.save(); c.translate(o.x, o.y - up); c.scale(o.face, 1); c.lineCap = 'round';
  /* tail: wags faster when happy */
  const wag = Math.sin(t * (o.happy > 0 ? 24 : 9)) * (o.happy > 0 ? 6 : 3), bx = sit ? -8 : -10, by = sit ? -5 : -12;
  c.strokeStyle = A; c.lineWidth = 4; c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo(bx - 7, by - 3, bx - 6 + wag * 0.5, by - 11 + Math.abs(wag) * 0.3); c.stroke();
  /* legs */
  c.strokeStyle = B; c.lineWidth = 3.6;
  const l = run ? Math.sin(w) * 5 : dig ? Math.sin(t * 22) * 3 : 0;
  c.beginPath();
  if (sit) { c.moveTo(5, -8); c.lineTo(6, -1); c.moveTo(1, -7); c.lineTo(2, -1); c.moveTo(-6, -2); c.lineTo(-1, -1); }
  else { c.moveTo(-7, -7); c.lineTo(-7 - l, -1); c.moveTo(-4, -7); c.lineTo(-4 + l, -1); c.moveTo(6, -7); c.lineTo(6 + l, -1); c.moveTo(9, -7); c.lineTo(9 - l, -1); }
  c.stroke();
  /* body */
  if (sit) { c.save(); c.translate(-1, -9); c.rotate(-0.75); ell(c, 0, 0, 10.5, 7, A); ell(c, 4, 2, 6, 4, B); c.restore(); }
  else { ell(c, 0, -10, 12, 6.6, A); ell(c, 3, -7.5, 8, 3.4, B); }
  /* head */
  const hx = sit ? 7 : 12, hy = (sit ? -23 : dig ? -10 + Math.sin(t * 11) * 2 : -18) - (o.bark > 0.9 ? 2 : 0);
  c.fillStyle = '#e0413a'; rr(c, hx - 7, hy + 5, 11, 3.4, 1.7); c.fill(); circ(c, hx - 1, hy + 9.4, 1.9, '#ffd23f');
  circ(c, hx, hy, 8, A); ell(c, hx + 5, hy + 2.6, 5.6, 4, B);
  ell(c, hx - 5.5, hy + 0.5, 3.2, 6.6, D);
  circ(c, hx + 9.6, hy + 0.8, 1.9, '#2b1b0e');
  if (o.happy > 0) { c.strokeStyle = '#2b1b0e'; c.lineWidth = 1.4; c.beginPath(); c.arc(hx + 2.6, hy - 1.4, 1.9, Math.PI, 0); c.stroke(); } else { circ(c, hx + 2.6, hy - 1.8, 1.5, '#2b1b0e'); circ(c, hx + 3.1, hy - 2.3, 0.5, '#fff'); }
  if (o.bark > 0.9) ell(c, hx + 7, hy + 6.4, 3, 2.4, '#8a2f2f'); else if (o.happy > 0 || run) { c.fillStyle = '#ff7f8f'; rr(c, hx + 4, hy + 5, 3.2, 5.2, 1.6); c.fill(); }
  c.restore();
}
