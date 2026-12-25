/* ===== 07 draw: canvas renderer ===== */
const cv = $('cv'), ctx = cv.getContext('2d');
let vw = 0, vh = 0, dpr = 1;
const cam = { x: -110, y: 40, zoom: 1, ox: 0, oy: 0, sx: 0, sy: 0 };
let grassPat = null;
const view = { x0: 0, y0: 0, x1: 0, y1: 0 };

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  vw = window.innerWidth; vh = window.innerHeight;
  cv.width = Math.max(1, Math.round(vw * dpr));
  cv.height = Math.max(1, Math.round(vh * dpr));
  cam.zoom = clamp(vw < vh ? vw / 410 : vh / 520, 0.5, 2);
  cam.sx = vw / 2 + cam.ox; cam.sy = vh / 2 + cam.oy;
}
function worldToScreen(x, y) { return { x: (x - cam.x) * cam.zoom + cam.sx, y: (y - cam.y) * cam.zoom + cam.sy }; }

/* a short flight to show something new (a district that just opened), then back to the player */
const CAMFLY = { on: false, x: 0, y: 0, t: 0 };
function camFly(x, y) { CAMFLY.on = true; CAMFLY.x = x; CAMFLY.y = y; CAMFLY.t = 0; }
function camTarget() {
  const hw = vw / 2 / cam.zoom, hh = vh / 2 / cam.zoom, mg = 110;
  let tx = P.x + P.vx * 0.22, ty = P.y + P.vy * 0.22 - 14;
  if (!running) {   /* behind the title: a slow drift over the farm */
    const a = performance.now() / 1000 * 0.07;
    tx = P.x + Math.sin(a) * 150; ty = P.y - 40 + Math.sin(a * 1.7) * 80;
  }
  if (CAMFLY.on) {   /* out in 0.9 s, hold 1.7 s, back in 0.8 s */
    const f = CAMFLY.t, e = x => x * x * (3 - 2 * x), w = f < 0.9 ? e(f / 0.9) : f < 2.6 ? 1 : 1 - e(Math.min(1, (f - 2.6) / 0.8));
    tx += (CAMFLY.x - tx) * w; ty += (CAMFLY.y - ty) * w;
  }
  const minX = WORLD.x0 - mg + hw, maxX = WORLD.x1 + mg - hw, minY = WORLD.y0 - mg + hh, maxY = WORLD.y1 + mg - hh;
  tx = minX > maxX ? (WORLD.x0 + WORLD.x1) / 2 : clamp(tx, minX, maxX);
  ty = minY > maxY ? (WORLD.y0 + WORLD.y1) / 2 : clamp(ty, minY, maxY);
  return { x: tx, y: ty };
}
function camSnap() { const t = camTarget(); cam.x = t.x; cam.y = t.y; }
function updateCamera(dt) {
  if (CAMFLY.on) { CAMFLY.t += dt; if (CAMFLY.t > 3.4) CAMFLY.on = false; }
  const t = camTarget(), k = 1 - Math.exp(-dt * (CAMFLY.on ? 4 : 6));
  cam.x += (t.x - cam.x) * k; cam.y += (t.y - cam.y) * k;
  /* when the shop sheet covers part of the screen, slide the world so the hero stays visible */
  const k2 = 1 - Math.exp(-dt * 8);
  cam.ox += (UI.camOx - cam.ox) * k2; cam.oy += (UI.camOy - cam.oy) * k2;
}

/* ---------- primitives ---------- */
function rr(c, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath(); c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function circ(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } }
function ell(c, x, y, rx, ry, fill) { c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } }
function shadow(c, x, y, rx, ry, a) { ell(c, x, y, rx, ry, 'rgba(18,48,14,' + (a || 0.2) + ')'); }
function txt(c, s, x, y, size, fill, stroke, align) {
  c.font = '900 ' + size + 'px ' + FONT;
  c.textAlign = align || 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  if (stroke) { c.lineWidth = Math.max(2.5, size * 0.3); c.strokeStyle = stroke; c.strokeText(s, x, y); }
  c.fillStyle = fill; c.fillText(s, x, y);
}
function star(c, x, y, r, rot) {
  c.beginPath();
  for (let i = 0; i < 8; i++) { const a = rot + i * Math.PI / 4, rad = i % 2 ? r * 0.28 : r; c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
  c.closePath();
}

/* ---------- ground ---------- */
function makeGrass() {
  const s = 256, g = document.createElement('canvas');
  g.width = g.height = s;
  const c = g.getContext('2d'), r = mkRng(99);
  c.fillStyle = '#7ccf56'; c.fillRect(0, 0, s, s);
  const blob = (x, y, rad, col) => { c.fillStyle = col; for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) { c.beginPath(); c.ellipse(x + ox, y + oy, rad, rad * 0.7, 0, 0, TAU); c.fill(); } };
  for (let i = 0; i < 28; i++) blob(r() * s, r() * s, 16 + r() * 36, r() < 0.5 ? 'rgba(88,184,58,.32)' : 'rgba(158,230,104,.3)');
  c.strokeStyle = 'rgba(56,140,46,.5)'; c.lineWidth = 1.5; c.lineCap = 'round';
  for (let i = 0; i < 190; i++) { const x = r() * s, y = r() * s; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 1.5, y - 5); c.moveTo(x + 2, y); c.lineTo(x + 3, y - 4); c.stroke(); }
  grassPat = ctx.createPattern(g, 'repeat');
}

/* ---------- items ---------- */
function drawItem(c, t, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  switch (t) {
    case 'wheat':
      c.fillStyle = '#f2b52e'; rr(c, -6.5, -5, 13, 10, 3.5); c.fill();
      c.strokeStyle = '#b67a14'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-3, -4); c.lineTo(-3, 4); c.moveTo(0, -5); c.lineTo(0, 5); c.moveTo(3, -4); c.lineTo(3, 4); c.stroke();
      c.fillStyle = '#8b5a1e'; rr(c, -7.5, -1, 15, 3.4, 1.7); c.fill();
      break;
    case 'flour':
      c.fillStyle = '#f4efe4'; rr(c, -6, -5, 12, 11, 4); c.fill(); c.strokeStyle = '#c8b998'; c.lineWidth = 1; c.stroke();
      c.fillStyle = '#b9854a'; rr(c, -3.5, -7.5, 7, 3, 1.5); c.fill(); circ(c, 0, 1, 2.2, '#e0c48a');
      break;
    case 'bread':
      ell(c, 0, 0.5, 7.8, 5.2, '#c4812f'); ell(c, -0.5, -0.8, 6.4, 3.6, '#e5a557');
      c.strokeStyle = '#a96820'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-3.4, -2.2); c.lineTo(-1.8, 0.6); c.moveTo(-0.4, -2.4); c.lineTo(1.2, 0.4); c.moveTo(2.6, -2); c.lineTo(4, 0.4); c.stroke();
      break;
    case 'berry':
      circ(c, 0, 1, 5.8, '#e63950'); circ(c, -1.9, -0.6, 1.5, 'rgba(255,255,255,.7)');
      ell(c, 0, -5, 3.4, 1.9, '#3fae4a'); circ(c, 1.8, 2.4, 0.7, '#ffe08a'); circ(c, -0.6, 3.2, 0.7, '#ffe08a'); circ(c, 2.4, 0, 0.7, '#ffe08a');
      break;
    case 'jam':
      c.fillStyle = '#c0183f'; rr(c, -5, -4, 10, 10.5, 2.5); c.fill();
      c.fillStyle = '#fff1dc'; rr(c, -3.5, -1, 7, 4.6, 1); c.fill();
      c.fillStyle = '#d9a441'; rr(c, -5.6, -6.6, 11.2, 3.4, 1.7); c.fill();
      break;
    case 'sufgan':   /* doughnut with powdered sugar and a dot of jam */
      ell(c, 0, 1.5, 7.2, 5.6, '#c97b3a'); ell(c, 0, 0.5, 6.6, 4.8, '#e09a52');
      c.fillStyle = 'rgba(255,255,255,.9)'; for (const [sx, sy] of [[-3.5, -0.5], [-1, -2.6], [2.4, -1.8], [4, 0.6], [-2.2, 2], [1.5, 1.6]]) { c.beginPath(); c.arc(sx, sy, 0.9, 0, TAU); c.fill(); }
      circ(c, 0, -0.4, 1.9, '#d3263f'); circ(c, -0.5, -0.9, 0.6, '#ff8fa0');
      break;
    case 'cake':
      c.fillStyle = '#ff8fb8'; rr(c, -7, 0, 14, 6.5, 2); c.fill();
      c.fillStyle = '#fff2f6'; rr(c, -5.2, -4.6, 10.4, 5.8, 2); c.fill();
      circ(c, 0, -6.6, 2.2, '#d90429');
      break;
    case 'pumpkin':
      ell(c, 0, 1, 7.4, 5.8, '#f58a1f');
      c.strokeStyle = '#d96a0c'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(0, 1, 3.2, 5.6, 0, 0, TAU); c.stroke();
      c.fillStyle = '#4f8a2b'; rr(c, -1.2, -6.8, 2.6, 3.4, 1); c.fill();
      break;
    case 'puree':
      c.fillStyle = '#a85f31'; c.beginPath(); c.ellipse(0, 0.5, 8.2, 6, 0, 0, Math.PI); c.fill();
      ell(c, 0, 0.2, 8.2, 4.4, '#f6a43c'); ell(c, -1.5, -0.6, 4.6, 2, '#ffc772');
      break;
    case 'pie':
      circ(c, 0, 0, 7.4, '#d9a066'); circ(c, 0, 0, 5.6, '#ebbd7c');
      c.strokeStyle = '#b9824a'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-4, -2); c.lineTo(4, -2); c.moveTo(-4, 2); c.lineTo(4, 2); c.moveTo(-2, -4); c.lineTo(-2, 4); c.moveTo(2, -4); c.lineTo(2, 4); c.stroke();
      break;
    case 'sunflower':
      for (let k = 0; k < 10; k++) { c.save(); c.rotate(k * TAU / 10); ell(c, 0, -5.6, 2.3, 3.6, k % 2 ? '#ffb81c' : '#ffd23f'); c.restore(); }
      circ(c, 0, 0, 4.6, '#6b3f1d'); circ(c, -1.2, -1.2, 1.3, '#8a5a2b'); circ(c, 1.4, 1, 0.9, '#3b2210');
      break;
    case 'flower':   /* small bouquet */
      c.strokeStyle = '#3a9a46'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, 7); c.lineTo(-3, -1); c.moveTo(0, 7); c.lineTo(0, -2); c.moveTo(0, 7); c.lineTo(3.5, -1); c.stroke();
      [[-3.6, -2.4, '#ff6fa5'], [3.8, -2.2, '#a56cf0'], [0, -5.2, '#ffd23f']].forEach(([fx, fy, col]) => {
        for (let k = 0; k < 5; k++) { const a = k * TAU / 5; circ(c, fx + Math.cos(a) * 2, fy + Math.sin(a) * 2, 1.9, col); }
        circ(c, fx, fy, 1.3, '#fff3b0');
      });
      c.fillStyle = '#f7e3c2'; c.beginPath(); c.moveTo(-3.4, 3); c.lineTo(3.4, 3); c.lineTo(1.6, 8); c.lineTo(-1.6, 8); c.closePath(); c.fill();
      break;
    case 'seeds':    /* paper bag of sunflower seeds */
      c.fillStyle = '#e9c98f'; rr(c, -6, -5, 12, 12.5, 2.5); c.fill();
      c.fillStyle = '#d6b071'; c.fillRect(-6, -5, 12, 2.6);
      for (const [sx, sy, a] of [[-2.6, 1.4, 0.4], [0.6, 3.6, -0.5], [2.9, 0.6, 0.9], [-0.4, -0.6, -0.2]]) { c.save(); c.translate(sx, sy); c.rotate(a); ell(c, 0, 0, 1.4, 2.4, '#2e2a26'); ell(c, -0.4, -0.3, 0.4, 1.4, '#e8e1d4'); c.restore(); }
      break;
    case 'egg':
      ell(c, 0, 0.8, 5.4, 6.8, '#fff3df'); ell(c, 1.2, 1.6, 3.6, 4.8, '#f3e1c2'); ell(c, -1.8, -2, 1.4, 2, 'rgba(255,255,255,.95)');
      break;
    case 'mayo':     /* jar of mayonnaise */
      c.fillStyle = '#fffbe9'; rr(c, -5.6, -4, 11.2, 11.4, 3); c.fill(); c.strokeStyle = '#d9cfa8'; c.lineWidth = 0.8; c.stroke();
      c.fillStyle = '#ffd23f'; rr(c, -5.6, 0, 11.2, 4.2, 1); c.fill(); circ(c, 0, 2.1, 1.4, '#f08a24');
      c.fillStyle = '#3d7bd9'; rr(c, -6.2, -7, 12.4, 3.6, 1.6); c.fill();
      break;
    case 'sandwich':
      c.fillStyle = '#e8b36a'; c.beginPath(); c.moveTo(-7.5, 4.5); c.lineTo(7.5, 4.5); c.lineTo(0, -6.5); c.closePath(); c.fill();
      c.fillStyle = '#5bbd5e'; c.beginPath(); c.moveTo(-7.8, 3); c.quadraticCurveTo(0, 5.4, 7.8, 3); c.lineTo(7.8, 1.6); c.lineTo(-7.8, 1.6); c.closePath(); c.fill();
      c.fillStyle = '#ffd23f'; c.fillRect(-6.4, 0.2, 12.8, 1.8); c.fillStyle = '#e2584b'; c.fillRect(-5, -1.2, 10, 1.6);
      c.fillStyle = '#f6d39b'; c.beginPath(); c.moveTo(-6, -1.6); c.lineTo(6, -1.6); c.lineTo(0, -8); c.closePath(); c.fill();
      break;
    case 'milk':     /* milk carton */
      c.fillStyle = '#ffffff'; rr(c, -5, -3, 10, 10.5, 1.5); c.fill(); c.strokeStyle = '#c9d6e2'; c.lineWidth = 0.8; c.stroke();
      c.fillStyle = '#e9eef4'; c.beginPath(); c.moveTo(-5, -3); c.lineTo(0, -8); c.lineTo(5, -3); c.closePath(); c.fill();
      c.fillStyle = '#3d7bd9'; c.fillRect(-5, 1, 10, 3.6); circ(c, 0, -1, 1.2, '#3d7bd9');
      break;
    case 'cheese':   /* wedge with holes */
      c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(-7.5, 5); c.lineTo(7.5, 5); c.lineTo(7.5, -1); c.lineTo(-7.5, -5.5); c.closePath(); c.fill();
      c.fillStyle = '#ffe680'; c.beginPath(); c.moveTo(-7.5, -5.5); c.lineTo(7.5, -1); c.lineTo(7.5, 0.6); c.lineTo(-7.5, -3.8); c.closePath(); c.fill();
      circ(c, -3, 1.8, 1.6, '#e8b417'); circ(c, 3, 2.6, 1.1, '#e8b417'); circ(c, 1.6, -0.6, 0.9, '#e8b417');
      break;
    case 'pizza':
      circ(c, 0, 0, 7.6, '#d9944a'); circ(c, 0, 0, 6.2, '#e2493b'); circ(c, 0, 0, 5.6, '#ffd65c');
      for (const [px, py] of [[-2.6, -2], [2.4, -2.6], [0.4, 2.6], [-3, 2.2], [3.4, 1.4]]) circ(c, px, py, 1.3, '#c0392b');
      c.fillStyle = '#4caf50'; c.fillRect(-0.6, -0.6, 1.6, 1.2);
      break;
    case 'wool':
      for (const [wx, wy, r] of [[-3.4, 1.2, 4], [3.4, 1.4, 4], [0, -2.6, 4.4], [-4.6, -2.6, 3], [4.6, -2.4, 3]]) circ(c, wx, wy, r + 0.8, '#dcd6c8');
      for (const [wx, wy, r] of [[-3.4, 1.2, 4], [3.4, 1.4, 4], [0, -2.6, 4.4], [-4.6, -2.6, 3], [4.6, -2.4, 3]]) circ(c, wx - 0.4, wy - 0.6, r, '#fffdf7');
      break;
    case 'yarn':     /* ball of yarn */
      circ(c, 0, 0, 6.6, '#e85d9a');
      c.strokeStyle = '#ff9ac4'; c.lineWidth = 1.1;
      for (const a of [-0.6, 0, 0.6]) { c.beginPath(); c.ellipse(0, 0, 6, 2.8, a + 0.6, 0, TAU); c.stroke(); }
      c.strokeStyle = '#e85d9a'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(5, 4); c.quadraticCurveTo(9, 7, 7.5, 2); c.stroke();
      break;
    case 'sweater':
      c.fillStyle = '#8e6bd8'; c.beginPath(); c.moveTo(-3, -6); c.lineTo(3, -6); c.lineTo(8, -3); c.lineTo(7, 1.5); c.lineTo(4.6, 0.6); c.lineTo(4.6, 6.6); c.lineTo(-4.6, 6.6); c.lineTo(-4.6, 0.6); c.lineTo(-7, 1.5); c.lineTo(-8, -3); c.closePath(); c.fill();
      c.fillStyle = '#ffd23f'; c.fillRect(-4.6, 1.2, 9.2, 1.6); c.fillStyle = '#fff'; c.fillRect(-4.6, 3.6, 9.2, 1);
      c.fillStyle = '#6b4fb0'; ell(c, 0, -5.8, 2.6, 1.2);
      break;
    case 'fish':
      ell(c, 0, 0, 6.4, 3.8, '#4a90c2'); ell(c, 0.6, 1, 4.6, 2, '#a7d3f0');
      c.fillStyle = '#4a90c2'; c.beginPath(); c.moveTo(-5.4, 0); c.lineTo(-9, -4); c.lineTo(-9, 4); c.closePath(); c.fill();
      circ(c, 3.6, -0.8, 1.1, '#fff'); circ(c, 3.8, -0.8, 0.6, '#1d2a30');
      break;
    case 'smoked':
      ell(c, 0, 0, 6.6, 3.8, '#c8792f'); c.strokeStyle = '#8f4f18'; c.lineWidth = 1;
      for (const sx of [-2.6, 0, 2.6]) { c.beginPath(); c.moveTo(sx, -3.4); c.lineTo(sx - 1.2, 3.4); c.stroke(); }
      c.fillStyle = '#a85d1f'; c.beginPath(); c.moveTo(-5.6, 0); c.lineTo(-9.2, -4); c.lineTo(-9.2, 4); c.closePath(); c.fill();
      circ(c, 4, -0.8, 0.9, '#2b1a10');
      break;
    case 'canned':   /* tin of fish */
      ell(c, 0, 4.4, 7, 2.6, '#7d8892'); c.fillStyle = '#aeb7bf'; c.fillRect(-7, -2.4, 14, 6.8);
      c.fillStyle = '#2f7fb0'; c.fillRect(-7, -1, 14, 4); ell(c, 0, -2.4, 7, 2.6, '#d5dce2'); ell(c, 0, -2.4, 5, 1.6, '#c2cad1');
      ell(c, 0, 1, 3, 1.3, '#ffd23f'); c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(-2.6, 1); c.lineTo(-4.4, -0.4); c.lineTo(-4.4, 2.4); c.closePath(); c.fill();
      break;
    case 'oil':      /* bottle of sunflower oil */
      c.fillStyle = '#ffd23f'; rr(c, -4.6, -3.6, 9.2, 11.4, 3); c.fill();
      c.fillStyle = 'rgba(255,255,255,.45)'; rr(c, -3.2, -2.2, 1.8, 8, 0.9); c.fill();
      c.fillStyle = '#e8a817'; c.fillRect(-2, -7, 4, 3.6);
      c.fillStyle = '#2f8f5b'; rr(c, -2.6, -8.6, 5.2, 2.4, 1); c.fill();
      c.fillStyle = '#fff'; rr(c, -3.6, 0.6, 7.2, 4, 1); c.fill();
      circ(c, 0, 2.6, 1.4, '#ffb81c');
      break;
    case 'pork':   /* a joint with a bone */
      c.fillStyle = '#f08c9a'; ell(c, 0, 0, 7.5, 5.2, '#f08c9a'); c.fillStyle = '#fbe7ea'; circ(c, 6.2, -3.8, 2.6, '#fbe7ea'); circ(c, 7.4, -2.2, 1.8, '#fbe7ea');
      c.fillStyle = '#c95c6e'; ell(c, -2, 1, 2.2, 1.2, '#c95c6e'); break;
    case 'sausage':   /* a link with two ties */
      rr(c, -8, -3.8, 16, 7.6, 3.8); c.fillStyle = '#b5523f'; c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; rr(c, -6, -2.6, 9, 2, 1); c.fill();
      c.strokeStyle = '#7a3223'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-3, -3.8); c.lineTo(-3, 3.8); c.moveTo(3, -3.8); c.lineTo(3, 3.8); c.stroke(); break;
    case 'hotdog':   /* a bun with a sausage on top */
      c.fillStyle = '#e9b46a'; rr(c, -9, -0.5, 18, 7.5, 3.6); c.fill(); c.fillStyle = '#c98d45'; rr(c, -9, 4, 18, 3, 1.5); c.fill();
      c.fillStyle = '#b5523f'; rr(c, -8, -5, 16, 6.2, 3.1); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; rr(c, -5, -4, 7, 1.6, 0.8); c.fill(); break;
    case 'oat':   /* a stalk of oats */
      c.strokeStyle = '#b8862e'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, 9); c.lineTo(0, -7); c.stroke();
      for (const [dx, dy] of [[-3, -3], [3, -3], [-3.5, 1], [3.5, 1], [-2.6, -7], [2.6, -7]]) { c.fillStyle = '#e8c15a'; ell(c, dx, dy, 2.2, 3.4, '#e8c15a'); }
      break;
    case 'flakes':   /* a box of cereal */
      rr(c, -8, -7, 16, 14, 2.5); c.fillStyle = '#f5e4b8'; c.fill(); c.fillStyle = '#d9473a'; rr(c, -8, -7, 16, 4, 2); c.fill();
      c.fillStyle = '#b8862e'; circ(c, 0, 1.5, 3.4, '#e0a84a'); circ(c, 0, 1.5, 1.4, '#fbe1a0'); break;
    case 'granola':   /* a muesli bar with grains */
      rr(c, -10, -4.4, 20, 8.8, 3); c.fillStyle = '#d8a04a'; c.fill();
      for (const [dx, dy] of [[-5, -1], [-1, 1.4], [3, -1.2], [6, 1.6], [-7, 1.8]]) circ(c, dx, dy, 1.1, '#7a4a1e');
      c.fillStyle = 'rgba(255,255,255,.3)'; rr(c, -8, -3.4, 16, 1.6, 0.8); c.fill(); break;
    case 'honey':
      c.fillStyle = '#f2a516'; rr(c, -6, -4, 12, 11.5, 3.5); c.fill();
      c.fillStyle = 'rgba(255,255,255,.4)'; rr(c, -4.4, -2.4, 2.4, 7.6, 1.2); c.fill();
      c.fillStyle = '#fff3cf'; rr(c, -3.6, 0.8, 7.2, 4, 1); c.fill();
      c.fillStyle = '#8a5a1e'; rr(c, -6.6, -6.8, 13.2, 3.4, 1.7); c.fill();
      circ(c, 5.4, -3.4, 1.2, '#ffc94d');
      break;
    case 'medovik':
      c.fillStyle = '#b8742a'; rr(c, -7.5, 3.6, 15, 3.8, 1.6); c.fill();
      c.fillStyle = '#fff1c9'; rr(c, -7.5, 1.4, 15, 2.4, 1); c.fill();
      c.fillStyle = '#c98a3b'; rr(c, -7.5, -2, 15, 3.6, 1.6); c.fill();
      c.fillStyle = '#fff1c9'; rr(c, -7.5, -4, 15, 2.4, 1); c.fill();
      c.fillStyle = '#a8631f'; rr(c, -7.5, -7, 15, 3.4, 1.6); c.fill();
      circ(c, -3, -7.6, 1.1, '#ffd35e'); circ(c, 2.5, -7.8, 1.1, '#ffd35e');
      break;
    case 'cocoa':
      c.fillStyle = '#4f8a2b'; rr(c, -1.2, -8.8, 2.6, 3.4, 1); c.fill();
      ell(c, 0, 0, 5.8, 7.6, '#e0782a');
      c.strokeStyle = '#a84f12'; c.lineWidth = 1.1; c.beginPath(); c.ellipse(0, 0, 2.4, 7.4, 0, 0, TAU); c.stroke();
      ell(c, -2.6, -2.4, 1.3, 3, 'rgba(255,255,255,.35)');
      break;
    case 'choco':
      c.fillStyle = '#5a2e1a'; rr(c, -7.2, -6, 14.4, 12.4, 2); c.fill();
      c.strokeStyle = '#3a1b0e'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-2.4, -6); c.lineTo(-2.4, 6.4); c.moveTo(2.4, -6); c.lineTo(2.4, 6.4); c.moveTo(-7.2, 0); c.lineTo(7.2, 0); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.18)'; rr(c, -6.4, -5.2, 5.6, 4.4, 1.2); c.fill();
      c.fillStyle = '#e8b923'; c.fillRect(-7.2, 3, 14.4, 3.4);
      break;
    case 'truffle':
      c.fillStyle = '#f2b8d0'; c.beginPath(); c.moveTo(-6, 0.5); c.lineTo(6, 0.5); c.lineTo(4.6, 6.8); c.lineTo(-4.6, 6.8); c.closePath(); c.fill();
      c.strokeStyle = '#d98aa9'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-2, 0.8); c.lineTo(-1.6, 6.6); c.moveTo(2, 0.8); c.lineTo(1.6, 6.6); c.stroke();
      circ(c, 0, -2.4, 6.4, '#4a2415'); circ(c, -2, -4.6, 1.8, 'rgba(255,255,255,.28)');
      circ(c, 2.8, -4.4, 0.8, '#e8b923'); circ(c, 3.4, -1, 0.8, '#e8b923'); circ(c, -3.6, -0.4, 0.8, '#e8b923');
      break;
    case 'coin':
      circ(c, 0, 0, 6.2, '#ffc83d'); c.strokeStyle = '#d98f0a'; c.lineWidth = 1.6; c.stroke(); circ(c, -1.6, -1.6, 1.6, 'rgba(255,255,255,.8)');
      break;
    default: circ(c, 0, 0, 5, '#fff');
  }
  c.restore();
}

