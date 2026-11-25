/* ===== 44 seasonal event: Hanukkah (Ханука) =====
   During the eight nights a doughnut stand opens beside the market and bakes sufganiyot from flour (+ jam once the berry
   district is open). Helpers bring the ingredients; the player sells the doughnuts, which are worth a lot, and fills
   holiday tasks. A hanukkiah by the market lights one more candle each night. Dates from hebcal.com. */
const HANUKKAH = [['2026-12-04', '2026-12-12'], ['2027-12-24', '2028-01-01'], ['2028-12-12', '2028-12-20']];
const EV = { on: false, night: 0, id: '', preview: false, shown: false };
const EV_TASKS = [[20, 2], [100, 4], [300, 8]];   /* doughnuts sold, golden ears */
const STAND = { x: 150, y: -46, w: 84, h: 40, zx: 152, zy: 20 };   /* right of the market, clear of pads and future buildings */
const daysBetween = (a, b) => { const p = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((p(b) - p(a)) / 864e5); };

function evWindow() {
  const t = dayKey();
  if (/[?&]event=hanukkah\b/.test(location.search) || EV.preview) return { id: 'preview', night: 3 };
  for (const [a, b] of HANUKKAH) if (t >= a && t <= b) return { id: a.slice(0, 4), night: Math.min(8, daysBetween(a, t) + 1) };
  return null;
}
/* doughnuts are worth more than the best product the player makes now */
function evValue() {
  for (let i = CHAINS.length - 1; i >= 0; i--) {
    const c = CHAINS[i], s = S.ch[i];
    if (s.procs[1].built) return Math.round(ITEMS[c.it2].v * 1.5);
    if (s.procs[0].built) return Math.round(ITEMS[c.it1].v * 1.5);
  }
  return 60;
}
function makeStand() {
  const st = S.ev.stand;
  return {
    ch: -1, k: 0, c: { press: '#5b8def' }, x: STAND.x, y: STAND.y, w: STAND.w, h: STAND.h, zx: STAND.zx, zy: STAND.zy, zr: 46,
    st, inType: 'flour', outType: 'sufgan', inCap: 60, outCap: 100, exType: S.ch[1].unlocked ? 'jam' : null, exCap: 60,
    style: 'stand', name: L('Пончиковая'), hs: null, ev: true,
    ang: 0, working: false, spawn: 0, pulse: 0, smokeT: 0, full: 0,
    fp: { x0: STAND.x - STAND.w / 2, y0: STAND.y - STAND.h / 2, x1: STAND.x + STAND.w / 2, y1: STAND.y + STAND.h / 2 },
  };
}
/* all workshops the game loops over, the stand included while the event runs */
const allProcs = () => { const a = W.procs.flat(); if (W.ev) a.push(W.ev); return a; };

function evTick() {
  const w = evWindow();
  EV.on = !!w; EV.night = w ? w.night : 0;
  ITEMS.sufgan.v = evValue();
  if (!w) { if (W.ev) W.ev = null; const b0 = $('bEvent'); if (b0) b0.style.display = 'none'; return; }
  if (!S.ev || S.ev.id !== w.id) S.ev = { id: w.id, sold: 0, got: [], stand: { built: true, in: 0, in2: 0, out: 0, prog: 0 } };
  if (!W.ev) {
    W.ev = makeStand();
    W.trees = W.trees.filter(t => t.ch >= 0 || (dist(t.x, t.y, STAND.x, STAND.y) > 80 && dist(t.x, t.y, STAND.zx, STAND.zy) > 85));   /* room for the stand */
  }
  W.ev.exType = S.ch[1].unlocked ? 'jam' : null;
  if (running && !EV.shown) {   /* once per session, as soon as the player is in the game */
    EV.shown = true;
    setTimeout(() => { banner(L('Ханука!'), L('Пончиковая открылась у рынка')); Sfx.play('unlock'); }, 900);
  }
  /* holiday tasks pay out by themselves */
  EV_TASKS.forEach(([n, ears], i) => {
    if (S.ev.got[i] || S.ev.sold < n) return;
    S.ev.got[i] = 1; S.gbuy = (S.gbuy | 0) + ears;
    const cash = Math.round(Math.max(500, incomeNow() * 120 * (i + 1)));
    giftMoney(cash);
    banner('🕎 ' + L('Задание Хануки!'), '+' + ears + ' 🌟 · +$' + fmt(cash)); fxConfetti(P.x, P.y - 40, 40); Sfx.play('unlock');
    saveGame();
  });
  const b = $('bEvent'); if (b) b.style.display = '';
}
function evSold(t) { if (t === 'sufgan' && S.ev && EV.on) S.ev.sold++; }
function openEvent() {
  const n = EV.night;
  let h = '<div class="evhero">🕎 <b>' + L('Ночь ') + n + L(' из 8') + '</b></div>' +
    '<p class="how">' + L('Праздник огней! Каждый вечер на ханукии у рынка загорается новая свеча.') + '</p>' +
    '<p class="how">' + L('Пончиковая у рынка печёт суфганийот из муки') + (S.ch[1].unlocked ? L(' и джема') : '') + L('. Помощники сами приносят продукты, а ты продаёшь пончики на рынке: сейчас один стоит $') + fmt(ITEMS.sufgan.v) + '.</p>' +
    '<div class="dsec">' + L('Задания Хануки') + '</div>';
  EV_TASKS.forEach(([target, ears], i) => {
    const got = S.ev.got[i], f = clamp(S.ev.sold / target, 0, 1);
    h += '<div class="dq' + (got ? ' cl' : '') + '"><div class="ic">🍩</div><div class="mid"><div class="nm">' + L('Продай пончики') + '</div><div class="bar"><i style="width:' + (f * 100) + '%"></i></div><div class="ef">' + Math.min(S.ev.sold, target) + ' / ' + target + '</div></div>' +
      (got ? '<span class="dok">✓</span>' : '<span class="drew">+' + ears + ' 🌟</span>') + '</div>';
  });
  showModal('🕎 ' + L('Ханука'), h, [{ label: L('Закрыть'), cls: 'main' }]);
}
