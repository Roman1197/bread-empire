/* ===== 46 achievements: lifetime goals in tiers, paid in golden ears for the Golden shop =====
   Lifetime counters live in S.life (they survive a new farm; S.stats does not). */
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
const life = k => ((S.life && S.life[k]) || 0);
const lifeMade = t => ((S.life && S.life.made && S.life.made[t]) || 0);
/* family: id, icon, name, what counts, how to read the target, tiers [target, ears] */
const ACHF = [
  { id: 'sell', ic: '🧺', n: () => L('Торговец'), d: () => L('Продай товары'), v: () => life('sell'), tiers: [[100, 1], [1000, 2], [10000, 3], [100000, 5]] },
  { id: 'harv', ic: '🌾', n: () => L('Земледелец'), d: () => L('Собери урожай'), v: () => life('harvest'), tiers: [[100, 1], [1000, 2], [10000, 3], [100000, 5]] },
  { id: 'ord', ic: '🙋', n: () => L('Любимец покупателей'), d: () => L('Выполни заказы покупателей'), v: () => life('order'), tiers: [[5, 1], [25, 2], [100, 4], [500, 6]] },
  { id: 'rich', ic: '💰', n: () => L('Богач'), d: () => L('Заработай за всё время'), v: () => S.totalEarned || 0, money: true, tiers: [[1e4, 1], [1e6, 2], [1e8, 3], [1e10, 5], [1e12, 8]] },
  { id: 'crate', ic: '🎁', n: () => L('Счастливчик'), d: () => L('Открой бонус-ящики'), v: () => life('crate'), tiers: [[5, 1], [25, 2], [100, 4]] },
  { id: 'upg', ic: '⬆️', n: () => L('Прокачка'), d: () => L('Купи улучшения'), v: () => life('upg'), tiers: [[10, 1], [50, 2], [200, 3], [1000, 5]] },
  { id: 'dist', ic: '🗺️', n: () => L('Первооткрыватель'), d: () => L('Открой районы'), v: () => Math.max(life('dist'), S.ch.filter(c => c.unlocked).length), tiers: [[2, 1], [4, 3], [6, 6]] },
  { id: 'mgr', ic: '👔', n: () => L('Большой начальник'), d: () => L('Найми управляющих'), v: () => Math.max(life('mgr'), CHAINS.filter((c, i) => mgrOwned(i)).length), tiers: [[1, 2], [3, 4], [6, 8], [10, 12]] },
  { id: 'gold', ic: '🌟', n: () => L('Золотая жатва'), d: () => L('Начни новую ферму'), v: () => S.prestiges || 0, tiers: [[1, 2], [5, 4], [20, 8]] },
  { id: 'loyal', ic: '📅', n: () => L('Верный фермер'), d: () => L('Дней подряд с подарком'), v: () => Math.max(life('streak'), (S.daily && S.daily.streak) || 0), tiers: [[3, 2], [7, 4]] },
  { id: 'guard', ic: '🦊', n: () => L('Сторож'), d: () => L('Прогони ворон и лис'), v: () => life('guard'), tiers: [[5, 1], [25, 2], [100, 4]] },
  { id: 'star', ic: '⭐', n: () => L('Мастер на все руки'), d: () => L('Собери звёзды в мини-играх'), v: () => (S.mgs ? mgStarTotal() : 0), tiers: [[5, 1], [20, 3], [45, 5], [90, 10]] },
  { id: 'rush', ic: '⚡', n: () => L('Ударник'), d: () => L('Устрой авралы'), v: () => life('rush'), tiers: [[3, 1], [25, 2], [100, 4]] },
  { id: 'dig', ic: '🐾', n: () => L('Кладоискатель'), d: () => L('Выкопай клады'), v: () => life('dig'), tiers: [[1, 1], [10, 2], [50, 4]] },
  { id: 'alb', ic: '📖', n: () => L('Коллекционер'), d: () => L('Собери золотые находки'), v: () => albCount(), tiers: [[3, 1], [12, 3], [24, 5], [36, 10]] },
  { id: 'deco', ic: '🏡', n: () => L('Дизайнер'), d: () => L('Набери уют украшениями'), v: () => decoScore(), tiers: [[5, 1], [20, 3], [50, 5], [100, 10]] },
  { id: 'wx', ic: '⛈️', n: () => L('Повелитель погоды'), d: () => L('Спаси урожай от грозы или печи от жары'), v: () => life('wx'), tiers: [[2, 1], [12, 3], [40, 5]] },
  { id: 'baby', ic: '🐣', n: () => L('Заботливые руки'), d: () => L('Вырасти малышей'), v: () => life('baby'), tiers: [[1, 1], [10, 3], [30, 5]] },
  { id: 'fair', ic: '🎪', n: () => L('Ярмарочный день'), d: () => L('Продай товары на ярмарке'), v: () => life('fair'), tiers: [[50, 1], [500, 3]] },
  ...CHAINS.map((c, i) => ({ id: 'make' + i, ic: c.ic, n: () => L('Мастер: ') + ITEMS[c.it2].n, d: () => L('Сделай: ') + ITEMS[c.it2].n, v: () => lifeMade(c.it2), tiers: [[[1000, 500, 500, 300, 200, 100, 100, 80, 60, 50][i] || 50, [2, 2, 3, 3, 4, 5, 5, 6, 6, 7][i] || 7]] })),
];
const achId = (f, i) => f.id + '_' + i;
const achDone = (f, i) => !!(S.ach && S.ach[achId(f, i)]);
function achAllDone() { if (!S.ach) S.ach = {}; for (const f of ACHF) f.tiers.forEach((t, i) => { S.ach[achId(f, i)] = 1; }); }   /* tests: keep achievement ears out of their sums */
const achCount = () => { let a = 0, b = 0; for (const f of ACHF) for (let i = 0; i < f.tiers.length; i++) { b++; if (achDone(f, i)) a++; } return [a, b]; };

