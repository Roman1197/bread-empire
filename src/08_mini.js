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

/* ---------- the three games: each has init, update, draw, tap and move ---------- */
const MG = {
  timing: {
    init: () => ({ round: 0, rounds: 5, pos: 0, dir: 1, speed: 0.7, zc: 0.5, zw: 0.16, phase: 'move', t: 0, total: 0, flash: '' }),
    newRound(st) { st.zc = 0.22 + Math.random() * 0.56; st.zw = Math.max(0.09, 0.18 - st.round * 0.015); st.phase = 'move'; st.speed += 0.14; },
    update(st, dt) {
      if (st.phase === 'move') { st.pos += st.dir * st.speed * dt; if (st.pos >= 1) { st.pos = 1; st.dir = -1; } if (st.pos <= 0) { st.pos = 0; st.dir = 1; } }
      else { st.t -= dt; if (st.t <= 0) { st.round++; if (st.round >= st.rounds) return true; MG.timing.newRound(st); } }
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
    },
  },
  catch: {
    init: () => ({ time: 30, bx: 0.5, items: [], spawnT: 0, score: 0, got: 0, phase: 'play', seen: 0 }),
    update(st, dt) {
      st.time -= dt; if (st.time <= 0) return true;
      st.spawnT -= dt;
      if (st.spawnT <= 0) {
        const bad = Math.random() < 0.25;
        st.items.push({ x: 0.08 + Math.random() * 0.84, y: -0.05, bad, e: bad ? '🪨' : ['🥚', '🍎', '🌽'][Math.floor(Math.random() * 3)] });
        st.spawnT = Math.max(0.35, 0.7 - (30 - st.time) * 0.008);
      }
      for (const it of st.items) it.y += (0.3 + (30 - st.time) * 0.006) * dt;
      st.items = st.items.filter(it => {
        if (it.y >= 0.9 && it.y < 1.0 && Math.abs(it.x - st.bx) < 0.1) { if (it.bad) st.score = Math.max(0, st.score - 1); else { st.score++; st.got++; } return false; }
        return it.y < 1.05;
      });
      return false;
    },
    move(st, xf) { st.bx = clamp(xf, 0.08, 0.92); },
    ratio: st => st.score / 22,
    draw(c, w, h, st) {
      for (const it of st.items) { c.font = Math.round(h * 0.05) + 'px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(it.e, it.x * w, it.y * h); }
      c.textBaseline = 'alphabetic';
      const bx = st.bx * w, by = h * 0.93;
      c.fillStyle = '#9b6a3a'; rr(c, bx - w * 0.1, by - 12, w * 0.2, 24, 8); c.fill();
      c.fillStyle = '#2b2420'; c.font = 'bold ' + Math.round(h * 0.035) + 'px system-ui'; c.textAlign = 'center';
      c.fillText(L('Очки: ') + st.score + '   ' + Math.ceil(st.time) + ' s', w / 2, h * 0.07);
    },
  },
  whack: {
    init: () => ({ time: 20, hole: -1, hit: 0, shown: 0, pop: 0, next: 0.6, animal: '🐔', holes: 9 }),
    update(st, dt) {
      st.time -= dt; if (st.time <= 0) return true;
      st.next -= dt;
      if (st.hole >= 0) { st.pop -= dt; if (st.pop <= 0) st.hole = -1; }
      if (st.next <= 0 && st.hole < 0) {
        st.hole = Math.floor(Math.random() * st.holes); st.shown++;
        st.animal = ['🐔', '🐄', '🐑', '🐖', '🐴', '🐟'][Math.floor(Math.random() * 6)];
        st.pop = Math.max(0.45, 0.95 - (20 - st.time) * 0.02); st.next = 0.4 + Math.random() * 0.4;
      }
      return false;
    },
    tap(st, xf, yf) {
      if (st.hole < 0) return;
      const col = Math.min(2, Math.floor(xf * 3)), row = Math.min(2, Math.floor(yf * 3));
      if (row * 3 + col === st.hole) { st.hit++; st.hole = -1; st.next = 0.25; }
    },
    ratio: st => st.hit / 14,
    draw(c, w, h, st) {
      const cw = w / 3, ch = h / 3;
      for (let i = 0; i < 9; i++) {
        const cx = (i % 3 + 0.5) * cw, cy = (Math.floor(i / 3) + 0.55) * ch;
        c.fillStyle = '#6b4a2c'; c.beginPath(); c.ellipse(cx, cy, cw * 0.3, cw * 0.14, 0, 0, TAU); c.fill();
        if (i === st.hole) { c.font = Math.round(cw * 0.42) + 'px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(st.animal, cx, cy - cw * 0.08); c.textBaseline = 'alphabetic'; }
      }
      c.fillStyle = '#2b2420'; c.font = 'bold ' + Math.round(h * 0.035) + 'px system-ui'; c.textAlign = 'center';
      c.fillText(L('Попаданий: ') + st.hit + '   ' + Math.ceil(st.time) + ' s', w / 2, h * 0.06);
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
  const key = pr.ch + '_' + pr.k, now = Date.now(), last = (S.mg && S.mg[key]) || 0, wait = MG_COOLDOWN * 1000 - (now - last);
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
  const reward = Math.round(Math.max(20, inc.rate * 25 * q)), xp = Math.round(2 + 10 * q);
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
