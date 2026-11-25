/* ===== 06 goals: the guided path through the game ===== */
const GOALS = [];
function goal(o) { GOALS.push(o); }
const zoneOf = o => ({ x: o.zx, y: o.zy });
const fieldC = i => ({ x: W.fields[i].cx, y: W.fields[i].cy });
function padPos(id) { const p = padById(id); return p ? { x: p.x, y: p.y } : null; }
const stat = (a, k) => (S.stats[a][k] | 0);

/* where the player should go next while handling chain i by hand */
function chainHint(i) {
  const procs = W.procs[i];
  if (P.carry.length) {
    const s = sinkFor(P.carry[P.carry.length - 1].t);
    if (s) return s.kind === 'market' ? zoneOf(W.market) : zoneOf(s.pr);
  }
  if (procs[1].st.built && procs[1].st.out > 0) return zoneOf(procs[1]);
  if (procs[0].st.built && procs[0].st.out > 0) return zoneOf(procs[0]);
  return fieldC(i);
}

goal({ t: () => L('Беги по полю: коса срезает спелую пшеницу сама'), done: () => S.stats.harvested >= 10, prog: () => [S.stats.harvested, 10], tg: () => fieldC(0), r: 0 });
goal({ t: () => L('Отнеси урожай на рынок и продай'), done: () => stat('soldBy', 'wheat') >= 10, prog: () => [stat('soldBy', 'wheat'), 10], tg: () => chainHint(0), r: 10 });
goal({ t: () => L('Встань на плиту «Сборщик»: помощник за $') + fmt(upgCost('hh0')), done: () => lvl('hh0') >= 1, tg: () => padPos('phh0'), r: 15 });
goal({ t: () => L('Открой «Улучшения» и прокачай рюкзак или скорость'), done: () => lvl('cap') + lvl('spd') + lvl('hrate') + lvl('hrad') >= 1, tg: () => null, ui: 'shop', r: 25 });
goal({ t: () => L('Накопи $') + fmt(CHAINS[0].cost1) + L(' и построй мельницу'), done: () => S.ch[0].procs[0].built, tg: () => padPos('b1_0'), r: 40 });
goal({ t: () => L('Неси пшеницу на мельницу, забирай муку'), done: () => stat('made', 'flour') >= 8, prog: () => [stat('made', 'flour'), 8], tg: () => chainHint(0), r: 40 });
goal({ t: () => L('Продай муку: она втрое дороже пшеницы'), done: () => stat('soldBy', 'flour') >= 8, prog: () => [stat('soldBy', 'flour'), 8], tg: () => chainHint(0), r: 50 });
goal({ t: () => L('Накопи $') + fmt(CHAINS[0].cost2) + L(' и построй пекарню'), done: () => S.ch[0].procs[1].built, tg: () => padPos('b2_0'), r: 120 });
goal({ t: () => L('Муку в пекарню, хлеб на рынок'), done: () => stat('soldBy', 'bread') >= 10, prog: () => [stat('soldBy', 'bread'), 10], tg: () => chainHint(0), r: 150 });
goal({ t: () => L('Найми курьера: он возит муку в пекарню'), done: () => lvl('hc1_0') >= 1, tg: () => padPos('phc1_0'), r: 150 });
goal({ t: () => L('Найми грузчика: он возит хлеб на рынок'), done: () => lvl('hc2_0') >= 1, tg: () => padPos('phc2_0'), r: 250 });
goal({ t: () => L('Найми троих сборщиков'), done: () => lvl('hh0') >= 3, prog: () => [lvl('hh0'), 3], tg: () => padPos('phh0'), r: 250 });
goal({ t: () => L('Накопи $') + fmt(CHAINS[1].unlock) + L(' и открой «') + CHAINS[1].name + '»', done: () => S.ch[1].unlocked, tg: () => padPos('u1'), r: 1500 });
goal({ t: () => L('Построй «') + CHAINS[1].n1 + '»: $' + fmt(CHAINS[1].cost1), done: () => S.ch[1].procs[0].built, tg: () => padPos('b1_1'), r: 3000 });
goal({ t: () => L('Построй «') + CHAINS[1].n2 + '»: $' + fmt(CHAINS[1].cost2), done: () => S.ch[1].procs[1].built, tg: () => padPos('b2_1'), r: 8000 });
goal({ t: () => L('Накопи $') + fmt(CHAINS[2].unlock) + L(' и открой «') + CHAINS[2].name + '»', done: () => S.ch[2].unlocked, tg: () => padPos('u2'), r: 30000 });
goal({ t: () => L('Построй «') + CHAINS[2].n1 + '»: $' + fmt(CHAINS[2].cost1), done: () => S.ch[2].procs[0].built, tg: () => padPos('b1_2'), r: 60000 });
goal({ t: () => L('Построй «') + CHAINS[2].n2 + '»: $' + fmt(CHAINS[2].cost2), done: () => S.ch[2].procs[1].built, tg: () => padPos('b2_2'), r: 150000 });
goal({ t: () => L('Накопи $') + fmt(CHAINS[3].unlock) + L(' и открой «') + CHAINS[3].name + '»', done: () => S.ch[3].unlocked, tg: () => padPos('u3'), r: 480000 });
goal({ t: () => L('Построй «') + CHAINS[3].n1 + '»: $' + fmt(CHAINS[3].cost1), done: () => S.ch[3].procs[0].built, tg: () => padPos('b1_3'), r: 900000 });
goal({ t: () => L('Построй «') + CHAINS[3].n2 + '»: $' + fmt(CHAINS[3].cost2), done: () => S.ch[3].procs[1].built, tg: () => padPos('b2_3'), r: 2500000 });
goal({ t: () => L('Накопи $') + fmt(CHAINS[4].unlock) + L(' и открой «') + CHAINS[4].name + '»', done: () => S.ch[4].unlocked, tg: () => padPos('u4'), r: 6000000 });
goal({ t: () => L('Построй «') + CHAINS[4].n1 + '»: $' + fmt(CHAINS[4].cost1), done: () => S.ch[4].procs[0].built, tg: () => padPos('b1_4'), r: 12000000 });
goal({ t: () => L('Построй «') + CHAINS[4].n2 + '»: $' + fmt(CHAINS[4].cost2), done: () => S.ch[4].procs[1].built, tg: () => padPos('b2_4'), r: 30000000 });
goal({ t: () => L('Накопи $') + fmt(CHAINS[5].unlock) + L(' и открой «') + CHAINS[5].name + '»', done: () => S.ch[5].unlocked, tg: () => padPos('u5'), r: 60000000 });
goal({ t: () => L('Построй «') + CHAINS[5].n1 + '»: $' + fmt(CHAINS[5].cost1), done: () => S.ch[5].procs[0].built, tg: () => padPos('b1_5'), r: 120000000 });
goal({ t: () => L('Построй «') + CHAINS[5].n2 + '»: $' + fmt(CHAINS[5].cost2), done: () => S.ch[5].procs[1].built, tg: () => padPos('b2_5'), r: 300000000 });
goal({ t: () => L('Заработай $') + fmt(PRESTIGE_BASE * 100) + L(' за одну ферму: это 10 золотых колосьев'), done: () => prestigeGain() >= 10, prog: () => [S.runEarned, PRESTIGE_BASE * 100], tg: () => null, r: 0 });
goal({ t: () => L('Новая ферма даёт +') + prestigeGain() + L(' золотых колосьев. Загляни на вкладку «Золото»'), done: () => false, tg: () => null, ui: 'shop', r: 0 });

function goalInfo() {
  const g = GOALS[S.goal];
  if (!g) return { text: L('Растим империю! Улучшай всё, что можно'), prog: null, tg: null };
  return { text: g.t(), prog: g.prog ? g.prog() : null, tg: g.tg ? g.tg() : null, ui: g.ui };
}

let goalBusy = false;
function updateGoals(dt) {
  GAME.goalT -= dt;
  if (GAME.goalT > 0) return;
  GAME.goalT = 0.25;
  let paid = 0, n = 0;
  while (GOALS[S.goal] && GOALS[S.goal].done() && n < 8) {
    const g = GOALS[S.goal];
    const r = Math.round(Math.max(g.r || 0, g.r ? inc.rate * 15 : 0) * (S.prestiges > 0 ? 0.4 : 1));
    if (r > 0) giftMoney(r);
    paid += r; n++; S.goal++;
  }
  if (n) {
    Sfx.play('goal');
    fxConfetti(P.x, P.y - 30, 22);
    toast(L('Задание выполнено') + (paid > 0 ? ': +$' + fmt(paid) : '!'), 'good');
    UI.goalPulse();
  }
}
