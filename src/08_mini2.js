/* ===== 08 mini-games, part 2: the district crafts that need their own game =====
   sort    - pumpkin: pick the ripe cuts off the belt, cull rotten ones, leave green ones
   roast   - cocoa beans / sunflower seeds: roast to the right colour, then pick the burnt and broken ones off the tray
   whisk   - mayonnaise: whisk at a steady pace while the oil runs, or the sauce splits
   chutes  - hen coop: eggs roll down three chutes; let one out when the gliding basket is under it, not two at once
   cheese  - three moulds: hold the temperature, press the curd when it sets, turn the cheese when it is ripe
   stuff   - sausages: push the filling, prick air bubbles before they burst the casing, twist each link when full
   roller  - oats: set the roller gap to the size of each clump as the belt speeds up
   bars    - muesli: drop the add-ins at the hopper, press each bar to the right density
   can     - canning: seal each can right under the head; let dented cans pass
   Same rules as part 1: three stages, streaks, setbacks; taps that hit nothing cost a little where frantic tapping
   would otherwise pay. Drawing is in the 100 x 100 space. */
const mgMiss = st => { st.pts = Math.max(0, st.pts - 0.05); st.streak = 0; };

Object.assign(MG, {
  sort: {
    init(cx) { return Object.assign(mgBase(32, 14), { out: cx.out, items: [], spawnT: 0.2 }); },
    update(st, dt) {
      if (mgTick(st, dt)) return true;
      st.spawnT -= dt;
      if (st.spawnT <= 0) {
        st.spawnT = [1.0, 0.8, 0.62][st.stage];
        const r = Math.random();
        st.items.push({ x: -6, y: 40 + Math.random() * 30, k: r < 0.55 ? 'ripe' : r < 0.8 ? 'rot' : 'green' });
      }
      const v = [14, 18, 23][st.stage];
      for (const it of st.items) it.x += v * dt;
      st.items = st.items.filter(it => {
        if (it.x < 92) return true;
        if (it.k === 'rot') mgBad(st, 0.5, L('Гниль попала в пюре!'));
        else if (it.k === 'ripe') st.streak = 0;
        return false;
      });
      return false;
    },
    down(st, x, y) {
      if (st.stall) return;
      const i = st.items.findIndex(it => inR(x, y, it.x, it.y, 7));
      if (i < 0) { if (y > 30 && y < 82) mgMiss(st); return; }
      const it = st.items.splice(i, 1)[0];
      if (it.k === 'ripe') mgGood(st, 1);
      else if (it.k === 'rot') { st.pts += 0.3; mgFlash(st, L('Гниль убрана'), true); }
      else mgBad(st, 0.4, L('Незрелая!'));
    },
    draw(c, st) {
      c.fillStyle = '#5d666e'; rr(c, 2, 34, 90, 42, 4); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1; const off = (st.e * [14, 18, 23][st.stage]) % 8;
      c.beginPath(); for (let x = off; x < 92; x += 8) { c.moveTo(x, 35); c.lineTo(x, 75); } c.stroke();
      c.fillStyle = '#a3a9a5'; rr(c, 90, 30, 9, 50, 3); c.fill(); drawItem(c, st.out, 94.5, 55, 0.3);   /* the press at the end */
      const late = st.stage === 2;   /* late on, rot hides better */
      for (const it of st.items) {
        const col = it.k === 'ripe' ? '#ff9d2e' : it.k === 'green' ? '#8fc45a' : late ? '#e08a3a' : '#a87a42';
        rr(c, it.x - 6, it.y - 5, 12, 10, 4); c.fillStyle = col; c.fill();
        c.fillStyle = '#ffd9a8'; rr(c, it.x - 4, it.y - 3, 8, 3, 1.5); c.fill();
        if (it.k === 'rot') { const s = late ? 1 : 1.8; circ(c, it.x - 2, it.y + 1, s, '#4a3018'); circ(c, it.x + 2.5, it.y - 1, s * 0.8, '#4a3018'); }
      }
    },
  },
  roast: {
    wins: [[0.62, 0.8], [0.66, 0.78], [0.68, 0.76]],
    init(cx) { return Object.assign(mgBase(34, 8), { out: cx.out, r: 0, T: 0.35, phase: 'roast', tray: [], trayT: 0, ang: 0 }); },
    batch(st) { st.r = 0; st.phase = 'roast'; st.tray.length = 0; },
    update(st, dt) {
      if (mgTick(st, dt)) return true;
      if (st.phase === 'roast') {
        st.T = clamp(st.T + (st.hold && !st.stall ? 0.5 : -0.15) * dt, 0, 1);
        if (!st.stall) { st.r += dt * st.T * 0.28 * (1 + 0.2 * st.stage); st.ang += dt * 3; }
        if (st.r > 1.1) { mgBad(st, 0.5, L('Пережарено!'), 1); MG.roast.batch(st); }
      } else {
        st.trayT -= dt;
        if (st.trayT <= 0) {
          const left = st.tray.filter(b => b.bad && !b.gone).length;
          if (left) { st.pts = Math.max(0, st.pts - 0.25 * left); st.streak = 0; mgFlash(st, L('Брак в партии: ') + left, false); }
          MG.roast.batch(st);
        }
      }
      return false;
    },
    down(st, x, y) {
      if (st.stall) return;
      if (st.phase === 'roast') {
        if (inR(x, y, 15, 84, 11)) { st.hold = true; return; }
        if (!inR(x, y, 50, 52, 22)) return;
        st.hold = false;
        const [lo, hi] = MG.roast.wins[st.stage], mid = (lo + hi) / 2;
        if (st.r < 0.3) { mgFlash(st, L('Ещё рано'), false); return; }
        if (st.r >= lo && st.r <= hi) mgGood(st, 1, L('Ровная обжарка'));
        else if (Math.abs(st.r - mid) < 0.22) { st.pts += 0.4; st.streak = 0; mgFlash(st, st.r < lo ? L('Недожарено') : L('Чуть пережарено'), false); }
        else mgBad(st, 0.3, st.r < lo ? L('Недожарено') : L('Пережарено!'));
        /* now the tray: pick out the defects */
        st.phase = 'sort'; st.trayT = [4, 3.5, 3][st.stage];
        const nb = 2 + st.stage;
        for (let i = 0; i < 10; i++) st.tray.push({ x: 22 + (i % 5) * 14, y: 46 + Math.floor(i / 5) * 16, bad: false, gone: false });
        for (let k = 0; k < nb; k++) { let b; do { b = st.tray[Math.floor(Math.random() * 10)]; } while (b.bad); b.bad = true; b.kind = Math.random() < 0.5 ? 'burnt' : 'crack'; }
        return;
      }
      const b = st.tray.find(q => !q.gone && inR(x, y, q.x, q.y, 6));
      if (!b) { mgMiss(st); return; }
      b.gone = true;
      if (b.bad) st.pts += 0.25; else mgBad(st, 0.2, L('Хорошее зерно!'));
      if (!st.tray.some(q => q.bad && !q.gone)) { mgFlash(st, L('Чисто!'), true); st.trayT = Math.min(st.trayT, 0.3); }
    },
    up(st) { st.hold = false; },
    bean(c, x, y, s, col, seeds) {
      if (seeds) { ell(c, x, y, 2.4 * s, 4 * s, col); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 0.5; c.beginPath(); c.moveTo(x, y - 3 * s); c.lineTo(x, y + 3 * s); c.stroke(); }
      else { ell(c, x, y, 4 * s, 2.8 * s, col); c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(x - 3 * s, y); c.lineTo(x + 3 * s, y); c.stroke(); }
    },
    draw(c, st) {
      const seeds = st.out === 'seeds', [lo, hi] = MG.roast.wins[st.stage];
      const shade = r => { const k = clamp(r / 1.1, 0, 1); const R = Math.round(seeds ? 120 - 90 * k : 200 - 160 * k), G = Math.round(seeds ? 120 - 95 * k : 160 - 140 * k), B = Math.round(seeds ? 110 - 90 * k : 110 - 100 * k); return 'rgb(' + R + ',' + G + ',' + B + ')'; };
      if (st.phase === 'roast') {
        circ(c, 50, 52, 22, '#8a949d'); circ(c, 50, 52, 18, '#3a3f44');
        for (let i = 0; i < 12; i++) { const a = st.ang + i * 0.52; MG.roast.bean(c, 50 + Math.cos(a) * (6 + (i % 3) * 3.5), 52 + Math.sin(a) * (6 + (i % 3) * 3.5), 0.9, shade(st.r), seeds); }
        /* colour strip: where the beans are now, and the window to aim for */
        for (let k = 0; k < 20; k++) { c.fillStyle = shade(k / 20 * 1.1); c.fillRect(20 + k * 3, 80, 3, 4); }
        c.strokeStyle = '#2f8a4d'; c.lineWidth = 1; c.strokeRect(20 + lo / 1.1 * 60, 79.5, (hi - lo) / 1.1 * 60, 5);
        c.fillStyle = '#fff'; c.fillRect(20 + clamp(st.r / 1.1, 0, 1) * 60 - 0.6, 78, 1.2, 8);
        mgBtn(c, 15, 84, 9, st.hold ? '#ff8a3d' : '#e0442f', st.hold);
        mgText(c, L('Высыпать'), 50, 27, 3.4, '#7a4a22');
      } else {
        c.fillStyle = '#c9a06b'; rr(c, 12, 36, 76, 34, 5); c.fill();
        for (const b of st.tray) {
          if (b.gone) continue;
          MG.roast.bean(c, b.x, b.y, 1.2, b.bad && b.kind === 'burnt' ? '#1b1410' : shade(st.r), seeds);
          if (b.bad && b.kind === 'crack') { c.strokeStyle = '#fff'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(b.x - 2, b.y - 2.5); c.lineTo(b.x + 0.5, b.y); c.lineTo(b.x - 1, b.y + 2.5); c.stroke(); }
        }
        c.fillStyle = 'rgba(0,0,0,.2)'; rr(c, 20, 74, 60, 3, 1.5); c.fill(); c.fillStyle = '#ffd23f'; rr(c, 20, 74, 60 * clamp(st.trayT / [4, 3.5, 3][st.stage], 0, 1), 3, 1.5); c.fill();
        mgText(c, L('Убери брак'), 50, 30, 3.6, '#7a4a22');
      }
    },
  },
  whisk: {
    bands: [[2, 4.5], [2.4, 4.2], [2.8, 4]],
    init(cx) { return Object.assign(mgBase(34, 6), { out: cx.out, pace: 0, oil: false, emu: 0, sep: 0, wa: 0 }); },
    update(st, dt) {
      if (mgTick(st, dt)) return true;
      st.pace *= Math.exp(-dt * 1.2);   /* each stroke adds 1.2: a steady f strokes/s settles at f */
      if (st.stall) return false;
      const [lo, hi] = MG.whisk.bands[st.stage];
      if (st.oil) {
        if (st.pace >= lo && st.pace <= hi) st.emu += dt * 0.14 * (1 + 0.2 * st.stage);
        else st.sep += dt * (0.35 + 0.1 * st.stage) * (st.pace < lo ? 1 : 0.7);
      } else st.sep = Math.max(0, st.sep - dt * 0.2);
      if (st.sep >= 1) { mgBad(st, 0.6, L('Соус расслоился!'), 1); st.emu = 0; st.sep = 0; st.oil = false; }
      if (st.emu >= 1) { mgGood(st, 1, L('Банка готова!')); st.emu = 0; st.sep = Math.max(0, st.sep - 0.3); }
      return false;
    },
    down(st, x, y) {
      if (st.stall) return;
      if (inR(x, y, 84, 80, 10)) { st.oil = !st.oil; return; }
      if (inR(x, y, 45, 58, 26)) { st.pace += 1.2; st.wa += 0.9; }
    },
    draw(c, st) {
      const [lo, hi] = MG.whisk.bands[st.stage];
      ell(c, 45, 72, 28, 5, 'rgba(0,0,0,.15)'); c.fillStyle = '#e6eef2'; c.beginPath(); c.ellipse(45, 58, 26, 14, 0, 0, Math.PI); c.fill();
      ell(c, 45, 58, 26, 7, '#c9d6dc'); ell(c, 45, 58, 23, 5.6, st.sep > 0.5 ? '#f2e3a0' : '#fff3c4');
      for (let k = 0; k < Math.round(st.sep * 8); k++) circ(c, 30 + (k * 37) % 30, 56 + (k * 13) % 5, 1.2, 'rgba(230,180,40,.8)');   /* oil beads: the sauce splitting */
      c.strokeStyle = '#a3a9a5'; c.lineWidth = 1.4; c.beginPath(); const wx = 45 + Math.sin(st.wa) * 10; c.moveTo(wx, 56); c.lineTo(wx + 8, 30); c.stroke(); ell(c, wx, 55, 3, 4.5, 'rgba(163,169,165,.6)');
      if (st.oil) { c.strokeStyle = '#f2c230'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(70, 30); c.quadraticCurveTo(64, 40, 58, 54); c.stroke(); }
      c.fillStyle = '#f2c230'; rr(c, 67, 22, 8, 10, 2); c.fill();
      mgBtn(c, 84, 80, 9, st.oil ? '#f2c230' : '#c9c2a8', st.oil); mgText(c, st.oil ? L('Масло ✓') : L('Масло'), 84, 92 - 2, 3, '#7a4a22');
      /* pace meter with its band, and the batch */
      const X = v => 14 + clamp(v / 6, 0, 1) * 56;
      c.fillStyle = 'rgba(0,0,0,.15)'; rr(c, 14, 25, 56, 3.5, 1.7); c.fill(); c.fillStyle = '#6fd36a'; c.fillRect(X(lo), 25, X(hi) - X(lo), 3.5);
      c.fillStyle = '#2b2420'; rr(c, X(st.pace) - 0.8, 23.5, 1.6, 6.5, 0.8); c.fill(); mgText(c, L('Темп'), 10, 27, 3, '#7a4a22', 'right');
      c.fillStyle = 'rgba(0,0,0,.15)'; rr(c, 14, 84, 56, 3, 1.5); c.fill(); c.fillStyle = '#ffd23f'; rr(c, 14, 84, 56 * clamp(st.emu, 0, 1), 3, 1.5); c.fill();
      if (st.sep > 0.05) { c.fillStyle = '#ff5b4a'; rr(c, 14, 88, 56 * clamp(st.sep, 0, 1), 2, 1); c.fill(); }
      drawItem(c, st.out, 10, 86, 0.3);
    },
  },
  chutes: {
    xs: [28, 50, 72], GATE: 72,
    init() { return Object.assign(mgBase(32, 12), { lanes: [[], [], []], spawnT: 0.5, last: -9, drops: [], bx: 50, ph: 0 }); },
    update(st, dt) {
      if (mgTick(st, dt)) return true;
      st.spawnT -= dt;
      if (st.spawnT <= 0) {
        st.spawnT = [1.6, 1.2, 0.9][st.stage] * (0.7 + Math.random() * 0.6);
        st.lanes[Math.floor(Math.random() * 3)].push({ y: 24, bad: st.stage === 2 && Math.random() < 0.2 });
      }
      const v = [16, 20, 25][st.stage];
      st.lanes.forEach(q => {
        q.forEach((e, k) => { e.y = Math.min(e.y + v * dt, MG.chutes.GATE - k * 8); });
        if (q.length > 3) { q.splice(0, 2); mgBad(st, 0.5, L('Яйца столкнулись!')); }   /* the chute is jammed: the front two crack */
      });
      st.ph += dt * [1.1, 1.4, 1.8][st.stage]; st.bx = 50 + 24 * Math.sin(st.ph);   /* the basket glides under the chutes */
      for (const d of st.drops) d.t -= dt;
      st.drops = st.drops.filter(d => d.t > 0);
      return false;
    },
    down(st, x, y) {
      if (st.stall) return;
      const k = MG.chutes.xs.findIndex(cx => Math.abs(x - cx) < 9);
      if (k < 0 || y < 22) { mgMiss(st); return; }
      const q = st.lanes[k], e = q[0];
      if (!e || e.y < MG.chutes.GATE - 1) { mgMiss(st); return; }
      q.shift();
      if (e.bad) { st.pts += 0.2; mgFlash(st, L('Битое — в сторону'), true); return; }
      st.drops.push({ x: MG.chutes.xs[k], t: 0.35 });
      if (Math.abs(st.bx - MG.chutes.xs[k]) >= 7) { mgBad(st, 0.5, L('Мимо корзины!')); return; }
      if (st.e - st.last < 0.45) mgBad(st, 0.4, L('Разбились в корзине!'));
      else mgGood(st, 1, st.streak > 0 && st.streak % 5 === 4 ? L('Отлично!') : '');
      st.last = st.e;
    },
    draw(c, st) {
      for (const [k, x] of MG.chutes.xs.entries()) {
        c.fillStyle = '#c9a06b'; rr(c, x - 6, 22, 12, 54, 4); c.fill(); c.fillStyle = '#e8cfa0'; rr(c, x - 4, 22, 8, 54, 3); c.fill();
        c.fillStyle = '#7a4a22'; c.fillRect(x - 7, MG.chutes.GATE + 4.5, 14, 2);   /* the gate */
        st.lanes[k].forEach((e, i) => { ell(c, x, e.y, 3.2, 4, e.bad ? '#cfc8b8' : '#fff7ea'); if (e.bad) { c.strokeStyle = '#6b625c'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(x - 2, e.y - 2); c.lineTo(x, e.y); c.lineTo(x - 1, e.y + 2); c.stroke(); } });
        if (st.lanes[k].length >= 3) mgText(c, '!', x + 9, MG.chutes.GATE - 8, 5, '#c83c2d');
      }
      for (const d of st.drops) ell(c, d.x, 80 + (1 - d.t / 0.35) * 6, 3, 3.6, '#fff7ea');
      c.fillStyle = '#9b6a3a'; rr(c, st.bx - 8, 84, 16, 6, 3); c.fill();   /* the basket */
      for (const x of MG.chutes.xs) if (Math.abs(st.bx - x) < 7) { c.fillStyle = 'rgba(111,211,106,.5)'; c.fillRect(x - 6, MG.chutes.GATE + 7, 12, 2); }
    },
  },
  cheese: {
    xs: [38, 60, 82], band: [0.4, 0.65],
    init(cx) { return Object.assign(mgBase(36, 6), { out: cx.out, T: 0.52, dv: 0, molds: [0, 0.35, 0.7].map(p => ({ s: 'warm', p, sp: 0, t: 0, q: 1 })) }); },
    update(st, dt) {
      if (mgTick(st, dt)) return true;
      const mag = [0.04, 0.07, 0.1][st.stage];
      st.dv = clamp(st.dv + (Math.random() - 0.5) * dt * mag * 6, -mag, mag);
      st.T = clamp(st.T + st.dv * dt, 0, 1);
      if (st.stall) return false;
      const [lo, hi] = MG.cheese.band, ok = st.T >= lo && st.T <= hi;
      for (const m of st.molds) {
        if (m.s === 'warm' || m.s === 'ripen') {
          if (ok) m.p += dt * (m.s === 'warm' ? 0.15 : 0.12) * (1 + 0.15 * st.stage); else m.sp += dt * 0.25;
          if (m.sp >= 1) { mgBad(st, 0.5, L('Сыр испортился!')); Object.assign(m, { s: 'warm', p: 0, sp: 0, q: 1 }); continue; }
          if (m.p >= 1) { m.s = m.s === 'warm' ? 'press' : 'flip'; m.t = 0; m.p = 0; }
        } else {
          m.t += dt;
          if (m.s === 'press' && m.t > 3) { m.s = 'ripen'; m.q = 0.5; st.streak = 0; mgFlash(st, L('Творог рассыпался'), false); }
          if (m.s === 'flip' && m.t > 4) { m.sp += dt * 0.5; if (m.sp >= 1) { mgBad(st, 0.5, L('Пересушен!')); Object.assign(m, { s: 'warm', p: 0, sp: 0, q: 1 }); } }
        }
      }
      return false;
    },
    down(st, x, y) {
      if (st.stall) return;
      if (inR(x, y, 12, 40, 8)) { st.T = Math.min(1, st.T + 0.08); return; }
      if (inR(x, y, 12, 80, 8)) { st.T = Math.max(0, st.T - 0.08); return; }
      const k = MG.cheese.xs.findIndex(mx => inR(x, y, mx, 58, 10));
      if (k < 0) { mgMiss(st); return; }
      const m = st.molds[k];
      if (m.s === 'press') { m.s = 'ripen'; m.p = 0; m.q = 1; mgFlash(st, L('Отжато'), true); }
      else if (m.s === 'flip') { if (m.q >= 1) mgGood(st, 1, L('Головка сыра!')); else { st.pts += 0.5; st.streak = 0; } Object.assign(m, { s: 'warm', p: 0, sp: 0, q: 1 }); }
      else { mgMiss(st); mgFlash(st, L('Рано'), false); }
    },
    draw(c, st) {
      const [lo, hi] = MG.cheese.band;
      mgGauge(c, 12, 48, 72, st.T, lo, hi, 5);
      mgBtn(c, 12, 40, 6, '#e0442f', false); mgText(c, '+', 12, 40.3, 6, '#fff'); mgBtn(c, 12, 80, 6, '#4aa3df', false); mgText(c, '−', 12, 80.3, 6, '#fff');
      st.molds.forEach((m, k) => {
        const x = MG.cheese.xs[k], ready = m.s === 'press' || m.s === 'flip', pulse = ready ? 1 + Math.abs(Math.sin(st.e * 6)) * 0.08 : 1;
        c.save(); c.translate(x, 58); c.scale(pulse, pulse);
        circ(c, 0, 0, 9, '#9b6a3a'); circ(c, 0, 0, 7.5, m.s === 'warm' ? '#fbfaf7' : m.s === 'press' ? '#f4f0dc' : '#f4d77a');
        if (m.s === 'ripen' || m.s === 'flip') { circ(c, -2, -2, 1.2, '#e0bf55'); circ(c, 2.5, 1.5, 1, '#e0bf55'); }
        if (m.sp > 0.05) circ(c, 0, 0, 7.5, 'rgba(90,120,60,' + clamp(m.sp * 0.6, 0, 0.6) + ')');
        c.restore();
        c.strokeStyle = '#ffd23f'; c.lineWidth = 1.2; c.beginPath(); c.arc(x, 58, 11, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(m.p, 0, 1)); c.stroke();
        if (m.s === 'press') mgText(c, '⬇', x, 44, 5, '#2f8a4d'); if (m.s === 'flip') mgText(c, '↻', x, 44, 5, '#2f8a4d');
      });
    },
  },
  stuff: {
    init(cx) { return Object.assign(mgBase(34, 9), { out: cx.out, fill: 0, bubbles: [] }); },
    update(st, dt) {
      if (mgTick(st, dt)) return true;
      if (st.stall) return false;
      if (st.hold) {
        st.fill += dt * [0.28, 0.34, 0.4][st.stage];
        if (Math.random() < dt * (0.6 + 0.5 * st.stage)) st.bubbles.push({ x: 30 + Math.random() * Math.max(4, st.fill * 46), r: 1.5 });
      }
      for (const b of st.bubbles) b.r += dt * (1.2 + 0.4 * st.stage);
      if (st.bubbles.some(b => b.r >= 5)) { mgBad(st, 0.5, L('Оболочка лопнула!'), 0.8); st.fill = Math.max(0, st.fill - 0.3); st.bubbles.length = 0; }
      if (st.fill > 1.12) { mgBad(st, 0.4, L('Переполнено!'), 0.8); st.fill = 0; st.bubbles.length = 0; }
      return false;
    },
    down(st, x, y) {
      if (st.stall) return;
      const i = st.bubbles.findIndex(b => inR(x, y, b.x, 56, b.r + 3));
      if (i >= 0) { st.bubbles.splice(i, 1); st.pts += 0.05; return; }
      if (inR(x, y, 86, 80, 9)) {   /* twist the link */
        if (st.fill < 0.6) { mgFlash(st, L('Ещё мало'), false); return; }
        if (st.fill >= 0.85 && st.fill <= 1.05 && !st.bubbles.length) mgGood(st, 1, L('Ровная колбаска!'));
        else { st.pts += 0.4; st.streak = 0; mgFlash(st, L('Неровно'), false); }
        st.fill = 0; st.bubbles.length = 0; st.hold = false; return;
      }
      if (x < 30 && y > 30) st.hold = true;
    },
    up(st) { st.hold = false; },
    draw(c, st) {
      c.fillStyle = '#a3a9a5'; rr(c, 8, 38, 18, 34, 4); c.fill();   /* the filler with its plunger */
      c.fillStyle = '#c96f7c'; c.fillRect(10, 50 + (st.hold ? 4 : 0), 14, 20 - (st.hold ? 4 : 0));
      c.fillStyle = '#6b625c'; c.fillRect(15, 28 + (st.hold ? 8 : 0), 4, 14); rr(c, 9, 26 + (st.hold ? 8 : 0), 16, 4, 2); c.fill();
      c.fillStyle = 'rgba(255,240,235,.55)'; rr(c, 26, 50, 52, 12, 6); c.fill();   /* the casing */
      c.fillStyle = st.fill > 1.05 ? '#d04a3a' : '#b5523f'; rr(c, 26, 50, 52 * clamp(st.fill, 0, 1.12) / 1.12, 12, 6); c.fill();
      c.strokeStyle = '#2f8a4d'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(26 + 52 * 0.85 / 1.12, 47); c.lineTo(26 + 52 * 0.85 / 1.12, 65); c.moveTo(26 + 52 * 1.05 / 1.12, 47); c.lineTo(26 + 52 * 1.05 / 1.12, 65); c.stroke();
      for (const b of st.bubbles) { circ(c, b.x, 56, b.r, b.r > 3.6 ? 'rgba(255,220,220,.95)' : 'rgba(255,255,255,.85)'); }
      mgBtn(c, 86, 80, 8, '#b5523f', false); mgText(c, '↻', 86, 80.5, 6, '#fff'); mgText(c, L('Крутить'), 86, 91 - 1, 3, '#7a4a22');
      mgText(c, L('Держи поршень'), 17, 79, 2.8, '#7a4a22');
    },
  },
  roller: {
    init(cx) { return Object.assign(mgBase(32, 14), { out: cx.out, gap: 1, clumps: [], spawnT: 0.3, ang: 0 }); },
    update(st, dt) {
      if (mgTick(st, dt)) return true;
      st.spawnT -= dt;
      if (st.spawnT <= 0) { st.spawnT = [1.6, 1.25, 0.95][st.stage] * (0.8 + Math.random() * 0.4); st.clumps.push({ x: -6, s: Math.floor(Math.random() * 3) }); }
      const v = [12, 16, 21][st.stage]; st.ang += dt * v * 0.2;
      for (const k of st.clumps) k.x += v * dt;
      st.clumps = st.clumps.filter(k => {
        if (k.x < 70) return true;
        if (st.gap === k.s) mgGood(st, 1);
        else if (st.gap < k.s) mgBad(st, 0.4, L('Валки заклинило!'), 0.8);
        else { st.streak = 0; mgFlash(st, L('Не расплющено'), false); }
        return false;
      });
      return false;
    },
    down(st, x, y) {
      if (st.stall) return;
      if (inR(x, y, 22, 84, 8)) { st.gap = Math.max(0, st.gap - 1); return; }
      if (inR(x, y, 44, 84, 8)) { st.gap = Math.min(2, st.gap + 1); return; }
    },
    draw(c, st) {
      c.fillStyle = '#5d666e'; rr(c, 0, 52, 72, 10, 3); c.fill();
      for (const k of st.clumps) { const r = [3, 5, 7][k.s]; ell(c, k.x, 52 - r * 0.5, r * 1.3, r, '#e8c15a'); for (let i = 0; i < 3; i++) circ(c, k.x - r * 0.6 + i * r * 0.6, 52 - r * 0.6, 0.8, '#b8862e'); }
      const g = [2, 5, 8][st.gap];   /* the two rollers, apart by the gap */
      c.save(); c.translate(76, 50 - g / 2 - 8); c.rotate(st.ang); circ(c, 0, 0, 8, '#a3a9a5'); c.fillStyle = '#6b625c'; c.fillRect(-1, -8, 2, 16); c.restore();
      c.save(); c.translate(76, 50 + g / 2 + 8); c.rotate(-st.ang); circ(c, 0, 0, 8, '#a3a9a5'); c.fillStyle = '#6b625c'; c.fillRect(-1, -8, 2, 16); c.restore();
      drawItem(c, st.out, 92, 50, 0.4);
      mgBtn(c, 22, 84, 7, '#8a949d', false); mgText(c, '−', 22, 84.3, 6, '#fff'); mgBtn(c, 44, 84, 7, '#8a949d', false); mgText(c, '+', 44, 84.3, 6, '#fff');
      mgText(c, L('Зазор: ') + ['S', 'M', 'L'][st.gap], 66, 84, 3.6, '#7a4a22');
      for (let s = 0; s < 3; s++) { const r = [3, 5, 7][s]; ell(c, 14 + s * 16, 32, r * 1.3 * 0.6, r * 0.6, '#e8c15a'); mgText(c, ['S', 'M', 'L'][s], 14 + s * 16, 38, 2.8, '#7a4a22'); }
    },
  },
  bars: {
    HOP: 35, PRESS: 65,
    init(cx) { return Object.assign(mgBase(34, 9), { out: cx.out, molds: [], spawnT: 0.2 }); },
    update(st, dt) {
      if (mgTick(st, dt)) return true;
      st.spawnT -= dt;
      if (st.spawnT <= 0) { st.spawnT = [3, 2.4, 1.9][st.stage]; st.molds.push({ x: -6, add: false, d: 0, crushed: false }); }
      const v = [10, 13, 16][st.stage];
      for (const m of st.molds) {
        m.x += v * dt;
        if (st.hold && !st.stall && Math.abs(m.x - MG.bars.PRESS) < 7 && !m.crushed) {
          m.d += dt * 1.1 * (1 + 0.2 * st.stage);
          if (m.d > 1.15) { m.crushed = true; mgBad(st, 0.3, L('Пережато!')); }
        }
      }
      st.molds = st.molds.filter(m => {
        if (m.x < 96) return true;
        if (m.crushed) return false;
        const dOk = m.d >= 0.7 && m.d <= 1.0;
        if (m.add && dOk) mgGood(st, 1, st.streak > 0 && st.streak % 4 === 3 ? L('Отлично!') : '');
        else if (m.add || dOk) { st.pts += 0.4; st.streak = 0; mgFlash(st, m.add ? L('Слабо прессован') : L('Без добавок'), false); }
        else mgBad(st, 0.2, L('Брак'));
        return false;
      });
      return false;
    },
    down(st, x, y) {
      if (st.stall) return;
      if (inR(x, y, MG.bars.HOP, 32, 9)) {
        const m = st.molds.find(q => Math.abs(q.x - MG.bars.HOP) < 6 && !q.add);
        if (m) m.add = true; else mgMiss(st);
        return;
      }
      if (inR(x, y, MG.bars.PRESS, 32, 9)) st.hold = true;
    },
    up(st) { st.hold = false; },
    draw(c, st) {
      c.fillStyle = '#5d666e'; rr(c, 0, 60, 100, 8, 3); c.fill();
      for (const m of st.molds) {
        c.fillStyle = '#7a4a22'; rr(c, m.x - 7, 52, 14, 8, 2); c.fill();
        c.fillStyle = m.crushed ? '#6b625c' : 'rgb(' + Math.round(230 - 60 * clamp(m.d, 0, 1)) + ',' + Math.round(180 - 70 * clamp(m.d, 0, 1)) + ',90)'; rr(c, m.x - 6, 53, 12, 6, 2); c.fill();
        if (m.add) for (let i = 0; i < 4; i++) circ(c, m.x - 4 + i * 2.6, 55 + (i % 2), 0.9, '#7a2a3a');
        if (m.d > 0.05) { c.fillStyle = m.d >= 0.7 && m.d <= 1 ? '#2f8a4d' : '#c25a12'; c.fillRect(m.x - 6, 50, 12 * clamp(m.d / 1.15, 0, 1), 1.2); }
      }
      /* hopper with add-ins, and the press head that comes down while held */
      c.fillStyle = '#9b6a3a'; c.beginPath(); c.moveTo(MG.bars.HOP - 8, 24); c.lineTo(MG.bars.HOP + 8, 24); c.lineTo(MG.bars.HOP + 3, 40); c.lineTo(MG.bars.HOP - 3, 40); c.closePath(); c.fill();
      for (let i = 0; i < 5; i++) circ(c, MG.bars.HOP - 5 + i * 2.5, 27, 1, '#7a2a3a');
      c.fillStyle = '#a3a9a5'; c.fillRect(MG.bars.PRESS - 1.5, 24, 3, st.hold ? 22 : 14); rr(c, MG.bars.PRESS - 8, st.hold ? 44 : 36, 16, 5, 2); c.fill();
      mgText(c, L('Добавки'), MG.bars.HOP, 46, 3, '#7a4a22'); mgText(c, L('Пресс'), MG.bars.PRESS, 21, 3, '#7a4a22');
      drawItem(c, st.out, 92, 80, 0.4);
    },
  },
  can: {
    HEAD: 55,
    init(cx) { return Object.assign(mgBase(34, 12), { out: cx.out, cans: [], spawnT: 0.3, press: 0 }); },
    update(st, dt) {
      if (mgTick(st, dt)) return true;
      st.press = Math.max(0, st.press - dt * 4);
      st.spawnT -= dt;
      if (st.spawnT <= 0) { st.spawnT = [1.3, 1.0, 0.8][st.stage] * (0.8 + Math.random() * 0.4); st.cans.push({ x: -6, sealed: false, dent: st.stage >= 1 && Math.random() < 0.2, crushed: false }); }
      const v = [14, 18, 23][st.stage];
      for (const k of st.cans) k.x += v * dt;
      st.cans = st.cans.filter(k => { if (k.x < 98) return true; if (!k.sealed && !k.dent && !k.crushed) st.streak = 0; return false; });
      return false;
    },
    down(st, x, y) {
      if (st.stall) return;
      if (y < 22) return;
      st.press = 1;
      const w = [4, 3.2, 2.6][st.stage], near = st.cans.find(k => !k.sealed && !k.crushed && Math.abs(k.x - MG.can.HEAD) < 8);
      if (!near) { mgMiss(st); return; }
      if (Math.abs(near.x - MG.can.HEAD) > w) { near.crushed = true; mgBad(st, 0.4, L('Крышка смята!')); return; }
      near.sealed = true;
      if (near.dent) mgBad(st, 0.4, L('Мятая банка!'));
      else mgGood(st, 1);
    },
    draw(c, st) {
      c.fillStyle = '#5d666e'; rr(c, 0, 64, 100, 8, 3); c.fill();
      for (const k of st.cans) {
        c.fillStyle = k.crushed ? '#8a817b' : '#b9c3ca'; rr(c, k.x - 5, k.dent ? 52 : 50, 10, k.dent ? 12 : 14, 2); c.fill();
        c.fillStyle = '#e0442f'; c.fillRect(k.x - 5, 55, 10, 4);
        if (k.dent) { c.strokeStyle = '#6b625c'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(k.x - 4, 53); c.lineTo(k.x, 56); c.lineTo(k.x + 3, 53); c.stroke(); }
        if (k.sealed) { c.fillStyle = '#7a8a94'; c.fillRect(k.x - 5.5, k.dent ? 51 : 49, 11, 2); }
      }
      const hy = 30 + st.press * 16;   /* the sealing head */
      c.fillStyle = '#6b625c'; c.fillRect(MG.can.HEAD - 1.5, 22, 3, hy - 22); c.fillStyle = '#a3a9a5'; rr(c, MG.can.HEAD - 7, hy, 14, 4, 2); c.fill();
      c.strokeStyle = 'rgba(47,138,77,.6)'; c.lineWidth = 0.6; const w = [4, 3.2, 2.6][st.stage]; c.strokeRect(MG.can.HEAD - w, 48, w * 2, 18);
      drawItem(c, st.out, 92, 84, 0.4); mgText(c, L('Жми, когда банка под головкой'), 50, 82, 3, '#7a4a22');
    },
  },
});

