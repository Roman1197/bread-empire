/* ===== 45 daily: login gift with a 7-day streak, and 3 daily quests =====
   Kept in S.daily, which survives a new farm. Dates are the phone's local calendar days. */
const dayKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const prevDay = k => { const [y, m, d] = k.split('-').map(Number); return dayKey(new Date(y, m - 1, d - 1)); };
const dailyOn = () => S.goal >= 5 || S.prestiges > 0;   /* after the first steps of the tutorial */
const DQ_BONUS_EARS = 2;

function dailyState() {
  const t = dayKey(), d = S.daily;
  const avail = d.last !== t;
  const day = avail ? (d.last === prevDay(t) ? (d.streak % 7) + 1 : 1) : Math.max(1, d.streak);
  return { avail, day, today: t };
}
const incomeNow = () => Math.max(inc.rate || 0, S.autoRate || 0, 1);
function dailyGift(day) {
  return { money: Math.round(Math.max(300 * day, incomeNow() * (60 + 30 * day))), ears: day === 7 ? 3 : 0 };
}
function claimDaily(mult) {
  const st = dailyState();
  if (!st.avail) return;
  const g = dailyGift(st.day);
  S.daily.last = st.today; S.daily.streak = st.day;
  giftMoney(g.money * mult);
  if (g.ears) S.gbuy = (S.gbuy | 0) + g.ears;
  banner(L('День ') + st.day + '!', '+$' + fmt(g.money * mult) + (g.ears ? ' · +' + g.ears + ' 🌟' : ''));
  coinsToHud(10, P.x, P.y - 40); fxConfetti(P.x, P.y - 40, 30); Sfx.play('unlock');
  saveGame(); openDaily();
}

/* ---- quests ---- */
const QK = {
  sell:    { ic: '🧺', t: () => L('Продай товары') },
  harvest: { ic: '🌾', t: () => L('Собери урожай') },
  order:   { ic: '🙋', t: () => L('Выполни заказы покупателей') },
  earn:    { ic: '💰', t: () => L('Заработай деньги') },
  crate:   { ic: '🎁', t: () => L('Открой бонус-ящики') },
  rush:    { ic: '⚡', t: () => L('Устрой авралы') },
  upg:     { ic: '⬆️', t: () => L('Купи улучшения') },
  make:    { ic: '🏭', t: q => L('Сделай: ') + ITEMS[q.t].n },
};
function seeded(str) { let h = 2166136261; for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296; }
function pickQuests(day) {
  const k = S.ch.filter(c => c.unlocked).length, rate = incomeNow();
  const lastBuilt = (() => { for (let i = CHAINS.length - 1; i >= 0; i--) { if (S.ch[i].procs[1].built) return CHAINS[i].it2; if (S.ch[i].procs[0].built) return CHAINS[i].it1; } return null; })();
  const pool = [
    { k: 'sell', n: 120 * k },
    { k: 'harvest', n: 90 * k },
    { k: 'earn', n: Math.round(Math.max(2000, rate * 900)) },
    { k: 'crate', n: 3 },
    { k: 'rush', n: 3 },
    { k: 'upg', n: 4 + k },
  ];
  if (lastBuilt) pool.push({ k: 'make', n: 30 * k, t: lastBuilt });   /* only products made in a workshop */
  if (ordersOn()) pool.push({ k: 'order', n: 2 + k });
  const r = seeded(day + ':' + S.prestiges);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, 3).map((q, i) => ({ k: q.k, n: q.n, t: q.t || null, got: 0, done: false, claimed: false, r: Math.round(Math.max(400, rate * (150 + 60 * i))) }));
}
function ensureQuests() {
  const t = dayKey();
  const early = S.daily.qday === t && !S.daily.qon && dailyOn() && !S.daily.q.some(q => q.got > 0);   /* picked during the tutorial: pick again */
  if (S.daily.qday === t && S.daily.q.length && !early) return;
  S.daily.qday = t; S.daily.bonus = false; S.daily.q = pickQuests(t); S.daily.qon = dailyOn();
}
/* progress hook, called from the game logic */
function dq(kind, v, t) {
  lifeAdd(kind, v, t);
  const d = S.daily;
  if (!d || !d.q || !d.q.length) return;
  for (const q of d.q) {
    if (q.done || q.k !== kind || (q.t && q.t !== t)) continue;
    q.got += v;
    if (q.got >= q.n) {
      q.got = q.n; q.done = true;
      if (dailyOn()) { toast(L('Задание дня выполнено! Забери награду') + ' 🎁', 'good'); Sfx.play('goal'); }
    }
  }
}
function claimQuest(i) {
  const q = S.daily.q[i];
  if (!q || !q.done || q.claimed) return;
  q.claimed = true;
  giftMoney(q.r); coinsToHud(7, P.x, P.y - 40); Sfx.play('coin', 1.2);
  addXP(XP_DAILY);
  if (S.daily.q.every(x => x.claimed) && !S.daily.bonus) {
    S.daily.bonus = true; S.gbuy = (S.gbuy | 0) + DQ_BONUS_EARS;
    banner(L('Все задания дня!'), '+' + DQ_BONUS_EARS + ' 🌟'); fxConfetti(P.x, P.y - 40, 40); Sfx.play('unlock');
  }
  saveGame(); openDaily();
}
const dailyPending = () => dailyOn() && (dailyState().avail || S.daily.q.some(q => q.done && !q.claimed));

