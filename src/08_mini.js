/* ===== 08 mini-games: tap a workshop (or stand at an animal pen and tap it) to work the craft yourself =====
   Each building gets a game about what it really does:
     mill   - hold the millstone, release when the flour is fine enough; wind changes the pace; flick stones out first
     oven   - keep the oven in its heat window and pull each loaf when it is golden (more loaves later)
     vat    - set the heat (the pot follows slowly), skim the foam before it boils over, do not scorch
     press  - hold to build pressure in the flow band, do not burst the press, swap the jug before it overflows
     spin   - the same with thread tension and spools (spinning mill, tailor)
     smoke  - stoke the fire, move items between racks so they cure evenly, pull them before they dry out
     hive   - calm the bees with smoke (not too much), take full frames only while they are calm, chase off wasps
     pen    - gather eggs, milk, wool... calmly: fast tapping spooks the animals, a cranky one kicks, eggs crack
   Every game runs ~30-36 s in three stages that tighten windows and add hazards. Mistakes cost points and a short
   setback; clean streaks raise the payout (up to +50 %). Closing early pays nothing. Each building: 60 s cooldown.
   All drawing happens in a 100 x 100 space on the game's own small canvas. */
const MG_COOLDOWN = 60;
const MG_TITLE = {
  mill: () => L('Мели зерно'), oven: () => L('Выпекай'), vat: () => L('Вари и снимай пену'), press: () => L('Дави без перегрузки'),
  spin: () => L('Пряди нить'), smoke: () => L('Копти ровно'), hive: () => L('Успокой пчёл и собери мёд'), pen: () => L('Собери, не пугая животных'),
};
const MG_HINT = {
  mill: () => L('Держи жернов, отпусти в зелёной зоне. Убирай камни'),
  oven: () => L('Держи огонь в зелёной зоне, доставай румяное'),
  vat: () => L('Огонь справа, пену снимай пальцем'),
  press: () => L('Держи давление в зелёной зоне, меняй банку'),
  spin: () => L('Держи натяжение ровным, меняй катушку'),
  smoke: () => L('Подкидывай дрова, двигай сырое, снимай готовое'),
  hive: () => L('Дым успокаивает пчёл, но не перестарайся'),
  pen: () => L('Не торопись: частые касания пугают. Гладь животных'),
};
/* which game each workshop plays: by district and stage; the style is only a fallback */
const MG_CRAFT = {
  wheat: ['mill', 'oven'], berry: ['vat', 'oven'], pumpkin: ['press', 'oven'], flowers: ['hive', 'oven'], cocoa: ['vat', 'oven'],
  sunflower: ['oven', 'press'], hens: ['vat', 'oven'], cows: ['vat', 'oven'], sheep: ['spin', 'spin'], fish: ['smoke', 'press'],
  pigs: ['smoke', 'oven'], horses: ['mill', 'press'],
};
const MG_STYLE = { windmill: 'mill', house: 'oven', stand: 'oven', cauldron: 'vat', vat: 'vat', barn: 'vat', press: 'press', smoke: 'smoke', hives: 'hive' };
function craftOf(pr) {
  if (pr.pen) return pr.f && pr.f.c.animal === 'hen' ? 'chutes' : 'pen';   /* the coop: eggs come down chutes */
  const c = CHAINS[pr.ch], m = c && MG_CRAFT[c.id];
  return (m && m[pr.k]) || MG_STYLE[pr.style] || 'oven';
}
const MINI = { open: false, done: false, pr: null, kind: '', st: null, cv: null, c: null, raf: 0, last: 0, box: null };

/* ---------- shared pieces ---------- */
function mgBase(dur, goal) { return { time: dur, dur, e: 0, stage: 0, pts: 0, goal, streak: 0, best: 0, bad: 0, fl: null, stall: 0, hold: false }; }
function mgFlash(st, s, good) { st.fl = { t: 1, s, good }; }
function mgGood(st, pts, s) { st.pts += pts; st.streak++; st.best = Math.max(st.best, st.streak); if (s) mgFlash(st, s, true); }
function mgBad(st, pts, s, stall) { st.pts = Math.max(0, st.pts - pts); st.streak = 0; st.bad++; st.hold = false; if (stall) st.stall = Math.max(st.stall, stall); mgFlash(st, s, false); }
/* the clock and the stages; true when time is up */
function mgTick(st, dt) {
  st.time -= dt; st.e += dt;
  const sg = st.e < st.dur / 3 ? 0 : st.e < st.dur * 2 / 3 ? 1 : 2;
  if (sg > st.stage) { st.stage = sg; mgFlash(st, L('Этап ') + (sg + 1) + L(': быстрее!'), true); }
  if (st.fl) { st.fl.t -= dt; if (st.fl.t <= 0) st.fl = null; }
  if (st.stall > 0) st.stall = Math.max(0, st.stall - dt);
  return st.time <= 0;
}
const inR = (x, y, cx, cy, r) => (x - cx) * (x - cx) + (y - cy) * (y - cy) < r * r;
function mgText(c, s, x, y, size, col, align) { c.font = 'bold ' + size + 'px system-ui, sans-serif'; c.textAlign = align || 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y); }
function mgBtn(c, x, y, r, col, on) { circ(c, x, y + 0.8, r, 'rgba(0,0,0,.18)'); circ(c, x, y, r * (on ? 0.94 : 1), col); circ(c, x - r * 0.3, y - r * 0.35, r * 0.35, 'rgba(255,255,255,.35)'); }
/* a vertical gauge with a green band and a value marker */
function mgGauge(c, x, y0, y1, v, lo, hi, w) {
  w = w || 5; const h = y1 - y0, Y = t => y1 - h * clamp(t, 0, 1);
  c.fillStyle = 'rgba(0,0,0,.15)'; rr(c, x - w / 2, y0, w, h, w / 2); c.fill();
  if (hi > lo) { c.fillStyle = '#6fd36a'; c.fillRect(x - w / 2, Y(hi), w, Y(lo) - Y(hi)); }
  c.fillStyle = v > hi ? '#ff5b4a' : v >= lo ? '#2f8a4d' : '#7a4a22'; rr(c, x - w / 2 - 1.5, Y(v) - 1.2, w + 3, 2.4, 1.2); c.fill();
}
function mgHud(c, st, kind) {
  c.fillStyle = 'rgba(255,255,255,.75)'; rr(c, 2, 2, 96, 9, 4); c.fill();
  mgText(c, Math.ceil(Math.max(0, st.time)) + ' s', 7, 6.7, 4.2, '#2b2420', 'left');
  mgText(c, L('Очки: ') + (Math.round(st.pts * 10) / 10) + ' / ' + st.goal, 50, 6.7, 4.2, '#2b2420');
  if (st.streak >= 2) mgText(c, L('Серия ×') + st.streak, 93, 6.7, 4, '#c25a12', 'right');
  if (st.fl) { c.globalAlpha = clamp(st.fl.t * 2, 0, 1); c.fillStyle = st.fl.good ? 'rgba(47,138,77,.92)' : 'rgba(200,60,45,.92)'; rr(c, 18, 13, 64, 8, 4); c.fill(); mgText(c, st.fl.s, 50, 17.2, 4.2, '#fff'); c.globalAlpha = 1; }
  if (st.e < 6) {   /* the hint shrinks to fit: English and Hebrew can run longer */
    const h = MG_HINT[kind](); c.font = 'bold 3.3px system-ui, sans-serif'; const sz = Math.min(3.3, 3.3 * 88 / Math.max(1, c.measureText(h).width));
    c.fillStyle = 'rgba(255,250,240,.9)'; rr(c, 4, 92, 92, 7, 3); c.fill(); mgText(c, h, 50, 95.6, sz, '#7a4a22');
  }
  if (st.stall > 0) { c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(0, 22, 100, 70); }
}
const MG_LIQ = { jam: '#d6334a', choco: '#6b3b22', mayo: '#fff1b0', cheese: '#f4d77a' };

