/* ===== 49 decorations: make the farm your own =====
   Bought in the farmer's book, then carried in front of the player (or set down with a tap) and placed on any free grass.
   Tap one later to move it or put it away. Every piece adds cosiness, and each point of cosiness adds 1 % to customers' tips;
   only the first DECO_SAME of a kind count, so variety pays. Prices double with every copy: a place for late-game money.
   Pieces are solid for the player only. Workers walk past them, and every two solid ones keep a gap he fits through.
   S.deco: [{ t, x, y }] standing on the farm, S.decoBag: { t: n } put away. Both are kept on a new farm; what stands
   in a district that is locked again waits there unseen. */
const DECO = [
  { id: 'flowers', n: () => L('Клумба'), c: 300, b: 1, r: 15, solid: false },
  { id: 'bush', n: () => L('Стриженый куст'), c: 1500, b: 1, r: 13 },
  { id: 'bench', n: () => L('Скамейка'), c: 8e3, b: 1, r: 19 },
  { id: 'lantern', n: () => L('Фонарик'), c: 5e4, b: 2, r: 8, d: () => L('Светит ночью') },
  { id: 'gnome', n: () => L('Садовый гном'), c: 4e5, b: 2, r: 9 },
  { id: 'scare', n: () => L('Пугало'), c: 3e6, b: 2, r: 9, d: () => L('Вороны рядом клюют вдвое медленнее') },
  { id: 'kennel', n: () => L('Будка Бублика'), c: 4e7, b: 3, r: 20, d: () => L('Бублик чаще находит клады') },
  { id: 'arch', n: () => L('Арка из роз'), c: 8e8, b: 3, r: 24, solid: false },
  { id: 'statue', n: () => L('Памятник булке'), c: 3e10, b: 4, r: 18 },
  { id: 'gazebo', n: () => L('Беседка'), c: 2e12, b: 4, r: 34 },
  { id: 'fountain', n: () => L('Фонтан'), c: 1e14, b: 5, r: 32, d: () => L('Светит ночью') },
  { id: 'goldtree', n: () => L('Золотое дерево'), c: 1e15, b: 6, r: 14, d: () => L('Светит ночью') },
];
const DECOM = {}; DECO.forEach(d => { DECOM[d.id] = d; });
const DECO_MAX = 60, DECO_SAME = 3, DECO_GAP = 28, SCARE_FAR = 280;
const DECO_GLOW = { lantern: [70, 25, 0.75, 9], fountain: [95, 24, 0.55], goldtree: [90, 40, 0.7] };   /* radius, height, strength, sideways */
const PLC = { on: false, t: '', x: 0, y: 0, pin: false, ok: false, from: null, sig: '' };
let DSOL = [];   /* boxes the player cannot walk through; rebuilt when something changes */

const decoList = () => (S && S.deco) || [];
const decoBag = id => (S && S.decoBag && S.decoBag[id]) | 0;
function decoOwned(id) { let n = decoBag(id); for (const d of decoList()) if (d.t === id) n++; return n; }
const decoCost = id => DECOM[id].c * Math.pow(2, decoOwned(id));
const lockedAt = (x, y) => { const i = chainAt(x, y); return i >= 0 && !S.ch[i].unlocked; };
function decoScore() {
  const n = {}; let s = 0;
  for (const d of decoList()) { n[d.t] = (n[d.t] | 0) + 1; if (n[d.t] <= DECO_SAME) s += DECOM[d.t].b; }
  return s;
}
const decoTip = () => 1 + decoScore() / 100;
function decoSync() {
  DSOL = [];
  for (const d of decoList()) {
    const k = DECOM[d.t];
    d.hid = lockedAt(d.x, d.y);
    if (k.solid !== false && !d.hid) DSOL.push({ x0: d.x - k.r * 0.7, y0: d.y - k.r * 0.4, x1: d.x + k.r * 0.7, y1: d.y + 2 });
  }
}
const scareNear = (x, y) => { for (const d of decoList()) if (d.t === 'scare' && !d.hid && Math.hypot(d.x - x, d.y - y) < SCARE_FAR) return true; return false; };
const hasDeco = id => { for (const d of decoList()) if (d.t === id && !d.hid) return true; return false; };

