/* ===== 08 mastery: stars and records for every workshop's mini-game, and a featured game of the day =====
   A round earns 1 star at 50 % of the goal, 2 at 80 %, 3 when the goal is reached with no more than 3 slips.
   The best stars and best score are kept per workshop (and per pen) for good: they survive a new farm.
   Three stars make that workshop work 10 % faster (a pen: the animals produce 10 % faster).
   Each day one workshop or pen is featured: its game pays double. */
const MGKEYS = CHAINS.map((c, i) => [i + '_0', i + '_1', i + '_f']);   /* built once: no string building per frame */
const MG_SLIPS = 3;
const mgStars = (q, bad) => (q >= 1 && bad <= MG_SLIPS ? 3 : q >= 0.8 ? 2 : q >= 0.5 ? 1 : 0);
const mgRec = key => (S && S.mgs && S.mgs[key]) || null;
const mgStarOf = key => { const r = mgRec(key); return r ? r.s | 0 : 0; };
const mgMaster = key => (mgStarOf(key) >= 3 ? 1.1 : 1);
function mgStarTotal() { let n = 0; const m = S.mgs || {}; for (const k in m) n += m[k].s | 0; return n; }

/* the games the player can play right now: built workshops and open animal pens */
function mgPlayable() {
  const out = [];
  for (let i = 0; i < CHAINS.length; i++) {
    for (let k = 0; k < 2; k++) if (S.ch[i].procs[k].built) out.push(MGKEYS[i][k]);
    if (CHAINS[i].animal && S.ch[i].unlocked) out.push(MGKEYS[i][2]);
  }
  return out;
}
function mgHash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
/* today's featured game; picked again when the day changes or the pick is no longer playable (a new farm) */
function mgFeatured() {
  const d = S.mgDay || (S.mgDay = { d: '', key: '' }), today = dayKey();
  const list = mgPlayable();
  if (d.d === today && list.indexOf(d.key) >= 0) return d.key;
  if (!list.length) return '';
  const fresh = d.d !== today;
  d.d = today; d.key = list[mgHash(today + ':' + list.length) % list.length];
  if (fresh && running) setTimeout(() => toast(L('Игра дня: ') + mgName(d.key) + L(' — двойная оплата!'), 'bonus'), 2500);
  return d.key;
}
function mgName(key) {
  const [i, k] = key.split('_'), c = CHAINS[+i];
  if (!c) return '';
  return k === 'f' ? c.name : k === '0' ? c.n1 : c.n2;
}
let mgFeatT = 0, mgFeatKey = '';
function masteryTick(dt) { mgFeatT -= dt; if (mgFeatT <= 0) { mgFeatT = 3; mgFeatKey = mgFeatured(); } }

/* called by miniFinish: records the round, returns what changed */
function mgRecord(key, st, q) {
  S.mgs = S.mgs || {};
  const r = S.mgs[key] || (S.mgs[key] = { s: 0, b: 0 });
  const s = mgStars(q, st.bad), pct = Math.round(st.pts / Math.max(1e-6, st.goal) * 100);
  const res = { s, pct, newStars: Math.max(0, s - (r.s | 0)), record: pct > (r.b | 0) && (r.b | 0) > 0, best: Math.max(pct, r.b | 0), mastered: s >= 3 && (r.s | 0) < 3 };
  r.s = Math.max(r.s | 0, s); r.b = Math.max(r.b | 0, pct);
  return res;
}
const starText = n => '★'.repeat(n) + '☆'.repeat(3 - n);