/* ---------- crops ---------- */
/* ---------- animals (drawn in place of crops on animal districts) ---------- */
const ANIMAL_OF = { egg: 'hen', milk: 'cow', wool: 'sheep', fish: 'fish', pork: 'pig', oat: 'horse' };
function drawHen(c, g, t, ph, a) {
  const brown = (ph * 7) % 1 > 0.55, body = brown ? '#c9773a' : '#fdfaf2', wing = brown ? '#a85d27' : '#e9e2d2';
  const gz = a ? a.gz : 0, mv = !!(a && a.moving), wk = a ? a.wk : 0;
  const peck = Math.max(Math.pow(Math.max(0, Math.sin(t * 1.7 + ph * 3)), 8), gz * Math.max(0, Math.sin(t * 9 + ph)));
  const bob = Math.sin(t * 3 + ph) * 0.5, flap = mv ? Math.sin(wk * 4) * 2.5 : 0, f = a ? a.face : (Math.sin(ph * 13) > 0 ? 1 : -1);
  ell(c, 0, 2, 15, 5.5, '#b8873e'); ell(c, 0, 1, 12, 3.8, '#e2bb6a');
  c.strokeStyle = '#c99a4a'; c.lineWidth = 1; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(k * 5 - 3, 2); c.lineTo(k * 5 + 3, 0); c.stroke(); }
  if (g >= 1) { ell(c, -10.5, -1, 3.3, 4.2, '#fff7ea'); ell(c, -11.3, -2.3, 1, 1.4, 'rgba(255,255,255,.9)'); ell(c, 10.5, 0, 3, 3.9, brown ? '#f3e2c4' : '#efd7b2'); }
  const lie = a ? a.lie : 0, scr = a ? a.scr : 0;
  c.save(); c.scale(f, 1); c.translate(0, lie * 3);
  if (lie < 0.8) {   /* thin legs; one kicks back while scratching */
    c.strokeStyle = '#e0952a'; c.lineWidth = 1.3; c.beginPath();
    const kick = Math.sin(scr * Math.PI) * 5, lh = 4 * (1 - lie);
    c.moveTo(-2, -2); c.lineTo(-2 - kick, -2 + lh); c.moveTo(2, -2); c.lineTo(2 + (mv ? Math.sin(wk * 2) * 1.5 : 0), -2 + lh); c.stroke();
  }
  c.fillStyle = wing; c.beginPath(); c.moveTo(-8, -9 + bob); c.lineTo(-14, -18 + bob + flap); c.lineTo(-11, -7 + bob); c.closePath(); c.fill();
  ell(c, 0, -7 + bob, 10, 7.6, body);
  ell(c, -1, -6.5 + bob, 5.8, 4, wing);
  const hx = 7 + peck * 2 + (a ? a.look : 0) * 1.5, hy = -14 + bob + peck * 7;
  circ(c, hx, hy, 4.6, body);
  circ(c, hx - 1, hy - 5, 1.8, '#e2342b'); circ(c, hx + 1.4, hy - 5.3, 1.6, '#e2342b');
  c.fillStyle = '#f2a516'; c.beginPath(); c.moveTo(hx + 4, hy - 1); c.lineTo(hx + 8, hy + 0.5); c.lineTo(hx + 4, hy + 1.6); c.closePath(); c.fill();
  circ(c, hx + 4.2, hy + 3, 1.3, '#e2342b'); circ(c, hx + 1.6, hy - 1.2, 0.9, '#2b2420');
  c.restore();
}
function drawCow(c, g, t, ph, a) {
  const f = a ? a.face : (Math.sin(ph * 11) > 0 ? 1 : -1), graze = a ? a.gz : Math.max(0, Math.sin(t * 0.6 + ph * 4)), tail = Math.sin(t * 2.2 + ph) * 3;
  const sw = a && a.moving ? Math.sin(a.wk) : 0;   /* walk cycle: legs swing, opposite pairs together */
  if (g >= 1) {   /* milk can beside the cow */
    c.fillStyle = '#aeb7bf'; rr(c, -f * 15 - 4, -9, 8, 11, 2); c.fill(); c.fillStyle = '#d5dce2'; rr(c, -f * 15 - 4, -9, 3, 11, 1.5); c.fill();
    ell(c, -f * 15, -9.5, 4, 1.6, '#fff'); c.fillStyle = '#8a949d'; c.fillRect(-f * 15 - 2.5, -13, 5, 2.4);
  }
  const lie = a ? a.lie : 0, look = a ? a.look : 0;
  c.save(); c.scale(f * 0.92, 0.92);
  ell(c, 0, 1, 15 + lie * 3, 3.6, 'rgba(0,0,0,.14)');
  c.translate(0, lie * 5);   /* lying down: the body sinks and the legs fold under */
  c.fillStyle = '#4a3f3a';
  if (lie < 0.9) for (const [lx, s] of [[-9, 1], [-5, -1], [5, -1], [9, 1]]) c.fillRect(lx - 1.4, -6 + sw * s * 0.9, 2.8, 7 * (1 - lie));
  c.strokeStyle = '#4a3f3a'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-13, -12); c.quadraticCurveTo(-16, -6, -15 + tail * 0.3, -2); c.stroke(); circ(c, -15 + tail * 0.3, -2, 1.5, '#4a3f3a');
  ell(c, 0, -11, 14, 7.6, '#fbfaf7');
  c.save(); c.beginPath(); c.ellipse(0, -11, 14, 7.6, 0, 0, TAU); c.clip();
  ell(c, -6, -14, 4.6, 3.6, '#2f2a28'); ell(c, 4, -8, 3.8, 3, '#2f2a28'); ell(c, 9, -15, 2.6, 2.2, '#2f2a28');
  c.restore();
  ell(c, 2, -4.6, 3, 1.8, '#f4a6b6');
  const hy = -14 + graze * 8 - look * 1.2;
  c.translate(look * 1.5, 0);
  c.fillStyle = '#fbfaf7'; rr(c, 10, hy - 5, 9, 10, 4); c.fill();
  ell(c, 18, hy + 3.5, 4.2, 3.2, '#f4a6b6'); circ(c, 17, hy + 3.3, 0.7, '#a85a6a'); circ(c, 19.6, hy + 3.3, 0.7, '#a85a6a');
  circ(c, 15, hy - 0.8, 1, '#2b2420');
  ell(c, 9.4, hy - 4, 2.6, 1.4, '#2f2a28'); c.fillStyle = '#e8dcc0'; c.fillRect(13, hy - 8, 1.6, 3.4); c.fillRect(17, hy - 8, 1.6, 3.4);
  c.restore();
}
function drawSheep(c, g, t, ph, a) {
  const f = a ? a.face : (Math.sin(ph * 9) > 0 ? 1 : -1), fl = 0.62 + 0.38 * g, bob = Math.sin(t * 2 + ph) * 0.5 + (a && a.moving ? Math.abs(Math.sin(a.wk)) * 1.3 : 0), wc = g >= 1 ? '#ffffff' : '#efebe2', ws = g >= 1 ? '#e7e3f0' : '#dcd6c8';
  const lie = a ? a.lie : 0, sw = a && a.moving ? Math.sin(a.wk) : 0;
  c.save(); c.scale(f, 1);
  ell(c, 0, 1, 12 + lie * 2, 3.2, 'rgba(0,0,0,.13)');
  c.translate(0, lie * 4);
  c.fillStyle = '#3d3838'; if (lie < 0.9) for (const [lx, s2] of [[-6, 1], [-3, -1], [3, -1], [6, 1]]) c.fillRect(lx - 1.2, -5 + sw * s2 * 0.7, 2.4, 6 * (1 - lie));
  const puffs = [[-8, -9], [-4, -14], [2, -15], [7, -11], [5, -6], [-2, -5], [-8, -5], [0, -10]];
  for (const [px, py] of puffs) circ(c, px * fl, py * fl - 1 + bob, 5.4 * fl, ws);
  for (const [px, py] of puffs) circ(c, px * fl - 0.6, py * fl - 2 + bob, 4.6 * fl, wc);
  const hx = 10 * fl + 2 + (a ? a.look : 0) * 1.2, hy = -11 * fl + bob + (a ? a.gz : 0) * 4;
  ell(c, hx, hy, 4, 4.8, '#3d3838'); ell(c, hx - 3.4, hy - 2.6, 2.6, 1.4, '#3d3838');
  circ(c, hx + 1.4, hy - 1, 0.9, '#fff'); circ(c, hx - 1.4, hy - 4.6, 2.6 * fl, wc);
  c.restore();
}
function drawFish(c, g, t, ph, a) {   /* the fish swims where its animal state puts it: only the body and tail move here */
  const dir = a ? a.face : (Math.sin(ph * 5) > 0 ? 1 : -1), sway = Math.sin(t * 7 + ph) * 1.2;
  const rp = (t * 0.5 + ph) % 1;
  c.strokeStyle = 'rgba(255,255,255,' + (0.35 * (1 - rp)) + ')'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(0, -6, 4 + rp * 12, (4 + rp * 12) * 0.4, 0, 0, TAU); c.stroke();
  const col = (ph * 5) % 1 > 0.5 ? '#ff8a3d' : '#f2c230';
  c.save(); c.globalAlpha = 0.55; c.translate(0, -6);
  if (a) { c.scale(1, 0.7); c.rotate(a.h + sway * 0.06); } else { c.scale(dir, 1); c.rotate(sway * 0.04); }   /* swims along its heading, seen from above */
  ell(c, 0, 0, 6, 2.8, col); c.fillStyle = col; c.beginPath(); c.moveTo(-5, 0); c.lineTo(-9.5, -3 + sway * 0.6); c.lineTo(-9.5, 3 + sway * 0.6); c.closePath(); c.fill();
  c.restore();
  if (g >= 1) {   /* ready: a fish leaps out of the water now and then */
    const j = (t * 0.55 + ph * 0.37) % 1;
    if (j < 0.4) {
      const q = j / 0.4, jx = -8 + q * 16, jy = -6 - Math.sin(q * Math.PI) * 16;
      c.save(); c.translate(jx, jy); c.rotate((q - 0.5) * 2.2);
      ell(c, 0, 0, 6.5, 3.1, col); c.fillStyle = col; c.beginPath(); c.moveTo(-5.5, 0); c.lineTo(-10, -3.4); c.lineTo(-10, 3.4); c.closePath(); c.fill();
      circ(c, 3.6, -0.8, 0.9, '#1d2a30'); c.restore();
      if (q < 0.15 || q > 0.85) for (let k = 0; k < 4; k++) circ(c, (q < 0.5 ? -8 : 8) + (k - 1.5) * 2.4, -7 - Math.abs(k - 1.5) * 1.6, 1.1, 'rgba(255,255,255,.85)');
    } else ell(c, 0, -6, 2.2, 1, 'rgba(255,255,255,.6)');
  }
}
function drawPig(c, g, t, ph, a) {
  const f = a ? a.face : (Math.sin(ph * 9) > 0 ? 1 : -1), gz = a ? a.gz : 0, wk = a ? a.wk : 0, mv = !!(a && a.moving);
  const col = (ph * 3) % 1 > 0.5 ? '#f2a7b5' : '#e8939f', dark = '#c96f7c', sw = mv ? Math.sin(wk) * 1.1 : 0, wig = Math.sin(t * 4 + ph) * 0.7;
  const hy = -9 + gz * 4;   /* the head goes down to root in the mud */
  const lie = a ? a.lie : 0, mud = a ? a.mud : 0;
  c.save(); c.scale(f, 1);
  ell(c, 0, 1, 14 + lie * 2, 3.4, 'rgba(0,0,0,.14)');
  c.translate(0, lie * 4);
  if (lie > 0.5 && gz > 0.5) c.rotate(Math.sin(t * 1.6 + ph) * 0.18 * lie);   /* rolls in the mud */
  c.fillStyle = dark; if (lie < 0.9) for (const [lx, s2] of [[-8, 1], [-4, -1], [4, -1], [8, 1]]) c.fillRect(lx - 1.5, -5 + sw * s2 * 0.8, 3, 5 * (1 - lie));
  c.strokeStyle = '#d6808f'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-12, -9); c.quadraticCurveTo(-17, -12, -15 + wig, -7); c.stroke();
  ell(c, 0, -8, 13, 8, col); ell(c, 0, -5, 9, 3.2, 'rgba(255,255,255,.18)');
  if (mud > 0.05) {   /* mud patches that dry off over time */
    c.globalAlpha = mud * 0.85;
    ell(c, -5, -4, 7, 3.6, '#6b4a2c'); ell(c, 5, -7, 4, 3, '#6b4a2c'); ell(c, -2, -11, 3, 2, '#7a5634');
    c.globalAlpha = 1;
  }
  c.fillStyle = '#d97f8e'; c.beginPath(); c.moveTo(8, hy - 4); c.lineTo(6, hy - 10); c.lineTo(13, hy - 5); c.closePath(); c.fill();
  ell(c, 11, hy, 6.4, 5.6, col);
  ell(c, 17, hy + 1.2, 3, 2.6, '#f4b9c3'); circ(c, 16.4, hy + 1, 0.6, '#b0606e'); circ(c, 17.8, hy + 1, 0.6, '#b0606e');
  circ(c, 12.6, hy - 1.5, 1, '#2b2420');
  c.restore();
}
function drawHorse(c, g, t, ph, a) {
  const f = a ? a.face : (Math.sin(ph * 7) > 0 ? 1 : -1), gz = a ? a.gz : 0, wk = a ? a.wk : 0, mv = !!(a && a.moving);
  const body = ['#8b5a2b', '#5b3a1e', '#b9895a'][Math.floor((((ph % TAU) + TAU) % TAU) / TAU * 3) % 3], dark = '#3b2716';
  const lie = a ? a.lie : 0, toss = a ? Math.sin((a.toss || 0) * Math.PI) : 0, fast = a ? Math.min(1, a.s / 40) : 0;
  const sw = mv ? Math.sin(wk) * (2.2 + fast * 2.6) : 0, tail = Math.sin(t * 2 + ph) * 1.5 + fast * 3;   /* trotting: longer strides, tail streams out */
  const hx = 13 + (a ? a.look : 0) * 1.5, hy = -24 + gz * 9 - toss * 6 + fast * 2;   /* grazing lowers the head; a toss flicks it up */
  c.save(); c.scale(f, 1);
  ell(c, 0, 1, 17 + lie * 3, 3.8, 'rgba(0,0,0,.14)');
  c.translate(0, lie * 7 - (mv ? Math.abs(Math.sin(wk)) * fast * 2 : 0));
  c.fillStyle = dark; if (lie < 0.9) for (const [lx, s2] of [[-10, 1], [-5, -1], [6, -1], [11, 1]]) c.fillRect(lx - 1.4 + sw * s2 * 0.5, -8 + sw * s2 * 0.4, 2.8, 9 * (1 - lie));
  c.strokeStyle = dark; c.lineWidth = 2; c.beginPath(); c.moveTo(-14, -15); c.quadraticCurveTo(-21 - fast * 3, -9 + tail * 0.6 - fast * 4, -18 - fast * 5, -1 - fast * 6); c.stroke();
  ell(c, 0, -13, 15, 8, body);
  c.strokeStyle = body; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(8, -18); c.lineTo(hx, hy + 2); c.stroke();
  c.strokeStyle = dark; c.lineWidth = 2.4; c.beginPath(); c.moveTo(9, -20); c.quadraticCurveTo((9 + hx) / 2 - 2 - toss * 3, (hy - 20) / 2 - 3 - toss * 2, hx - 2, hy - 4); c.stroke();   /* mane */
  ell(c, hx + 1, hy, 3.8, 6.2, body); ell(c, hx + 3.4, hy + 5.5, 2.8, 2.6, body);
  c.fillStyle = dark; c.beginPath(); c.moveTo(hx - 2, hy - 6); c.lineTo(hx - 3, hy - 9); c.lineTo(hx + 1, hy - 6.4); c.closePath(); c.fill();
  circ(c, hx + 1.4, hy - 2, 0.9, '#1d1714');
  c.restore();
}
function drawAnimal(c, kind, g, t, ph, a) {
  const lift = a && a.moving && kind !== 'fish' ? Math.abs(Math.sin(a.wk)) * (kind === 'egg' ? 2.2 : 0.6) : 0;   /* a little hop on each step; hens really hop */
  if (a && a.st === 'rest' && a.lie > 0.85) {   /* dozing */
    const k = (t * 0.6 + ph) % 1, zx = 6 + k * 6, zy = -24 - k * 12, zs = 2.5 + k * 1.5;   /* a 'z' drawn as three strokes: cheaper than text */
    c.save(); c.globalAlpha = 1 - k; c.strokeStyle = '#fff'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(zx - zs, zy - zs); c.lineTo(zx + zs, zy - zs); c.lineTo(zx - zs, zy + zs); c.lineTo(zx + zs, zy + zs); c.stroke(); c.restore();
  }
  c.save(); c.translate(0, -lift);
  if (kind === 'egg') drawHen(c, g, t, ph, a);
  else if (kind === 'milk') drawCow(c, g, t, ph, a);
  else if (kind === 'wool') drawSheep(c, g, t, ph, a);
  else if (kind === 'pork') drawPig(c, g, t, ph, a);
  else if (kind === 'oat') drawHorse(c, g, t, ph, a);
  else drawFish(c, g, t, ph, a);
  c.restore();
}
/* pen or pond under the animals (baked once, like crop beds) */
function paintPen(c, f, pad) {
  const an = f.c.animal, w = f.x1 - f.x0, h = f.y1 - f.y0;
  c.fillStyle = 'rgba(40,70,20,.28)'; rr(c, f.x0 - pad + 4, f.y0 - pad + 7, w + pad * 2, h + pad * 2, 14); c.fill();
  if (an === 'fish') {
    c.fillStyle = '#8d969e'; rr(c, f.x0 - pad, f.y0 - pad, w + pad * 2, h + pad * 2, 26); c.fill();
    for (let k = 0; k < 60; k++) { const a = k / 60 * TAU, rx = w / 2 + pad - 3, ry = h / 2 + pad - 3; circ(c, f.cx + Math.cos(a) * rx * 1.02, f.cy + Math.sin(a) * ry * 1.02, 5 + hash2(k, 1, 3) * 3, k % 2 ? '#a7b0b8' : '#9aa3ab'); }
    const gw = c.createLinearGradient(0, f.y0, 0, f.y1); gw.addColorStop(0, '#5ab4ee'); gw.addColorStop(1, '#2f86cf');
    c.fillStyle = gw; rr(c, f.x0 - pad + 6, f.y0 - pad + 6, w + pad * 2 - 12, h + pad * 2 - 12, 22); c.fill();
    c.fillStyle = 'rgba(255,255,255,.14)'; for (let k = 0; k < 14; k++) rr(c, f.x0 + hash2(k, 5, 1) * (w - 40), f.y0 + hash2(k, 6, 2) * h, 26 + hash2(k, 7, 3) * 20, 2.4, 1.2), c.fill();
    for (const tl of f.tiles) if (!tl.active) { ell(c, tl.hx + 4, tl.hy + 4, 7, 4.6, '#3f9a45'); ell(c, tl.hx + 3, tl.hy + 3, 6, 3.6, '#5bbd5e'); }
    c.strokeStyle = '#3d8a3a'; c.lineWidth = 2; c.lineCap = 'round';
    for (let k = 0; k < 10; k++) { const x = f.x0 + hash2(k, 9, 4) * w, y = f.y1 + pad - 6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 2, y - 16 - hash2(k, 8, 5) * 8); c.stroke(); }
    return;
  }
  const hen = an === 'hen', pig = an === 'pig';
  c.fillStyle = hen ? '#b89058' : pig ? '#8a6a4a' : '#5f9a3c'; rr(c, f.x0 - pad, f.y0 - pad, w + pad * 2, h + pad * 2, 14); c.fill();
  c.fillStyle = hen ? '#d9b779' : pig ? '#a98560' : '#86c75a'; rr(c, f.x0 - pad + 3, f.y0 - pad + 2, w + pad * 2 - 6, h + pad * 2 - 7, 12); c.fill();
  for (let k = 0; k < 140; k++) {   /* straw bits or grass tufts */
    const x = f.x0 - pad + 8 + hash2(k, 11, 7) * (w + pad * 2 - 16), y = f.y0 - pad + 8 + hash2(k, 12, 8) * (h + pad * 2 - 18);
    c.strokeStyle = hen ? (k % 2 ? 'rgba(255,236,170,.75)' : 'rgba(150,110,50,.45)') : (k % 2 ? 'rgba(60,120,40,.5)' : 'rgba(200,240,150,.55)');
    c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (hen ? 6 : 1.5), y - (hen ? 1.5 : 5)); c.stroke();
  }
  for (const tl of f.tiles) if (!tl.active) { c.fillStyle = hen ? 'rgba(110,80,40,.25)' : 'rgba(40,90,30,.28)'; rr(c, tl.hx - TILE / 2 + 4, tl.hy - TILE / 2 + 4, TILE - 8, TILE - 8, 8); c.fill(); }
  const vg = c.createRadialGradient(f.cx, f.cy, Math.min(w, h) * 0.35, f.cx, f.cy, Math.max(w, h) * 0.62);   /* soft shade toward the fence: depth without extra draw calls */
  vg.addColorStop(0, 'rgba(40,30,10,0)'); vg.addColorStop(1, hen ? 'rgba(60,35,10,.26)' : 'rgba(20,50,10,.22)');
  c.fillStyle = vg; rr(c, f.x0 - pad, f.y0 - pad, w + pad * 2, h + pad * 2, 14); c.fill();
  if (pig) for (const m of mudPools(f)) {   /* mud pools (05_physics.js knows where they are) */
    const x = m.x, y = m.y, mr = m.rx;
    ell(c, x + 2, y + 3, mr + 3, mr * 0.55 + 2, 'rgba(60,40,20,.3)'); ell(c, x, y, mr, mr * 0.55, '#5c4128'); ell(c, x - 3, y - 2, mr * 0.6, mr * 0.28, 'rgba(120,90,60,.6)');
  }
  if (an === 'cow' || an === 'sheep' || an === 'horse') {   /* a water trough in the pen */
    const tx = f.ent === 'e' ? f.x0 + 10 : f.x1 - 50, ty = f.y0 - 4;
    c.fillStyle = '#7a4d22'; rr(c, tx, ty, 40, 10, 3); c.fill(); c.fillStyle = '#6fc3f0'; rr(c, tx + 3, ty + 2, 34, 4, 2); c.fill();
  }
  if (GFX.fence) drawFence(c, f, pad + 5);
}

