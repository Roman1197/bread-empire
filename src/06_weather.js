/* ===== 06 weather: storms, heat waves and gentle rain =====
   Every few minutes something comes over the farm, once the third district is open. Each asks for a different thing:
   - storm: a warning first, then lightning flattens ripe crops on up to three nearby fields. The player stands on a
     field for a moment to cover it. Rain waters the farm afterwards, covered or not.
   - heat wave: the three nearest ovens heat up three times as fast, so they need visits; thirsty customers tip more.
   - gentle rain: nothing to do, everything planted grows faster.
   All fields covered, or no batch burnt: a reward. Workers never help. The weather stands still while a mini-game is
   open. Not saved. The regions' own climate (06_regions.js) stays as it was: no gentle rain or heat where it makes no sense. */
const WX = { type: '', st: '', left: 0, t: 150, last: '', fields: [], ovens: [], hit: 0, lost: 0, wet: 0, bow: 0, flash: 0, bolt: { x: 0, y: 0, age: 9 } };
const WX_WARN = { storm: 14, heat: 6, rain: 0 }, WX_LEN = { storm: 26, heat: 40, rain: 35 };
const COVER_TIME = 1.1, WX_HEAT = 3, WX_TIP = 1.5, WX_GROW = 1.5, WX_IC = { storm: '⛈️', heat: '🥵', rain: '🌦️' };
const wxGo = k => WX.type === k && WX.st === 'go';
const wxHeat = pr => (wxGo('heat') && WX.ovens.includes(pr) ? WX_HEAT : 1);
const wxTip = () => (wxGo('heat') ? WX_TIP : 1);
const wxGrow = f => (!f.c.animal && (WX.wet > 0 || wxGo('rain')) ? WX_GROW : 1);
const calmMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
function wxReset() { Object.assign(WX, { type: '', st: '', left: 0, t: 150, last: '', hit: 0, lost: 0, wet: 0, bow: 0, flash: 0 }); WX.fields.length = WX.ovens.length = 0; WX.bolt.age = 9; }