/* ---------- on the farm: stars under each workshop's sign, a glowing ×2 on today's game ---------- */
function drawStarRow(c, x, y, n, feat) {
  const w = feat ? 70 : 42;
  rr(c, x - w / 2, y - 8, w, 16, 8); c.fillStyle = 'rgba(20,32,24,.72)'; c.fill();
  const x0 = feat ? x - 24 : x - 12;
  for (let i = 0; i < 3; i++) { star5(c, x0 + i * 12, y + 0.5, 5.6); c.fillStyle = i < n ? '#ffd23f' : 'rgba(255,255,255,.28)'; c.fill(); }
  if (feat) {
    const p = 1 + Math.sin(T.t * 5) * 0.08;
    c.save(); c.translate(x + 22, y); c.scale(p, p);
    rr(c, -12, -8, 24, 16, 8); c.fillStyle = '#ff8a3d'; c.fill();
    txt(c, '×2', 0, 0.5, 11, '#fff', null);
    c.restore();
  }
}
function drawMastery(c) {
  if (!S.mgs && !mgFeatKey) return;
  for (let i = 0; i < CHAINS.length; i++) {
    for (let k = 0; k < 2; k++) {
      const pr = W.procs[i][k];
      if (!pr.st.built || pr.spawn < 1) continue;
      const key = MGKEYS[i][k], n = mgStarOf(key), feat = key === mgFeatKey;
      if (!n && !feat) continue;
      const y = badgeY(pr) - 24 - (pr.short && (pr.waitT || 0) > 3 ? 40 : 0);   /* above the workshop's sign */
      if (inView(pr.x, y, 60)) drawStarRow(c, pr.x, y, n, feat);
    }
    const f = W.fields[i];
    if (CHAINS[i].animal && S.ch[i].unlocked) {
      const key = MGKEYS[i][2], n = mgStarOf(key), feat = key === mgFeatKey;
      if ((n || feat) && inView(f.cx, f.y0, 80)) drawStarRow(c, f.cx, f.y0 - 22, n, feat);
    }
  }
}

/* the end of a round on the mini-game's own canvas: the stars land one by one, the score counts up, the record below */
function drawMgResult(c, r) {
  const t = r.t;
  const g = c.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, '#ffe9a8'); g.addColorStop(1, '#fff7df');
  c.fillStyle = g; c.fillRect(0, 0, 100, 100);
  c.save(); c.translate(50, 34); c.rotate(t * 0.25);   /* slow sun rays behind the stars */
  c.fillStyle = 'rgba(255,200,80,.25)';
  for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); c.beginPath(); c.moveTo(0, 0); c.lineTo(60, -7); c.lineTo(60, 7); c.closePath(); c.fill(); }
  c.restore();
  for (let i = 0; i < 3; i++) {
    const k = clamp((t - 0.25 - i * 0.3) / 0.35, 0, 1), on = i < r.stars;
    const s = on ? (k < 1 ? 1.6 - 0.6 * k * k : 1 + Math.sin(t * 3 + i) * 0.03) : 1, x = 25 + i * 25, y = i === 1 ? 30 : 36, R = (i === 1 ? 13 : 11) * s;
    star5(c, x, y + 1.2, R); c.fillStyle = 'rgba(120,70,0,.25)'; c.fill();
    star5(c, x, y, R); c.fillStyle = on && k > 0 ? '#ffc21a' : '#e6dccb'; c.fill();
    if (on && k > 0) { star5(c, x - R * 0.12, y - R * 0.15, R * 0.45); c.fillStyle = 'rgba(255,255,255,.45)'; c.fill(); }
  }
  const n = Math.round(r.pct * clamp((t - 0.3) / 0.9, 0, 1));
  mgText(c, n + '%', 50, 62, 12, '#5a3a12');
  if (r.isRec && t > 1.3) mgText(c, L('Новый рекорд!'), 50, 75, 5.5, '#c25a12');
  else mgText(c, L('Рекорд: ') + r.rec + '%', 50, 75, 4.6, '#8a6a3a');
  if (r.feat > 1) { rr(c, 34, 84, 32, 9, 4.5); c.fillStyle = '#ff8a3d'; c.fill(); mgText(c, L('Игра дня ×2'), 50, 88.6, 4.2, '#fff'); }
}
function star5(c, x, y, r) {
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
  c.closePath();
}
