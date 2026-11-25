/* ===== 07 ground, baked: grass, paths, pebbles, flowers, stones and ponds are painted once into 256-unit chunks
   and reused every frame (more detail, less work per frame). Chunks are made a few per frame as the camera moves,
   and the oldest are dropped past CHUNK_MAX to keep memory low on phones. ===== */
const GB = { cs: 256, sc: 1.4, map: new Map(), budget: 0 };
const GFX = { ground: true, light: true, clouds: true, fence: true, ducks: true };   /* switches (also for a simple-graphics mode) */
const CHUNK_MAX = 40;
const PONDS = [{ x: -560, y: -560, rx: 82, ry: 50 }, { x: 600, y: -650, rx: 66, ry: 40 }];
const inPond = (x, y, pad) => PONDS.some(p => ((x - p.x) / (p.rx + pad)) ** 2 + ((y - p.y) / (p.ry + pad)) ** 2 < 1);
function groundReset() { GB.map.clear(); }
function hash2(x, y, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function paintPond(c, p) {
  c.save();
  c.fillStyle = 'rgba(40,90,30,.25)'; c.beginPath(); c.ellipse(p.x + 3, p.y + 6, p.rx + 10, p.ry + 9, 0, 0, TAU); c.fill();
  c.fillStyle = '#c9ad7c'; c.beginPath(); c.ellipse(p.x, p.y, p.rx + 8, p.ry + 7, 0, 0, TAU); c.fill();
  const g = c.createRadialGradient(p.x - p.rx * 0.3, p.y - p.ry * 0.4, 4, p.x, p.y, p.rx);
  g.addColorStop(0, '#8fdcf2'); g.addColorStop(0.6, '#55b9e0'); g.addColorStop(1, '#3d97c9');
  c.fillStyle = g; c.beginPath(); c.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2; c.lineCap = 'round';
  for (const [dx, dy, w] of [[-0.35, -0.3, 0.25], [0.1, 0.15, 0.18], [0.35, -0.1, 0.12]]) { c.beginPath(); c.moveTo(p.x + dx * p.rx, p.y + dy * p.ry); c.lineTo(p.x + (dx + w) * p.rx, p.y + dy * p.ry); c.stroke(); }
  for (const [dx, dy] of [[0.45, 0.35], [-0.5, 0.3], [0.2, -0.55]]) {   /* lily pads */
    const x = p.x + dx * p.rx, y = p.y + dy * p.ry;
    c.fillStyle = '#4fae4a'; c.beginPath(); c.moveTo(x, y); c.arc(x, y, 7, 0.3, TAU - 0.3); c.closePath(); c.fill();
    if (dx > 0.3) { circ(c, x + 2, y - 2, 2.4, '#ff9fc4'); circ(c, x + 2, y - 2, 1, '#ffe27a'); }
  }
  c.strokeStyle = '#3f8f3a'; c.lineWidth = 2;   /* reeds */
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (0.92 + i * 0.05), x = p.x + Math.cos(a) * (p.rx + 2), y = p.y + Math.sin(a) * (p.ry + 2);
    c.beginPath(); c.moveTo(x, y + 4); c.lineTo(x - 2 + (i % 3), y - 12 - (i % 4) * 2); c.stroke();
    if (i % 2) { c.fillStyle = '#7a4e2e'; rr(c, x - 3 + (i % 3), y - 18 - (i % 4) * 2, 3, 7, 1.5); c.fill(); }
  }
  c.restore();
}
function paintGround(c, x0, y0, x1, y1) {
  c.fillStyle = '#7ccf56'; c.fillRect(x0, y0, x1 - x0, y1 - y0);
  /* soft light and dark patches */
  const PC = 90, PM = 80;
  for (let gy = Math.floor((y0 - PM) / PC); gy <= Math.floor((y1 + PM) / PC); gy++) for (let gx = Math.floor((x0 - PM) / PC); gx <= Math.floor((x1 + PM) / PC); gx++) {
    const a = hash2(gx, gy, 1), b = hash2(gx, gy, 2), r = hash2(gx, gy, 3);
    c.fillStyle = r < 0.5 ? 'rgba(84,178,56,.24)' : 'rgba(176,236,112,.24)';
    c.beginPath(); c.ellipse((gx + a) * PC, (gy + b) * PC, 28 + r * 52, (28 + r * 52) * 0.62, 0, 0, TAU); c.fill();
  }
  /* grass blades in two tones */
  const BC = 20;
  c.lineCap = 'round';
  for (const [tone, seed, keep] of [['rgba(52,134,44,.42)', 4, 0.5], ['rgba(206,246,150,.5)', 5, 0.2]]) {
    c.strokeStyle = tone; c.lineWidth = 1.4; c.beginPath();
    for (let gy = Math.floor((y0 - 10) / BC); gy <= Math.floor((y1 + 10) / BC); gy++) for (let gx = Math.floor((x0 - 10) / BC); gx <= Math.floor((x1 + 10) / BC); gx++) {
      if (hash2(gx, gy, seed) > keep) continue;
      const x = (gx + hash2(gx, gy, seed + 10)) * BC, y = (gy + hash2(gx, gy, seed + 20)) * BC, h = 4 + hash2(gx, gy, seed + 30) * 3;
      c.moveTo(x, y); c.lineTo(x - 1.6, y - h); c.moveTo(x + 2.2, y); c.lineTo(x + 3.2, y - h + 1);
    }
    c.stroke();
  }
  for (const p of PONDS) if (p.x + p.rx + 40 > x0 && p.x - p.rx - 40 < x1 && p.y + p.ry + 40 > y0 && p.y - p.ry - 40 < y1) paintPond(c, p);
  /* paths: soft shadow rim, edge, sand, light centre */
  c.lineCap = 'round'; c.lineJoin = 'round';
  const stroke = (w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (const p of PATHS) { c.moveTo(p[0][0], p[0][1]); for (let j = 1; j < p.length; j++) c.lineTo(p[j][0], p[j][1]); } c.stroke(); };
  stroke(54, 'rgba(70,120,40,.22)'); stroke(47, '#cfa96b'); stroke(40, '#e9cf98'); stroke(18, 'rgba(255,244,214,.38)');
  /* pebbles and wheel ruts along the paths */
  for (const p of PATHS) for (let j = 1; j < p.length; j++) {
    const ax = p[j - 1][0], ay = p[j - 1][1], bx = p[j][0], by = p[j][1], L2 = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / (L2 || 1), ny = (bx - ax) / (L2 || 1);
    for (let s = 8; s < L2; s += 14) {
      const k = Math.round(ax * 7 + ay * 3 + s), r = hash2(k, j, 7);
      if (r > 0.42) continue;
      const off = (hash2(k, j, 8) - 0.5) * 32, x = ax + (bx - ax) * s / L2 + nx * off, y = ay + (by - ay) * s / L2 + ny * off;
      if (x < x0 - 10 || x > x1 + 10 || y < y0 - 10 || y > y1 + 10) continue;
      const rad = 1.4 + hash2(k, j, 9) * 2.2;
      c.fillStyle = 'rgba(150,115,60,.35)'; c.beginPath(); c.ellipse(x + 0.6, y + 0.8, rad * 1.2, rad * 0.8, 0, 0, TAU); c.fill();
      c.fillStyle = r < 0.2 ? '#d8bf8e' : '#c4a473'; c.beginPath(); c.ellipse(x, y, rad * 1.2, rad * 0.8, 0, 0, TAU); c.fill();
    }
  }
  /* flowers, stones, mushrooms, bushes */
  for (const d of W.decor) if (d.x > x0 - 30 && d.x < x1 + 30 && d.y > y0 - 30 && d.y < y1 + 30) drawDecor(c, d, 0);
}
function groundChunk(ix, iy) {
  const key = ix + ',' + iy;
  let ch = GB.map.get(key);
  if (ch) { GB.map.delete(key); GB.map.set(key, ch); return ch; }   /* most recently used last */
  if (GB.budget <= 0) return null;
  GB.budget--;
  const cs = GB.cs, sc = GB.sc, cv2 = document.createElement('canvas');
  cv2.width = cv2.height = Math.ceil((cs + 2) * sc);
  const c = cv2.getContext('2d');
  c.setTransform(sc, 0, 0, sc, -(ix * cs - 1) * sc, -(iy * cs - 1) * sc);   /* 1 unit of overlap hides seams */
  paintGround(c, ix * cs - 1, iy * cs - 1, (ix + 1) * cs + 1, (iy + 1) * cs + 1);
  GB.map.set(key, cv2);
  if (GB.map.size > CHUNK_MAX) GB.map.delete(GB.map.keys().next().value);
  return cv2;
}
function drawGround(c) {
  GB.budget = GB.map.size < 4 ? 40 : 3;   /* the first screen at once, then a few new chunks per frame */
  const cs = GB.cs;
  for (let iy = Math.floor(view.y0 / cs); iy <= Math.floor(view.y1 / cs); iy++) for (let ix = Math.floor(view.x0 / cs); ix <= Math.floor(view.x1 / cs); ix++) {
    const ch = groundChunk(ix, iy);
    if (ch) c.drawImage(ch, ix * cs - 1, iy * cs - 1, cs + 2, cs + 2);
    else { c.fillStyle = grassPat; c.fillRect(ix * cs, iy * cs, cs, cs); }
  }
}
/* ducks paddle around the ponds (drawn live) */
function drawDucks(c, t) {
  for (const [i, p] of PONDS.entries()) {
    if (!inView(p.x, p.y, p.rx + 20)) continue;
    for (let k = 0; k < 2; k++) {
      const a = t * (0.18 + k * 0.07) * (k ? -1 : 1) + i * 2 + k * 3, x = p.x + Math.cos(a) * p.rx * 0.55, y = p.y + Math.sin(a) * p.ry * 0.5;
      const f = (k ? -1 : 1) * (Math.sin(a) > 0 ? -1 : 1), bob = Math.sin(t * 3 + k) * 0.6;
      c.save(); c.translate(x, y + bob); c.scale(f, 1);
      c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(0, 3, 9, 2.5, 0, 0, TAU); c.fill();
      ell(c, 0, 0, 7, 4.5, k ? '#f5f1e6' : '#8a6a46'); ell(c, -1.5, -1, 4, 2.4, k ? '#e5dfcf' : '#6f5435');
      circ(c, 5, -4.5, 3.2, k ? '#f5f1e6' : '#2f7a4a'); circ(c, 6, -5.2, 0.8, '#222');
      c.fillStyle = '#f2a33a'; c.beginPath(); c.moveTo(7.6, -4.6); c.lineTo(11, -3.6); c.lineTo(7.6, -2.8); c.closePath(); c.fill();
      c.restore();
    }
  }
}
/* light: drifting cloud shadows and the warm sun / soft corners are page layers (#shade) above the canvas:
   the browser blends them on the graphics chip, so they cost the game almost nothing */
