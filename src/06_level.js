/* ===== 06 level: the player's level grows with every finished task (story tasks, endless tasks, daily quests, achievements) ===== */
const LV_MAX = 99, LV_BONUS = 0.02;
const xpNeed = l => Math.round(80 * Math.pow(1.16, l - 1));
const lvMult = () => 1 + LV_BONUS * (((S && S.lv) || 1) - 1);
const goalXp = i => 20 + i * 3;
const ltXp = () => 50 + 5 * (S.lv || 1);
const XP_DAILY = 25, XP_ACH = 40;
const TITLES = [[1, () => L('Новичок')], [3, () => L('Фермер')], [6, () => L('Мельник')], [10, () => L('Пекарь')], [15, () => L('Кондитер')],
  [20, () => L('Мастер')], [30, () => L('Купец')], [40, () => L('Магнат')], [55, () => L('Барон')], [75, () => L('Хлебный король')], [99, () => L('Хлебный император')]];
function lvTitle(l) { let t = TITLES[0][1]; for (const [a, f] of TITLES) if (l >= a) t = f; return t(); }
const newTitleAt = l => TITLES.some(([a]) => a === l && a > 1);
const lvCoins = l => Math.round(Math.max(100 * l, inc.rate * 45));

/* ---------- XP and level-ups ---------- */
function addXP(n, quiet) {
  S.lv = S.lv || 1; S.xp = S.xp || 0;
  if (!n || S.lv >= LV_MAX) return;
  S.xp += Math.round(n);
  if (!quiet) xpFly(Math.round(n));
  const ups = [];
  while (S.lv < LV_MAX && S.xp >= xpNeed(S.lv)) {
    S.xp -= xpNeed(S.lv); S.lv++;
    const coins = quiet ? 0 : lvCoins(S.lv);
    if (!quiet) { giftMoney(coins); if (S.lv % 5 === 0) S.gbuy = (S.gbuy | 0) + 1; }
    ups.push({ l: S.lv, coins });
  }
  if (S.lv >= LV_MAX) S.xp = 0;
  if (ups.length && !quiet) lvUp(ups);
  lvHud();
}
function lvUp(ups) {
  const last = ups[ups.length - 1];
  setTimeout(() => {
    const b = $('bLevel'); if (b) { b.classList.remove('lvup'); void b.offsetWidth; b.classList.add('lvup'); }
    fxConfetti(P.x, P.y - 40, 46); Sfx.play('unlock'); buzz('ok');
    if (INTRO.off) banner(L('Новый уровень!'), L('Уровень ') + last.l + ' · ' + lvTitle(last.l));
    else for (const u of ups) introQueue('lv' + u.l, () => lvCard(u.l, u.coins), 0.2);
  }, 900);
  saveGame();
}
/* stars fly from the player to the level badge */
function xpFly(n) {
  const b = $('bLevel'); if (!b || !b.animate) return;
  const r = b.getBoundingClientRect(), s = worldToScreen(P.x, P.y - 40);
  const bx = r.left + r.width / 2, by = r.top + r.height / 2;
  ftext(P.x, P.y - 70, '+' + n + ' XP', { color: '#ffe066', size: 18, life: 1.3 });
  const k = Math.min(7, 3 + Math.floor(n / 50));
  for (let i = 0; i < k; i++) {
    const e = document.createElement('div'); e.className = 'xpf'; e.textContent = '⭐';
    e.style.left = s.x + 'px'; e.style.top = s.y + 'px';
    document.body.appendChild(e);
    const dx = bx - s.x, dy = by - s.y, jx = rnd(-46, 46), jy = rnd(-70, -30);
    const a = e.animate([
      { transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 },
      { transform: 'translate(calc(-50% + ' + jx + 'px), calc(-50% + ' + jy + 'px)) scale(1.25)', opacity: 1, offset: 0.3 },
      { transform: 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) scale(.5)', opacity: 0.85 },
    ], { duration: 820 + i * 80, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'forwards' });
    a.onfinish = () => { e.remove(); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); if (i === k - 1) Sfx.play('tick'); };
  }
}
function lvHud() {
  const b = $('bLevel'); if (!b || !S) return;
  const l = S.lv || 1, p = l >= LV_MAX ? 100 : Math.round((S.xp || 0) / xpNeed(l) * 100);
  setText('lvNum', String(l));
  if (UI.last.lvP !== p) { UI.last.lvP = p; b.style.setProperty('--p', p); }
}