/* ---------- the games ---------- */
const MG = {
  mill: {
    bands: [[0.62, 0.88], [0.68, 0.86], [0.72, 0.84]],
    init(cx) { const st = Object.assign(mgBase(32, 7), { out: cx.out, fine: 0, wind: 1, gust: 0, stone: false, ang: 0, H: 0 }); return st; },
    batch(st) { st.fine = 0; st.stone = st.stage >= 1 && Math.random() < (st.stage === 1 ? 0.3 : 0.45); },
    update(st, dt) {
      if (mgTick(st, dt)) return true;
      st.gust = Math.max(0, st.gust - dt);
      if (st.stage >= 1 && !st.gust && Math.random() < dt * 0.25 * st.stage) st.gust = 1.5;
      st.wind = (1 + 0.25 * Math.sin(st.e * 1.3)) * (st.gust ? 1.6 : 1);
      if (st.stall || !st.hold) { st.H = Math.max(0, st.H - dt * 0.35); return false; }   /* resting stones cool down */
      if (st.stone) { mgBad(st, 0.5, L('Камень! Жернов треснул'), 1.5); MG.mill.batch(st); return false; }
      st.fine += dt * 0.36 * st.wind * (1 + 0.25 * st.stage); st.ang += dt * 4 * st.wind;
      st.H += dt * (0.2 + 0.08 * st.stage) * st.wind;
      if (st.H >= 1) { mgBad(st, 0.4, L('Жернова перегрелись!'), 1.5); st.H = 0.55; return false; }
      if (st.fine > 1.15) { mgBad(st, 0.3, L('Перемолото!'), 1); MG.mill.batch(st); }
      return false;
    },
    down(st, x, y) {
      if (st.stall) return;
      if (st.stone && inR(x, y, 80, 32, 10)) { st.stone = false; st.pts += 0.1; mgFlash(st, L('Камень убран'), true); return; }
      if (inR(x, y, 88, 84, 9)) { MG.mill.bag(st); return; }
      if (inR(x, y, 45, 62, 27)) st.hold = true;
    },
    up(st) { st.hold = false; },   /* letting go pauses the stones so they can cool */
    bag(st) {
      if (st.fine < 0.25) { mgFlash(st, L('Ещё рано'), false); return; }
      st.hold = false;
      const [lo, hi] = MG.mill.bands[st.stage];
      if (st.fine >= lo && st.fine <= hi) mgGood(st, 1, L('Мешок: ') + ITEMS[st.out].n + '!');
      else { st.pts += 0.35; st.streak = 0; mgFlash(st, st.fine < lo ? L('Крупно') : L('Мелковато'), false); }
      MG.mill.batch(st);
    },
    draw(c, st) {
      const [lo, hi] = MG.mill.bands[st.stage];
      c.fillStyle = '#e9dcc0'; rr(c, 16, 36, 58, 50, 6); c.fill();
      c.save(); c.translate(45, 62); c.rotate(st.ang);
      circ(c, 0, 0, 24, '#a3a9a5'); circ(c, 0, 0, 20, '#c4cac6'); c.strokeStyle = '#8a908c'; c.lineWidth = 1.2;
      for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(k) * 20, Math.sin(k) * 20); c.stroke(); }
      circ(c, 0, 0, 4, '#6b625c'); c.restore();
      if (st.hold) circ(c, 45, 62, 26, 'rgba(255,255,255,.12)');
      c.fillStyle = '#9b6a3a'; c.beginPath(); c.moveTo(70, 24); c.lineTo(90, 24); c.lineTo(84, 40); c.lineTo(76, 40); c.closePath(); c.fill();   /* hopper */
      drawItem(c, 'wheat', 80, 28, 0.4);
      if (st.stone) { ell(c, 80, 32, 5, 3.6, '#7d8380'); ell(c, 79, 31, 2.4, 1.5, '#a3a9a5'); }
      mgGauge(c, 95, 44, 74, st.fine / 1.15, lo / 1.15, hi / 1.15, 4);
      mgBtn(c, 88, 84, 8, '#e9dcc0', false); drawItem(c, st.out, 88, 84, 0.45);   /* tap the sack to bag the flour */
      /* millstone heat */
      c.fillStyle = 'rgba(0,0,0,.15)'; rr(c, 22, 88, 46, 3, 1.5); c.fill();
      c.fillStyle = st.H > 0.75 ? '#ff3b2a' : st.H > 0.5 ? '#ff9d2e' : '#ffd23f'; rr(c, 22, 88, 46 * clamp(st.H, 0, 1), 3, 1.5); c.fill();
      mgText(c, L('Нагрев'), 18, 89.5, 3, '#7a4a22', 'right');
      /* wind vane: arrows that grow with the wind */
      mgText(c, '≋', 10, 28, 6 + st.wind * 3, st.gust ? '#2f6fd6' : '#5a8fd6');
      mgText(c, L('Ветер'), 10, 34, 3, '#5a6b7a');
    },
  },
  oven: {
    bands: [[0.42, 0.72], [0.48, 0.7], [0.52, 0.68]],
    init(cx) { return Object.assign(mgBase(35, 9), { out: cx.out, T: 0.35, slots: [{ b: 0, ch: 0, w: 0 }, { b: 0, ch: 0, w: 0.6 }] }); },
    xs: n => (n === 2 ? [33, 67] : [22, 50, 78]),
    update(st, dt) {
      if (mgTick(st, dt)) return true;
      if (st.stage === 2 && st.slots.length < 3) st.slots.push({ b: 0, ch: 0, w: 0.5 });
      const [lo, hi] = MG.oven.bands[st.stage];
      st.T = clamp(st.T + (st.hold && !st.stall ? 0.55 : -[0.12, 0.16, 0.2][st.stage]) * dt, 0, 1);
      for (const s of st.slots) {
        if (s.w > 0) { s.w = Math.max(0, s.w - dt); continue; }
        if (st.T >= lo) s.b += dt * 0.2 * (1 + 0.15 * st.stage) * (st.T > hi ? 1.3 : 1);
        if (st.T > hi) s.ch += (st.T - hi) * 2.2 * dt;
        if (s.b > 1.45 || s.ch > 1) { mgBad(st, 0.3, L('Сгорело!')); s.b = 0; s.ch = 0; s.w = 0.8; }
      }
      return false;
    },
    down(st, x, y) {
      if (st.stall) return;
      if (inR(x, y, 15, 82, 12)) { st.hold = true; return; }
      const xs = MG.oven.xs(st.slots.length);
      st.slots.forEach((s, k) => {
        if (s.w > 0 || !inR(x, y, xs[k], 52, 12)) return;
        if (s.b >= 0.85 && s.b <= 1.08 && s.ch < 0.3) mgGood(st, 1, L('Румяный!'));
        else if (s.b >= 0.7 && s.b <= 1.2 && s.ch < 0.6) { st.pts += 0.6; st.streak = 0; mgFlash(st, L('Сойдёт'), false); }
        else mgBad(st, 0, s.b < 0.7 ? L('Сырое!') : L('Подгорело!'));
        s.b = 0; s.ch = 0; s.w = 0.6;
      });
    },
    up(st) { st.hold = false; },
    draw(c, st) {
      const [lo, hi] = MG.oven.bands[st.stage];
      c.fillStyle = '#b5513f'; rr(c, 8, 30, 84, 46, 8); c.fill(); c.fillStyle = '#2b1d18'; rr(c, 12, 36, 76, 34, 6); c.fill();
      c.fillStyle = 'rgba(255,' + Math.round(140 + 60 * (1 - st.T)) + ',60,' + (0.15 + st.T * 0.35) + ')'; rr(c, 12, 36, 76, 34, 6); c.fill();   /* glow */
      const xs = MG.oven.xs(st.slots.length);
      st.slots.forEach((s, k) => {
        if (s.w > 0) return;
        drawItem(c, st.out, xs[k], 52, 0.75);
        const raw = clamp(1 - s.b / 0.85, 0, 1) * 0.55, dark = clamp(s.ch + Math.max(0, s.b - 1.08) * 2, 0, 0.85);
        if (raw > 0.02) { c.fillStyle = 'rgba(255,248,230,' + raw + ')'; circ(c, xs[k], 52, 9, c.fillStyle); }
        if (dark > 0.02) circ(c, xs[k], 52, 9, 'rgba(40,20,10,' + dark + ')');
        c.strokeStyle = s.b >= 0.85 && s.b <= 1.08 ? '#ffd23f' : 'rgba(255,255,255,.4)'; c.lineWidth = 1.6; c.beginPath(); c.arc(xs[k], 52, 11, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(s.b / 1.08, 0, 1)); c.stroke();
      });
      /* temperature gauge along the top of the oven */
      c.fillStyle = 'rgba(0,0,0,.25)'; rr(c, 14, 24, 72, 4, 2); c.fill(); c.fillStyle = '#6fd36a'; c.fillRect(14 + 72 * lo, 24, 72 * (hi - lo), 4);
      c.fillStyle = st.T > hi ? '#ff3b2a' : '#fff'; rr(c, 14 + 72 * st.T - 1, 22.5, 2, 7, 1); c.fill();
      mgBtn(c, 15, 82, 9, st.hold ? '#ff8a3d' : '#e0442f', st.hold);
      c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(15, 76); c.quadraticCurveTo(20, 82, 17, 87); c.lineTo(13, 87); c.quadraticCurveTo(10, 82, 15, 76); c.fill();
      mgText(c, L('Жар'), 30, 82, 3.6, '#7a4a22', 'left');
    },
  },
  vat: {
    init(cx) { const st = Object.assign(mgBase(34, 9), { out: cx.out, set: 0.4, temp: 0.3, p: 0, sc: 0, foam: [], drag: false, mid: 0.55, need: 0, stir: false, sa: 0, spoon: 0 }); return st; },
    band(st) { const w = [0.26, 0.2, 0.15][st.stage]; return [st.mid - w / 2, st.mid + w / 2]; },
    batch(st) { st.p = 0; st.sc = 0; st.foam.length = 0; st.mid = 0.4 + Math.random() * 0.3; },
    update(st, dt) {
      if (mgTick(st, dt)) return true;
      if (st.stage === 2) st.mid = clamp(st.mid + Math.sin(st.e * 1.1) * dt * 0.05, 0.3, 0.75);   /* the recipe wanders late on */
      st.temp += (st.set - st.temp) * dt * 0.6;   /* the pot answers slowly */
      if (st.stall) return false;
      const [lo, hi] = MG.vat.band(st);
      if (st.temp >= lo && st.temp <= hi) st.p += dt * 0.11 * (1 + 0.2 * st.stage);
      st.need = Math.min(1.2, st.need + dt * (0.18 + 0.06 * st.stage));   /* the berries settle and stick unless stirred */
      if (st.need >= 1) st.sc += dt * 0.5;
      if (st.temp > hi) st.sc += (st.temp - hi) * dt * 2.5;
      if (st.sc >= 1) { mgBad(st, 0.6, L('Пригорело!'), 1); MG.vat.batch(st); return false; }
      if (Math.random() < dt * st.temp * (0.9 + 0.6 * st.stage)) st.foam.push({ x: 28 + Math.random() * 36, y: 50 + Math.random() * 14, r: 1.5 });
      for (const f of st.foam) f.r = Math.min(5, f.r + dt * 1.2);
      if (st.foam.length > 6) { mgBad(st, 0.4, L('Убежало!'), 0.8); st.foam.length = 0; st.p = Math.max(0, st.p - 0.15); }
      if (st.p >= 1) { mgGood(st, 2, L('Партия готова!')); MG.vat.batch(st); }
      return false;
    },
    down(st, x, y) {
      if (x > 78 && y > 22 && y < 90) { st.drag = true; st.set = clamp(1 - (y - 26) / 60, 0, 1); return; }
      if (st.stall) return;
      const i = st.foam.findIndex(f => inR(x, y, f.x, f.y - 10, f.r + 3));
      if (i >= 0) { st.foam.splice(i, 1); st.pts += 0.08; return; }
      if (((x - 46) / 30) ** 2 + ((y - 50) / 16) ** 2 < 1) { st.stir = true; st.sa = Math.atan2(y - 50, x - 46); }   /* start stirring */
    },
    move(st, x, y) {
      if (st.drag) { st.set = clamp(1 - (y - 26) / 60, 0, 1); return; }
      if (!st.stir) return;
      const a = Math.atan2(y - 50, x - 46); let d = a - st.sa; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
      st.sa = a; st.spoon = a; st.need = Math.max(0, st.need - Math.abs(d) * 0.09);
    },
    up(st) { st.drag = false; st.stir = false; },
    draw(c, st) {
      const [lo, hi] = MG.vat.band(st), liq = MG_LIQ[st.out] || '#e9b46a';
      ell(c, 46, 80, 32, 6, 'rgba(0,0,0,.2)'); c.fillStyle = '#8a949d'; rr(c, 16, 40, 60, 40, 10); c.fill();
      ell(c, 46, 42, 30, 9, '#5d666e'); ell(c, 46, 43, 27, 7.5, liq);
      for (const f of st.foam) { circ(c, f.x, f.y - 10, f.r, 'rgba(255,255,255,.9)'); circ(c, f.x - f.r * 0.3, f.y - 10 - f.r * 0.3, f.r * 0.3, '#fff'); }
      if (st.sc > 0.05) ell(c, 46, 47, 18, 4, 'rgba(40,20,10,' + clamp(st.sc, 0, 0.8) + ')');
      c.strokeStyle = '#9b6a3a'; c.lineWidth = 2; c.beginPath(); c.moveTo(46 + Math.cos(st.spoon) * 16, 43 + Math.sin(st.spoon) * 5); c.lineTo(46 + Math.cos(st.spoon) * 8, 22); c.stroke();   /* the spoon */
      if (st.need > 0.7) mgText(c, L('Мешай!'), 46, 31, 4.4, st.need >= 1 ? '#c83c2d' : '#c25a12');
      /* thickness of the batch */
      c.fillStyle = 'rgba(0,0,0,.2)'; rr(c, 20, 84, 52, 3.5, 1.7); c.fill(); c.fillStyle = '#ffd23f'; rr(c, 20, 84, 52 * clamp(st.p, 0, 1), 3.5, 1.7); c.fill();
      drawItem(c, st.out, 76, 85.5, 0.3);
      /* heat slider: the knob is what you set, the bar shows the pot */
      mgGauge(c, 88, 26, 86, st.temp, lo, hi, 6);
      const ky = 86 - 60 * st.set; circ(c, 88, ky, 4.2, '#e0442f'); circ(c, 88, ky, 2, '#fff');
      mgText(c, L('Огонь'), 88, 22, 3.2, '#7a4a22');
    },
  },
  press: {
    bands: [[0.5, 0.8], [0.55, 0.78], [0.58, 0.75]],
    init(cx) { return Object.assign(mgBase(35, 7), { out: cx.out, P: 0, jug: 0, over: 0, spin: !!cx.spin, ang: 0, slack: 0 }); },
    update(st, dt) {
      if (mgTick(st, dt)) return true;
      const tough = [1, 1.3, 1.6][st.stage], [lo, hi] = MG.press.bands[st.stage];
      st.P = clamp(st.P + (st.hold && !st.stall ? 0.55 * tough : -0.6) * dt, 0, 1);
      if (st.stall) return false;
      if (st.stage >= 1 && Math.random() < dt * 0.15 * st.stage) { st.P = Math.min(1, st.P + 0.22); mgFlash(st, st.spin ? L('Узелок!') : st.out === 'oil' ? L('Скачок давления!') : L('Твёрдый комок!'), false); }
      if (st.spin && !st.hold && st.P < 0.25 && st.jug > 0.05) {   /* no tension at all: the thread goes slack and tangles */
        st.slack += dt; if (st.slack > 1.5) { st.slack = 0; st.jug *= 0.85; mgBad(st, 0.2, L('Нить провисла!')); }
      } else st.slack = 0;
      if (st.P >= 0.97) { mgBad(st, 0.5, st.spin ? L('Нить порвалась!') : L('Пресс сорвало!'), 1.4); st.P = 0.2; st.jug *= 0.6; return false; }
      const flow = st.P < lo ? Math.max(0, (st.P - 0.25) / (lo - 0.25)) * 0.5 : st.P <= hi ? 1 : 0.4;
      st.jug += flow * dt * 0.22; st.ang += flow * dt * 6;
      if (st.jug > 1) { st.jug = 1; st.over += dt; if (st.over > 0.6) { st.over = 0; st.pts = Math.max(0, st.pts - 0.1); st.streak = 0; mgFlash(st, st.spin ? L('Катушка полна!') : L('Переливается!'), false); } }
      return false;
    },
    down(st, x, y) {
      if (st.stall) return;
      if (!st.spin && inR(x, y, 84, 46, 8)) { st.P = Math.max(0, st.P - 0.3); st.hold = false; mgFlash(st, L('Сброс давления'), true); return; }   /* relief valve */
      if (inR(x, y, 84, 76, 12)) {
        if (st.jug >= 0.9) mgGood(st, 1, st.spin ? L('Катушка готова!') : L('Полная банка!'));
        else if (st.jug >= 0.5) { st.pts += 0.4; st.streak = 0; mgFlash(st, L('Неполная'), false); }
        else { mgFlash(st, L('Ещё рано'), false); return; }
        st.jug = 0; st.over = 0; return;
      }
      if (x < 72 && y > 24) st.hold = true;
    },
    up(st) { st.hold = false; },
    draw(c, st) {
      const [lo, hi] = MG.press.bands[st.stage], liq = st.spin ? '#e9e2d2' : MG_LIQ[st.out] || (st.out === 'oil' ? '#f2c230' : '#e9a040');
      if (st.spin) {   /* spinning wheel and thread */
        c.strokeStyle = '#7a4a22'; c.lineWidth = 2.2; c.beginPath(); c.arc(36, 56, 22, 0, TAU); c.stroke();
        for (let k = 0; k < 6; k++) { const a = st.ang + k * TAU / 6; c.beginPath(); c.moveTo(36, 56); c.lineTo(36 + Math.cos(a) * 22, 56 + Math.sin(a) * 22); c.stroke(); }
        c.strokeStyle = st.P > hi ? '#ff5b4a' : '#fff'; c.lineWidth = 0.8 + st.P * 1.4; c.beginPath(); c.moveTo(58, 56); c.lineTo(78, 70); c.stroke();
      } else {   /* screw press with two plates */
        const g = 30 - st.P * 14;
        c.fillStyle = '#7a4a22'; c.fillRect(18, 30, 4, 52); c.fillRect(62, 30, 4, 52); c.fillRect(18, 28, 48, 5);
        c.fillStyle = '#a3a9a5'; c.fillRect(40, 33, 4, 20 + (30 - g)); c.fillStyle = '#c4cac6'; rr(c, 24, 50 + (30 - g) * 0.6, 36, 5, 2); c.fill();
        ell(c, 42, 74, 16, 5, liq); ell(c, 42, 73, 12, 3, 'rgba(255,255,255,.3)');
        if (st.P >= lo && st.P <= hi) for (let k = 0; k < 3; k++) circ(c, 66 + k * 3, 74 + ((st.e * 30 + k * 7) % 8), 1, liq);
      }
      /* the jug (or spool) to swap */
      mgBtn(c, 84, 76, 10, '#fff', false);
      c.fillStyle = liq; const fh = 14 * clamp(st.jug, 0, 1); c.fillRect(79, 83 - fh, 10, fh); c.strokeStyle = '#7a4a22'; c.lineWidth = 1; c.strokeRect(79, 69, 10, 14);
      if (st.jug >= 0.9) mgText(c, '✓', 84, 63, 6, '#2f8a4d');
      /* pressure / tension gauge */
      c.fillStyle = 'rgba(0,0,0,.15)'; rr(c, 14, 22, 60, 4, 2); c.fill(); c.fillStyle = '#6fd36a'; c.fillRect(14 + 60 * lo, 22, 60 * (hi - lo), 4);
      c.fillStyle = '#ff5b4a'; c.fillRect(14 + 60 * 0.95, 22, 3, 4);
      c.fillStyle = '#2b2420'; rr(c, 14 + 60 * st.P - 1, 20.5, 2, 7, 1); c.fill();
      mgText(c, st.spin ? L('Натяжение') : L('Давление'), 80, 24, 3.2, '#7a4a22');
      if (!st.spin) { mgBtn(c, 84, 46, 7, st.P > 0.85 ? '#ff5b4a' : '#8a949d', false); mgText(c, L('Клапан'), 84, 56, 3, '#7a4a22'); }
    },
  },
  smoke: {
    init(cx) { return Object.assign(mgBase(36, 9), { out: cx.out, F: 0.4, racks: [0, 1, 2].map(() => ({ c: 0, ch: 0 })) }); },
    ys: [74, 56, 38],
    update(st, dt) {
      if (mgTick(st, dt)) return true;
      st.F = clamp(st.F - [0.07, 0.09, 0.11][st.stage] * dt, 0, 1);
      if (st.stage >= 1 && Math.random() < dt * 0.12 * st.stage) { st.F = Math.min(1, st.F + 0.2); mgFlash(st, L('Сквозняк раздул огонь!'), false); }
      if (st.stall) return false;
      st.racks.forEach((it, k) => {
        const smoke = st.F * [1, 0.72, 0.48][k], heat = st.F * [1, 0.6, 0.35][k];
        it.c += dt * 0.16 * smoke * (1 + 0.15 * st.stage);
        if (heat > 0.78) it.ch += (heat - 0.78) * dt * 2.5;
        if (it.c > 1.45 || it.ch > 1) { mgBad(st, 0.3, it.ch > 1 ? L('Обуглилось!') : L('Пересушено!')); st.racks[k] = { c: 0, ch: 0 }; }
      });
      return false;
    },
    down(st, x, y) {
      if (st.stall) return;
      if (inR(x, y, 15, 84, 12)) { st.F = Math.min(1, st.F + 0.17); return; }
      const k = MG.smoke.ys.findIndex(ry => Math.abs(y - ry) < 8 && x > 30 && x < 74);
      if (k < 0) return;
      const it = st.racks[k];
      if (it.c >= 1) {
        if (it.c <= 1.25 && it.ch < 0.3) mgGood(st, 1, L('Готово!'));
        else { st.pts += 0.4; st.streak = 0; mgFlash(st, L('Неровно'), false); }
        st.racks[k] = { c: 0, ch: 0 };
      } else { const up = (k + 1) % 3, t = st.racks[up]; st.racks[up] = it; st.racks[k] = t; }   /* raw: move it one rack up (the top one goes down) */
    },
    draw(c, st) {
      c.fillStyle = '#6b5a4a'; rr(c, 24, 26, 56, 60, 5); c.fill(); c.fillStyle = '#3a2f27'; rr(c, 28, 30, 48, 52, 4); c.fill();
      for (let k = 0; k < 4; k++) { c.globalAlpha = st.F * 0.35; circ(c, 40 + k * 8, 34 + ((st.e * 12 + k * 13) % 40), 5, '#d9d2cc'); }
      c.globalAlpha = 1;
      st.racks.forEach((it, k) => {
        const y = MG.smoke.ys[k];
        c.fillStyle = '#9b6a3a'; c.fillRect(30, y + 5, 44, 1.6);
        drawItem(c, st.out, 52, y, 0.6);
        const raw = clamp(1 - it.c, 0, 1) * 0.5; if (raw > 0.02) circ(c, 52, y, 7, 'rgba(255,240,230,' + raw + ')');
        const dark = clamp(it.ch + Math.max(0, it.c - 1.25) * 2, 0, 0.85); if (dark > 0.02) circ(c, 52, y, 7, 'rgba(30,15,5,' + dark + ')');
        c.fillStyle = 'rgba(0,0,0,.3)'; rr(c, 62, y - 1.5, 10, 3, 1.5); c.fill();
        c.fillStyle = it.c >= 1 && it.c <= 1.25 ? '#ffd23f' : '#fff'; rr(c, 62, y - 1.5, 10 * clamp(it.c / 1.25, 0, 1), 3, 1.5); c.fill();
      });
      mgBtn(c, 15, 84, 9, '#7a4a22', false);
      c.fillStyle = '#ff9d2e'; c.beginPath(); c.moveTo(15, 84 - 6 - st.F * 6); c.quadraticCurveTo(21, 84, 17, 88); c.lineTo(13, 88); c.quadraticCurveTo(9, 84, 15, 84 - 6 - st.F * 6); c.fill();
      mgText(c, L('Дрова'), 15, 96 - 4, 3, '#7a4a22');
      if (st.F > 0.78) mgText(c, L('Жарко внизу!'), 52, 90, 3.4, '#c83c2d');
    },
  },
  hive: {
    xs: [22, 41, 60, 79],
    init() { return Object.assign(mgBase(32, 10), { A: 0.3, S: 0, away: 0, frames: [0, 1, 2, 3].map(() => ({ f: 0.2 + Math.random() * 0.4 })), wasp: null }); },
    update(st, dt) {
      if (mgTick(st, dt)) return true;
      st.A = clamp(st.A + dt * (0.03 + 0.03 * st.stage) + (st.wasp ? dt * 0.12 : 0), 0, 1);
      st.S = Math.max(0, st.S - dt * 0.25);
      if (st.away > 0) st.away -= dt;
      else for (const fr of st.frames) fr.f = Math.min(1.3, fr.f + dt * 0.11 * (1 + 0.15 * st.stage));
      if (st.stage >= 1 && !st.wasp && Math.random() < dt * 0.15 * st.stage) st.wasp = { x: 10 + Math.random() * 80, y: 30 + Math.random() * 20, t: 4 };
      if (st.wasp) { st.wasp.t -= dt; st.wasp.x += Math.sin(st.e * 3) * dt * 20; if (st.wasp.t <= 0) st.wasp = null; }
      return false;
    },
    down(st, x, y) {
      if (st.stall) return;
      if (inR(x, y, 15, 84, 12)) {
        st.S += 0.3; st.A = Math.max(0, st.A - 0.25);
        if (st.S > 0.9) { mgBad(st, 0.3, L('Слишком много дыма: пчёлы улетели!')); st.away = 3; st.S = 0.5; }
        return;
      }
      if (st.wasp && inR(x, y, st.wasp.x, st.wasp.y, 8)) { st.wasp = null; st.pts += 0.2; mgFlash(st, L('Оса прогнана'), true); return; }
      if (x > 10 && x < 90 && y > 30 && y < 78) st.A = Math.min(1, st.A + 0.05);   /* every poke at the hive disturbs the bees */
      const k = MG.hive.xs.findIndex(fx => Math.abs(x - fx) < 8 && y > 36 && y < 72);
      if (k < 0) return;
      const fr = st.frames[k];
      if (fr.f < 0.8) { st.A = Math.min(1, st.A + 0.1); st.streak = 0; mgFlash(st, L('Мало мёда'), false); return; }
      if (st.A >= 0.5) { mgBad(st, 0.5, L('Ужалила!')); st.A = Math.min(1, st.A + 0.2); return; }
      mgGood(st, 1, st.streak >= 2 ? L('Мёд!') : ''); fr.f = 0; st.A = Math.min(1, st.A + 0.08);
    },
    draw(c, st) {
      c.fillStyle = '#e8c15a'; rr(c, 12, 32, 76, 44, 4); c.fill();
      st.frames.forEach((fr, k) => {
        const x = MG.hive.xs[k]; c.fillStyle = '#7a4a22'; c.fillRect(x - 7, 36, 14, 36);
        c.fillStyle = '#fff3c4'; c.fillRect(x - 6, 37, 12, 34);
        const h = 34 * clamp(fr.f, 0, 1); c.fillStyle = fr.f >= 0.8 ? '#f2a516' : '#f7cf6a'; c.fillRect(x - 6, 71 - h, 12, h);
        if (fr.f >= 0.8) mgText(c, '✓', x, 33, 4, '#2f8a4d');
      });
      const n = st.away > 0 ? 2 : Math.round(4 + st.A * 14);   /* bees: more and busier when angry */
      for (let i = 0; i < n; i++) { const a = st.e * (2 + st.A * 6) + i * 1.7; circ(c, 50 + Math.cos(a) * (20 + (i % 5) * 6), 54 + Math.sin(a * 1.3) * 14, 1.2, '#2b2420'); }
      if (st.wasp) mgText(c, '🐝', st.wasp.x, st.wasp.y, 7, '#000');
      /* calm meter and smoke meter */
      c.fillStyle = 'rgba(0,0,0,.15)'; rr(c, 30, 81, 56, 3.5, 1.7); c.fill();
      c.fillStyle = st.A >= 0.5 ? '#ff5b4a' : '#6fd36a'; rr(c, 30, 81, 56 * st.A, 3.5, 1.7); c.fill(); c.fillStyle = '#2b2420'; c.fillRect(30 + 28, 80, 0.8, 5.5);
      mgText(c, L('Пчёлы злятся'), 58, 88, 3, '#7a4a22');
      mgBtn(c, 15, 84, 9, '#a3a9a5', false); circ(c, 15, 78 - st.S * 5, 2 + st.S * 3, 'rgba(240,240,240,.85)');
      mgText(c, L('Дым'), 15, 92, 3, '#7a4a22');
      if (st.away > 0) mgText(c, L('Пчёлы улетели…'), 50, 28, 3.6, '#c83c2d');
    },
  },
  pen: {
    EMO: { hen: '🐔', cow: '🐄', sheep: '🐑', pig: '🐖', horse: '🐴', fish: '🐟' },
    init(cx) {
      const st = Object.assign(mgBase(30, 12), { an: cx.an || 'hen', crop: cx.out, A: 0, items: [], spawn: 0.4, animals: [] });
      for (let i = 0; i < 5; i++) st.animals.push({ x: 15 + Math.random() * 70, y: 35 + Math.random() * 45, vx: 0, vy: 0, angry: 0 });
      return st;
    },
    update(st, dt) {
      if (mgTick(st, dt)) return true;
      st.A = Math.max(0, st.A - dt * 0.35);
      for (const a of st.animals) {
        if (Math.random() < dt * 0.8) { a.vx = (Math.random() - 0.5) * 16 * (1 + st.A); a.vy = (Math.random() - 0.5) * 10 * (1 + st.A); }
        a.x = clamp(a.x + a.vx * dt, 10, 90); a.y = clamp(a.y + a.vy * dt, 32, 86); a.angry = Math.max(0, a.angry - dt);
      }
      if (st.stage >= 1 && Math.random() < dt * 0.15 * st.stage) { const a = st.animals[Math.floor(Math.random() * st.animals.length)]; a.angry = 3; }
      if (st.A > 0.75) { mgBad(st, 0.5, L('Испугались!'), 1); st.items.length = 0; st.A = 0.4; }
      st.spawn -= dt;
      if (st.spawn <= 0 && !st.stall) {
        st.spawn = [0.9, 0.7, 0.55][st.stage];
        const a = st.animals[Math.floor(Math.random() * st.animals.length)], fragile = st.an === 'hen';
        st.items.push({ x: clamp(a.x + (Math.random() - 0.5) * 10, 8, 92), y: clamp(a.y + 6, 34, 88), life: (fragile ? [5, 4, 3] : [7, 6, 5])[st.stage], bad: st.stage === 2 && Math.random() < 0.2 });
      }
      for (const it of st.items) it.life -= dt;
      st.items = st.items.filter(it => it.life > 0);
      return false;
    },
    down(st, x, y) {
      if (st.stall) return;
      const i = st.items.findIndex(it => inR(x, y, it.x, it.y, 6));
      if (i >= 0) {
        const it = st.items[i]; st.items.splice(i, 1); st.A += 0.12;
        if (it.bad) { mgBad(st, 0.5, st.an === 'hen' ? L('Битое яйцо!') : L('Испорчено!')); return; }
        if (st.animals.some(a => a.angry > 0 && inR(it.x, it.y, a.x, a.y, 14))) { mgBad(st, 1, L('Брыкается!'), 0.8); return; }
        mgGood(st, 1, st.streak > 0 && st.streak % 5 === 4 ? L('Отлично!') : '');
        return;
      }
      const a = st.animals.find(q => inR(x, y, q.x, q.y, 7));
      if (a) { st.A = Math.max(0, st.A - 0.2); a.angry = 0; mgFlash(st, L('Спокойно…'), true); }
      else st.A += 0.1;   /* a jab at nothing still startles them */
    },
    draw(c, st) {
      c.fillStyle = st.an === 'fish' ? '#4aa3df' : st.an === 'pig' ? '#a98560' : st.an === 'hen' ? '#d9b779' : '#86c75a'; rr(c, 4, 28, 92, 62, 6); c.fill();
      for (const it of st.items) {
        c.globalAlpha = it.life < 1.2 ? 0.45 + 0.55 * Math.abs(Math.sin(it.life * 8)) : 1;
        drawItem(c, st.crop, it.x, it.y, 0.42);
        if (it.bad) { c.strokeStyle = '#5c4128'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(it.x - 3, it.y - 3); c.lineTo(it.x, it.y); c.lineTo(it.x - 1, it.y + 3); c.stroke(); circ(c, it.x, it.y, 4.5, 'rgba(90,110,60,.35)'); }
        c.globalAlpha = 1;
      }
      for (const a of st.animals) {
        mgText(c, MG.pen.EMO[st.an] || '🐔', a.x, a.y, 9, '#000');
        if (a.angry > 0) mgText(c, '💢', a.x + 5, a.y - 6, 5, '#000');
      }
      c.fillStyle = 'rgba(0,0,0,.15)'; rr(c, 22, 24, 56, 3, 1.5); c.fill();
      c.fillStyle = st.A > 0.55 ? '#ff5b4a' : '#6fd36a'; rr(c, 22, 24, 56 * clamp(st.A / 0.75, 0, 1), 3, 1.5); c.fill();
      mgText(c, L('Тревога'), 14, 25.5, 3, '#7a4a22');
    },
  },
};
MG.spin = { bands: MG.press.bands, init: cx => MG.press.init(Object.assign({}, cx, { spin: true })), update: (st, dt) => MG.press.update(st, dt), down: (st, x, y) => MG.press.down(st, x, y), up: st => MG.press.up(st), draw: (c, st) => MG.press.draw(c, st) };

