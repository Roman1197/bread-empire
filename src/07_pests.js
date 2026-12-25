/* ===== 07 pests: crows by day, a fox at night =====
   Crows land on a ripe crop field and peck the crop away, one plant every few seconds. A fox comes out at night and
   creeps toward an animal pen to carry off what the animals made. Neither one ever leaves on its own early: the
   player runs over to chase it off (workers do not), and gets a small reward for it. Both wait while a mini-game is
   open, and neither appears before the second district opens, so the first minutes stay calm.
   Fixed small pools, no per-frame allocation. */
const CROW_N = 3, CROW_PECK = 4.5, CROW_EAT = 4, SCARE_R = 90, FOX_STEAL = 3;
const PEST = {
  crows: [0, 1, 2].map(() => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, st: 'in', f: null, t: null, peck: 0, ph: 0, face: 1 })),
  flock: { on: false, eaten: 0, paid: false, f: null, landed: false },
  fox: { on: false, x: 0, y: 0, vx: 0, st: 'sneak', f: null, t: 0, face: 1, ph: 0, gone: 0 },
  crowT: 70, foxT: -1, foxNight: false, scared: 0,
};
const pestsOn = () => !!(S && S.ch[1] && S.ch[1].unlocked);
function pestsReset() {
  for (const c of PEST.crows) c.on = false;
  PEST.flock.on = false; PEST.fox.on = false; PEST.crowT = 70; PEST.foxT = -1; PEST.foxNight = false;
}
const pestReward = k => Math.round(Math.max(15 + 6 * (S.lv || 1), inc.rate * k));
function pestPay(x, y, k, msg) {
  const v = pestReward(k);
  giftMoney(v); coinsToHud(6, x, y); ftext(x, y - 30, '+' + fmt(v), { color: '#ffd23f', size: 17 });
  S.stats.scared = (S.stats.scared | 0) + 1; lifeAdd('guard', 1); rushAdd(0.15); PEST.scared++;
  toast(msg, 'good'); buzz('ok');
}