/* free grass: off the paths, fields, buildings, hire plates, ponds, lamps, and clear of the other pieces */
function decoFits(id, x, y) {
  const k = DECOM[id], r = k.r;
  if (x < WORLD.x0 + 40 || x > WORLD.x1 - 40 || y < WORLD.y0 + 60 || y > WORLD.y1 - 40) return false;
  for (let i = 0; i < CHAINS.length; i++) { const v = CHAINS[i].cover; if (v && !S.ch[i].unlocked && x > v.x0 - r - 12 && x < v.x1 + r + 12 && y > v.y0 - r - 12 && y < v.y1 + r + 12) return false; }
  if (nearStation(x, y, true) || surfaceAt(x, y) !== SURF.grass || inPond(x, y, r + 8)) return false;
  if (Math.hypot(x - HANUK.x, y - HANUK.y) < 60 + r) return false;
  for (const p of PATHS) for (let j = 0; j < p.length - 1; j++) if (distSeg(x, y, p[j], p[j + 1]) < 20 + r) return false;
  for (const f of W.fields) if (x > f.x0 - 14 - r && x < f.x1 + 14 + r && y > f.y0 - 14 - r && y < f.y1 + 14 + r) return false;
  for (const l of lamps()) if (Math.hypot(x - l.x, y - l.y) < r + 12) return false;
  for (const d of decoList()) {
    if (d === PLC.from) continue;
    const o = DECOM[d.t], gap = k.solid === false || o.solid === false ? 2 : DECO_GAP;
    if (Math.hypot(x - d.x, y - d.y) < r + o.r + gap) return false;
  }
  return true;
}

/* ---------- placing ---------- */
function decoPick(id) {   /* from the book: buy a new one, or take one that was put away */
  if (!DECOM[id]) return;
  if (decoList().length >= DECO_MAX) { toast(L('Места для украшений больше нет')); return; }
  if (!decoBag(id) && S.money < decoCost(id)) { Sfx.play('err'); toast(L('Не хватает монет')); return; }
  hideModal(); placeStart(id, null);
}
function placeStart(id, from) {
  if (UI.shopOpen) setShop(false);
  Object.assign(PLC, { on: true, t: id, from, pin: !!from, x: from ? from.x : P.x, y: from ? from.y : P.y, ok: false, sig: '' });
  document.body.classList.add('placing');
  updatePlacing();
}
function placeStop() { PLC.on = false; PLC.from = null; PLC.sig = ''; document.body.classList.remove('placing'); }
function placeDone() {
  if (!PLC.on) return false;
  updatePlacing();
  if (!PLC.ok) { Sfx.play('err'); toast(L('Здесь не поставить: нужна свободная трава')); return false; }
  const id = PLC.t, x = Math.round(PLC.x), y = Math.round(PLC.y);
  if (PLC.from) { PLC.from.x = x; PLC.from.y = y; }
  else {
    if (decoBag(id)) { S.decoBag[id]--; if (!S.decoBag[id]) delete S.decoBag[id]; }
    else { const c = decoCost(id); if (S.money < c) { Sfx.play('err'); toast(L('Не хватает монет')); return false; } S.money -= c; }
    S.deco.push({ t: id, x, y });
  }
  const moved = !!PLC.from; placeStop(); decoSync();
  Sfx.play('goal'); buzz('ok'); fxPoof(x, y, 8);
  if (!moved) { fxConfetti(x, y - 30, 20); ftext(x, y - 60, L('Уют: ') + decoScore(), { color: '#ffd23f', size: 19, life: 1.5 }); }
  saveGame();
  return true;
}
function decoAway(d) {
  const i = S.deco.indexOf(d); if (i < 0) return;
  S.deco.splice(i, 1); S.decoBag[d.t] = decoBag(d.t) + 1;
  decoSync(); fxPoof(d.x, d.y, 8); Sfx.play('pop'); saveGame();
}
function updatePlacing() {
  if (!PLC.on) return;
  if (!PLC.pin) {   /* carried in front of the player */
    const v = Math.hypot(P.vx, P.vy), far = DECOM[PLC.t].r + 26;
    if (v > 25) { PLC.dx = P.vx / v; PLC.dy = P.vy / v; }
    PLC.x = P.x + (PLC.dx === undefined ? P.face || 1 : PLC.dx) * far; PLC.y = P.y + (PLC.dy || 0) * far;
  }
  PLC.ok = decoFits(PLC.t, PLC.x, PLC.y);
  const sig = PLC.t + PLC.ok + !!PLC.from;
  if (sig === PLC.sig) return;
  PLC.sig = sig;
  const bar = $('placeBar');
  bar.querySelector('span').textContent = PLC.ok ? DECOM[PLC.t].n() : L('Нужна свободная трава');
  bar.querySelector('.pok').textContent = L('Поставить'); bar.querySelector('.pno').textContent = L('Отмена');
  bar.classList.toggle('bad', !PLC.ok);
}
/* a tap on the farm. Returns true when it was about decorations */
function decoTap(wx, wy) {
  if (PLC.on) { PLC.x = wx; PLC.y = wy; PLC.pin = true; updatePlacing(); return true; }
  let best = null, bd = 1e9;
  for (const d of decoList()) {
    const r = DECOM[d.t].r + 6;
    if (d.hid || Math.abs(wx - d.x) > r || wy > d.y + 10 || wy < d.y - Math.max(34, r * 1.6)) continue;
    const q = Math.abs(wx - d.x) + Math.abs(wy - d.y + 14); if (q < bd) { bd = q; best = d; }
  }
  if (!best) return false;
  const k = DECOM[best.t];
  showModal(k.n(), '<p class="how">' + L('Уют: ') + '+' + k.b + (k.d ? '. ' + k.d() : '') + '</p>', [
    { label: L('Передвинуть'), cls: 'main', fn: () => placeStart(best.t, best) },
    { label: L('Убрать'), fn: () => decoAway(best) },
    { label: L('Закрыть') }]);
  return true;
}
function decoBind() {
  const bar = $('placeBar');
  bar.querySelector('.pok').addEventListener('click', () => { Sfx.init(); placeDone(); });
  bar.querySelector('.pno').addEventListener('click', placeStop);
}