/* ---------- opening, playing and finishing ---------- */
const MG_CSS = '#mini{position:fixed;inset:0;z-index:25;display:none;align-items:center;justify-content:center;padding:14px;background:rgba(14,32,20,.7)}' +
  '#mini.on{display:flex}#mini .mgb{width:min(92vw,460px);background:#fffaf0;border-radius:18px;padding:12px;box-shadow:0 10px 30px rgba(0,0,0,.35);color:#2b2420;font-family:system-ui,sans-serif}' +
  '#mini .mgt{display:flex;align-items:center;gap:8px;margin-bottom:6px}#mini .mgt b{flex:1;font-size:16px}#mini .mgt button{border:0;background:#eadfc8;border-radius:10px;width:34px;height:34px;font-size:16px;cursor:pointer}' +
  '#mini canvas{width:100%;height:auto;aspect-ratio:1/1;display:block;border-radius:12px;background:linear-gradient(#bfe6ff,#e9f7d6);touch-action:none}' +
  '#mini .mgs{font-style:normal;color:#e0a100;font-weight:800;font-size:13px;white-space:nowrap}#mini .mgnew{color:#c25a12;font-weight:800;min-height:1.2em}' +
  '#mini .mgr{margin-top:10px;text-align:center;font-size:15px;line-height:1.5}#mini .mgr button{margin-top:8px;border:0;background:#2f8a4d;color:#fff;border-radius:12px;padding:10px 18px;font-size:15px;cursor:pointer}';

