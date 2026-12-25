/* ===== 09 main: input, save/load, loop, boot ===== */
const joy = { id: null, on: false, ox: 0, oy: 0, x: 0, y: 0 };
const keys = {};
let running = false, paused = false, lastTs = 0, saveT = 0, hiddenAt = 0;

function readInput() {
  if (inp.ov) return;
  let x = 0, y = 0;
  if (keys.ArrowLeft || keys.KeyA) x -= 1;
  if (keys.ArrowRight || keys.KeyD) x += 1;
  if (keys.ArrowUp || keys.KeyW) y -= 1;
  if (keys.ArrowDown || keys.KeyS) y += 1;
  if (x || y) { const l = Math.hypot(x, y); x /= l; y /= l; }
  if (joy.on) {
    const m = Math.hypot(joy.x, joy.y);
    if (m > 0.12) { const k = Math.min(1, (m - 0.12) / 0.78) / m; x = joy.x * k; y = joy.y * k; }
  }
  inp.x = x; inp.y = y;
}
function releaseInput() { joy.id = null; joy.on = false; joy.x = joy.y = 0; for (const k in keys) keys[k] = false; }

const tap = { id: null, x: 0, y: 0, t: 0 };   /* a short press that barely moves is a tap on a building (08_mini.js) */
cv.addEventListener('pointerdown', e => {
  tap.id = e.pointerId; tap.x = e.clientX; tap.y = e.clientY; tap.t = Date.now();
  if (joy.id !== null) return;
  joy.id = e.pointerId; joy.on = true; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = joy.y = 0;
  try { cv.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
  Sfx.init();
  e.preventDefault();
});
cv.addEventListener('pointermove', e => {
  if (e.pointerId !== joy.id) return;
  const R = 54;
  let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy;
  const d = Math.hypot(dx, dy);
  if (d > R) { const k = (d - R) / d; joy.ox += dx * k; joy.oy += dy * k; dx = dx / d * R; dy = dy / d * R; }
  joy.x = dx / R; joy.y = dy / R;
});
const endPtr = e => { if (e.pointerId === joy.id) { joy.id = null; joy.on = false; joy.x = joy.y = 0; } };
cv.addEventListener('pointerup', e => {
  if (tap.id === e.pointerId && Date.now() - tap.t < 400 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 12) onWorldTap(e.clientX, e.clientY);
  tap.id = null; endPtr(e);
});
cv.addEventListener('pointercancel', endPtr);
cv.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('keydown', e => {
  if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'Space') e.preventDefault();
  keys[e.code] = true;
  if (e.code === 'KeyR' && running) rushStart();
  if (e.code === 'KeyU' || e.code === 'KeyE') { if (running) setShop(!UI.shopOpen); }
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
window.addEventListener('blur', releaseInput);

/* ---------- save / load ---------- */
/* the app was updated over an older build: say the progress is still there */
function appUpdated() {
  const ab = window.BREAD_APP && +window.BREAD_APP.build;
  if (!ab) return;
  if (S.appBuild && ab > S.appBuild && S.totalEarned > 0) setTimeout(() => toast(L('Игра обновлена. Весь прогресс на месте!'), 'good'), 1200);
  if (S.appBuild !== ab) { S.appBuild = ab; saveGame(); }
}
function saveGame() {
  if (!S) return;
  try { S.saved = Date.now(); localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* storage may be unavailable */ }
  cloudPush(false);
  boardPush(false);
}

/* ---------- cloud save: a second copy of the same JSON, used only where the page may use the db capability ---------- */
const Cloud = { ref: null, db: null, user: null, uid: null, state: 'off', hold: false, busy: false, lastPush: 0, kind: '' };   /* kind: 'claude' page db or 'fb' Firebase in the app */
/* leaderboard: one small shared document per player, board/<id>; names are never stored, the page resolves them from ids */
const Board = { busy: false, off: false, lastPush: 0, sig: '' };
function boardPush(force) {
  if (!Cloud.db || !Cloud.uid || Board.off || Board.busy || Cloud.hold || !S || !S.intro) return;
  const now = Date.now();
  if (!force && now - Board.lastPush < 60000) return;
  const gold = S.gold || 0, earned = Math.max(0, Math.floor(S.totalEarned || 0));
  const sig = gold + ':' + earned;
  if (!force && sig === Board.sig) return;
  const body = { v: 1, gold, earned, rank: gold * 1e13 + Math.min(earned, 1e13 - 1), t: now };
  if (Cloud.kind === 'fb') body.name = cleanName(S.name);   /* the app has no accounts: players pick a name */
  Board.busy = true; Board.lastPush = now;
  const ref = Cloud.db.doc('board/' + Cloud.uid);
  Promise.resolve().then(() => ref.set(body)).then(
    () => { Board.sig = sig; },
    e => {
      const c = e && e.code;
      if (c === 'invalid_argument' || c === 'revoked' || c === 'quota_exceeded' || c === 'not_granted' || c === 'capability_disabled' || c === 'capability_removed') Board.off = true;
    }
  ).then(() => { Board.busy = false; });
}
let localSaveAt = 0;
function progCmp(a, b) {
  const pa = a.prestiges || 0, pb = b.prestiges || 0;
  if (pa !== pb) return pa > pb ? 1 : -1;
  const ra = a.runEarned || 0, rb = b.runEarned || 0;
  return ra === rb ? 0 : ra > rb ? 1 : -1;
}
function cloudLine() {
  return Cloud.state === 'on' ? L('в облаке и на устройстве') : Cloud.state === 'err' ? L('на устройстве (облако не отвечает)') : L('на устройстве');
}
function cloudPush(force) {
  if (!Cloud.ref || Cloud.hold || Cloud.busy || !S || !S.intro) return;
  const now = Date.now();
  if (!force && now - Cloud.lastPush < 30000) return;
  let body;
  try { body = { v: 1, saved: S.saved || now, json: JSON.stringify(S) }; } catch (e) { return; }
  Cloud.busy = true; Cloud.lastPush = now;
  const ref = Cloud.ref;
  Promise.resolve().then(() => ref.set(body)).then(
    () => { Cloud.state = 'on'; },
    e => {
      const c = e && e.code;
      if (c === 'invalid_argument' || c === 'revoked' || c === 'quota_exceeded' || c === 'not_granted' || c === 'capability_disabled' || c === 'capability_removed') { Cloud.ref = null; Cloud.state = 'off'; }
      else Cloud.state = 'err';
    }
  ).then(() => { Cloud.busy = false; });
}
function titleInfo() {
  if (S.intro) { $('playLabel').textContent = L('Продолжить'); $('startInfo').textContent = L('Накоплено $') + fmt(S.money) + L(' · золото: ') + S.gold; }
}
/* saves from before the two extra districts: their end-of-list goals now point into the new content */
/* repair anything a damaged or hand-edited save (or backup code) could break: numbers, levels, region, cooldowns */
function sanitizeSave() {
  const num = (v, lo, hi, d) => (typeof v === 'number' && isFinite(v) ? clamp(v, lo, hi) : d);
  for (const k of ['money', 'totalEarned', 'runEarned', 'gold', 'prestiges', 'time']) S[k] = num(S[k], 0, Number.MAX_VALUE, 0);
  S.rg = Math.floor(num(S.rg, 0, 1e6, 0));
  S.lv = Math.floor(num(S.lv, 1, LV_MAX, 1)); S.xp = num(S.xp, 0, 1e12, 0); S.ltn = Math.floor(num(S.ltn, 0, 1e9, 0));
  if (!S.upg || typeof S.upg !== 'object') S.upg = {};
  let refund = 0;
  for (const id in S.upg) {
    const u = UPGM[id]; if (!u) continue;
    const v = Math.floor(num(S.upg[id], 0, 1e6, 0));
    if (v > u.max && u.hire) for (let l = u.max; l < v; l++) refund += u.costF(l);   /* workers hired above today's smaller cap are paid back */
    S.upg[id] = Math.min(v, u.max);
  }
  if (refund > 0 && isFinite(refund)) { S.money += refund; setTimeout(() => toast(L('Команда стала меньше: возвращено $') + fmt(refund), 'good'), 1600); }
  if (!S.mg || typeof S.mg !== 'object' || Array.isArray(S.mg)) S.mg = {};
  const now = Date.now();
  for (const k in S.mg) { const t = S.mg[k]; if (typeof t !== 'number' || !isFinite(t) || t > now + 5000) delete S.mg[k]; }   /* the clock went back: playable again */
  if (!S.stats || typeof S.stats !== 'object') S.stats = newState().stats;
  if (!S.mgs || typeof S.mgs !== 'object' || Array.isArray(S.mgs)) S.mgs = {};
  for (const k in S.mgs) { const r = S.mgs[k]; if (!r || typeof r !== 'object' || !/^\d+_[01f]$/.test(k)) { delete S.mgs[k]; continue; } r.s = Math.floor(num(r.s, 0, 3, 0)); r.b = Math.floor(num(r.b, 0, 999, 0)); }
  if (!S.alb || typeof S.alb !== 'object' || Array.isArray(S.alb)) S.alb = {};
  for (const k in S.alb) { const v = Math.floor(num(S.alb[k], 0, 9999, 0)); if (v < 1 || !ALB_ITEMS.includes(k)) delete S.alb[k]; else S.alb[k] = v; }
  S.albMiss = Math.floor(num(S.albMiss, 0, 1e9, 0));
  S.deco = (Array.isArray(S.deco) ? S.deco : []).filter(d => d && DECOM[d.t] && Number.isFinite(d.x) && Number.isFinite(d.y) && Math.abs(d.x) < WORLD.x1 && Math.abs(d.y) < WORLD.y1).slice(0, DECO_MAX).map(d => ({ t: d.t, x: d.x, y: d.y }));
  if (!S.baby || typeof S.baby !== 'object' || Array.isArray(S.baby)) S.baby = {};
  if (!S.raised || typeof S.raised !== 'object' || Array.isArray(S.raised)) S.raised = {};
  const penOk = k => CHAINS[k] && CHAINS[k].animal && CHAINS[k].animal !== 'fish';
  for (const k in S.baby) { const b = S.baby[k]; if (!penOk(k) || !b || typeof b !== 'object') { delete S.baby[k]; continue; } S.baby[k] = { n: Math.floor(num(b.n, 0, 999, 0)), c: Math.floor(num(b.c, 0, BABY_CARES - 1, 0)), w: num(b.w, 0, 90, 0) }; }
  for (const k in S.raised) { const v = Math.floor(num(S.raised[k], 0, 9999, 0)); if (v < 1 || !penOk(k)) delete S.raised[k]; else S.raised[k] = v; }
  if (!S.decoBag || typeof S.decoBag !== 'object' || Array.isArray(S.decoBag)) S.decoBag = {};
  for (const k in S.decoBag) { const v = Math.floor(num(S.decoBag[k], 0, 999, 0)); if (v < 1 || !DECOM[k]) delete S.decoBag[k]; else S.decoBag[k] = v; }
  if (!S.fitGot || typeof S.fitGot !== 'object' || Array.isArray(S.fitGot)) S.fitGot = {};
  if (typeof S.fit !== 'string' || !FITM[S.fit] || !fitGot(S.fit)) S.fit = 'farmer';
  if (!S.mgDay || typeof S.mgDay !== 'object' || typeof S.mgDay.d !== 'string' || typeof S.mgDay.key !== 'string') S.mgDay = { d: '', key: '' };
  for (const k of ['burned', 'bought', 'ordRush', 'ordBulk', 'ordMiss', 'mgPlayed', 'scared', 'pecked', 'foxStole']) S.stats[k] = Math.floor(num(S.stats[k], 0, 1e12, 0));
}
function migrateSave(sv) {
  if ((sv.gv | 0) < 2) S.goal = Math.min(S.goal, 18);
  if ((sv.gv | 0) < 3 && S.goal >= 24) S.goal = 24;   /* sixth district (sunflower oil) added before the golden-ear goal */
  S.gv = 3;
  if (!sv.seen) introSeed(); else if (!sv.paced) introSeedNew();
  S.paced = 1;
  if (sv.lv === undefined) lvSeed();
  sanitizeSave();   /* saves from before levels get the level their progress earned */   /* saves from before intro cards: only things they have not met yet get one */
}
function loadSave(sv) {
  S = newState(); mergeInto(S, sv); migrateSave(sv);
  Sfx.set(S.sound); Sfx.music(S.music !== false); syncSoundBtn();
  resetRuntime(); buildWorld();
  UI.dm = S.money;
  setShop(false); camSnap(); cam.ox = cam.oy = 0;
  localSaveAt = sv.saved || 0;
  if (S.stats.harvested > 0) { UI.hintOn = false; $('hint').classList.add('off'); }
  titleInfo();
}
function askCloudLoad(remote) {
  showModal(L('Найдено облачное сохранение'),
    L('<p class="how">В облаке прогресс дальше: накоплено <b>$') + fmt(remote.money || 0) + L('</b>, золотых колосьев: <b>') + (remote.gold || 0) + L('</b>. Загрузить его? Игра на этом устройстве будет заменена.</p>'),
    [
      { label: L('Загрузить'), cls: 'main', fn: () => { loadSave(remote); Cloud.hold = false; } },
      { label: L('Оставить мою игру'), fn: () => { Cloud.hold = false; cloudPush(true); } },
    ]);
}
async function cloudInit(attempt) {
  try {
    const cl = window.claude, fbc = window.BREAD_APP && window.BREAD_APP.firebase;
    let db, user;
    if (cl && typeof cl.use === 'function') { db = await cl.use('db'); user = await cl.use('user'); Cloud.kind = 'claude'; }
    else if (fbc && fbc.apiKey && fbc.projectId) { const f = await fireOpen(fbc); db = f.db; user = f.user; Cloud.kind = 'fb'; }
    else return;
    if (!db || !user) return;
    const uid = await user.id();
    if (!uid) return;
    Cloud.db = db; Cloud.user = user; Cloud.uid = uid;
    const ref = db.doc('data/users/' + uid + '/save');
    const snap = await Promise.race([ref.get(), new Promise((_, rej) => setTimeout(() => rej({ code: 'timeout' }), 10000))]);
    let remote = null;
    if (snap.exists) {
      try { const o = JSON.parse(snap.data().json); if (o && o.v === 1 && o.ch) remote = o; } catch (e) { /* unreadable cloud copy */ }
    }
    Cloud.ref = ref; Cloud.state = 'on';
    let adopted = false;
    if (remote && (remote.saved || 0) > localSaveAt) {
      if (!running) { loadSave(remote); adopted = true; }
      else if (progCmp(remote, S) > 0) { Cloud.hold = true; askCloudLoad(remote); }
    }
    if (!adopted && !Cloud.hold) cloudPush(true);
    if (!Cloud.hold) boardPush(true);
  } catch (e) {
    if (attempt < 4) setTimeout(() => cloudInit(attempt + 1), 20000);
  }
}
function loadSaved() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw);
    return o && o.v === 1 && o.ch ? o : null;
  } catch (e) { return null; }
}
function offlineGain(sec) { return S.autoRate * Math.min(sec, 4 * 3600) * uval('offl'); }
function applyOffline(sec) {
  if (sec < 60) return;
  const gain = offlineGain(sec);
  if (gain >= 1) { giftMoney(gain); showOffline(sec, gain); }
}
function resetAll() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
  const keep = { prem: Object.assign({}, S.prem || {}), gbuy: S.gbuy | 0, name: S.name || '' };
  S = newState(); S.intro = true;
  S.prem = keep.prem; S.gbuy = keep.gbuy; S.name = keep.name;
  Sfx.set(S.sound); Sfx.music(S.music !== false); syncSoundBtn();
  resetRuntime(); buildWorld();
  UI.dm = 0; UI.hintOn = true; $('hint').classList.remove('off');
  setShop(false); camSnap();
  localSaveAt = 0; Cloud.hold = false;
  saveGame(); cloudPush(true); boardPush(true);
}