/* ---------- animal-district workshops ---------- */
function drawBarn(c, p) {
  const x = p.x, by = p.y + p.h / 2, t = T.t, col = p.c.barn || '#c9433a';
  shadow(c, x, by - 1, 62, 14);
  c.fillStyle = col; rr(c, x - 44, by - 60, 88, 60, 3); c.fill();
  c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 1; for (let k = -36; k <= 36; k += 9) { c.beginPath(); c.moveTo(x + k, by - 58); c.lineTo(x + k, by - 2); c.stroke(); }
  c.fillStyle = 'rgba(0,0,0,.13)'; c.fillRect(x + 22, by - 60, 22, 60);
  c.fillStyle = '#5a3324'; c.beginPath(); c.moveTo(x - 50, by - 56); c.lineTo(x - 40, by - 84); c.lineTo(x, by - 102); c.lineTo(x + 40, by - 84); c.lineTo(x + 50, by - 56); c.closePath(); c.fill();
  c.fillStyle = '#7a4632'; c.beginPath(); c.moveTo(x - 50, by - 56); c.lineTo(x - 40, by - 84); c.lineTo(x, by - 102); c.lineTo(x, by - 56); c.closePath(); c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x - 46, by - 57); c.lineTo(x - 37, by - 82); c.lineTo(x, by - 99); c.lineTo(x + 37, by - 82); c.lineTo(x + 46, by - 57); c.stroke();
  c.fillStyle = '#fff'; rr(c, x - 18, by - 40, 36, 40, 2); c.fill();
  c.fillStyle = col; c.fillRect(x - 15, by - 37, 14.5, 37); c.fillRect(x + 0.5, by - 37, 14.5, 37);
  c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 15, by - 37); c.lineTo(x - 0.5, by); c.moveTo(x - 0.5, by - 37); c.lineTo(x - 15, by); c.moveTo(x + 0.5, by - 37); c.lineTo(x + 15, by); c.moveTo(x + 15, by - 37); c.lineTo(x + 0.5, by); c.stroke();
  c.fillStyle = '#fff'; rr(c, x - 9, by - 82, 18, 15, 2); c.fill(); c.fillStyle = '#e8c35a'; rr(c, x - 7, by - 80, 14, 11, 1); c.fill();
  if (p.c.id === 'sheep') {   /* spinning wheel by the wall */
    const wx = x + 54, wy = by - 20;
    c.strokeStyle = '#8a5a2b'; c.lineWidth = 2.4; circ(c, wx, wy, 13); c.stroke();
    c.save(); c.translate(wx, wy); c.rotate(p.working ? t * 4 : 0); c.lineWidth = 1.4;
    for (let k = 0; k < 6; k++) { c.rotate(TAU / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(13, 0); c.stroke(); }
    c.restore(); circ(c, wx, wy, 2.4, '#8a5a2b'); c.fillStyle = '#8a5a2b'; c.fillRect(wx - 1.5, wy, 3, 20);
    circ(c, wx - 16, by - 8, 6, '#e85d9a'); circ(c, wx - 17.5, by - 9.5, 2, 'rgba(255,255,255,.4)');
  } else {   /* cheese wheels stacked by the wall */
    for (const [cx2, cy2] of [[x + 52, by - 6], [x + 62, by - 6], [x + 57, by - 15]]) { ell(c, cx2, cy2, 6.4, 4.6, '#e8a817'); ell(c, cx2, cy2 - 1.4, 5.4, 3.2, '#ffd23f'); }
  }
  if (p.working) for (let k = 0; k < 3; k++) { const q = (t * 0.8 + k / 3) % 1; c.fillStyle = 'rgba(255,255,255,' + (0.7 * (1 - q)) + ')'; star(c, x - 30 + k * 30, by - 64 - q * 26, 2.4, t); c.fill(); }
}
function drawSmokehouse(c, p) {
  const x = p.x, by = p.y + p.h / 2, t = T.t;
  shadow(c, x, by - 1, 62, 14);
  c.fillStyle = '#8a5a35'; rr(c, x - 42, by - 54, 84, 54, 3); c.fill();
  c.strokeStyle = 'rgba(60,30,15,.35)'; c.lineWidth = 1.2; for (let k = -46; k <= -6; k += 8) { c.beginPath(); c.moveTo(x - 42, by + k); c.lineTo(x + 42, by + k); c.stroke(); }
  c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(x + 20, by - 54, 22, 54);
  c.fillStyle = '#4a4f57'; c.beginPath(); c.moveTo(x - 50, by - 52); c.lineTo(x, by - 86); c.lineTo(x + 50, by - 52); c.closePath(); c.fill();
  c.fillStyle = '#5e646d'; c.beginPath(); c.moveTo(x - 50, by - 52); c.lineTo(x, by - 86); c.lineTo(x, by - 52); c.closePath(); c.fill();
  c.fillStyle = '#7d7069'; c.fillRect(x + 18, by - 96, 14, 30); c.fillStyle = '#5a4e48'; c.fillRect(x + 16, by - 100, 18, 6);
  c.fillStyle = '#3b2416'; rr(c, x - 12, by - 34, 24, 34, 3); c.fill(); circ(c, x + 7, by - 17, 1.6, '#e8c35a');
  for (let k = 0; k < 4; k++) {   /* fish hanging under the eave */
    const fx = x - 36 + k * 8 + (k > 1 ? 50 : 0), sw = Math.sin(t * 2 + k) * 0.15;
    c.save(); c.translate(fx, by - 52); c.rotate(sw); c.strokeStyle = '#3b2416'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 5); c.stroke();
    ell(c, 0, 11, 2.6, 6, '#c8792f'); c.fillStyle = '#a85d1f'; c.beginPath(); c.moveTo(0, 16); c.lineTo(-2.6, 20); c.lineTo(2.6, 20); c.closePath(); c.fill(); c.restore();
  }
  for (let k = 0; k < 4; k++) {   /* smoke */
    const q = (t * (p.working ? 0.5 : 0.25) + k / 4) % 1;
    circ(c, x + 25 + Math.sin(q * 6 + k) * 6 + q * 10, by - 102 - q * 46, 5 + q * 9, 'rgba(225,225,225,' + ((p.working ? 0.6 : 0.3) * (1 - q)) + ')');
  }
}