function miniEl() {
  if (MINI.box) return MINI.box;
  const st = document.createElement('style'); st.textContent = MG_CSS; document.head.appendChild(st);
  const box = document.createElement('div'); box.id = 'mini';
  box.innerHTML = '<div class="mgb"><div class="mgt"><b></b><i class="mgs"></i><button type="button" aria-label="close">✕</button></div><canvas></canvas><div class="mgr"></div></div>';
  document.body.appendChild(box);
  box.querySelector('button').addEventListener('click', miniClose);
  const cv = box.querySelector('canvas'); MINI.cv = cv; MINI.c = cv.getContext('2d');
  /* pointer in the game's 100 x 100 space: down (tap or start of a hold/drag), move while held, up */
  const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100]; };
  const live = () => MINI.open && !MINI.done && MINI.st;
  cv.addEventListener('pointerdown', e => { if (!live()) return; try { cv.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } const g = MG[MINI.kind]; if (g.down) g.down(MINI.st, ...pt(e)); e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!live() || e.buttons === 0) return; const g = MG[MINI.kind]; if (g.move) g.move(MINI.st, ...pt(e)); });
  const up = e => { if (!live()) return; const g = MG[MINI.kind]; if (g.up) g.up(MINI.st, ...pt(e)); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('lostpointercapture', up);
  MINI.box = box; return box;
}