/* an oven only the player looks after: a manager keeps his own from burning */
const wxOven = pr => pr.st.built && heats(pr) && !mgrOwned(pr.ch);
function wxCan(k) {
  if (k === 'storm') return true;
  if (k === 'heat') return known(3) && regionMod('heat') >= 1 && SKY.night < 0.2 && allProcs().some(wxOven);
  return !regionNow().weather;
}
function wxStart(k) {
  WX.fields.length = WX.ovens.length = 0;
  if (k === 'heat') WX.ovens = allProcs().filter(wxOven).sort((a, b) => Math.hypot(a.zx - P.x, a.zy - P.y) - Math.hypot(b.zx - P.x, b.zy - P.y)).slice(0, 3);
  if (k === 'storm') {
    const fs = W.fields.filter(f => !f.c.animal && S.ch[f.ch].unlocked).sort((a, b) => Math.hypot(a.cx - P.x, a.cy - P.y) - Math.hypot(b.cx - P.x, b.cy - P.y));
    for (const f of fs.slice(0, 3)) WX.fields.push({ f, k: 0, done: false });
    if (!WX.fields.length) return false;
    if (PEST.flock.on) crowsLeave();
  }
  Object.assign(WX, { type: k, last: k, st: WX_WARN[k] ? 'warn' : 'go', left: WX_WARN[k] || WX_LEN[k], lost: 0, hit: 1.5 });
  if (k === 'storm') { banner('⛈️ ' + L('Идёт гроза!'), L('Накрой поля: постой на каждом'), ''); Sfx.play('thunder'); }
  else if (k === 'heat') { banner('🥵 ' + L('Идёт жара!'), L('Заходи в печи, чтобы они не перегрелись'), ''); Sfx.play('whoosh'); }
  else { toast('🌦️ ' + L('Тёплый дождик: посевы растут быстрее'), 'good'); Sfx.play('whoosh'); }
  buzz('ok');
  return true;
}
function wxEnd() {
  const k = WX.type, n = k === 'storm' ? WX.fields.length : WX.ovens.length;
  const won = k === 'storm' ? WX.fields.every(o => o.done) && !WX.lost : k === 'heat' ? !WX.lost : false;
  if (k === 'storm') { WX.wet = 45; WX.bow = SKY.night < 0.3 ? 12 : 0; }
  if (won) {
    const v = Math.round(Math.max(20 + 8 * (S.lv || 1), inc.rate * 10) * n);
    giftMoney(v); coinsToHud(8, P.x, P.y - 30); lifeAdd('wx', 1); rushAdd(0.2); Sfx.play('goal');
    toast((k === 'storm' ? '🌈 ' + L('Урожай спасён! ') : '😎 ' + L('Ничего не подгорело! ')) + '+$' + fmt(v), 'bonus');
  } else if (k === 'storm') toast(WX.lost ? L('Гроза побила урожай: ') + WX.lost + L('. Зато земля напилась') : L('Гроза прошла. Земля напилась, всё растёт быстрее'), WX.lost ? 'warn' : 'good');
  else if (k === 'heat') toast(L('Жара спала'));
  WX.type = WX.st = ''; WX.fields.length = WX.ovens.length = 0; WX.t = rnd(170, 260);
}
function wxPick() {
  const c = ['storm', 'heat', 'rain'].filter(k => k !== WX.last && wxCan(k));
  return c.length ? c[rndi(0, c.length - 1)] : 'storm';
}
function strike(f) {   /* lightning flattens a ripe plant and its neighbour */
  let n = 0;
  const s = rndi(0, f.tiles.length - 1);
  for (let i = 0; i < f.tiles.length && n < 2; i++) {
    const t = f.tiles[(s + i) % f.tiles.length];
    if (!t.active || t.g < 1) continue;
    t.g = 0; t.shake = 0.4; n++;
    if (n === 1) { WX.bolt.x = t.x; WX.bolt.y = t.y; WX.bolt.age = 0; }
    for (let k = 0; k < 4; k++) part(t.x, t.y - 4, { kind: 'stalk', vx: rnd(-60, 60), vy: rnd(-110, -50), g: 380, life: rnd(0.6, 0.9), size: rnd(2.5, 4), rot: rnd(TAU), vr: rnd(-12, 12), color: f.c.col, gy: t.y + 6, bn: 0.4 });
  }
  if (n) { WX.lost += n; WX.flash = 1; Sfx.play('thunder'); if (inView(WX.bolt.x, WX.bolt.y, 60)) FX.shake = Math.max(FX.shake || 0, 3); }
}
function updateWx(dt) {
  WX.flash = Math.max(0, WX.flash - dt * 3); WX.bolt.age += dt;
  if (!known(2) || MINI.open) return;
  WX.wet = Math.max(0, WX.wet - dt); WX.bow = Math.max(0, WX.bow - dt);
  if (!WX.type) { WX.t -= dt; if (WX.t <= 0 && paceAsk('wx') && !wxStart(wxPick())) WX.t = 60; return; }
  WX.left -= dt;
  if (WX.type === 'storm') {
    for (const o of WX.fields) {
      if (o.done) continue;
      const f = o.f, on = P.x > f.x0 - 26 && P.x < f.x1 + 26 && P.y > f.y0 - 26 && P.y < f.y1 + 26;
      o.k = clamp(o.k + (on ? dt / COVER_TIME : -dt), 0, 1);
      if (o.k >= 1) { o.done = true; Sfx.play('buy'); buzz('ok'); ftext(P.x, P.y - 74, L('Накрыто!'), { color: '#9fe0ff', size: 18, life: 1.2 }); }
    }
    if (WX.st === 'go') {
      WX.hit -= dt;
      if (WX.hit <= 0) { WX.hit = 1.8; for (const o of WX.fields) if (!o.done) { strike(o.f); break; } if (WX.fields.length > 1) WX.fields.push(WX.fields.shift()); }
    }
  }
  if (WX.left > 0) return;
  if (WX.st === 'warn') { WX.st = 'go'; WX.left = WX_LEN[WX.type]; if (WX.type === 'storm') { WX.flash = 0.8; Sfx.play('thunder'); } return; }
  wxEnd();
}
/* where the player is needed: the nearest open field, or the hottest oven */
const wxT = { x: 0, y: 0 };
let wxPr = null;
function wxTarget() {
  if (WX.type === 'storm') {
    let bd = 1e9;
    for (const o of WX.fields) {
      if (o.done) continue;
      const f = o.f, x = clamp(P.x, f.x0 + 14, f.x1 - 14), y = clamp(P.y, f.y0 + 14, f.y1 - 14), d = Math.hypot(x - P.x, y - P.y);
      if (d < bd) { bd = d; wxT.x = x; wxT.y = y; }
    }
    return bd < 1e9 ? wxT : null;
  }
  if (WX.type !== 'heat') return null;
  if (wxPr && WX.ovens.includes(wxPr) && (wxPr.heat || 0) > 0.12) { wxT.x = wxPr.zx; wxT.y = wxPr.zy; return wxT; }   /* stay with one oven until it is cool */
  wxPr = null;
  let hot = 0.45;
  for (const pr of WX.ovens) if ((pr.heat || 0) > hot) { hot = pr.heat; wxPr = pr; wxT.x = pr.zx; wxT.y = pr.zy; }
  return hot > 0.45 ? wxT : null;
}
function wxChip() {   /* the chip under the task */
  if (!WX.type) return '';
  let s = '';
  if (WX.type === 'storm') { let n = 0; for (const o of WX.fields) if (o.done) n++; s = L('Накрой поля') + ' ' + n + '/' + WX.fields.length; }
  else s = WX.type === 'heat' ? L('Жара: следи за печами') : L('Дождик: рост ×1,5');
  return '<div class="chip wx">' + WX_IC[WX.type] + ' ' + s + '<b>' + Math.ceil(WX.left) + '</b></div>';
}

