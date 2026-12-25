/* ===== 03 state: save data, upgrades, derived stats ===== */
let S = null;                                   /* persistent state (plain JSON) */
const BO = { speed: 0, income: 0, grow: 0, work: 0, ad: 0 };   /* runtime boosts, seconds left */

const ITEM_CHAIN = {};
CHAINS.forEach((c, i) => { ITEM_CHAIN[c.crop] = { ch: i, st: 0 }; ITEM_CHAIN[c.it1] = { ch: i, st: 1 }; ITEM_CHAIN[c.it2] = { ch: i, st: 2 }; });
ITEM_CHAIN.sufgan = { ch: -1, st: 2 };   /* event product: sold at the market, no district */

function newState() {
  return {
    v: 1, gv: 3, money: 0, totalEarned: 0, runEarned: 0, gold: 0, prestiges: 0,
    time: 0, saved: Date.now(), goal: 0, upg: {}, pads: {},
    ch: CHAINS.map((c, i) => ({
      unlocked: i === 0,
      procs: [{ built: false, in: 0, in2: 0, out: 0, prog: 0 }, { built: false, in: 0, in2: 0, out: 0, prog: 0 }],
    })),
    stats: { harvested: 0, sold: 0, soldBy: {}, made: {}, crates: 0, burned: 0, bought: 0, ordRush: 0, ordBulk: 0, ordMiss: 0, mgPlayed: 0, scared: 0, pecked: 0, foxStole: 0 },
    mix: CHAINS.map(() => [0, 0, 100]),
    perk: {}, gspent: 0,
    prem: {}, gbuy: 0, name: '',
    life: {}, ach: {},                    /* lifetime counters and unlocked achievements (kept on a new farm) */
    vib: true, music: true, notif: true, notifAsked: false,
    ev: null,                             /* seasonal event progress: { id, sold, got[], stand } */
    daily: { last: '', streak: 0, qday: '', q: [], bonus: false },   /* login streak + today's quests (kept on a new farm) */                    /* paid: permanent x2 income flag, ears bought for the Golden shop */                  /* golden-ear shop: levels and ears spent (the income bonus counts all ears) */   /* % of each district's harvest sold as crop / product 1 / product 2 */
    autoRate: 0, sound: true, intro: false,
    seen: {}, paced: 1,   /* paced: this save knows the pacing cards */
    appBuild: 0,
    alb: {}, albMiss: 0, fit: 'farmer', fitGot: {}, dogMet: 0, deco: [], decoBag: {}, decoSeen: 0, baby: {}, raised: {},   /* golden finds, outfits, the dog (all kept on a new farm) */
    rg: 0, mg: {}, mgs: {}, mgDay: { d: '', key: '' },   /* mgs: best stars and score per mini-game, mgDay: today's featured game (both kept) */
                           /* farm region (kept on a new farm) and mini-game cooldowns per workshop */
    lv: 1, xp: 0, ltn: 0, lt: null,      /* player level (kept on a new farm) and the endless task */                          /* app build that last ran this save */                             /* intro cards already shown (kept on a new farm) */
  };
}
function mergeInto(base, src) {
  for (const k in src) {
    const sv = src[k], bv = base[k];
    if (sv && typeof sv === 'object' && !Array.isArray(sv) && bv && typeof bv === 'object' && !Array.isArray(bv)) mergeInto(bv, sv);
    else if (Array.isArray(sv) && Array.isArray(bv) && bv.length) {   /* fixed-size lists; an empty default is an open-ended one and is taken whole */ sv.forEach((el, j) => { if (el && typeof el === 'object' && bv[j] && typeof bv[j] === 'object') mergeInto(bv[j], el); else if (j < bv.length) bv[j] = el; }); }
    else base[k] = sv;
  }
  return base;
}

/* ---- upgrades registry ---- */
const UPG = [], UPGM = {};
function niceNum(x) {
  if (x < 100) return Math.max(1, Math.round(x));
  const p = Math.pow(10, Math.floor(Math.log10(x)) - 1);
  return Math.round(x / p) * p;
}
function U(o) {
  o.costF = o.costF || (l => niceNum(o.base * Math.pow(o.g, l)));
  o.f = o.f || (v => String(Math.round(v * 100) / 100));
  UPG.push(o); UPGM[o.id] = o;
  return o;
}
const hireId = (role, i) => (role === 'h' ? 'hh' : role === 'c1' ? 'hc1_' : 'hc2_') + i;

