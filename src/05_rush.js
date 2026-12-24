/* ===== 05 rush: the harvest rush =====
   Everything the player does by hand charges a meter: cutting, feeding workshops, selling, orders, chasing pests off,
   cheering workers on. When it is full a button lights up and the player picks the moment: 12 seconds of a wide, fast
   scythe, quick feet, no weight, and double pay for everything sold by hand. Workers never charge it and never profit from it.
   Loads are measured against the backpack, so about eight full trips fill the meter at any stage of the game.
   Not saved: a reload starts with an empty meter. */
const RUSH_DUR = 12, RUSH_FADE = 25;
const RUSH = { v: 0, on: false, left: 0, idle: 0, earned: 0, trail: 0, ready: false };
const rushOn = () => RUSH.on;
function rushReset() { RUSH.v = 0; RUSH.on = false; RUSH.left = 0; RUSH.idle = 0; RUSH.earned = 0; RUSH.ready = false; }
function rushAdd(k) {
  if (RUSH.on || !S) return;
  RUSH.idle = 0;
  RUSH.v = Math.min(1, RUSH.v + k * (life('rush') ? 1 : 2));   /* the very first one comes quickly, to show what it is */
  if (RUSH.v >= 1 && !RUSH.ready) {
    RUSH.ready = true; Sfx.play('goal'); buzz('ok');
    ftext(P.x, P.y - 84, L('Аврал готов!'), { color: '#ffd23f', size: 19, life: 1.6 });
    if (!life('rush')) toast(L('Нажми на молнию: 12 секунд скорости и двойной оплаты!'), 'bonus');
  }
}
const rushLoad = k => rushAdd(k / Math.max(1, pCap()));   /* k: share of the meter that one full backpack gives */
function rushStart() {
  if (RUSH.on) return false;
  if (!RUSH.ready) { toast(L('Работай своими руками: коси, носи и продавай, и молния зарядится')); return false; }
  Object.assign(RUSH, { on: true, left: RUSH_DUR, earned: 0, ready: false, v: 1 });
  P.stam = 1; dq('rush', 1);
  banner(L('АВРАЛ!'), L('Скорость и двойная оплата'), '');
  Sfx.play('boost'); buzz('big'); FX.shake = 6; fxConfetti(P.x, P.y - 30, 26);
  return true;
}
function updateRush(dt) {
  if (MINI.open) return;
  if (RUSH.on) {
    RUSH.left -= dt; RUSH.v = Math.max(0, RUSH.left / RUSH_DUR);
    RUSH.trail -= dt;
    if (RUSH.trail <= 0 && P.vx * P.vx + P.vy * P.vy > 900) {
      RUSH.trail = 0.05;
      part(P.x + rnd(-7, 7), P.y - rnd(2, 26), { vx: -P.vx * 0.12 + rnd(-10, 10), vy: rnd(-26, -6), life: rnd(0.35, 0.6), size: rnd(2, 4), color: Math.random() < 0.5 ? '#ffd23f' : '#fff3b0' });
    }
    if (RUSH.left <= 0) {
      RUSH.on = false; RUSH.v = 0; RUSH.idle = 0;
      if (RUSH.earned > 0) toast(L('Аврал принёс ещё +$') + fmt(RUSH.earned), 'bonus');
    }
    return;
  }
  RUSH.idle += dt;
  if (!RUSH.ready && RUSH.idle > RUSH_FADE && RUSH.v > 0) RUSH.v = Math.max(0, RUSH.v - dt * 0.01);   /* cools slowly when nothing is done by hand; a full one waits */
}

/* ---------- the button ---------- */
let rushSig = '';
function rushHud() {
  const b = $('bRush'); if (!b) return;
  const show = running && (S.stats.harvested >= 10 || S.prestiges > 0), p = Math.round(RUSH.v * 100);
  const sig = show + '|' + p + '|' + RUSH.on + '|' + RUSH.ready;
  if (sig === rushSig) return;
  rushSig = sig;
  b.classList.toggle('show', show); b.classList.toggle('ready', RUSH.ready); b.classList.toggle('run', RUSH.on);
  b.style.setProperty('--p', p);
  $('rushT').textContent = RUSH.on ? String(Math.ceil(RUSH.left)) : '';
  document.body.classList.toggle('rushing', RUSH.on);
}
