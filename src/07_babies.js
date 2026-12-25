/* ===== 07 babies: chicks, calves, lambs, piglets and foals =====
   Now and then a baby is born in an open animal pen (one at a time in each; fish keep to themselves). It trots after its
   mother and every minute or so wants something: milk, a brush or a cuddle. The player stands by it for a second to give it.
   After BABY_CARES of them it is grown: coins, and the pen works 2 % faster for good, for up to BABY_MAX raised there.
   Nothing bad happens to one that has to wait: it just stays small. Workers never look after babies.
   S.baby: { ch: { n: name, c: cares, w: seconds until it wants something } }, S.raised: { ch: count }. Kept on a new farm. */
const BABY_CARES = 4, BABY_MAX = 10, BABY_BONUS = 0.02, BABY_NEAR = 48, BABY_TIME = 1;
const BABY_NAMES = [L('Пушок'), L('Кнопка'), L('Ириска'), L('Орешек'), L('Плюша'), L('Зефирка'), L('Пончик'), L('Карамелька'), L('Веснушка'), L('Топтыжка'), L('Крошка'), L('Булочка'), L('Клёпа'), L('Соня'), L('Черничка'), L('Персик')];
const BABY_WANT = ['milk', 'brush', 'hug', 'milk'];
const BABY = { t: 60, live: {} };   /* live: where each baby is; only the care it got is saved */
const babyPen = i => CHAINS[i].animal && CHAINS[i].animal !== 'fish' && S.ch[i].unlocked;
const raised = ch => (S && S.raised && S.raised[ch]) | 0;
const herdMult = ch => 1 + BABY_BONUS * Math.min(BABY_MAX, raised(ch));
const babyName = b => BABY_NAMES[(b.n | 0) % BABY_NAMES.length];
const babyWants = b => !!b && b.w <= 0;
function babyReset() { BABY.t = 60; BABY.live = {}; }
function babyLive(ch) {
  let a = BABY.live[ch];
  if (!a) { const f = W.fields[ch]; a = BABY.live[ch] = { x: f.cx, y: f.cy, vx: 0, vy: 0, face: 1, wk: 0, ox: 20, oy: 14, t: 0, k: 0, hop: 0, joy: 0, wait: 0, mom: null }; const m = f.tiles.find(t => t.active); if (m) { a.x = m.x + 18; a.y = m.y + 10; } }
  return a;
}
function babyBorn(ch) {
  if (ch === undefined) {
    const c = []; for (let i = 0; i < CHAINS.length; i++) if (babyPen(i) && !S.baby[i]) c.push(i);
    if (!c.length) return false;
    c.sort((a, b) => raised(a) - raised(b)); ch = Math.random() < 0.6 ? c[0] : c[rndi(0, c.length - 1)];   /* pens with few raised ones come first */
  }
  const b = S.baby[ch] = { n: rndi(0, BABY_NAMES.length - 1), c: 0, w: 6 };
  delete BABY.live[ch]; const a = babyLive(ch); a.joy = 2;
  fxPoof(a.x, a.y, 8); babyHearts(a, 5); Sfx.play('goal');
  toast('🍼 ' + CHAINS[ch].name + ': ' + L('родился малыш ') + babyName(b) + '!', 'bonus');
  return true;
}
function babyHearts(a, n) { for (let i = 0; i < n; i++) part(a.x + rnd(-12, 12), a.y - 22, { vx: rnd(-14, 14), vy: rnd(-52, -26), life: rnd(0.7, 1.2), size: rnd(4, 6.5), color: '#ff5b7a', kind: 'heart' }); }
function babyCare(ch) {
  const b = S.baby[ch], a = babyLive(ch); if (!b) return;
  b.c++; b.w = rnd(50, 80); a.k = 0; a.joy = 3; a.hop = 1; a.wait = 0;
  babyHearts(a, 7); Sfx.play('pop'); buzz('ok'); addXP(4, true); rushAdd(0.06);
  if (b.c < BABY_CARES) { ftext(a.x, a.y - 46, babyName(b) + ' ' + '♥'.repeat(b.c) + '♡'.repeat(BABY_CARES - b.c), { color: '#ffd0dc', size: 16, life: 1.5 }); return; }
  /* grown up */
  delete S.baby[ch]; delete BABY.live[ch];
  S.raised[ch] = raised(ch) + 1; lifeAdd('baby', 1);
  const v = Math.round(Math.max(60 + 20 * (S.lv || 1), inc.rate * 30));
  giftMoney(v); coinsToHud(9, a.x, a.y - 20); fxConfetti(a.x, a.y - 30, 36); Sfx.play('unlock');
  banner(babyName(b) + ' ' + L('вырастает!'), '+$' + fmt(v) + (raised(ch) <= BABY_MAX ? ' · ' + CHAINS[ch].name + ' +2% ' + L('навсегда') : ''), '');
  saveGame();
}
function updateBabies(dt) {
  if (MINI.open || !S.baby) return;
  let any = false;
  for (let ch = 0; ch < CHAINS.length; ch++) {
    if (!babyPen(ch)) continue;
    any = true;
    const b = S.baby[ch]; if (b) stepBaby(ch, b, dt);
  }
  if (!any) return;
  BABY.t -= dt;
  if (BABY.t <= 0) BABY.t = babyBorn() ? rnd(150, 240) : 30;
}
function stepBaby(ch, b, dt) {
  const f = W.fields[ch], a = babyLive(ch), box = penBox(f), dp = Math.hypot(P.x - a.x, P.y - a.y);
  a.hop = Math.max(0, a.hop - dt * 1.6); a.joy = Math.max(0, a.joy - dt);
  if (b.w > 0) { b.w -= dt; if (b.w <= 0) { b.w = 0; a.wait = 0; } }
  const want = babyWants(b);
  if (want) {
    a.wait += dt;
    if (dp < BABY_NEAR) { a.k += dt / BABY_TIME; if (a.k >= 1) { babyCare(ch); return; } } else a.k = Math.max(0, a.k - dt);
  }
  /* where to: the player who brings something, or a spot beside its mother */
  let tx, ty, sp = 34, stop = 6;
  if (want && dp < 170) { const sd = P.x + 34 > box.x1 - 8 ? -1 : P.x - 34 < box.x0 + 8 ? 1 : a.x >= P.x ? 1 : -1; tx = P.x + sd * 32; ty = P.y + 5; sp = 74; stop = 5; }   /* beside the player, never hidden behind him */
  else {
    if (!a.mom || !a.mom.active) a.mom = f.tiles.find(t => t.active) || null;
    a.t -= dt; if (a.t <= 0) { a.t = rnd(1.5, 5); a.ox = rnd(-34, 34); a.oy = rnd(8, 24); if (Math.random() < 0.3) a.hop = 1; }
    tx = (a.mom ? a.mom.x : f.cx) + a.ox; ty = (a.mom ? a.mom.y : f.cy) + a.oy;
    if (Math.hypot(tx - a.x, ty - a.y) > 70) sp = 58;
  }
  tx = clamp(tx, box.x0 + 8, box.x1 - 8); ty = clamp(ty, box.y0 + 22, box.y1 - 2);   /* clear of the fence and the trough */
  const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy), v = d > stop ? sp * Math.min(1, d / 24) : 0, q = Math.min(1, dt * 6);
  a.vx += ((d > 0.1 ? dx / d * v : 0) - a.vx) * q; a.vy += ((d > 0.1 ? dy / d * v : 0) - a.vy) * q;
  a.x = clamp(a.x + a.vx * dt, box.x0 + 4, box.x1 - 4); a.y = clamp(a.y + a.vy * dt, box.y0 + 18, box.y1);
  const s = Math.hypot(a.vx, a.vy); a.moving = s > 5; a.wk += dt * s * 0.32;
  if (Math.abs(a.vx) > 4) a.face = a.vx > 0 ? 1 : -1; else if (want && dp < 90) a.face = P.x > a.x ? 1 : -1;
}
/* the arrow: only for one that has just started to want something, and not across the whole map */
function babyTarget() {
  if (!S.baby) return null;
  let best = null, bd = 800;
  for (const k in S.baby) { if (!babyPen(k) || !babyWants(S.baby[k])) continue; const a = babyLive(k); if (a.wait > 30) continue; const d = Math.hypot(a.x - P.x, a.y - P.y); if (d < bd) { bd = d; best = a; } }
  return best;
}
function babyTap(wx, wy) {
  for (const k in S.baby || {}) { if (!babyPen(k)) continue; const a = babyLive(k); if (Math.hypot(wx - a.x, wy - a.y + 10) < 24) { a.hop = 1; a.joy = 2; babyHearts(a, 2); Sfx.play('pop'); ftext(a.x, a.y - 44, babyName(S.baby[k]), { color: '#ffd0dc', size: 16, life: 1.2 }); return true; } }
  return false;
}