/* ---------- the page in the book ---------- */
function decoHtml() {
  return '<p class="how">' + L('Купи украшение и поставь его на любую свободную траву. Нажми на стоящее, чтобы передвинуть. Считаются первые три одинаковых.') + '</p><div class="albt">' +
    L('Уют: ') + '<b>' + decoScore() + '</b> · ' + L('чаевые ') + '<b>+' + decoScore() + '%</b></div><div class="fits">' + DECO.map(d => {
    const bag = decoBag(d.id), n = decoOwned(d.id), c = decoCost(d.id), can = bag || S.money >= c;
    return '<button class="fitc decoc' + (can ? '' : ' lock') + '" data-d="' + d.id + '"><canvas width="150" height="140"></canvas><b>' + d.n() + (n ? ' ×' + n : '') + '</b><i>' + L('Уют: ') + '+' + d.b + (d.d ? '. ' + d.d() : '') + '</i><span>' +
      (bag ? L('Поставить') + ' (' + bag + ')' : '🪙 ' + fmt(c)) + '</span></button>';
  }).join('') + '</div>';
}
function decoPaint() {
  document.querySelectorAll('.decoc').forEach(b => {
    const c = b.querySelector('canvas').getContext('2d'), d = DECOM[b.dataset.d], z = d.r > 28 ? 1.5 : d.r > 18 || d.id === 'goldtree' ? 1.75 : 2.3;
    c.setTransform(z, 0, 0, z, 75, 128); drawDeco(c, d.id, 0, 0, 1);
  });
}