function drawCrop(c, kind, x, y, g, t, ph, pop, shake, an) {
  const sc = pop > 0 ? easeBack(1 - pop) : 1;
  if (sc <= 0.02) return;
  const sw = Math.sin(t * 2.4 + ph) * (0.5 + 1.5 * g) + (shake > 0 ? Math.sin(shake * 70) * 3 : 0);
  c.save(); c.translate(x, y + 7); c.scale(sc, sc);
  if (ANIMAL_OF[kind]) {
    if (shake > 0) c.translate(Math.sin(shake * 70) * 2, 0);
    drawAnimal(c, kind, g, t, ph, an);
    if (g >= 1 && Math.sin(t * 3 + ph * 5) > 0.94) { c.fillStyle = 'rgba(255,255,255,.95)'; star(c, 8 + Math.sin(ph) * 5, -22, 3.6, t * 2); c.fill(); }
    c.restore(); return;
  }
  if (shake > 0) { const k = shake / 0.25, sq = Math.sin((1 - k) * 22) * k * 0.32; c.scale(1 - sq * 0.5, 1 + sq); }   /* the cut stump springs back */
  if (g < 0.12) {
    circ(c, -5, -1, 2.1, '#6dc24b'); circ(c, 0, -2, 2.4, '#7ad352'); circ(c, 5, -1, 2.1, '#6dc24b');
  } else if (kind === 'wheat') {
    const h = 7 + 17 * g, ripe = g >= 1;
    c.lineCap = 'round'; c.lineWidth = 2.6;
    const sc2 = ripe ? '#d9a521' : 'hsl(' + Math.round(100 - g * 48) + ',60%,45%)';
    const ec = ripe ? '#ffd23f' : 'hsl(' + Math.round(86 - g * 34) + ',68%,54%)';
    for (let k = -1; k <= 1; k++) {
      const bx = k * 8, tx = bx + sw * (0.7 + Math.abs(k) * 0.25), hh = h - Math.abs(k) * 2;
      c.strokeStyle = sc2; c.beginPath(); c.moveTo(bx, 0); c.quadraticCurveTo(bx, -hh * 0.55, tx, -hh); c.stroke();
      c.fillStyle = ec; c.beginPath(); c.ellipse(tx, -hh - 2, 2.9, 5.6 * (0.5 + 0.5 * g), sw * 0.04, 0, TAU); c.fill();
    }
  } else if (kind === 'berry') {
    const s = 0.55 + 0.45 * g, ripe = g >= 1;
    ell(c, 0, -5 * s, 14 * s, 9 * s, '#3a9a46'); ell(c, -3 * s, -8 * s, 9 * s, 6 * s, '#52bc5e');
    const n = Math.floor(g * 6) + (ripe ? 0 : 0), bx = [-7, 0, 6, -3, 4, -9], by = [-5, -9, -4, -1, -1, -2];
    for (let i = 0; i < Math.min(n, 6); i++) {
      const bc = ripe ? '#e63950' : g > 0.6 ? '#ff9aa6' : '#dff0a8';
      circ(c, bx[i] * s + sw * 0.2, by[i] * s, 3.4 * s, bc);
      if (ripe) circ(c, bx[i] * s - 1, by[i] * s - 1, 1, 'rgba(255,255,255,.8)');
    }
  } else if (kind === 'flower') {
    const s = 0.5 + 0.5 * g, ripe = g >= 1, cols = ['#ff6fa5', '#a56cf0', '#ffd23f', '#ff8a3d'];
    const fx = [-7, 1, 7, -2], fy = [-10, -15, -9, -6];
    c.strokeStyle = '#3a9a46'; c.lineWidth = 1.8; c.lineCap = 'round';
    for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(fx[k] * 0.5, 0); c.lineTo(fx[k] * s + sw * 0.4, fy[k] * s); c.stroke(); }
    ell(c, -5 * s, -3 * s, 4 * s, 2 * s, '#4cad52'); ell(c, 5 * s, -4 * s, 4 * s, 2 * s, '#3f9a45');
    for (let k = 0; k < 4; k++) {
      const hx = fx[k] * s + sw * 0.4, hy = fy[k] * s;
      if (g < 0.45) { circ(c, hx, hy, 2.2 * s, '#7ccf5a'); continue; }
      const pr = (ripe ? 3.4 : 2.4) * s, col = ripe ? cols[(k + Math.round(ph * 3)) % 4] : '#f4c9d8';
      for (let q = 0; q < 5; q++) { const a = q * TAU / 5 + k; circ(c, hx + Math.cos(a) * pr * 0.75, hy + Math.sin(a) * pr * 0.75, pr * 0.62, col); }
      circ(c, hx, hy, pr * 0.45, '#fff3b0');
    }
  } else if (kind === 'sunflower') {
    const s = 0.5 + 0.5 * g, ripe = g >= 1, hx = sw * 0.5, hy = -22 * s;
    c.strokeStyle = '#3a9a46'; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(sw * 0.1, -11 * s, hx, hy); c.stroke();
    ell(c, -7 * s, -8 * s, 7 * s, 3.2 * s, '#3f9a45'); ell(c, 7 * s, -12 * s, 7 * s, 3.2 * s, '#4cad52');
    if (g < 0.4) circ(c, hx, hy, 4 * s, '#6fbf4a');
    else {
      const pc = ripe ? '#ffc928' : '#d5dc62', pr = 9 * s;
      for (let k = 0; k < 11; k++) { const a = k * TAU / 11; c.save(); c.translate(hx + Math.cos(a) * pr * 0.62, hy + Math.sin(a) * pr * 0.62); c.rotate(a); ell(c, 0, 0, 5 * s, 2.4 * s, pc); c.restore(); }
      circ(c, hx, hy, 5.2 * s, ripe ? '#5a3418' : '#6f8f2a');
      if (ripe) { circ(c, hx - 1.6, hy - 1.4, 0.9, '#8a5a2b'); circ(c, hx + 1.8, hy + 1, 0.9, '#8a5a2b'); circ(c, hx, hy + 2.4, 0.8, '#8a5a2b'); }
    }
  } else if (kind === 'cocoa') {
    const s = 0.5 + 0.5 * g, ripe = g >= 1;
    c.strokeStyle = '#6b4325'; c.lineWidth = 4.2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, 0); c.lineTo(sw * 0.2, -17 * s); c.stroke();
    ell(c, -8 * s, -17 * s, 9 * s, 4.6 * s, '#2f8f4a'); ell(c, 9 * s, -19 * s, 9 * s, 4.6 * s, '#3da557');
    const pods = [[-5, -7], [6, -9], [-1, -14]];
    for (let i = 0; i < pods.length; i++) {
      if (g < 0.3 + i * 0.2) continue;
      const pc = ripe ? '#e0782a' : g > 0.6 ? '#c9a232' : '#8cc152';
      c.save(); c.translate(pods[i][0] * s + sw * 0.1, pods[i][1] * s); c.rotate(i === 1 ? -0.2 : 0.2);
      ell(c, 0, 0, 4.6 * s, 7 * s, pc);
      c.strokeStyle = ripe ? '#a84f12' : 'rgba(40,90,30,.45)'; c.lineWidth = 1; c.beginPath(); c.ellipse(0, 0, 1.8 * s, 6.8 * s, 0, 0, TAU); c.stroke();
      c.restore();
    }
  } else {
    const s = 0.45 + 0.55 * g, ripe = g >= 1;
    ell(c, -10 * s, -3, 8 * s, 4.5 * s, '#3f9a45'); ell(c, 10 * s, -3, 8 * s, 4.5 * s, '#3f9a45');
    const col = ripe ? '#f58a1f' : g > 0.6 ? '#d9a032' : '#8cc152';
    ell(c, 0, -7 * s, 12 * s, 9.5 * s, col);
    c.strokeStyle = ripe ? '#d96a0c' : 'rgba(40,90,30,.5)'; c.lineWidth = 1.3;
    c.beginPath(); c.ellipse(0, -7 * s, 5 * s, 9.2 * s, 0, 0, TAU); c.stroke();
    c.fillStyle = '#4f8a2b'; rr(c, -1.5, -19 * s, 3.2, 5 * s, 1.2); c.fill();
  }
  if (g >= 1 && Math.sin(t * 3 + ph * 5) > 0.94) { c.fillStyle = 'rgba(255,255,255,.95)'; star(c, 6 + Math.sin(ph) * 6, -16, 3.6, t * 2); c.fill(); }
  c.restore();
}

function drawFence(c, f, pad) {   /* posts and two rails around the field, open toward its path */
  const x0 = f.x0 - pad, y0 = f.y0 - pad, x1 = f.x1 + pad, y1 = f.y1 + pad, gap = 46;
  const gx = (f.x0 + f.x1) / 2, gy = (f.y0 + f.y1) / 2;
  const sides = [['n', x0, y0, x1, y0], ['s', x0, y1, x1, y1], ['w', x0, y0, x0, y1], ['e', x1, y0, x1, y1]];
  for (const [side, ax, ay, bx, by] of sides) {
    const horiz = ay === by, open = side === f.ent;
    const segs = !open ? [[ax, ay, bx, by]] : horiz ? [[ax, ay, gx - gap, by], [gx + gap, ay, bx, by]] : [[ax, ay, bx, gy - gap], [ax, gy + gap, bx, by]];
    for (const [sx, sy, ex, ey] of segs) {
      for (const [dy, col] of [[-11, '#b98549'], [-5, '#a8743f']]) { c.strokeStyle = col; c.lineWidth = 3.2; c.beginPath(); c.moveTo(sx, sy + dy); c.lineTo(ex, ey + dy); c.stroke(); }
      const L2 = Math.hypot(ex - sx, ey - sy), n = Math.max(1, Math.round(L2 / 44));
      for (let i = 0; i <= n; i++) {
        const px = sx + (ex - sx) * i / n, py = sy + (ey - sy) * i / n;
        c.fillStyle = 'rgba(40,60,20,.25)'; c.beginPath(); c.ellipse(px + 1, py + 1, 4.5, 2, 0, 0, TAU); c.fill();
        c.fillStyle = '#8a5a2e'; rr(c, px - 2.8, py - 16, 5.6, 17, 1.5); c.fill();
        c.fillStyle = '#c9965a'; rr(c, px - 2.8, py - 16, 5.6, 3.5, 1.5); c.fill();
      }
    }
  }
}
const FSC = 1.5;   /* field picture scale */
function drawField(f) {
  const c = ctx, t = T.t, pad = 12, mx = 26, my = 34;
  const key = f.tiles.filter(tl => tl.active).length + ':' + GFX.fence;
  if (!f.bake || f.bakeKey !== key) {
    const w = f.x1 - f.x0 + 2 * (pad + mx), h = f.y1 - f.y0 + 2 * (pad + my);
    const cv2 = f.bake || document.createElement('canvas');
    cv2.width = Math.ceil(w * FSC); cv2.height = Math.ceil(h * FSC);
    const c2 = cv2.getContext('2d');
    c2.setTransform(FSC, 0, 0, FSC, -(f.x0 - pad - mx) * FSC, -(f.y0 - pad - my) * FSC);
    paintFieldBed(c2, f, pad);
    f.bake = cv2; f.bakeKey = key;
  }
  c.drawImage(f.bake, f.x0 - pad - mx, f.y0 - pad - my, f.bake.width / FSC, f.bake.height / FSC);
  const kind = f.c.crop;
  for (const tl of f.tiles) {
    if (!tl.active) continue;
    if (tl.g >= 1) { c.fillStyle = 'rgba(255,214,150,.13)'; c.fillRect(tl.x - TILE / 2 + 4, tl.y - TILE / 2 + 3, TILE - 8, TILE - 10); }   /* ripe beds look a little lighter */
    drawCrop(c, kind, tl.x, tl.y, tl.g, t, tl.ph, tl.pop, tl.shake, tl.an);
  }
}
function paintFieldBed(c, f, pad) {
  if (f.c.animal) { paintPen(c, f, pad); return; }
  const w = f.x1 - f.x0, h = f.y1 - f.y0;
  c.fillStyle = 'rgba(40,70,20,.28)'; rr(c, f.x0 - pad + 4, f.y0 - pad + 7, w + pad * 2, h + pad * 2, 12); c.fill();
  c.fillStyle = '#6e4628'; rr(c, f.x0 - pad, f.y0 - pad, w + pad * 2, h + pad * 2, 12); c.fill();
  c.fillStyle = '#835631'; rr(c, f.x0 - pad + 3, f.y0 - pad + 2, w + pad * 2 - 6, h + pad * 2 - 7, 10); c.fill();
  const kind = f.c.crop;
  for (const tl of f.tiles) {
    const bx = tl.x - TILE / 2 + 2, by = tl.y - TILE / 2 + 2, s = TILE - 4;
    if (!tl.active) {   /* not planted yet: rough, grassy soil */
      c.fillStyle = 'rgba(70,95,40,.45)'; rr(c, bx, by, s, s - 2, 6); c.fill();
      c.fillStyle = 'rgba(140,190,90,.35)'; c.fillRect(bx + 8, by + 10, 3, 3); c.fillRect(bx + 24, by + 22, 3, 3); c.fillRect(bx + 14, by + 30, 3, 3);
      continue;
    }
    c.fillStyle = '#5a361d'; rr(c, bx, by + 3, s, s - 2, 6); c.fill();
    c.fillStyle = '#8b5b36'; rr(c, bx, by, s, s - 4, 6); c.fill();
    for (let k = 0; k < 3; k++) {   /* furrows: dark groove, light ridge */
      const fy = by + 8 + k * 10;
      c.fillStyle = 'rgba(60,32,14,.28)'; rr(c, bx + 4, fy, s - 8, 2.4, 1.2); c.fill();
      c.fillStyle = 'rgba(255,225,175,.12)'; rr(c, bx + 4, fy - 2, s - 8, 1.6, 0.8); c.fill();
    }
  }
  if (GFX.fence) drawFence(c, f, pad + 5);
}