/* ---------- loop ---------- */
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
  lastTs = ts;
  readInput();
  if (running && !paused) update(dt);
  updateCamera(dt);
  render();
  uiFrame(dt);
  if (running) { saveT += dt; if (saveT > 8) { saveT = 0; saveGame(); } }
}
function startGame() {
  Sfx.init();
  $('start').classList.add('off');
  document.body.classList.remove('intro');
  if (running) return;
  running = true;
  const away = (Date.now() - (S.saved || Date.now())) / 1000;
  if (S.intro) applyOffline(away);
  S.intro = true;
  if (S.stats.harvested > 0) { UI.hintOn = false; $('hint').classList.add('off'); }
}

function boot(data) {
  const restored = !!(data && data.v === 1 && data.ch);
  const saved = restored ? data : loadSaved();
  S = newState();
  if (saved) { mergeInto(S, saved); migrateSave(saved); }
  localSaveAt = saved ? (saved.saved || 0) : 0;
  Sfx.set(S.sound); Sfx.music(S.music !== false);
  buildWorld();
  resize();
  makeGrass();
  camSnap();
  cam.ox = cam.oy = 0;
  uiInit();
  dailyInit();
  monetInit();
  UI.dm = S.money;
  $('hint').textContent = window.matchMedia && matchMedia('(pointer:coarse)').matches ? L('Води пальцем по экрану, чтобы бегать') : L('Бегай: WASD или стрелки, либо тяни мышью');
  titleInfo();
  $('bPlay').addEventListener('click', startGame);
  { const g = $('grains'); if (g) for (let i = 0; i < 16; i++) {   /* golden grains drifting down behind the title */
    const e = document.createElement('i'); e.style.left = (i * 6.3 + Math.random() * 4) + '%';
    e.style.animationDuration = (7 + Math.random() * 6) + 's'; e.style.animationDelay = (-Math.random() * 12) + 's';
    e.style.transform = 'scale(' + (0.6 + Math.random() * 0.7) + ')'; g.appendChild(e);
  } }
  try {
    if (document.fonts && document.fonts.load) {
      document.fonts.load('900 16px Nunito').catch(() => {});
      document.fonts.load('900 16px Unbounded').catch(() => {});
    }
  } catch (e) { /* ignore */ }
  appUpdated();
  if (restored) startGame();
  requestAnimationFrame(frame);
  cloudInit(0);
}

