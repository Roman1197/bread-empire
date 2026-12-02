/* ===== 08 mini-games: tap a workshop to play a short game there and earn money and XP =====
   Three games, chosen by the building's style:
   timing  - stop the marker inside the green zone (5 rounds)
   catch   - move the basket to catch good items, dodge the stones (30 s)
   whack   - tap the animal when it pops up out of a hole (20 s)
   Each finished game pays out in proportion to the score. A building can be played again after MG_COOLDOWN seconds. */
const MG_COOLDOWN = 60;
const MG_KIND = { barn: 'timing', vat: 'timing', press: 'timing', smoke: 'timing', cauldron: 'timing', house: 'catch', stand: 'catch', windmill: 'whack', hives: 'whack' };
const MG_TITLE = { timing: () => L('Останови в зелёной зоне'), catch: () => L('Лови продукты в корзину'), whack: () => L('Жми на животных, пока не спрятались') };
const MINI = { open: false, done: false, pr: null, kind: '', st: null, cv: null, c: null, raf: 0, last: 0, box: null };

/* ---------- the three games: each has init, update, draw, tap and move ----------
   Every game starts gently and speeds up: the first rounds or seconds are easy, the pressure comes later. */
const mgHint = (c, w, h, s, y) => { c.fillStyle = '#7a4a22'; c.font = 'bold ' + Math.round(h * 0.03) + 'px system-ui'; c.textAlign = 'center'; c.fillText(s, w / 2, y); };
const MG = {
  timing: {
    /* round r: the marker gets faster on a curve, the zone narrows, and from round 4 the zone itself drifts */
    init: () => { const st = { round: 0, rounds: 5, pos: 0, dir: 1, speed: 0.55, zc: 0.5, zw: 0.2, zv: 0, phase: 'move', t: 0, total: 0, flash: '' }; return st; },
    newRound(st) {
      const r = st.round;
      st.zc = 0.25 + Math.random() * 0.5; st.zw = Math.max(0.08, 0.2 - 0.03 * r);
      st.speed = 0.55 + 0.12 * r + 0.06 * r * r;
      st.zv = r >= 3 ? (Math.random() < 0.5 ? -1 : 1) * 0.1 * (r - 2) : 0;
      st.phase = 'move';
    },
    update(st, dt) {
      if (st.phase === 'move') {
        const sp = st.round >= 4 ? st.speed * (0.75 + 0.5 * Math.abs(Math.sin(st.pos * 7))) : st.speed;   /* last round: an uneven pace */
        st.pos += st.dir * sp * dt; if (st.pos >= 1) { st.pos = 1; st.dir = -1; } if (st.pos <= 0) { st.pos = 0; st.dir = 1; }
        if (st.zv) { st.zc += st.zv * dt; if (st.zc > 0.85 || st.zc < 0.15) { st.zc = clamp(st.zc, 0.15, 0.85); st.zv = -st.zv; } }
      } else { st.t -= dt; if (st.t <= 0) { st.round++; if (st.round >= st.rounds) return true; MG.timing.newRound(st); } }
      return false;
    },
    tap(st) {
      if (st.phase !== 'move') return;
      const d = Math.abs(st.pos - st.zc), inside = d <= st.zw / 2;
      const q = inside ? 1 : Math.max(0, 1 - (d - st.zw / 2) / 0.35);
      st.total += q; st.phase = 'flash'; st.t = 0.7;
      st.flash = inside ? L('Попал!') : q > 0.4 ? L('Почти…') : L('Мимо');
    },
    ratio: st => st.total / st.rounds,
    draw(c, w, h, st) {
      const x0 = w * 0.1, x1 = w * 0.9, y = h * 0.5, bw = x1 - x0, bh = Math.max(26, h * 0.05);
      c.fillStyle = '#e9dcc0'; rr(c, x0, y - bh / 2, bw, bh, bh / 2); c.fill();
      if (st.phase === 'move' || st.phase === 'flash') { c.fillStyle = '#5fbf5a'; rr(c, x0 + bw * (st.zc - st.zw / 2), y - bh / 2, bw * st.zw, bh, bh / 2); c.fill(); }
      const mx = x0 + bw * st.pos;
      c.fillStyle = '#7a4a22'; c.beginPath(); c.moveTo(mx, y - bh * 0.9); c.lineTo(mx - 9, y - bh * 0.9 - 16); c.lineTo(mx + 9, y - bh * 0.9 - 16); c.closePath(); c.fill();
      c.fillStyle = '#fff'; c.fillRect(mx - 2, y - bh / 2, 4, bh);
      c.fillStyle = '#2b2420'; c.font = 'bold ' + Math.round(h * 0.035) + 'px system-ui'; c.textAlign = 'center';
      c.fillText(st.flash || L('Нажми, чтобы остановить'), w / 2, y + bh + h * 0.05);
      c.fillText((st.round + 1) + ' / ' + st.rounds, w / 2, y - bh - h * 0.06);
      if (st.round >= 3 && st.phase === 'move') mgHint(c, w, h, L('Зона движется!'), y + bh + h * 0.11);
    },
  },
  catch: {
    /* calm for the first 10 s; then items fall faster and more often, more stones, golden stars (+3), and a sideways drift at the end */
    init: () => ({ time: 30, bx: 0.5, items: [], spawnT: 0, score: 0, got: 0, stars: 0, phase: 'play', seen: 0 }),
    update(st, dt) {
      st.time -= dt; if (st.time <= 0) return true;
      const e = 30 - st.time;
      st.spawnT -= dt;
      if (st.spawnT <= 0) {
        const r = Math.random(), bad = r < 0.15 + 0.008 * e, star = !bad && e > 12 && r > 0.92;
        st.items.push({ x: 0.08 + Math.random() * 0.84, y: -0.05, bad, star, vx: e > 18 ? (Math.random() - 0.5) * 0.3 : 0,
          e: bad ? '🪨' : star ? '⭐' : ['🥚', '🍎', '🌽'][Math.floor(Math.random() * 3)] });
        st.spawnT = Math.max(0.3, 0.75 - 0.013 * e);
      }
      const v = 0.28 + 0.004 * e + (e > 10 ? 0.012 * (e - 10) : 0);
      for (const it of st.items) { it.y += v * dt; if (it.vx) { it.x += it.vx * dt; if (it.x < 0.05 || it.x > 0.95) it.vx = -it.vx; } }
      st.items = st.items.filter(it => {
        if (it.y >= 0.9 && it.y < 1.0 && Math.abs(it.x - st.bx) < 0.1) {
          if (it.bad) st.score = Math.max(0, st.score - 1); else { st.score += it.star ? 3 : 1; st.got++; if (it.star) st.stars++; }
          return false;
        }
        return it.y < 1.05;
      });
      return false;
    },
    move(st, xf) { st.bx = clamp(xf, 0.08, 0.92); },
    ratio: st => st.score / 26,
    draw(c, w, h, st) {
      for (const it of st.items) { c.font = Math.round(h * 0.05) + 'px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(it.e, it.x * w, it.y * h); }
      c.textBaseline = 'alphabetic';
      const bx = st.bx * w, by = h * 0.93;
      c.fillStyle = '#9b6a3a'; rr(c, bx - w * 0.1, by - 12, w * 0.2, 24, 8); c.fill();
      c.fillStyle = '#2b2420'; c.font = 'bold ' + Math.round(h * 0.035) + 'px system-ui'; c.textAlign = 'center';
      c.fillText(L('Очки: ') + st.score + '   ' + Math.ceil(st.time) + ' s', w / 2, h * 0.07);
      const e = 30 - st.time;
      mgHint(c, w, h, e < 10 ? L('⭐ = +3, камни = −1') : e < 12 ? L('Быстрее!') : '', h * 0.12);
    },
  },
  whack: {
    /* animals stay up a long time at first; later they hide sooner, a fox (do not tap it: −1) shows up, and at the end two pop up at once */
    init: () => ({ time: 20, ups: [], hit: 0, shown: 0, next: 0.6, foxes: 0 }),
    up(st, fox) {
      let h; do { h = Math.floor(Math.random() * 9); } while (st.ups.some(u => u.h === h));
      const e = 20 - st.time;
      st.ups.push({ h, fox, pop: Math.max(0.42, 1.15 - 0.035 * e), a: fox ? '🦊' : ['🐔', '🐄', '🐑', '🐖', '🐴', '🐟'][Math.floor(Math.random() * 6)] });
      if (!fox) st.shown++;
    },
    update(st, dt) {
      st.time -= dt; if (st.time <= 0) return true;
      const e = 20 - st.time;
      for (const u of st.ups) u.pop -= dt;
      st.ups = st.ups.filter(u => u.pop > 0);
      st.next -= dt;
      const maxUp = e > 13 ? 2 : 1;
      if (st.next <= 0 && st.ups.length < maxUp) {
        const fox = e > 6 && Math.random() < 0.15 + 0.02 * (e - 6);
        MG.whack.up(st, fox);
        st.next = Math.max(0.22, 0.55 - 0.012 * e) + Math.random() * 0.3;
      }
      return false;
    },
    tap(st, xf, yf) {
      const col = Math.min(2, Math.floor(xf * 3)), row = Math.min(2, Math.floor(yf * 3)), h = row * 3 + col;
      const u = st.ups.find(q => q.h === h);
      if (!u) return;
      if (u.fox) { st.hit = Math.max(0, st.hit - 1); st.foxes++; } else st.hit++;
      st.ups = st.ups.filter(q => q !== u); st.next = Math.min(st.next, 0.25);
    },
    ratio: st => st.hit / 16,
    draw(c, w, h, st) {
      const cw = w / 3, ch = h / 3;
      for (let i = 0; i < 9; i++) {
        const cx = (i % 3 + 0.5) * cw, cy = (Math.floor(i / 3) + 0.55) * ch;
        c.fillStyle = '#6b4a2c'; c.beginPath(); c.ellipse(cx, cy, cw * 0.3, cw * 0.14, 0, 0, TAU); c.fill();
        const u = st.ups.find(q => q.h === i);
        if (u) { c.font = Math.round(cw * 0.42) + 'px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(u.a, cx, cy - cw * 0.08); c.textBaseline = 'alphabetic'; }
      }
      c.fillStyle = '#2b2420'; c.font = 'bold ' + Math.round(h * 0.035) + 'px system-ui'; c.textAlign = 'center';
      c.fillText(L('Попаданий: ') + st.hit + '   ' + Math.ceil(st.time) + ' s', w / 2, h * 0.06);
      if (20 - st.time > 5 && 20 - st.time < 9) mgHint(c, w, h, L('Не трогай лису 🦊'), h * 0.11);
    },
  },
};

/* ---------- opening, playing and finishing ---------- */
const MG_CSS = '#mini{position:fixed;inset:0;z-index:25;display:none;align-items:center;justify-content:center;padding:14px;background:rgba(14,32,20,.7)}' +
  '#mini.on{display:flex}#mini .mgb{width:min(92vw,460px);background:#fffaf0;border-radius:18px;padding:12px;box-shadow:0 10px 30px rgba(0,0,0,.35);color:#2b2420;font-family:system-ui,sans-serif}' +
  '#mini .mgt{display:flex;align-items:center;gap:8px;margin-bottom:6px}#mini .mgt b{flex:1;font-size:16px}#mini .mgt button{border:0;background:#eadfc8;border-radius:10px;width:34px;height:34px;font-size:16px;cursor:pointer}' +
  '#mini canvas{width:100%;height:auto;aspect-ratio:1/1;display:block;border-radius:12px;background:linear-gradient(#bfe6ff,#e9f7d6);touch-action:none}' +
  '#mini .mgr{margin-top:10px;text-align:center;font-size:15px;line-height:1.5}#mini .mgr button{margin-top:8px;border:0;background:#2f8a4d;color:#fff;border-radius:12px;padding:10px 18px;font-size:15px;cursor:pointer}';

function miniEl() {
  if (MINI.box) return MINI.box;
  const st = document.createElement('style'); st.textContent = MG_CSS; document.head.appendChild(st);
  const box = document.createElement('div'); box.id = 'mini';
  box.innerHTML = '<div class="mgb"><div class="mgt"><b></b><button type="button" aria-label="close">✕</button></div><canvas></canvas><div class="mgr"></div></div>';
  document.body.appendChild(box);
  box.querySelector('button').addEventListener('click', miniClose);
  const cv = box.querySelector('canvas'); MINI.cv = cv; MINI.c = cv.getContext('2d');
  cv.addEventListener('pointerdown', e => {
    if (MINI.done || !MINI.st) return;
    const r = cv.getBoundingClientRect(), xf = (e.clientX - r.left) / r.width, yf = (e.clientY - r.top) / r.height;
    if (MINI.kind === 'timing' && MG.timing.tap) MG.timing.tap(MINI.st, xf, yf);
    if (MINI.kind === 'whack') MG.whack.tap(MINI.st, xf, yf);
    if (MINI.kind === 'catch') MG.catch.move(MINI.st, xf);
  });
  cv.addEventListener('pointermove', e => {
    if (MINI.kind !== 'catch' || MINI.done || !MINI.st || e.buttons === 0) return;
    const r = cv.getBoundingClientRect(); MG.catch.move(MINI.st, (e.clientX - r.left) / r.width);
  });
  MINI.box = box; return box;
}

/* a tap on the farm: a workshop that is built and not on cooldown opens its game */
function onWorldTap(cx, cy) {
  if (!running || !S || UI.shopOpen || MINI.open || $('modal').classList.contains('on')) return;
  const wx = (cx - cam.sx) / cam.zoom + cam.x, wy = (cy - cam.sy) / cam.zoom + cam.y;
  let best = null, bd = 1e9;
  for (const pr of allProcs()) {
    if (!pr.st.built) continue;
    const f = pr.fp;
    if (wx < f.x0 - 12 || wx > f.x1 + 12 || wy < f.y0 - 70 || wy > f.y1 + 12) continue;
    const d = Math.hypot(wx - (f.x0 + f.x1) / 2, wy - (f.y0 + f.y1) / 2);
    if (d < bd) { bd = d; best = pr; }
  }
  if (best) openMini(best);
}

function openMini(pr) {
  const key = pr.ch + '_' + pr.k, now = Date.now(), last0 = (S.mg && S.mg[key]) || 0, last = last0 > now ? 0 : last0, wait = MG_COOLDOWN * 1000 - (now - last);   /* a clock set back never locks a workshop */
  if (wait > 0) { toast(L('Скоро снова: ') + Math.ceil(wait / 1000) + ' s'); return; }
  const box = miniEl();
  MINI.open = true; MINI.done = false; MINI.pr = pr; MINI.kind = MG_KIND[pr.style] || 'timing'; MINI.st = MG[MINI.kind].init();
  box.querySelector('b').textContent = pr.name + ' · ' + MG_TITLE[MINI.kind]();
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
  c.clearRect(0, 0, w, h); c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  if (!MINI.done) g.draw(c, w, h, MINI.st);
  c.restore();
  if (MINI.open) MINI.raf = requestAnimationFrame(miniFrame);
}

function miniFinish() {
  MINI.done = true;
  const q = clamp(MG[MINI.kind].ratio(MINI.st), 0, 1), pr = MINI.pr;
  /* early on income is tiny, so a level-based floor keeps the games worth playing; the score scales it all the way */
  const reward = Math.round(Math.max(10, Math.max(30 + 20 * (S.lv || 1), inc.rate * 30) * q)), xp = Math.round(2 + 10 * q);
  giftMoney(reward); addXP(xp, true);
  tend(pr);   /* tending the workshop cools it down (05_load.js) */
  S.mg = S.mg || {}; S.mg[pr.ch + '_' + pr.k] = Date.now(); saveGame();
  MINI.res = { q, reward, xp };
  const r = MINI.box.querySelector('.mgr');
  r.innerHTML = '<div></div><button type="button">' + L('Закрыть') + '</button>';
  r.firstChild.textContent = L('Результат: ') + Math.round(q * 100) + '%.  ' + L('Заработано: ') + fmt(reward) + ' · XP +' + xp;
  r.querySelector('button').addEventListener('click', miniClose);
  if (q >= 0.8) toast(L('Отличная работа!'), 'good');
}

function miniClose() {
  if (!MINI.open) return;
  MINI.open = false; MINI.st = null; cancelAnimationFrame(MINI.raf);
  if (MINI.box) MINI.box.classList.remove('on');
}