/* ---------- buildings ---------- */
function drawWindmill(c, p) {
  const x = p.x, by = p.y + p.h / 2;
  shadow(c, x, by - 1, 60, 14);
  c.fillStyle = '#ecdcb8'; c.beginPath(); c.moveTo(x - 36, by); c.lineTo(x + 36, by); c.lineTo(x + 23, by - 72); c.lineTo(x - 23, by - 72); c.closePath(); c.fill();
  c.fillStyle = 'rgba(150,100,40,.22)'; c.beginPath(); c.moveTo(x + 8, by); c.lineTo(x + 36, by); c.lineTo(x + 23, by - 72); c.lineTo(x + 8, by - 72); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(140,95,45,.45)'; c.lineWidth = 2;
  for (const yy of [-20, -42, -62]) { const w = 36 - 13 * (-yy / 72); c.beginPath(); c.moveTo(x - w, by + yy); c.lineTo(x + w, by + yy); c.stroke(); }
  c.fillStyle = '#8b5a2b'; rr(c, x - 10, by - 26, 20, 26, 9); c.fill(); circ(c, x + 5, by - 13, 1.8, '#e8c35a');
  circ(c, x, by - 48, 7, '#7cc4f2'); c.strokeStyle = '#8b5a2b'; c.lineWidth = 2.5; c.stroke();
  c.fillStyle = '#c4553a'; c.beginPath(); c.moveTo(x - 30, by - 70); c.lineTo(x, by - 104); c.lineTo(x + 30, by - 70); c.closePath(); c.fill();
  c.fillStyle = '#da6b4b'; c.beginPath(); c.moveTo(x - 30, by - 70); c.lineTo(x, by - 104); c.lineTo(x, by - 70); c.closePath(); c.fill();
  c.save(); c.translate(x, by - 76);
  for (let k = 0; k < 4; k++) {
    c.save(); c.rotate(p.ang + k * Math.PI / 2);
    c.fillStyle = '#7a4d22'; c.fillRect(-2.2, -4, 4.4, 54);
    c.fillStyle = '#fff6df'; rr(c, 2.2, 7, 14, 36, 2); c.fill(); c.strokeStyle = '#bda878'; c.lineWidth = 1; c.stroke();
    c.restore();
  }
  circ(c, 0, 0, 5.5, '#5b3a18'); circ(c, 0, 0, 2, '#e8c35a');
  c.restore();
}
function drawHouse(c, p) {
  const x = p.x, by = p.y + p.h / 2, w = p.w - 6, hs = p.hs;
  shadow(c, x, by - 1, w / 2 + 8, 14);
  c.fillStyle = '#9a7a68'; rr(c, x + 20, by - 106, 14, 36, 2); c.fill(); c.fillStyle = '#7d6050'; c.fillRect(x + 18, by - 108, 18, 5);
  c.fillStyle = hs.wall; rr(c, x - w / 2, by - 48, w, 48, 5); c.fill();
  c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(x - w / 2, by - 10, w, 10);
  c.fillStyle = hs.roof; c.beginPath(); c.moveTo(x - w / 2 - 10, by - 44); c.lineTo(x - w / 2 + 12, by - 88); c.lineTo(x + w / 2 - 12, by - 88); c.lineTo(x + w / 2 + 10, by - 44); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = 3;
  for (let k = 0; k < 3; k++) { const yy = by - 54 - k * 11, ins = 4 + k * 8; c.beginPath(); c.moveTo(x - w / 2 - 4 + ins, yy); c.lineTo(x + w / 2 + 4 - ins, yy); c.stroke(); }
  c.fillStyle = hs.trim; rr(c, x - w / 2 - 10, by - 49, w + 20, 7, 3.5); c.fill();
  c.fillStyle = '#7a4a22'; rr(c, x - 11, by - 30, 22, 30, 5); c.fill(); circ(c, x + 6, by - 14, 1.8, '#f0c85a');
  const lit = p.working || SKY.night > 0.4;   /* windows glow at night too (07_sky.js) */
  c.fillStyle = lit ? '#ffd45e' : '#bfe3f5'; rr(c, x + 24, by - 38, 20, 18, 3); c.fill(); c.strokeStyle = hs.trim; c.lineWidth = 2; c.stroke();
  c.fillStyle = lit ? '#ffd45e' : '#bfe3f5'; rr(c, x - 44, by - 38, 20, 18, 3); c.fill(); c.stroke();
  circ(c, x, by - 68, 13.5, '#fff9ea'); c.strokeStyle = hs.trim; c.lineWidth = 2.5; c.stroke();
  drawItem(c, p.outType, x, by - 68, 1.2);
}
function drawCauldron(c, p) {
  const x = p.x, by = p.y + p.h / 2, t = T.t;
  shadow(c, x, by - 1, 62, 14);
  c.fillStyle = '#9a6a35'; rr(c, x - 58, by - 80, 7, 64, 2); c.fill(); rr(c, x + 51, by - 80, 7, 64, 2); c.fill();
  c.fillStyle = '#a9a39a'; rr(c, x - 48, by - 30, 96, 30, 7); c.fill(); c.fillStyle = '#c8c2b8'; rr(c, x - 48, by - 30, 96, 17, 7); c.fill();
  c.fillStyle = '#3a2a22'; rr(c, x - 16, by - 18, 32, 18, 8); c.fill();
  if (p.working) {
    for (let k = -1; k <= 1; k++) { const fl = 5 + Math.abs(Math.sin(t * 9 + k * 2)) * 5; c.fillStyle = '#ff9a1f'; c.beginPath(); c.ellipse(x + k * 7, by - 5, 3.4, fl, 0, 0, TAU); c.fill(); c.fillStyle = '#ffd45e'; c.beginPath(); c.ellipse(x + k * 7, by - 3, 1.8, fl * 0.55, 0, 0, TAU); c.fill(); }
  } else circ(c, x, by - 4, 3, '#7a3a1a');
  ell(c, x, by - 40, 36, 24, '#b0642c'); ell(c, x - 5, by - 44, 30, 18, '#c9783a');
  ell(c, x, by - 57, 34, 11, '#8a4a1e'); ell(c, x, by - 57, 29, 8, '#c0183f'); ell(c, x - 6, by - 58, 14, 3, '#e04565');
  const nb = p.working ? 4 : 1;
  for (let k = 0; k < nb; k++) { const ph = (t * 1.4 + k * 0.27) % 1; circ(c, x + Math.sin(k * 2.3) * 17, by - 57 + Math.cos(k * 1.7) * 3, 1.5 + ph * 2.4, 'rgba(255,170,190,' + (1 - ph) * 0.9 + ')'); }
  const a = p.ang;
  c.strokeStyle = '#7a4d22'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + Math.cos(a) * 14, by - 57 + Math.sin(a) * 4); c.lineTo(x + Math.cos(a) * 14 + 14, by - 96); c.stroke();
  c.fillStyle = '#e0568f'; c.beginPath(); c.moveTo(x - 64, by - 80); c.lineTo(x - 50, by - 104); c.lineTo(x + 50, by - 104); c.lineTo(x + 64, by - 80); c.closePath(); c.fill();
  for (let k = 0; k < 6; k++) { c.fillStyle = k % 2 ? '#fff4f8' : '#e0568f'; circ(c, x - 55 + k * 22, by - 80, 11); c.fill(); }
}
function drawPress(c, p) {
  const x = p.x, by = p.y + p.h / 2;
  shadow(c, x, by - 1, 56, 14);
  c.fillStyle = '#7b5a3c'; rr(c, x - 48, by - 20, 96, 20, 6); c.fill();
  c.fillStyle = p.c.press || '#f08a2a'; rr(c, x - 38, by - 68, 76, 52, 10); c.fill();
  c.fillStyle = 'rgba(255,255,255,.22)'; rr(c, x - 38, by - 68, 76, 18, 10); c.fill();
  c.fillStyle = 'rgba(0,0,0,.12)'; rr(c, x + 14, by - 68, 24, 52, 10); c.fill();
  c.fillStyle = '#9aa3ab'; rr(c, x - 40, by - 54, 80, 6, 3); c.fill(); rr(c, x - 40, by - 32, 80, 6, 3); c.fill();
  c.fillStyle = '#b8c0c8'; c.beginPath(); c.moveTo(x - 30, by - 96); c.lineTo(x + 30, by - 96); c.lineTo(x + 16, by - 68); c.lineTo(x - 16, by - 68); c.closePath(); c.fill();
  c.fillStyle = '#8f98a1'; c.beginPath(); c.moveTo(x + 6, by - 96); c.lineTo(x + 30, by - 96); c.lineTo(x + 16, by - 68); c.lineTo(x + 6, by - 68); c.closePath(); c.fill();
  drawItem(c, p.inType, x - 8, by - 42, 1.7);
  c.save(); c.translate(x + 40, by - 40); c.rotate(p.ang);
  c.fillStyle = '#6f7a84'; for (let k = 0; k < 8; k++) { c.save(); c.rotate(k * Math.PI / 4); c.fillRect(-2.5, -14, 5, 6); c.restore(); }
  circ(c, 0, 0, 10, '#7d8892'); circ(c, 0, 0, 3.4, '#c9d1d8');
  c.restore();
  ell(c, x, by - 4, 15, 5.5, '#b86f3e'); ell(c, x, by - 6, 12, 3.8, '#f6a43c');
}
function drawHives(c, p) {
  const x = p.x, by = p.y + p.h / 2, t = T.t;
  shadow(c, x, by - 1, 66, 14);
  const hive = (hx, n) => {
    c.fillStyle = '#7a4d22'; rr(c, hx - 15, by - 9, 5, 9, 1); c.fill(); rr(c, hx + 10, by - 9, 5, 9, 1); c.fill();
    for (let k = 0; k < n; k++) {
      const yy = by - 9 - (k + 1) * 14;
      c.fillStyle = k % 2 ? '#ffe28a' : '#f4c542'; rr(c, hx - 17, yy, 34, 14, 3); c.fill();
      c.fillStyle = 'rgba(0,0,0,.1)'; rr(c, hx + 6, yy, 11, 14, 3); c.fill();
    }
    c.fillStyle = '#3a2210'; rr(c, hx - 6, by - 17, 12, 4, 2); c.fill();
    c.fillStyle = '#c9553a'; rr(c, hx - 21, by - 9 - n * 14 - 8, 42, 9, 4); c.fill();
    c.fillStyle = 'rgba(255,255,255,.25)'; rr(c, hx - 21, by - 9 - n * 14 - 8, 42, 3, 2); c.fill();
  };
  hive(x - 40, 3); hive(x + 40, 3); hive(x, 4);
  c.fillStyle = '#8b5a2b'; rr(c, x - 56, by - 38, 4, 38, 1); c.fill();
  c.fillStyle = '#f7d65a'; rr(c, x - 66, by - 50, 24, 14, 4); c.fill(); c.strokeStyle = '#8b5a2b'; c.lineWidth = 2; c.stroke();
  drawItem(c, 'honey', x - 54, by - 43, 0.8);
  const nb = p.working ? 7 : 3;
  for (let k = 0; k < nb; k++) {
    const a = t * (2.6 + k * 0.3) + k * 1.9, bx = x + Math.cos(a) * (34 + k * 4), bz = by - 46 + Math.sin(a * 1.7) * 16;
    ell(c, bx, bz, 2.8, 2, '#ffd23f'); c.fillStyle = '#2a1a08'; c.fillRect(bx - 0.7, bz - 2, 1.4, 4);
    ell(c, bx - 0.5, bz - 2.4, 2, 1.1, 'rgba(255,255,255,.85)');
  }
}
function drawVat(c, p) {
  const x = p.x, by = p.y + p.h / 2, t = T.t, V = p.c.vat || {};
  shadow(c, x, by - 1, 62, 14);
  c.fillStyle = '#5b3a24'; rr(c, x - 46, by - 16, 92, 16, 5); c.fill();
  c.fillStyle = V.body || '#b8683a'; rr(c, x - 38, by - 80, 76, 68, 12); c.fill();
  c.fillStyle = 'rgba(255,255,255,.22)'; rr(c, x - 33, by - 75, 13, 58, 6); c.fill();
  c.fillStyle = 'rgba(0,0,0,.15)'; rr(c, x + 18, by - 80, 20, 68, 12); c.fill();
  c.fillStyle = V.band || '#7a4222'; c.fillRect(x - 38, by - 62, 76, 4); c.fillRect(x - 38, by - 30, 76, 4);
  c.fillStyle = V.dark || '#2f160c'; rr(c, x - 19, by - 54, 38, 20, 7); c.fill();
  c.save(); rr(c, x - 19, by - 54, 38, 20, 7); c.clip();
  c.fillStyle = V.liq || '#6b3a22'; c.beginPath(); c.moveTo(x - 19, by - 43);
  for (let k = 0; k <= 8; k++) c.lineTo(x - 19 + k * 4.75, by - 43 + Math.sin(t * 3 + k * 0.9) * 2.2);
  c.lineTo(x + 19, by - 34); c.lineTo(x - 19, by - 34); c.closePath(); c.fill();
  c.restore();
  c.strokeStyle = '#7a4222'; c.lineWidth = 2.5; rr(c, x - 19, by - 54, 38, 20, 7); c.stroke();
  ell(c, x, by - 82, 38, 10, '#8a4a26'); ell(c, x, by - 84, 32, 7, V.liq ? V.dark : '#3b1c10'); ell(c, x - 6, by - 85, 13, 2.4, '#7a4a2e');
  const a = p.ang;
  c.strokeStyle = '#cfd6dc'; c.lineWidth = 4.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, by - 84); c.lineTo(x, by - 114); c.stroke();
  c.fillStyle = '#7d8892'; rr(c, x - 12, by - 126, 24, 14, 4); c.fill(); circ(c, x, by - 119, 3, '#c9d1d8');
  c.strokeStyle = '#cfd6dc'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(x, by - 84); c.lineTo(x + Math.cos(a) * 24, by - 84 + Math.sin(a) * 5); c.moveTo(x, by - 84); c.lineTo(x - Math.cos(a) * 24, by - 84 - Math.sin(a) * 5); c.stroke();
  c.fillStyle = '#7a4222'; c.fillRect(x + 36, by - 28, 20, 6); c.fillRect(x + 50, by - 28, 6, 14);
  c.fillStyle = '#3b1c10'; ell(c, x + 53, by - 12, 4, 2.6);
  if (p.working) for (let k = 0; k < 3; k++) { const ph = (t * 1.3 + k * 0.33) % 1; circ(c, x - 14 + k * 14, by - 84 - ph * 6, 1.6 + ph * 2.2, 'rgba(120,70,40,' + (1 - ph) * 0.8 + ')'); }
}
function drawProc(p, ghost) {
  const c = ctx, by = p.y + p.h / 2;
  c.save();
  if (ghost) { c.globalAlpha = 0.3; }
  else {
    const s = p.spawn < 1 ? easeBack(p.spawn) : 1;
    c.translate(p.x, by); c.scale(s * (1 + p.pulse * 0.025), s * (1 - p.pulse * 0.025)); c.translate(-p.x, -by);
  }
  if (p.style === 'windmill') drawWindmill(c, p);
  else if (p.style === 'cauldron') drawCauldron(c, p);
  else if (p.style === 'press') drawPress(c, p);
  else if (p.style === 'hives') drawHives(c, p);
  else if (p.style === 'vat') drawVat(c, p);
  else if (p.style === 'barn') drawBarn(c, p);
  else if (p.style === 'smoke') drawSmokehouse(c, p);
  else if (p.style === 'stand') drawStand(c, p);
  else drawHouse(c, p);
  c.restore();
}
function drawMarket(c, m) {
  const x = m.x, by = m.y + m.h / 2, bn = m.bounce;
  shadow(c, x, by - 1, 86, 16);
  c.fillStyle = '#a8713a'; rr(c, x - 62, by - 82, 124, 56, 4); c.fill();
  c.fillStyle = '#8a5a2b'; c.fillRect(x - 62, by - 58, 124, 4);
  drawItem(c, 'bread', x - 40, by - 66, 1.1); drawItem(c, 'flour', x - 12, by - 66, 1.1); drawItem(c, 'wheat', x + 14, by - 66, 1.1); drawItem(c, 'cake', x + 40, by - 66, 1.1);
  c.fillStyle = '#c98543'; rr(c, x - 66, by - 30, 132, 30, 7); c.fill();
  c.strokeStyle = 'rgba(90,50,15,.25)'; c.lineWidth = 2;
  for (let k = -3; k <= 3; k++) { c.beginPath(); c.moveTo(x + k * 18, by - 22); c.lineTo(x + k * 18, by - 2); c.stroke(); }
  c.fillStyle = '#e6a65e'; rr(c, x - 70, by - 39, 140, 12, 5); c.fill();
  circ(c, x - 46, by - 45, 6, '#c0392b'); circ(c, x - 34, by - 44, 5, '#f1c40f'); circ(c, x + 40, by - 45, 6, '#e67e22');
  c.fillStyle = '#8a5a2b'; rr(c, x - 64, by - 98, 7, 62, 2); c.fill(); rr(c, x + 57, by - 98, 7, 62, 2); c.fill();
  const ah = 26 + bn * 5, top = by - 104, n = 9, sw = 150 / n;
  for (let k = 0; k < n; k++) {
    const x0 = x - 75 + k * sw;
    c.fillStyle = k % 2 ? '#fff6e8' : '#ef4b4b';
    c.beginPath(); c.moveTo(x0 + (k - 4) * 0.8 - 1, top); c.lineTo(x0 + sw + (k - 3) * 0.8 + 1, top); c.lineTo(x0 + sw + (k - 3) * 1.4, top + ah); c.lineTo(x0 + (k - 4) * 1.4, top + ah); c.closePath(); c.fill();
    circ(c, x0 + sw / 2 + (k - 3.5) * 1.4, top + ah, sw / 2, k % 2 ? '#fff6e8' : '#ef4b4b'); c.fill();
  }
  c.font = '900 14px ' + FONT;
  const sgn = L('РЫНОК'), sg = Math.max(62, c.measureText(sgn).width + 20);   /* the board fits the word in every language */
  c.fillStyle = '#7a4a22'; rr(c, x - sg / 2, by - 134, sg, 22, 6); c.fill();
  txt(c, sgn, x, by - 122.5, 14, '#fff3d2', null);
}