/* hero */
U({ id: 'spd',   tab: 'hero', ic: '👟', name: L('Скорость бега'), desc: L('Быстрее бегаешь по ферме'), max: 12, base: 30, g: 1.55, val: l => 130 * (1 + 0.07 * l), f: v => String(Math.round(v)) });
U({ id: 'cap',   tab: 'hero', ic: '🎒', name: L('Рюкзак'), desc: L('Больше товара за одну ходку'), max: 16, base: 25, g: 1.5, val: l => 10 + 4 * l, f: v => v + L(' шт') });
U({ id: 'tractor', tab: 'hero', ic: '🚜', name: L('Трактор'), desc: L('Ездишь на 35% быстрее и возишь в 1,5 раза больше'), need: () => S.ch[1].unlocked || S.prestiges > 0, max: 1, base: 60000, g: 1, val: l => l, f: v => (v ? L('есть') : L('нет')) });
U({ id: 'stam',  tab: 'hero', ic: '💪', name: L('Выносливость'), desc: L('Тяжёлые мешки меньше замедляют, усталость приходит позже'), max: 10, base: 60, g: 1.6, val: l => 1 + 0.15 * l, f: v => '×' + v.toFixed(2) });
U({ id: 'hrate', tab: 'hero', ic: '✂️', name: L('Скорость косы'), desc: L('Срезаешь урожай чаще'), max: 12, base: 45, g: 1.55, val: l => 0.30 * Math.pow(0.88, l), f: v => (1 / v).toFixed(1) + L('/с') });
U({ id: 'hrad',  tab: 'hero', ic: '🎯', name: L('Размах косы'), desc: L('Достаёшь до дальних колосьев'), max: 8, base: 70, g: 1.7, val: l => 48 + 7 * l, f: v => String(Math.round(v)) });
/* team (global) */
U({ id: 'wspd', tab: 'team', ic: '🏃', name: L('Скорость команды'), desc: L('Все помощники бегают быстрее'), max: 12, base: 90, g: 1.6, val: l => 95 * (1 + 0.08 * l), f: v => String(Math.round(v)) });
U({ id: 'carts', tab: 'team', ic: '🛒', name: L('Тележки'), desc: L('Курьеры и грузчики с тележками: на 50% быстрее, везут в 1,5 раза больше'), need: () => S.ch[2].unlocked || S.prestiges > 0, max: 1, base: 400000, g: 1, val: l => l, f: v => (v ? L('есть') : L('нет')) });
U({ id: 'wcap', tab: 'team', ic: '📦', name: L('Грузоподъёмность'), desc: L('Помощники носят больше за раз'), max: 14, base: 110, g: 1.55, val: l => 5 + 2 * l, f: v => v + L(' шт') });
/* business */
U({ id: 'price', tab: 'biz', ic: '📣', name: L('Реклама'), desc: L('Больше денег за каждую продажу'), max: 40, base: 120, g: 1.55, val: l => 1 + 0.12 * l, f: v => '×' + v.toFixed(2) });
U({ id: 'bonus', tab: 'biz', ic: '🎁', name: L('Бонус-ящики'), desc: L('Падают с неба чаще'), max: 6, base: 400, g: 2.2, val: l => 95 * Math.pow(0.88, l), f: v => L('раз в ') + Math.round(v) + L(' с') });
U({ id: 'offl', tab: 'biz', ic: '🌙', name: L('Ночная смена'), desc: L('Доход, пока тебя нет в игре'), max: 8, base: 3000, g: 2.2, val: l => 0.35 + 0.08 * l, f: v => Math.round(v * 100) + '%' });