/* ---------- drawing ---------- */
function drawCovers(c, t) {   /* on the ground: open fields blink, covered ones lie under a tarpaulin */
  for (const o of WX.fields) {
    const f = o.f, x = f.x0, y = f.y0, w = f.x1 - f.x0, h = f.y1 - f.y0;
    if (!inView(f.cx, f.cy, Math.max(w, h) / 2 + 40)) continue;
    if (!o.done) {
      c.save(); c.globalAlpha = 0.55 + 0.45 * Math.sin(t * 6); c.strokeStyle = '#ffd23f'; c.lineWidth = 5; c.setLineDash([18, 12]); c.lineDashOffset = -t * 30;
      rr(c, x - 8, y - 8, w + 16, h + 16, 14); c.stroke(); c.restore();
      if (o.k <= 0) continue;
    }
    c.save(); c.beginPath(); c.rect(x - 12, y - 12, (w + 24) * o.k, h + 26); c.clip();   /* it unrolls while the player stands there */
    rr(c, x - 6, y - 4, w + 12, h + 14, 8); c.fillStyle = 'rgba(20,50,80,.25)'; c.fill();
    rr(c, x - 8, y - 9, w + 16, h + 16, 8); c.fillStyle = 'rgba(62,142,208,.74)'; c.fill();
    c.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 6; i++) c.fillRect(x - 8 + (w + 16) * (i + 0.1) / 6, y - 9, (w + 16) / 14, h + 16);
    c.strokeStyle = '#2b6da8'; c.lineWidth = 3; rr(c, x - 8, y - 9, w + 16, h + 16, 8); c.stroke();
    for (let i = 0; i < 4; i++) { const px = i & 1 ? x + w + 6 : x - 6, py = i & 2 ? y + h + 5 : y - 6; circ(c, px, py, 5, '#7a4a22'); circ(c, px, py - 1, 3, '#a8703c'); }
    c.restore();
  }
}
function drawBolt(c) {
  const b = WX.bolt; if (b.age > 0.28) return;
  c.save(); c.globalAlpha = 1 - b.age / 0.28; c.lineJoin = 'round';
  for (const [lw, col] of [[9, 'rgba(150,200,255,.5)'], [3.4, '#fffbe0']]) {
    c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(b.x + 40, b.y - 420);
    for (let i = 1; i < 8; i++) c.lineTo(b.x + 40 * (1 - i / 8) + (hash2(i, b.x | 0, 5) - 0.5) * 54, b.y - 420 * (1 - i / 8));
    c.lineTo(b.x, b.y); c.stroke();
  }
  c.restore();
}
/* screen space, over the farm and under the HUD */
let wxDark = 0, wxHot = 0;
function drawWx(c, t) {
  const tgtD = WX.type === 'storm' ? (WX.st === 'go' ? 0.34 : 0.2) : wxGo('rain') ? 0.1 : 0, tgtH = WX.type === 'heat' ? (WX.st === 'go' ? 0.17 : 0.08) : 0;
  wxDark += (tgtD - wxDark) * 0.04; wxHot += (tgtH - wxHot) * 0.04;
  if (wxDark > 0.005) { c.fillStyle = 'rgba(28,42,74,' + (wxDark * (1 - SKY.night * 0.6)).toFixed(3) + ')'; c.fillRect(0, 0, vw, vh); }
  if (wxHot > 0.005) {
    c.fillStyle = 'rgba(255,140,30,' + wxHot.toFixed(3) + ')'; c.fillRect(0, 0, vw, vh);
    const R = vw * 0.8 + Math.sin(t * 1.5) * 14; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, wxHot * 4); c.drawImage(glowSprite(), vw - R * 0.5, -R * 0.42, R, R); c.restore();
  }
  const storm = wxGo('storm');
  if (storm || wxGo('rain')) {
    const N = storm ? 80 : 40, v = storm ? 760 : 460, sl = storm ? 15 : 5, len = storm ? 24 : 13;
    c.strokeStyle = storm ? 'rgba(200,222,255,.5)' : 'rgba(205,228,255,.5)'; c.lineWidth = 1.4; c.beginPath();
    for (let i = 0; i < N; i++) { const y = (hash2(i, 12, 31) * vh + t * v) % (vh + 30) - 15, x = (hash2(i, 11, 30) * (vw + 80) - t * v * sl / len % (vw + 80) + 9 * (vw + 80)) % (vw + 80) - 40; c.moveTo(x, y); c.lineTo(x - sl, y + len); }
    c.stroke();
  }
  if (WX.bow > 0) {
    const a = Math.min(1, WX.bow / 3, (12 - WX.bow) / 1.5) * 0.34, col = ['#ff5b5b', '#ff9f43', '#ffe14d', '#5bd46b', '#4aa8ff', '#9b6bff'];
    c.save(); c.globalAlpha = Math.max(0, a); c.lineWidth = vw * 0.026;
    for (let i = 0; i < 6; i++) { c.strokeStyle = col[i]; c.beginPath(); c.arc(vw * 0.5, vh * 0.52, vw * (0.72 - i * 0.026), Math.PI, TAU); c.stroke(); }
    c.restore();
  }
  if (WX.flash > 0 && !calmMotion) { c.fillStyle = 'rgba(235,243,255,' + (WX.flash * 0.22).toFixed(3) + ')'; c.fillRect(0, 0, vw, vh); }   /* soft on purpose: it must not strobe */
}