/* every district's two buildings, and the coop, now have their own craft */
Object.assign(MG_CRAFT, {
  pumpkin: ['sort', 'oven'], cocoa: ['roast', 'oven'], sunflower: ['roast', 'press'], hens: ['whisk', 'oven'],
  cows: ['cheese', 'oven'], fish: ['smoke', 'can'], pigs: ['stuff', 'oven'], horses: ['roller', 'bars'],
});
Object.assign(MG_TITLE, {
  sort: () => L('Отбери спелые куски'), roast: () => L('Обжарь и отсортируй'), whisk: () => L('Взбей соус ровно'), chutes: () => L('Собери яйца без столкновений'),
  cheese: () => L('Сквась, отожми, дай созреть'), stuff: () => L('Набей колбаски без пузырей'), roller: () => L('Плющи овёс'), bars: () => L('Формуй батончики'), can: () => L('Закатай банки'),
});
Object.assign(MG_HINT, {
  sort: () => L('Жми спелые и гнилые куски, зелёные не трогай'),
  roast: () => L('Держи огонь, высыпай в нужный цвет, убери брак'),
  whisk: () => L('Стучи по миске ровно, открой масло'),
  chutes: () => L('Выпускай яйцо, когда корзина под желобом'),
  cheese: () => L('Держи температуру, отжимай и переворачивай вовремя'),
  stuff: () => L('Держи поршень, прокалывай пузыри, крути колбаску'),
  roller: () => L('Подстраивай зазор валков под размер комка'),
  bars: () => L('Добавки у бункера, плотность под прессом'),
  can: () => L('Закатывай ровно под головкой, мятые пропускай'),
});