/* ---------- endless tasks once the story is done ---------- */
const LT_KINDS = ['sell', 'harvest', 'earn', 'orders', 'upg', 'sell', 'crates'];
const upgSum = () => UPG.reduce((a, u) => a + lvl(u.id), 0);
const upgLeft = () => UPG.some(u => upgVisible(u) && lvl(u.id) < u.max);
const ltRound = v => { const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, v))) - 1)); return Math.ceil(v / p) * p; };
function ltTop() {   /* the product this farm sells most of: highest district, the stage the mix favours */
  for (let i = CHAINS.length - 1; i >= 0; i--) {
    const c = S.ch[i]; if (!c.unlocked) continue;
    const st = [CHAINS[i].crop, CHAINS[i].it1, CHAINS[i].it2], ok = [true, c.procs[0].built, c.procs[0].built && c.procs[1].built];
    const mix = (S.mix && S.mix[i]) || [0, 0, 100];
    let best = 0; for (let k = 1; k < 3; k++) if (ok[k] && mix[k] >= mix[best]) best = k;
    return { i, t: st[best] };
  }
  return { i: 0, t: CHAINS[0].crop };
}
function ltCur(t) {
  switch (t.kind) {
    case 'sell': return stat('soldBy', t.item);
    case 'harvest': return S.stats.harvested;
    case 'earn': return S.runEarned;
    case 'orders': return S.stats.orders | 0;
    case 'upg': return upgSum();
    case 'crates': return S.stats.crates | 0;
    case 'region': return S.runEarned;
  }
  return 0;
}
function ltMake() {
  const n = S.ltn | 0, l = S.lv || 1;
  if (n > 0 && n % RG_EVERY === 0) return { kind: 'region', n: regionGoal(), base: S.runEarned };   /* a region challenge (06_regions.js) */
  for (let k = 0; k < LT_KINDS.length; k++) {
    const kind = LT_KINDS[(n + k) % LT_KINDS.length];
    if (kind === 'orders' && !ordersOn()) continue;
    if (kind === 'upg' && !upgLeft()) continue;
    const t = { kind, n: 1 };
    if (kind === 'sell') { const tp = ltTop(); t.item = tp.t; t.ch = tp.i; t.n = 10 + 2 * Math.min(l, 40); }
    else if (kind === 'harvest') { t.ch = ltTop().i; t.n = 40 + 5 * Math.min(l, 60); }
    else if (kind === 'earn') t.n = ltRound(Math.max(500, inc.rate * 150));
    else if (kind === 'orders') t.n = 3 + Math.floor(l / 8);
    else if (kind === 'upg') t.n = 3 + Math.floor(l / 15);
    else if (kind === 'crates') t.n = 2 + Math.floor(l / 25);
    t.base = ltCur(t);
    return t;
  }
  return { kind: 'earn', n: 500, base: S.runEarned };
}
function ltInfo(t) {
  const prog = [Math.min(t.n, Math.max(0, ltCur(t) - t.base)), t.n];
  switch (t.kind) {
    case 'sell': return { text: L('Продай: ') + ITEMS[t.item].n.toLowerCase(), prog, tg: chainHint(t.ch) };
    case 'harvest': return { text: L('Собери урожай'), prog, tg: fieldC(t.ch) };
    case 'earn': return { text: L('Заработай $') + fmt(t.n), prog, tg: null };
    case 'orders': return { text: L('Выполни заказы покупателей'), prog, tg: W.orders.length ? { x: W.orders[0].x, y: W.orders[0].y } : zoneOf(W.market) };
    case 'upg': return { text: L('Купи уровни улучшений'), prog, tg: null, ui: 'shop' };
    case 'crates': return { text: L('Подбери бонус-ящики'), prog, tg: W.crates.length ? { x: W.crates[0].x, y: W.crates[0].y } : null };
    case 'region': return { text: L('Испытание: открой «') + regionNext().name + '»', prog, tg: null };
  }
  return { text: '', prog, tg: null };
}
function ltTick() {
  if (!S.lt) S.lt = ltMake();
  const t = S.lt;
  if (ltCur(t) - t.base < t.n) return false;
  if (t.kind === 'region') { S.ltn = (S.ltn | 0) + 1; S.lt = null; regionDone(); Sfx.play('goal'); fxConfetti(P.x, P.y - 30, 30); addXP(ltXp() * 2); return true; }
  const r = Math.round(Math.max(100 * (S.lv || 1), inc.rate * 20));
  giftMoney(r);
  S.ltn = (S.ltn | 0) + 1; S.lt = null;
  Sfx.play('goal'); fxConfetti(P.x, P.y - 30, 22);
  toast(L('Задание выполнено') + ': +$' + fmt(r), 'good');
  UI.goalPulse();
  addXP(ltXp());
  return true;
}

/* old saves: give the level their progress has already earned, without rewards */
function lvSeed() {
  let xp = 0;
  for (let i = 0; i < Math.min(S.goal, GOALS.length); i++) xp += goalXp(i);
  for (let p = 0; p < (S.prestiges | 0); p++) for (let i = 4; i < GOALS.length; i++) xp += goalXp(i);
  xp += XP_ACH * Object.keys(S.ach || {}).length;
  S.lv = 1; S.xp = 0;
  addXP(xp, true);
}