/* ---------- people ---------- */
const SKINS = ['#f7cfa6', '#e9ad82', '#c98b61', '#f2d7bd'];
function drawPerson(c, a, o) {
  const s = (o.s || 1) * (a.spawn !== undefined && a.spawn < 1 ? easeBack(a.spawn) : 1);
  if (s <= 0.02) return;
  const mv = Math.hypot(a.vx || 0, a.vy || 0), moving = mv > 10, ph = (a.walk || 0) * 9;
  const bob = moving ? Math.abs(Math.sin(ph)) * 1.8 : Math.sin(T.t * 2.2 + (a.id || 0)) * 0.5;
  const lg = moving ? Math.sin(ph) * 3.4 : 0, face = a.face || 1;
  c.save(); c.translate(a.x, a.y); c.scale(s, s);
  shadow(c, 0, 1, 9.5, 4);
  c.fillStyle = o.pants || '#3e4a78';
  rr(c, -5.6, -10 - Math.max(0, lg) * 0.6, 4.6, 10 + Math.max(0, lg) * 0.6, 2); c.fill();
  rr(c, 1.0, -10 - Math.max(0, -lg) * 0.6, 4.6, 10 + Math.max(0, -lg) * 0.6, 2); c.fill();
  c.fillStyle = '#4a2f1a'; ell(c, -3.3, 0, 3.6, 2); c.fill(); ell(c, 3.3, 0, 3.6, 2); c.fill();
  c.fillStyle = o.body; rr(c, -8, -24 - bob, 16, 16, 6); c.fill();
  c.fillStyle = o.trim || 'rgba(255,255,255,.28)'; rr(c, -8, -15 - bob, 16, 4.5, 2); c.fill();
  const skin = o.skin || SKINS[0];
  circ(c, -9.6, -15 - bob + lg * 0.25, 3.2, skin); circ(c, 9.6, -15 - bob - lg * 0.25 - (a.swing > 0 ? 6 * a.swing : 0), 3.2, skin);
  circ(c, 0, -31 - bob, 8.8, skin);
  circ(c, -5.2, -29 - bob, 1.9, 'rgba(255,120,110,.35)'); circ(c, 5.2, -29 - bob, 1.9, 'rgba(255,120,110,.35)');
  circ(c, face * 1.6 - 2.9, -31.5 - bob, 1.35, '#2b1b0e'); circ(c, face * 1.6 + 2.9, -31.5 - bob, 1.35, '#2b1b0e');
  c.strokeStyle = '#8a4b2a'; c.lineWidth = 1.1; c.beginPath(); c.arc(face * 1.2, -28.8 - bob, 2.2, 0.2, Math.PI - 0.2); c.stroke();
  if (HATS[o.hat]) HATS[o.hat](c, bob, face);   /* 48_outfits.js */
  else {
    c.fillStyle = o.hatc || '#3a86ff'; rr(c, -8.4, -42 - bob, 16.8, 10, 5); c.fill();
    ell(c, face * 5.5, -35 - bob, 6.4, 2.6, o.hatd || '#2a63c4');
  }
  const n = a.carry ? a.carry.length : 0;
  if (n) {
    const sp = Math.min(5.2, 74 / n), baseY = -49 - bob, sway = -(a.vx || 0) * 0.02;
    for (let i = 0; i < n; i++) {
      const it = a.carry[i];
      let px = sway * (i / 5), py = baseY - i * sp;
      if (it.a < 1) {
        const e = easeOut(it.a), lx = (it.sx - a.x) / s, ly = (it.sy - a.y) / s;
        px = lerp(lx, px, e); py = lerp(ly, py, e) - Math.sin(e * Math.PI) * 14;
      }
      drawItem(c, it.t, px, py, 0.95);
    }
    if (o.pill) {
      const cap = capOf(a), full = n >= cap, ty = baseY - (n - 1) * sp - 17;
      const label = full ? L('МАКС') : n + '/' + cap;
      c.font = '900 11px ' + FONT;
      const w = c.measureText(label).width + 12;
      rr(c, -w / 2, ty - 9, w, 18, 9); c.fillStyle = full ? '#ff5b4a' : 'rgba(20,32,24,.78)'; c.fill();
      txt(c, label, 0, ty, 11, '#fff', null);
    }
  }
  c.restore();
}
function drawSlash(c, a) {
  if (a.swing <= 0.03) return;
  /* a crescent swept from behind to in front of what was cut: fast at first, easing out */
  const R = Math.min(pHRad() * 0.75, 70) + 8, base = a.sdir !== undefined ? a.sdir : (a.face > 0 ? 0 : Math.PI);
  const e = 1 - a.swing * a.swing * a.swing, a0 = base - 1.3, tip = a0 + e * 2.6, tail = Math.max(a0, tip - 1.3);
  const cx = a.x, cy = a.y - 8;
  c.save(); c.globalAlpha = a.swing * 0.55; c.fillStyle = '#fff';
  c.beginPath(); c.arc(cx, cy, R, tail, tip); c.arc(cx, cy, R * 0.72, tip, tail, true); c.closePath(); c.fill();
  c.globalAlpha = a.swing; c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.lineCap = 'round';
  c.beginPath(); c.arc(cx, cy, R, Math.max(a0, tip - 0.5), tip); c.stroke();
  circ(c, cx + Math.cos(tip) * R, cy + Math.sin(tip) * R, 2.6, 'rgba(255,255,230,.95)');   /* the blade tip */
  c.restore();
}

/* ---------- trees, crates, decor ---------- */
function drawTree(c, tr) {
  const fall = tr.fall || 0, s = tr.s * (1 - fall * fall);
  if (s <= 0.03) return;
  const sw = Math.sin(T.t * 1.1 + tr.x * 0.05) * 1.4 * s;
  shadow(c, tr.x, tr.y + 1, 17 * s, 6 * s, 0.22);
  c.fillStyle = '#7a4a24'; rr(c, tr.x - 3.4 * s, tr.y - 16 * s, 6.8 * s, 18 * s, 2 * s); c.fill();
  if (tr.k === 1) {
    c.fillStyle = '#2a7d4a'; for (let i = 0; i < 3; i++) { const yy = tr.y - (16 + i * 15) * s, w = (19 - i * 4.5) * s; c.beginPath(); c.moveTo(tr.x - w + sw * i * 0.4, yy + 9 * s); c.lineTo(tr.x + sw * (i + 1) * 0.5, yy - 14 * s); c.lineTo(tr.x + w + sw * i * 0.4, yy + 9 * s); c.closePath(); c.fill(); }
    c.fillStyle = '#3a9a5c'; c.beginPath(); c.moveTo(tr.x - 4 * s, tr.y - 56 * s); c.lineTo(tr.x + sw * 1.5, tr.y - 70 * s); c.lineTo(tr.x + 2 * s, tr.y - 52 * s); c.closePath(); c.fill();
  } else {
    circ(c, tr.x + sw * 0.5, tr.y - 30 * s, 18 * s, '#2f8f46'); circ(c, tr.x - 11 * s + sw * 0.3, tr.y - 22 * s, 13 * s, '#2f8f46'); circ(c, tr.x + 11 * s + sw * 0.3, tr.y - 22 * s, 13 * s, '#2f8f46');
    circ(c, tr.x - 5 * s + sw * 0.7, tr.y - 35 * s, 11 * s, '#48b25c'); circ(c, tr.x + 7 * s + sw * 0.7, tr.y - 28 * s, 6 * s, '#5cc66d');
  }
}
const CRATE_COL = { speed: '#47a7ff', income: '#ffc72c', grow: '#38c26b', work: '#a56cf0', cash: '#ff8a3d' };
function drawCrate(c, cr) {
  const z = cr.z || 0, sq = cr.sq || 0, landed = z <= 0 && !cr.vz;
  const bob = landed ? Math.sin(cr.t * 3) * 4 : 0, pulse = 1 + Math.sin(cr.t * 6) * 0.05, col = CRATE_COL[cr.type] || '#ffc72c';
  const blink = cr.life < 6 && Math.floor(cr.t * 6) % 2 === 0, ss = 1 / (1 + z / 70);
  shadow(c, cr.x, cr.y + 2, 15 * ss, 5 * ss, 0.25 * ss);   /* the shadow shrinks while the crate is up in the air */
  c.save(); c.translate(cr.x, cr.y - 16 + bob - z); c.scale(pulse * (1 + sq * 0.28), pulse * (1 - sq * 0.28));
  if (blink) c.globalAlpha = 0.45;
  c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 3; c.beginPath(); c.arc(0, 4, 22 + Math.sin(cr.t * 4) * 2, 0, TAU); c.stroke();
  c.fillStyle = col; rr(c, -13, -10, 26, 24, 5); c.fill();
  c.fillStyle = 'rgba(255,255,255,.28)'; rr(c, -13, -10, 26, 9, 5); c.fill();
  c.fillStyle = '#fff'; c.fillRect(-2.5, -10, 5, 24); c.fillRect(-13, 0, 26, 5);
  c.beginPath(); c.ellipse(-5, -13, 6, 3.6, -0.4, 0, TAU); c.ellipse(5, -13, 6, 3.6, 0.4, 0, TAU); c.fill();
  c.restore();
}
function drawDecor(c, d, t) {
  switch (d.k) {
    case 0: c.strokeStyle = 'rgba(46,130,48,.75)'; c.lineWidth = 1.8; c.lineCap = 'round'; c.beginPath(); for (let i = -1; i <= 1; i++) { c.moveTo(d.x + i * 3 * d.s, d.y); c.lineTo(d.x + i * 5 * d.s + Math.sin(t + d.x) * 1, d.y - 8 * d.s); } c.stroke(); break;
    case 1: { const cols = ['#fff', '#ffd23f', '#ff8fb8', '#b9a0ff']; c.strokeStyle = '#3a9a46'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(d.x, d.y); c.lineTo(d.x, d.y - 6 * d.s); c.stroke(); circ(c, d.x, d.y - 7 * d.s, 2.6 * d.s, cols[d.c]); circ(c, d.x, d.y - 7 * d.s, 1, '#f5a623'); break; }
    case 2: shadow(c, d.x, d.y + 1, 9 * d.s, 3.5 * d.s, 0.2); ell(c, d.x, d.y - 3 * d.s, 8 * d.s, 5.5 * d.s, '#a3a9a5'); ell(c, d.x - 1.5 * d.s, d.y - 5 * d.s, 5 * d.s, 3 * d.s, '#c4cac6'); break;
    case 3: c.fillStyle = '#f5ecdc'; rr(c, d.x - 1.2 * d.s, d.y - 5 * d.s, 2.4 * d.s, 5 * d.s, 1); c.fill(); ell(c, d.x, d.y - 6 * d.s, 4.6 * d.s, 3 * d.s, '#e0453b'); circ(c, d.x - 1.5 * d.s, d.y - 6.5 * d.s, 0.9 * d.s, '#fff'); break;
    default: shadow(c, d.x, d.y + 1, 13 * d.s, 4 * d.s, 0.18); circ(c, d.x, d.y - 6 * d.s, 8 * d.s, '#3d9c4a'); circ(c, d.x - 3 * d.s, d.y - 8 * d.s, 5 * d.s, '#58b85f');
  }
}