/* per chain */
CHAINS.forEach((c, i) => {
  const cs = c.cs;
  U({ id: 'grow' + i, tab: 'farm', ch: i, ic: c.animal ? '🌾' : '🌱', name: c.animal ? L('Сытный корм') : L('Удобрения'), desc: c.animal ? L('Животные дают продукт быстрее') : L('Урожай созревает быстрее'), max: 14, base: 60 * cs, g: 1.6, val: l => c.grow * Math.pow(0.9, l), f: v => v.toFixed(1) + L(' с') });
  U({ id: 'plots' + i, tab: 'farm', ch: i, ic: c.animal ? c.ic : '🟫', name: c.animal ? (c.animal === 'fish' ? L('Больше рыбы') : L('Больше животных')) : L('Больше грядок'), desc: c.animal ? L('Новые места в загоне') : L('Засеваем новые участки'), max: 9, base: 90 * cs, g: 1.75, val: l => 12 + 4 * l, f: v => v + L(' шт'), onBuy: () => syncActiveTiles(true) });
  U({ id: 'rate1_' + i, tab: 'farm', ch: i, ic: '⚙️', name: c.n1 + L(': скорость'), desc: L('Перерабатывает быстрее'), need: () => S.ch[i].procs[0].built, max: 14, base: 150 * cs, g: 1.6, val: l => c.r1 * Math.pow(1.2, l), f: v => v.toFixed(1) + L('/с') });
  U({ id: 'rate2_' + i, tab: 'farm', ch: i, ic: '🔥', name: c.n2 + L(': скорость'), desc: L('Готовит быстрее'), need: () => S.ch[i].procs[1].built, max: 14, base: 600 * cs, g: 1.6, val: l => c.r2 * Math.pow(1.2, l), f: v => v.toFixed(1) + L('/с') });
  [['h', L('Сам срезает урожай и несёт дальше'), () => true],
   ['c1', L('Возит ') + ITEMS[c.it1].n.toLowerCase() + L(' на следующий этап'), () => S.ch[i].procs[0].built],
   ['c2', L('Возит ') + ITEMS[c.it2].n.toLowerCase() + L(' на рынок'), () => S.ch[i].procs[1].built]].forEach(([role, desc, need]) => {
    const R = ROLES[role];
    U({ id: hireId(role, i), tab: 'team', ch: i, hire: role, ic: R.ic, name: R.name, desc, need, max: R.max, base: R.base * cs, g: R.g, val: l => l, f: v => String(v), onBuy: () => syncWorkers(true) });
  });
  /* manager: fills this district's customer orders by himself. Deliberately expensive: it automates the one hands-on job left */
  U({ id: 'mg' + i, tab: 'team', ch: i, hire: 'm', mgr: true, ic: '👔', name: L('Управляющий'),
    desc: L('Следит за покупателями и сам готовит и приносит их заказы: ') + [c.crop, c.it1, c.it2].map(t => ITEMS[t].n.toLowerCase()).join(', '),
    need: () => S.ch[0].procs[1].built || S.prestiges > 0, max: 1, base: niceNum(c.cost2 * 6), g: 1, val: l => l, f: v => String(v), onBuy: () => syncWorkers(true) });
});

/* ---- golden-ear shop: permanent perks that survive every new farm ---- */
const PERKS = [
  { id: 'pstart', ic: '💰', name: L('Стартовый капитал'), desc: L('Новая ферма начинается с деньгами'), max: 5, val: l => [0, 1000, 20000, 300000, 4e6, 5e7][l], f: v => '$' + fmt(v) },
  { id: 'pbag', ic: '🎒', name: L('Бездонный рюкзак'), desc: L('Рюкзак вмещает больше'), max: 5, val: l => 6 * l, f: v => '+' + v + L(' шт') },
  { id: 'pteam', ic: '🏃', name: L('Опытная команда'), desc: L('Помощники бегают быстрее'), max: 5, val: l => 1 + 0.12 * l, f: v => '×' + v.toFixed(2) },
  { id: 'pproc', ic: '⚙️', name: L('Мастера цехов'), desc: L('Все цеха работают быстрее'), max: 5, val: l => 1 + 0.15 * l, f: v => '×' + v.toFixed(2) },
  { id: 'ptip', ic: '🎁', name: L('Щедрые покупатели'), desc: L('Больше чаевых, покупатели терпеливее'), max: 5, val: l => 1 + 0.4 * l, f: v => '×' + v.toFixed(1) },
];
const PERKM = {}; PERKS.forEach(p => { PERKM[p.id] = p; });
const PERK_COST = [2, 4, 7, 11, 16];
const plvl = id => ((S.perk && S.perk[id]) | 0);
const pval = id => PERKM[id].val(plvl(id));
const perkCost = id => PERK_COST[plvl(id)];
const goldFree = () => Math.max(0, (S.gold | 0) + (S.gbuy | 0) - (S.gspent | 0));
const premX2 = () => !!(S.prem && S.prem.x2);
const premMgr = () => !!(S.prem && S.prem.mgr);
const mgrOwned = i => premMgr() || (S.upg['mg' + i] | 0) >= 1;
function buyPerk(id) {
  const p = PERKM[id], l = plvl(id);
  if (!p || l >= p.max || goldFree() < PERK_COST[l]) return false;
  S.gspent = (S.gspent | 0) + PERK_COST[l];
  S.perk[id] = l + 1;
  return true;
}