const CLOUDN = 6;
let cloudEls = null;
function drawCloudShadows(c, t) {
  if (!cloudEls) { const box = $('clouds'); cloudEls = []; for (let i = 0; i < CLOUDN; i++) { const e = document.createElement('i'); box.appendChild(e); cloudEls.push(e); } }
  const W2 = WORLD.x1 - WORLD.x0 + 900, H2 = WORLD.y1 - WORLD.y0 + 600, z = cam.zoom;
  for (let i = 0; i < CLOUDN; i++) {
    const e = cloudEls[i];
    if (!GFX.clouds) { e.style.display = 'none'; continue; }
    const sx = 520 + hash2(i, 1, 11) * 360, sy = sx * 0.62;
    const x = WORLD.x0 - 450 + ((hash2(i, 2, 12) * W2 + t * (9 + i * 1.7)) % W2);
    const y = WORLD.y0 - 300 + hash2(i, 3, 13) * H2 + Math.sin(t * 0.05 + i) * 40;
    if (x + sx < view.x0 || x > view.x1 || y + sy < view.y0 || y > view.y1) { e.style.display = 'none'; continue; }
    e.style.display = '';
    e.style.transform = 'translate(' + ((x - cam.x) * z + cam.sx).toFixed(1) + 'px,' + ((y - cam.y) * z + cam.sy).toFixed(1) + 'px) scale(' + (sx * z / 100).toFixed(3) + ',' + (sy * z / 62).toFixed(3) + ')';
  }
}
function drawLight() { $('shade').classList.toggle('off', !GFX.light); }