document.addEventListener('visibilitychange', () => {
  Sfx.music();   /* music stops in the background */
  if (document.hidden) { hiddenAt = Date.now(); releaseInput(); saveGame(); cloudPush(true); boardPush(true); notifSchedule(); return; }
  notifClear();   /* back in the game: no reminders needed */
  if (running && hiddenAt) { const away = (Date.now() - hiddenAt) / 1000; hiddenAt = 0; if (away > 45) applyOffline(away); }
});
window.addEventListener('pagehide', () => { saveGame(); cloudPush(true); boardPush(true); });

if (/[?&]debug/.test(location.search)) {
  window.__g = {
    get S() { return S; }, get OBST() { return OBST; }, PRESTIGE_BASE, W, P, inp, BO, FX, inc, GOALS, UPG, UPGM, CHAINS, ITEMS, WORLD, setMix, mixMove, newOrder, ORD, FAIR, startFair, buyPerk, goldFree, pval, drawItem, drawPerson, syncWorkers, GFX, GB, EV, evTick, openEvent, allProcs, notifPlan, notifSchedule, notifClear, giftTime, notifAsk, Sfx, pSpeed, pCap, cSpeed, cCap, wSpeed, wCap, openAch, achCheck, achCount, achAllDone, buzz, Cloud, Board, cloudInit, openBoard, xferMake, xferAsk, cleanName, openDaily, dailyState, dq, claimDaily, claimQuest, dayKey,
    PACE, paceAsk, paceBusy, paceCard, paceTick, known, MEETS: INTROS, drawBaby, BABY, babyBorn, babyCare, babyTarget, babyLive, babyTap, babyName, herdMult, raised, updateBabies,
    WX, wxStart, wxTarget, wxReset, wxPick, wxGrow, wxHeat, updateWx,
    DECO, DECOM, PLC, decoFits, decoPick, decoCost, decoScore, decoTip, decoSync, decoAway, decoTap, placeStart, placeDone, placeStop, scareNear, orderTip, get DSOL() { return DSOL; },
    RUSH, rushAdd, rushStart, updateRush, DOG, TREAS, treasSpawn, treasTake, dogPet, GF, goldRoll, goldFind, albCount, albMult, ALB_ITEMS, openAlbum, FITS, fitGot, fitWear, fitCheck, heroLook,
    update, updateAnimals, troughRect, PEST, spawnCrows, spawnFox, pestTarget, pestsReset, updatePests, mgStars, mgRecord, mgFeatured, mgStarOf, mgMaster, MGKEYS, mgPlayable, mgStarTotal, procRate, get mgFeatKey() { return mgFeatKey; }, SKY, lamps, camFly, CAMFLY, updateCamera, camSnap, toast, banner, cam, setSky: v => { skyOverride = v; updateSky(0); }, dayPhase, surfaceAt, slideCollide, mudPools, SPECIES, spawnCrate, loadSave, sanitizeSave, newState, loadHeavy, loadSpeedMult, orderKind, orderTip, orderFor, orderDone, regionMod, regionGrow, regionModText, heatStep, burn, tend, supplyStep, exSource, itemW, cam, worldToScreen, onWorldTap, openMini, craftOf, penTarget, MG_CRAFT, miniFinish, miniClose, MINI, MG, REGIONS, regionNow, regionGoal, ltMake, ltInfo, ltTick, render, planRoute, buyUpg, upgCost, upgVisible, upgMaxed, startGame, goalInfo, resetAll, doPrestige, prestigeGain,
    saveGame, setShop, sinkFor, pCap, wCap, priceMult, applyBoost, spawnCrate, openMenu, openPrestige, applyOffline,
    setPaused: v => { paused = v; }, setRunning: v => { running = v; },
    addXP, xpNeed, lvMult, lvTitle, ltMake, ltInfo, lvSeed, lvCard, openLevel, goalInfo,
    bkCode, bkParse, bkMake, bkAsk, bkUse, appUpdated,
    INTRO, INTROS, introTick, introOpen, introClose, introUpg, introExplain, introSeed, upgCard, distCard, buildCard, hireCard, upgKey,
  };
}

const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) { try { hot.snapshot(() => JSON.parse(JSON.stringify(S))); } catch (e) { /* ignore */ } }
if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});