/* ---------- drawing: (x, y) is the foot of the piece ---------- */
const box = (c, x, y, w, h, r, col) => { rr(c, x, y, w, h, r); c.fillStyle = col; c.fill(); };
const poly = (c, pts, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); };
const FLW = ['#ff6fa5', '#ffd23f', '#ffffff', '#a56cf0', '#ff8a5c'];
const DECO_DRAW = {
  flowers(c, t) {
    ell(c, 0, -3, 18, 8.5, '#a9a496'); ell(c, 0, -5, 16, 7, '#6f4520');
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 3.5 + (i % 3) * 4.2, x = Math.cos(a) * r, y = -7 + Math.sin(a) * r * 0.42, s = Math.sin(t * 1.6 + i) * 0.8; c.fillStyle = '#3f9a46'; c.fillRect(x - 0.7, y - 5, 1.4, 6); for (let k = 0; k < 5; k++) circ(c, x + s + Math.cos(k * 1.257) * 2.2, y - 7 + Math.sin(k * 1.257) * 2.2, 1.7, FLW[i % 5]); circ(c, x + s, y - 7, 1.4, i % 5 === 1 ? '#c25a12' : '#ffe066'); }
  },
  bush(c) { box(c, -9, -11, 18, 11, 3, '#c0643a'); box(c, -10.5, -13, 21, 4.5, 2, '#d97a4c'); c.fillStyle = '#7a4a22'; c.fillRect(-1.5, -20, 3, 8); circ(c, 0, -27, 11, '#2f8f45'); circ(c, -3, -30, 6.5, '#46ad5a'); circ(c, 0, -42, 6.5, '#2f8f45'); circ(c, -1.8, -43.8, 3.6, '#5cc06d'); },
  bench(c) { c.fillStyle = '#4a4f57'; c.fillRect(-16, -9, 3, 9); c.fillRect(13, -9, 3, 9); c.fillRect(-16, -24, 2.6, 16); c.fillRect(13.4, -24, 2.6, 16); box(c, -19, -24, 38, 4.4, 2, '#d08a48'); box(c, -19, -18, 38, 4.4, 2, '#c07a3a'); box(c, -20, -11.5, 40, 5.4, 2, '#dc9854'); },
  lantern(c) { const on = SKY.night > 0.15; c.fillStyle = '#6b4a2b'; c.fillRect(-1.8, -34, 3.6, 34); c.fillRect(-1.8, -35, 13, 3); c.fillStyle = '#3a312d'; c.fillRect(8.6, -33, 1.4, 4); box(c, 4.5, -30, 9.6, 11, 3, on ? '#ffe08a' : '#ff9f5c'); c.fillStyle = '#c0283a'; c.fillRect(4.5, -30.5, 9.6, 2); c.fillRect(4.5, -20.5, 9.6, 2); ell(c, 0, -1, 6, 2.4, '#8d958f'); },
  gnome(c) { ell(c, 0, -2, 8, 3, '#4b3524'); box(c, -7.5, -16, 15, 14, 6, '#3b6fc4'); c.fillStyle = '#3a2a1c'; c.fillRect(-7.5, -8.5, 15, 2.4); circ(c, 0, -8, 0, '#ffd23f'); circ(c, 0, -19, 5.6, '#ffcfa3'); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-6.4, -19); c.quadraticCurveTo(0, -3, 6.4, -19); c.quadraticCurveTo(0, -14.6, -6.4, -19); c.fill(); circ(c, 0, -17.8, 1.8, '#ff9d84'); circ(c, -2.3, -20.6, 0.9, '#2b1b0e'); circ(c, 2.3, -20.6, 0.9, '#2b1b0e'); poly(c, [-7, -22, 1.5, -40, 7, -22], '#e0413a'); ell(c, 0, -22, 7.6, 2, '#c22f2a'); },
  scare(c, t) { const s = Math.sin(t * 1.4) * 0.03; c.save(); c.rotate(s); c.fillStyle = '#8a5a2b'; c.fillRect(-1.8, -30, 3.6, 30); c.fillRect(-19, -31, 38, 3.4); poly(c, [-15, -33, 15, -33, 14, -25, 7, -25, 8, -10, -8, -10, -7, -25, -14, -25], '#4a7fc1'); box(c, 1, -20, 5, 5, 1, '#ffd23f'); c.strokeStyle = '#f0c24a'; c.lineWidth = 1.6; c.beginPath(); for (const x of [-18, -15.5, 15.5, 18]) { c.moveTo(x * 0.92, -29); c.lineTo(x * 1.08, -23); } for (const x of [-5, 0, 5]) { c.moveTo(x, -11); c.lineTo(x * 1.2, -5); } c.stroke(); circ(c, 0, -39, 7, '#f2d9a0'); circ(c, -2.5, -40, 1.1, '#2b1b0e'); circ(c, 2.5, -40, 1.1, '#2b1b0e'); c.strokeStyle = '#7a4a22'; c.lineWidth = 1.1; c.beginPath(); c.arc(0, -38, 3.2, 0.3, Math.PI - 0.3); c.stroke(); ell(c, 0, -44, 12, 2.8, '#a3602c'); poly(c, [-6.5, -44, -1, -56, 6.5, -44], '#b8702f'); c.restore(); },
  kennel(c) { box(c, -17, -21, 34, 21, 2, '#e08a4a'); c.fillStyle = '#c87238'; for (const y of [-15, -9, -3.5]) c.fillRect(-17, y, 34, 1.3); poly(c, [-22, -19, 0, -38, 22, -19], '#c0352f'); poly(c, [-17, -20.5, 0, -35, 17, -20.5], '#dd4a42'); c.fillStyle = '#3a2416'; c.beginPath(); c.moveTo(-7, 0); c.lineTo(-7, -9); c.arc(0, -9, 7, Math.PI, 0); c.lineTo(7, 0); c.closePath(); c.fill(); box(c, -5.5, -26.5, 11, 4, 2, '#fff3d2'); circ(c, -5.5, -26, 2.2, '#fff3d2'); circ(c, -5.5, -23.4, 2.2, '#fff3d2'); circ(c, 5.5, -26, 2.2, '#fff3d2'); circ(c, 5.5, -23.4, 2.2, '#fff3d2'); ell(c, 14, -1, 6, 2.6, '#47a7ff'); },
  arch(c, t) { c.strokeStyle = '#f6f2e6'; c.lineWidth = 4; c.beginPath(); c.moveTo(-19, 0); c.lineTo(-19, -34); c.arc(0, -34, 19, Math.PI, 0); c.lineTo(19, 0); c.stroke(); for (let i = 0; i <= 18; i++) { const k = i / 18; let x, y; if (k < 0.28) { x = -19; y = -34 * k / 0.28; } else if (k > 0.72) { x = 19; y = -34 * (1 - k) / 0.28; } else { const a = Math.PI + (k - 0.28) / 0.44 * Math.PI; x = Math.cos(a) * 19; y = -34 + Math.sin(a) * 19; } circ(c, x + (i % 2 ? 2 : -2), y, 4.4, i % 2 ? '#3f9a46' : '#53b45c'); if (i % 2 === 0) { circ(c, x, y - 1, 3, i % 4 ? '#ff6fa5' : '#e63e62'); circ(c, x - 0.6, y - 1.6, 1.2, '#ffc4d8'); } } },
  statue(c, t) { box(c, -17, -7, 34, 7, 2, '#9aa39d'); box(c, -13, -22, 26, 16, 2, '#b9c2bb'); box(c, -15, -25, 30, 4.5, 2, '#cfd7d0'); box(c, -8, -17, 16, 6, 1.5, '#e3b23c'); ell(c, 0, -34, 17, 10, '#d99a00'); ell(c, 0, -36, 16, 8.6, '#ffc21a'); c.strokeStyle = '#d99a00'; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath(); for (const x of [-8, 0, 8]) { c.moveTo(x - 2.5, -41); c.lineTo(x + 2.5, -33); } c.stroke(); ell(c, -6, -40.5, 5, 1.8, 'rgba(255,255,255,.6)'); star(c, 11, -43, 3.5 + Math.sin(t * 4) * 1.5, t); c.fillStyle = '#fff'; c.fill(); },
  gazebo(c) { ell(c, 0, -3, 36, 12, '#b98a55'); ell(c, 0, -6, 34, 10.5, '#dcb27a'); c.fillStyle = '#e9e4d6'; for (const x of [-18, 15]) c.fillRect(x, -52, 3.4, 38); box(c, -9, -17, 18, 3, 1.5, '#a86f3a'); c.fillStyle = '#8a5a2b'; c.fillRect(-1.5, -15, 3, 9); c.fillStyle = '#fff'; for (const x of [-32, 28]) c.fillRect(x, -52, 4, 46); for (const x of [-27, -22, -17, 14, 19, 24]) c.fillRect(x, -16, 2, 11); c.fillRect(-31, -18, 18, 2.4); c.fillRect(13, -18, 18, 2.4); poly(c, [-40, -50, 0, -78, 40, -50], '#2f8f5b'); poly(c, [-14, -50, 0, -78, 14, -50], '#46ad72'); ell(c, 0, -50, 40, 4.4, '#256f46'); circ(c, 0, -79, 3.4, '#ffd23f'); },
  fountain(c, t) {
    ell(c, 0, -5, 34, 14, '#97a19b'); ell(c, 0, -9, 34, 14, '#c5cec7'); ell(c, 0, -9.5, 29.5, 11, '#3f9fd8'); ell(c, -6, -11, 15, 4, 'rgba(255,255,255,.25)');
    box(c, -4, -32, 8, 23, 3, '#b3bdb6'); ell(c, 0, -31, 15, 5.4, '#a8b2ab'); ell(c, 0, -33, 15, 5.2, '#d3dbd5'); ell(c, 0, -33.4, 12, 3.8, '#5cb8ea'); box(c, -2.4, -43, 4.8, 11, 2, '#b3bdb6');
    c.fillStyle = 'rgba(214,241,255,.92)';
    for (let i = 0; i < 18; i++) { const k = (t * 0.9 + i / 18 * 3) % 1, a = (i % 6) * 1.047 + 0.4, R = 17 * k, x = Math.cos(a) * R, y = -44 - 34 * k * (1 - k) * 2 + 30 * k * k + Math.sin(a) * R * 0.35; c.beginPath(); c.arc(x, y, 1.9 - k * 0.6, 0, TAU); c.fill(); }
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1; const q = (t * 0.7) % 1; c.beginPath(); c.ellipse(0, -9.5, 14 + 13 * q, 5 + 5 * q, 0, 0, TAU); c.stroke();
  },
  goldtree(c, t) { ell(c, 0, -2, 14, 5, '#8a5a2b'); c.fillStyle = '#8a5a2b'; poly(c, [-4.5, -1, -2.5, -30, 2.5, -30, 4.5, -1], '#9b6632'); circ(c, -11, -36, 12, '#d99a00'); circ(c, 11, -36, 12, '#d99a00'); circ(c, 0, -48, 15, '#f0b010'); circ(c, -8, -41, 11, '#ffc92e'); circ(c, 7, -44, 11, '#ffd648'); circ(c, -3, -53, 8, '#ffe88a'); for (let i = 0; i < 5; i++) { const x = [-13, 12, -2, 6, -6][i], y = [-33, -32, -40, -55, -49][i]; circ(c, x, y, 2.8, '#fff3b0'); circ(c, x, y, 1.7, '#ff8a3d'); } for (let i = 0; i < 3; i++) { const s = Math.max(0, Math.sin(t * 2.4 + i * 2.1)) * 5; if (s > 0.4) { star(c, [-15, 14, 3][i], [-47, -50, -62][i], s, t); c.fillStyle = '#fff'; c.fill(); } } },
};
function drawDeco(c, id, x, y, still) {
  const r = DECOM[id].r;
  c.save(); c.translate(x, y); c.lineJoin = 'round';
  ell(c, 0, 0, r * 1.1, r * 0.36, 'rgba(18,48,14,.18)');
  DECO_DRAW[id](c, still ? 1 : T.t + x * 0.01);
  c.restore();
}
function drawGhost(c, t) {
  if (!PLC.on) return;
  const k = DECOM[PLC.t], col = PLC.ok ? '#7dff8a' : '#ff5b4a', R = k.r * 1.35 + Math.sin(t * 5) * 1.5;
  ell(c, PLC.x, PLC.y - 2, R, R * 0.5, PLC.ok ? 'rgba(125,255,138,.35)' : 'rgba(255,91,74,.35)'); c.strokeStyle = col; c.lineWidth = 2.5; c.stroke();
  c.save(); c.globalAlpha = PLC.ok ? 0.88 : 0.5; drawDeco(c, PLC.t, PLC.x, PLC.y); c.restore();
}
