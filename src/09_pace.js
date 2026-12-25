/* ===== 09 pace: one thing at a time =====
   Crows, the fox, treasure, the weather and the fair used to start whenever their own timer ran out, often together.
   Now a timer that runs out only asks for its turn: an event starts when no other one is running and PACE_GAP seconds of
   peace have passed, and the one that has waited longest goes first. Bonus crates may still drop in between, but not
   while there is something to rescue. A rush is never interrupted by a new event.
   New things also arrive step by step with the districts, and each explains itself once with a card (09_intro.js):
   the opening - mini-games, the rush, crates, the dog, golden finds, about a minute apart; 2nd district - crows, treasure, the fair; 3rd - rain, storms, decorations; 4th - heat waves; animal pens - fox, babies.
   Cards about things that are not urgent keep PACE_CARD seconds apart. Not saved, apart from S.seen. */
const PACE_GAP = 25, PACE_CARD = 45;
const PACE = { gap: 0, card: 0, want: {} };
const known = n => !!(S.ch[n] && S.ch[n].unlocked) || S.prestiges > 0;   /* a second farm knows it all */
const played = s => S.time >= s || known(1);   /* the opening: seconds of play, or the second district if the player is quicker */
const paceUrgent = () => PEST.flock.on || (PEST.fox.on && PEST.fox.st !== 'flee') || WX.type === 'storm' || WX.type === 'heat';
const paceBusy = () => paceUrgent() || !!WX.type || TREAS.on || FAIR.left > 0;
function paceReset() { PACE.gap = 0; PACE.card = 0; PACE.want = {}; }
function paceTick(dt) {
  if (PACE.card > 0) PACE.card -= dt;
  if (paceBusy()) PACE.gap = PACE_GAP; else if (PACE.gap > 0) PACE.gap -= dt;
  for (const k in PACE.want) PACE.want[k] += dt;
}
/* an event asks to start; asking again every frame keeps its place in the queue */
function paceAsk(k) {
  if (PACE.want[k] === undefined) PACE.want[k] = 0;
  if (RUSH.on || PACE.gap > 0 || paceBusy()) return false;
  for (const o in PACE.want) if (o !== k && PACE.want[o] > PACE.want[k]) return false;
  delete PACE.want[k];
  return true;
}
/* a card that can wait: true at most once every PACE_CARD seconds, in a quiet moment */
function paceCard() {
  if (PACE.card > 0 || RUSH.on || paceUrgent() || UI.shopOpen || MINI.open || PLC.on) return false;
  PACE.card = PACE_CARD;
  return true;
}