/* ---- derived values ---- */
const lvl = id => (S.upg[id] | 0);
const uval = id => UPGM[id].val(S.upg[id] | 0);
const upgCost = id => UPGM[id].costF(lvl(id));
const upgMaxed = id => lvl(id) >= UPGM[id].max;
const hasTractor = () => (S.upg.tractor | 0) >= 1;
const hasCarts = () => (S.upg.carts | 0) >= 1;
const pSpeed = () => uval('spd') * (RUSH.on ? 1.35 : 1) * (BO.speed > 0 ? 1.45 : 1) * (hasTractor() ? 1.35 : 1);
const pCap = () => Math.round((Math.round(uval('cap')) + pval('pbag')) * (hasTractor() ? 1.5 : 1));
const pHInt = () => uval('hrate') * (RUSH.on ? 0.35 : 1);
const pHRad = () => uval('hrad') * (RUSH.on ? 1.6 : 1);
const wSpeed = () => uval('wspd') * pval('pteam') * (BO.work > 0 ? 1.5 : 1);
const wCap = () => Math.round(uval('wcap'));
const cSpeed = () => wSpeed() * (hasCarts() ? 1.5 : 1);   /* couriers and porters push carts */
const cCap = () => Math.round(wCap() * (hasCarts() ? 1.5 : 1));
const priceMult = () => albMult() * regionMod('price') * uval('price') * (1 + PRESTIGE_BONUS * S.gold) * (BO.income > 0 ? 2 : 1) * (BO.ad > 0 ? 2 : 1) * (premX2() ? 2 : 1) * lvMult();
const growTime = i => uval('grow' + i) / (BO.grow > 0 ? 3 : 1);
const nPlots = i => Math.round(uval('plots' + i));
const procRate = (i, k) => uval((k === 0 ? 'rate1_' : 'rate2_') + i) * pval('pproc') * mgMaster(MGKEYS[i][k]);   /* 3 stars in its mini-game: +10 % (08_mastery.js) */
/* production mix: share (0..1) of items at stage st (0 crop, 1 product 1) that should go on to the next workshop */
function mixOf(i) { const m = S.mix && S.mix[i]; return m && m.length === 3 ? m : [0, 0, 100]; }
function mixQ(i, st) {
  const m = mixOf(i);
  if (st === 0) return (m[1] + m[2]) / 100;
  const s = m[1] + m[2];
  return s > 0 ? m[2] / s : 0;
}
function setMix(i, m) { S.mix[i] = m.slice(); MIXN[i] = [[0, 0], [0, 0]]; }
const MIXN = CHAINS.map(() => [[0, 0], [0, 0]]);   /* runtime: [sent to workshop, total] per stage, keeps the split exact */
const prestigeGain = () => Math.floor(Math.sqrt(Math.max(0, S.runEarned) / PRESTIGE_BASE));

function upgVisible(u) {
  if (u.ch !== undefined && !S.ch[u.ch].unlocked) return false;
  if (u.mgr && premMgr()) return false;   /* bought for real money: every district has one already */
  return !u.need || u.need();
}
function buyUpg(id, free) {
  const u = UPGM[id], l = lvl(id);
  if (l >= u.max) return false;
  const c = u.costF(l);
  if (!free) { if (S.money < c) return false; S.money -= c; dq('upg', 1); }
  S.upg[id] = l + 1;
  if (u.onBuy) u.onBuy(l + 1);
  return true;
}
function buyMany(id, mode) {
  const lim = mode === 'max' ? 999 : (+mode || 1);
  let n = 0;
  while (n < lim && buyUpg(id, false)) n++;
  return n;
}