/* a tap on the farm: a workshop that is built and not on cooldown opens its game */
function onWorldTap(cx, cy) {
  if (!running || !S || UI.shopOpen || MINI.open || $('modal').classList.contains('on')) return;
  const wx = (cx - cam.sx) / cam.zoom + cam.x, wy = (cy - cam.sy) / cam.zoom + cam.y;
  if (PLC.on) { decoTap(wx, wy); return; }
  if (DOG.on && Math.hypot(wx - DOG.x, wy - (DOG.y - 12)) < 26) { dogPet(); return; }
  if (babyTap(wx, wy)) return;
  let best = null, bd = 1e9;
  for (const pr of allProcs()) {
    if (!pr.st.built) continue;
    const f = pr.fp;
    if (wx < f.x0 - 12 || wx > f.x1 + 12 || wy < f.y0 - 70 || wy > f.y1 + 12) continue;
    const d = Math.hypot(wx - (f.x0 + f.x1) / 2, wy - (f.y0 + f.y1) / 2);
    if (d < bd) { bd = d; best = pr; }
  }
  if (best) { openMini(best); return; }
  if (decoTap(wx, wy)) return;
  /* an animal pen: only when the player stands at it, so a tap meant for walking does not open it */
  for (const f of W.fields) {
    if (!f.c.animal || !S.ch[f.ch].unlocked || wx < f.x0 - 10 || wx > f.x1 + 10 || wy < f.y0 - 10 || wy > f.y1 + 10) continue;
    const px = clamp(P.x, f.x0, f.x1), py = clamp(P.y, f.y0, f.y1);
    if (Math.hypot(P.x - px, P.y - py) > 120) { toast(L('Подойди к загону, чтобы ухаживать за животными')); return; }
    openMini(penTarget(f)); return;
  }
}
/* a pen is played like a workshop: same cooldown store, key 'ch_f' */
function penTarget(f) { return { pen: true, ch: f.ch, k: 'f', f, name: CHAINS[f.ch].name, style: 'pen', outType: f.c.crop, zx: f.cx, zy: f.cy }; }