/* ---------- plates, pads, labels ---------- */
function drawZonePlate(c, z, active, iin, iout, iex) {
  c.save(); c.translate(z.zx, z.zy); c.scale(1, 0.8);
  circ(c, 0, 0, z.zr, active ? 'rgba(255,255,255,.36)' : 'rgba(255,255,255,.2)');
  c.lineWidth = 3; c.strokeStyle = active ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.5)';
  c.setLineDash([9, 7]); c.lineDashOffset = -T.t * 12; c.stroke(); c.setLineDash([]);
  c.restore();
  if (iex) { drawItem(c, iex, z.zx - 34, z.zy - 4, 0.95); txt(c, '+', z.zx - 21, z.zy - 3, 13, 'rgba(40,60,40,.7)', null); }
  if (iin) { drawItem(c, iin, z.zx - (iex ? 8 : 20), z.zy - 2, 1.05); c.fillStyle = 'rgba(40,60,40,.55)'; c.beginPath(); c.moveTo(z.zx - 25, z.zy + 12); c.lineTo(z.zx - 15, z.zy + 12); c.lineTo(z.zx - 20, z.zy + 18); c.closePath(); c.fill(); }
  if (iout) { drawItem(c, iout, z.zx + 20, z.zy - 2, 1.05); c.fillStyle = 'rgba(40,60,40,.55)'; c.beginPath(); c.moveTo(z.zx + 15, z.zy + 18); c.lineTo(z.zx + 25, z.zy + 18); c.lineTo(z.zx + 20, z.zy + 12); c.closePath(); c.fill(); }
}
function padColor(pd) { return pd.kind === 'unlock' ? '#ffc72c' : pd.kind === 'build' ? '#47a7ff' : '#38c26b'; }
function drawPadIcon(c, kind) {
  c.save(); c.fillStyle = '#fff'; c.strokeStyle = 'rgba(30,45,35,.7)'; c.lineWidth = 2.4; c.lineJoin = 'round';
  if (kind === 'unlock') {
    c.beginPath(); c.arc(0, -6, 7, Math.PI, 0); c.stroke();
    rr(c, -10, -6, 20, 16, 4); c.fill(); c.stroke(); circ(c, 0, 2, 2.2, '#4a5a4e');
  } else if (kind === 'build') {
    c.beginPath(); c.moveTo(-13, 0); c.lineTo(0, -12); c.lineTo(13, 0); c.closePath(); c.fill(); c.stroke();
    rr(c, -9, 0, 18, 11, 2); c.fill(); c.stroke(); c.fillStyle = '#4a5a4e'; c.fillRect(-2.5, 4, 5, 7);
  } else {
    circ(c, 0, -6, 6, '#fff'); c.stroke(); rr(c, -10, 2, 20, 11, 5); c.fill(); c.stroke();
  }
  c.restore();
}
function drawPadPlate(c, pd) {
  const k = pd.shown;
  if (k < 0.02) return;
  const cost = pd.cost(), paid = S.pads[pd.id] || 0, f = clamp(paid / cost, 0, 1), r = pd.r;
  const pulse = 1 + Math.sin(T.t * 4 + pd.pulse) * 0.025 + (pd.active ? 0.07 : 0), col = padColor(pd);
  const afford = S.money + paid >= cost;
  c.save(); c.translate(pd.x, pd.y); c.scale(k * pulse, k * pulse * 0.84);
  rr(c, -r, -r, r * 2, r * 2, r * 0.45); c.fillStyle = 'rgba(255,255,255,.3)'; c.fill();
  if (f > 0) { c.save(); rr(c, -r, -r, r * 2, r * 2, r * 0.45); c.clip(); c.fillStyle = col; c.globalAlpha = 0.85; c.fillRect(-r, r - 2 * r * f, 2 * r, 2 * r * f); c.restore(); }
  rr(c, -r, -r, r * 2, r * 2, r * 0.45); c.lineWidth = 4.5; c.strokeStyle = afford ? col : 'rgba(255,255,255,.8)';
  if (!afford) c.setLineDash([11, 8]);
  c.stroke(); c.setLineDash([]);
  c.scale(r / 38, r / 38); c.translate(0, -2);
  drawPadIcon(c, pd.kind);
  c.restore();
}
function drawPadLabel(c, pd) {
  const k = pd.shown;
  if (k < 0.3) return;
  const cost = pd.cost(), paid = S.pads[pd.id] || 0, left = Math.max(0, cost - paid), afford = S.money + paid >= cost;
  c.save(); c.globalAlpha = clamp((k - 0.3) / 0.7, 0, 1);
  const lab = pd.label, sub = typeof pd.sub === 'function' ? pd.sub() : pd.sub;
  txt(c, lab, pd.x, pd.y - pd.r * 0.84 - 15, 14, '#fff', 'rgba(25,45,30,.9)');
  if (sub) txt(c, sub, pd.x, pd.y - pd.r * 0.84 - 1, 10.5, '#e8f6dd', 'rgba(25,45,30,.9)');
  const s = fmt(left);
  c.font = '900 14px ' + FONT;
  const w = c.measureText(s).width + 34, y = pd.y + pd.r * 0.84 + 12;
  rr(c, pd.x - w / 2, y - 11, w, 22, 11); c.fillStyle = afford ? '#1f9d4d' : 'rgba(25,38,28,.82)'; c.fill();
  drawItem(c, 'coin', pd.x - w / 2 + 12, y, 0.95);
  txt(c, s, pd.x + 8, y + 0.5, 14, '#fff', null);
  c.restore();
}
/* a tired worker: a bubble with a pulsing "!" and a little sleep line; it fills as the nap goes on */
function drawRestBubble(c, w, t) {
  const x = w.x, y = w.y - 58 + Math.sin(t * 3 + w.id) * 1.5, k = 1 + Math.abs(Math.sin(t * 5)) * 0.08;
  c.save(); c.translate(x, y); c.scale(k, k);
  circ(c, 0, 0, 11, '#fff'); c.strokeStyle = '#ff9d2e'; c.lineWidth = 2.2; c.beginPath(); c.arc(0, 0, 11, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(w.restT / WORK_NAP, 0, 1)); c.stroke();
  c.fillStyle = '#ff7a1a'; c.fillRect(-1.6, -6, 3.2, 7.5); circ(c, 0, 4.5, 1.8, '#ff7a1a');
  c.beginPath(); c.moveTo(4, 12); c.lineTo(0, 16); c.lineTo(-2, 11); c.fillStyle = '#fff'; c.fill();
  c.restore();
}
/* under the player's feet: how full the backpack is (outer arc) and, when tired or heavy, the stamina left (inner arc) */
function drawLoad(c, a) {
  const n = a.carry.length, cap = Math.max(1, pCap()), st = a.stam ?? 1;
  if (!n && st > 0.98) return;
  c.save(); c.translate(a.x, a.y + 3); c.scale(1, 0.38);
  c.lineCap = 'round'; c.lineWidth = 5;
  c.strokeStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.arc(0, 0, 24, 0, TAU); c.stroke();
  if (n) { c.strokeStyle = n >= cap ? '#ff8a3d' : loadHeavy(a) > 0.3 ? '#ffd23f' : 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(0, 0, 24, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, n / cap)); c.stroke(); }
  if (st < 0.98) { c.lineWidth = 4; c.strokeStyle = st < 0.15 ? '#ff5b4a' : st < 0.4 ? '#ffb36b' : '#6fd36a'; c.beginPath(); c.arc(0, 0, 17, -Math.PI / 2, -Math.PI / 2 + TAU * st); c.stroke(); }
  c.restore();
}
const badgeY = p => p.y + p.h / 2 - (p.style === 'windmill' ? 122 : p.style === 'house' ? 116 : p.style === 'vat' ? 138 : p.style === 'hives' ? 96 : p.style === 'stand' ? 92 : p.style === 'barn' ? 116 : p.style === 'smoke' ? 116 : 108);
function drawProcBadge(c, p) {
  const st = p.st, y = badgeY(p);
  const a = String(st.in), b = String(st.out), e = p.exType ? String(st.in2 | 0) : '';
  c.font = '900 12px ' + FONT;
  const wa = c.measureText(a).width, wb = c.measureText(b).width, we = p.exType ? c.measureText(e).width + 30 : 0;
  const w = 62 + wa + wb + we, x0 = p.x - w / 2, ax = x0 + 31 + wa + we;   /* ax: arrow centre */
  rr(c, x0, y - 12, w, 24, 12); c.fillStyle = p.full ? '#ff5b4a' : 'rgba(20,32,24,.82)'; c.fill();
  drawItem(c, p.inType, x0 + 13, y, 0.85); txt(c, a, x0 + 24 + wa / 2, y + 0.5, 12, '#fff', null);
  if (p.exType) {
    const ex0 = x0 + 28 + wa;
    drawItem(c, p.exType, ex0 + 11, y, 0.85); txt(c, e, ex0 + 22 + (we - 30) / 2, y + 0.5, 12, st.in2 < 1 && st.in >= 1 ? '#ffb3a8' : '#fff', null);
  }
  c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.moveTo(ax - 4, y - 5); c.lineTo(ax + 4, y); c.lineTo(ax - 4, y + 5); c.closePath(); c.fill();
  drawItem(c, p.outType, ax + 19, y, 0.85); txt(c, b, ax + 30 + wb / 2, y + 0.5, 12, '#fff', null);
  if (p.heat > 0.3 || p.burnT > 0) {   /* heat gauge: yellow, then orange, then red; a burnt workshop shows smoke grey */
    const hx = x0 + 6, hw = w - 12, hy = y + 19, k = clamp(p.heat || 0, 0, 1), hot = k >= 0.75;
    rr(c, hx, hy, hw, 4, 2); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill();
    rr(c, hx, hy, hw * (p.burnT > 0 ? 1 : k), 4, 2); c.fillStyle = p.burnT > 0 ? '#6b625c' : hot ? (Math.sin(T.t * 10) > 0 ? '#ff3b2a' : '#ff8a3d') : k > 0.5 ? '#ff9d2e' : '#ffd23f'; c.fill();
    if (p.burnT > 0) { circ(c, hx - 9, hy + 2, 3.2, '#8a817b'); circ(c, hx - 6, hy, 2.6, '#a39a94'); }   /* shapes, not emoji text: much cheaper per frame */
    else { c.fillStyle = hot ? '#ff3b2a' : '#ff9d2e'; c.beginPath(); c.moveTo(hx - 8, hy - 5); c.quadraticCurveTo(hx - 3, hy, hx - 5, hy + 5); c.lineTo(hx - 11, hy + 5); c.quadraticCurveTo(hx - 13, hy, hx - 8, hy - 5); c.fill(); circ(c, hx - 8, hy + 3, 1.8, '#ffe066'); }
  }
  if (p.short && (p.waitT || 0) > 3) {   /* missing second ingredient: a bubble with its picture */
    const bx = p.x, by = y - 34 + Math.sin(T.t * 4) * 2;
    circ(c, bx, by, 14, '#fff'); c.strokeStyle = '#ff5b4a'; c.lineWidth = 2.5; c.beginPath(); c.arc(bx, by, 14, 0, TAU); c.stroke();
    drawItem(c, p.exType, bx, by, 0.9);
    circ(c, bx + 11, by - 10, 6, '#ff5b4a'); txt(c, '!', bx + 11, by - 9.5, 10, '#fff', null);
  }
  if (p.working) { rr(c, x0 + 6, y + 13, w - 12, 4, 2); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill(); rr(c, x0 + 6, y + 13, (w - 12) * clamp(st.prog, 0, 1), 4, 2); c.fillStyle = '#ffd23f'; c.fill(); }
}
function drawTractor(c, a) {   /* small red tractor under the hero; a puff of smoke while driving */
  const f = a.face || 1, mv = Math.hypot(a.vx || 0, a.vy || 0) > 10, jig = mv ? Math.sin(T.t * 30) * 0.7 : 0;
  c.save(); c.translate(a.x, a.y + jig); c.scale(f, 1);
  shadow(c, 0, 2, 22, 6);
  c.fillStyle = '#e0442f'; rr(c, -15, -22, 28, 13, 4); c.fill();
  c.fillStyle = '#c9351f'; rr(c, 3, -20, 13, 10, 3); c.fill();
  c.fillStyle = '#ffe9a8'; rr(c, 13, -18, 3, 4, 1); c.fill();
  c.fillStyle = '#7a8088'; c.fillRect(8, -31, 3, 11);
  circ(c, -9, -8, 9, '#2b2b2b'); circ(c, -9, -8, 4, '#ffd23f');
  circ(c, 11, -5, 5.5, '#2b2b2b'); circ(c, 11, -5, 2.2, '#ffd23f');
  c.restore();
  if (mv && Math.random() < 0.25) part(a.x + f * 10, a.y - 34, { vx: -f * rnd(4, 12), vy: -rnd(18, 30), life: 0.9, size: rnd(2.5, 4.5), color: 'rgba(120,120,120,.5)', grow: 1.8 });
}
function drawCart(c, w) {   /* wooden hand cart pushed in front of the helper */
  const f = w.face || 1, x = w.x + f * 17, y = w.y;
  c.strokeStyle = '#6b4a2b'; c.lineWidth = 2; c.beginPath(); c.moveTo(w.x + f * 6, y - 14); c.lineTo(x - f * 8, y - 11); c.stroke();
  shadow(c, x, y + 1, 11, 3.5);
  c.fillStyle = '#b07a43'; rr(c, x - 10, y - 16, 20, 10, 2.5); c.fill();
  c.fillStyle = '#8a5a2e'; c.fillRect(x - 10, y - 12, 20, 1.6);
  circ(c, x, y - 4, 4.5, '#3b2a1a'); circ(c, x, y - 4, 1.6, '#c9a26b');
}
const HANUK = { x: -138, y: -28 };
function drawStand(c, p) {   /* little holiday stall, blue and white */
  const x = p.x, by = p.y + p.h / 2;
  shadow(c, x, by - 1, 52, 12);
  c.fillStyle = '#c8954f'; rr(c, x - 40, by - 40, 80, 38, 4); c.fill();
  c.fillStyle = '#a7773b'; c.fillRect(x - 40, by - 24, 80, 3);
  for (let i = 0; i < 4; i++) drawItem(c, 'sufgan', x - 27 + i * 18, by - 30, 1.15);
  c.fillStyle = '#7a5530'; c.fillRect(x - 38, by - 82, 4, 44); c.fillRect(x + 34, by - 82, 4, 44);
  for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#fff' : '#3d6fd6'; c.beginPath(); c.moveTo(x - 46 + i * 15.4, by - 70); c.lineTo(x - 46 + (i + 1) * 15.4, by - 70); c.lineTo(x - 46 + (i + 0.5) * 15.4, by - 60); c.closePath(); c.fill(); }
  c.fillStyle = '#3d6fd6'; rr(c, x - 46, by - 86, 92, 17, 5); c.fill();
  txt(c, '✡', x, by - 77, 12, '#fff', null);
  if (p.working && Math.random() < 0.08) part(x + rnd(-20, 20), by - 46, { vy: -rnd(14, 26), life: 0.8, size: 3.5, color: 'rgba(255,255,255,.75)', kind: 'smoke', grow: 6 });
}
function drawHanukkiah(c) {   /* one more candle each night, shamash in the middle, flames flicker */
  const x = HANUK.x, y = HANUK.y, n = EV.night;
  shadow(c, x, y + 1, 26, 6);
  c.fillStyle = '#d9a632'; rr(c, x - 4, y - 30, 8, 30, 2); c.fill(); rr(c, x - 14, y - 4, 28, 5, 2); c.fill();
  c.strokeStyle = '#d9a632'; c.lineWidth = 3;
  for (let k = 1; k <= 4; k++) { c.beginPath(); c.arc(x, y - 30, k * 6.5, 0, Math.PI); c.stroke(); }
  for (let i = 0; i < 9; i++) {
    const cx = x - 26 + i * 6.5, top = i === 4 ? y - 50 : y - 42;
    c.fillStyle = i === 4 ? '#fff6d0' : '#f2f2ff'; c.fillRect(cx - 1.6, top, 3.2, 9);
    const idx = i < 4 ? 8 - i : 8 - i + 1;   /* candles 1..8 from right to left, the shamash (index 4) always lit */
    if (i === 4 || idx <= n) {
      const fl = Math.sin(T.t * 14 + i * 1.7) * 0.6;
      c.fillStyle = 'rgba(255,200,60,.35)'; c.beginPath(); c.arc(cx, top - 4, 5.5, 0, TAU); c.fill();
      c.fillStyle = '#ffb11a'; c.beginPath(); c.ellipse(cx + fl * 0.4, top - 4, 1.8, 3.6 + fl, 0, 0, TAU); c.fill();
      c.fillStyle = '#fff2a8'; c.beginPath(); c.ellipse(cx + fl * 0.3, top - 3.2, 0.8, 1.8, 0, 0, TAU); c.fill();
    }
  }
}
function drawBunting(c) {   /* blue and white flags over the market while the event runs */
  const m = W.market, y0 = m.y - 98;
  c.strokeStyle = 'rgba(80,70,60,.6)'; c.lineWidth = 1.2;
  c.beginPath(); c.moveTo(m.x - 70, y0); c.quadraticCurveTo(m.x, y0 + 16, m.x + 70, y0); c.stroke();
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9, fx = m.x - 70 + t * 140, fy = y0 + 16 * 2 * t * (1 - t) * 2;
    c.fillStyle = i % 2 ? '#fff' : '#3d6fd6';
    c.beginPath(); c.moveTo(fx - 5, fy); c.lineTo(fx + 5, fy); c.lineTo(fx, fy + 9); c.closePath(); c.fill();
  }
}
function drawMgrTag(c, w) {   /* gold tie badge, plus the product he is working on */
  const y = w.y - 58;
  c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(w.x - 3, w.y - 30); c.lineTo(w.x + 3, w.y - 30); c.lineTo(w.x + 2, w.y - 20); c.lineTo(w.x, w.y - 17); c.lineTo(w.x - 2, w.y - 20); c.closePath(); c.fill();
  if (w.ord) {
    c.fillStyle = 'rgba(20,32,24,.8)'; rr(c, w.x - 14, y - 12, 28, 24, 12); c.fill();
    drawItem(c, w.ord.t, w.x, y, 0.85);
  }
}
function drawOrderBubble(c, o) {
  const done = orderDone(o);
  if (o.st === 'out' && !o.sad && !done) return;
  const s = 1 + o.pop * 0.18, x = o.x, y = o.y - 66;
  const label = done ? '' : o.got + '/' + o.n, label2 = o.t2 && !done ? o.got2 + '/' + o.n2 : '';
  c.save(); c.translate(x, y); c.scale(s, s);
  c.font = '900 13px ' + FONT;
  const w1 = 40 + c.measureText(label).width, w = done ? 34 : w1 + (label2 ? 30 + c.measureText(label2).width : 0), h = 30;
  c.fillStyle = 'rgba(0,0,0,.18)'; rr(c, -w / 2, -h / 2 + 2, w, h, 12); c.fill();
  c.fillStyle = o.sad ? '#ffe1dc' : '#fff'; rr(c, -w / 2, -h / 2, w, h, 12); c.fill();
  c.beginPath(); c.moveTo(-6, h / 2 - 1); c.lineTo(6, h / 2 - 1); c.lineTo(0, h / 2 + 8); c.closePath(); c.fill();
  if (o.mg && !done) { c.fillStyle = '#34445c'; rr(c, w / 2 - 12, -h / 2 - 8, 18, 18, 9); c.fill(); c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(w / 2 - 5, -h / 2 - 4); c.lineTo(w / 2 - 1, -h / 2 - 4); c.lineTo(w / 2 - 2, -h / 2 + 5); c.lineTo(w / 2 - 3, -h / 2 + 7); c.lineTo(w / 2 - 4, -h / 2 + 5); c.closePath(); c.fill(); }
  if (done) txt(c, '♥', 0, 1, 18, '#ff5b7a', null);
  else {
    drawItem(c, o.t, -w / 2 + 16, 0, 1.05);
    txt(c, label, -w / 2 + 30 + (w1 - 36) / 2, 1, 13, o.got >= o.n ? '#38c26b' : '#26352b', null);
    if (label2) { drawItem(c, o.t2, -w / 2 + w1 + 12, 0, 1.05); txt(c, label2, -w / 2 + w1 + 26 + (w - w1 - 30) / 2, 1, 13, o.got2 >= o.n2 ? '#38c26b' : '#26352b', null); }
  }
  if (!done && o.kind && o.kind !== 'normal') {   /* rush: a lightning tag that pulses when time runs short; bulk: a box tag */
    const urgent = o.kind === 'rush' && o.st === 'wait' && o.pat / o.patMax < 0.35, k = urgent ? 1 + Math.abs(Math.sin(T.t * 8)) * 0.2 : 1;
    c.save(); c.translate(-w / 2 + 2, -h / 2 - 2); c.scale(k, k);
    circ(c, 0, 0, 10, o.kind === 'rush' ? '#ffb02e' : '#7a8cff'); txt(c, o.kind === 'rush' ? '⚡' : '📦', 0, 1, 11, '#fff', null);
    c.restore();
  }
  if (o.st === 'wait') {
    const f = clamp(o.pat / o.patMax, 0, 1);
    rr(c, -w / 2 + 6, h / 2 - 6, w - 12, 3.5, 2); c.fillStyle = '#e3edd9'; c.fill();
    rr(c, -w / 2 + 6, h / 2 - 6, (w - 12) * f, 3.5, 2); c.fillStyle = f > 0.5 ? '#38c26b' : f > 0.25 ? '#ffb02e' : '#ff5b4a'; c.fill();
  }
  c.restore();
}
function drawCoverSign(c, i) {
  const cv = CHAINS[i].cover, x = (cv.x0 + cv.x1) / 2, y = (cv.y0 + cv.y1) / 2;
  c.font = '900 13.5px ' + FONT;
  const w = Math.max(124, c.measureText(CHAINS[i].name).width + 26);
  shadow(c, x, y, 36, 8, 0.25);
  c.fillStyle = '#7a4a22'; rr(c, x - 4, y - 40, 8, 42, 2); c.fill();
  c.fillStyle = '#c98b4a'; rr(c, x - w / 2, y - 84, w, 50, 9); c.fill(); c.strokeStyle = '#7a4a22'; c.lineWidth = 3.5; c.stroke();
  txt(c, CHAINS[i].name, x, y - 66, 13.5, '#3a2210', null);
  c.save(); c.translate(x, y - 49); c.scale(0.6, 0.6); drawPadIcon(c, 'unlock'); c.restore();
}