/* ---- screen ---- */
function openDaily() {
  ensureQuests();
  const st = dailyState(), g = dailyGift(st.day);
  let h = '<div class="dsec">' + L('Подарок за вход') + ' · ' + L('день ') + st.day + L(' из 7') + '</div><div class="days">';
  for (let d = 1; d <= 7; d++) {
    const cls = d < st.day || (!st.avail && d === st.day) ? 'done' : d === st.day ? 'now' : '';
    h += '<div class="dday ' + cls + '"><b>' + d + '</b><span>' + (d === 7 ? '🌟' : '💰') + '</span></div>';
  }
  h += '</div>';
  if (st.avail) {
    h += '<div class="dgift">+$' + fmt(g.money) + (g.ears ? ' · +' + g.ears + ' 🌟' : '') + '</div><div class="drow2"><button class="buy gb dg-claim"><b>' + L('Забрать') + '</b></button>' +
      (adsOn() ? '<button class="buy dg-ad"><b>📺 ×2</b></button>' : '') + '</div>';
  } else h += '<p class="dnext">' + L('Следующий подарок завтра. Не пропускай дни: на 7-й день колосья!') + '</p>';
  h += '<div class="dsec">' + L('Задания дня') + '</div>';
  S.daily.q.forEach((q, i) => {
    const K = QK[q.k], f = clamp(q.got / q.n, 0, 1);
    const prog = q.k === 'earn' ? '$' + fmt(q.got) + ' / $' + fmt(q.n) : Math.floor(q.got) + ' / ' + q.n;
    const btn = q.claimed ? '<span class="dok">✓</span>' : q.done ? '<button class="buy gb dq-claim" data-i="' + i + '"><b>+$' + fmt(q.r) + '</b></button>' : '<span class="drew">+$' + fmt(q.r) + '</span>';
    h += '<div class="dq' + (q.claimed ? ' cl' : '') + '"><div class="ic">' + K.ic + '</div><div class="mid"><div class="nm">' + K.t(q) + '</div><div class="bar"><i style="width:' + (f * 100) + '%"></i></div><div class="ef">' + prog + '</div></div>' + btn + '</div>';
  });
  h += '<p class="dnext">' + (S.daily.bonus ? '✓ ' : '') + L('Все 3 задания: ') + '+' + DQ_BONUS_EARS + ' 🌟. ' + L('Новые задания каждый день.') + '</p>';
  showModal(L('Ежедневно'), h, [{ label: L('Закрыть'), cls: 'main' }]);
}
function dailyInit() {
  if (!S.daily || !S.daily.q) S.daily = { last: '', streak: 0, qday: '', q: [], bonus: false };
  ensureQuests();
  document.addEventListener('click', e => {
    if (e.target.closest('.dg-claim')) { claimDaily(1); return; }
    if (e.target.closest('.dg-ad')) { showAd(() => claimDaily(2)); return; }
    const qb = e.target.closest('.dq-claim');
    if (qb) claimQuest(+qb.dataset.i);
  });
  $('bDaily').addEventListener('click', () => { Sfx.init(); openDaily(); });
}
/* every few seconds: new day, HUD button, first gift of the day pops up by itself */
function dailyTick() {
  if (!S.daily) return;
  if (running && dailyOn() && !S.notifAsked && notifPlug()) notifAsk();
  ensureQuests();
  const b = $('bDaily');
  b.style.display = dailyOn() ? '' : 'none';
  b.classList.toggle('dot', dailyPending());
  if (!UI.dailyAuto && running && dailyOn() && dailyState().avail && !$('modal').classList.contains('on') && !UI.shopOpen) {
    UI.dailyAuto = true;
    setTimeout(() => { if (dailyState().avail && !$('modal').classList.contains('on') && !UI.shopOpen) openDaily(); }, 600);
  }
}