/* ---------- level card (after a level-up) and level window (tap the badge) ---------- */
function sceneLevel(l) {
  return (c, t) => {
    const g = c.createRadialGradient(150, 80, 10, 150, 80, 190);
    g.addColorStop(0, '#fff3c4'); g.addColorStop(0.5, '#ffcf5a'); g.addColorStop(1, '#f08a24');
    c.fillStyle = g; c.fillRect(0, 0, IW, IH);
    c.save(); c.translate(150, 80); c.rotate(t * 0.35);
    for (let k = 0; k < 16; k++) { c.rotate(TAU / 16); c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-10, -150); c.lineTo(10, -150); c.closePath(); c.fill(); }
    c.restore();
    for (let k = 0; k < 10; k++) {   /* stars burst out and fall back */
      const q = iloop(t + k * 0.21, 2.1), a = k * 0.63 + 0.3, d = 30 + q * 110;
      c.save(); c.globalAlpha = 1 - q; txt(c, '⭐', 150 + Math.cos(a) * d, 80 + Math.sin(a) * d * 0.6 + q * q * 30, 12 + 8 * (1 - q), '#000', null); c.restore();
    }
    const pop = t < 0.6 ? 0.4 + ie(t / 0.6) * 0.75 - Math.sin(t / 0.6 * Math.PI) * 0.1 : 1 + Math.sin(t * 3) * 0.04;
    c.save(); c.translate(150, 80); c.scale(pop, pop);
    circ(c, 0, 4, 46, 'rgba(120,60,0,.25)');
    circ(c, 0, 0, 46, '#b86e0c'); circ(c, 0, 0, 41, '#ffd23f'); circ(c, 0, 0, 33, '#fff2b8');
    txt(c, String(l), 0, 2, l > 9 ? 30 : 36, '#8a4b00', null);
    c.restore();
    iTag(c, lvTitle(l), 150, 144, '#8a4b00');
  };
}
function lvCard(l, coins) {
  const steps = [['💰', '+$' + fmt(coins)], ['📈', L('Доход +2% навсегда · всего +') + Math.round(LV_BONUS * (l - 1) * 100) + '%']];
  if (l % 5 === 0) steps.push(['🌟', L('+1 золотой колос')]);
  if (newTitleAt(l)) steps.push(['🏷️', L('Новое звание: ') + lvTitle(l)]);
  if (l < LV_MAX) steps.push(['🎯', L('До следующего уровня: ') + xpNeed(l) + ' XP']);
  return { tag: L('Новый уровень!'), title: '⭐ ' + L('Уровень ') + l, scene: sceneLevel(l), steps };
}
function openLevel() {
  const l = S.lv || 1, need = xpNeed(l), p = l >= LV_MAX ? 100 : Math.round((S.xp || 0) / need * 100);
  let ahead = '';
  for (let k = l + 1; k <= Math.min(LV_MAX, l + 6); k++) {
    const extra = (k % 5 === 0 ? ' · 🌟' : '') + (newTitleAt(k) ? ' · «' + lvTitle(k) + '»' : '');
    ahead += '<div class="lvrow' + (k % 5 === 0 || newTitleAt(k) ? ' lvhi' : '') + '"><b>' + k + '</b><span>+$' + fmt(lvCoins(k)) + ' · +2%' + extra + '</span></div>';
  }
  showModal('⭐ ' + L('Уровень ') + l + ' · ' + lvTitle(l),
    '<div class="lvbar"><i style="width:' + p + '%"></i><span>' + (l >= LV_MAX ? L('Максимальный уровень!') : fmt(S.xp || 0) + ' / ' + fmt(need) + ' XP') + '</span></div>' +
    '<p class="how">' + L('Бонус уровня: +') + Math.round(LV_BONUS * (l - 1) * 100) + L('% ко всем продажам навсегда') + '</p>' +
    '<h3 class="lvh">' + L('Как получить опыт') + '</h3>' +
    '<div class="lvrow"><b>🎯</b><span>' + L('Задания на карточке сверху: ') + '+' + (GOALS[S.goal] ? goalXp(S.goal) : ltXp()) + ' XP</span></div>' +
    '<div class="lvrow"><b>📅</b><span>' + L('Ежедневные задания: ') + '+' + XP_DAILY + ' XP</span></div>' +
    '<div class="lvrow"><b>🏆</b><span>' + L('Достижения: ') + '+' + XP_ACH + ' XP</span></div>' +
    (l < LV_MAX ? '<h3 class="lvh">' + L('Награды впереди') + '</h3>' + ahead : ''),
    [{ label: L('Отлично!'), cls: 'main' }]);
}