/* ---------- crows ---------- */
function ripeIn(f, x, y) {   /* the ripe plant nearest to (x, y) that no other crow has picked */
  let best = null, bd = 1e12;
  for (const t of f.tiles) {
    if (!t.active || t.g < 1 || PEST.crows.some(c => c.on && c.t === t)) continue;
    const d = (t.x - x) * (t.x - x) + (t.y - y) * (t.y - y);
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}
function spawnCrows(fi) {
  const cand = fi !== undefined ? [W.fields[fi]] : W.fields.filter(f => !f.c.animal && S.ch[f.ch].unlocked && f.tiles.filter(t => t.active && t.g >= 1).length >= 3 &&
    Math.hypot(f.cx - P.x, f.cy - P.y) > 220);
  const f = cand[Math.floor(Math.random() * cand.length)];
  if (!f || PEST.flock.on) return false;
  const n = 2 + (Math.random() < 0.4 ? 1 : 0), a = rnd(TAU);
  Object.assign(PEST.flock, { on: true, eaten: 0, paid: false, f, landed: false });
  for (let i = 0; i < CROW_N; i++) {
    const c = PEST.crows[i];
    c.on = i < n; if (!c.on) continue;
    c.x = f.cx + Math.cos(a) * 520 + rnd(-40, 40); c.y = f.cy + Math.sin(a) * 360 + rnd(-40, 40); c.z = 120;
    c.st = 'in'; c.f = f; c.t = null; c.peck = 0; c.ph = rnd(TAU); c.vx = c.vy = 0;
  }
  Sfx.play('caw');
  return true;
}
function crowsLeave() {
  const fl = PEST.flock;
  for (const c of PEST.crows) if (c.on && c.st !== 'off') {
    const a = Math.atan2(c.y - P.y, c.x - P.x) + rnd(-0.4, 0.4);
    c.st = 'off'; c.vx = Math.cos(a) * 260; c.vy = Math.sin(a) * 200; c.t = null;
  }
  fl.on = false;
}
function updateCrows(dt) {
  const fl = PEST.flock;
  if (!fl.on && WX.type !== 'storm') {
    PEST.crowT -= dt * (SKY.gold > 0.2 ? 1.6 : SKY.night > 0.3 ? 0 : 1);   /* busiest at the golden hour, asleep at night */
    if (PEST.crowT <= 0 && paceAsk('crow')) { PEST.crowT = rnd(60, 100); spawnCrows(); }
  }
  let alive = 0;
  for (const c of PEST.crows) {
    if (!c.on) continue;
    alive++; c.ph += dt;
    if (c.st === 'off') {
      c.x += c.vx * dt; c.y += c.vy * dt; c.z += 90 * dt; c.face = c.vx > 0 ? 1 : -1;
      if (c.z > 260) c.on = false;
      continue;
    }
    /* the player comes close: the whole flock takes off */
    if (Math.hypot(c.x - P.x, c.y - P.y) < SCARE_R && c.z < 60) {
      if (!fl.paid && fl.landed) { fl.paid = true; pestPay(c.x, c.y, 6, L('Вороны улетели!')); }
      Sfx.play('caw'); crowsLeave();
      for (let i = 0; i < 6; i++) part(c.x, c.y - 8, { vx: rnd(-70, 70), vy: rnd(-90, -20), g: 120, life: rnd(0.5, 0.9), size: rnd(1.8, 3), color: '#2b2730' });
      continue;
    }
    if (!c.t || c.t.g < 1) { c.t = ripeIn(c.f, c.x, c.y); c.peck = 0; if (!c.t) { if (!PEST.crows.some(o => o.on && o.t)) crowsLeave(); continue; } }
    const tx = c.t.x + 7, ty = c.t.y + 4, d = Math.hypot(tx - c.x, ty - c.y);
    if (d > 3) {   /* fly (or hop) to the plant */
      const sp = c.z > 1 ? 190 : 60, m = Math.min(1, d / (sp * dt));
      c.x += (tx - c.x) / d * sp * dt * m; c.y += (ty - c.y) / d * sp * dt * m;
      if (Math.abs(tx - c.x) > 1) c.face = tx > c.x ? 1 : -1;
      c.z = Math.max(0, Math.min(c.z, d * 0.35));
      c.st = c.z > 1 ? 'in' : 'hop';
    } else {
      c.z = 0; c.st = 'peck'; c.peck += (dogNear(c.x, c.y) ? 0.5 : 1) * (scareNear(c.x, c.y) ? 0.5 : 1) * dt;
      if (!fl.landed) { fl.landed = true; toast(L('Вороны клюют урожай! Беги прогони их'), 'warn'); }
      if (c.peck >= CROW_PECK) {
        const t = c.t; t.g = 0; t.shake = 0.3; c.t = null; c.peck = 0; fl.eaten++;
        S.stats.pecked = (S.stats.pecked | 0) + 1;
        for (let i = 0; i < 4; i++) part(t.x, t.y - 4, { kind: 'stalk', vx: rnd(-50, 50), vy: rnd(-90, -40), g: 380, life: rnd(0.6, 0.9), size: rnd(2.5, 4), rot: rnd(TAU), vr: rnd(-12, 12), color: c.f.c.col, gy: t.y + 6, bn: 0.4 });
        if (fl.eaten >= CROW_EAT) { Sfx.play('caw'); crowsLeave(); }
      }
    }
  }
  if (!alive) fl.on = false;
}

/* ---------- fox ---------- */
function spawnFox(fi) {
  const cand = fi !== undefined ? [W.fields[fi]] : W.fields.filter(f => f.c.animal && f.c.animal !== 'fish' && S.ch[f.ch].procs[0].built);
  const f = cand[Math.floor(Math.random() * cand.length)];
  if (!f || PEST.fox.on) return false;
  const fx = PEST.fox, side = f.cx - WORLD.x0 > WORLD.x1 - f.cx ? -1 : 1;   /* it comes out of the woods on the side with room to sneak */
  Object.assign(fx, { on: true, st: 'sneak', f, t: 0, ph: 0, gone: 0, held: 0, face: -side });
  fx.x = clamp(f.cx + side * 560, WORLD.x0 + 30, WORLD.x1 - 30); fx.y = clamp(f.cy + rnd(-160, 160), WORLD.y0 + 30, WORLD.y1 - 30);
  toast(L('Лиса крадётся к загону! Догони и прогони её'), 'warn');
  Sfx.play('yip'); buzz('ok');
  return true;
}
function updateFox(dt) {
  const fx = PEST.fox;
  if (SKY.night > 0.6) {
    if (!PEST.foxNight) { PEST.foxNight = true; PEST.foxT = Math.random() < 0.85 ? rnd(6, 30) : -1; }   /* most nights, a while after dark */
    if (PEST.foxT > 0) { PEST.foxT -= dt; if (PEST.foxT <= 0) { if (paceBusy()) PEST.foxT = 1; else { PEST.foxT = -1; spawnFox(); } } }   /* the night is short: it only waits for the others to finish */
  } else if (SKY.night < 0.2) PEST.foxNight = false;
  if (!fx.on) return;
  fx.ph += dt;
  if (fx.st === 'flee') {
    fx.x += fx.vx * dt; fx.gone += dt;
    if (fx.gone > 2.6 || fx.x < WORLD.x0 - 40 || fx.x > WORLD.x1 + 40) fx.on = false;
    return;
  }
  if (Math.hypot(fx.x - P.x, fx.y - P.y) < SCARE_R + 10) {
    pestPay(fx.x, fx.y, 15, L('Лиса убежала! Животные целы'));
    Sfx.play('yip'); foxFlee(); return;
  }
  if (dogNear(fx.x, fx.y) && (fx.held || 0) < DOG_HOLD) { fx.held = (fx.held || 0) + dt; return; }   /* the dog holds it up: time to run over */
  const f = fx.f, tx = clamp(fx.x, f.x0 - 18, f.x1 + 18), ty = clamp(fx.y, f.y0 - 18, f.y1 + 18), d = Math.hypot(tx - fx.x, ty - fx.y);
  if (fx.st === 'sneak') {
    if (d > 4) { const sp = 46; fx.x += (tx - fx.x) / d * sp * dt; fx.y += (ty - fx.y) / d * sp * dt; if (Math.abs(tx - fx.x) > 1) fx.face = tx > fx.x ? 1 : -1; }
    else { fx.st = 'steal'; fx.t = 0; }
  } else if (fx.st === 'steal') {
    fx.t += dt;
    if (fx.t >= FOX_STEAL) {
      let n = 0;
      for (const t of f.tiles) if (n < 3 && t.active && t.g >= 1) { t.g = 0; t.shake = 0.4; n++; }
      S.stats.foxStole = (S.stats.foxStole | 0) + n;
      toast(n ? L('Лиса утащила добычу из загона') : L('Лиса ушла ни с чем'), n ? 'warn' : '');
      fx.st = 'gone'; foxFlee();
    }
  }
}
function foxFlee() {
  const fx = PEST.fox, dir = fx.x < P.x ? -1 : 1;
  fx.st = 'flee'; fx.vx = dir * 300; fx.face = dir; fx.gone = 0;
  for (let i = 0; i < 5; i++) part(fx.x, fx.y, { vx: rnd(-40, 40), vy: rnd(-30, -8), life: 0.5, size: rnd(3, 6), color: 'rgba(150,110,70,.45)', kind: 'smoke', grow: 10 });
}

function updatePests(dt) {
  if (!pestsOn() || MINI.open) return;
  updateCrows(dt);
  updateFox(dt);
}
/* what the player should run to first, for the arrow and the bot */
function pestTarget() {
  const fx = PEST.fox;
  if (fx.on && fx.st !== 'flee') return fx;
  if (PEST.flock.on && PEST.flock.landed) for (const c of PEST.crows) if (c.on && c.st !== 'off') return c;
  return null;
}

/* ---------- drawing ---------- */
function drawCrow(c, o, t) {
  const fly = o.z > 1 || o.st === 'off', y = o.y - o.z;
  ell(c, o.x, o.y + 1, fly ? 5 : 7, 2.2, 'rgba(0,0,0,' + (fly ? 0.1 : 0.2) + ')');
  c.save(); c.translate(o.x, y); c.scale(o.face * 1.2, 1.2);
  const flap = fly ? Math.sin(o.ph * 22) : 0, peck = o.st === 'peck' ? Math.max(0, Math.sin(o.ph * 9)) * 4 : 0;
  c.fillStyle = '#26232b';
  /* tail, body, head, beak */
  c.beginPath(); c.moveTo(-6, -6); c.lineTo(-13, -3); c.lineTo(-12, -8); c.closePath(); c.fill();
  ell(c, -1, -7, 7.5, 5, '#26232b');
  ell(c, 6, -11 + peck, 4.2, 4, '#2f2b35');
  c.fillStyle = '#e8b33a'; c.beginPath(); c.moveTo(9.5, -11.5 + peck); c.lineTo(14, -10 + peck); c.lineTo(9.5, -9 + peck); c.closePath(); c.fill();
  circ(c, 7, -12 + peck, 0.9, '#fff');
  /* wing: folded, or beating */
  c.fillStyle = '#3b3644'; c.beginPath(); c.moveTo(-5, -9); c.quadraticCurveTo(0, -9 - 12 * flap, 5, -9); c.quadraticCurveTo(0, -5, -5, -9); c.fill();
  if (!fly) { c.strokeStyle = '#e8b33a'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-1, -2.5); c.lineTo(-2, 1); c.moveTo(2, -2.5); c.lineTo(2, 1); c.stroke(); }
  c.restore();
}
function drawFox(c, o) {
  const run = o.st === 'flee' ? 3 : o.st === 'sneak' ? 1 : 0, leg = Math.sin(o.ph * (run > 1 ? 26 : 11)) * (run ? 3 : 0), low = o.st === 'sneak' ? 2 : 0;
  ell(c, o.x, o.y + 2, 21, 5, 'rgba(0,0,0,.2)');
  c.save(); c.translate(o.x, o.y); c.scale(o.face * 1.35, 1.35);
  c.strokeStyle = '#8a3c12'; c.lineWidth = 2.4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-7, -6 + low); c.lineTo(-7 + leg, 1); c.moveTo(7, -6 + low); c.lineTo(7 - leg, 1); c.stroke();
  /* bushy tail with a white tip */
  const sw = Math.sin(o.ph * 6) * 3;
  c.fillStyle = '#e0702a'; c.beginPath(); c.moveTo(-9, -9 + low); c.quadraticCurveTo(-22, -16 + sw, -27, -8 + sw); c.quadraticCurveTo(-20, -2 + sw, -9, -5 + low); c.fill();
  circ(c, -26, -8 + sw, 3.2, '#fff4e6');
  ell(c, 0, -9 + low, 11, 6, '#e8782e');
  ell(c, 1, -6.5 + low, 7, 3, '#fbe3c8');
  /* head, ears, snout */
  const hy = -13 + low * 1.5;
  ell(c, 11, hy, 5.5, 4.8, '#e8782e');
  c.fillStyle = '#c85a1c'; c.beginPath(); c.moveTo(8, hy - 3); c.lineTo(9, hy - 10); c.lineTo(12, hy - 4); c.moveTo(12, hy - 4); c.lineTo(14, hy - 10); c.lineTo(15, hy - 3); c.fill();
  c.fillStyle = '#fbe3c8'; c.beginPath(); c.moveTo(14, hy - 1); c.lineTo(21, hy + 1.5); c.lineTo(14, hy + 3); c.closePath(); c.fill();
  circ(c, 21, hy + 1.3, 1.3, '#2b1d14'); circ(c, 13.5, hy - 1.5, 1.1, '#2b1d14');
  if (o.st === 'steal') { const b = Math.sin(o.ph * 14) * 1.5; c.fillStyle = '#fff'; ell(c, 20, hy + 4 + b, 2.6, 2, '#fff6e0'); }
  c.restore();
}
/* after the night tint: a fox's eyes catch the lamplight */
function drawPestGlow(c) {
  const fx = PEST.fox;
  if (!fx.on || SKY.night < 0.3 || !inView(fx.x, fx.y, 40)) return;
  const low = fx.st === 'sneak' ? 2 : 0, hy = fx.y + (-13 + low * 1.5 - 1.5) * 1.35, ex = fx.x + fx.face * 13.5 * 1.35;
  c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = SKY.night * (0.7 + 0.3 * Math.sin(fx.ph * 3));
  circ(c, ex, hy, 3, 'rgba(255,220,90,.5)'); circ(c, ex, hy, 1.4, '#fff3b0');
  c.restore();
}