function openMini(pr) {
  const key = pr.ch + '_' + pr.k, now = Date.now(), last0 = (S.mg && S.mg[key]) || 0, last = last0 > now ? 0 : last0, wait = MG_COOLDOWN * 1000 - (now - last);   /* a clock set back never locks a workshop */
  if (wait > 0) { toast(L('Скоро снова: ') + Math.ceil(wait / 1000) + ' s'); return; }
  const box = miniEl();
  MINI.open = true; MINI.done = false; MINI.pr = pr; MINI.kind = craftOf(pr);
  MINI.st = MG[MINI.kind].init({ out: pr.outType || (pr.c && pr.c.it1) || 'bread', an: pr.pen ? pr.f.c.animal : null });
  const rec = mgRec(key);
  box.querySelector('b').textContent = pr.name + ' · ' + MG_TITLE[MINI.kind]() + (key === mgFeatured() ? ' · ×2' : '');
  box.querySelector('.mgs').textContent = starText(rec ? rec.s | 0 : 0) + (rec && rec.b ? '  ' + L('Рекорд: ') + rec.b + '%' : '');
  box.querySelector('.mgr').textContent = '';
  const rect = MINI.cv.getBoundingClientRect(), dpr2 = Math.min(window.devicePixelRatio || 1, 2);
  MINI.cv.width = Math.round((rect.width || 320) * dpr2); MINI.cv.height = Math.round((rect.height || 320) * dpr2);
  box.classList.add('on');
  MINI.last = performance.now(); cancelAnimationFrame(MINI.raf); MINI.raf = requestAnimationFrame(miniFrame);
}