/* lifetime counters: fed from the same hook as the daily quests */
function lifeAdd(kind, v, t) {
  const L2 = S.life || (S.life = {});
  if (kind === 'make') { const m = L2.made || (L2.made = {}); m[t] = (m[t] || 0) + v; return; }
  if (kind === 'earn') return;   /* totalEarned already counts it */
  L2[kind] = (L2[kind] || 0) + v;
  if (kind === 'sell' && t && fairMult(t) > 1) L2.fair = (L2.fair || 0) + v;
}
/* a few times a second: unlock what is reached, pay the ears, one message for a batch */
function achCheck() {
  if (!S.ach) S.ach = {};
  const L2 = S.life || (S.life = {});
  L2.dist = Math.max(L2.dist || 0, S.ch.filter(c => c.unlocked).length);
  L2.mgr = Math.max(L2.mgr || 0, CHAINS.filter((c, i) => mgrOwned(i)).length);
  L2.streak = Math.max(L2.streak || 0, (S.daily && S.daily.streak) || 0);
  const got = [];
  for (const f of ACHF) {
    const v = f.v();
    f.tiers.forEach(([target, ears], i) => {
      if (achDone(f, i) || v < target) return;
      S.ach[achId(f, i)] = 1; S.gbuy = (S.gbuy | 0) + ears;
      got.push({ name: f.n() + (f.tiers.length > 1 ? ' ' + ROMAN[i] : ''), ears });
    });
  }
  if (!got.length) return;
  const ears = got.reduce((a, x) => a + x.ears, 0);
  if (got.length === 1) toast('🏆 ' + got[0].name + ' · +' + ears + ' 🌟', 'good');
  else toast('🏆 ' + L('Новые достижения: ') + got.length + ' · +' + ears + ' 🌟', 'good');
  Sfx.play('goal'); buzz('ok');
  addXP(XP_ACH * got.length);
  saveGame();
}
function openAch() {
  const [a, b] = achCount();
  let h = '<p class="how">' + L('Награды — золотые колосья для «Золотой лавки».') + ' ' + a + ' / ' + b + '</p><div class="achs">';
  for (const f of ACHF) {
    const v = f.v(), n = f.tiers.length;
    let i = 0; while (i < n && achDone(f, i)) i++;
    const all = i >= n, ti = all ? n - 1 : i, [target, ears] = f.tiers[ti];
    const fmtv = x => (f.money ? '$' + fmt(x) : fmt(Math.floor(x)));
    const stars = f.tiers.map((t, k) => '<i class="' + (achDone(f, k) ? 'on' : '') + '"></i>').join('');
    h += '<div class="dq ach' + (all ? ' cl' : '') + '"><div class="ic">' + f.ic + '</div><div class="mid"><div class="nm">' + f.n() + (n > 1 ? ' ' + ROMAN[ti] : '') + ' <span class="tiers">' + stars + '</span></div>' +
      '<div class="bar"><i style="width:' + (all ? 100 : clamp(v / target, 0, 1) * 100) + '%"></i></div><div class="ef">' + f.d() + ': ' + fmtv(Math.min(v, target)) + ' / ' + fmtv(target) + '</div></div>' +
      (all ? '<span class="dok">✓</span>' : '<span class="drew">+' + ears + ' 🌟</span>') + '</div>';
  }
  showModal(L('Достижения'), h + '</div>', [{ label: L('Закрыть'), cls: 'main' }]);
}
