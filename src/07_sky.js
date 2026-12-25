/* ===== 07 sky: a day on the farm =====
   A full day lasts DAY_LEN seconds of play: bright morning and noon, a warm golden hour, a blue night when the
   workshop windows, the market and the lamp posts along the roads light up and fireflies come out, then a pink dawn.
   It is only a look: nothing in the economy changes at night, and the night is never so dark that the farm is hard
   to read. Everything is drawn with a handful of fills and pre-rendered glow sprites, and nothing is allocated per frame. */
const DAY_LEN = 420, DAY_START = 0.08;   /* 7 minutes; the game opens in the morning */
let skyT = 0, skyOverride = -1;          /* skyOverride: a fixed phase for tests and screenshots */
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function dayPhase() { return skyOverride >= 0 ? skyOverride : (DAY_START + skyT / DAY_LEN) % 1; }
/* how dark (0..1) and how golden (0..1) the light is at this point of the day */
function skyLight(ph) {
  const night = smooth(0.58, 0.68, ph) * (1 - smooth(0.88, 0.96, ph));
  const gold = smooth(0.48, 0.57, ph) * (1 - smooth(0.6, 0.66, ph));
  const dawn = smooth(0.88, 0.92, ph) * (1 - smooth(0.93, 0.99, ph));
  return { night, gold, dawn };
}
const SKY = { night: 0, gold: 0, dawn: 0 };
function updateSky(dt) { skyT += dt; const l = skyLight(dayPhase()); SKY.night = l.night; SKY.gold = l.gold; SKY.dawn = l.dawn; }

/* a soft round glow, rendered once and drawn many times */
let glowSpr = null;
function glowSprite() {
  if (glowSpr) return glowSpr;
  const s = 128, cv = document.createElement('canvas'); cv.width = cv.height = s;
  const c = cv.getContext('2d'), g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,214,130,0.95)'); g.addColorStop(0.35, 'rgba(255,180,80,0.45)'); g.addColorStop(1, 'rgba(255,160,60,0)');
  c.fillStyle = g; c.fillRect(0, 0, s, s);
  glowSpr = cv;
  /* an ImageBitmap stays on the GPU: drawing a small canvas 40 times a frame can re-upload it every time */
  if (typeof createImageBitmap === 'function') createImageBitmap(cv).then(bm => { glowSpr = bm; }).catch(() => {});
  return glowSpr;
}

/* lamp posts along the roads: every ~300 px, beside the road, away from buildings and fields; worked out once */
function lamps() {
  if (W._lamps) return W._lamps;
  /* every workshop's footprint counts, built or not: a lamp must never stand where a building will go */
  const out = [], blocked = (x, y) =>
    W.procs.some(ch => ch.some(pr => x > pr.fp.x0 - 40 && x < pr.fp.x1 + 40 && y > pr.fp.y0 - 60 && y < pr.fp.y1 + 30)) ||
    (W.ev && x > W.ev.x - W.ev.w / 2 - 40 && x < W.ev.x + W.ev.w / 2 + 40 && y > W.ev.y - W.ev.h / 2 - 60 && y < W.ev.y + W.ev.h / 2 + 30) ||
    W.fields.some(f => x > f.x0 - 30 && x < f.x1 + 30 && y > f.y0 - 30 && y < f.y1 + 30) ||
    W.pads.some(p => Math.hypot(p.x - x, p.y - y) < 70) || Math.hypot(W.market.x - x, W.market.y - y) < 160;
  for (const p of PATHS) for (let j = 0; j < p.length - 1; j++) {
    const [ax, ay] = p[j], [bx, by] = p[j + 1], L0 = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / L0, ny = (bx - ax) / L0;
    for (let d = 150; d < L0 - 60; d += 300) {
      const x = ax + (bx - ax) * d / L0 + nx * 30, y = ay + (by - ay) * d / L0 + ny * 30;
      if (!blocked(x, y) && !out.some(l => Math.hypot(l.x - x, l.y - y) < 220)) out.push({ x, y, ch: chainAt(x, y) });
    }
  }
  return (W._lamps = out);
}
/* which locked district (if any) a point lies in, so its lamps stay hidden until it opens */
function chainAt(x, y) { for (let i = 0; i < CHAINS.length; i++) { const v = CHAINS[i].cover; if (v && x > v.x0 && x < v.x1 && y > v.y0 && y < v.y1) return i; } return -1; }
const lampShown = l => l.ch < 0 || S.ch[l.ch].unlocked;