/* ---------- drawing ---------- */
const BABY_LOOK = {
  hen:   { b: '#ffd84a', d: '#f0b51e', leg: '#f08a24', chick: true },
  cow:   { b: '#fdfaf4', d: '#4a3a34', leg: '#e9e0d6', nose: '#f6b7b0', spots: true, ear: '#4a3a34' },
  sheep: { b: '#fffdf6', d: '#e8e2d2', leg: '#5a4a44', head: '#6b5850', ear: '#5a4a44', wool: true },
  pig:   { b: '#ffc0cb', d: '#ee98a8', leg: '#ee98a8', nose: '#f28ba0', ear: '#ee98a8', curl: true },
  horse: { b: '#c98a52', d: '#7a4a26', leg: '#a86f3e', nose: '#e8c39c', ear: '#a86f3e', mane: true, tall: 4 },
};
function drawBaby(c, kind, a, b, t) {
  const L0 = BABY_LOOK[kind], z = (0.64 + 0.07 * b.c), hop = Math.sin(a.hop * Math.PI) * 9, sw = a.moving ? Math.sin(a.wk * 2.2) * 2.6 : 0, up = L0.tall || 0;
  ell(c, a.x, a.y + 1, 11 * z, 3.6 * z, 'rgba(18,48,14,.2)');
  c.save(); c.translate(a.x, a.y - hop - (a.moving ? Math.abs(Math.sin(a.wk * 2.2)) * 1.6 : 0)); c.scale(a.face * z, z); c.lineCap = 'round';
  const eye = (x, y) => { if (a.joy > 0) { c.strokeStyle = '#2b1b0e'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y + 0.6, 2, Math.PI, 0); c.stroke(); } else { circ(c, x, y, 2.1, '#2b1b0e'); circ(c, x + 0.7, y - 0.8, 0.8, '#fff'); } };
  if (L0.chick) {
    c.strokeStyle = L0.leg; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-3, -4); c.lineTo(-3 + sw, 0); c.moveTo(3, -4); c.lineTo(3 - sw, 0); c.stroke();
    ell(c, -1, -9, 10, 8, L0.b); circ(c, 5, -17, 7, L0.b);
    const fl = a.joy > 0 || a.hop > 0 ? Math.sin(t * 26) * 4 : 0; ell(c, -4, -10 - Math.abs(fl) * 0.4, 5.4, 3.6 + fl * 0.4, L0.d);
    c.strokeStyle = L0.d; c.lineWidth = 1.6; c.beginPath(); c.moveTo(4, -23); c.lineTo(2, -27); c.moveTo(5, -23.5); c.lineTo(6, -27.5); c.stroke();
    c.fillStyle = '#f08a24'; c.beginPath(); c.moveTo(11, -18.5); c.lineTo(16, -16.4); c.lineTo(11, -14.4); c.closePath(); c.fill();
    circ(c, 4.5, -13.8, 1.7, 'rgba(255,120,90,.55)'); eye(7.6, -18.4);
  } else {
    c.strokeStyle = L0.leg; c.lineWidth = 3.6; c.beginPath();
    for (const [x, s] of [[-7, 1], [-3.5, -1], [4, 1], [7, -1]]) { c.moveTo(x, -8 - up); c.lineTo(x + sw * s, -1); } c.stroke();
    const wag = Math.sin(t * (a.joy > 0 ? 20 : 5)) * 2;
    c.strokeStyle = L0.d; c.lineWidth = L0.mane ? 4 : 2.2; c.beginPath(); if (L0.curl) c.arc(-12.5, -14 + wag * 0.3, 2.6, 0, 5); else { c.moveTo(-10, -13 - up); c.quadraticCurveTo(-15, -12 - up, -14 + wag, -5 - up); } c.stroke();
    ell(c, -1, -11 - up, 11, 7, L0.b);
    if (L0.wool) for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; circ(c, -1 + Math.cos(q) * 8.6, -11.5 + Math.sin(q) * 5, 4, i % 2 ? L0.b : '#f6f0e2'); }
    if (L0.spots) { ell(c, -5, -13, 4, 3, L0.d); ell(c, 2.5, -8.6, 2.8, 2, L0.d); }
    const hx = 10, hy = -21 - up, hc = L0.head || L0.b;
    if (L0.mane) { c.strokeStyle = L0.b; c.lineWidth = 7; c.beginPath(); c.moveTo(6, -13 - up); c.lineTo(9, -20 - up); c.stroke(); }
    c.fillStyle = L0.ear; c.beginPath(); c.ellipse(hx - 6.5, hy - 3 - (L0.mane ? 4 : 0), L0.mane ? 2.4 : 4.6, L0.mane ? 4.6 : 2.6, L0.mane ? -0.3 : 0.5, 0, TAU); c.fill();
    circ(c, hx, hy, 8, hc);
    if (L0.spots) ell(c, hx - 2.4, hy - 3.6, 4.2, 3.6, L0.d);
    if (L0.wool) { circ(c, hx - 2, hy - 7, 4, L0.b); circ(c, hx + 2.6, hy - 7.4, 3.4, L0.b); }
    if (L0.mane) { c.strokeStyle = L0.d; c.lineWidth = 3.4; c.beginPath(); c.moveTo(hx + 1, hy - 8); c.quadraticCurveTo(hx - 8, hy - 5, hx - 7, hy + 6); c.stroke(); }
    if (L0.nose) { ell(c, hx + 5.4, hy + 2.6, 4.6, 3.6, L0.nose); circ(c, hx + 4.6, hy + 2.4, 0.8, 'rgba(90,40,40,.7)'); circ(c, hx + 7.2, hy + 2.4, 0.8, 'rgba(90,40,40,.7)'); } else ell(c, hx + 6, hy + 2, 2.4, 1.7, '#3a2c28');
    if (L0.head) { circ(c, hx + 2.6, hy - 1.4, 3, '#fff'); eye(hx + 3, hy - 1.4); } else eye(hx + 2.6, hy - 1.6);
    circ(c, hx - 0.6, hy + 3.4, 1.7, 'rgba(255,110,120,.4)');
  }
  c.restore();
  if (babyWants(b)) drawBabyWish(c, a, b, t, 28 + up);
}
function drawBabyWish(c, a, b, t, h) {
  const x = a.x + 2, y = a.y - h - 22 + Math.sin(t * 4) * 2, w = BABY_WANT[b.c % BABY_WANT.length];
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x - 5, y + 12); c.lineTo(x, y + 20); c.lineTo(x + 5, y + 12); c.fill(); circ(c, x, y, 14.5, '#fff'); c.strokeStyle = '#ff8fa8'; c.lineWidth = 2.2; c.stroke();
  if (a.k > 0) { c.strokeStyle = '#ff4f78'; c.lineWidth = 4.4; c.beginPath(); c.arc(x, y, 14.5, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, a.k)); c.stroke(); }
  if (w === 'milk') { rr(c, x - 4.6, y - 3.6, 9.2, 12.6, 3); c.fillStyle = '#d9efff'; c.fill(); rr(c, x - 4.6, y + 1, 9.2, 8, 3); c.fillStyle = '#ffffff'; c.fill(); c.strokeStyle = '#6fa8d6'; c.lineWidth = 1.3; rr(c, x - 4.6, y - 3.6, 9.2, 12.6, 3); c.stroke(); c.fillStyle = '#ffb35c'; rr(c, x - 3.6, y - 6.6, 7.2, 3.4, 1); c.fill(); circ(c, x, y - 8, 2, '#ff8f6b'); }
  else if (w === 'brush') { rr(c, x - 8, y - 5, 16, 5.4, 2.4); c.fillStyle = '#b8743a'; c.fill(); c.strokeStyle = '#f0c24a'; c.lineWidth = 1.7; c.beginPath(); for (let i = -3; i <= 3; i++) { c.moveTo(x + i * 2.2, y + 1); c.lineTo(x + i * 2.2, y + 6.5); } c.stroke(); }
  else { c.fillStyle = '#ff4f78'; c.beginPath(); c.moveTo(x, y + 8); c.bezierCurveTo(x - 14, y - 1, x - 6, y - 11, x, y - 4); c.bezierCurveTo(x + 6, y - 11, x + 14, y - 1, x, y + 8); c.fill(); }
}
/* above the pen: how many were raised here */
function drawHerdSigns(c) {
  for (let i = 0; i < CHAINS.length; i++) {
    if (!raised(i) || !babyPen(i)) continue;
    const f = W.fields[i], x = f.cx + 68, y = f.y0 - 22; if (!inView(x, y, 60)) continue;
    rr(c, x - 25, y - 8, 50, 16, 8); c.fillStyle = 'rgba(20,32,24,.72)'; c.fill();
    c.fillStyle = '#ff6f8e'; c.beginPath(); c.moveTo(x - 15, y + 5); c.bezierCurveTo(x - 24, y - 1, x - 19, y - 7, x - 15, y - 2.6); c.bezierCurveTo(x - 11, y - 7, x - 6, y - 1, x - 15, y + 5); c.fill();
    txt(c, Math.min(BABY_MAX, raised(i)) + '/' + BABY_MAX, x + 7, y + 0.5, 10.5, '#fff', null);
  }
}