/* ---------- scenes ---------- */
const iTap = (c, x, y, t) => { const p = iloop(t, 1.3), k = p < 0.4 ? 1 - p / 0.4 * 0.2 : 0.8 + (p - 0.4) / 0.6 * 0.2; c.strokeStyle = 'rgba(255,255,255,' + (1 - p).toFixed(2) + ')'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 8 + p * 20, 0, TAU); c.stroke(); txt(c, '👆', x + 4, y + 13, 26 * k, '#fff', null); };
const iShade = (c, col) => { c.fillStyle = col; c.fillRect(0, 0, IW, IH); };
const iDog = (x, y, st, happy) => ({ x, y, face: 1, walk: T.t, st, bark: 0, happy: happy ? 1 : 0 });
const iBig = (c, x, y, s, fn) => { c.save(); c.translate(x, y); c.scale(s, s); fn(); c.restore(); };
const PSCENE = {
  mini: (c, t) => { iBg(c); iProc(c, 0, 0, 110, 128, 0.95, t); iTap(c, 112, 84, t); const p = iloop(t, 2.6); iPop(c, 205, 120, p); for (let i = 0; i < 3; i++) { star5(c, 185 + i * 30, 66 - (i === 1 ? 8 : 0), 12); c.fillStyle = p * 3.4 > i + 0.4 ? '#ffc21a' : 'rgba(255,255,255,.6)'; c.fill(); } },
  rush: (c, t) => { iBg(c); iSoil(c, 200, 124, 160, CHAINS[0].crop, t); const x = 60 + iloop(t, 1.5) * 200; for (let i = 1; i < 6; i++) circ(c, x - i * 13, 112 - i % 2 * 9, 6 - i, 'rgba(255,210,63,.8)'); ell(c, x, 130, 34, 13, 'rgba(255,210,63,.35)'); iMan(c, x, 132, HERO, true, 1, [CHAINS[0].it2, CHAINS[0].it2, CHAINS[0].it2], 1.2); circ(c, 38, 40, 23, '#fff'); circ(c, 38, 40, 20, '#ffc72c'); txt(c, '⚡', 38, 41, 24, '#7a3d00', null); iTag(c, '×2', 38, 70, '#ff8a3d'); },
  dog: (c, t) => { iBg(c); iMan(c, 105, 134, HERO, false, 1, [], 1.25); iBig(c, 185, 134, 1.7, () => drawDog(c, iDog(0, 0, 'sit', true), t)); const p = iloop(t, 1.6); txt(c, '❤️', 196 + Math.sin(t * 3) * 5, 74 - p * 26, 18 * (1 - p * 0.5), '#fff', null); },
  dig: (c, t) => { iBg(c); const p = iloop(t, 3.4); iBig(c, 180, 132, 1.5, () => { const k = [TREAS.x, TREAS.y, TREAS.dig]; TREAS.x = TREAS.y = 0; TREAS.dig = p > 0.5 ? Math.min(1, (p - 0.5) * 3) : 0; drawTreasure(c, t); [TREAS.x, TREAS.y, TREAS.dig] = k; }); iBig(c, 120, 136, 1.5, () => drawDog(c, iDog(0, 0, 'dig'), t)); const x = 260 - 50 * ie(Math.min(1, p * 2)); iMan(c, x, 138, HERO, p < 0.5, -1, [], 1.15); if (p > 0.83) iPop(c, 180, 100, (p - 0.83) * 5.8, 1.4); },
  gold: (c, t) => { iBg(c); iMan(c, 80, 136, HERO, false, 1, [], 1.25); c.save(); c.translate(195, 74); c.rotate(t * 0.5); c.fillStyle = 'rgba(255,214,80,.4)'; for (let i = 0; i < 10; i++) { c.rotate(TAU / 10); c.beginPath(); c.moveTo(0, 0); c.lineTo(78, -11); c.lineTo(78, 11); c.closePath(); c.fill(); } c.restore(); circ(c, 195, 74, 41, '#ffc72c'); circ(c, 195, 74, 36, '#fff8dc'); c.drawImage(goldIcon([CHAINS[0].crop, CHAINS[0].it2, CHAINS[1].it2][Math.floor(t / 1.2) % 3], true), 165, 44 + Math.sin(t * 3) * 2, 60, 60); iTag(c, '+1%', 195, 126, '#2fa35a'); },
  deco: (c, t) => { iBg(c); iBig(c, 82, 136, 1.05, () => drawDeco(c, 'gazebo', 0, 0)); iBig(c, 222, 140, 1.05, () => drawDeco(c, 'fountain', 0, 0)); iBig(c, 158, 146, 1.2, () => drawDeco(c, 'flowers', 0, 0)); iBig(c, 278, 132, 1.1, () => drawDeco(c, 'lantern', 0, 0)); iTag(c, '+1%', 158, 40, '#e0568f'); },
  crow: (c, t) => { iBg(c); iSoil(c, 105, 126, 170, CHAINS[0].crop, t); const p = iloop(t, 3.6), off = p > 0.62 ? (p - 0.62) / 0.38 : 0; [[60, 0], [112, 1.3], [158, 2.2]].forEach(([x, h]) => iBig(c, x - off * 60, 122 - off * 130, 1.45, () => drawCrow(c, { x: 0, y: 0, z: off ? 5 : 0, st: off ? 'off' : 'peck', ph: t + h, face: off ? -1 : 1 }, t))); iMan(c, 285 - 90 * ie(Math.min(1, p / 0.62)), 138, HERO, p < 0.62, -1, [], 1.15); if (off) iPop(c, 200, 92, off, 1.2); },
  fox: (c, t) => { iBg(c); iSoil(c, 215, 126, 150, CHAINS.find(x => x.animal === 'hen').crop, t); iShade(c, 'rgba(20,34,80,.5)'); circ(c, 38, 28, 13, '#fff6d0'); circ(c, 44, 24, 12, '#5f7fa8'); const p = iloop(t, 3.8), f = p > 0.6; iBig(c, f ? 105 - (p - 0.6) * 420 : 30 + p * 125, 140, 1.5, () => drawFox(c, { x: 0, y: 0, st: f ? 'flee' : 'sneak', ph: t, face: f ? -1 : 1 })); if (p > 0.4) iMan(c, 285 - Math.min(1, (p - 0.4) * 5) * 105, 142, HERO, p < 0.6, -1, [], 1.1); },
  storm: (c, t) => { iBg(c); iSoil(c, 165, 122, 210, CHAINS[0].crop, t); const p = iloop(t, 4), k = clamp((p - 0.3) / 0.25, 0, 1); iShade(c, 'rgba(28,42,74,.36)'); if (k > 0) { rr(c, 58, 94, 214 * k, 40, 6); c.fillStyle = 'rgba(62,142,208,.88)'; c.fill(); for (let i = 0; i < 6 * k; i++) { c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(66 + i * 35, 94, 12, 40); } } c.strokeStyle = 'rgba(210,228,255,.7)'; c.lineWidth = 1.6; c.beginPath(); for (let i = 0; i < 34; i++) { const y = (i * 47 + t * 330) % 175 - 10, x = (i * 71 - t * 90 % 330 + 660) % 330; c.moveTo(x, y); c.lineTo(x - 5, y + 11); } c.stroke(); txt(c, '⛈️', 255, 30, 34, '#fff', null); iMan(c, 20 + 34 * Math.min(1, p * 4), 146, HERO, p < 0.25, 1, [], 1.1); if (k >= 1) txt(c, '✓', 165, 112, 30, '#fff', 'rgba(20,60,100,.8)'); },
  heat: (c, t) => { iBg(c); iShade(c, 'rgba(255,150,40,.24)'); circ(c, 262, 28, 20 + Math.sin(t * 3) * 2, '#ffd23f'); iProc(c, 0, 1, 130, 130, 0.95, t); const p = iloop(t, 4), h = p < 0.6 ? 0.3 + p : Math.max(0.05, 0.9 - (p - 0.6) * 4); c.fillStyle = 'rgba(20,32,24,.75)'; rr(c, 90, 20, 80, 13, 6); c.fill(); c.fillStyle = h > 0.6 ? '#ff5b3a' : h > 0.35 ? '#ffb02e' : '#5bd46b'; rr(c, 92, 22, Math.max(6, 76 * h), 9, 4); c.fill(); iMan(c, 285 - 70 * ie(clamp((p - 0.3) / 0.3, 0, 1)), 142, HERO, p > 0.3 && p < 0.6, -1, [], 1.15); },
  baby: (c, t) => { iBg(c); const p = iloop(t, 3.4), hap = p > 0.6; iBig(c, 175, 138, 2.1, () => drawBaby(c, 'cow', { x: 0, y: 0, face: -1, wk: 0, moving: false, hop: hap ? iloop(t, 0.6) : 0, joy: hap ? 1 : 0, k: hap ? 0 : clamp((p - 0.3) / 0.3, 0, 1) }, { n: 0, c: 0, w: hap ? 9 : 0 }, t)); iMan(c, 40 + 60 * ie(Math.min(1, p / 0.3)), 142, HERO, p < 0.3, 1, [], 1.25); if (hap) for (let i = 0; i < 3; i++) txt(c, '❤️', 150 + i * 26, 80 - iloop(t + i * 0.4, 1.2) * 34, 14, '#fff', null); },
};
const pcard = (ic, title, scene, steps) => () => ({ tag: L('Новое!'), title: ic + ' ' + title, scene: PSCENE[scene], steps });
/* old: how to tell that a player from before these cards has already met it */
INTROS.push(
  { id: 'p_crow', when: () => PEST.flock.on && PEST.flock.landed, delay: 0.2, old: () => (S.stats.scared | 0) + (S.stats.pecked | 0) > 0, card: pcard('🐦‍⬛', L('Вороны'), 'crow', [['🌾', L('Вороны прилетают клевать спелый урожай')], ['🏃', L('Беги к ним: улетят, как только подойдёшь')], ['💰', L('За это дают монеты')]]) },
  { id: 'p_fox', when: () => PEST.fox.on && PEST.fox.st === 'sneak', delay: 0.6, old: () => (S.stats.foxStole | 0) > 0, card: pcard('🦊', L('Лиса'), 'fox', [['🌙', L('Ночью лиса крадётся к загонам')], ['🐶', L('Бублик лает и задерживает её')], ['🏃', L('Прогони её, пока она не утащила добычу')]]) },
  { id: 'p_storm', when: () => WX.type === 'storm', delay: 1.6, old: () => life('wx') > 0, card: pcard('⛈️', L('Гроза'), 'storm', [['⚠️', L('Сначала предупреждение, потом молнии бьют по урожаю')], ['🏃', L('Постой на каждом мигающем поле: оно накроется')], ['🌱', L('После дождя всё растёт быстрее')]]) },
  { id: 'p_heat', when: () => WX.type === 'heat', delay: 1.6, old: () => life('wx') > 1, card: pcard('🥵', L('Жара'), 'heat', [['🔥', L('Печи греются втрое быстрее')], ['🏃', L('Подойди к печи, чтобы она остыла')], ['💰', L('В жару покупатели дают больше чаевых')]]) },
  { id: 'p_baby', when: () => { for (const k in S.baby) if (babyPen(k) && babyWants(S.baby[k])) return true; return false; }, delay: 0.3, old: () => life('baby') > 0, card: pcard('🍼', L('Малыш'), 'baby', [['💭', L('Облачко показывает, чего он хочет')], ['🧍', L('Постой рядом секунду')], ['📈', L('После четырёх раз он вырастет, а загон станет работать быстрее')]]) },
  { id: 'p_dig', when: () => TREAS.on, delay: 1, old: () => life('dig') > 0, card: pcard('🐾', L('Клад'), 'dig', [['🐶', L('Бублик учуял клад: беги за ним')], ['⛏️', L('Постой на месте клада, чтобы выкопать')], ['💰', L('Внутри монеты или золотая находка')]]) },
  { id: 'p_mini', when: () => S.ch[0].procs[0].built && played(100) && paceCard(), delay: 0.3, old: () => (S.stats.mgPlayed | 0) > 0, card: pcard('🎮', L('Мини-игры'), 'mini', [['👆', L('Нажми на любой цех, чтобы сыграть')], ['⭐', L('Три звезды: цех работает на 10% быстрее')], ['💰', L('Каждая игра приносит монеты')]]) },
  { id: 'p_rush', when: () => RUSH.ready && paceCard(), delay: 0.4, old: () => life('rush') > 0, card: pcard('⚡', L('Аврал'), 'rush', [['🧺', L('Работа своими руками заряжает молнию')], ['⚡', L('Нажми на неё: 12 секунд скорости')], ['💰', L('Всё, что продашь сам, стоит вдвое больше')]]) },
  { id: 'p_dog', when: () => DOG.on && paceCard(), delay: 0.3, old: () => S.dogMet && known(1), card: pcard('🐶', L('Пёс Бублик'), 'dog', [['🐾', L('Бублик теперь живёт на ферме и ходит за тобой')], ['❤️', L('Нажми на него, чтобы погладить')]]) },
  { id: 'p_gold', when: () => albCount() > 0 && paceCard(), delay: 3, old: () => albCount() > 0, card: pcard('📖', L('Золотые находки'), 'gold', [['✨', L('Изредка попадаются золотые товары')], ['📈', L('Каждый новый: +1% к доходу навсегда')], ['📖', L('Все они в книге фермера внизу экрана')]]) },
  { id: 'p_deco', when: () => (S.ch[2].procs[0].built || S.prestiges > 0) && paceCard(), delay: 0.5, old: () => !!S.decoSeen, card: pcard('🏡', L('Украшения'), 'deco', [['📖', L('Открой книгу фермера, вкладка «Декор»')], ['🌿', L('Ставь украшения на любую свободную траву')], ['💰', L('Уютная ферма: покупатели дают больше чаевых')]]) },
);