function drawLamp(c, l, t) {
  const on = SKY.night > 0.15;
  ell(c, l.x, l.y + 2, 7, 2.6, 'rgba(0,0,0,.18)');
  c.fillStyle = '#4a3f3a'; c.fillRect(l.x - 1.6, l.y - 34, 3.2, 35); c.fillRect(l.x - 5, l.y - 2, 10, 3);
  c.fillStyle = '#3a312d'; c.fillRect(l.x - 6, l.y - 39, 12, 3);
  rr(c, l.x - 4.5, l.y - 47, 9, 9, 2.5); c.fillStyle = on ? '#ffe9a8' : '#cfd7da'; c.fill();
  c.fillStyle = '#3a312d'; c.beginPath(); c.moveTo(l.x - 6, l.y - 47); c.lineTo(l.x, l.y - 52); c.lineTo(l.x + 6, l.y - 47); c.closePath(); c.fill();
  if (on) circ(c, l.x, l.y - 42.5, 2.2 + Math.sin(t * 9 + l.x) * 0.2, '#fff6d8');
}

/* the tint of the hour and, at night, the lights: drawn in world space right after the world */
function drawNight(c, t) {
  const n = SKY.night, gd = SKY.gold, dw = SKY.dawn;
  if (n < 0.01 && gd < 0.01 && dw < 0.01) return;
  const x0 = -cam.sx / cam.zoom + cam.x, y0 = -cam.sy / cam.zoom + cam.y, w = vw / cam.zoom, h = vh / cam.zoom;
  if (gd > 0.01) { c.fillStyle = 'rgba(255,150,60,' + (0.16 * gd) + ')'; c.fillRect(x0, y0, w, h); }
  if (dw > 0.01) { c.fillStyle = 'rgba(255,170,190,' + (0.12 * dw) + ')'; c.fillRect(x0, y0, w, h); }
  if (n < 0.01) return;
  /* multiply by a moonlit blue: colours stay rich, the scene really gets darker */
  c.save(); c.globalCompositeOperation = 'multiply';
  c.fillStyle = 'rgb(' + Math.round(255 - 165 * n) + ',' + Math.round(255 - 145 * n) + ',' + Math.round(255 - 95 * n) + ')'; c.fillRect(x0, y0, w, h);
  c.restore();
  /* lights */
  const spr = glowSprite();
  c.save(); c.globalCompositeOperation = 'lighter';
  const glow = (x, y, r, a) => { if (x < x0 - r || x > x0 + w + r || y < y0 - r || y > y0 + h + r) return; c.globalAlpha = a * n; c.drawImage(spr, x - r, y - r, r * 2, r * 2); };
  for (const l of lamps()) if (lampShown(l)) { glow(l.x, l.y - 42, 16, 0.9); glow(l.x, l.y - 10, 62 + Math.sin(t * 3 + l.x) * 2, 0.42); }   /* the lamp, and its pool of light */
  for (const ch of W.procs) for (const pr of ch) if (pr.st.built) glow(pr.x, pr.y + pr.h * 0.05, Math.max(pr.w, pr.h) * 0.42, pr.working ? 0.55 : 0.32);   /* lit windows */
  for (const d of decoList()) { const g = DECO_GLOW[d.t]; if (g && !d.hid) glow(d.x + (g[3] || 0), d.y - g[1], g[0], g[2]); }
  glow(W.market.x, W.market.y, 95, 0.4);
  if (W.ev) glow(HANUK.x, HANUK.y - 30, 60, 0.75);
  glow(P.x, P.y - 16, 58, 0.4);   /* the player's lantern */
  /* fireflies over the meadows: each drifts on its own loop and blinks */
  for (let i = 0; i < 26; i++) {
    const fx = x0 + ((hash2(i, 1, 7) * w + Math.sin(t * 0.4 + i) * 40 + w) % w), fy = y0 + ((hash2(i, 2, 9) * h + Math.cos(t * 0.33 + i * 1.7) * 30 + h) % h);
    const blink = Math.max(0, Math.sin(t * (1.3 + hash2(i, 3, 5)) + i * 2.1));
    if (blink > 0.2) { c.globalAlpha = n * blink; c.drawImage(spr, fx - 7, fy - 7, 14, 14); }
  }
  c.restore();
}

/* the sound of the hour (01_core.js Sfx.amb): what is near the player is worked out twice a second */
const FIRE_STYLES = { house: 1, smoke: 1, cauldron: 1, stand: 1 };
let ambFire = 0, ambWet = false, ambScan = 0;
function ambTick(dt) {
  ambScan -= dt;
  if (ambScan <= 0) {
    ambScan = 0.5; ambFire = 0; ambWet = regionNow().weather === 'rain' || wxGo('storm') || wxGo('rain');
    for (let i = 0; i < CHAINS.length; i++) for (let k = 0; k < 2; k++) {
      const pr = W.procs[i][k];
      if (!pr.st.built || !FIRE_STYLES[pr.style]) continue;
      const d = Math.hypot(pr.x - P.x, pr.y - P.y);
      if (d < 280) ambFire = Math.max(ambFire, Math.min(1, (pr.working ? 0.6 : 0) + 0.6 * (pr.heat || 0)) * (1 - d / 280));
    }
  }
  Sfx.amb(dt, SKY.night, SKY.dawn, ambFire, ambWet);
}