function miniFrame(ts) {
  if (!MINI.open) return;
  const dt = Math.min(0.05, (ts - MINI.last) / 1000); MINI.last = ts;
  const g = MG[MINI.kind];
  if (!MINI.done && g.update(MINI.st, dt)) miniFinish();
  const c = MINI.c, w = MINI.cv.width, h = MINI.cv.height;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h);
  if (!MINI.done && MINI.st) { c.save(); c.setTransform(w / 100, 0, 0, h / 100, 0, 0); g.draw(c, MINI.st); mgHud(c, MINI.st, MINI.kind); c.restore(); }
  else if (MINI.done && MINI.res) { MINI.res.t = (MINI.res.t || 0) + dt; c.save(); c.setTransform(w / 100, 0, 0, h / 100, 0, 0); drawMgResult(c, MINI.res); c.restore(); }
  if (MINI.open) MINI.raf = requestAnimationFrame(miniFrame);
}

function miniFinish() {
  MINI.done = true;
  const st = MINI.st, q = clamp(st.pts / st.goal, 0, 1), pr = MINI.pr;
  /* early on income is tiny, so a level-based floor keeps the games worth playing; the score scales it all the way;
     a clean streak adds up to +50 % */
  const bonus = Math.min(0.5, 0.08 * st.best);
  const key = pr.ch + '_' + pr.k, feat = key === mgFeatured() ? 2 : 1, ms = mgRecord(key, st, q);
  const reward = Math.round(Math.max(10, Math.max(30 + 20 * (S.lv || 1), inc.rate * 30) * q * (1 + bonus)) * feat), xp = Math.round((2 + 10 * q) * (1 + bonus)) + 5 * ms.newStars;
  giftMoney(reward); addXP(xp, true);
  tend(pr);   /* tending the workshop cools it down (05_load.js) */
  S.mg = S.mg || {}; S.mg[pr.ch + '_' + pr.k] = Date.now(); saveGame();
  MINI.res = { q, reward, xp, bonus, best: st.best, stars: ms.s, pct: ms.pct, feat, newStars: ms.newStars, rec: ms.best, isRec: ms.record, t: 0 };
  S.stats.mgPlayed = (S.stats.mgPlayed | 0) + 1;
  const r = MINI.box.querySelector('.mgr');
  r.innerHTML = '<div></div><div class="mgnew"></div><button type="button">' + L('Закрыть') + '</button>';
  r.children[0].textContent = L('Результат: ') + ms.pct + '%' + (bonus > 0 ? ' · ' + L('серия +') + Math.round(bonus * 100) + '%' : '') + (feat > 1 ? ' · ×2' : '') + '.  ' + L('Заработано: ') + fmt(reward) + ' · XP +' + xp;
  r.children[1].textContent = ms.mastered ? (pr.pen ? L('Три звезды! Животные работают на 10% быстрее') : L('Три звезды! Мастерская работает на 10% быстрее'))
    : ms.newStars ? L('Новая звезда!') : ms.record ? L('Новый рекорд: ') + ms.pct + '%' : ms.s < 3 ? L('До следующей звезды: ') + [50, 80, 100][ms.s] + '%' + (ms.s === 2 ? L(', не больше 3 ошибок') : '') : '';
  r.querySelector('button').addEventListener('click', miniClose);
  MINI.box.querySelector('.mgs').textContent = '';
  if (ms.newStars) { Sfx.play('goal'); fxConfetti(pr.zx || pr.x, (pr.zy || pr.y) - 40, 18); }
  if (q >= 0.8) toast(L('Отличная работа!'), 'good');
}

function miniClose() {
  if (!MINI.open) return;
  MINI.open = false; MINI.st = null; cancelAnimationFrame(MINI.raf);
  if (MINI.box) MINI.box.classList.remove('on');
}
