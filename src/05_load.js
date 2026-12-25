/* ===== 05 load: carry weight and stamina, workshop heat, ingredient shortages =====
   Carry: the backpack still holds pCap() items. Heavy goods (sacks of flour and oats, milk churns, pork, smoked fish,
   pumpkins) slow the player a little and tire him. Stamina drains while he hauls heavy loads and comes back when he
   carries light ones or stands still. The Stamina upgrade softens both; the tractor carries the weight for him.
   Heat: ovens, cauldrons, presses and smokehouses warm up while they run unattended. Visiting the workshop (or playing
   its mini-game) tends it; dumping a big load at once stokes it. If heat reaches the top, the batch burns: a few
   finished goods are lost and the workshop stops for a few seconds. A manager keeps it steady; couriers halve the heat.
   Shortages: a workshop that needs a second ingredient shows which one is missing. If it waits long, or the workshop
   that makes the ingredient is not built, it buys a small batch on the market (at a mark-up, only with money to spare)
   so a recipe never blocks the farm.
   Heat, stamina and shortage timers are not saved: a reload starts cool, rested and calm. */

const ITEM_W = { flour: 1.25, oat: 1.4, pumpkin: 1.2, milk: 1.5, pork: 1.5, smoked: 1.4 };   /* flour is light on purpose: it is hauled from the first minute */
const itemW = t => ITEM_W[t] || 1;
const HEAT_STYLES = { house: 1, cauldron: 1, press: 1, smoke: 1 };
const HEAT_RISE = 1 / 120;     /* full heat after ~2 minutes of unattended work */
const BURN_STALL = 4;          /* seconds a burnt workshop is out of action */
const SUPPLY_WAIT = 45;        /* seconds of waiting before the market delivers */

/* ---------- carry weight and stamina ---------- */
/* heaviness: 0 = only light goods, 1 = a full backpack of the heaviest */
function loadHeavy(a) {
  if (!S.ch[1].unlocked && !S.prestiges) return 0;   /* weight starts to matter once the farm grows past the first field */
  let x = 0;
  for (const it of a.carry) x += itemW(it.t) - 1;
  return clamp(x / (Math.max(1, pCap()) * 0.6), 0, 1);
}
const stamVal = () => uval('stam');
/* speed factor for the player: a little slower when heavy, more when out of breath */
function loadSpeedMult() {
  if (hasTractor() || RUSH.on) return 1;
  const h = loadHeavy(P), soft = 1 / stamVal();
  let m = 1 - 0.15 * h * soft;
  if ((P.stam ?? 1) < 0.15) m *= 0.9;
  return m;
}
function updateStamina(dt, moving) {
  if (P.stam === undefined) P.stam = 1;
  const h = hasTractor() ? 0 : loadHeavy(P);
  if (moving && h > 0.3) P.stam = Math.max(0, P.stam - dt * (h - 0.3) * 0.09 / stamVal());   /* only really heavy loads tire: a pack of flour hardly does */
  else P.stam = Math.min(1, P.stam + dt * (moving ? 0.06 : 0.18));
  if (P.stam < 0.15 && !P.tiredShown) { P.tiredShown = true; ftext(P.x, P.y - 80, L('Устал: тяжёлый груз'), { color: '#ffb3a8', size: 14, life: 1.6 }); }
  if (P.stam > 0.5) P.tiredShown = false;
}

/* ---------- heat ---------- */
const heats = pr => !!HEAT_STYLES[pr.style];
function heatStep(pr, i, dt) {
  if (!heats(pr)) return;
  if (pr.heat === undefined) pr.heat = 0;
  const steady = mgrOwned(i), courier = (S.upg[hireId(pr.k === 0 ? 'c1' : 'c2', i)] | 0) > 0;
  if (P.zone === pr) pr.heat = Math.max(0, pr.heat - dt * 0.35);   /* tending */
  else if (pr.working) pr.heat += dt * HEAT_RISE * (courier ? 0.5 : 1) * regionMod('heat') * wxHeat(pr);
  else pr.heat = Math.max(0, pr.heat - dt / 25);
  if (steady) pr.heat = Math.min(pr.heat, 0.6);   /* a manager never lets it burn */
  if (pr.heat >= 0.75 && !pr.hotShown) { pr.hotShown = true; ftext(pr.zx, pr.zy - 60, L('Перегрев! Загляни в цех'), { color: '#ffb36b', size: 14, life: 1.8 }); }
  if (pr.heat < 0.5) pr.hotShown = false;
  if (pr.heat >= 1) burn(pr);
}
function burn(pr) {
  const st = pr.st, lost = Math.min(st.out, 3);
  st.out -= lost; st.prog = 0;
  pr.burnT = BURN_STALL; pr.heat = 0.35; pr.working = false;
  S.stats.burned = (S.stats.burned | 0) + 1; if (WX.ovens.includes(pr)) WX.lost++;
  ftext(pr.zx, pr.zy - 60, L('Подгорело!') + (lost ? ' −' + lost : ''), { color: '#ff8a7a', size: 15, life: 1.8 });
  for (let k = 0; k < 8; k++) part(pr.x + rnd(-20, 20), pr.y - pr.h / 2 - rnd(0, 20), { vx: rnd(-10, 10), vy: -rnd(25, 45), life: rnd(1, 1.6), size: rnd(5, 8), color: 'rgba(60,50,45,.6)', kind: 'smoke', grow: 12 });
  Sfx.play('drop');
}
/* unloading a big pile at once fans the fire */
function stoke(pr) { if (heats(pr) && !mgrOwned(pr.ch)) pr.heat = Math.min(0.99, (pr.heat || 0) + 0.012); }
function tend(pr) { if (pr) { pr.heat = 0; pr.hotShown = false; } }

/* ---------- second-ingredient shortages ---------- */
function exSource(t) { for (const q of allProcs()) if (q.outType === t) return q; return null; }
function supplyStep(pr, i, dt) {
  if (!pr.exType) return;
  const st = pr.st;
  const short = st.in >= 1 && st.in2 < 1 && st.out < pr.outCap;
  pr.short = short;
  if (!short) { pr.waitT = 0; return; }
  pr.waitT = (pr.waitT || 0) + dt;
  const src = exSource(pr.exType), srcDown = !src || !src.st.built || !S.ch[src.ch].unlocked;
  if (pr.waitT < (srcDown ? 12 : SUPPLY_WAIT)) return;
  /* the market delivers a small batch: 5 units at 1.5x their price, if there is money to spare */
  const n = 5, cost = Math.ceil(ITEMS[pr.exType].v * 1.5 * n);
  if (S.money < cost * 3) return;
  S.money -= cost; st.in2 += n; pr.waitT = 0;
  S.stats.bought = (S.stats.bought | 0) + n;
  ftext(pr.zx, pr.zy - 60, L('Закупка: ') + ITEMS[pr.exType].n + ' ×' + n + ' −$' + fmt(cost), { color: '#ffe9a8', size: 13, life: 2 });
}