/* ---------- pointer arrows ---------- */
function drawArrow(c, tx, ty, rad, col) {
  const dx = tx - P.x, dy = ty - (P.y - 12), d = Math.hypot(dx, dy);
  if (d < 130) return;
  const a = Math.atan2(dy, dx), bob = Math.sin(T.t * 6) * 3, r = rad + bob;
  c.save(); c.translate(P.x + Math.cos(a) * r, P.y - 14 + Math.sin(a) * r); c.rotate(a);
  c.fillStyle = col; c.strokeStyle = 'rgba(30,25,5,.85)'; c.lineWidth = 3; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(11, 0); c.lineTo(-5, -9); c.lineTo(-1, 0); c.lineTo(-5, 9); c.closePath(); c.stroke(); c.fill();
  c.restore();
}

/* ---------- particles / texts / flights ---------- */
function drawFx(c) {
  for (const p of FX.parts) {
    const k = p.age / p.life, al = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
    c.globalAlpha = Math.max(0, al);
    if (p.kind === 'conf') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.color; c.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size); c.restore(); }
    else if (p.kind === 'heart') { c.fillStyle = p.color; const s = p.size; c.beginPath(); c.moveTo(p.x, p.y + s * 0.9); c.bezierCurveTo(p.x - s * 1.6, p.y - s * 0.2, p.x - s * 0.8, p.y - s * 1.3, p.x, p.y - s * 0.4); c.bezierCurveTo(p.x + s * 0.8, p.y - s * 1.3, p.x + s * 1.6, p.y - s * 0.2, p.x, p.y + s * 0.9); c.fill(); }
    else if (p.kind === 'ring') { c.strokeStyle = p.color; c.lineWidth = 1.4; c.beginPath(); c.ellipse(p.x, p.y, p.size, p.size * 0.42, 0, 0, TAU); c.stroke(); }
    else if (p.kind === 'stalk') { const dx = Math.cos(p.rot) * p.size, dy = Math.sin(p.rot) * p.size; c.strokeStyle = p.color; c.lineWidth = 1.8; c.beginPath(); c.moveTo(p.x - dx, p.y - dy); c.lineTo(p.x + dx, p.y + dy); c.stroke(); }   /* a plain segment: no save/restore per stalk */
    else { circ(c, p.x, p.y, p.size, p.color); }
  }
  c.globalAlpha = 1;
  for (const f of FX.fly) {
    const e = easeOut(f.age / f.dur), tx = f.tgt.x, ty = f.tgt.y + f.dy;
    drawItem(c, f.t, lerp(f.x0, tx, e), lerp(f.y0, ty, e) - Math.sin(e * Math.PI) * 16, 0.95 * (1 - e * 0.35));
  }
  for (const t of FX.texts) {
    const k = t.age / t.life, al = k > 0.65 ? 1 - (k - 0.65) / 0.35 : 1, pop = 1 + Math.max(0, 1 - t.age * 7) * 0.5;
    c.globalAlpha = Math.max(0, al);
    txt(c, t.str, t.x, t.y, t.size * pop, t.color, 'rgba(30,20,5,.88)');
  }
  c.globalAlpha = 1;
}

/* ---------- frame ---------- */
const drawList = [];
function inView(x, y, m) { return x > view.x0 - m && x < view.x1 + m && y > view.y0 - m && y < view.y1 + m; }

function render() {
  if (!S) return;
  const c = ctx, z = cam.zoom * dpr, t = T.t;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#2f7d3a'; c.fillRect(0, 0, cv.width, cv.height);
  const shx = FX.shake ? rnd(-1, 1) * FX.shake : 0, shy = FX.shake ? rnd(-1, 1) * FX.shake : 0;
  cam.sx = vw / 2 + cam.ox + shx; cam.sy = vh / 2 + cam.oy + shy;
  c.setTransform(z, 0, 0, z, (cam.sx - cam.x * cam.zoom) * dpr, (cam.sy - cam.y * cam.zoom) * dpr);
  view.x0 = cam.x - cam.sx / cam.zoom; view.x1 = cam.x + (vw - cam.sx) / cam.zoom;
  view.y0 = cam.y - cam.sy / cam.zoom; view.y1 = cam.y + (vh - cam.sy) / cam.zoom;

  if (GFX.ground) drawGround(c); else { c.fillStyle = grassPat; c.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0); }   /* grass, paths, pebbles, flowers, ponds: baked chunks (07_ground.js) */
  if (GFX.ducks) drawDucks(c, t);

  /* ground-level plates */
  drawZonePlate(c, W.market, P.zone === W.market, null, null);
  drawItem(c, 'coin', W.market.zx, W.market.zy - 3, 1.5);
  for (const pr of allProcs()) if (pr.st.built) drawZonePlate(c, pr, P.zone === pr, pr.inType, pr.outType, pr.exType);
  for (const f of W.fields) if (S.ch[f.ch].unlocked && inView((f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2, 260)) drawField(f);
  if (WX.fields.length) drawCovers(c, t);
  for (const pd of W.pads) drawPadPlate(c, pd);

  if (TREAS.on && inView(TREAS.x, TREAS.y, 60)) drawTreasure(c, t);
  if (RUSH.on) { const k = 1 + Math.sin(t * 14) * 0.06, R = pHRad() * k; ell(c, P.x, P.y, R, R * 0.62, 'rgba(255,210,63,.2)'); c.strokeStyle = 'rgba(255,240,150,.8)'; c.lineWidth = 2.5; c.stroke(); }

  /* y-sorted layer */
  drawList.length = 0;
  for (const tr of W.trees) if (inView(tr.x, tr.y, 70)) drawList.push({ y: tr.y, k: 0, o: tr });
  for (let i = 0; i < CHAINS.length; i++) {
    for (let k = 0; k < 2; k++) {
      const pr = W.procs[i][k];
      if (pr.st.built) drawList.push({ y: pr.y + pr.h / 2, k: 1, o: pr });
    }
    if (CHAINS[i].cover && !S.ch[i].unlocked) drawList.push({ y: CHAINS[i].cover.y1 + 40, k: 6, o: i });
  }
  if (W.ev) { drawList.push({ y: W.ev.y + W.ev.h / 2, k: 1, o: W.ev }); drawList.push({ y: HANUK.y, k: 9, o: null }); }
  for (const pd of W.pads) if (pd.kind === 'build' && pd.shown > 0.05) { const pr = W.procs[pd.ch][pd.k]; drawList.push({ y: pr.y + pr.h / 2, k: 2, o: pr }); }
  drawList.push({ y: W.market.y + W.market.h / 2, k: 3, o: W.market });
  for (const l of lamps()) if (lampShown(l) && inView(l.x, l.y, 60)) drawList.push({ y: l.y, k: 10, o: l });
  drawList.push({ y: P.y, k: 4, o: P });
  for (const cr of PEST.crows) if (cr.on && inView(cr.x, cr.y, 60)) drawList.push({ y: cr.y, k: 11, o: cr });
  if (S.baby) for (const i in S.baby) if (babyPen(i)) { const a = babyLive(i); if (inView(a.x, a.y, 70)) drawList.push({ y: a.y, k: 15, o: i }); }
  for (const d of decoList()) if (!d.hid && d !== PLC.from && inView(d.x, d.y - 30, 80)) drawList.push({ y: d.y, k: 14, o: d });
  if (DOG.on && inView(DOG.x, DOG.y, 60)) drawList.push({ y: DOG.y, k: 13, o: DOG });
  if (PEST.fox.on && inView(PEST.fox.x, PEST.fox.y, 60)) drawList.push({ y: PEST.fox.y, k: 12, o: PEST.fox });
  for (const w of W.workers) drawList.push({ y: w.y, k: 5, o: w });
  for (const cu of W.customers) drawList.push({ y: cu.y, k: 7, o: cu });
  for (const o of W.orders) drawList.push({ y: o.y, k: 7, o });
  for (const cr of W.crates) drawList.push({ y: cr.y, k: 8, o: cr });
  drawList.sort((a, b) => a.y - b.y);
  for (const e of drawList) {
    switch (e.k) {
      case 0: drawTree(c, e.o); break;
      case 1: drawProc(e.o, false); break;
      case 2: drawProc(e.o, true); break;
      case 3: drawMarket(c, e.o); break;
      case 4: drawLoad(c, P); if (hasTractor()) { drawTractor(c, P); const y0 = P.y; P.y -= 12; drawPerson(c, P, heroLook()); P.y = y0; } else drawPerson(c, P, heroLook()); drawSlash(c, P); break;
      case 5: { if (e.o.rest) drawRestBubble(c, e.o, t); const ch = CHAINS[e.o.ch]; if ((e.o.role === 'c1' || e.o.role === 'c2') && hasCarts()) drawCart(c, e.o); if (e.o.role === 'm') { drawPerson(c, e.o, { s: 0.95, body: '#34445c', hatc: '#ffd23f', hatd: '#00000033', pants: '#252c38', skin: SKINS[e.o.id % 4] }); drawMgrTag(c, e.o); break; } drawPerson(c, e.o, { s: 0.88, body: ch.vest, hatc: e.o.role === 'h' ? '#f2c230' : e.o.role === 'c1' ? '#47a7ff' : '#a56cf0', hatd: '#00000033', pants: '#4a4f66', skin: SKINS[e.o.id % 4] }); break; }
      case 6: drawCoverSign(c, e.o); break;
      case 9: drawHanukkiah(c); break;
      case 10: drawLamp(c, e.o, t); break;
      case 11: drawCrow(c, e.o, t); break;
      case 12: drawFox(c, e.o); break;
      case 13: drawDog(c, e.o, t); break;
      case 15: drawBaby(c, CHAINS[e.o].animal, babyLive(e.o), S.baby[e.o], t); break;
      case 14: drawDeco(c, e.o.t, e.o.x, e.o.y); break;
      case 7: drawPerson(c, e.o, { s: 0.9, body: e.o.col, pants: '#4a4f66', skin: SKINS[e.o.skin], hatc: e.o.col, hatd: '#00000033' }); break;
      case 8: drawCrate(c, e.o); break;
    }
  }
  /* light: cloud shadows over the land, then warm sun and soft corners in screen space; labels stay crisp above */
  drawCloudShadows(c, t); drawLight();   /* page layers, see 07_ground.js */
  /* overlay in world space */
  for (const pd of W.pads) drawPadLabel(c, pd);
  for (const pr of allProcs()) if (pr.st.built && pr.spawn >= 1) drawProcBadge(c, pr);
  drawHerdSigns(c); drawMastery(c);   /* stars and today's x2 (08_mastery.js) */
  if (W.ev) drawBunting(c);
  for (const o of W.orders) drawOrderBubble(c, o);
  if (FAIR.left > 0) {   /* fair flag over the market */
    const m = W.market, y = m.y - 112 + Math.sin(T.t * 3) * 3;
    c.save(); c.translate(m.x, y);
    c.fillStyle = '#7a4a22'; c.fillRect(-1.5, 0, 3, 34);
    c.fillStyle = '#ff5b7a'; rr(c, -40, -18, 80, 30, 10); c.fill();
    drawItem(c, FAIR.item, -22, -3, 1.05); txt(c, '×3', 12, -2, 16, '#fff', null);
    c.restore();
  }
  if (UI.tg) drawArrow(c, UI.tg.x, UI.tg.y, 58, '#ffd23f');
  else if (P.zone !== W.market && W.orders.some(o => o.st === 'wait' && P.carry.some(it => it.t === o.t || it.t === o.t2))) drawArrow(c, W.market.zx, W.market.zy, 64, '#7ad7ff');
  if (W.crates.length) drawArrow(c, W.crates[0].x, W.crates[0].y, 76, '#ff7ab8');
  const pt = pestTarget(); if (pt) drawArrow(c, pt.x, pt.y, 90, '#ff5b4a');   /* crows or a fox: run there */
  const wt = pt ? null : wxTarget(); if (wt) drawArrow(c, wt.x, wt.y, 90, WX.type === 'heat' ? '#ff8a3d' : '#7cc8ff');
  if (TREAS.on && !pt && !wt) drawArrow(c, TREAS.x, TREAS.y, 90, '#ffb35c');
  else if (!pt && !wt) { const bt = babyTarget(); if (bt) drawArrow(c, bt.x, bt.y, 90, '#ff8fb0'); }
  drawFx(c);

  drawNight(c, t);   /* the hour of the day and its lights (07_sky.js) */
  drawPestGlow(c); drawBolt(c); drawGoldFind(c); drawGhost(c, t);
  /* screen space */
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawRegionTint(c); drawWeather(c, t); drawWx(c, t);   /* the region's look (06_regions.js) */
  for (const k of FX.coins) {
    if (k.age < 0) continue;
    const e = k.age / k.dur, ee = e * e * (3 - 2 * e);
    const tx = UI.coinX, ty = UI.coinY;
    drawItem(c, 'coin', lerp(k.x0, tx, ee), lerp(k.y0, ty, ee) - Math.sin(ee * Math.PI) * k.arc, 1.15 - ee * 0.3);
  }
  if (joy.on) {
    c.globalAlpha = 0.9;
    circ(c, joy.ox, joy.oy, 54, 'rgba(255,255,255,.14)'); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.55)'; c.stroke();
    circ(c, joy.ox + joy.x * 40, joy.oy + joy.y * 40, 24, 'rgba(255,255,255,.55)');
    c.globalAlpha = 1;
  }
}
