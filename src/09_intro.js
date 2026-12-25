/* ===== 09 intro: a one-time card with a small animated scene for every new thing (district, workshop, helper, feature, upgrade) ===== */
const INTRO = { q: [], cur: null, raf: 0, t0: 0, keepPause: false, gapT: 0, queued: {}, off: /[?&]debug/.test(location.search) && !/[?&]intro/.test(location.search) };
const IW = 300, IH = 160;
const seen = id => !!(S && S.seen && S.seen[id]);
const upgBase = id => id.replace(/_?\d+$/, '');
const upgKey = id => { const b = upgBase(id); return b === 'hh' || b === 'hc1' || b === 'hc2' || b === 'mg' ? b : 'u:' + b; };
const iloop = (t, d) => (t % d) / d;
const ie = x => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;

/* ---------- mini drawing kit (300x160 scene, ground line ~y 118) ---------- */
function iBg(c) {
  const g = c.createLinearGradient(0, 0, 0, IH);
  g.addColorStop(0, '#aee0ff'); g.addColorStop(0.42, '#e3f6ff'); g.addColorStop(0.43, '#93d66b'); g.addColorStop(1, '#68bb47');
  c.fillStyle = g; c.fillRect(0, 0, IW, IH);
  c.fillStyle = 'rgba(255,255,255,.8)';
  for (const [x, y, r] of [[52, 26, 11], [66, 22, 14], [82, 27, 10], [222, 18, 9], [236, 15, 12], [250, 20, 8]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  c.fillStyle = 'rgba(40,110,30,.18)';
  for (let i = 0; i < 26; i++) { const x = (i * 53) % IW, y = 78 + ((i * 37) % 76); c.fillRect(x, y, 2, 5); c.fillRect(x + 3, y + 1, 2, 4); }
}
function iStyle(c, p) {
  if (p.style === 'windmill') drawWindmill(c, p);
  else if (p.style === 'cauldron') drawCauldron(c, p);
  else if (p.style === 'press') drawPress(c, p);
  else if (p.style === 'hives') drawHives(c, p);
  else if (p.style === 'vat') drawVat(c, p);
  else if (p.style === 'barn') drawBarn(c, p);
  else if (p.style === 'smoke') drawSmokehouse(c, p);
  else drawHouse(c, p);
}
function iProc(c, i, k, x, y, s, t, bump) {   /* workshop of district i, base at (x, y) */
  const ch = CHAINS[i], b = k === 0 ? ch.b1 : ch.b2;
  const p = { x: 0, y: -b.h / 2, w: b.w, h: b.h, hs: ch.hs, c: ch, ang: t * 2.4, working: true, style: k === 0 ? ch.s1 : ch.s2, inType: k === 0 ? ch.crop : ch.it1, outType: k === 0 ? ch.it1 : ch.it2 };
  const sq = bump ? Math.sin(Math.min(1, bump) * Math.PI) * 0.08 : 0;
  c.save(); c.translate(x, y); c.scale(s * (1 + sq), s * (1 - sq)); iStyle(c, p); c.restore();
}
function iStall(c, x, y, s) {   /* little market stall */
  c.save(); c.translate(x, y); c.scale(s, s);
  shadow(c, 0, 0, 40, 8);
  c.fillStyle = '#a8713a'; rr(c, -34, -30, 68, 30, 4); c.fill();
  c.fillStyle = '#8a5a2b'; c.fillRect(-34, -18, 68, 3);
  c.fillStyle = '#7a4d22'; c.fillRect(-32, -62, 4, 34); c.fillRect(28, -62, 4, 34);
  for (let k = 0; k < 6; k++) { c.fillStyle = k % 2 ? '#fff' : '#e8453c'; c.beginPath(); c.moveTo(-38 + k * 12.7, -64); c.lineTo(-38 + (k + 1) * 12.7, -64); c.lineTo(-38 + (k + 1) * 12.7, -54); c.arc(-38 + k * 12.7 + 6.35, -54, 6.35, 0, Math.PI); c.closePath(); c.fill(); }
  c.restore();
}
function iSoil(c, x, y, w, crop, t, g) {   /* a strip of field with a crop growing in it (or a pen / pond with animals) */
  const an = ANIMAL_OF[crop];
  const col = an === 'fish' ? ['#8d969e', '#4aa6e6'] : an === 'hen' ? ['#b89058', '#d9b779'] : an ? ['#5f9a3c', '#86c75a'] : ['#6e4628', '#8b5b36'];
  c.fillStyle = col[0]; rr(c, x - w / 2, y - 12, w, 20, 6); c.fill();
  c.fillStyle = col[1]; rr(c, x - w / 2 + 3, y - 10, w - 6, 15, 5); c.fill();
  const n = Math.max(1, Math.round(w / (an ? 32 : 22)));
  for (let k = 0; k < n; k++) drawCrop(c, crop, x - w / 2 + (k + 0.5) * w / n, y, g === undefined ? 1 : g, t, k, 0, 0);
}
function iMan(c, x, y, o, move, face, carry, s) {
  const a = { x, y, vx: move ? 60 * (face || 1) : 0, vy: 0, walk: move ? T.t * 1.6 : 0, face: face || 1, swing: 0, carry: (carry || []).map(t => ({ t, a: 1 })) };
  drawPerson(c, a, Object.assign({ s: s || 1 }, o));
}
const HERO = { body: '#2f8f5b', trim: '#1f6e44', hat: 'straw', pants: '#3b5ba5' };
const helperLook = (i, role) => ({ body: CHAINS[i].vest, hatc: role === 'h' ? '#f2c230' : role === 'c1' ? '#47a7ff' : '#a56cf0', hatd: '#00000033', pants: '#4a4f66', skin: SKINS[1] });
const MGR = { body: '#34445c', hatc: '#ffd23f', hatd: '#00000033', pants: '#252c38', skin: SKINS[2] };
function iCoin(c, x, y, r) { circ(c, x, y, r, '#f2b52e'); circ(c, x, y, r * 0.72, '#ffd23f'); txt(c, '$', x, y + 0.5, r * 1.1, '#c98a12', null); }
function iPop(c, x, y, p, s) {   /* rising coins (p: 0..1) */
  if (p <= 0 || p >= 1) return;
  c.save(); c.globalAlpha = 1 - p;
  for (let k = 0; k < 3; k++) iCoin(c, x + (k - 1) * 10, y - p * 30 - k * 4, 5.5 * (s || 1));
  c.restore();
}
function iLabel(c, s, x, y, size, col) { txt(c, s, x, y, size || 12, col || '#fff', 'rgba(20,40,25,.75)'); }
function iTag(c, s, x, y, bg) {   /* pill with text */
  c.font = '900 11px ' + FONT;
  const w = c.measureText(s).width + 12;
  rr(c, x - w / 2, y - 9, w, 18, 9); c.fillStyle = bg || 'rgba(20,32,24,.78)'; c.fill();
  txt(c, s, x, y, 11, '#fff', null);
}
function iArrow(c, x0, x1, y) {
  c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2.5; c.setLineDash([4, 5]);
  c.beginPath(); c.moveTo(x0, y); c.lineTo(x1 - 6, y); c.stroke(); c.setLineDash([]);
  c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.moveTo(x1, y); c.lineTo(x1 - 8, y - 5); c.lineTo(x1 - 8, y + 5); c.closePath(); c.fill();
}
function iBubble(c, x, y, t, n, ok) {
  c.fillStyle = '#fff'; rr(c, x - 24, y - 15, 48, 26, 10); c.fill();
  c.beginPath(); c.moveTo(x - 5, y + 10); c.lineTo(x, y + 17); c.lineTo(x + 5, y + 10); c.fill();
  if (ok) txt(c, '✓', x, y - 1, 18, '#2fa35a', null);
  else { drawItem(c, t, x - 9, y - 2, 1.15); txt(c, '×' + n, x + 10, y - 1, 12, '#1d3527', null); }
}

/* ---------- scenes ---------- */
function sceneFlow(i) {   /* field -> workshop 1 -> workshop 2 -> market, a token travels and changes as it goes */
  const ch = CHAINS[i], its = [ch.crop, ch.it1, ch.it2], X = [38, 112, 190, 264], Y = 118;
  return (c, t) => {
    iBg(c);
    for (let k = 0; k < 3; k++) iArrow(c, X[k] + 22, X[k + 1] - 24, 132);
    const p = iloop(t, 4.4) * 4.4, seg = Math.min(3, Math.floor(p / 1.1)), f = ie(Math.min(1, (p - seg * 1.1) / 0.8));
    iSoil(c, X[0], Y - 4, 56, ch.crop, t);
    iProc(c, i, 0, X[1], Y, 0.42, t, seg === 1 ? f + 0.2 : 0);
    iProc(c, i, 1, X[2], Y, 0.42, t, seg === 2 ? f + 0.2 : 0);
    iStall(c, X[3], Y, 0.62);
    if (ch.ex2) {   /* second ingredient drops in from its own district */
      const q = iloop(t + 0.6, 4.4);
      if (q < 0.4) { const e = ie(q / 0.4); drawItem(c, ch.ex2, X[2] - 30 + 30 * e, 40 + 46 * e, 1.6); }
      iTag(c, '+ ' + ITEMS[ch.ex2].n, X[2], 22, '#e0703a');
    }
    for (let k = 0; k < 3; k++) iLabel(c, '$' + fmt(ITEMS[its[k]].v), X[k + 1] - 38, 150, 11);
    if (seg < 3) { const x = X[seg] + (X[seg + 1] - X[seg]) * f, y = 96 - Math.sin(f * Math.PI) * 26; drawItem(c, its[seg], x, y, 1.9); }
    else iPop(c, X[3], 70, f, 1.1);
  };
}
function sceneBuild(i, k) {   /* raw goods fly into the workshop, the product pops out with its price */
  const ch = CHAINS[i], tin = k === 0 ? ch.crop : ch.it1, tout = k === 0 ? ch.it1 : ch.it2, ex = k === 1 ? ch.ex2 : null;
  return (c, t) => {
    iBg(c);
    const q = iloop(t, 2.2), bump = q > 0.38 && q < 0.62 ? (q - 0.38) / 0.24 : 0;
    iProc(c, i, k, 150, 124, 0.66, t, bump);
    if (q < 0.4) { const e = ie(q / 0.4); drawItem(c, tin, 30 + 110 * e, 110 - Math.sin(e * Math.PI) * 50 - e * 20, 2.2); if (ex) drawItem(c, ex, 40 + 100 * e, 30 + 60 * e, 2); }
    if (q > 0.55) { const e = ie((q - 0.55) / 0.45); drawItem(c, tout, 160 + 105 * e, 90 - Math.sin(e * Math.PI) * 40 + 20 * e, 2.4); if (e > 0.85) iTag(c, '$' + fmt(ITEMS[tout].v), 265, 132, '#2fa35a'); }
    iLabel(c, ITEMS[tin].n + (ex ? ' + ' + ITEMS[ex].n : ''), 54, 150, 11);
    iLabel(c, ITEMS[tout].n, 254, 150, 11);
  };
}
function sceneHire(role, i) {   /* the helper walks the route with a stack of goods, empty-handed on the way back */
  const ch = CHAINS[i], tp = role === 'h' ? ch.crop : role === 'c1' ? ch.it1 : ch.it2;
  return (c, t) => {
    iBg(c);
    if (role === 'h') iSoil(c, 52, 114, 70, ch.crop, t); else iProc(c, i, role === 'c1' ? 0 : 1, 52, 120, 0.42, t);
    if (role === 'c1') iProc(c, i, 1, 248, 120, 0.42, t); else iStall(c, 250, 120, 0.62);
    const q = iloop(t, 4), go = q < 0.5, e = ie(go ? q * 2 : (q - 0.5) * 2), x = go ? 82 + 130 * e : 212 - 130 * e;
    if ((role === 'c1' || role === 'c2') && hasCarts()) drawCart(c, { x, y: 130, face: go ? 1 : -1, carry: [] });
    iMan(c, x, 130, helperLook(i, role), true, go ? 1 : -1, go ? [tp, tp, tp, tp] : [], 1.05);
    if (!go && q < 0.62) iPop(c, 250, 60, (q - 0.5) / 0.12, 1);
  };
}
function sceneOrders() {   /* customer asks for something, the hero brings it, coins and tip pop out */
  const ch = CHAINS[0], tp = S.ch[0].procs[1].built ? ch.it2 : ch.crop;
  return (c, t) => {
    iBg(c);
    iStall(c, 52, 112, 0.6);
    const q = iloop(t, 4.4), done = q > 0.55;
    iMan(c, 236, 132, { body: '#e0568f', pants: '#4a4f66', skin: SKINS[3], hatc: '#e0568f', hatd: '#00000033' }, false, -1, done ? [tp, tp, tp] : [], 1.1);
    iBubble(c, 236, 66 + Math.sin(t * 4) * 2, tp, 3, done);
    const e = ie(Math.min(1, q / 0.5)), x = done ? 196 : 70 + 126 * e;
    iMan(c, x, 132, HERO, !done, 1, done ? [] : [tp, tp, tp], 1.1);
    if (done) { iPop(c, 236, 40, (q - 0.55) / 0.35, 1.2); if (q < 0.9) iTag(c, '+' + L(' чаевые').trim(), 236, 22 - (q - 0.55) * 30, '#f2b52e'); }
  };
}
function sceneCrate() {   /* crate floats down, the hero runs to it, boosts burst out */
  return (c, t) => {
    iBg(c);
    const q = iloop(t, 4), fall = Math.min(1, q / 0.45), y = 20 + 98 * ie(fall);
    if (q < 0.7) {
      if (fall < 1) { c.fillStyle = '#ff5b4a'; c.beginPath(); c.arc(196, y - 36, 22, Math.PI, 0); c.fill(); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(174, y - 36); c.lineTo(190, y - 12); c.moveTo(218, y - 36); c.lineTo(202, y - 12); c.stroke(); }
      drawCrate(c, { x: 196, y: y + 14, t, life: 30, type: 'speed' });
    }
    const run = Math.max(0, Math.min(1, (q - 0.3) / 0.4));
    iMan(c, 60 + 120 * ie(run), 134, HERO, run > 0 && run < 1, 1, [], 1.1);
    if (q > 0.7) {
      const e = (q - 0.7) / 0.3;
      c.save(); c.globalAlpha = 1 - e * 0.6;
      ['👟', '💰', '🌱', '⚡'].forEach((ic, k) => { const a = -Math.PI / 2 + (k - 1.5) * 0.55; txt(c, ic, 196 + Math.cos(a) * 46 * e, 100 + Math.sin(a) * 46 * e, 20, '#000', null); });
      c.restore();
    }
  };
}
function sceneFair() {
  const ch = CHAINS[0], tp = S.ch[0].procs[1].built ? ch.it2 : ch.it1;
  return (c, t) => {
    iBg(c);
    iStall(c, 150, 126, 1.05);
    const pu = 1 + Math.sin(t * 6) * 0.08;
    c.save(); c.translate(150, 32); c.scale(pu, pu);
    c.fillStyle = '#ff5b4a'; rr(c, -30, -16, 60, 32, 10); c.fill(); txt(c, '×3', 0, 1, 22, '#fff', null); c.restore();
    drawItem(c, tp, 150, 82 - Math.abs(Math.sin(t * 4)) * 10, 2.4);
    for (let k = 0; k < 3; k++) iPop(c, 70 + k * 80, 120, iloop(t + k * 0.33, 1.2), 1.1);
  };
}
function sceneMix() {   /* three sliders shift, the shares of the harvest follow */
  const ch = CHAINS[0], its = [ch.crop, ch.it1, ch.it2], P3 = [[100, 0, 0], [40, 30, 30], [0, 0, 100], [20, 60, 20]];
  return (c, t) => {
    iBg(c);
    c.fillStyle = 'rgba(255,255,255,.9)'; rr(c, 20, 14, 260, 132, 16); c.fill();
    const q = (t / 1.8) % P3.length, a = P3[Math.floor(q)], b = P3[(Math.floor(q) + 1) % P3.length], e = ie(Math.min(1, (q % 1) * 1.6));
    for (let k = 0; k < 3; k++) {
      const v = a[k] + (b[k] - a[k]) * e, y = 40 + k * 38;
      drawItem(c, its[k], 46, y, 1.9);
      c.fillStyle = '#e3edd9'; rr(c, 70, y - 5, 160, 10, 5); c.fill();
      c.fillStyle = MIXCOL[k]; rr(c, 70, y - 5, Math.max(10, 160 * v / 100), 10, 5); c.fill();
      circ(c, 70 + Math.max(5, 160 * v / 100 - 5), y, 9, '#fff'); c.strokeStyle = MIXCOL[k]; c.lineWidth = 3; c.stroke();
      txt(c, Math.round(v) + '%', 256, y, 13, '#1d3527', null);
    }
  };
}
function sceneMgr(i) {
  const ch = CHAINS[i || 0], tp = S.ch[i || 0].procs[1].built ? ch.it2 : ch.crop;
  return (c, t) => {
    iBg(c);
    iProc(c, i || 0, S.ch[i || 0].procs[1].built ? 1 : 0, 54, 120, 0.42, t);
    const q = iloop(t, 4.4), done = q > 0.55;
    iMan(c, 246, 132, { body: '#5b8def', pants: '#4a4f66', skin: SKINS[0], hatc: '#5b8def', hatd: '#00000033' }, false, -1, [], 1.05);
    iBubble(c, 246, 68, tp, 4, done);
    const e = ie(Math.min(1, q / 0.5)), x = done ? 206 - 120 * ie((q - 0.55) / 0.45) : 86 + 120 * e;
    iMan(c, x, 132, MGR, true, done ? -1 : 1, done ? [] : [tp, tp, tp, tp], 1.05);
    c.save(); c.translate(150, 34); c.rotate(t * 1.5); txt(c, '⚙️', 0, 0, 24, '#000', null); c.restore();
    if (done) iPop(c, 246, 44, (q - 0.55) / 0.35, 1.1);
  };
}
function scenePrestige() {   /* a golden ear glows; the income bar grows by +20% each time */
  return (c, t) => {
    iBg(c);
    c.save(); c.translate(150, 74); c.rotate(t * 0.4);
    for (let k = 0; k < 12; k++) { c.rotate(TAU / 12); c.fillStyle = 'rgba(255,214,80,.32)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-7, -70); c.lineTo(7, -70); c.closePath(); c.fill(); }
    c.restore();
    const s = 1 + Math.sin(t * 3) * 0.06;
    c.save(); c.translate(150, 74); c.scale(s, s); circ(c, 0, 0, 28, '#fff3c4'); drawItem(c, 'wheat', 0, 0, 3.4); c.restore();
    const q = iloop(t, 3);
    iLabel(c, '+20%', 150 + 70, 60 - q * 24, 20, '#ffe066');
    c.fillStyle = 'rgba(255,255,255,.85)'; rr(c, 70, 128, 160, 14, 7); c.fill();
    c.fillStyle = '#f2b52e'; rr(c, 70, 128, 160 * (0.45 + 0.5 * ie(q)), 14, 7); c.fill();
  };
}
/* before/after lanes for an upgrade: top lane "now", bottom lane "max" */
function sceneCompare(kind, u, vNow, vMax, labA, labB) {
  const ch = u.ch !== undefined ? u.ch : 0;
  const lane = (c, t, y, v, isMax) => {
    switch (kind) {
      case 'run': case 'wrun': case 'tractor': case 'carts': {
        const sp = kind === 'tractor' || kind === 'carts' ? (isMax ? 1.45 : 1) : v / vMax, x = 80 + iloop(t * sp, 2.4) * 200;
        const look = kind === 'run' || kind === 'tractor' ? HERO : helperLook(ch, 'c1');
        if (kind === 'tractor' && isMax) drawTractor(c, { x, y: y + 2, face: 1, vx: 0, vy: 0 });
        if (kind === 'carts' && isMax) drawCart(c, { x, y, face: 1, carry: [] });
        iMan(c, x, kind === 'tractor' && isMax ? y - 10 : y, look, true, 1, [], 0.8);
        break;
      }
      case 'stack': case 'wstack': {
        const n = Math.max(1, Math.min(7, Math.round(v / 4)));
        iMan(c, 190, y + 8, kind === 'stack' ? HERO : helperLook(ch, 'h'), false, 1, new Array(n).fill(CHAINS[ch].crop), 0.7);
        break;
      }
      case 'slash': {
        const per = Math.max(0.12, v * 2.2), q = iloop(t, per);
        for (let k = 0; k < 4; k++) drawCrop(c, CHAINS[0].crop, 150 + k * 30, y, q < 0.2 && k === Math.floor(t / per) % 4 ? 0.2 : 1, t, k, 0, 0);
        iMan(c, 110, y, HERO, false, 1, [], 0.8);
        if (q < 0.25) { c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 3; c.beginPath(); c.arc(110, y - 14, 26, -0.9 + q * 4, 0.6 + q * 4); c.stroke(); }
        break;
      }
      case 'radius': {
        const r = v * 0.42;
        c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.ellipse(190, y - 4, r, r * 0.45, 0, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2; c.stroke();
        for (let k = -3; k <= 3; k++) { const x = 190 + k * 14, inR = Math.abs(k * 14) < r; drawCrop(c, CHAINS[0].crop, x, y + 6, inR && iloop(t, 1.6) < 0.3 ? 0.25 : 1, t, k + 3, 0, 0); }
        iMan(c, 190, y - 2, HERO, false, 1, [], 0.7);
        break;
      }
      case 'grow': {
        const per = Math.max(0.9, v / 3), g = iloop(t, per);
        for (let k = 0; k < 4; k++) drawCrop(c, CHAINS[ch].crop, 140 + k * 34, y + 4, Math.min(1, g * 1.15), t, k, 0, 0);
        c.fillStyle = 'rgba(255,255,255,.7)'; rr(c, 130, y + 12, 120, 6, 3); c.fill();
        c.fillStyle = '#38c26b'; rr(c, 130, y + 12, 120 * g, 6, 3); c.fill();
        break;
      }
      case 'plots': {
        const n = Math.round(v), cols = 12;
        for (let k = 0; k < Math.min(n, 48); k++) { const cx = 110 + (k % cols) * 14, cy = y - 18 + Math.floor(k / cols) * 10; c.fillStyle = '#6e4628'; rr(c, cx, cy, 12, 8, 2); c.fill(); c.fillStyle = '#7ccf56'; c.fillRect(cx + 4, cy + 1, 4, 4); }
        break;
      }
      case 'rate': {
        const k = u.id.startsWith('rate1') ? 0 : 1, per = Math.max(0.18, 1.4 / v), q = iloop(t, per);
        iProc(c, ch, k, 130, y + 12, 0.32, t, q < 0.3 ? q / 0.3 : 0);
        drawItem(c, k === 0 ? CHAINS[ch].it1 : CHAINS[ch].it2, 160 + q * 100, y - Math.sin(q * Math.PI) * 14, 1.5);
        break;
      }
      case 'price': {
        drawItem(c, CHAINS[0].it2, 120, y - 4, 1.9);
        txt(c, ARW, 150, y - 4, 16, '#fff', null);
        const n = Math.max(1, Math.min(9, Math.round(v * 2)));
        for (let k = 0; k < n; k++) iCoin(c, 180 + (k % 5) * 15, y + 2 - Math.floor(k / 5) * 14 - (iloop(t + k * 0.1, 1.2) < 0.15 ? 3 : 0), 6);
        break;
      }
      case 'bonus': {
        const gap = 34 + 60 * v / vNow, off = (t * 34) % gap;
        c.fillStyle = 'rgba(255,255,255,.6)'; rr(c, 110, y + 8, 170, 4, 2); c.fill();
        c.save(); c.beginPath(); c.rect(100, y - 40, 190, 60); c.clip();
        for (let x = 120 - off; x < 300; x += gap) drawCrate(c, { x, y: y + 18, t, life: 30, type: 'income' });
        c.restore();
        break;
      }
      case 'offl': {
        txt(c, '🌙', 128, y - 8, 22, '#000', null);
        txt(c, 'z', 150 + Math.sin(t * 2) * 3, y - 18 - iloop(t, 2) * 8, 12, '#fff', null);
        c.fillStyle = 'rgba(255,255,255,.7)'; rr(c, 170, y - 6, 100, 10, 5); c.fill();
        c.fillStyle = '#f2b52e'; rr(c, 170, y - 6, 100 * Math.min(1, v), 10, 5); c.fill();
        break;
      }
    }
    iTag(c, (isMax ? labB : labA), 44, y - 22, isMax ? '#2fa35a' : 'rgba(20,32,24,.7)');
    iLabel(c, u.f(v), 44, y - 2, 13, isMax ? '#e8ffd9' : '#fff');
  };
  return (c, t) => {
    iBg(c);
    c.fillStyle = 'rgba(255,255,255,.16)'; rr(c, 6, 8, IW - 12, 68, 12); c.fill(); rr(c, 6, 84, IW - 12, 68, 12); c.fill();
    lane(c, t, 58, vNow, false);
    lane(c, t, 134, vMax, true);
  };
}

/* ---------- cards ---------- */
const ARR = () => ARW;
function distCard(i) {
  const ch = CHAINS[i], its = [ch.crop, ch.it1, ch.it2], n = t => ITEMS[t].n.toLowerCase();
  return {
    tag: L('Новый район!'), title: ch.ic + ' ' + ch.name, scene: sceneFlow(i),
    steps: [
      ['@' + ch.crop, ch.animal === 'hen' ? L('Курицы несут яйца: собирай и неси дальше')
        : ch.animal === 'cow' ? L('Коровы дают молоко: собирай и неси дальше')
        : ch.animal === 'sheep' ? L('Овцы обрастают шерстью: стриги и неси дальше')
        : ch.animal === 'fish' ? L('В пруду подрастает рыба: лови и неси дальше')
        : ch.animal === 'pig' ? L('Свиньи находят трюфели и мясо: собирай и неси дальше')
        : ch.animal === 'horse' ? L('Лошади едят и дают овёс: собирай и неси дальше')
        : ITEMS[ch.crop].n + L(' растёт на поле: собирай и неси дальше')],
      ['@' + ch.it1, ch.n1 + ': ' + n(ch.crop) + ARR() + n(ch.it1)],
      ['@' + ch.it2, ch.n2 + ': ' + n(ch.it1) + (ch.ex2 ? ' + ' + n(ch.ex2) : '') + ARR() + n(ch.it2)],
      ['💰', L('Каждый шаг переработки дороже: ') + its.map(t => '$' + fmt(ITEMS[t].v)).join(ARR())],
    ],
  };
}
function buildCard(i, k) {
  const ch = CHAINS[i], tin = k === 0 ? ch.crop : ch.it1, tout = k === 0 ? ch.it1 : ch.it2, ex = k === 1 ? ch.ex2 : null;
  const steps = [
    ['@' + tin, L('Неси сюда: ') + ITEMS[tin].n.toLowerCase() + (ex ? ' + ' + ITEMS[ex].n.toLowerCase() : '')],
    ['@' + tout, L('Получаешь: ') + ITEMS[tout].n.toLowerCase() + ' · $' + fmt(ITEMS[tout].v) + L(' за штуку')],
  ];
  if (ex) steps.push(['@' + ex, ITEMS[ex].n + L(' берётся в районе «') + CHAINS[ITEM_CHAIN[ex].ch].name + '»']);
  steps.push(['⭕', L('Встань на круг у цеха: отдашь сырьё и заберёшь товар')]);
  return { tag: L('Построено!'), title: k === 0 ? ch.n1 : ch.n2, scene: sceneBuild(i, k), steps };
}
function hireCard(role, i) {
  i = i || 0;
  const R = ROLES[role], ch = CHAINS[i];
  const steps = role === 'h'
    ? [['🧑‍🌾', L('Сам срезает спелый урожай')], ['🏪', L('Несёт его в цех или на рынок')]]
    : role === 'c1'
      ? [['🚚', L('Забирает ') + ITEMS[ch.it1].n.toLowerCase() + L(' из первого цеха')], ['🏠', L('Везёт во второй цех')]]
      : [['📦', L('Забирает ') + ITEMS[ch.it2].n.toLowerCase() + L(' из второго цеха')], ['🏪', L('Продаёт на рынке за тебя')]];
  steps.push(['➕', L('Нанимай ещё на зелёных плитах, до ') + R.max + L(' в каждом районе')]);
  return { tag: L('Помощник'), title: R.ic + ' ' + R.name, scene: sceneHire(role, i), steps };
}
const ordersCard = () => ({ tag: L('Новое!'), title: '🙋 ' + L('Покупатели'), scene: sceneOrders(), steps: [
  ['🙋', L('Покупатель ждёт у рынка и показывает, что хочет')],
  ['🎒', L('Принеси ему нужный товар')],
  ['💰', L('Платит за товар и даёт щедрые чаевые')],
  ['⏳', L('Не тяни: он ждёт не вечно')]] });
const crateCard = () => ({ tag: L('Новое!'), title: '🎁 ' + L('Бонус-ящик'), scene: sceneCrate(), steps: [
  ['🪂', L('Иногда с неба падает ящик')],
  ['🏃', L('Добеги до него, пока не исчез')],
  ['⚡', L('Внутри ускорение, двойной доход или мешок монет')]] });
const fairCard = () => ({ tag: L('Новое!'), title: '🎪 ' + L('Ярмарка'), scene: sceneFair(), steps: [
  ['🎪', L('Время от времени один товар продаётся втрое дороже')],
  ['⏱️', L('Ярмарка недолгая: скорее вези этот товар на рынок')]] });
const mixCard = () => ({ tag: L('Новое!'), title: '🎚️ ' + L('Что продавать'), scene: sceneMix(), steps: [
  ['🎚️', L('Ползунки решают, какую часть урожая перерабатывать')],
  ['@' + CHAINS[0].crop, L('Сырьё продаётся сразу, но дёшево')],
  ['@' + CHAINS[0].it2, L('Переработанное дороже, но делается дольше')]] });
const mgrCard = i => ({ tag: L('Помощник'), title: '👔 ' + L('Управляющий'), scene: sceneMgr(i), steps: [
  ['👔', L('Следит за покупателями своего района')],
  ['🤖', L('Сам готовит и приносит их заказы')],
  ['💎', L('Дорогой, но заменяет тебя у прилавка')]] });
const prestigeCard = () => ({ tag: L('Новое!'), title: '🌟 ' + L('Золотые колосья'), scene: scenePrestige(), steps: [
  ['🌟', L('Начни новую ферму и получи золотые колосья')],
  ['📈', L('Каждый колос: +20% дохода навсегда')],
  ['🛍️', L('Трать их в золотом магазине на вечные бонусы')],
  ['👉', L('Улучшения → Золото')]] });

const UPG_SCENE = { spd: 'run', cap: 'stack', stam: 'stack', tractor: 'tractor', hrate: 'slash', hrad: 'radius', wspd: 'wrun', carts: 'carts', wcap: 'wstack', price: 'price', bonus: 'bonus', offl: 'offl', grow: 'grow', plots: 'plots', rate1: 'rate', rate2: 'rate' };
const UPG_TIP = {
  spd: L('Больше ходок к рынку за минуту'),
  cap: L('Меньше беготни: больше товара за одну ходку'),
  tractor: L('Быстрее и больше: самое то для дальних районов'),
  hrate: L('Коса срезает урожай чаще'),
  hrad: L('Срезаешь всё вокруг, даже не подходя близко'),
  wspd: L('Помощники успевают больше ходок'),
  carts: L('Курьеры и грузчики возят больше и быстрее'),
  wcap: L('Помощник берёт больше за одну ходку'),
  price: L('Каждая продажа приносит больше монет'),
  bonus: L('Ящики с ускорениями падают чаще'),
  offl: L('Ферма зарабатывает, даже когда ты не играешь'),
  grow: L('Урожай поспевает быстрее'),
  plots: L('Больше грядок: больше урожая с поля'),
  rate1: L('Цех выпускает больше товара в секунду'),
  rate2: L('Цех выпускает больше товара в секунду'),
};
function upgCard(u) {
  const b = upgBase(u.id);
  if (b === 'hh' || b === 'hc1' || b === 'hc2') return hireCard(b === 'hh' ? 'h' : b === 'hc1' ? 'c1' : 'c2', u.ch);
  if (b === 'mg') return mgrCard(u.ch);
  const l = lvl(u.id), now = u.val(l), mx = u.val(u.max), one = u.max === 1;
  const labA = one ? (b === 'tractor' ? L('Пешком') : L('Без тележки')) : L('Сейчас');
  const labB = one ? (b === 'tractor' ? L('На тракторе') : L('С тележкой')) : L('Максимум');
  const steps = [[u.ic, u.desc]];
  if (!one) steps.push(['📈', L('Сейчас: ') + u.f(now) + L(' · максимум: ') + u.f(mx)]);
  steps.push(['💡', UPG_TIP[b] || u.desc]);
  return { tag: L('Улучшение'), title: u.ic + ' ' + u.name, scene: sceneCompare(UPG_SCENE[b] || 'price', u, one ? 0 : now, one ? 1 : mx, labA, labB), steps };
}

/* things that show their card the first time they happen */
const INTROS = [];
CHAINS.forEach((c, i) => {
  if (i > 0) INTROS.push({ id: 'd' + i, when: () => S.ch[i].unlocked, delay: 2.2, card: () => distCard(i) });
  [0, 1].forEach(k => INTROS.push({ id: 'b' + i + k, when: () => S.ch[i].procs[k].built, delay: 1.3, card: () => buildCard(i, k) }));
});
const anyLvl = p => CHAINS.some((c, i) => lvl(p + i) >= 1);
INTROS.push(
  { id: 'hh', when: () => anyLvl('hh'), delay: 0.8, card: () => hireCard('h', 0) },
  { id: 'hc1', when: () => anyLvl('hc1_'), delay: 0.8, card: () => hireCard('c1', Math.max(0, CHAINS.findIndex((c, i) => lvl('hc1_' + i) >= 1))) },
  { id: 'hc2', when: () => anyLvl('hc2_'), delay: 0.8, card: () => hireCard('c2', Math.max(0, CHAINS.findIndex((c, i) => lvl('hc2_' + i) >= 1))) },
  { id: 'orders', when: () => W.orders.some(o => o.st === 'wait'), delay: 0.5, card: ordersCard },
  { id: 'crate', when: () => W.crates.length > 0, delay: 0.3, card: crateCard },
  { id: 'fair', when: () => FAIR.left > 0, delay: 0.6, card: fairCard },
  { id: 'mix', when: () => UI.shopOpen && UI.tab === 'farm' && S.ch[0].procs[0].built, delay: 0.3, card: mixCard },
  { id: 'mg', when: () => (UI.shopOpen && UI.tab === 'team' && upgVisible(UPGM.mg0)) || CHAINS.some((c, i) => mgrOwned(i)), delay: 0.3, card: () => mgrCard(0) },
  { id: 'prestige', when: () => prestigeGain() >= 1, delay: 1, card: prestigeCard },
);

/* an old save already knows everything it has: mark it seen so only new things get a card */
function introSeed() {
  S.seen = S.seen || {};
  for (const it of INTROS) { try { if ((it.old || it.when)()) S.seen[it.id] = 1; } catch (e) { /* world not ready */ } }
  for (const u of UPG) if (lvl(u.id) > 0) S.seen[upgKey(u.id)] = 1;
}
/* a save from before the pacing cards (09_pace.js): only what this player has really not met yet gets one */
function introSeedNew() { S.seen = S.seen || {}; for (const it of INTROS) if (it.old && it.old()) S.seen[it.id] = 1; }

/* ---------- card UI ---------- */
function introDom() {
  if ($('intro')) return;
  const d = document.createElement('div');
  d.id = 'intro';
  d.innerHTML = '<div id="ibox"><div class="icv"><canvas id="icv"></canvas></div><div class="itag"></div><h2></h2><ul class="isteps"></ul><button class="mbtn main" id="iok"></button></div>';
  document.body.appendChild(d);
  $('iok').addEventListener('click', introClose);
}
function introOpen(card, item) {
  introDom();
  INTRO.cur = { card, item };
  const box = $('ibox');
  box.querySelector('.itag').textContent = card.tag;
  box.querySelector('h2').textContent = card.title;
  const ul = box.querySelector('.isteps'); ul.innerHTML = '';
  card.steps.forEach((s, k) => {
    const li = document.createElement('li'); li.style.setProperty('--d', k);
    const ic = document.createElement('i');
    if (s[0][0] === '@') { const img = document.createElement('img'); img.alt = ''; img.src = itemIcon(s[0].slice(1)); ic.appendChild(img); } else ic.textContent = s[0];
    const sp = document.createElement('span'); sp.textContent = s[1];
    li.appendChild(ic); li.appendChild(sp); ul.appendChild(li);
  });
  const ok = $('iok'); ok.textContent = INTRO.q.length ? L('Дальше') + ' (' + INTRO.q.length + ')' : L('Понятно!'); ok.style.setProperty('--d', card.steps.length);
  const el = $('intro'); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  INTRO.keepPause = paused; paused = true;
  Sfx.play('unlock'); buzz('ok');
  INTRO.t0 = performance.now();
  cancelAnimationFrame(INTRO.raf);
  const cv = $('icv'), dpr = Math.min(2, window.devicePixelRatio || 1);
  const draw = () => {
    if (!INTRO.cur) return;
    INTRO.raf = requestAnimationFrame(draw);
    const w = cv.clientWidth || 300, h = Math.round(w * IH / IW);
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const c = cv.getContext('2d'), keep = T.t, t = (performance.now() - INTRO.t0) / 1000;
    c.setTransform(cv.width / IW, 0, 0, cv.height / IH, 0, 0);
    T.t = t;
    try { card.scene(c, t); } catch (e) { /* a scene must never break the game */ }
    T.t = keep;
  };
  draw();
}
function introClose() {
  if (!INTRO.cur) return;
  const it = INTRO.cur.item;
  if (it) { S.seen[it.id] = 1; saveGame(); }
  INTRO.cur = null; cancelAnimationFrame(INTRO.raf);
  $('intro').classList.remove('on');
  paused = INTRO.keepPause;
  INTRO.gapT = performance.now() + 450; PACE.card = Math.max(PACE.card, 20);
  Sfx.play('tick');
}
const introFree = () => running && !INTRO.cur && !Monet.busy && !$('modal').classList.contains('on') && !document.body.classList.contains('intro') && performance.now() > INTRO.gapT;
function introQueue(id, card, delay) {
  if (seen(id) || INTRO.queued[id]) return;
  INTRO.queued[id] = 1;
  INTRO.q.push({ id, card, at: performance.now() + (delay || 0) * 1000 });
}
function introTick() {
  if (INTRO.off || !S) return;
  S.seen = S.seen || {};
  for (const it of INTROS) if (!seen(it.id) && !INTRO.queued[it.id]) { let ok = false; try { ok = it.when(); } catch (e) { ok = false; } if (ok) introQueue(it.id, it.card, it.delay); }
  if (!INTRO.q.length || !introFree()) return;
  const k = INTRO.q.findIndex(q => performance.now() >= q.at);
  if (k < 0) return;
  const q = INTRO.q.splice(k, 1)[0];
  if (seen(q.id)) return;
  introOpen(q.card(), q);
}
/* first purchase of a kind of upgrade explains what it does */
function introUpg(u) { if (!INTRO.off) introQueue(upgKey(u.id), () => upgCard(u), 0.35); }
/* the ? on any upgrade card replays its explanation */
function introExplain(u) { introOpen(upgCard(u), null); }
