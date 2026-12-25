'use strict';
(function(){
/* >>> 01_core.js */
/* ===== 01 core: helpers, formatting, sound ===== */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const rndi = (a, b) => Math.floor(rnd(a, b + 1));
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeBack = t => { t = clamp(t, 0, 1); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const $ = id => document.getElementById(id);

function mkRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SUF = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp'];
function fmt(n) {
  if (!isFinite(n) || n < 0) n = 0;
  n = Math.floor(n);
  if (n < 1000) return String(n);
  let i = 0, v = n;
  while (v >= 1000 && i < SUF.length - 1) { v /= 1000; i++; }
  let s = v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2);
  if (+s >= 1000 && i < SUF.length - 1) { s = '1'; i++; }
  if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
  return s + SUF[i];
}
function fmtDur(sec) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  if (h > 0) return h + L(' ч ') + m + L(' мин');
  if (m > 0) return m + L(' мин ') + s + L(' с');
  return s + L(' с');
}

/* ---- Sound (tiny WebAudio synth, no assets) ---- */
/* short vibrations on phones (Capacitor Haptics in the app, navigator.vibrate in Android browsers; iPhone browsers have none) */
const VIB = { tap: 10, ok: [12, 50, 18], big: [25, 60, 35, 60, 50] };
const canBuzz = () => !!(navigator.vibrate || (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()));
function buzz(kind) {
  try {
    if (typeof S === 'undefined' || !S || S.vib === false) return;
    const C = window.Capacitor, H = C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.Haptics;
    if (H) { H.impact({ style: kind === 'big' ? 'HEAVY' : kind === 'ok' ? 'MEDIUM' : 'LIGHT' }); return; }
    if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(VIB[kind] || 10);   /* browsers refuse before the first tap */
  } catch (e) { /* no vibration here */ }
}
const Sfx = (() => {
  let ac = null, master = null, on = true;
  const last = {};
  function init() {
    try {
      if (ac) { if (ac.state === 'suspended') { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); } return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = 0.26;
      master.connect(ac.destination);
      setTimeout(() => music(), 0);
    } catch (e) { ac = null; }
  }
  function tone(f, d, type, vol, f2, delay) {
    if (!ac || !on) return;
    try {
      const t0 = ac.currentTime + (delay || 0);
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(f, t0);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + d);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.3, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      o.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + d + 0.03);
    } catch (e) { /* ignore */ }
  }
  const defs = {
    pop: p => tone(430 * p, 0.09, 'triangle', 0.22, 740 * p),
    coin: p => { tone(1046 * p, 0.07, 'square', 0.06); tone(1568 * p, 0.12, 'square', 0.06, null, 0.055); },
    drop: () => tone(250, 0.08, 'sine', 0.22, 150),
    tick: p => tone(620 * p, 0.04, 'sine', 0.1),
    buy: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.15, 'triangle', 0.2, null, i * 0.07)),
    unlock: () => [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.22, 'triangle', 0.22, null, i * 0.08)),
    goal: () => [659, 880, 1175].forEach((f, i) => tone(f, 0.16, 'triangle', 0.2, null, i * 0.08)),
    boost: () => { tone(300, 0.35, 'sawtooth', 0.08, 900); tone(900, 0.2, 'triangle', 0.16, null, 0.3); },
    err: () => tone(150, 0.16, 'sawtooth', 0.1, 95),
    whoosh: () => tone(200, 0.2, 'sine', 0.1, 600),
    caw: () => { tone(560, 0.16, 'sawtooth', 0.07, 380); tone(540, 0.18, 'sawtooth', 0.06, 360, 0.22); },
    thunder: () => { tone(90, 0.9, 'sawtooth', 0.09, 32); tone(62, 1.3, 'triangle', 0.16, 28, 0.08); },
    bark: () => { tone(420, 0.07, 'square', 0.07, 260); tone(480, 0.08, 'square', 0.07, 250, 0.13); },
    yip: () => { tone(900, 0.09, 'triangle', 0.12, 1400); tone(1100, 0.12, 'triangle', 0.1, 700, 0.13); },
  };
  const gap = { pop: 28, coin: 45, drop: 40, tick: 55, buy: 80, unlock: 200, goal: 200, boost: 200, err: 250, whoosh: 120, caw: 600, yip: 500, bark: 400, thunder: 1500 };
  const VIBMAP = { unlock: 'big', goal: 'ok', buy: 'ok', boost: 'ok', err: 'tap' };
  function play(n, p) {
    const now = performance.now();
    if (now - (last[n] || 0) < (gap[n] || 50)) return;
    last[n] = now;
    if (VIBMAP[n]) buzz(VIBMAP[n]);   /* vibration has its own switch, independent of sound */
    if (!ac || !on) return;
    if (defs[n]) defs[n](p || 1);
  }

  /* ---- background music: a quiet generated loop (C – G – Am – F), never the same twice ---- */
  let mGain = null, mWant = false, mRun = false, mNext = 0, mStep = 0, mTimer = 0, seed = 7;
  const CHORDS = [[48, 60, 64, 67], [43, 59, 62, 67], [45, 60, 64, 69], [41, 60, 65, 69]];
  const PENTA = [72, 74, 76, 79, 81, 84, 86];
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const rnd2 = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  let mel = 3;
  function note(m, t, d, type, vol) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(hz(m), t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(mGain); o.start(t); o.stop(t + d + 0.05);
  }
  function mTick() {
    if (!mRun || !ac) return;
    const e8 = 60 / 88 / 2;   /* eighth notes at 88 bpm */
    try {
      while (mNext < ac.currentTime + 0.4) {
        const ch = CHORDS[Math.floor(mStep / 8) % 4], s = mStep % 8, t = mNext;
        if (s === 0 || s === 4) note(ch[0] - 12, t, e8 * 3.6, 'triangle', 0.5);
        note(ch[1 + (s % 3)], t, e8 * 1.6, 'sine', s % 2 ? 0.13 : 0.18);
        if (s % 2 === 0 && rnd2() < 0.55) {
          mel = Math.max(0, Math.min(PENTA.length - 1, mel + Math.round((rnd2() - 0.5) * 3)));
          note(PENTA[mel], t, e8 * (rnd2() < 0.3 ? 3.5 : 1.8), 'triangle', 0.16);
        }
        mNext += e8; mStep++;
      }
    } catch (e) { /* audio hiccup: try again next tick */ }
  }
  function music(v) {
    if (v !== undefined) mWant = !!v;
    const go = mWant && on && !!ac && !document.hidden;
    if (go === mRun) return;
    mRun = go;
    if (go) {
      if (!mGain) { mGain = ac.createGain(); mGain.gain.value = 0.11; mGain.connect(master); }
      mGain.gain.cancelScheduledValues(ac.currentTime); mGain.gain.setValueAtTime(0.11, ac.currentTime);
      mNext = ac.currentTime + 0.12; mTick(); mTimer = setInterval(mTick, 120);
    } else {
      clearInterval(mTimer);
      if (mGain) mGain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.15);
    }
  }

  /* ---- the sound of the farm: birds by day, a rooster at dawn, crickets and an owl at night, crackling ovens close by,
     rain in the rainy region. All synthesized; one call per frame only reads numbers and schedules the next sound. ---- */
  let aGain = null, noise = null, rainSrc = null, rainG = null, aT = { bird: 1, crk: 0.5, owl: 12, fire: 0.2 }, roosted = false;
  const AMB = { birds: 0, crickets: 0, owls: 0, fire: 0, rooster: 0 };   /* counts, for tests */
  function aOut() { if (!aGain) { aGain = ac.createGain(); aGain.gain.value = 0.55; aGain.connect(master); } return aGain; }
  function blip(f, f2, d, type, vol, delay) {   /* a short tone into the ambience bus */
    const t0 = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + d);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.02, d * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g); g.connect(aOut()); o.start(t0); o.stop(t0 + d + 0.03);
  }
  function noiseBuf() {
    if (noise) return noise;
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noise;
  }
  function crackle(vol) {   /* a log pops in the oven */
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t0 = ac.currentTime, d = 0.03 + Math.random() * 0.05;
    s.buffer = noiseBuf(); f.type = 'bandpass'; f.frequency.value = 1800 + Math.random() * 2500; f.Q.value = 1.4;
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    s.connect(f); f.connect(g); g.connect(aOut()); s.start(t0, Math.random() * 0.8, d + 0.02);
  }
  function rain(v) {
    if (v > 0 && !rainSrc) {
      rainSrc = ac.createBufferSource(); rainSrc.buffer = noiseBuf(); rainSrc.loop = true;
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
      rainG = ac.createGain(); rainG.gain.value = 0.0001;
      rainSrc.connect(f); f.connect(rainG); rainG.connect(aOut()); rainSrc.start();
    }
    if (rainG) rainG.gain.setTargetAtTime(v > 0 ? 0.05 * v : 0.0001, ac.currentTime, 0.6);
    if (v <= 0 && rainSrc && rainG.gain.value < 0.0005) { try { rainSrc.stop(); } catch (e) { /* ignore */ } rainSrc = null; rainG = null; }
  }
  const R = (a, b) => a + Math.random() * (b - a);
  /* night, dawn: 0..1 light from the sky; fire: 0..1 how hot and close the nearest oven is; wet: rain falling */
  function amb(dt, night, dawn, fire, wet) {
    if (!ac || !on || document.hidden || ac.state !== 'running') { if (rainG && ac) rain(0); return; }
    try {
      const day = 1 - night;
      aT.bird -= dt; aT.crk -= dt; aT.owl -= dt; aT.fire -= dt;
      if (aT.bird <= 0) {
        aT.bird = R(1.4, 4.5) / Math.max(0.15, day * (wet ? 0.4 : 1) + dawn);
        if (day > 0.4 && Math.random() < day) {
          AMB.birds++;
          const f = R(2600, 3800), v = 0.012 + 0.012 * dawn;
          if (Math.random() < 0.5) { const n = 2 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) blip(f, f * R(1.1, 1.3), 0.07, 'sine', v, i * 0.11); }
          else for (let i = 0; i < 6; i++) blip(f * 1.2, f * 1.25, 0.035, 'sine', v * 0.8, i * 0.045);
        }
      }
      if (night > 0.3 && aT.crk <= 0) {
        aT.crk = R(0.55, 1.2); AMB.crickets++;
        const f = R(4300, 4900), v = 0.008 * night;
        for (let i = 0; i < 3; i++) blip(f, 0, 0.022, 'sine', v, i * 0.05);
      }
      if (night > 0.7 && aT.owl <= 0) {
        aT.owl = R(18, 36); AMB.owls++;
        blip(410, 360, 0.32, 'sine', 0.04); blip(400, 350, 0.2, 'sine', 0.03, 0.55); blip(400, 340, 0.42, 'sine', 0.035, 0.82);
      } else if (aT.owl <= 0) aT.owl = R(6, 12);
      if (dawn > 0.5 && !roosted) {   /* the rooster greets the morning, once */
        roosted = true; AMB.rooster++;
        [[560, 760, 0.16], [760, 700, 0.14], [880, 820, 0.22], [820, 560, 0.5]].forEach(([a, b, d], i) => blip(a, b, d, 'sawtooth', 0.018, i * 0.17 + (i > 2 ? 0.08 : 0)));
      } else if (dawn < 0.05 && night < 0.05) roosted = false;
      if (fire > 0.05 && aT.fire <= 0) { aT.fire = R(0.05, 0.35) / (0.4 + fire); AMB.fire++; crackle(0.05 * fire); }
      rain(wet ? 1 : 0);
    } catch (e) { /* audio hiccup */ }
  }
  return { init, play, set: v => { on = !!v; music(); }, music, playing: () => mRun, amb, AMB };
})();

/* >>> 01_i18n.js */
/* ===== 01 languages: Russian (source text), English, Hebrew (right-to-left) =====
   Every Russian string in the code goes through L(); dictionaries live in 01_i18n_dict.js (generated by i18n/gen.py).
   Choice order: ?lang= in the URL, the player's own choice, Russian for players who already had a save, then the phone language. */
const LANGS = { ru: 'Русский', en: 'English', he: 'עברית' };
const LANG_KEY = 'bread-empire-lang';
const LANG = (() => {
  const q = /[?&]lang=(ru|en|he)\b/.exec(location.search);
  if (q) return q[1];
  try {
    const s = localStorage.getItem(LANG_KEY);
    if (LANGS[s]) return s;
    if (localStorage.getItem('bread-empire-v1')) return 'ru';   /* existing players keep the language they started with */
  } catch (e) { /* storage blocked */ }
  const n = String((navigator.languages && navigator.languages[0]) || navigator.language || 'en').toLowerCase();
  if (/^(he|iw)/.test(n)) return 'he';
  if (/^(ru|uk|be|kk)/.test(n)) return 'ru';
  return 'en';
})();
const RTL = LANG === 'he';
const ARW = RTL ? ' ← ' : ' → ';   /* "from → to" reads the other way in Hebrew */
function L(s) {
  if (LANG === 'ru') return s;
  const d = I18N[LANG], t = d && d[s];
  return t === undefined ? s : t;
}
function setLang(l) {
  if (!LANGS[l] || l === LANG) return;
  try { localStorage.setItem(LANG_KEY, l); } catch (e) { /* ignore */ }
  try { saveGame(); } catch (e) { /* not started yet */ }
  location.reload();
}
/* static page text: title, buttons, labels written in the HTML */
function i18nDom() {
  const root = document.documentElement;
  root.lang = LANG; root.dir = RTL ? 'rtl' : 'ltr';
  if (LANG === 'ru') return;
  document.title = L(document.title);
  const h1 = document.querySelector('#start h1');
  if (h1) h1.innerHTML = L(h1.innerHTML.trim());
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walk.nextNode()) nodes.push(walk.currentNode);
  for (const n of nodes) {
    const t = n.nodeValue.trim();
    if (t && /[А-Яа-яЁё]/.test(t)) { const tr = L(t); if (tr !== t) n.nodeValue = n.nodeValue.replace(t, tr); }
  }
  document.querySelectorAll('[aria-label]').forEach(e => e.setAttribute('aria-label', L(e.getAttribute('aria-label'))));
}
const langButtons = () => '<div class="langs">' + Object.keys(LANGS).map(k => '<button class="lg' + (k === LANG ? ' on' : '') + '" data-lang="' + k + '">' + LANGS[k] + '</button>').join('') + '</div>';

/* >>> 01_i18n_dict.js */
/* generated by i18n/gen.py: do not edit by hand */
const I18N = {
  en: {
" ч ": " h ",
" мин": " min",
" мин ": " min ",
" с": " s",
"Пшеница": "Wheat",
"Мука": "Flour",
"Хлеб": "Bread",
"Клубника": "Strawberries",
"Джем": "Jam",
"Торт": "Cake",
"Тыква": "Pumpkin",
"Пюре": "Purée",
"Пирог": "Pie",
"Цветы": "Flowers",
"Мёд": "Honey",
"Медовик": "Honey cake",
"Какао": "Cocoa",
"Шоколад": "Chocolate",
"Трюфели": "Truffles",
"Подсолнух": "Sunflower",
"Семечки": "Seeds",
"Масло": "Oil",
"Пшеничное поле": "Wheat Field",
"Мельница": "Mill",
"Пекарня": "Bakery",
"Ягодная поляна": "Berry Glade",
"Ягоды": "Berries",
"Джемоварня": "Jam Kitchen",
"Кондитерская": "Cake Shop",
"Тыквенная ферма": "Pumpkin Farm",
"Тыквы": "Pumpkins",
"Пресс для пюре": "Purée Press",
"Пирожковая": "Pie Shop",
"Цветочный луг": "Flower Meadow",
"Пасека": "Apiary",
"Медовая пекарня": "Honey Bakery",
"Какао-плантация": "Cocoa Plantation",
"Шоколадный чан": "Chocolate Vat",
"Конфетная фабрика": "Candy Factory",
"Подсолнечное поле": "Sunflower Field",
"Подсолнухи": "Sunflowers",
"Сушилка семечек": "Seed Dryer",
"Маслобойня": "Oil Mill",
"Сборщик": "Picker",
"Курьер": "Courier",
"Грузчик": "Porter",
"Турбо-ботинки": "Turbo Boots",
"Двойной доход": "Double Income",
"Супер-рост": "Super Growth",
"Бодрая команда": "Pumped Team",
"Мешок монет": "Bag of Coins",
"Доход ×2": "Income ×2",
"Скорость бега": "Running Speed",
"Быстрее бегаешь по ферме": "Run faster around the farm",
"Рюкзак": "Backpack",
"Больше товара за одну ходку": "More goods per trip",
" шт": " pcs",
"Скорость косы": "Scythe Speed",
"Срезаешь урожай чаще": "Harvest more often",
"/с": "/s",
"Размах косы": "Scythe Reach",
"Достаёшь до дальних колосьев": "Reach crops farther away",
"Скорость команды": "Team Speed",
"Все помощники бегают быстрее": "All helpers run faster",
"Грузоподъёмность": "Carrying Capacity",
"Помощники носят больше за раз": "Helpers carry more per trip",
"Реклама": "Advertising",
"Больше денег за каждую продажу": "More money for every sale",
"Бонус-ящики": "Bonus Crates",
"Падают с неба чаще": "Fall from the sky more often",
"раз в ": "every ",
"Ночная смена": "Night Shift",
"Доход, пока тебя нет в игре": "Income while you are away",
"Удобрения": "Fertilizer",
"Урожай созревает быстрее": "Crops ripen faster",
"Больше грядок": "More Plots",
"Засеваем новые участки": "Plant new plots",
": скорость": ": speed",
"Перерабатывает быстрее": "Processes faster",
"Готовит быстрее": "Cooks faster",
"Сам срезает урожай и несёт дальше": "Harvests crops and carries them on",
"Возит ": "Carries ",
" на следующий этап": " to the next stage",
" на рынок": " to the market",
"Управляющий": "Manager",
"Следит за покупателями и сам готовит и приносит их заказы: ": "Watches the customers, then prepares and delivers their orders himself: ",
"Стартовый капитал": "Starting Capital",
"Новая ферма начинается с деньгами": "A new farm starts with money",
"Бездонный рюкзак": "Bottomless Backpack",
"Рюкзак вмещает больше": "The backpack holds more",
"Опытная команда": "Seasoned Team",
"Помощники бегают быстрее": "Helpers run faster",
"Мастера цехов": "Workshop Masters",
"Все цеха работают быстрее": "All workshops work faster",
"Щедрые покупатели": "Generous Customers",
"Больше чаевых, покупатели терпеливее": "Bigger tips, more patient customers",
"Открыть район": "Unlock district",
"Нанять ": "Hire ",
"Построено: ": "Built: ",
". Вези ": ". Bring ",
" сюда!": " here!",
"Новый район!": "New district!",
" ждёт этот товар": " needs this item",
"Склад полон": "Storage full",
"Привези сюда: ": "Bring here: ",
"Рюкзак полон": "Backpack full",
"Покупатель ждёт у рынка: ": "A customer is waiting at the market: ",
" чаевые": " tip",
"Не дождался…": "Gave up waiting…",
"Заказ: ": "Order: ",
"Ярмарка!": "Fair!",
" продаётся втрое дороже": " sells for triple",
"Ярмарка: ": "Fair: ",
" ×3 на ": " ×3 for ",
" с. Неси на рынок!": " s. Take it to the market!",
"Упал бонус-ящик! Беги за ним": "A bonus crate fell! Run for it",
"Беги по полю: коса срезает спелую пшеницу сама": "Run through the field: your scythe cuts ripe wheat by itself",
"Отнеси урожай на рынок и продай": "Take the harvest to the market and sell it",
"Встань на плиту «Сборщик»: помощник за $": "Stand on the «Picker» tile: a helper for $",
"Открой «Улучшения» и прокачай рюкзак или скорость": "Open «Upgrades» and level up your backpack or speed",
"Накопи $": "Save up $",
" и построй мельницу": " and build the mill",
"Неси пшеницу на мельницу, забирай муку": "Bring wheat to the mill, pick up the flour",
"Продай муку: она втрое дороже пшеницы": "Sell flour: it's worth triple the wheat",
" и построй пекарню": " and build the bakery",
"Муку в пекарню, хлеб на рынок": "Flour to the bakery, bread to the market",
"Найми курьера: он возит муку в пекарню": "Hire a courier: he carries flour to the bakery",
"Найми грузчика: он возит хлеб на рынок": "Hire a porter: he carries bread to the market",
"Найми троих сборщиков": "Hire three pickers",
" и открой «": " and unlock «",
"Построй «": "Build «",
"Заработай $": "Earn $",
" за одну ферму: это 10 золотых колосьев": " on one farm: that's 10 golden ears",
"Новая ферма даёт +": "A new farm gives +",
" золотых колосьев. Загляни на вкладку «Золото»": " golden ears. Check the «Gold» tab",
"Растим империю! Улучшай всё, что можно": "Grow the empire! Upgrade everything you can",
"Задание выполнено": "Task complete",
"РЫНОК": "MARKET",
"МАКС": "MAX",
"Герой": "Hero",
"Ферма": "Farm",
"Команда": "Team",
"Бизнес": "Business",
"Золото": "Gold",
"💎 Магазин": "💎 Shop",
"Меню": "Menu",
"<p class=\"how\"><b>Как играть.</b> Беги по полю: коса срезает спелый урожай. Неси его на рынок. Копи монеты и вставай на светящиеся плиты, чтобы строить, нанимать помощников и открывать районы. В «Улучшениях» всё качается за монеты.</p>": "<p class=\"how\"><b>How to play.</b> Run through the field: your scythe cuts ripe crops. Take them to the market. Save coins and stand on the glowing tiles to build, hire helpers and unlock districts. In «Upgrades» everything levels up for coins.</p>",
"<p class=\"how\">Стой на плите, пока она наполнится. Бонус-ящики дают ускорения. Прогресс сохраняется сам.</p>": "<p class=\"how\">Stay on a tile until it fills up. Bonus crates give boosts. Progress saves itself.</p>",
"<p class=\"stat\">Всего заработано: <b>$": "<p class=\"stat\">Total earned: <b>$",
"</b><br>Время в игре: <b>": "</b><br>Time played: <b>",
"</b><br>Золотых колосьев: <b>": "</b><br>Golden ears: <b>",
"</b><br>Сохранение: <b>": "</b><br>Save: <b>",
"Таблица лидеров": "Leaderboard",
"Звук: включён": "Sound: on",
"Звук: выключен": "Sound: off",
"Сбросить прогресс": "Reset progress",
"Закрыть": "Close",
" (ты)": " (you)",
"Ты": "You",
"Игрок": "Player",
"<p class=\"how\">Сначала золотые колосья, потом всего заработано.</p><div class=\"lb\"></div>": "<p class=\"how\">Golden ears first, then total earned.</p><div class=\"lb\"></div>",
"Загружаю…": "Loading…",
"Таблица работает, когда игра открыта в Claude под твоим аккаунтом. В этом окне её не видно.": "The leaderboard works when the game is open in Claude under your account. It isn't shown in this window.",
"Не удалось загрузить таблицу. Закрой окно и открой её ещё раз.": "Couldn't load the leaderboard. Close it and open it again.",
"Пока здесь никого нет.": "Nobody here yet.",
"Ты видишь таблицу, но твой результат в неё не записывается: у твоего доступа нет права записи.": "You can see the leaderboard, but your score isn't recorded: your access has no write permission.",
"Друзья появятся здесь, если поделиться страницей и дать им доступ «Contributor» (может изменять данные).": "Friends will show up here if you share the page and give them «Contributor» access (can change data).",
"Начать с нуля?": "Start from scratch?",
"<p class=\"how\">Все деньги, постройки, помощники и золотые колосья будут удалены. Это нельзя отменить.</p>": "<p class=\"how\">All money, buildings, helpers and golden ears will be deleted. This can't be undone.</p>",
"Да, сбросить": "Yes, reset",
"Отмена": "Cancel",
" за ферму, и получишь первый колос": " on one farm to get your first ear",
"Новая ферма?": "New farm?",
"<p class=\"how\">Ты получишь <b>+": "<p class=\"how\">You will get <b>+",
"</b> золотых колосьев. Каждый даёт <b>+": "</b> golden ears. Each one gives <b>+",
"%</b> ко всему доходу навсегда.</p><p class=\"how\">Деньги, постройки, помощники и улучшения сбросятся. Золото останется.</p>": "%</b> to all income forever.</p><p class=\"how\">Money, buildings, helpers and upgrades will reset. Gold stays.</p>",
"Начать заново": "Start over",
"Новая ферма!": "New farm!",
" золотых колосьев": " golden ears",
"Ещё поиграю": "Keep playing",
"С возвращением!": "Welcome back!",
"<p class=\"how\">Тебя не было <b>": "<p class=\"how\">You were away for <b>",
"</b>. Команда продолжала работать и заработала:</p><p class=\"big\">$": "</b>. Your team kept working and earned:</p><p class=\"big\">$",
"📺 Удвоить: +$": "📺 Double it: +$",
"Ещё +$": "Another +$",
"Забрать": "Collect",
"Отлично!": "Great!",
"Вся команда": "The whole team",
"\"><div class=\"mxh\"><b>Что продавать</b><span class=\"mxv\"></span></div><div class=\"mxbar\">": "\"><div class=\"mxh\"><b>What to sell</b><span class=\"mxv\"></span></div><div class=\"mxbar\">",
"нужна «": "needs «",
"сразу с поля": "straight from the field",
"<div class=\"mxf\">Помощники делят урожай в этой пропорции. Сырьё продаётся сразу, переработка дороже, но медленнее.</div></div>": "<div class=\"mxf\">Helpers split the harvest in this ratio. Raw goods sell right away; processing pays more but takes longer.</div></div>",
" с 1 шт. урожая": " per crop",
"</div><div class=\"gcap\">золотых колосьев · +": "</div><div class=\"gcap\">golden ears · +",
"% к доходу</div>": "% income</div>",
"<p>Начни новую ферму, и каждый колос навсегда добавит <b>+": "<p>Start a new farm and every ear adds <b>+",
"%</b> ко всему доходу. Деньги, постройки и улучшения сбросятся, золото останется.</p>": "%</b> to all income forever. Money, buildings and upgrades reset, gold stays.</p>",
"<div class=\"gnext\">Сейчас можно получить: <b>+": "<div class=\"gnext\">Available now: <b>+",
"<div class=\"gneed\">Заработано на этой ферме: $": "<div class=\"gneed\">Earned on this farm: $",
"<br>Следующий колос при $": "<br>Next ear at $",
"\" id=\"bPrestige\">Начать новую ферму</button></div>": "\" id=\"bPrestige\">Start a new farm</button></div>",
"<div class=\"sec\">Золотая лавка · свободно 🌟 <span id=\"gFree\"></span></div>": "<div class=\"sec\">Golden shop · free 🌟 <span id=\"gFree\"></span></div>",
"<div class=\"gnote\">Покупки остаются навсегда, на всех новых фермах. Бонус +": "<div class=\"gnote\">Purchases stay forever, on every new farm. The +",
"% за каждый колос при этом не уменьшается.</div>": "% per ear bonus is not reduced.</div>",
"<div class=\"empty\">Пока улучшать нечего. Строй и открывай новое!</div>": "<div class=\"empty\">Nothing to upgrade yet. Build and unlock new things!</div>",
"ур. ": "lv. ",
" · максимум": " · max",
"<div class=\"chip\">🎪 Ярмарка: ": "<div class=\"chip\">🎪 Fair: ",
"Золотой амбар": "Golden Barn",
"Весь доход ×2 навсегда, на всех фермах": "All income ×2 forever, on every farm",
"Все управляющие": "All Managers",
"Управляющий в каждом районе бесплатно, на всех фермах": "A free manager in every district, on every farm",
"Горсть колосьев": "Handful of Ears",
"+10 колосьев для Золотой лавки": "+10 ears for the Golden shop",
"Сноп колосьев": "Sheaf of Ears",
"+60 колосьев для Золотой лавки": "+60 ears for the Golden shop",
"Демо-реклама": "Demo ad",
"<p class=\"how\">В приложении здесь покажется короткий ролик (15–30 с), и за него игрок получит награду. Сейчас это демо: награда сразу.</p>": "<p class=\"how\">In the app a short video (15–30 s) plays here and the player gets a reward. This is a demo: the reward comes right away.</p>",
"Получить награду": "Get reward",
"Реклама загружается, попробуй через минуту": "The ad is loading, try again in a minute",
"Реклама сейчас недоступна": "Ads aren't available right now",
"Доход ×2!": "Income ×2!",
"на ": "for ",
" минут": " minutes",
"Потрать их в «Золотой лавке»": "Spend them in the «Golden shop»",
"Демо-покупка": "Demo purchase",
"<p class=\"how\">В приложении здесь откроется оплата Google Play или App Store (": "<p class=\"how\">In the app, Google Play or App Store payment opens here (",
"). Сейчас это демо для проверки: покупка бесплатная и действует только в твоей игре.</p>": "). This is a demo for testing: the purchase is free and only affects your game.</p>",
"Купить (демо)": "Buy (demo)",
"Магазин пока недоступен": "The shop isn't available yet",
"Покупка не прошла. Деньги не списаны.": "Purchase failed. You weren't charged.",
"Демо: в приложении здесь вернутся прошлые покупки": "Demo: in the app, past purchases are restored here",
"Покупки восстановлены": "Purchases restored",
"Покупок для восстановления нет": "No purchases to restore",
"Не удалось связаться с магазином": "Couldn't reach the store",
"<div class=\"gnote demo\">Демо-режим: его видишь только ты. В приложении здесь будут настоящая реклама и оплата.</div>": "<div class=\"gnote demo\">Demo mode: only you can see it. In the app this has real ads and payments.</div>",
"<div class=\"sec\">Бесплатно за рекламу</div>": "<div class=\"sec\">Free for watching an ad</div>",
"<div class=\"card prm\" id=\"adCard\"><div class=\"ic\">📺</div><div class=\"mid\"><div class=\"nm\">Доход ×2</div><div class=\"ef\"></div></div><button class=\"buy gb\" id=\"bAd\"><b></b></button></div>": "<div class=\"card prm\" id=\"adCard\"><div class=\"ic\">📺</div><div class=\"mid\"><div class=\"nm\">Income ×2</div><div class=\"ef\"></div></div><button class=\"buy gb\" id=\"bAd\"><b></b></button></div>",
"<div class=\"sec\">Покупки</div>": "<div class=\"sec\">Purchases</div>",
"<button class=\"lnk\" id=\"bRestore\">Восстановить покупки</button>": "<button class=\"lnk\" id=\"bRestore\">Restore purchases</button>",
"<div class=\"gnote\">Купленные колосья идут только в «Золотую лавку» и не меняют таблицу лидеров.</div>": "<div class=\"gnote\">Bought ears go only to the «Golden shop» and don't change the leaderboard.</div>",
"<div class=\"empty\">Магазин пока недоступен</div>": "<div class=\"empty\">The shop isn't available yet</div>",
"Смотреть": "Watch",
"Загрузка…": "Loading…",
"Действует ещё ": "Active for another ",
"Короткий ролик, и ": "A short video, and ",
" минут весь доход ×2": " minutes of ×2 income",
"Куплено": "Owned",
"в облаке и на устройстве": "in the cloud and on this device",
"на устройстве (облако не отвечает)": "on this device (cloud not responding)",
"на устройстве": "on this device",
"Продолжить": "Continue",
"Накоплено $": "Saved $",
" · золото: ": " · gold: ",
"Найдено облачное сохранение": "Cloud save found",
"<p class=\"how\">В облаке прогресс дальше: накоплено <b>$": "<p class=\"how\">The cloud has further progress: saved <b>$",
"</b>, золотых колосьев: <b>": "</b>, golden ears: <b>",
"</b>. Загрузить его? Игра на этом устройстве будет заменена.</p>": "</b>. Load it? The game on this device will be replaced.</p>",
"Загрузить": "Load",
"Оставить мою игру": "Keep my game",
"Води пальцем по экрану, чтобы бегать": "Drag your finger on the screen to run",
"Бегай: WASD или стрелки, либо тяни мышью": "Run: WASD or arrow keys, or drag with the mouse",
"Хлебная империя": "Bread Empire",
"Хлебная <span>империя</span>": "Bread <span>Empire</span>",
"ЗАДАНИЕ": "TASK",
"Улучшения": "Upgrades",
"Играть": "Play",
"Звук": "Sound",
"Доход ×2 за рекламу": "Income ×2 for an ad",
"+0/с": "+0/s",
"Выращивай, перерабатывай, продавай, нанимай помощников и строй империю": "Grow, process, sell, hire helpers and build an empire",
"День ": "Day ",
"Продай товары": "Sell goods",
"Собери урожай": "Harvest crops",
"Выполни заказы покупателей": "Fill customer orders",
"Заработай деньги": "Earn money",
"Открой бонус-ящики": "Open bonus crates",
"Купи улучшения": "Buy upgrades",
"Сделай: ": "Make: ",
"Задание дня выполнено! Забери награду": "Daily task done! Collect your reward",
"Все задания дня!": "All daily tasks done!",
"Подарок за вход": "Daily gift",
"день ": "day ",
" из 7": " of 7",
"Следующий подарок завтра. Не пропускай дни: на 7-й день колосья!": "Next gift tomorrow. Don't skip a day: day 7 gives golden ears!",
"Задания дня": "Daily tasks",
"Все 3 задания: ": "All 3 tasks: ",
"Новые задания каждый день.": "New tasks every day.",
"Ежедневно": "Daily",
"Нет связи с облаком. Проверь интернет.": "No connection to the cloud. Check your internet.",
"Код переноса": "Transfer code",
"На новом телефоне открой игру, Меню → «У меня есть код» и введи:": "On the new phone open the game, Menu → «I have a code», and enter:",
"Код работает 24 часа и только один раз.": "The code works for 24 hours and only once.",
"Готово": "Done",
"У меня есть код": "I have a code",
"Введи код со старого телефона. Игра на этом телефоне будет заменена.": "Enter the code from your old phone. The game on this phone will be replaced.",
"Код из 8 знаков": "The code has 8 characters",
"Код не найден или устарел": "Code not found or expired",
"Игра перенесена!": "Game moved!",
"Твоё имя": "Your name",
"Сохранить": "Save",
"Имя сохранено": "Name saved",
"Таблица лидеров появится, когда игра подключится к интернету.": "The leaderboard appears once the game connects to the internet.",
"Перенести на другой телефон": "Move to another phone",
"Торговец": "Trader",
"Земледелец": "Grower",
"Любимец покупателей": "Customer Favorite",
"Богач": "Tycoon",
"Заработай за всё время": "Earn in total",
"Счастливчик": "Lucky One",
"Прокачка": "Upgrader",
"Первооткрыватель": "Explorer",
"Открой районы": "Unlock districts",
"Большой начальник": "Big Boss",
"Найми управляющих": "Hire managers",
"Золотая жатва": "Golden Harvest",
"Начни новую ферму": "Start a new farm",
"Верный фермер": "Loyal Farmer",
"Дней подряд с подарком": "Days in a row with a gift",
"Ярмарочный день": "Fair Day",
"Продай товары на ярмарке": "Sell goods at a fair",
"Мастер: ": "Master: ",
"Новые достижения: ": "New achievements: ",
"Награды — золотые колосья для «Золотой лавки».": "Rewards are golden ears for the «Golden shop».",
"Достижения": "Achievements",
"Трактор": "Tractor",
"Ездишь на 35% быстрее и возишь в 1,5 раза больше": "Drive 35% faster and carry 1.5× more",
"есть": "yes",
"нет": "no",
"Тележки": "Carts",
"Курьеры и грузчики с тележками: на 50% быстрее, везут в 1,5 раза больше": "Couriers and porters get carts: 50% faster, carry 1.5× more",
"Музыка: включена": "Music: on",
"Музыка: выключена": "Music: off",
"Вибрация: включена": "Vibration: on",
"Вибрация: выключена": "Vibration: off",
"Ферма работает без тебя": "Your farm is working without you",
"Команда уже заработала $": "Your team has already earned $",
". Загляни забрать!": ". Come and collect it!",
"Ежедневный подарок ждёт": "Your daily gift is waiting",
"сегодня золотые колосья!": "golden ears today!",
"Уведомления: включены": "Notifications: on",
"Уведомления: выключены": "Notifications: off",
"Пончики": "Sufganiyot",
"Пончиковая": "Doughnut Stand",
"Ханука!": "Hanukkah!",
"Ханука": "Hanukkah",
"Пончиковая открылась у рынка": "A doughnut stand opened by the market",
"Задание Хануки!": "Hanukkah task done!",
"Ночь ": "Night ",
" из 8": " of 8",
"Праздник огней! Каждый вечер на ханукии у рынка загорается новая свеча.": "Festival of Lights! Every evening one more candle is lit on the hanukkiah by the market.",
"Пончиковая у рынка печёт суфганийот из муки": "The doughnut stand by the market makes sufganiyot from flour",
" и джема": " and jam",
". Помощники сами приносят продукты, а ты продаёшь пончики на рынке: сейчас один стоит $": ". Helpers bring the ingredients; you sell the doughnuts at the market. One is worth $",
"Задания Хануки": "Hanukkah tasks",
"Продай пончики": "Sell sufganiyot",
"Выключить предпросмотр Хануки": "Turn off Hanukkah preview",
"Предпросмотр Хануки (видишь только ты)": "Hanukkah preview (only you see it)",
" растёт на поле: собирай и неси дальше": " grows in the field: harvest it and carry it on",
"Каждый шаг переработки дороже: ": "Every processing step is worth more: ",
"Неси сюда: ": "Bring here: ",
"Получаешь: ": "You get: ",
" за штуку": " each",
" берётся в районе «": " comes from the «",
"Встань на круг у цеха: отдашь сырьё и заберёшь товар": "Stand on the circle by the workshop to drop off goods and pick up the product",
"Построено!": "Built!",
"Сам срезает спелый урожай": "Harvests ripe crops by himself",
"Несёт его в цех или на рынок": "Carries it to the workshop or the market",
"Забирает ": "Picks up ",
" из первого цеха": " from the first workshop",
"Везёт во второй цех": "Takes it to the second workshop",
" из второго цеха": " from the second workshop",
"Продаёт на рынке за тебя": "Sells at the market for you",
"Нанимай ещё на зелёных плитах, до ": "Hire more on the green tiles, up to ",
" в каждом районе": " in each district",
"Помощник": "Helper",
"Новое!": "New!",
"Покупатели": "Customers",
"Покупатель ждёт у рынка и показывает, что хочет": "A customer waits at the market and shows what they want",
"Принеси ему нужный товар": "Bring them the goods",
"Платит за товар и даёт щедрые чаевые": "Pays for the goods and tips generously",
"Не тяни: он ждёт не вечно": "Don't wait too long: they won't wait forever",
"Бонус-ящик": "Bonus crate",
"Иногда с неба падает ящик": "Now and then a crate drops from the sky",
"Добеги до него, пока не исчез": "Run to it before it disappears",
"Внутри ускорение, двойной доход или мешок монет": "Inside: a speed boost, double income or a bag of coins",
"Ярмарка": "Fair",
"Время от времени один товар продаётся втрое дороже": "From time to time one product sells for triple",
"Ярмарка недолгая: скорее вези этот товар на рынок": "The fair is short: hurry that product to the market",
"Что продавать": "What to sell",
"Ползунки решают, какую часть урожая перерабатывать": "Sliders decide how much of the harvest gets processed",
"Сырьё продаётся сразу, но дёшево": "Raw crops sell right away, but cheap",
"Переработанное дороже, но делается дольше": "Processed goods are worth more but take longer",
"Следит за покупателями своего района": "Watches his district's customers",
"Сам готовит и приносит их заказы": "Makes and delivers their orders by himself",
"Дорогой, но заменяет тебя у прилавка": "Expensive, but he runs the counter for you",
"Золотые колосья": "Golden ears",
"Начни новую ферму и получи золотые колосья": "Start a new farm and get golden ears",
"Каждый колос: +20% дохода навсегда": "Each ear: +20% income forever",
"Трать их в золотом магазине на вечные бонусы": "Spend them in the golden shop on permanent perks",
"Улучшения → Золото": "Upgrades → Gold",
"Больше ходок к рынку за минуту": "More trips to the market every minute",
"Меньше беготни: больше товара за одну ходку": "Less running: more goods per trip",
"Быстрее и больше: самое то для дальних районов": "Faster and bigger loads: perfect for far districts",
"Коса срезает урожай чаще": "The scythe cuts more often",
"Срезаешь всё вокруг, даже не подходя близко": "Cut everything around you without getting close",
"Помощники успевают больше ходок": "Helpers make more trips",
"Курьеры и грузчики возят больше и быстрее": "Couriers and porters carry more, faster",
"Помощник берёт больше за одну ходку": "A helper takes more per trip",
"Каждая продажа приносит больше монет": "Every sale brings more coins",
"Ящики с ускорениями падают чаще": "Boost crates drop more often",
"Ферма зарабатывает, даже когда ты не играешь": "The farm earns even when you're not playing",
"Урожай поспевает быстрее": "Crops ripen faster",
"Больше грядок: больше урожая с поля": "More beds: more harvest from the field",
"Цех выпускает больше товара в секунду": "The workshop makes more goods per second",
"Пешком": "On foot",
"Без тележки": "No cart",
"Сейчас": "Now",
"На тракторе": "By tractor",
"С тележкой": "With cart",
"Максимум": "Max",
"Сейчас: ": "Now: ",
" · максимум: ": " · max: ",
"Улучшение": "Upgrade",
"Дальше": "Next",
"Понятно!": "Got it!",
"Игра обновлена. Весь прогресс на месте!": "Game updated. All your progress is here!",
"Резервная копия": "Backup code",
"Восстановить из копии": "Restore from backup",
"Код скопирован": "Code copied",
"Выдели код и скопируй вручную": "Select the code and copy it by hand",
"Скопируй код и сохрани в заметках или отправь себе. Вставь его после переустановки или на другом телефоне: Меню → «Восстановить из копии».": "Copy the code and keep it in your notes or send it to yourself. Paste it after reinstalling or on another phone: Menu → «Restore from backup».",
"Скопировать": "Copy",
"Вставь код резервной копии. Игра на этом телефоне будет заменена.": "Paste your backup code. The game on this phone will be replaced.",
"Восстановить": "Restore",
"Код не подходит. Скопируй его целиком.": "That code doesn't work. Copy all of it.",
"Игра восстановлена!": "Game restored!",
"<br>Версия: <b>": "<br>Version: <b>",
"Новичок": "Newbie",
"Фермер": "Farmer",
"Мельник": "Miller",
"Пекарь": "Baker",
"Кондитер": "Pastry chef",
"Мастер": "Master",
"Купец": "Merchant",
"Магнат": "Tycoon",
"Барон": "Baron",
"Хлебный король": "Bread King",
"Хлебный император": "Bread Emperor",
"Новый уровень!": "Level up!",
"Уровень ": "Level ",
"Продай: ": "Sell: ",
"Купи уровни улучшений": "Buy upgrade levels",
"Подбери бонус-ящики": "Pick up bonus crates",
"Доход +2% навсегда · всего +": "Income +2% forever · total +",
"+1 золотой колос": "+1 golden ear",
"Новое звание: ": "New title: ",
"До следующего уровня: ": "Next level in: ",
"Максимальный уровень!": "Max level!",
"Бонус уровня: +": "Level bonus: +",
"% ко всем продажам навсегда": "% on every sale, forever",
"Как получить опыт": "How to get XP",
"Задания на карточке сверху: ": "Tasks on the card at the top: ",
"Ежедневные задания: ": "Daily quests: ",
"Достижения: ": "Achievements: ",
"Награды впереди": "Rewards ahead",
"<p class=\"stat\">Уровень: <b>": "<p class=\"stat\">Level: <b>",
"</b><br>Всего заработано: <b>$": "</b><br>Total earned: <b>$",
"Яйца": "Eggs",
"Майонез": "Mayonnaise",
"Сэндвичи": "Sandwiches",
"Молоко": "Milk",
"Сыр": "Cheese",
"Пицца": "Pizza",
"Шерсть": "Wool",
"Пряжа": "Yarn",
"Свитер": "Sweater",
"Рыба": "Fish",
"Копчёная рыба": "Smoked fish",
"Консервы": "Canned fish",
"Птичий двор": "Chicken Yard",
"Курицы": "Chickens",
"Майонезный цех": "Mayo Workshop",
"Сэндвичная": "Sandwich Shop",
"Молочная ферма": "Dairy Farm",
"Коровы": "Cows",
"Сыроварня": "Cheese Dairy",
"Пиццерия": "Pizzeria",
"Овечье пастбище": "Sheep Pasture",
"Овцы": "Sheep",
"Прядильня": "Spinning Mill",
"Ателье": "Tailor Shop",
"Рыбный пруд": "Fish Pond",
"Коптильня": "Smokehouse",
"Консервный завод": "Cannery",
"Курицы несут яйца: собирай и неси дальше": "Hens lay eggs: collect them and carry them on",
"Коровы дают молоко: собирай и неси дальше": "Cows give milk: collect it and carry it on",
"Овцы обрастают шерстью: стриги и неси дальше": "Sheep grow wool: shear it and carry it on",
"В пруду подрастает рыба: лови и неси дальше": "Fish grow in the pond: catch them and carry them on",
"Сытный корм": "Rich feed",
"Животные дают продукт быстрее": "Animals produce faster",
"Больше рыбы": "More fish",
"Больше животных": "More animals",
"Новые места в загоне": "New spots in the pen",
"Свинарник": "Pigsty",
"Свиньи": "Pigs",
"Колбасный цех": "Sausage works",
"Закусочная": "Snack bar",
"Конный двор": "Horse stable",
"Лошади": "Horses",
"Мельница овса": "Oat mill",
"Мюсли-бар": "Muesli bar shop",
"Свинина": "Pork",
"Колбаса": "Sausage",
"Хот-доги": "Hot dogs",
"Овёс": "Oats",
"Хлопья": "Flakes",
"Мюсли": "Muesli",
"Свиньи находят трюфели и мясо: собирай и неси дальше": "Pigs give pork: collect it and carry it on",
"Лошади едят и дают овёс: собирай и неси дальше": "Horses give oats: collect them and carry them on",
"Летний луг": "Summer meadow",
"Зимняя ферма": "Winter farm",
"Оазис в пустыне": "Desert oasis",
"Дождливые холмы": "Rainy hills",
"Новая область!": "New region!",
"Испытание: открой «": "Challenge: open «",
"Останови в зелёной зоне": "Stop in the green zone",
"Лови продукты в корзину": "Catch the goods in the basket",
"Жми на животных, пока не спрятались": "Tap the animals before they hide",
"Скоро снова: ": "Available again in: ",
"Попал!": "Hit!",
"Почти…": "Almost…",
"Мимо": "Miss",
"Нажми, чтобы остановить": "Tap to stop",
"Очки: ": "Score: ",
"Попаданий: ": "Hits: ",
"Результат: ": "Result: ",
"Заработано: ": "Earned: ",
"Отличная работа!": "Great job!",
"Устал: тяжёлый груз": "Tired: heavy load",
"Перегрев! Загляни в цех": "Overheating! Check the workshop",
"Подгорело!": "Burnt!",
"Закупка: ": "Bought in: ",
"Выносливость": "Stamina",
"Тяжёлые мешки меньше замедляют, усталость приходит позже": "Heavy sacks slow you less, and you tire later",
"Зона движется!": "The zone is moving!",
"⭐ = +3, камни = −1": "⭐ = +3, stones = −1",
"Быстрее!": "Faster!",
"Не трогай лису 🦊": "Don't tap the fox 🦊",
"Урожай растёт ": "Crops grow ",
"Животные ": "Animals ",
"Печи остывают быстрее": "Ovens cool faster",
"Печи перегреваются быстрее": "Ovens overheat faster",
"Цены ": "Prices ",
"Чаевые ": "Tips ",
"Покупатели терпеливее": "Customers are more patient",
"Покупатели спешат": "Customers are in a hurry",
"Скользкие дороги": "Slippery paths",
"Без особенностей": "No special effects",
"⚡ Срочный заказ: ": "⚡ Rush order: ",
"📦 Большой заказ: ": "📦 Big order: ",
"Штраф −$": "Fine −$",
"<p class=\"how\">Нажми на цех, чтобы сыграть в мини-игру и заработать. Печи и котлы греются без присмотра: заглядывай к ним, иначе подгорит. Тяжёлые мешки замедляют. ⚡ Срочные заказы платят вдвое, 📦 большие просят два товара. Каждая область меняет правила.</p>": "<p class=\"how\">Tap a workshop to play a mini-game and earn. Ovens and cauldrons heat up when left alone: check on them or the batch burns. Heavy sacks slow you down. ⚡ Rush orders pay double, 📦 big orders ask for two goods. Every region changes the rules.</p>",
"Мели зерно": "Grind the grain",
"Выпекай": "Bake",
"Вари и снимай пену": "Cook and skim the foam",
"Дави без перегрузки": "Press without overloading",
"Пряди нить": "Spin the thread",
"Копти ровно": "Smoke it evenly",
"Успокой пчёл и собери мёд": "Calm the bees and take the honey",
"Собери, не пугая животных": "Gather without scaring the animals",
"Держи жернов, отпусти в зелёной зоне. Убирай камни": "Hold the millstone, release in the green zone. Remove stones",
"Держи огонь в зелёной зоне, доставай румяное": "Keep the fire in the green zone, take out golden bakes",
"Огонь справа, пену снимай пальцем": "Heat on the right, skim foam with your finger",
"Держи давление в зелёной зоне, меняй банку": "Keep pressure in the green zone, swap the jar",
"Держи натяжение ровным, меняй катушку": "Keep the tension steady, swap the spool",
"Подкидывай дрова, двигай сырое, снимай готовое": "Add wood, move raw ones, take ready ones",
"Дым успокаивает пчёл, но не перестарайся": "Smoke calms the bees, but don't overdo it",
"Не торопись: частые касания пугают. Гладь животных": "Take it slow: fast taps scare them. Pet the animals",
"Этап ": "Stage ",
": быстрее!": ": faster!",
"Серия ×": "Streak ×",
"Камень! Жернов треснул": "A stone! The millstone cracked",
"Перемолото!": "Over-ground!",
"Камень убран": "Stone removed",
"Мешок: ": "Sack: ",
"Крупно": "Too coarse",
"Мелковато": "A bit too fine",
"Ветер": "Wind",
"Сгорело!": "Burnt!",
"Румяный!": "Golden!",
"Сойдёт": "It'll do",
"Сырое!": "Raw!",
"Жар": "Heat",
"Пригорело!": "Scorched!",
"Убежало!": "Boiled over!",
"Партия готова!": "Batch ready!",
"Огонь": "Heat",
"Узелок!": "A knot!",
"Твёрдый комок!": "A hard lump!",
"Нить порвалась!": "The thread snapped!",
"Пресс сорвало!": "The press burst!",
"Катушка полна!": "The spool is full!",
"Переливается!": "Overflowing!",
"Катушка готова!": "Spool done!",
"Полная банка!": "Full jar!",
"Неполная": "Not full",
"Ещё рано": "Too early",
"Натяжение": "Tension",
"Давление": "Pressure",
"Сквозняк раздул огонь!": "A draught fanned the fire!",
"Обуглилось!": "Charred!",
"Пересушено!": "Dried out!",
"Готово!": "Done!",
"Неровно": "Uneven",
"Дрова": "Wood",
"Жарко внизу!": "Too hot at the bottom!",
"Слишком много дыма: пчёлы улетели!": "Too much smoke: the bees flew off!",
"Оса прогнана": "Wasp chased off",
"Мало мёда": "Not enough honey",
"Ужалила!": "Stung!",
"Мёд!": "Honey!",
"Пчёлы злятся": "Bees are angry",
"Дым": "Smoke",
"Пчёлы улетели…": "The bees flew off…",
"Испугались!": "They got scared!",
"Битое яйцо!": "Cracked egg!",
"Испорчено!": "Spoiled!",
"Брыкается!": "It kicks!",
"Спокойно…": "Easy now…",
"Тревога": "Alarm",
"Подойди к загону, чтобы ухаживать за животными": "Walk up to the pen to tend the animals",
"серия +": "streak +",
"Жернова перегрелись!": "The millstones overheated!",
"Нагрев": "Heat",
"Мешай!": "Stir!",
"Скачок давления!": "Pressure spike!",
"Нить провисла!": "The thread went slack!",
"Сброс давления": "Pressure released",
"Клапан": "Valve",
"Гниль попала в пюре!": "Rot got into the purée!",
"Гниль убрана": "Rot removed",
"Незрелая!": "Unripe!",
"Пережарено!": "Over-roasted!",
"Брак в партии: ": "Defects left: ",
"Ровная обжарка": "Even roast",
"Недожарено": "Under-roasted",
"Чуть пережарено": "A bit over-roasted",
"Хорошее зерно!": "That was a good bean!",
"Чисто!": "Clean!",
"Высыпать": "Tap the drum to empty it",
"Убери брак": "Pick out the bad ones",
"Соус расслоился!": "The sauce split!",
"Банка готова!": "Jar done!",
"Масло ✓": "Oil ✓",
"Темп": "Pace",
"Яйца столкнулись!": "The eggs collided!",
"Битое — в сторону": "Cracked one set aside",
"Разбились в корзине!": "They broke in the basket!",
"Сыр испортился!": "The cheese spoiled!",
"Творог рассыпался": "The curd crumbled",
"Пересушен!": "Dried out!",
"Отжато": "Pressed",
"Головка сыра!": "A wheel of cheese!",
"Рано": "Too early",
"Оболочка лопнула!": "The casing burst!",
"Переполнено!": "Overfilled!",
"Ещё мало": "Not enough yet",
"Ровная колбаска!": "A neat sausage!",
"Крутить": "Twist",
"Держи поршень": "Hold the plunger",
"Валки заклинило!": "The rollers jammed!",
"Не расплющено": "Not flattened",
"Зазор: ": "Gap: ",
"Пережато!": "Pressed too hard!",
"Слабо прессован": "Pressed too lightly",
"Без добавок": "No add-ins",
"Брак": "Reject",
"Добавки": "Add-ins",
"Пресс": "Press",
"Крышка смята!": "The lid got crushed!",
"Мятая банка!": "A dented can!",
"Жми, когда банка под головкой": "Tap when the can is under the head",
"Отбери спелые куски": "Pick the ripe cuts",
"Обжарь и отсортируй": "Roast and sort",
"Взбей соус ровно": "Whisk the sauce steadily",
"Собери яйца без столкновений": "Gather eggs without collisions",
"Сквась, отожми, дай созреть": "Curdle, press, let it ripen",
"Набей колбаски без пузырей": "Stuff sausages without air bubbles",
"Плющи овёс": "Roll the oats",
"Формуй батончики": "Shape the bars",
"Закатай банки": "Seal the cans",
"Жми спелые и гнилые куски, зелёные не трогай": "Tap ripe and rotten cuts, leave green ones",
"Держи огонь, высыпай в нужный цвет, убери брак": "Hold the fire, empty at the right colour, remove defects",
"Стучи по миске ровно, открой масло": "Tap the bowl steadily, open the oil",
"Выпускай по одному яйцу, не торопись": "Let out one egg at a time, no rush",
"Держи температуру, отжимай и переворачивай вовремя": "Hold the temperature, press and turn on time",
"Держи поршень, прокалывай пузыри, крути колбаску": "Hold the plunger, prick bubbles, twist the link",
"Подстраивай зазор валков под размер комка": "Match the roller gap to each clump",
"Добавки у бункера, плотность под прессом": "Add-ins at the hopper, density under the press",
"Закатывай ровно под головкой, мятые пропускай": "Seal right under the head, let dented ones pass",
"Мимо корзины!": "Missed the basket!",
"Выпускай яйцо, когда корзина под желобом": "Let an egg out when the basket is under its chute",
"Снова за работу!": "Back to work!",
"Устал… помоги!": "Tired… help!",
"Работник устал: подойди к нему, чтобы он снова взялся за дело": "A worker is tired: walk up to them to get them going again",
"Команда стала меньше: возвращено $": "Your team got smaller: refunded $",
"Вороны улетели!": "The crows flew off!",
"Вороны клюют урожай! Беги прогони их": "Crows are pecking the crop! Run and chase them off",
"Лиса крадётся к загону! Догони и прогони её": "A fox is creeping toward a pen! Run and chase it off",
"Лиса убежала! Животные целы": "The fox ran off! The animals are safe",
"Лиса утащила добычу из загона": "The fox carried off goods from the pen",
"Лиса ушла ни с чем": "The fox left empty-handed",
"Игра дня: ": "Game of the day: ",
" — двойная оплата!": " — double pay!",
"Рекорд: ": "Best: ",
"Три звезды! Животные работают на 10% быстрее": "Three stars! The animals now produce 10% faster",
"Три звезды! Мастерская работает на 10% быстрее": "Three stars! This workshop now works 10% faster",
"Новая звезда!": "New star!",
"Новый рекорд: ": "New best: ",
"До следующей звезды: ": "Next star at ",
", не больше 3 ошибок": ", with 3 slips at most",
"Сторож": "Watchman",
"Прогони ворон и лис": "Chase off crows and foxes",
"Мастер на все руки": "Jack of all trades",
"Собери звёзды в мини-играх": "Earn stars in mini-games",
"Новый рекорд!": "New best!",
"Игра дня ×2": "Game of the day ×2",
"Аврал готов!": "Rush ready!",
"Аврал": "Rush",
"Нажми на молнию: 12 секунд скорости и двойной оплаты!": "Tap the lightning: 12 seconds of speed and double pay!",
"Работай своими руками: коси, носи и продавай, и молния зарядится": "Work by hand to charge it: cut, carry and sell",
"АВРАЛ!": "RUSH!",
"Скорость и двойная оплата": "Speed and double pay",
"Аврал принёс ещё +$": "The rush earned an extra $",
"На ферме новый друг: пёс Бублик! Погладь его": "A new friend on the farm: Bagel the dog! Tap to pet him",
"Бублик учуял клад! Беги за ним и копай": "Bagel smells treasure! Follow him and dig",
"Клад! ": "Treasure! ",
"Книга фермера": "Farmer's book",
"Устрой авралы": "Start rushes",
"Ударник": "Rush hour",
"Кладоискатель": "Treasure hunter",
"Выкопай клады": "Dig up treasure",
"Коллекционер": "Collector",
"Собери золотые находки": "Collect golden finds",
"Снова золотая находка: ": "Golden find again: ",
"Золотая находка!": "Golden find!",
"к доходу навсегда": "income forever",
"Страница собрана!": "Page complete!",
"Находки": "Finds",
"Наряды": "Outfits",
"Золотые товары попадаются, когда ты сам косишь и забираешь товар из цехов. Каждый новый: +1% к доходу навсегда. Страница: ": "Golden goods turn up when you cut crops and collect from workshops yourself. Each new one: +1% income forever. A full page: ",
"Бонус к доходу: ": "Income bonus: ",
"Новый район": "New district",
"Твой первый наряд": "Your first outfit",
"Достигни 5 уровня": "Reach level 5",
"Ковбой": "Cowboy",
"Зимний": "Winter",
"Забери подарок 3 дня подряд": "Claim the gift 3 days in a row",
"Пират": "Pirate",
"Джентльмен": "Gentleman",
"Летний венок": "Summer wreath",
"Волшебник": "Wizard",
"Собери 15 звёзд в мини-играх": "Earn mini-game stars",
"Король": "King",
"Золотой фермер": "Golden farmer",
"Собери все золотые находки": "Collect every golden find",
"Новый наряд: ": "New outfit: ",
"Он в книге фермера": "It's in the farmer's book",
"Наряды открываются за игру. Нажми, чтобы надеть.": "Outfits unlock as you play. Tap one to wear it.",
"Надет": "Wearing",
"Надеть": "Wear",
"Клумба": "Flower bed",
"Стриженый куст": "Topiary",
"Скамейка": "Bench",
"Фонарик": "Lantern",
"Садовый гном": "Garden gnome",
"Пугало": "Scarecrow",
"Будка Бублика": "Bagel's kennel",
"Арка из роз": "Rose arch",
"Памятник булке": "Bread statue",
"Беседка": "Gazebo",
"Фонтан": "Fountain",
"Золотое дерево": "Golden tree",
"Светит ночью": "Glows at night",
"Вороны рядом клюют вдвое медленнее": "Crows nearby peck half as fast",
"Бублик чаще находит клады": "Bagel finds treasure more often",
"Места для украшений больше нет": "No room for more decorations",
"Здесь не поставить: нужна свободная трава": "It can't go here: it needs free grass",
"Нужна свободная трава": "Needs free grass",
"Уют: ": "Cosiness: ",
"Поставить": "Place",
"Передвинуть": "Move",
"Убрать": "Put away",
"чаевые ": "tips ",
"Декор": "Decor",
"Купи украшение и поставь его на любую свободную траву. Нажми на стоящее, чтобы передвинуть. Считаются первые три одинаковых.": "Buy a decoration and place it on any free grass. Tap a placed one to move it. The first three of a kind count.",
"Дизайнер": "Designer",
"Набери уют украшениями": "Earn cosiness with decorations",
"Не хватает монет": "Not enough coins",
"Идёт гроза!": "A storm is coming!",
"Накрой поля: постой на каждом": "Cover the fields: stand on each one",
"Идёт жара!": "A heat wave is coming!",
"Заходи в печи, чтобы они не перегрелись": "Visit the ovens to keep them cool",
"Тёплый дождик: посевы растут быстрее": "Gentle rain: crops grow faster",
"Урожай спасён! ": "The crops are safe! ",
"Ничего не подгорело! ": "Nothing burnt! ",
"Гроза побила урожай: ": "The storm flattened crops: ",
". Зато земля напилась": ". But the soil is well watered",
"Гроза прошла. Земля напилась, всё растёт быстрее": "The storm has passed. Wet soil: crops grow faster",
"Жара спала": "The heat wave is over",
"Накрыто!": "Covered!",
"Накрой поля": "Cover the fields",
"Жара: следи за печами": "Heat wave: watch the ovens",
"Дождик: рост ×1,5": "Rain: growth ×1.5",
"Повелитель погоды": "Weather master",
"Спаси урожай от грозы или печи от жары": "Save crops from storms or ovens from heat",
"Пушок": "Fluffy",
"Кнопка": "Button",
"Ириска": "Toffee",
"Орешек": "Peanut",
"Плюша": "Plush",
"Зефирка": "Marshmallow",
"Пончик": "Donut",
"Карамелька": "Caramel",
"Веснушка": "Freckles",
"Топтыжка": "Pudding",
"Крошка": "Crumb",
"Булочка": "Bun",
"Клёпа": "Cookie",
"Соня": "Sleepy",
"Черничка": "Blueberry",
"Персик": "Peach",
"родился малыш ": "a baby is born: ",
"вырастает!": "is all grown up!",
"навсегда": "forever",
"Заботливые руки": "Caring hands",
"Вырасти малышей": "Raise baby animals",
"Вороны": "Crows",
"Вороны прилетают клевать спелый урожай": "Crows fly in to peck ripe crops",
"Беги к ним: улетят, как только подойдёшь": "Run at them: they fly off when you get close",
"За это дают монеты": "You earn coins for it",
"Лиса": "Fox",
"Ночью лиса крадётся к загонам": "At night a fox sneaks toward the pens",
"Бублик лает и задерживает её": "Bagel barks and holds it up",
"Прогони её, пока она не утащила добычу": "Chase it off before it steals anything",
"Гроза": "Storm",
"Сначала предупреждение, потом молнии бьют по урожаю": "First a warning, then lightning hits the crops",
"Постой на каждом мигающем поле: оно накроется": "Stand on each blinking field to cover it",
"После дождя всё растёт быстрее": "After the rain crops grow faster",
"Жара": "Heat wave",
"Печи греются втрое быстрее": "Ovens heat up three times as fast",
"Подойди к печи, чтобы она остыла": "Walk up to an oven to cool it",
"В жару покупатели дают больше чаевых": "Customers tip more in the heat",
"Малыш": "Baby animal",
"Облачко показывает, чего он хочет": "The bubble shows what it wants",
"Постой рядом секунду": "Stand next to it for a second",
"После четырёх раз он вырастет, а загон станет работать быстрее": "After four times it grows up and the pen works faster",
"Клад": "Treasure",
"Бублик учуял клад: беги за ним": "Bagel smells treasure: follow him",
"Постой на месте клада, чтобы выкопать": "Stand on the spot to dig it up",
"Внутри монеты или золотая находка": "Inside: coins or a golden find",
"Мини-игры": "Mini-games",
"Нажми на любой цех, чтобы сыграть": "Tap any workshop to play",
"Три звезды: цех работает на 10% быстрее": "Three stars: the workshop works 10% faster",
"Каждая игра приносит монеты": "Every game earns coins",
"Работа своими руками заряжает молнию": "Working by hand charges the lightning",
"Нажми на неё: 12 секунд скорости": "Tap it for 12 seconds of speed",
"Всё, что продашь сам, стоит вдвое больше": "What you sell yourself pays double",
"Пёс Бублик": "Bagel the dog",
"Бублик теперь живёт на ферме и ходит за тобой": "Bagel lives on the farm now and follows you",
"Нажми на него, чтобы погладить": "Tap him to pet him",
"Золотые находки": "Golden finds",
"Изредка попадаются золотые товары": "Now and then you find golden goods",
"Каждый новый: +1% к доходу навсегда": "Each new one: +1% income forever",
"Все они в книге фермера внизу экрана": "They are in the farmer's book at the bottom of the screen",
"Украшения": "Decorations",
"Открой книгу фермера, вкладка «Декор»": "Open the farmer's book, Decor tab",
"Ставь украшения на любую свободную траву": "Place decorations on any free grass",
"Уютная ферма: покупатели дают больше чаевых": "A cosy farm: customers tip more"
},
  he: {
" ч ": " ש׳ ",
" мин": " דק׳",
" мин ": " דק׳ ",
" с": " שנ׳",
"Пшеница": "חיטה",
"Мука": "קמח",
"Хлеб": "לחם",
"Клубника": "תותים",
"Джем": "ריבה",
"Торт": "עוגה",
"Тыква": "דלעת",
"Пюре": "מחית",
"Пирог": "פאי",
"Цветы": "פרחים",
"Мёд": "דבש",
"Медовик": "עוגת דבש",
"Какао": "קקאו",
"Шоколад": "שוקולד",
"Трюфели": "טראפלס",
"Подсолнух": "חמנייה",
"Семечки": "גרעינים",
"Масло": "שמן",
"Пшеничное поле": "שדה החיטה",
"Мельница": "טחנת הקמח",
"Пекарня": "המאפייה",
"Ягодная поляна": "קרחת התותים",
"Ягоды": "תותים",
"Джемоварня": "מבשלת הריבה",
"Кондитерская": "הקונדיטוריה",
"Тыквенная ферма": "חוות הדלעות",
"Тыквы": "דלעות",
"Пресс для пюре": "מכבש המחית",
"Пирожковая": "חנות הפאי",
"Цветочный луг": "אחו הפרחים",
"Пасека": "המכוורת",
"Медовая пекарня": "מאפיית הדבש",
"Какао-плантация": "מטע הקקאו",
"Шоколадный чан": "דוד השוקולד",
"Конфетная фабрика": "מפעל הממתקים",
"Подсолнечное поле": "שדה החמניות",
"Подсолнухи": "חמניות",
"Сушилка семечек": "מייבש הגרעינים",
"Маслобойня": "בית הבד",
"Сборщик": "קוטף",
"Курьер": "שליח",
"Грузчик": "סבל",
"Турбо-ботинки": "נעלי טורבו",
"Двойной доход": "הכנסה כפולה",
"Супер-рост": "צמיחת על",
"Бодрая команда": "צוות במרץ",
"Мешок монет": "שק מטבעות",
"Доход ×2": "הכנסה ×2",
"Скорость бега": "מהירות ריצה",
"Быстрее бегаешь по ферме": "רצים מהר יותר בחווה",
"Рюкзак": "תרמיל",
"Больше товара за одну ходку": "יותר סחורה בכל סיבוב",
" шт": " יח׳",
"Скорость косы": "מהירות המגל",
"Срезаешь урожай чаще": "קוצרים לעתים קרובות יותר",
"/с": "/שנ׳",
"Размах косы": "טווח המגל",
"Достаёшь до дальних колосьев": "מגיעים ליבול רחוק יותר",
"Скорость команды": "מהירות הצוות",
"Все помощники бегают быстрее": "כל העוזרים רצים מהר יותר",
"Грузоподъёмность": "כושר נשיאה",
"Помощники носят больше за раз": "העוזרים נושאים יותר בכל פעם",
"Реклама": "פרסום",
"Больше денег за каждую продажу": "יותר כסף על כל מכירה",
"Бонус-ящики": "תיבות בונוס",
"Падают с неба чаще": "נופלות מהשמיים לעתים קרובות יותר",
"раз в ": "פעם ב-",
"Ночная смена": "משמרת לילה",
"Доход, пока тебя нет в игре": "הכנסה כשאתם לא במשחק",
"Удобрения": "דשן",
"Урожай созревает быстрее": "היבול מבשיל מהר יותר",
"Больше грядок": "עוד ערוגות",
"Засеваем новые участки": "זורעים חלקות חדשות",
": скорость": ": מהירות",
"Перерабатывает быстрее": "מעבד מהר יותר",
"Готовит быстрее": "מכין מהר יותר",
"Сам срезает урожай и несёт дальше": "קוצר את היבול ומעביר הלאה",
"Возит ": "מוביל ",
" на следующий этап": " לשלב הבא",
" на рынок": " לשוק",
"Управляющий": "מנהל",
"Следит за покупателями и сам готовит и приносит их заказы: ": "עוקב אחרי הלקוחות, מכין ומביא להם את ההזמנות בעצמו: ",
"Стартовый капитал": "הון התחלתי",
"Новая ферма начинается с деньгами": "חווה חדשה מתחילה עם כסף",
"Бездонный рюкзак": "תרמיל ללא תחתית",
"Рюкзак вмещает больше": "התרמיל מכיל יותר",
"Опытная команда": "צוות מנוסה",
"Помощники бегают быстрее": "העוזרים רצים מהר יותר",
"Мастера цехов": "אומני הסדנאות",
"Все цеха работают быстрее": "כל הסדנאות עובדות מהר יותר",
"Щедрые покупатели": "לקוחות נדיבים",
"Больше чаевых, покупатели терпеливее": "יותר טיפים, לקוחות סבלניים יותר",
"Открыть район": "פתיחת אזור",
"Нанять ": "גיוס ",
"Построено: ": "נבנה: ",
". Вези ": ". הביאו ",
" сюда!": " לכאן!",
"Новый район!": "אזור חדש!",
" ждёт этот товар": " צריך את המוצר הזה",
"Склад полон": "המחסן מלא",
"Привези сюда: ": "הביאו לכאן: ",
"Рюкзак полон": "התרמיל מלא",
"Покупатель ждёт у рынка: ": "לקוח מחכה בשוק: ",
" чаевые": " טיפ",
"Не дождался…": "נמאס לו לחכות…",
"Заказ: ": "הזמנה: ",
"Ярмарка!": "יריד!",
" продаётся втрое дороже": " נמכר במחיר משולש",
"Ярмарка: ": "יריד: ",
" ×3 на ": " ×3 למשך ",
" с. Неси на рынок!": " שנ׳. קחו לשוק!",
"Упал бонус-ящик! Беги за ним": "נפלה תיבת בונוס! רוצו אליה",
"Беги по полю: коса срезает спелую пшеницу сама": "רוצו בשדה: המגל קוצר את החיטה הבשלה בעצמו",
"Отнеси урожай на рынок и продай": "קחו את היבול לשוק ומכרו",
"Встань на плиту «Сборщик»: помощник за $": "עמדו על משבצת «קוטף»: עוזר תמורת $",
"Открой «Улучшения» и прокачай рюкзак или скорость": "פתחו את «שדרוגים» ושדרגו את התרמיל או המהירות",
"Накопи $": "חסכו $",
" и построй мельницу": " ובנו את הטחנה",
"Неси пшеницу на мельницу, забирай муку": "הביאו חיטה לטחנה, קחו את הקמח",
"Продай муку: она втрое дороже пшеницы": "מכרו קמח: הוא שווה פי שלושה מחיטה",
" и построй пекарню": " ובנו את המאפייה",
"Муку в пекарню, хлеб на рынок": "קמח למאפייה, לחם לשוק",
"Найми курьера: он возит муку в пекарню": "גייסו שליח: הוא מוביל קמח למאפייה",
"Найми грузчика: он возит хлеб на рынок": "גייסו סבל: הוא מוביל לחם לשוק",
"Найми троих сборщиков": "גייסו שלושה קוטפים",
" и открой «": " ופתחו את «",
"Построй «": "בנו את «",
"Заработай $": "הרוויחו $",
" за одну ферму: это 10 золотых колосьев": " בחווה אחת: זה 10 שיבולי זהב",
"Новая ферма даёт +": "חווה חדשה נותנת +",
" золотых колосьев. Загляни на вкладку «Золото»": " שיבולי זהב. הציצו בלשונית «זהב»",
"Растим империю! Улучшай всё, что можно": "מגדלים אימפריה! שדרגו כל מה שאפשר",
"Задание выполнено": "המשימה הושלמה",
"РЫНОК": "שוק",
"МАКС": "מקס",
"Герой": "גיבור",
"Ферма": "חווה",
"Команда": "צוות",
"Бизнес": "עסק",
"Золото": "זהב",
"💎 Магазин": "💎 חנות",
"Меню": "תפריט",
"<p class=\"how\"><b>Как играть.</b> Беги по полю: коса срезает спелый урожай. Неси его на рынок. Копи монеты и вставай на светящиеся плиты, чтобы строить, нанимать помощников и открывать районы. В «Улучшениях» всё качается за монеты.</p>": "<p class=\"how\"><b>איך משחקים.</b> רוצו בשדה: המגל קוצר את היבול הבשל. קחו אותו לשוק. אספו מטבעות ועמדו על המשבצות הזוהרות כדי לבנות, לגייס עוזרים ולפתוח אזורים. ב«שדרוגים» הכול משתדרג תמורת מטבעות.</p>",
"<p class=\"how\">Стой на плите, пока она наполнится. Бонус-ящики дают ускорения. Прогресс сохраняется сам.</p>": "<p class=\"how\">עמדו על משבצת עד שהיא מתמלאת. תיבות בונוס נותנות האצות. ההתקדמות נשמרת לבד.</p>",
"<p class=\"stat\">Всего заработано: <b>$": "<p class=\"stat\">סה״כ הרווחתם: <b>$",
"</b><br>Время в игре: <b>": "</b><br>זמן משחק: <b>",
"</b><br>Золотых колосьев: <b>": "</b><br>שיבולי זהב: <b>",
"</b><br>Сохранение: <b>": "</b><br>שמירה: <b>",
"Таблица лидеров": "טבלת המובילים",
"Звук: включён": "צליל: פועל",
"Звук: выключен": "צליל: כבוי",
"Сбросить прогресс": "איפוס התקדמות",
"Закрыть": "סגור",
" (ты)": " (את/ה)",
"Ты": "את/ה",
"Игрок": "שחקן",
"<p class=\"how\">Сначала золотые колосья, потом всего заработано.</p><div class=\"lb\"></div>": "<p class=\"how\">קודם שיבולי זהב, אחר כך סך הרווחים.</p><div class=\"lb\"></div>",
"Загружаю…": "טוען…",
"Таблица работает, когда игра открыта в Claude под твоим аккаунтом. В этом окне её не видно.": "הטבלה עובדת כשהמשחק פתוח ב-Claude בחשבון שלכם. בחלון הזה היא לא מוצגת.",
"Не удалось загрузить таблицу. Закрой окно и открой её ещё раз.": "לא הצלחנו לטעון את הטבלה. סגרו ופתחו שוב.",
"Пока здесь никого нет.": "עדיין אין כאן אף אחד.",
"Ты видишь таблицу, но твой результат в неё не записывается: у твоего доступа нет права записи.": "אתם רואים את הטבלה, אבל התוצאה שלכם לא נרשמת: אין לגישה שלכם הרשאת כתיבה.",
"Друзья появятся здесь, если поделиться страницей и дать им доступ «Contributor» (может изменять данные).": "חברים יופיעו כאן אם תשתפו את הדף ותתנו להם גישת «Contributor» (יכולים לשנות נתונים).",
"Начать с нуля?": "להתחיל מאפס?",
"<p class=\"how\">Все деньги, постройки, помощники и золотые колосья будут удалены. Это нельзя отменить.</p>": "<p class=\"how\">כל הכסף, המבנים, העוזרים ושיבולי הזהב יימחקו. אי אפשר לבטל את זה.</p>",
"Да, сбросить": "כן, לאפס",
"Отмена": "ביטול",
" за ферму, и получишь первый колос": " בחווה אחת ותקבלו את השיבולת הראשונה",
"Новая ферма?": "חווה חדשה?",
"<p class=\"how\">Ты получишь <b>+": "<p class=\"how\">תקבלו <b>+",
"</b> золотых колосьев. Каждый даёт <b>+": "</b> שיבולי זהב. כל אחת נותנת <b>+",
"%</b> ко всему доходу навсегда.</p><p class=\"how\">Деньги, постройки, помощники и улучшения сбросятся. Золото останется.</p>": "%</b> לכל ההכנסות לתמיד.</p><p class=\"how\">כסף, מבנים, עוזרים ושדרוגים יתאפסו. הזהב נשאר.</p>",
"Начать заново": "להתחיל מחדש",
"Новая ферма!": "חווה חדשה!",
" золотых колосьев": " שיבולי זהב",
"Ещё поиграю": "עוד קצת",
"С возвращением!": "ברוכים השבים!",
"<p class=\"how\">Тебя не было <b>": "<p class=\"how\">לא הייתם כאן <b>",
"</b>. Команда продолжала работать и заработала:</p><p class=\"big\">$": "</b>. הצוות המשיך לעבוד והרוויח:</p><p class=\"big\">$",
"📺 Удвоить: +$": "📺 להכפיל: +$",
"Ещё +$": "עוד +$",
"Забрать": "לאסוף",
"Отлично!": "מעולה!",
"Вся команда": "כל הצוות",
"\"><div class=\"mxh\"><b>Что продавать</b><span class=\"mxv\"></span></div><div class=\"mxbar\">": "\"><div class=\"mxh\"><b>מה למכור</b><span class=\"mxv\"></span></div><div class=\"mxbar\">",
"нужна «": "צריך «",
"сразу с поля": "ישר מהשדה",
"<div class=\"mxf\">Помощники делят урожай в этой пропорции. Сырьё продаётся сразу, переработка дороже, но медленнее.</div></div>": "<div class=\"mxf\">העוזרים מחלקים את היבול ביחס הזה. חומר גלם נמכר מיד, עיבוד משתלם יותר אבל איטי יותר.</div></div>",
" с 1 шт. урожая": " ליחידת יבול",
"</div><div class=\"gcap\">золотых колосьев · +": "</div><div class=\"gcap\">שיבולי זהב · +",
"% к доходу</div>": "% להכנסה</div>",
"<p>Начни новую ферму, и каждый колос навсегда добавит <b>+": "<p>התחילו חווה חדשה וכל שיבולת תוסיף לתמיד <b>+",
"%</b> ко всему доходу. Деньги, постройки и улучшения сбросятся, золото останется.</p>": "%</b> לכל ההכנסות. כסף, מבנים ושדרוגים מתאפסים, הזהב נשאר.</p>",
"<div class=\"gnext\">Сейчас можно получить: <b>+": "<div class=\"gnext\">אפשר לקבל עכשיו: <b>+",
"<div class=\"gneed\">Заработано на этой ферме: $": "<div class=\"gneed\">הרווחתם בחווה הזו: $",
"<br>Следующий колос при $": "<br>השיבולת הבאה ב-$",
"\" id=\"bPrestige\">Начать новую ферму</button></div>": "\" id=\"bPrestige\">להתחיל חווה חדשה</button></div>",
"<div class=\"sec\">Золотая лавка · свободно 🌟 <span id=\"gFree\"></span></div>": "<div class=\"sec\">חנות הזהב · פנוי 🌟 <span id=\"gFree\"></span></div>",
"<div class=\"gnote\">Покупки остаются навсегда, на всех новых фермах. Бонус +": "<div class=\"gnote\">הרכישות נשארות לתמיד, בכל חווה חדשה. הבונוס +",
"% за каждый колос при этом не уменьшается.</div>": "% לכל שיבולת לא קטן.</div>",
"<div class=\"empty\">Пока улучшать нечего. Строй и открывай новое!</div>": "<div class=\"empty\">עדיין אין מה לשדרג. בנו ופתחו דברים חדשים!</div>",
"ур. ": "רמה ",
" · максимум": " · מקסימום",
"<div class=\"chip\">🎪 Ярмарка: ": "<div class=\"chip\">🎪 יריד: ",
"Золотой амбар": "אסם הזהב",
"Весь доход ×2 навсегда, на всех фермах": "כל ההכנסות ×2 לתמיד, בכל החוות",
"Все управляющие": "כל המנהלים",
"Управляющий в каждом районе бесплатно, на всех фермах": "מנהל בחינם בכל אזור, בכל החוות",
"Горсть колосьев": "חופן שיבולים",
"+10 колосьев для Золотой лавки": "+10 שיבולים לחנות הזהב",
"Сноп колосьев": "אלומת שיבולים",
"+60 колосьев для Золотой лавки": "+60 שיבולים לחנות הזהב",
"Демо-реклама": "פרסומת הדגמה",
"<p class=\"how\">В приложении здесь покажется короткий ролик (15–30 с), и за него игрок получит награду. Сейчас это демо: награда сразу.</p>": "<p class=\"how\">באפליקציה יוצג כאן סרטון קצר (15–30 שנ׳) והשחקן יקבל פרס. זו הדגמה: הפרס מגיע מיד.</p>",
"Получить награду": "לקבל פרס",
"Реклама загружается, попробуй через минуту": "הפרסומת נטענת, נסו שוב בעוד דקה",
"Реклама сейчас недоступна": "פרסומות לא זמינות כרגע",
"Доход ×2!": "הכנסה ×2!",
"на ": "ל-",
" минут": " דקות",
"Потрать их в «Золотой лавке»": "השתמשו בהם ב«חנות הזהב»",
"Демо-покупка": "רכישת הדגמה",
"<p class=\"how\">В приложении здесь откроется оплата Google Play или App Store (": "<p class=\"how\">באפליקציה ייפתח כאן תשלום של Google Play או App Store (",
"). Сейчас это демо для проверки: покупка бесплатная и действует только в твоей игре.</p>": "). זו הדגמה לבדיקה: הרכישה בחינם ומשפיעה רק על המשחק שלכם.</p>",
"Купить (демо)": "לקנות (הדגמה)",
"Магазин пока недоступен": "החנות עדיין לא זמינה",
"Покупка не прошла. Деньги не списаны.": "הרכישה נכשלה. לא חויבתם.",
"Демо: в приложении здесь вернутся прошлые покупки": "הדגמה: באפליקציה הרכישות הקודמות ישוחזרו כאן",
"Покупки восстановлены": "הרכישות שוחזרו",
"Покупок для восстановления нет": "אין רכישות לשחזור",
"Не удалось связаться с магазином": "לא הצלחנו להתחבר לחנות",
"<div class=\"gnote demo\">Демо-режим: его видишь только ты. В приложении здесь будут настоящая реклама и оплата.</div>": "<div class=\"gnote demo\">מצב הדגמה: רק אתם רואים אותו. באפליקציה יהיו כאן פרסומות ותשלומים אמיתיים.</div>",
"<div class=\"sec\">Бесплатно за рекламу</div>": "<div class=\"sec\">בחינם תמורת פרסומת</div>",
"<div class=\"card prm\" id=\"adCard\"><div class=\"ic\">📺</div><div class=\"mid\"><div class=\"nm\">Доход ×2</div><div class=\"ef\"></div></div><button class=\"buy gb\" id=\"bAd\"><b></b></button></div>": "<div class=\"card prm\" id=\"adCard\"><div class=\"ic\">📺</div><div class=\"mid\"><div class=\"nm\">הכנסה ×2</div><div class=\"ef\"></div></div><button class=\"buy gb\" id=\"bAd\"><b></b></button></div>",
"<div class=\"sec\">Покупки</div>": "<div class=\"sec\">רכישות</div>",
"<button class=\"lnk\" id=\"bRestore\">Восстановить покупки</button>": "<button class=\"lnk\" id=\"bRestore\">שחזור רכישות</button>",
"<div class=\"gnote\">Купленные колосья идут только в «Золотую лавку» и не меняют таблицу лидеров.</div>": "<div class=\"gnote\">שיבולים שנקנו הולכות רק ל«חנות הזהב» ולא משנות את טבלת המובילים.</div>",
"<div class=\"empty\">Магазин пока недоступен</div>": "<div class=\"empty\">החנות עדיין לא זמינה</div>",
"Смотреть": "לצפות",
"Загрузка…": "טוען…",
"Действует ещё ": "פעיל עוד ",
"Короткий ролик, и ": "סרטון קצר, ו-",
" минут весь доход ×2": " דקות של הכנסה ×2",
"Куплено": "נרכש",
"в облаке и на устройстве": "בענן ובמכשיר",
"на устройстве (облако не отвечает)": "במכשיר (הענן לא עונה)",
"на устройстве": "במכשיר",
"Продолжить": "להמשיך",
"Накоплено $": "נצבר $",
" · золото: ": " · זהב: ",
"Найдено облачное сохранение": "נמצאה שמירה בענן",
"<p class=\"how\">В облаке прогресс дальше: накоплено <b>$": "<p class=\"how\">בענן יש התקדמות רבה יותר: נצבר <b>$",
"</b>, золотых колосьев: <b>": "</b>, שיבולי זהב: <b>",
"</b>. Загрузить его? Игра на этом устройстве будет заменена.</p>": "</b>. לטעון אותה? המשחק במכשיר הזה יוחלף.</p>",
"Загрузить": "לטעון",
"Оставить мою игру": "להשאיר את המשחק שלי",
"Води пальцем по экрану, чтобы бегать": "גררו את האצבע על המסך כדי לרוץ",
"Бегай: WASD или стрелки, либо тяни мышью": "ריצה: WASD או החצים, או גרירה בעכבר",
"Хлебная империя": "אימפריית הלחם",
"Хлебная <span>империя</span>": "אימפריית <span>הלחם</span>",
"ЗАДАНИЕ": "משימה",
"Улучшения": "שדרוגים",
"Играть": "לשחק",
"Звук": "צליל",
"Доход ×2 за рекламу": "הכנסה ×2 תמורת פרסומת",
"+0/с": "+0/שנ׳",
"Выращивай, перерабатывай, продавай, нанимай помощников и строй империю": "גדלו, עבדו, מכרו, גייסו עוזרים ובנו אימפריה",
"День ": "יום ",
"Продай товары": "מכרו סחורה",
"Собери урожай": "אספו יבול",
"Выполни заказы покупателей": "מלאו הזמנות של לקוחות",
"Заработай деньги": "הרוויחו כסף",
"Открой бонус-ящики": "פתחו תיבות בונוס",
"Купи улучшения": "קנו שדרוגים",
"Сделай: ": "הכינו: ",
"Задание дня выполнено! Забери награду": "משימה יומית הושלמה! אספו את הפרס",
"Все задания дня!": "כל המשימות היומיות!",
"Подарок за вход": "מתנה יומית",
"день ": "יום ",
" из 7": " מתוך 7",
"Следующий подарок завтра. Не пропускай дни: на 7-й день колосья!": "המתנה הבאה מחר. אל תפספסו יום: ביום השביעי יש שיבולי זהב!",
"Задания дня": "משימות היום",
"Все 3 задания: ": "כל 3 המשימות: ",
"Новые задания каждый день.": "משימות חדשות בכל יום.",
"Ежедневно": "יומי",
"Нет связи с облаком. Проверь интернет.": "אין חיבור לענן. בדקו את האינטרנט.",
"Код переноса": "קוד העברה",
"На новом телефоне открой игру, Меню → «У меня есть код» и введи:": "בטלפון החדש פתחו את המשחק, תפריט → «יש לי קוד», והקלידו:",
"Код работает 24 часа и только один раз.": "הקוד עובד 24 שעות ופעם אחת בלבד.",
"Готово": "סיום",
"У меня есть код": "יש לי קוד",
"Введи код со старого телефона. Игра на этом телефоне будет заменена.": "הקלידו את הקוד מהטלפון הישן. המשחק בטלפון הזה יוחלף.",
"Код из 8 знаков": "הקוד בן 8 תווים",
"Код не найден или устарел": "הקוד לא נמצא או שפג תוקפו",
"Игра перенесена!": "המשחק הועבר!",
"Твоё имя": "השם שלך",
"Сохранить": "שמירה",
"Имя сохранено": "השם נשמר",
"Таблица лидеров появится, когда игра подключится к интернету.": "טבלת המובילים תופיע כשהמשחק יתחבר לאינטרנט.",
"Перенести на другой телефон": "העברה לטלפון אחר",
"Торговец": "סוחר",
"Земледелец": "חקלאי",
"Любимец покупателей": "אהוב הלקוחות",
"Богач": "עשיר",
"Заработай за всё время": "הרוויחו בסך הכול",
"Счастливчик": "בר מזל",
"Прокачка": "משדרג",
"Первооткрыватель": "מגלה ארצות",
"Открой районы": "פתחו אזורים",
"Большой начальник": "הבוס הגדול",
"Найми управляющих": "גייסו מנהלים",
"Золотая жатва": "קציר זהב",
"Начни новую ферму": "התחילו חווה חדשה",
"Верный фермер": "חקלאי נאמן",
"Дней подряд с подарком": "ימים ברצף עם מתנה",
"Ярмарочный день": "יום יריד",
"Продай товары на ярмарке": "מכרו סחורה ביריד",
"Мастер: ": "אומן: ",
"Новые достижения: ": "הישגים חדשים: ",
"Награды — золотые колосья для «Золотой лавки».": "הפרסים הם שיבולי זהב ל«חנות הזהב».",
"Достижения": "הישגים",
"Трактор": "טרקטור",
"Ездишь на 35% быстрее и возишь в 1,5 раза больше": "נוסעים מהר ב-35% ונושאים פי 1.5 יותר",
"есть": "יש",
"нет": "אין",
"Тележки": "עגלות",
"Курьеры и грузчики с тележками: на 50% быстрее, везут в 1,5 раза больше": "שליחים וסבלים עם עגלות: מהר ב-50%, נושאים פי 1.5 יותר",
"Музыка: включена": "מוזיקה: פועלת",
"Музыка: выключена": "מוזיקה: כבויה",
"Вибрация: включена": "רטט: פועל",
"Вибрация: выключена": "רטט: כבוי",
"Ферма работает без тебя": "החווה עובדת גם בלעדיכם",
"Команда уже заработала $": "הצוות כבר הרוויח $",
". Загляни забрать!": ". בואו לאסוף!",
"Ежедневный подарок ждёт": "המתנה היומית מחכה",
"сегодня золотые колосья!": "היום שיבולי זהב!",
"Уведомления: включены": "התראות: פועלות",
"Уведомления: выключены": "התראות: כבויות",
"Пончики": "סופגניות",
"Пончиковая": "דוכן הסופגניות",
"Ханука!": "חנוכה!",
"Ханука": "חנוכה",
"Пончиковая открылась у рынка": "דוכן סופגניות נפתח ליד השוק",
"Задание Хануки!": "משימת חנוכה!",
"Ночь ": "לילה ",
" из 8": " מתוך 8",
"Праздник огней! Каждый вечер на ханукии у рынка загорается новая свеча.": "חג האורים! בכל ערב נדלק נר נוסף בחנוכייה שליד השוק.",
"Пончиковая у рынка печёт суфганийот из муки": "דוכן הסופגניות שליד השוק מכין סופגניות מקמח",
" и джема": " וריבה",
". Помощники сами приносят продукты, а ты продаёшь пончики на рынке: сейчас один стоит $": ". העוזרים מביאים את המצרכים, ואתם מוכרים את הסופגניות בשוק. כרגע אחת שווה $",
"Задания Хануки": "משימות חנוכה",
"Продай пончики": "מכרו סופגניות",
"Выключить предпросмотр Хануки": "כיבוי תצוגה מקדימה של חנוכה",
"Предпросмотр Хануки (видишь только ты)": "תצוגה מקדימה של חנוכה (רק אתם רואים)",
" растёт на поле: собирай и неси дальше": " גדל בשדה: קצרו והעבירו הלאה",
"Каждый шаг переработки дороже: ": "כל שלב עיבוד שווה יותר: ",
"Неси сюда: ": "הביאו לכאן: ",
"Получаешь: ": "מקבלים: ",
" за штуку": " ליחידה",
" берётся в районе «": " מגיע מהאזור «",
"Встань на круг у цеха: отдашь сырьё и заберёшь товар": "עמדו על העיגול ליד בית המלאכה: תמסרו חומר גלם ותאספו מוצר",
"Построено!": "נבנה!",
"Сам срезает спелый урожай": "קוצר בעצמו את היבול הבשל",
"Несёт его в цех или на рынок": "נושא אותו לבית המלאכה או לשוק",
"Забирает ": "אוסף ",
" из первого цеха": " מבית המלאכה הראשון",
"Везёт во второй цех": "מוביל לבית המלאכה השני",
" из второго цеха": " מבית המלאכה השני",
"Продаёт на рынке за тебя": "מוכר בשוק במקומכם",
"Нанимай ещё на зелёных плитах, до ": "שכרו עוד על המשטחים הירוקים, עד ",
" в каждом районе": " בכל אזור",
"Помощник": "עוזר",
"Новое!": "חדש!",
"Покупатели": "לקוחות",
"Покупатель ждёт у рынка и показывает, что хочет": "לקוח מחכה ליד השוק ומראה מה הוא רוצה",
"Принеси ему нужный товар": "הביאו לו את הסחורה",
"Платит за товар и даёт щедрые чаевые": "משלם על הסחורה ומשאיר טיפ נדיב",
"Не тяни: он ждёт не вечно": "אל תתעכבו: הוא לא יחכה לנצח",
"Бонус-ящик": "תיבת בונוס",
"Иногда с неба падает ящик": "מדי פעם נופלת תיבה מהשמיים",
"Добеги до него, пока не исчез": "רוצו אליה לפני שתיעלם",
"Внутри ускорение, двойной доход или мешок монет": "בפנים: האצה, הכנסה כפולה או שק מטבעות",
"Ярмарка": "יריד",
"Время от времени один товар продаётся втрое дороже": "מדי פעם מוצר אחד נמכר במחיר משולש",
"Ярмарка недолгая: скорее вези этот товар на рынок": "היריד קצר: מהרו להביא את המוצר לשוק",
"Что продавать": "מה למכור",
"Ползунки решают, какую часть урожая перерабатывать": "המחוונים קובעים כמה מהיבול יעובד",
"Сырьё продаётся сразу, но дёшево": "יבול גולמי נמכר מיד, אבל בזול",
"Переработанное дороже, но делается дольше": "מוצר מעובד שווה יותר אבל לוקח יותר זמן",
"Следит за покупателями своего района": "עוקב אחרי הלקוחות של האזור שלו",
"Сам готовит и приносит их заказы": "מכין ומביא את ההזמנות שלהם בעצמו",
"Дорогой, но заменяет тебя у прилавка": "יקר, אבל מחליף אתכם ליד הדוכן",
"Золотые колосья": "שיבולי זהב",
"Начни новую ферму и получи золотые колосья": "התחילו חווה חדשה וקבלו שיבולי זהב",
"Каждый колос: +20% дохода навсегда": "כל שיבולת: ‎+20% הכנסה לתמיד",
"Трать их в золотом магазине на вечные бонусы": "הוציאו אותן בחנות הזהב על בונוסים קבועים",
"Улучшения → Золото": "שדרוגים ← זהב",
"Больше ходок к рынку за минуту": "יותר נסיעות לשוק בכל דקה",
"Меньше беготни: больше товара за одну ходку": "פחות ריצות: יותר סחורה בכל סיבוב",
"Быстрее и больше: самое то для дальних районов": "מהר יותר ויותר מטען: מושלם לאזורים רחוקים",
"Коса срезает урожай чаще": "החרמש קוצר לעתים קרובות יותר",
"Срезаешь всё вокруг, даже не подходя близко": "קוצרים הכל מסביב בלי להתקרב",
"Помощники успевают больше ходок": "העוזרים מספיקים יותר סיבובים",
"Курьеры и грузчики возят больше и быстрее": "שליחים וסבלים מובילים יותר ומהר יותר",
"Помощник берёт больше за одну ходку": "עוזר לוקח יותר בכל סיבוב",
"Каждая продажа приносит больше монет": "כל מכירה מביאה יותר מטבעות",
"Ящики с ускорениями падают чаще": "תיבות האצה נופלות לעתים קרובות יותר",
"Ферма зарабатывает, даже когда ты не играешь": "החווה מרוויחה גם כשאתם לא משחקים",
"Урожай поспевает быстрее": "היבול מבשיל מהר יותר",
"Больше грядок: больше урожая с поля": "יותר ערוגות: יותר יבול מהשדה",
"Цех выпускает больше товара в секунду": "בית המלאכה מייצר יותר סחורה בשנייה",
"Пешком": "ברגל",
"Без тележки": "בלי עגלה",
"Сейчас": "עכשיו",
"На тракторе": "בטרקטור",
"С тележкой": "עם עגלה",
"Максимум": "מקסימום",
"Сейчас: ": "עכשיו: ",
" · максимум: ": " · מקסימום: ",
"Улучшение": "שדרוג",
"Дальше": "הבא",
"Понятно!": "הבנתי!",
"Игра обновлена. Весь прогресс на месте!": "המשחק עודכן. כל ההתקדמות נשמרה!",
"Резервная копия": "קוד גיבוי",
"Восстановить из копии": "שחזור מגיבוי",
"Код скопирован": "הקוד הועתק",
"Выдели код и скопируй вручную": "סמנו את הקוד והעתיקו ידנית",
"Скопируй код и сохрани в заметках или отправь себе. Вставь его после переустановки или на другом телефоне: Меню → «Восстановить из копии».": "העתיקו את הקוד ושמרו בפתקים או שלחו לעצמכם. הדביקו אותו אחרי התקנה מחדש או בטלפון אחר: תפריט ← «שחזור מגיבוי».",
"Скопировать": "העתקה",
"Вставь код резервной копии. Игра на этом телефоне будет заменена.": "הדביקו את קוד הגיבוי. המשחק בטלפון הזה יוחלף.",
"Восстановить": "שחזור",
"Код не подходит. Скопируй его целиком.": "הקוד לא תקין. העתיקו אותו במלואו.",
"Игра восстановлена!": "המשחק שוחזר!",
"<br>Версия: <b>": "<br>גרסה: <b>",
"Новичок": "מתחיל",
"Фермер": "חקלאי",
"Мельник": "טוחן",
"Пекарь": "אופה",
"Кондитер": "קונדיטור",
"Мастер": "אומן",
"Купец": "סוחר",
"Магнат": "טייקון",
"Барон": "ברון",
"Хлебный король": "מלך הלחם",
"Хлебный император": "קיסר הלחם",
"Новый уровень!": "עליתם רמה!",
"Уровень ": "רמה ",
"Продай: ": "מכרו: ",
"Купи уровни улучшений": "קנו רמות שדרוג",
"Подбери бонус-ящики": "אספו תיבות בונוס",
"Доход +2% навсегда · всего +": "הכנסה ‎+2% לתמיד · סה״כ +",
"+1 золотой колос": "‎+1 שיבולת זהב",
"Новое звание: ": "תואר חדש: ",
"До следующего уровня: ": "עד הרמה הבאה: ",
"Максимальный уровень!": "רמה מקסימלית!",
"Бонус уровня: +": "בונוס רמה: +",
"% ко всем продажам навсегда": "% על כל מכירה, לתמיד",
"Как получить опыт": "איך מקבלים ניסיון",
"Задания на карточке сверху: ": "משימות בכרטיס למעלה: ",
"Ежедневные задания: ": "משימות יומיות: ",
"Достижения: ": "הישגים: ",
"Награды впереди": "פרסים בהמשך",
"<p class=\"stat\">Уровень: <b>": "<p class=\"stat\">רמה: <b>",
"</b><br>Всего заработано: <b>$": "</b><br>סה״כ הרווחתם: <b>$",
"Яйца": "ביצים",
"Майонез": "מיונז",
"Сэндвичи": "כריכים",
"Молоко": "חלב",
"Сыр": "גבינה",
"Пицца": "פיצה",
"Шерсть": "צמר",
"Пряжа": "חוטי צמר",
"Свитер": "סוודר",
"Рыба": "דגים",
"Копчёная рыба": "דג מעושן",
"Консервы": "שימורי דגים",
"Птичий двор": "חצר העופות",
"Курицы": "תרנגולות",
"Майонезный цех": "מפעל המיונז",
"Сэндвичная": "הכריכייה",
"Молочная ферма": "רפת החלב",
"Коровы": "פרות",
"Сыроварня": "המחלבה",
"Пиццерия": "הפיצרייה",
"Овечье пастбище": "מרעה הכבשים",
"Овцы": "כבשים",
"Прядильня": "מטווייה",
"Ателье": "מתפרה",
"Рыбный пруд": "בריכת הדגים",
"Коптильня": "בית העישון",
"Консервный завод": "מפעל השימורים",
"Курицы несут яйца: собирай и неси дальше": "התרנגולות מטילות ביצים: אספו והעבירו הלאה",
"Коровы дают молоко: собирай и неси дальше": "הפרות נותנות חלב: אספו והעבירו הלאה",
"Овцы обрастают шерстью: стриги и неси дальше": "לכבשים צומח צמר: גזזו והעבירו הלאה",
"В пруду подрастает рыба: лови и неси дальше": "בבריכה גדלים דגים: דוגו והעבירו הלאה",
"Сытный корм": "מזון משובח",
"Животные дают продукт быстрее": "החיות מייצרות מהר יותר",
"Больше рыбы": "יותר דגים",
"Больше животных": "יותר חיות",
"Новые места в загоне": "מקומות חדשים במכלאה",
"Свинарник": "רפת חזירים",
"Свиньи": "חזירים",
"Колбасный цех": "מפעל נקניקים",
"Закусочная": "בר חטיפים",
"Конный двор": "אורווה",
"Лошади": "סוסים",
"Мельница овса": "מטחנת שיבולת שועל",
"Мюсли-бар": "חנות חטיפי מוזלי",
"Свинина": "חזיר",
"Колбаса": "נקניק",
"Хот-доги": "נקניקיות",
"Овёс": "שיבולת שועל",
"Хлопья": "פתיתים",
"Мюсли": "מוזלי",
"Свиньи находят трюфели и мясо: собирай и неси дальше": "החזירים מספקים בשר: אספו והעבירו הלאה",
"Лошади едят и дают овёс: собирай и неси дальше": "הסוסים מספקים שיבולת שועל: אספו והעבירו הלאה",
"Летний луг": "אחו קיצי",
"Зимняя ферма": "חווה חורפית",
"Оазис в пустыне": "נווה מדבר",
"Дождливые холмы": "גבעות גשומות",
"Новая область!": "אזור חדש!",
"Испытание: открой «": "אתגר: פתחו את «",
"Останови в зелёной зоне": "עצרו באזור הירוק",
"Лови продукты в корзину": "תפסו את המוצרים בסל",
"Жми на животных, пока не спрятались": "לחצו על החיות לפני שהן מתחבאות",
"Скоро снова: ": "זמין שוב בעוד: ",
"Попал!": "פגעת!",
"Почти…": "כמעט…",
"Мимо": "החטאה",
"Нажми, чтобы остановить": "לחצו כדי לעצור",
"Очки: ": "נקודות: ",
"Попаданий: ": "פגיעות: ",
"Результат: ": "תוצאה: ",
"Заработано: ": "הרווחתם: ",
"Отличная работа!": "עבודה מצוינת!",
"Устал: тяжёлый груз": "עייף: משא כבד",
"Перегрев! Загляни в цех": "התחממות יתר! בדקו את הסדנה",
"Подгорело!": "נשרף!",
"Закупка: ": "נרכש: ",
"Выносливость": "סיבולת",
"Тяжёлые мешки меньше замедляют, усталость приходит позже": "שקים כבדים מאטים פחות, והעייפות מגיעה מאוחר יותר",
"Зона движется!": "האזור זז!",
"⭐ = +3, камни = −1": "⭐ = ‎+3, אבנים = ‎−1",
"Быстрее!": "מהר יותר!",
"Не трогай лису 🦊": "אל תיגעו בשועל 🦊",
"Урожай растёт ": "היבול גדל ",
"Животные ": "בעלי חיים ",
"Печи остывают быстрее": "התנורים מתקררים מהר יותר",
"Печи перегреваются быстрее": "התנורים מתחממים מהר יותר",
"Цены ": "מחירים ",
"Чаевые ": "טיפים ",
"Покупатели терпеливее": "הלקוחות סבלניים יותר",
"Покупатели спешат": "הלקוחות ממהרים",
"Скользкие дороги": "שבילים חלקלקים",
"Без особенностей": "ללא השפעות מיוחדות",
"⚡ Срочный заказ: ": "⚡ הזמנה דחופה: ",
"📦 Большой заказ: ": "📦 הזמנה גדולה: ",
"Штраф −$": "קנס ‎−$",
"<p class=\"how\">Нажми на цех, чтобы сыграть в мини-игру и заработать. Печи и котлы греются без присмотра: заглядывай к ним, иначе подгорит. Тяжёлые мешки замедляют. ⚡ Срочные заказы платят вдвое, 📦 большие просят два товара. Каждая область меняет правила.</p>": "<p class=\"how\">הקישו על סדנה כדי לשחק במשחקון ולהרוויח. תנורים וסירים מתחממים כשמשאירים אותם לבד: בקרו אותם, אחרת המנה תישרף. שקים כבדים מאטים. ⚡ הזמנות דחופות משלמות כפול, 📦 הזמנות גדולות מבקשות שני מוצרים. כל אזור משנה את הכללים.</p>",
"Мели зерно": "טחנו את הדגן",
"Выпекай": "אפו",
"Вари и снимай пену": "בשלו והסירו קצף",
"Дави без перегрузки": "סחטו בלי עומס יתר",
"Пряди нить": "טוו את החוט",
"Копти ровно": "עשנו באופן אחיד",
"Успокой пчёл и собери мёд": "הרגיעו את הדבורים ואספו דבש",
"Собери, не пугая животных": "אספו בלי להבהיל את החיות",
"Держи жернов, отпусти в зелёной зоне. Убирай камни": "החזיקו את אבן הריחיים, שחררו באזור הירוק. הוציאו אבנים",
"Держи огонь в зелёной зоне, доставай румяное": "שמרו את האש באזור הירוק, הוציאו כשזה זהוב",
"Огонь справа, пену снимай пальцем": "האש מימין, הסירו קצף באצבע",
"Держи давление в зелёной зоне, меняй банку": "שמרו את הלחץ באזור הירוק, החליפו צנצנת",
"Держи натяжение ровным, меняй катушку": "שמרו על מתח קבוע, החליפו סליל",
"Подкидывай дрова, двигай сырое, снимай готовое": "הוסיפו עצים, הזיזו את הנא, הוציאו את המוכן",
"Дым успокаивает пчёл, но не перестарайся": "עשן מרגיע את הדבורים, אבל אל תגזימו",
"Не торопись: частые касания пугают. Гладь животных": "לאט: נגיעות מהירות מבהילות. לטפו את החיות",
"Этап ": "שלב ",
": быстрее!": ": מהר יותר!",
"Серия ×": "רצף ×",
"Камень! Жернов треснул": "אבן! אבן הריחיים נסדקה",
"Перемолото!": "נטחן יותר מדי!",
"Камень убран": "האבן הוסרה",
"Мешок: ": "שק: ",
"Крупно": "גס מדי",
"Мелковато": "דק מדי",
"Ветер": "רוח",
"Сгорело!": "נשרף!",
"Румяный!": "זהוב!",
"Сойдёт": "בסדר",
"Сырое!": "נא!",
"Жар": "חום",
"Пригорело!": "נחרך!",
"Убежало!": "גלש!",
"Партия готова!": "המנה מוכנה!",
"Огонь": "אש",
"Узелок!": "קשר!",
"Твёрдый комок!": "גוש קשה!",
"Нить порвалась!": "החוט נקרע!",
"Пресс сорвало!": "המכבש התפוצץ!",
"Катушка полна!": "הסליל מלא!",
"Переливается!": "גולש!",
"Катушка готова!": "הסליל מוכן!",
"Полная банка!": "צנצנת מלאה!",
"Неполная": "לא מלאה",
"Ещё рано": "מוקדם מדי",
"Натяжение": "מתח",
"Давление": "לחץ",
"Сквозняк раздул огонь!": "רוח פרצים ליבתה את האש!",
"Обуглилось!": "נחרך לגמרי!",
"Пересушено!": "יבש מדי!",
"Готово!": "מוכן!",
"Неровно": "לא אחיד",
"Дрова": "עצים",
"Жарко внизу!": "חם מדי למטה!",
"Слишком много дыма: пчёлы улетели!": "יותר מדי עשן: הדבורים עפו!",
"Оса прогнана": "הצרעה גורשה",
"Мало мёда": "מעט מדי דבש",
"Ужалила!": "עקיצה!",
"Мёд!": "דבש!",
"Пчёлы злятся": "הדבורים כועסות",
"Дым": "עשן",
"Пчёлы улетели…": "הדבורים עפו…",
"Испугались!": "הם נבהלו!",
"Битое яйцо!": "ביצה סדוקה!",
"Испорчено!": "מקולקל!",
"Брыкается!": "בועט!",
"Спокойно…": "בשקט…",
"Тревога": "בהלה",
"Подойди к загону, чтобы ухаживать за животными": "התקרבו למכלאה כדי לטפל בחיות",
"серия +": "רצף +",
"Жернова перегрелись!": "אבני הריחיים התחממו יותר מדי!",
"Нагрев": "חום",
"Мешай!": "בחשו!",
"Скачок давления!": "קפיצת לחץ!",
"Нить провисла!": "החוט התרופף!",
"Сброс давления": "הלחץ שוחרר",
"Клапан": "שסתום",
"Гниль попала в пюре!": "ריקבון נכנס למחית!",
"Гниль убрана": "הריקבון הוסר",
"Незрелая!": "לא בשל!",
"Пережарено!": "קלוי יותר מדי!",
"Брак в партии: ": "פגמים שנשארו: ",
"Ровная обжарка": "קלייה אחידה",
"Недожарено": "קלוי מעט מדי",
"Чуть пережарено": "קצת קלוי מדי",
"Хорошее зерно!": "זה היה גרעין טוב!",
"Чисто!": "נקי!",
"Высыпать": "הקישו על התוף כדי לרוקן",
"Убери брак": "הוציאו את הפגומים",
"Соус расслоился!": "הרוטב נפרד!",
"Банка готова!": "הצנצנת מוכנה!",
"Масло ✓": "שמן ✓",
"Темп": "קצב",
"Яйца столкнулись!": "הביצים התנגשו!",
"Битое — в сторону": "הסדוקה הוצאה הצידה",
"Разбились в корзине!": "הן נשברו בסל!",
"Сыр испортился!": "הגבינה התקלקלה!",
"Творог рассыпался": "הגבן התפורר",
"Пересушен!": "יבש מדי!",
"Отжато": "נסחט",
"Головка сыра!": "גלגל גבינה!",
"Рано": "מוקדם מדי",
"Оболочка лопнула!": "המעטפת התפוצצה!",
"Переполнено!": "מלא מדי!",
"Ещё мало": "עדיין מעט מדי",
"Ровная колбаска!": "נקניק מושלם!",
"Крутить": "לסובב",
"Держи поршень": "החזיקו את הבוכנה",
"Валки заклинило!": "הגלילים נתקעו!",
"Не расплющено": "לא שוטח",
"Зазор: ": "מרווח: ",
"Пережато!": "נלחץ חזק מדי!",
"Слабо прессован": "נלחץ חלש מדי",
"Без добавок": "בלי תוספות",
"Брак": "פסול",
"Добавки": "תוספות",
"Пресс": "מכבש",
"Крышка смята!": "המכסה נמעך!",
"Мятая банка!": "פחית מעוכה!",
"Жми, когда банка под головкой": "הקישו כשהפחית מתחת לראש",
"Отбери спелые куски": "בחרו את החתיכות הבשלות",
"Обжарь и отсортируй": "קלו ומיינו",
"Взбей соус ровно": "הקציפו את הרוטב בקצב קבוע",
"Собери яйца без столкновений": "אספו ביצים בלי התנגשויות",
"Сквась, отожми, дай созреть": "הקרישו, סחטו, תנו להבשיל",
"Набей колбаски без пузырей": "מלאו נקניקים בלי בועות אוויר",
"Плющи овёс": "שטחו את שיבולת השועל",
"Формуй батончики": "עצבו את החטיפים",
"Закатай банки": "אטמו את הפחיות",
"Жми спелые и гнилые куски, зелёные не трогай": "הקישו על חתיכות בשלות ורקובות, השאירו את הירוקות",
"Держи огонь, высыпай в нужный цвет, убери брак": "שמרו על האש, רוקנו בצבע הנכון, הוציאו פגמים",
"Стучи по миске ровно, открой масло": "הקישו על הקערה בקצב קבוע, פתחו את השמן",
"Выпускай по одному яйцу, не торопись": "שחררו ביצה אחת בכל פעם, בלי למהר",
"Держи температуру, отжимай и переворачивай вовремя": "שמרו על הטמפרטורה, סחטו והפכו בזמן",
"Держи поршень, прокалывай пузыри, крути колбаску": "החזיקו את הבוכנה, נקבו בועות, סובבו את הנקניק",
"Подстраивай зазор валков под размер комка": "התאימו את מרווח הגלילים לכל גוש",
"Добавки у бункера, плотность под прессом": "תוספות ליד המשפך, צפיפות מתחת למכבש",
"Закатывай ровно под головкой, мятые пропускай": "אטמו בדיוק מתחת לראש, תנו למעוכות לעבור",
"Мимо корзины!": "החטאתם את הסל!",
"Выпускай яйцо, когда корзина под желобом": "שחררו ביצה כשהסל מתחת למגלשה",
"Снова за работу!": "חוזרים לעבודה!",
"Устал… помоги!": "עייף… עזרה!",
"Работник устал: подойди к нему, чтобы он снова взялся за дело": "עובד התעייף: גשו אליו כדי שיחזור לעבודה",
"Команда стала меньше: возвращено $": "הצוות הצטמצם: הוחזרו $",
"Вороны улетели!": "העורבים עפו!",
"Вороны клюют урожай! Беги прогони их": "עורבים מנקרים את היבול! רוצו לגרש אותם",
"Лиса крадётся к загону! Догони и прогони её": "שועל מתגנב אל הדיר! רוצו לגרש אותו",
"Лиса убежала! Животные целы": "השועל ברח! החיות בטוחות",
"Лиса утащила добычу из загона": "השועל סחב תוצרת מהדיר",
"Лиса ушла ни с чем": "השועל הלך בידיים ריקות",
"Игра дня: ": "משחק היום: ",
" — двойная оплата!": " — תשלום כפול!",
"Рекорд: ": "שיא: ",
"Три звезды! Животные работают на 10% быстрее": "שלושה כוכבים! החיות מייצרות עכשיו מהר יותר ב-10%",
"Три звезды! Мастерская работает на 10% быстрее": "שלושה כוכבים! בית המלאכה עובד עכשיו מהר יותר ב-10%",
"Новая звезда!": "כוכב חדש!",
"Новый рекорд: ": "שיא חדש: ",
"До следующей звезды: ": "הכוכב הבא ב-",
", не больше 3 ошибок": ", עם 3 טעויות לכל היותר",
"Сторож": "שומר",
"Прогони ворон и лис": "גרשו עורבים ושועלים",
"Мастер на все руки": "ידי זהב",
"Собери звёзды в мини-играх": "אספו כוכבים במיני-משחקים",
"Новый рекорд!": "שיא חדש!",
"Игра дня ×2": "משחק היום ×2",
"Аврал готов!": "הטירוף מוכן!",
"Аврал": "טירוף",
"Нажми на молнию: 12 секунд скорости и двойной оплаты!": "הקישו על הברק: 12 שניות של מהירות ותשלום כפול!",
"Работай своими руками: коси, носи и продавай, и молния зарядится": "עבדו בעצמכם כדי לטעון: קצרו, סחבו ומכרו",
"АВРАЛ!": "טירוף!",
"Скорость и двойная оплата": "מהירות ותשלום כפול",
"Аврал принёс ещё +$": "הטירוף הכניס עוד $",
"На ферме новый друг: пёс Бублик! Погладь его": "חבר חדש בחווה: הכלב בייגל! הקישו כדי ללטף אותו",
"Бублик учуял клад! Беги за ним и копай": "בייגל הריח אוצר! רוצו אחריו וחפרו",
"Клад! ": "אוצר! ",
"Книга фермера": "ספר החקלאי",
"Устрой авралы": "הפעילו טירופים",
"Ударник": "שעת טירוף",
"Кладоискатель": "צייד אוצרות",
"Выкопай клады": "חפרו אוצרות",
"Коллекционер": "אספן",
"Собери золотые находки": "אספו מציאות זהב",
"Снова золотая находка: ": "שוב מציאת זהב: ",
"Золотая находка!": "מציאת זהב!",
"к доходу навсегда": "הכנסה לתמיד",
"Страница собрана!": "העמוד הושלם!",
"Находки": "מציאות",
"Наряды": "תלבושות",
"Золотые товары попадаются, когда ты сам косишь и забираешь товар из цехов. Каждый новый: +1% к доходу навсегда. Страница: ": "מוצרי זהב מופיעים כשאתם קוצרים ואוספים מבתי המלאכה בעצמכם. כל מוצר חדש: +1% הכנסה לתמיד. עמוד מלא: ",
"Бонус к доходу: ": "בונוס הכנסה: ",
"Новый район": "אזור חדש",
"Твой первый наряд": "התלבושת הראשונה",
"Достигни 5 уровня": "הגיעו לרמה 5",
"Ковбой": "קאובוי",
"Зимний": "חורפי",
"Забери подарок 3 дня подряд": "קחו מתנה 3 ימים ברצף",
"Пират": "פיראט",
"Джентльмен": "ג'נטלמן",
"Летний венок": "זר קיץ",
"Волшебник": "קוסם",
"Собери 15 звёзд в мини-играх": "אספו כוכבים במיני-משחקים",
"Король": "מלך",
"Золотой фермер": "חקלאי הזהב",
"Собери все золотые находки": "אספו את כל מציאות הזהב",
"Новый наряд: ": "תלבושת חדשה: ",
"Он в книге фермера": "היא בספר החקלאי",
"Наряды открываются за игру. Нажми, чтобы надеть.": "תלבושות נפתחות תוך כדי משחק. הקישו כדי ללבוש.",
"Надет": "לבוש",
"Надеть": "ללבוש",
"Клумба": "ערוגת פרחים",
"Стриженый куст": "שיח מעוצב",
"Скамейка": "ספסל",
"Фонарик": "פנס",
"Садовый гном": "גמד גינה",
"Пугало": "דחליל",
"Будка Бублика": "המלונה של בייגל",
"Арка из роз": "קשת ורדים",
"Памятник булке": "פסל הלחם",
"Беседка": "ביתן גן",
"Фонтан": "מזרקה",
"Золотое дерево": "עץ זהב",
"Светит ночью": "מאיר בלילה",
"Вороны рядом клюют вдвое медленнее": "עורבים בסביבה מנקרים לאט פי שניים",
"Бублик чаще находит клады": "בייגל מוצא אוצרות לעיתים קרובות יותר",
"Места для украшений больше нет": "אין מקום לעוד קישוטים",
"Здесь не поставить: нужна свободная трава": "אי אפשר להציב כאן: צריך דשא פנוי",
"Нужна свободная трава": "צריך דשא פנוי",
"Уют: ": "נעימות: ",
"Поставить": "להציב",
"Передвинуть": "להזיז",
"Убрать": "לאחסן",
"чаевые ": "טיפים ",
"Декор": "קישוט",
"Купи украшение и поставь его на любую свободную траву. Нажми на стоящее, чтобы передвинуть. Считаются первые три одинаковых.": "קנו קישוט והציבו אותו על כל דשא פנוי. הקישו על קישוט קיים כדי להזיז. נספרים שלושת הראשונים מכל סוג.",
"Дизайнер": "מעצב",
"Набери уют украшениями": "צברו נעימות בעזרת קישוטים",
"Не хватает монет": "אין מספיק מטבעות",
"Идёт гроза!": "סערה מתקרבת!",
"Накрой поля: постой на каждом": "כסו את השדות: עמדו על כל אחד",
"Идёт жара!": "גל חום מתקרב!",
"Заходи в печи, чтобы они не перегрелись": "בקרו בתנורים כדי שלא יתחממו מדי",
"Тёплый дождик: посевы растут быстрее": "גשם נעים: היבול גדל מהר יותר",
"Урожай спасён! ": "היבול ניצל! ",
"Ничего не подгорело! ": "שום דבר לא נשרף! ",
"Гроза побила урожай: ": "הסערה פגעה ביבול: ",
". Зато земля напилась": ". אבל האדמה רוותה מים",
"Гроза прошла. Земля напилась, всё растёт быстрее": "הסערה חלפה. האדמה רטובה והיבול גדל מהר יותר",
"Жара спала": "גל החום נגמר",
"Накрыто!": "מכוסה!",
"Накрой поля": "כסו את השדות",
"Жара: следи за печами": "גל חום: שימו לב לתנורים",
"Дождик: рост ×1,5": "גשם: צמיחה ×1.5",
"Повелитель погоды": "אדון מזג האוויר",
"Спаси урожай от грозы или печи от жары": "הצילו יבול מסערות או תנורים מחום",
"Пушок": "פלאפי",
"Кнопка": "כפתור",
"Ириска": "טופי",
"Орешек": "בוטן",
"Плюша": "פלוש",
"Зефирка": "מרשמלו",
"Пончик": "דונאט",
"Карамелька": "קרמל",
"Веснушка": "נמשון",
"Топтыжка": "פודינג",
"Крошка": "פירורון",
"Булочка": "לחמנייה",
"Клёпа": "עוגי",
"Соня": "ישנוני",
"Черничка": "אוכמנית",
"Персик": "אפרסק",
"родился малыш ": "נולד גור: ",
"вырастает!": "כבר גדול!",
"навсегда": "לתמיד",
"Заботливые руки": "ידיים אכפתיות",
"Вырасти малышей": "גדלו גורי חיות",
"Вороны": "עורבים",
"Вороны прилетают клевать спелый урожай": "עורבים באים לנקר יבול בשל",
"Беги к ним: улетят, как только подойдёшь": "רוצו אליהם: הם יעופו כשתתקרבו",
"За это дают монеты": "מקבלים על זה מטבעות",
"Лиса": "שועל",
"Ночью лиса крадётся к загонам": "בלילה שועל מתגנב אל הדירים",
"Бублик лает и задерживает её": "בייגל נובח ומעכב אותו",
"Прогони её, пока она не утащила добычу": "גרשו אותו לפני שיגנוב משהו",
"Гроза": "סערה",
"Сначала предупреждение, потом молнии бьют по урожаю": "קודם אזהרה, ואז ברקים פוגעים ביבול",
"Постой на каждом мигающем поле: оно накроется": "עמדו על כל שדה מהבהב כדי לכסות אותו",
"После дождя всё растёт быстрее": "אחרי הגשם היבול גדל מהר יותר",
"Жара": "גל חום",
"Печи греются втрое быстрее": "התנורים מתחממים פי שלושה",
"Подойди к печи, чтобы она остыла": "גשו לתנור כדי לקרר אותו",
"В жару покупатели дают больше чаевых": "לקוחות נותנים יותר טיפים בחום",
"Малыш": "גור",
"Облачко показывает, чего он хочет": "הבועה מראה מה הוא רוצה",
"Постой рядом секунду": "עמדו לידו שנייה",
"После четырёх раз он вырастет, а загон станет работать быстрее": "אחרי ארבע פעמים הוא יגדל והדיר יעבוד מהר יותר",
"Клад": "אוצר",
"Бублик учуял клад: беги за ним": "בייגל הריח אוצר: רוצו אחריו",
"Постой на месте клада, чтобы выкопать": "עמדו על המקום כדי לחפור",
"Внутри монеты или золотая находка": "בפנים: מטבעות או מציאת זהב",
"Мини-игры": "מיני-משחקים",
"Нажми на любой цех, чтобы сыграть": "הקישו על כל בית מלאכה כדי לשחק",
"Три звезды: цех работает на 10% быстрее": "שלושה כוכבים: בית המלאכה עובד מהר יותר ב-10%",
"Каждая игра приносит монеты": "כל משחק מכניס מטבעות",
"Работа своими руками заряжает молнию": "עבודה בידיים טוענת את הברק",
"Нажми на неё: 12 секунд скорости": "הקישו עליו: 12 שניות של מהירות",
"Всё, что продашь сам, стоит вдвое больше": "מה שתמכרו בעצמכם שווה כפול",
"Пёс Бублик": "הכלב בייגל",
"Бублик теперь живёт на ферме и ходит за тобой": "בייגל גר עכשיו בחווה והולך אחריכם",
"Нажми на него, чтобы погладить": "הקישו עליו כדי ללטף",
"Золотые находки": "מציאות זהב",
"Изредка попадаются золотые товары": "מדי פעם מוצאים מוצרי זהב",
"Каждый новый: +1% к доходу навсегда": "כל מוצר חדש: +1% הכנסה לתמיד",
"Все они в книге фермера внизу экрана": "הם בספר החקלאי בתחתית המסך",
"Украшения": "קישוטים",
"Открой книгу фермера, вкладка «Декор»": "פתחו את ספר החקלאי, לשונית קישוט",
"Ставь украшения на любую свободную траву": "הציבו קישוטים על כל דשא פנוי",
"Уютная ферма: покупатели дают больше чаевых": "חווה נעימה: לקוחות נותנים יותר טיפים"
},
};

/* >>> 02_config.js */
/* ===== 02 config: world, items, production chains, boosts ===== */
const WORLD = { x0: -1500, y0: -1250, x1: 1500, y1: 1250 };   /* west and east wings hold the animal districts; horses in the north-east, pigs in the south */
const TILE = 44, COLS = 8, ROWS = 6;
const FONT = '"Nunito","Rubik",ui-rounded,"SF Pro Rounded","Segoe UI",system-ui,-apple-system,Roboto,sans-serif';

/* v = base sell price */
const ITEMS = {
  wheat:   { n: L('Пшеница'),  v: 2 },
  flour:   { n: L('Мука'),     v: 7 },
  bread:   { n: L('Хлеб'),     v: 24 },
  berry:   { n: L('Клубника'), v: 40 },
  jam:     { n: L('Джем'),     v: 140 },
  cake:    { n: L('Торт'),     v: 480 },
  pumpkin: { n: L('Тыква'),    v: 700 },
  puree:   { n: L('Пюре'),     v: 2400 },
  pie:     { n: L('Пирог'),    v: 8200 },
  flower:    { n: L('Цветы'),     v: 12000 },
  honey:     { n: L('Мёд'),       v: 42000 },
  medovik:   { n: L('Медовик'),   v: 145000 },
  cocoa:     { n: L('Какао'),     v: 210000 },
  choco:     { n: L('Шоколад'),   v: 735000 },
  truffle:   { n: L('Трюфели'),   v: 2500000 },
  sunflower: { n: L('Подсолнух'), v: 3600000 },
  seeds:     { n: L('Семечки'),   v: 12600000 },
  oil:       { n: L('Масло'),     v: 44000000 },
  egg:       { n: L('Яйца'),       v: 64000000 },
  mayo:      { n: L('Майонез'),    v: 225000000 },
  sandwich:  { n: L('Сэндвичи'),   v: 780000000 },
  milk:      { n: L('Молоко'),     v: 1100000000 },
  cheese:    { n: L('Сыр'),        v: 3900000000 },
  pizza:     { n: L('Пицца'),      v: 13600000000 },
  wool:      { n: L('Шерсть'),     v: 19500000000 },
  yarn:      { n: L('Пряжа'),      v: 68000000000 },
  sweater:   { n: L('Свитер'),     v: 240000000000 },
  fish:      { n: L('Рыба'),       v: 345000000000 },
  smoked:    { n: L('Копчёная рыба'), v: 1200000000000 },
  canned:    { n: L('Консервы'),   v: 4250000000000 },
  pork:      { n: L('Свинина'),   v: 16000000000000 },
  sausage:   { n: L('Колбаса'),    v: 55000000000000 },
  hotdog:    { n: L('Хот-доги'),   v: 240000000000000 },
  oat:       { n: L('Овёс'),       v: 150000000000000 },
  flakes:    { n: L('Хлопья'),     v: 500000000000000 },
  granola:   { n: L('Мюсли'),      v: 2000000000000000 },
  sufgan:    { n: L('Пончики'),   v: 60 },   /* Hanukkah event only; price follows progress (44_event.js) */
};

/* Each chain: field (crop) -> building 1 (crop -> it1) -> building 2 (it1 [+ ex2] -> it2) -> market */
const CHAINS = [
  {
    id: 'wheat', name: L('Пшеничное поле'), short: L('Пшеница'), ic: '🌾',
    crop: 'wheat', it1: 'flour', it2: 'bread',
    n1: L('Мельница'), n2: L('Пекарня'), s1: 'windmill', s2: 'house',
    hs: { wall: '#f7e2b8', roof: '#c9533a', trim: '#8a3a28' },
    grow: 8, r1: 1.3, r2: 1.0, unlock: 0, cost1: 220, cost2: 1500, cs: 1,
    field: { cx: -390, cy: 40, ent: 'e' },
    b1: { x: -300, y: -218, w: 110, h: 48, zx: -300, zy: -144 },
    b2: { x: -100, y: -240, w: 120, h: 50, zx: -100, zy: -160 },
    pads: { h: [-178, -45], c1: [-395, -144], c2: [-195, -160] },
    cover: null, col: '#f2c230', vest: '#f08a24',
  },
  {
    id: 'berry', name: L('Ягодная поляна'), short: L('Ягоды'), ic: '🍓',
    crop: 'berry', it1: 'jam', it2: 'cake',
    n1: L('Джемоварня'), n2: L('Кондитерская'), s1: 'cauldron', s2: 'house',
    ex2: 'flour',   /* second ingredient of workshop 2: every cake takes 1 jam + 1 flour */
    hs: { wall: '#ffd9e8', roof: '#e0568f', trim: '#a82e63' },
    grow: 11, r1: 1.3, r2: 1.0, unlock: 8000, cost1: 12000, cost2: 45000, cs: 40,
    field: { cx: 390, cy: 40, ent: 'w' },
    b1: { x: 300, y: -218, w: 110, h: 48, zx: 300, zy: -144 },
    b2: { x: 100, y: -240, w: 120, h: 50, zx: 100, zy: -160 },
    pads: { h: [178, -45], c1: [395, -144], c2: [195, -160], unlock: [140, 100] },
    cover: { x0: 190, y0: -330, x1: 610, y1: 210 }, col: '#e63950', vest: '#e85d9a',
  },
  {
    id: 'pumpkin', name: L('Тыквенная ферма'), short: L('Тыквы'), ic: '🎃',
    crop: 'pumpkin', it1: 'puree', it2: 'pie',
    n1: L('Пресс для пюре'), n2: L('Пирожковая'), s1: 'press', s2: 'house',
    hs: { wall: '#ffe9b5', roof: '#a8632b', trim: '#6b3a18' },
    grow: 15, r1: 1.3, r2: 1.0, unlock: 150000, cost1: 220000, cost2: 1000000, cs: 1800,
    field: { cx: 0, cy: 500, ent: 'n' },
    b1: { x: -130, y: 235, w: 110, h: 48, zx: -130, zy: 311 },
    b2: { x: 130, y: 235, w: 120, h: 50, zx: 130, zy: 311 },
    pads: { h: [-230, 500], c1: [-225, 311], c2: [225, 311], unlock: [0, 215] },
    cover: { x0: -200, y0: 355, x1: 200, y1: 650 }, col: '#f58a1f', vest: '#2bb5a0',
  },
  {
    id: 'flowers', name: L('Цветочный луг'), short: L('Цветы'), ic: '🌸',
    crop: 'flower', it1: 'honey', it2: 'medovik',
    n1: L('Пасека'), n2: L('Медовая пекарня'), s1: 'hives', s2: 'house',
    hs: { wall: '#fff0b8', roof: '#c9871f', trim: '#8a5a12' },
    grow: 20, r1: 1.3, r2: 1.0, unlock: 2400000, cost1: 3500000, cost2: 15000000, cs: 25000,
    field: { cx: -530, cy: 585, ent: 'n' },
    b1: { x: -640, y: 285, w: 110, h: 48, zx: -640, zy: 361 },
    b2: { x: -420, y: 285, w: 120, h: 50, zx: -420, zy: 361 },
    pads: { h: [-312, 585], c1: [-530, 361], c2: [-325, 361], unlock: [-300, 232] },
    cover: { x0: -760, y0: 290, x1: -282, y1: 740 }, col: '#f2b52e', vest: '#d9961c',
  },
  {
    id: 'cocoa', name: L('Какао-плантация'), short: L('Какао'), ic: '🍫',
    crop: 'cocoa', it1: 'choco', it2: 'truffle',
    n1: L('Шоколадный чан'), n2: L('Конфетная фабрика'), s1: 'vat', s2: 'house',
    ex2: 'honey',   /* truffles = chocolate + honey from the apiary */
    hs: { wall: '#ead6c6', roof: '#6b3a2a', trim: '#43221a' },
    grow: 26, r1: 1.3, r2: 1.0, unlock: 30000000, cost1: 45000000, cost2: 170000000, cs: 400000,
    field: { cx: 530, cy: 585, ent: 'n' },
    b1: { x: 640, y: 285, w: 110, h: 48, zx: 640, zy: 361 },
    b2: { x: 420, y: 285, w: 120, h: 50, zx: 420, zy: 361 },
    pads: { h: [312, 585], c1: [530, 361], c2: [325, 361], unlock: [300, 232] },
    cover: { x0: 282, y0: 290, x1: 760, y1: 740 }, col: '#8c5a3c', vest: '#7b4fb8',
  },
  {
    id: 'sunflower', name: L('Подсолнечное поле'), short: L('Подсолнухи'), ic: '🌻',
    crop: 'sunflower', it1: 'seeds', it2: 'oil',
    n1: L('Сушилка семечек'), n2: L('Маслобойня'), s1: 'house', s2: 'press', press: '#e2b43a',
    hs: { wall: '#fff3c4', roof: '#d79a1e', trim: '#8a5a12' },
    grow: 30, r1: 1.3, r2: 1.0, unlock: 720000000, cost1: 1100000000, cost2: 4000000000, cs: 7000000,
    field: { cx: 0, cy: -760, ent: 's' },
    b1: { x: -150, y: -505, w: 120, h: 50, zx: -150, zy: -425 },
    b2: { x: 150, y: -500, w: 110, h: 48, zx: 150, zy: -426 },
    pads: { h: [-250, -760], c1: [-268, -425], c2: [268, -426], unlock: [0, -340] },
    cover: { x0: -330, y0: -940, x1: 330, y1: -385 }, col: '#f2c230', vest: '#e0a21a',
  },
  /* ---- animal districts: the "field" is a pen (or a pond), each tile holds an animal that produces ---- */
  {
    id: 'hens', name: L('Птичий двор'), short: L('Курицы'), ic: '🐔', animal: 'hen',
    crop: 'egg', it1: 'mayo', it2: 'sandwich',
    n1: L('Майонезный цех'), n2: L('Сэндвичная'), s1: 'vat', s2: 'house', vat: { body: '#e9e2cf', band: '#b9ae93', liq: '#fff3b8', dark: '#cbbd8e' },
    ex2: 'bread',   /* a sandwich = mayonnaise + bread from the bakery */
    hs: { wall: '#fff6dc', roof: '#e8a33d', trim: '#9a5f17' },
    grow: 34, r1: 1.3, r2: 1.0, unlock: 11000000000, cost1: 16500000000, cost2: 60000000000, cs: 110000000,
    field: { cx: -1180, cy: -400, ent: 'e' },
    b1: { x: -1270, y: -134, w: 110, h: 48, zx: -1270, zy: -60 },
    b2: { x: -1040, y: -134, w: 120, h: 50, zx: -1040, zy: -60 },
    pads: { h: [-930, -400], c1: [-1385, -60], c2: [-930, -60], unlock: [-820, -60] },
    cover: { x0: -1400, y0: -620, x1: -950, y1: -10 }, col: '#f5d77a', vest: '#ffb347',
  },
  {
    id: 'cows', name: L('Молочная ферма'), short: L('Коровы'), ic: '🐄', animal: 'cow',
    crop: 'milk', it1: 'cheese', it2: 'pizza',
    n1: L('Сыроварня'), n2: L('Пиццерия'), s1: 'barn', s2: 'house', barn: '#c9433a',
    ex2: 'flour',   /* pizza = cheese + flour */
    hs: { wall: '#fff1e0', roof: '#c0392b', trim: '#7b241c' },
    grow: 38, r1: 1.3, r2: 1.0, unlock: 195000000000, cost1: 290000000000, cost2: 1070000000000, cs: 1950000000,
    field: { cx: -1180, cy: 450, ent: 'e' },
    b1: { x: -1270, y: 150, w: 110, h: 48, zx: -1270, zy: 224 },
    b2: { x: -1040, y: 150, w: 120, h: 50, zx: -1040, zy: 224 },
    pads: { h: [-930, 450], c1: [-1385, 224], c2: [-930, 224], unlock: [-820, 224] },
    cover: { x0: -1400, y0: 60, x1: -950, y1: 640 }, col: '#f4f4f4', vest: '#3d7bd9',
  },
  {
    id: 'sheep', name: L('Овечье пастбище'), short: L('Овцы'), ic: '🐑', animal: 'sheep',
    crop: 'wool', it1: 'yarn', it2: 'sweater',
    n1: L('Прядильня'), n2: L('Ателье'), s1: 'barn', s2: 'house', barn: '#5b7fb5',
    hs: { wall: '#eef2ff', roof: '#6a5acd', trim: '#3f3590' },
    grow: 42, r1: 1.3, r2: 1.0, unlock: 3400000000000, cost1: 5100000000000, cost2: 18700000000000, cs: 34000000000,
    field: { cx: 1180, cy: -400, ent: 'w' },
    b1: { x: 1270, y: -134, w: 110, h: 48, zx: 1270, zy: -60 },
    b2: { x: 1040, y: -134, w: 120, h: 50, zx: 1040, zy: -60 },
    pads: { h: [930, -400], c1: [1385, -60], c2: [930, -60], unlock: [820, -60] },
    cover: { x0: 950, y0: -620, x1: 1400, y1: -10 }, col: '#e8e8f0', vest: '#8e6bd8',
  },
  {
    id: 'fish', name: L('Рыбный пруд'), short: L('Рыба'), ic: '🐟', animal: 'fish',
    crop: 'fish', it1: 'smoked', it2: 'canned',
    n1: L('Коптильня'), n2: L('Консервный завод'), s1: 'smoke', s2: 'press', press: '#7aa6c2',
    ex2: 'oil',   /* canned fish in sunflower oil */
    hs: { wall: '#e6f4fb', roof: '#2f7fb0', trim: '#1d4f70' },
    grow: 46, r1: 1.3, r2: 1.0, unlock: 60000000000000, cost1: 90000000000000, cost2: 330000000000000, cs: 600000000000,
    field: { cx: 1180, cy: 450, ent: 'w' },
    b1: { x: 1270, y: 150, w: 110, h: 48, zx: 1270, zy: 224 },
    b2: { x: 1040, y: 150, w: 120, h: 50, zx: 1040, zy: 224 },
    pads: { h: [930, 450], c1: [1385, 224], c2: [930, 224], unlock: [820, 224] },
    cover: { x0: 950, y0: 60, x1: 1400, y1: 640 }, col: '#4aa3df', vest: '#2bb5a0',
  },
  {
    id: 'pigs', name: L('Свинарник'), short: L('Свиньи'), ic: '🐖', animal: 'pig',
    crop: 'pork', it1: 'sausage', it2: 'hotdog',
    n1: L('Колбасный цех'), n2: L('Закусочная'), s1: 'barn', s2: 'house', barn: '#8e4f3e',
    ex2: 'bread',   /* a hot dog = sausage + bread from the bakery */
    hs: { wall: '#ffe9e4', roof: '#b5513f', trim: '#6e2f23' },
    grow: 50, r1: 1.3, r2: 1.0, unlock: 250000000000000, cost1: 400000000000000, cost2: 1500000000000000, cs: 20000000000000,
    field: { cx: 0, cy: 1000, ent: 'n' },
    b1: { x: -150, y: 745, w: 110, h: 48, zx: -150, zy: 821 },
    b2: { x: 150, y: 750, w: 120, h: 50, zx: 150, zy: 826 },
    pads: { h: [-250, 1000], c1: [-268, 821], c2: [268, 826], unlock: [0, 1160] },
    cover: { x0: -330, y0: 690, x1: 330, y1: 1130 }, col: '#f2a0a0', vest: '#c2572f',
  },
  {
    id: 'horses', name: L('Конный двор'), short: L('Лошади'), ic: '🐴', animal: 'horse',
    crop: 'oat', it1: 'flakes', it2: 'granola',
    n1: L('Мельница овса'), n2: L('Мюсли-бар'), s1: 'windmill', s2: 'press', press: '#c98b4a',
    ex2: 'honey',   /* muesli bars sweetened with honey */
    hs: { wall: '#f6eadb', roof: '#8b5a2b', trim: '#5a3a1a' },
    grow: 56, r1: 1.3, r2: 1.0, unlock: 1500000000000000, cost1: 4000000000000000, cost2: 15000000000000000, cs: 160000000000000,
    field: { cx: 1180, cy: -1000, ent: 'w' },
    b1: { x: 1270, y: -734, w: 110, h: 48, zx: 1270, zy: -660 },
    b2: { x: 1040, y: -734, w: 120, h: 50, zx: 1040, zy: -660 },
    pads: { h: [930, -1000], c1: [1385, -660], c2: [930, -660], unlock: [820, -660] },
    cover: { x0: 950, y0: -1132, x1: 1400, y1: -620 }, col: '#c9a06b', vest: '#7a4a22',
  },
];

/* the farmer's book pays up to +36 % income (47_album.js): from the third district on, everything costs more,
   so the pace stays as it was (bot: first new farm after about 3.3 hours of play) */
CHAINS.forEach((c, i) => { if (i > 1) for (const k of ['unlock', 'cost1', 'cost2']) c[k] = +(c[k] * 2).toPrecision(2); if (i > 1) c.cs *= 1.5; });

/* decorative dirt paths (world coords) */
const PATHS = [
  [[0, 80], [-110, 62], [-214, 40]],
  [[0, 80], [-100, -160]],
  [[-100, -160], [-300, -144]],
  [[-300, -144], [-300, -96]],
  [[0, 80], [110, 62], [214, 40]],
  [[0, 80], [100, -160]],
  [[100, -160], [300, -144]],
  [[300, -144], [300, -96]],
  [[0, 80], [0, 368]],
  [[-130, 311], [130, 311]],
  [[0, 80], [-150, 150], [-330, 235], [-420, 361]],
  [[-420, 361], [-640, 361]],
  [[-530, 361], [-530, 440]],
  [[0, 80], [150, 150], [330, 235], [420, 361]],
  [[420, 361], [640, 361]],
  [[530, 361], [530, 440]],
  [[0, -25], [0, -425]],
  [[-150, -425], [150, -425]],
  [[0, -425], [0, -628]],
  /* west wing: hens and cows */
  [[-300, -144], [-600, -150], [-880, -60]],
  [[-880, -60], [-1385, -60]],
  [[-880, -60], [-880, 224]],
  [[-880, 224], [-1385, 224]],
  /* the south pigsty and the north-east horse paddock */
  [[0, 368], [0, 700]],
  [[-300, 700], [300, 700]],
  [[880, -60], [880, -660]],
  [[880, -660], [930, -660]],
  /* east wing: sheep and fish */
  [[300, -144], [600, -150], [880, -60]],
  [[880, -60], [1385, -60]],
  [[880, -60], [880, 224]],
  [[880, 224], [1385, 224]],
];

/* worker roles (per chain). base price is multiplied by chain scale */
const ROLES = {
  /* a small team on purpose: the farm needs the player's hands, workers only help (old saves are refunded above the cap) */
  h:  { name: L('Сборщик'), max: 3, base: 40,  g: 1.9, ic: '🧑‍🌾' },
  c1: { name: L('Курьер'),  max: 2, base: 250, g: 1.9, ic: '🚚' },
  c2: { name: L('Грузчик'), max: 2, base: 800, g: 1.9, ic: '📦' },
};

/* timed boosts that crates give */
const BOOSTS = {
  speed:  { name: L('Турбо-ботинки'),  ic: '👟', dur: 25 },
  income: { name: L('Двойной доход'),  ic: '💰', dur: 30 },
  grow:   { name: L('Супер-рост'),     ic: '🌱', dur: 25 },
  work:   { name: L('Бодрая команда'), ic: '⚡', dur: 25 },
  cash:   { name: L('Мешок монет'),    ic: '👛', dur: 0 },
  ad:     { name: L('Доход ×2'),       ic: '📺', dur: 300 },
};

const SAVE_KEY = 'bread-empire-v1';
const PRESTIGE_BASE = 20000000;  /* runEarned for the first golden ear; n ears need n*n*PRESTIGE_BASE */
const PRESTIGE_BONUS = 0.2;    /* +20% income per golden ear */

/* >>> 03_state.js */
/* ===== 03 state: save data, upgrades, derived stats ===== */
let S = null;                                   /* persistent state (plain JSON) */
const BO = { speed: 0, income: 0, grow: 0, work: 0, ad: 0 };   /* runtime boosts, seconds left */

const ITEM_CHAIN = {};
CHAINS.forEach((c, i) => { ITEM_CHAIN[c.crop] = { ch: i, st: 0 }; ITEM_CHAIN[c.it1] = { ch: i, st: 1 }; ITEM_CHAIN[c.it2] = { ch: i, st: 2 }; });
ITEM_CHAIN.sufgan = { ch: -1, st: 2 };   /* event product: sold at the market, no district */

function newState() {
  return {
    v: 1, gv: 3, money: 0, totalEarned: 0, runEarned: 0, gold: 0, prestiges: 0,
    time: 0, saved: Date.now(), goal: 0, upg: {}, pads: {},
    ch: CHAINS.map((c, i) => ({
      unlocked: i === 0,
      procs: [{ built: false, in: 0, in2: 0, out: 0, prog: 0 }, { built: false, in: 0, in2: 0, out: 0, prog: 0 }],
    })),
    stats: { harvested: 0, sold: 0, soldBy: {}, made: {}, crates: 0, burned: 0, bought: 0, ordRush: 0, ordBulk: 0, ordMiss: 0, mgPlayed: 0, scared: 0, pecked: 0, foxStole: 0 },
    mix: CHAINS.map(() => [0, 0, 100]),
    perk: {}, gspent: 0,
    prem: {}, gbuy: 0, name: '',
    life: {}, ach: {},                    /* lifetime counters and unlocked achievements (kept on a new farm) */
    vib: true, music: true, notif: true, notifAsked: false,
    ev: null,                             /* seasonal event progress: { id, sold, got[], stand } */
    daily: { last: '', streak: 0, qday: '', q: [], bonus: false },   /* login streak + today's quests (kept on a new farm) */                    /* paid: permanent x2 income flag, ears bought for the Golden shop */                  /* golden-ear shop: levels and ears spent (the income bonus counts all ears) */   /* % of each district's harvest sold as crop / product 1 / product 2 */
    autoRate: 0, sound: true, intro: false,
    seen: {}, paced: 1,   /* paced: this save knows the pacing cards */
    appBuild: 0,
    alb: {}, albMiss: 0, fit: 'farmer', fitGot: {}, dogMet: 0, deco: [], decoBag: {}, decoSeen: 0, baby: {}, raised: {},   /* golden finds, outfits, the dog (all kept on a new farm) */
    rg: 0, mg: {}, mgs: {}, mgDay: { d: '', key: '' },   /* mgs: best stars and score per mini-game, mgDay: today's featured game (both kept) */
                           /* farm region (kept on a new farm) and mini-game cooldowns per workshop */
    lv: 1, xp: 0, ltn: 0, lt: null,      /* player level (kept on a new farm) and the endless task */                          /* app build that last ran this save */                             /* intro cards already shown (kept on a new farm) */
  };
}
function mergeInto(base, src) {
  for (const k in src) {
    const sv = src[k], bv = base[k];
    if (sv && typeof sv === 'object' && !Array.isArray(sv) && bv && typeof bv === 'object' && !Array.isArray(bv)) mergeInto(bv, sv);
    else if (Array.isArray(sv) && Array.isArray(bv) && bv.length) {   /* fixed-size lists; an empty default is an open-ended one and is taken whole */ sv.forEach((el, j) => { if (el && typeof el === 'object' && bv[j] && typeof bv[j] === 'object') mergeInto(bv[j], el); else if (j < bv.length) bv[j] = el; }); }
    else base[k] = sv;
  }
  return base;
}

/* ---- upgrades registry ---- */
const UPG = [], UPGM = {};
function niceNum(x) {
  if (x < 100) return Math.max(1, Math.round(x));
  const p = Math.pow(10, Math.floor(Math.log10(x)) - 1);
  return Math.round(x / p) * p;
}
function U(o) {
  o.costF = o.costF || (l => niceNum(o.base * Math.pow(o.g, l)));
  o.f = o.f || (v => String(Math.round(v * 100) / 100));
  UPG.push(o); UPGM[o.id] = o;
  return o;
}
const hireId = (role, i) => (role === 'h' ? 'hh' : role === 'c1' ? 'hc1_' : 'hc2_') + i;

/* hero */
U({ id: 'spd',   tab: 'hero', ic: '👟', name: L('Скорость бега'), desc: L('Быстрее бегаешь по ферме'), max: 12, base: 30, g: 1.55, val: l => 130 * (1 + 0.07 * l), f: v => String(Math.round(v)) });
U({ id: 'cap',   tab: 'hero', ic: '🎒', name: L('Рюкзак'), desc: L('Больше товара за одну ходку'), max: 16, base: 25, g: 1.5, val: l => 10 + 4 * l, f: v => v + L(' шт') });
U({ id: 'tractor', tab: 'hero', ic: '🚜', name: L('Трактор'), desc: L('Ездишь на 35% быстрее и возишь в 1,5 раза больше'), need: () => S.ch[1].unlocked || S.prestiges > 0, max: 1, base: 60000, g: 1, val: l => l, f: v => (v ? L('есть') : L('нет')) });
U({ id: 'stam',  tab: 'hero', ic: '💪', name: L('Выносливость'), desc: L('Тяжёлые мешки меньше замедляют, усталость приходит позже'), max: 10, base: 60, g: 1.6, val: l => 1 + 0.15 * l, f: v => '×' + v.toFixed(2) });
U({ id: 'hrate', tab: 'hero', ic: '✂️', name: L('Скорость косы'), desc: L('Срезаешь урожай чаще'), max: 12, base: 45, g: 1.55, val: l => 0.30 * Math.pow(0.88, l), f: v => (1 / v).toFixed(1) + L('/с') });
U({ id: 'hrad',  tab: 'hero', ic: '🎯', name: L('Размах косы'), desc: L('Достаёшь до дальних колосьев'), max: 8, base: 70, g: 1.7, val: l => 48 + 7 * l, f: v => String(Math.round(v)) });
/* team (global) */
U({ id: 'wspd', tab: 'team', ic: '🏃', name: L('Скорость команды'), desc: L('Все помощники бегают быстрее'), max: 12, base: 90, g: 1.6, val: l => 95 * (1 + 0.08 * l), f: v => String(Math.round(v)) });
U({ id: 'carts', tab: 'team', ic: '🛒', name: L('Тележки'), desc: L('Курьеры и грузчики с тележками: на 50% быстрее, везут в 1,5 раза больше'), need: () => S.ch[2].unlocked || S.prestiges > 0, max: 1, base: 400000, g: 1, val: l => l, f: v => (v ? L('есть') : L('нет')) });
U({ id: 'wcap', tab: 'team', ic: '📦', name: L('Грузоподъёмность'), desc: L('Помощники носят больше за раз'), max: 14, base: 110, g: 1.55, val: l => 5 + 2 * l, f: v => v + L(' шт') });
/* business */
U({ id: 'price', tab: 'biz', ic: '📣', name: L('Реклама'), desc: L('Больше денег за каждую продажу'), max: 40, base: 120, g: 1.55, val: l => 1 + 0.12 * l, f: v => '×' + v.toFixed(2) });
U({ id: 'bonus', tab: 'biz', ic: '🎁', name: L('Бонус-ящики'), desc: L('Падают с неба чаще'), max: 6, base: 400, g: 2.2, val: l => 95 * Math.pow(0.88, l), f: v => L('раз в ') + Math.round(v) + L(' с') });
U({ id: 'offl', tab: 'biz', ic: '🌙', name: L('Ночная смена'), desc: L('Доход, пока тебя нет в игре'), max: 8, base: 3000, g: 2.2, val: l => 0.35 + 0.08 * l, f: v => Math.round(v * 100) + '%' });

/* per chain */
CHAINS.forEach((c, i) => {
  const cs = c.cs;
  U({ id: 'grow' + i, tab: 'farm', ch: i, ic: c.animal ? '🌾' : '🌱', name: c.animal ? L('Сытный корм') : L('Удобрения'), desc: c.animal ? L('Животные дают продукт быстрее') : L('Урожай созревает быстрее'), max: 14, base: 60 * cs, g: 1.6, val: l => c.grow * Math.pow(0.9, l), f: v => v.toFixed(1) + L(' с') });
  U({ id: 'plots' + i, tab: 'farm', ch: i, ic: c.animal ? c.ic : '🟫', name: c.animal ? (c.animal === 'fish' ? L('Больше рыбы') : L('Больше животных')) : L('Больше грядок'), desc: c.animal ? L('Новые места в загоне') : L('Засеваем новые участки'), max: 9, base: 90 * cs, g: 1.75, val: l => 12 + 4 * l, f: v => v + L(' шт'), onBuy: () => syncActiveTiles(true) });
  U({ id: 'rate1_' + i, tab: 'farm', ch: i, ic: '⚙️', name: c.n1 + L(': скорость'), desc: L('Перерабатывает быстрее'), need: () => S.ch[i].procs[0].built, max: 14, base: 150 * cs, g: 1.6, val: l => c.r1 * Math.pow(1.2, l), f: v => v.toFixed(1) + L('/с') });
  U({ id: 'rate2_' + i, tab: 'farm', ch: i, ic: '🔥', name: c.n2 + L(': скорость'), desc: L('Готовит быстрее'), need: () => S.ch[i].procs[1].built, max: 14, base: 600 * cs, g: 1.6, val: l => c.r2 * Math.pow(1.2, l), f: v => v.toFixed(1) + L('/с') });
  [['h', L('Сам срезает урожай и несёт дальше'), () => true],
   ['c1', L('Возит ') + ITEMS[c.it1].n.toLowerCase() + L(' на следующий этап'), () => S.ch[i].procs[0].built],
   ['c2', L('Возит ') + ITEMS[c.it2].n.toLowerCase() + L(' на рынок'), () => S.ch[i].procs[1].built]].forEach(([role, desc, need]) => {
    const R = ROLES[role];
    U({ id: hireId(role, i), tab: 'team', ch: i, hire: role, ic: R.ic, name: R.name, desc, need, max: R.max, base: R.base * cs, g: R.g, val: l => l, f: v => String(v), onBuy: () => syncWorkers(true) });
  });
  /* manager: fills this district's customer orders by himself. Deliberately expensive: it automates the one hands-on job left */
  U({ id: 'mg' + i, tab: 'team', ch: i, hire: 'm', mgr: true, ic: '👔', name: L('Управляющий'),
    desc: L('Следит за покупателями и сам готовит и приносит их заказы: ') + [c.crop, c.it1, c.it2].map(t => ITEMS[t].n.toLowerCase()).join(', '),
    need: () => S.ch[0].procs[1].built || S.prestiges > 0, max: 1, base: niceNum(c.cost2 * 6), g: 1, val: l => l, f: v => String(v), onBuy: () => syncWorkers(true) });
});

/* ---- golden-ear shop: permanent perks that survive every new farm ---- */
const PERKS = [
  { id: 'pstart', ic: '💰', name: L('Стартовый капитал'), desc: L('Новая ферма начинается с деньгами'), max: 5, val: l => [0, 1000, 20000, 300000, 4e6, 5e7][l], f: v => '$' + fmt(v) },
  { id: 'pbag', ic: '🎒', name: L('Бездонный рюкзак'), desc: L('Рюкзак вмещает больше'), max: 5, val: l => 6 * l, f: v => '+' + v + L(' шт') },
  { id: 'pteam', ic: '🏃', name: L('Опытная команда'), desc: L('Помощники бегают быстрее'), max: 5, val: l => 1 + 0.12 * l, f: v => '×' + v.toFixed(2) },
  { id: 'pproc', ic: '⚙️', name: L('Мастера цехов'), desc: L('Все цеха работают быстрее'), max: 5, val: l => 1 + 0.15 * l, f: v => '×' + v.toFixed(2) },
  { id: 'ptip', ic: '🎁', name: L('Щедрые покупатели'), desc: L('Больше чаевых, покупатели терпеливее'), max: 5, val: l => 1 + 0.4 * l, f: v => '×' + v.toFixed(1) },
];
const PERKM = {}; PERKS.forEach(p => { PERKM[p.id] = p; });
const PERK_COST = [2, 4, 7, 11, 16];
const plvl = id => ((S.perk && S.perk[id]) | 0);
const pval = id => PERKM[id].val(plvl(id));
const perkCost = id => PERK_COST[plvl(id)];
const goldFree = () => Math.max(0, (S.gold | 0) + (S.gbuy | 0) - (S.gspent | 0));
const premX2 = () => !!(S.prem && S.prem.x2);
const premMgr = () => !!(S.prem && S.prem.mgr);
const mgrOwned = i => premMgr() || (S.upg['mg' + i] | 0) >= 1;
function buyPerk(id) {
  const p = PERKM[id], l = plvl(id);
  if (!p || l >= p.max || goldFree() < PERK_COST[l]) return false;
  S.gspent = (S.gspent | 0) + PERK_COST[l];
  S.perk[id] = l + 1;
  return true;
}

/* ---- derived values ---- */
const lvl = id => (S.upg[id] | 0);
const uval = id => UPGM[id].val(S.upg[id] | 0);
const upgCost = id => UPGM[id].costF(lvl(id));
const upgMaxed = id => lvl(id) >= UPGM[id].max;
const hasTractor = () => (S.upg.tractor | 0) >= 1;
const hasCarts = () => (S.upg.carts | 0) >= 1;
const pSpeed = () => uval('spd') * (RUSH.on ? 1.35 : 1) * (BO.speed > 0 ? 1.45 : 1) * (hasTractor() ? 1.35 : 1);
const pCap = () => Math.round((Math.round(uval('cap')) + pval('pbag')) * (hasTractor() ? 1.5 : 1));
const pHInt = () => uval('hrate') * (RUSH.on ? 0.35 : 1);
const pHRad = () => uval('hrad') * (RUSH.on ? 1.6 : 1);
const wSpeed = () => uval('wspd') * pval('pteam') * (BO.work > 0 ? 1.5 : 1);
const wCap = () => Math.round(uval('wcap'));
const cSpeed = () => wSpeed() * (hasCarts() ? 1.5 : 1);   /* couriers and porters push carts */
const cCap = () => Math.round(wCap() * (hasCarts() ? 1.5 : 1));
const priceMult = () => albMult() * regionMod('price') * uval('price') * (1 + PRESTIGE_BONUS * S.gold) * (BO.income > 0 ? 2 : 1) * (BO.ad > 0 ? 2 : 1) * (premX2() ? 2 : 1) * lvMult();
const growTime = i => uval('grow' + i) / (BO.grow > 0 ? 3 : 1);
const nPlots = i => Math.round(uval('plots' + i));
const procRate = (i, k) => uval((k === 0 ? 'rate1_' : 'rate2_') + i) * pval('pproc') * mgMaster(MGKEYS[i][k]);   /* 3 stars in its mini-game: +10 % (08_mastery.js) */
/* production mix: share (0..1) of items at stage st (0 crop, 1 product 1) that should go on to the next workshop */
function mixOf(i) { const m = S.mix && S.mix[i]; return m && m.length === 3 ? m : [0, 0, 100]; }
function mixQ(i, st) {
  const m = mixOf(i);
  if (st === 0) return (m[1] + m[2]) / 100;
  const s = m[1] + m[2];
  return s > 0 ? m[2] / s : 0;
}
function setMix(i, m) { S.mix[i] = m.slice(); MIXN[i] = [[0, 0], [0, 0]]; }
const MIXN = CHAINS.map(() => [[0, 0], [0, 0]]);   /* runtime: [sent to workshop, total] per stage, keeps the split exact */
const prestigeGain = () => Math.floor(Math.sqrt(Math.max(0, S.runEarned) / PRESTIGE_BASE));

function upgVisible(u) {
  if (u.ch !== undefined && !S.ch[u.ch].unlocked) return false;
  if (u.mgr && premMgr()) return false;   /* bought for real money: every district has one already */
  return !u.need || u.need();
}
function buyUpg(id, free) {
  const u = UPGM[id], l = lvl(id);
  if (l >= u.max) return false;
  const c = u.costF(l);
  if (!free) { if (S.money < c) return false; S.money -= c; dq('upg', 1); }
  S.upg[id] = l + 1;
  if (u.onBuy) u.onBuy(l + 1);
  return true;
}
function buyMany(id, mode) {
  const lim = mode === 'max' ? 999 : (+mode || 1);
  let n = 0;
  while (n < lim && buyUpg(id, false)) n++;
  return n;
}

/* >>> 04_world.js */
/* ===== 04 world: entities built from config + state ===== */
const W = { fields: [], procs: [], pads: [], trees: [], decor: [], market: null, workers: [], customers: [], orders: [], crates: [] };
let nextId = 1;

function buildWorld() {
  W.ev = null;   /* the event stand is re-made by evTick for the current save */
  const m = { x: 0, y: 0, w: 120, h: 44, zx: 0, zy: 80, zr: 62, bounce: 0, pend: 0, pendN: 0, pendT: 0, combo: 0, comboT: 0 };
  m.fp = { x0: -60, y0: -22, x1: 60, y1: 22 };
  W.market = m;
  W.fields = CHAINS.map(makeField);
  W.procs = CHAINS.map((c, i) => [makeProc(c, i, 0), makeProc(c, i, 1)]);
  W.pads = [];
  CHAINS.forEach(makePads);
  W.workers = []; W.customers = []; W.orders = []; W.crates = [];
  makeTrees();
  makeDecor();
  syncActiveTiles(false);
  syncWorkers(false);
}

function makeField(c, i) {
  const f = c.field, w = COLS * TILE, h = ROWS * TILE;
  const x0 = f.cx - w / 2, y0 = f.cy - h / 2, x1 = x0 + w, y1 = y0 + h;
  const tiles = [];
  for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) {
    const hx = x0 + q * TILE + TILE / 2, hy = y0 + r * TILE + TILE / 2;
    tiles.push({ x: hx, y: hy, hx, hy, g: 1, active: false, ph: rnd(TAU), res: null, pop: 0, shake: 0, an: null });   /* hx, hy: home slot; x, y follow an animal that wanders */
  }
  const ex = f.ent === 'e' ? x1 : f.ent === 'w' ? x0 : f.cx;
  const ey = f.ent === 'n' ? y0 : f.ent === 's' ? y1 : f.cy;
  const order = tiles.map((_, k) => k).sort((a, b) => dist(tiles[a].x, tiles[a].y, ex, ey) - dist(tiles[b].x, tiles[b].y, ex, ey));
  const home = { x: f.ent === 'e' ? x1 + 34 : f.ent === 'w' ? x0 - 34 : f.cx, y: f.ent === 'n' ? y0 - 34 : f.ent === 's' ? y1 + 34 : f.cy };
  return { ch: i, c, cx: f.cx, cy: f.cy, x0, y0, x1, y1, tiles, order, ex, ey, home, nAct: 0, ent: f.ent };
}

function makeProc(c, i, k) {
  const b = k === 0 ? c.b1 : c.b2;
  return {
    ch: i, k, c, x: b.x, y: b.y, w: b.w, h: b.h, zx: b.zx, zy: b.zy, zr: 58,
    st: S.ch[i].procs[k],
    inType: k === 0 ? c.crop : c.it1, outType: k === 0 ? c.it1 : c.it2,
    inCap: 60, outCap: 100,
    exType: k === 1 ? (c.ex2 || null) : null, exCap: 60,
    style: k === 0 ? c.s1 : c.s2, name: k === 0 ? c.n1 : c.n2, hs: c.hs,
    ang: rnd(TAU), working: false, spawn: 1, pulse: 0, smokeT: 0, full: 0,
    fp: { x0: b.x - b.w / 2, y0: b.y - b.h / 2, x1: b.x + b.w / 2, y1: b.y + b.h / 2 },
  };
}

function addPad(o) { W.pads.push(Object.assign({ r: 32, active: false, armed: true, shown: 0, pulse: rnd(TAU), coinT: 0 }, o)); }
function makePads(c, i) {
  if (i > 0) {
    addPad({
      id: 'u' + i, ch: i, kind: 'unlock', x: c.pads.unlock[0], y: c.pads.unlock[1], r: 42,
      label: c.name, sub: L('Открыть район'), cost: () => c.unlock,
      visible: () => !S.ch[i].unlocked && S.ch[i - 1].procs[1].built, buy: () => unlockChain(i),
    });
  }
  addPad({
    id: 'b1_' + i, ch: i, kind: 'build', k: 0, x: c.b1.zx, y: c.b1.zy, r: 44,
    label: c.n1, sub: ITEMS[c.crop].n + '' + ARW + '' + ITEMS[c.it1].n, cost: () => c.cost1,
    visible: () => S.ch[i].unlocked && !S.ch[i].procs[0].built && (i > 0 || lvl('hh0') >= 1), buy: () => buildProc(i, 0),
  });
  addPad({
    id: 'b2_' + i, ch: i, kind: 'build', k: 1, x: c.b2.zx, y: c.b2.zy, r: 44,
    label: c.n2, sub: ITEMS[c.it1].n + '' + ARW + '' + ITEMS[c.it2].n, cost: () => c.cost2,
    visible: () => S.ch[i].unlocked && S.ch[i].procs[0].built && !S.ch[i].procs[1].built, buy: () => buildProc(i, 1),
  });
  ['h', 'c1', 'c2'].forEach(role => {
    const id = hireId(role, i), R = ROLES[role], pp = c.pads[role];
    addPad({
      id: 'p' + id, ch: i, kind: 'hire', role, x: pp[0], y: pp[1], r: 30,
      label: R.name, sub: () => L('Нанять ') + lvl(id) + '/' + R.max, cost: () => upgCost(id),
      visible: () => S.ch[i].unlocked && !upgMaxed(id) && upgVisible(UPGM[id]),
      buy: () => { buyUpg(id, true); },
    });
  });
}
const padById = id => W.pads.find(p => p.id === id);

function makeTrees() {
  const r = mkRng(4242);
  W.trees = [];
  const add = (x, y, ch) => { if (inPond(x, y, 26)) return; W.trees.push({ x, y, s: 0.85 + r() * 0.5, ch: ch === undefined ? -1 : ch, fall: 0, delay: r() * 0.6, k: r() < 0.3 ? 1 : 0 }); };
  for (let layer = 0; layer < 3; layer++) {
    const off = layer * 34;
    for (let x = WORLD.x0 - 50; x <= WORLD.x1 + 50; x += 46) {
      add(x + r() * 18 - 9, WORLD.y0 - 8 - off - r() * 12);
      add(x + r() * 18 - 9, WORLD.y1 + 14 + off + r() * 12);
    }
    for (let y = WORLD.y0 - 40; y <= WORLD.y1 + 40; y += 46) {
      add(WORLD.x0 - 8 - off - r() * 12, y + r() * 18 - 9);
      add(WORLD.x1 + 8 + off + r() * 12, y + r() * 18 - 9);
    }
  }
  CHAINS.forEach((c, i) => {
    if (!c.cover) return;
    const cv = c.cover, u = c.pads.unlock;
    for (let y = cv.y0; y <= cv.y1; y += 38) for (let x = cv.x0; x <= cv.x1; x += 38) {
      const tx = x + r() * 20 - 10, ty = y + r() * 20 - 10;
      if (u && Math.hypot(tx - u[0], ty - u[1]) < 105) continue;   /* tall crowns would hide the unlock pad */
      add(tx, ty, i);
    }
  });
  W.trees = W.trees.filter(t => t.ch < 0 || !S.ch[t.ch].unlocked);
}

function distSeg(px, py, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  let t = l2 ? ((px - a[0]) * dx + (py - a[1]) * dy) / l2 : 0;
  t = clamp(t, 0, 1);
  return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
}
function nearStation(x, y, opened) {   /* opened: the forest over a district does not count, for decorating one that is open */
  for (const f of W.fields) if (x > f.x0 - 24 && x < f.x1 + 24 && y > f.y0 - 24 && y < f.y1 + 24) return true;
  for (const c of CHAINS) {
    for (const b of [c.b1, c.b2]) {
      if (Math.abs(x - b.x) < b.w / 2 + 34 && y > b.y - b.h / 2 - 100 && y < b.y + b.h / 2 + 34) return true;
      if (dist(x, y, b.zx, b.zy) < 84) return true;
    }
    for (const k in c.pads) if (dist(x, y, c.pads[k][0], c.pads[k][1]) < 54) return true;
    if (!opened && c.cover && x > c.cover.x0 - 10 && x < c.cover.x1 + 10 && y > c.cover.y0 - 10 && y < c.cover.y1 + 10) return true;
  }
  if (Math.abs(x) < 110 && y > -140 && y < 150) return true;
  for (const p of PATHS) for (let j = 0; j < p.length - 1; j++) if (distSeg(x, y, p[j], p[j + 1]) < 30) return true;
  return false;
}
function makeDecor() {
  const r = mkRng(777);
  groundReset();
  W.decor = [];
  const nDecor = Math.round(560 * (WORLD.x1 - WORLD.x0) / 1560);   /* same density on a wider map */
  for (let n = 0; n < nDecor; n++) {
    const x = WORLD.x0 + 10 + r() * (WORLD.x1 - WORLD.x0 - 20), y = WORLD.y0 + 10 + r() * (WORLD.y1 - WORLD.y0 - 20);
    if (nearStation(x, y) || inPond(x, y, 14)) continue;
    const q = r();
    W.decor.push({ x, y, k: q < 0.42 ? 0 : q < 0.7 ? 1 : q < 0.84 ? 2 : q < 0.92 ? 3 : 4, s: 0.7 + r() * 0.7, c: (r() * 4) | 0 });
  }
}

function syncActiveTiles(anim) {
  W.fields.forEach((f, i) => {
    const n = Math.min(nPlots(i), f.tiles.length);
    f.order.forEach((idx, k) => {
      const t = f.tiles[idx], on = k < n;
      if (on && !t.active && anim) { t.g = 0; t.pop = 1; }
      t.active = on;
    });
    f.nAct = n;
  });
}

function mgrHome(i) {   /* manager waits beside the district's newest workshop */
  const p = W.procs[i], z = p[1].st.built ? p[1] : p[0].st.built ? p[0] : null;
  return z ? { x: z.zx + 40, y: z.zy + 30 } : W.fields[i].home;
}
function homeOf(role, i) {
  if (role === 'h') return W.fields[i].home;
  if (role === 'm') return mgrHome(i);
  const pr = W.procs[i][role === 'c1' ? 0 : 1];
  return { x: pr.zx, y: pr.zy };
}
function spawnWorker(role, i, anim) {
  const h = homeOf(role, i);
  const w = {
    id: nextId++, role, ch: i, isP: false, x: h.x + rnd(-10, 10), y: h.y + rnd(-10, 10), vx: 0, vy: 0, face: 1, walk: 0,
    carry: [], st: role === 'h' ? 'seek' : 'idle', tile: null, wait: 0, hcd: 0, tcd: 0, swing: 0,
    spawn: anim ? 0 : 1, ox: rnd(-26, 26), oy: rnd(-14, 14),
  };
  W.workers.push(w);
  if (anim) { fxPoof(w.x, w.y, 10); Sfx.play('whoosh'); }
}
function syncWorkers(anim) {
  CHAINS.forEach((c, i) => {
    ['h', 'c1', 'c2', 'm'].forEach(role => {
      const want = role === 'm' ? (mgrOwned(i) && S.ch[i].unlocked ? 1 : 0) : lvl(hireId(role, i));
      let have = 0;
      for (const w of W.workers) if (w.ch === i && w.role === role) have++;
      for (let n = have; n < want; n++) spawnWorker(role, i, anim);
      for (let n = have; n > want; n--) { const k = W.workers.findIndex(w => w.ch === i && w.role === role); if (k >= 0) W.workers.splice(k, 1); }   /* a smaller team after the caps came down */
    });
  });
}

function buildProc(i, k) {
  const pr = W.procs[i][k];
  pr.st.built = true; pr.spawn = 0;
  fxPoof(pr.x, pr.y + pr.h / 2, 18); fxConfetti(pr.x, pr.y - 20, 26);
  FX.shake = 7;
  Sfx.play('unlock');
  toast(L('Построено: ') + pr.name + '!', 'good');
  if (pr.exType) setTimeout(() => toast(ITEMS[pr.outType].n + ' = ' + ITEMS[pr.inType].n.toLowerCase() + ' + ' + ITEMS[pr.exType].n.toLowerCase() + L('. Вези ') + ITEMS[pr.exType].n.toLowerCase() + L(' сюда!'), 'good'), 1800);
}
function unlockChain(i) {
  S.ch[i].unlocked = true;
  W.trees.forEach(t => { if (t.ch === i) { t.falling = true; t.fallDelay = t.delay * 0.8; } });
  FX.shake = 10;
  Sfx.play('unlock');
  const c = CHAINS[i];
  banner(L('Новый район!'), c.name);
  const f = W.fields[i];
  fxConfetti(f.cx, f.cy, 40);
  if (typeof camFly === 'function' && running) camFly(f.cx, f.cy);   /* show the new district */
  setTimeout(() => { for (let k = 0; k < 3; k++) setTimeout(() => fxConfetti(f.cx + rnd(-120, 120), f.cy + rnd(-80, 80), 30), k * 350); }, 900);
}

function obstacleRects() {
  const r = [W.market.fp];
  for (let i = 0; i < CHAINS.length; i++) {
    for (let k = 0; k < 2; k++) if (S.ch[i].procs[k].built) r.push(W.procs[i][k].fp);
    if (CHAINS[i].cover && !S.ch[i].unlocked) r.push(CHAINS[i].cover);
  }
  return r;
}
function collideCircle(a, rad, rects) {
  for (const r of rects) {
    const cx = clamp(a.x, r.x0, r.x1), cy = clamp(a.y, r.y0, r.y1);
    const dx = a.x - cx, dy = a.y - cy, d2 = dx * dx + dy * dy;
    if (d2 < rad * rad) {
      if (d2 > 1e-6) { const d = Math.sqrt(d2); a.x = cx + dx / d * rad; a.y = cy + dy / d * rad; }
      else {
        const l = a.x - r.x0, rr = r.x1 - a.x, t = a.y - r.y0, b = r.y1 - a.y, m = Math.min(l, rr, t, b);
        if (m === l) a.x = r.x0 - rad; else if (m === rr) a.x = r.x1 + rad; else if (m === t) a.y = r.y0 - rad; else a.y = r.y1 + rad;
      }
    }
  }
}

/* >>> 05_load.js */
/* ===== 05 load: carry weight and stamina, workshop heat, ingredient shortages =====
   Carry: the backpack still holds pCap() items. Heavy goods (sacks of flour and oats, milk churns, pork, smoked fish,
   pumpkins) slow the player a little and tire him. Stamina drains while he hauls heavy loads and comes back when he
   carries light ones or stands still. The Stamina upgrade softens both; the tractor carries the weight for him.
   Heat: ovens, cauldrons, presses and smokehouses warm up while they run unattended. Visiting the workshop (or playing
   its mini-game) tends it; dumping a big load at once stokes it. If heat reaches the top, the batch burns: a few
   finished goods are lost and the workshop stops for a few seconds. A manager keeps it steady; couriers halve the heat.
   Shortages: a workshop that needs a second ingredient shows which one is missing. If it waits long, or the workshop
   that makes the ingredient is not built, it buys a small batch on the market (at a mark-up, only with money to spare)
   so a recipe never blocks the farm.
   Heat, stamina and shortage timers are not saved: a reload starts cool, rested and calm. */

const ITEM_W = { flour: 1.25, oat: 1.4, pumpkin: 1.2, milk: 1.5, pork: 1.5, smoked: 1.4 };   /* flour is light on purpose: it is hauled from the first minute */
const itemW = t => ITEM_W[t] || 1;
const HEAT_STYLES = { house: 1, cauldron: 1, press: 1, smoke: 1 };
const HEAT_RISE = 1 / 120;     /* full heat after ~2 minutes of unattended work */
const BURN_STALL = 4;          /* seconds a burnt workshop is out of action */
const SUPPLY_WAIT = 45;        /* seconds of waiting before the market delivers */

/* ---------- carry weight and stamina ---------- */
/* heaviness: 0 = only light goods, 1 = a full backpack of the heaviest */
function loadHeavy(a) {
  if (!S.ch[1].unlocked && !S.prestiges) return 0;   /* weight starts to matter once the farm grows past the first field */
  let x = 0;
  for (const it of a.carry) x += itemW(it.t) - 1;
  return clamp(x / (Math.max(1, pCap()) * 0.6), 0, 1);
}
const stamVal = () => uval('stam');
/* speed factor for the player: a little slower when heavy, more when out of breath */
function loadSpeedMult() {
  if (hasTractor() || RUSH.on) return 1;
  const h = loadHeavy(P), soft = 1 / stamVal();
  let m = 1 - 0.15 * h * soft;
  if ((P.stam ?? 1) < 0.15) m *= 0.9;
  return m;
}
function updateStamina(dt, moving) {
  if (P.stam === undefined) P.stam = 1;
  const h = hasTractor() ? 0 : loadHeavy(P);
  if (moving && h > 0.3) P.stam = Math.max(0, P.stam - dt * (h - 0.3) * 0.09 / stamVal());   /* only really heavy loads tire: a pack of flour hardly does */
  else P.stam = Math.min(1, P.stam + dt * (moving ? 0.06 : 0.18));
  if (P.stam < 0.15 && !P.tiredShown) { P.tiredShown = true; ftext(P.x, P.y - 80, L('Устал: тяжёлый груз'), { color: '#ffb3a8', size: 14, life: 1.6 }); }
  if (P.stam > 0.5) P.tiredShown = false;
}

/* ---------- heat ---------- */
const heats = pr => !!HEAT_STYLES[pr.style];
function heatStep(pr, i, dt) {
  if (!heats(pr)) return;
  if (pr.heat === undefined) pr.heat = 0;
  const steady = mgrOwned(i), courier = (S.upg[hireId(pr.k === 0 ? 'c1' : 'c2', i)] | 0) > 0;
  if (P.zone === pr) pr.heat = Math.max(0, pr.heat - dt * 0.35);   /* tending */
  else if (pr.working) pr.heat += dt * HEAT_RISE * (courier ? 0.5 : 1) * regionMod('heat') * wxHeat(pr);
  else pr.heat = Math.max(0, pr.heat - dt / 25);
  if (steady) pr.heat = Math.min(pr.heat, 0.6);   /* a manager never lets it burn */
  if (pr.heat >= 0.75 && !pr.hotShown) { pr.hotShown = true; ftext(pr.zx, pr.zy - 60, L('Перегрев! Загляни в цех'), { color: '#ffb36b', size: 14, life: 1.8 }); }
  if (pr.heat < 0.5) pr.hotShown = false;
  if (pr.heat >= 1) burn(pr);
}
function burn(pr) {
  const st = pr.st, lost = Math.min(st.out, 3);
  st.out -= lost; st.prog = 0;
  pr.burnT = BURN_STALL; pr.heat = 0.35; pr.working = false;
  S.stats.burned = (S.stats.burned | 0) + 1; if (WX.ovens.includes(pr)) WX.lost++;
  ftext(pr.zx, pr.zy - 60, L('Подгорело!') + (lost ? ' −' + lost : ''), { color: '#ff8a7a', size: 15, life: 1.8 });
  for (let k = 0; k < 8; k++) part(pr.x + rnd(-20, 20), pr.y - pr.h / 2 - rnd(0, 20), { vx: rnd(-10, 10), vy: -rnd(25, 45), life: rnd(1, 1.6), size: rnd(5, 8), color: 'rgba(60,50,45,.6)', kind: 'smoke', grow: 12 });
  Sfx.play('drop');
}
/* unloading a big pile at once fans the fire */
function stoke(pr) { if (heats(pr) && !mgrOwned(pr.ch)) pr.heat = Math.min(0.99, (pr.heat || 0) + 0.012); }
function tend(pr) { if (pr) { pr.heat = 0; pr.hotShown = false; } }

/* ---------- second-ingredient shortages ---------- */
function exSource(t) { for (const q of allProcs()) if (q.outType === t) return q; return null; }
function supplyStep(pr, i, dt) {
  if (!pr.exType) return;
  const st = pr.st;
  const short = st.in >= 1 && st.in2 < 1 && st.out < pr.outCap;
  pr.short = short;
  if (!short) { pr.waitT = 0; return; }
  pr.waitT = (pr.waitT || 0) + dt;
  const src = exSource(pr.exType), srcDown = !src || !src.st.built || !S.ch[src.ch].unlocked;
  if (pr.waitT < (srcDown ? 12 : SUPPLY_WAIT)) return;
  /* the market delivers a small batch: 5 units at 1.5x their price, if there is money to spare */
  const n = 5, cost = Math.ceil(ITEMS[pr.exType].v * 1.5 * n);
  if (S.money < cost * 3) return;
  S.money -= cost; st.in2 += n; pr.waitT = 0;
  S.stats.bought = (S.stats.bought | 0) + n;
  ftext(pr.zx, pr.zy - 60, L('Закупка: ') + ITEMS[pr.exType].n + ' ×' + n + ' −$' + fmt(cost), { color: '#ffe9a8', size: 13, life: 2 });
}

/* >>> 05_logic.js */
/* ===== 05 logic: one simulation step ===== */
const P = { isP: true, id: 0, x: -110, y: 56, vx: 0, vy: 0, face: 1, walk: 0, carry: [], hcd: 0, tcd: 0, swing: 0, still: 0, combo: 0, comboT: 0, fullT: 0, dust: 0, zone: null };
const inp = { x: 0, y: 0 };
const inc = { acc: 0, work: 0, t: 0, rate: 0 };
const FX = { parts: [], texts: [], fly: [], coins: [], shake: 0 };
const T = { t: 0 };
const GAME = { crateT: 45, goalT: 0 };

/* ---------- effects ---------- */
function part(x, y, o) {
  if (FX.parts.length > 700) return;
  const p = { x, y, vx: 0, vy: 0, g: 0, life: 0.6, age: 0, size: 3, color: '#fff', kind: 'dot', rot: 0, vr: 0, grow: 0, gy: 1e9, bn: 0 };   /* gy, bn: ground line and bounce (05_physics.js) */
  for (const k in o) p[k] = o[k];
  FX.parts.push(p);
}
function fxPoof(x, y, n) {
  for (let i = 0; i < n; i++) {
    const a = rnd(TAU), s = rnd(20, 70);
    part(x, y, { vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.5 - 10, life: rnd(0.35, 0.7), size: rnd(4, 9), color: 'rgba(255,255,255,.8)', kind: 'smoke', grow: 14 });
  }
}
function fxConfetti(x, y, n) {
  const cols = ['#ffc72c', '#ff5b4a', '#38c26b', '#47a7ff', '#ff8fc0', '#ffffff'];
  for (let i = 0; i < n; i++) {
    const a = rnd(TAU), s = rnd(60, 190);
    part(x, y, { vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, g: 380, life: rnd(0.8, 1.5), size: rnd(3, 5.5), color: cols[i % cols.length], kind: 'conf', rot: rnd(TAU), vr: rnd(-9, 9) });
  }
}
function ftext(x, y, str, o) {
  const t = { x, y, str, age: 0, life: 1, vy: -36, color: '#fff', size: 15 };
  if (o) for (const k in o) t[k] = o[k];
  FX.texts.push(t);
  if (FX.texts.length > 50) FX.texts.shift();
}
function fly(type, x0, y0, tgt, dy) {
  if (FX.fly.length > 90) return;
  FX.fly.push({ t: type, x0, y0, tgt, dy: dy || 0, age: 0, dur: 0.3 });
}
function coinsToHud(n, wx, wy) {
  if (FX.coins.length > 40) return;
  const s = worldToScreen(wx, wy);
  for (let i = 0; i < n; i++) FX.coins.push({ x0: s.x + rnd(-14, 14), y0: s.y + rnd(-10, 10), age: -i * 0.05, dur: rnd(0.55, 0.8), arc: rnd(30, 70) });
}

/* ---------- items & money ---------- */
function addMoney(v, a) {
  S.money += v; S.totalEarned += v; S.runEarned += v;
  dq('earn', v);
  inc.acc += v;
  if (a && !a.isP) inc.work += v;
}
function giftMoney(v) { S.money += v; S.totalEarned += v; S.runEarned += v; }

/* the market refuses goods that a workshop is meant to process, unless that workshop's input is full (overflow valve) */
/* workshops that use t as their second ingredient and want more of it now.
   Several workshops can share one ingredient (flour: cake shop and pizzeria), so loads take turns between them.
   The item's own next workshop joins the turns only when its product is itself needed elsewhere (bread for sandwiches). */
const EXRR = {};
function exNeed(t) {
  const list = [];
  for (const pr of allProcs()) {
    if (pr.ev && t === pr.inType && pr.st.in < 24) return pr;   /* holiday stand: keep some flour there */
    if (pr.exType === t && pr.st.built && pr.st.in2 < 24) list.push(pr);   /* keep a small buffer each */
  }
  if (!list.length) return null;
  const info = ITEM_CHAIN[t];
  if (info && info.st < 2) {   /* its own workshop takes a turn too when what it makes is someone's second ingredient (bread for sandwiches) */
    const own = W.procs[info.ch][info.st];
    if (own.st.built && own.st.in < own.inCap && mixQ(info.ch, info.st) > 0 && allProcs().some(q => q.exType === own.outType && q.st.built)) list.push(null);
  }
  EXRR[t] = ((EXRR[t] | 0) + 1) % list.length;
  return list[EXRR[t]];
}
const takes = (pr, t) => (t === pr.inType && pr.st.in < pr.inCap) || (t === pr.exType && pr.st.in2 < pr.exCap);
function marketAccepts(t) {
  const info = ITEM_CHAIN[t];
  if (!info) return false;
  if (info.st === 2) return true;
  const pr = W.procs[info.ch][info.st];
  return !pr.st.built || pr.st.in >= pr.inCap || mixQ(info.ch, info.st) < 1;   /* the production mix asks to sell some of it */
}
function sinkFor(t) {
  const info = ITEM_CHAIN[t];
  if (!info) return null;
  const ex = exNeed(t); if (ex) return { kind: 'proc', pr: ex };
  if (info.st < 2 && mixQ(info.ch, info.st) > 0) { const pr = W.procs[info.ch][info.st]; if (pr.st.built && pr.st.in < pr.inCap) return { kind: 'proc', pr }; }
  return marketAccepts(t) ? { kind: 'market' } : null;
}
/* helpers split their loads between the workshop and the market so the totals follow the production mix */
function routeFor(t, n) {
  const info = ITEM_CHAIN[t];
  const ex = exNeed(t); if (ex) return { kind: 'proc', pr: ex };   /* a second-ingredient workshop is short: feed it first */
  if (!info || info.st === 2) return { kind: 'market' };
  const pr = W.procs[info.ch][info.st];
  if (!pr.st.built) return { kind: 'market' };
  const q = mixQ(info.ch, info.st), c = MIXN[info.ch][info.st];
  if (c[1] > 400) { c[0] *= 0.5; c[1] *= 0.5; }
  const toProc = q >= 1 || (q > 0 && c[0] + n / 2 <= q * (c[1] + n) + 1e-9);
  c[1] += n; if (toProc) c[0] += n;
  if (toProc && pr.st.in < pr.inCap) return { kind: 'proc', pr };
  return { kind: 'market' };
}
const capOf = a => (a.isP ? pCap() : a.role === 'c1' || a.role === 'c2' ? cCap() : wCap());
function stackTop(a) {
  const s = a.isP ? 1 : 0.88;
  return { x: a.x, y: a.y - (44 + Math.min(a.carry.length, 14) * 4.5) * s };
}
function takeOne(a, pred) {
  for (let i = a.carry.length - 1; i >= 0; i--) if (pred(a.carry[i].t)) return a.carry.splice(i, 1)[0];
  return null;
}
function giveItem(a, type, sx, sy) { a.carry.push({ t: type, a: 0, sx, sy }); }

function transfer(a, dt, fn, interval) {
  a.tcd = Math.max(a.tcd - dt, -0.06);
  let n = 0;
  while (a.tcd <= 0 && n < 5) {
    if (!fn()) break;
    n++; a.tcd += interval;
  }
  return n;
}
function doSell(a, force) {
  const it = takeOne(a, force ? () => true : t => marketAccepts(t) || (a.isP && orderFor(t)));
  if (!it) return false;
  const m = W.market, v0 = ITEMS[it.t].v * priceMult() * fairMult(it.t), v = a.isP && RUSH.on ? v0 * 2 : v0;   /* a rush doubles what the player sells by hand */
  addMoney(v, a);
  if (a.isP) { if (RUSH.on) RUSH.earned += v0; else rushLoad(0.055); orderProgress(it.t); }
  S.stats.sold++; dq('sell', 1, it.t); evSold(it.t); S.stats.soldBy[it.t] = (S.stats.soldBy[it.t] | 0) + 1;
  m.bounce = 1; m.pend += v; m.pendN++;
  const top = stackTop(a);
  fly(it.t, top.x, top.y, { x: m.x, y: m.y - 30 }, 0);
  m.combo = Math.min(m.combo + 1, 14); m.comboT = 0.5;
  Sfx.play('coin', 1 + m.combo * 0.035);
  if (W.customers.length < 4 && Math.random() < 0.3) spawnCustomer();
  return true;
}
function doDeposit(a, pr) {
  const it = takeOne(a, t => takes(pr, t));
  if (!it) return false;
  if (a.isP) rushLoad(0.035);
  if (it.t === pr.inType) pr.st.in++; else pr.st.in2++;
  pr.pulse = 1;
  const top = stackTop(a);
  fly(it.t, top.x, top.y, { x: pr.x, y: pr.y - 10 }, 0);
  Sfx.play('drop');
  return true;
}
function doCollect(a, pr) {
  if (pr.st.out < 1 || a.carry.length >= capOf(a)) return false;
  pr.st.out--;
  giveItem(a, pr.outType, pr.x, pr.y + pr.h / 2 + 8);
  if (a.isP) goldRoll(pr.outType);
  Sfx.play('tick', 1 + Math.min(0.5, a.carry.length * 0.02));
  return true;
}

/* ---------- farming ---------- */
function findRipe(x, y, rad, field) {
  let best = null, bd = rad * rad;
  const fs = field ? [field] : W.fields;
  for (const f of fs) {
    if (!S.ch[f.ch].unlocked) continue;
    if (x < f.x0 - rad || x > f.x1 + rad || y < f.y0 - rad || y > f.y1 + rad) continue;
    for (const t of f.tiles) {
      if (!t.active || t.g < 1) continue;
      const d2 = (t.x - x) * (t.x - x) + (t.y - y) * (t.y - y);
      if (d2 < bd) { bd = d2; best = { f, t }; }
    }
  }
  return best;
}
function harvest(a, f, t) {
  t.g = 0; t.shake = 0.25;
  S.stats.harvested++; dq('harvest', 1);
  giveItem(a, f.c.crop, t.x, t.y);
  if (a.isP) { rushLoad(0.055); goldRoll(f.c.crop); }
  if (f.c.animal) { for (let i = 0; i < 4; i++) part(t.x, t.y - 6, { vx: rnd(-55, 55), vy: rnd(-95, -35), g: 280, life: rnd(0.35, 0.6), size: rnd(2, 3.6), color: i % 2 ? f.c.col : '#fff6c0' }); return; }
  /* cut stalks fly up, land and bounce on the bed */
  for (let i = 0; i < 5; i++) part(t.x + rnd(-4, 4), t.y, { kind: 'stalk', vx: rnd(-60, 60), vy: rnd(-130, -60), g: 420, life: rnd(0.7, 1), size: rnd(3, 5), rot: rnd(TAU), vr: rnd(-14, 14), color: i % 2 ? f.c.col : '#d9b44a', gy: t.y + 6 + rnd(-3, 3), bn: 0.42 });
}

function updateFields(dt) {
  for (const f of W.fields) {
    if (!S.ch[f.ch].unlocked) continue;
    const k = dt / growTime(f.ch) * regionGrow(f) * wxGrow(f) * (f.c.animal ? mgMaster(MGKEYS[f.ch][2]) * herdMult(f.ch) : 1);   /* the region speeds or slows growth (06_regions.js) */
    for (const t of f.tiles) {
      if (!t.active) continue;
      if (t.g < 1) t.g = Math.min(1, t.g + k);
      if (t.pop > 0) t.pop = Math.max(0, t.pop - dt * 3);
      if (t.shake > 0) t.shake = Math.max(0, t.shake - dt);
    }
  }
}

/* ---------- workshops ---------- */
function updateStand(dt) {   /* holiday doughnut stand: flour (+ jam) -> doughnuts */
  const pr = W.ev; if (!pr) return;
  const st = pr.st;
  if (pr.spawn < 1) pr.spawn = Math.min(1, pr.spawn + dt * 2.2);
  pr.pulse = Math.max(0, pr.pulse - dt * 4);
  const ok = () => st.in >= 1 && (!pr.exType || st.in2 >= 1) && st.out < pr.outCap;
  pr.working = ok();
  if (pr.working) {
    st.prog += dt * 1.2 * pval('pproc');
    while (st.prog >= 1 && ok()) { st.prog -= 1; st.in -= 1; if (pr.exType) st.in2 -= 1; st.out += 1; dq('make', 1, 'sufgan'); pr.pulse = 1; }
    if (!ok()) st.prog = Math.min(st.prog, 0.99);
  }
  pr.full = st.out >= pr.outCap ? 1 : 0;
}
function updateProcs(dt) {
  updateStand(dt);
  for (let i = 0; i < CHAINS.length; i++) for (let k = 0; k < 2; k++) {
    const pr = W.procs[i][k], st = pr.st;
    if (pr.spawn < 1) pr.spawn = Math.min(1, pr.spawn + dt * 2.2);
    pr.pulse = Math.max(0, pr.pulse - dt * 4);
    if (!st.built) continue;
    pr.working = false;
    if (pr.burnT > 0) { pr.burnT -= dt; pr.ang += dt * 0.45; continue; }   /* burnt: out of action for a moment (05_load.js) */
    const exOk = () => !pr.exType || st.in2 >= 1;
    if (st.in >= 1 && exOk() && st.out < pr.outCap) {
      pr.working = true;
      st.prog += dt * procRate(i, k);
      while (st.prog >= 1 && st.in >= 1 && exOk() && st.out < pr.outCap) {
        st.prog -= 1; st.in -= 1; st.out += 1; if (pr.exType) st.in2 -= 1;
        S.stats.made[pr.outType] = (S.stats.made[pr.outType] | 0) + 1; dq('make', 1, pr.outType);
        pr.pulse = 1;
      }
      if (st.in < 1 || !exOk() || st.out >= pr.outCap) st.prog = Math.min(st.prog, 0.99);
    }
    heatStep(pr, i, dt); supplyStep(pr, i, dt);
    pr.ang += dt * (pr.working ? 2.6 : 0.45);
    pr.full = st.out >= pr.outCap ? 1 : 0;
    if (pr.working) {
      pr.smokeT -= dt;
      if (pr.smokeT <= 0) {
        pr.smokeT = 0.32;
        if (pr.style === 'house') part(pr.x + 30, pr.y + pr.h / 2 - 100, { vx: rnd(-6, 6), vy: -rnd(22, 34), life: 1.1, size: 5, color: 'rgba(240,240,240,.7)', kind: 'smoke', grow: 9 });
        else if (pr.style === 'cauldron') part(pr.x + rnd(-14, 14), pr.y + pr.h / 2 - 54, { vx: rnd(-6, 6), vy: -rnd(20, 32), life: 1, size: 5, color: 'rgba(255,230,240,.65)', kind: 'smoke', grow: 9 });
        else if (pr.style === 'hives') part(pr.x + rnd(-40, 40), pr.y + pr.h / 2 - rnd(20, 60), { vx: rnd(-10, 10), vy: -rnd(8, 18), life: 0.9, size: 2.4, color: 'rgba(255,214,70,.9)' });
        else if (pr.style === 'vat') part(pr.x + rnd(-14, 14), pr.y + pr.h / 2 - 86, { vx: rnd(-6, 6), vy: -rnd(18, 28), life: 1, size: 4.5, color: 'rgba(140,90,60,.5)', kind: 'smoke', grow: 8 });
      }
    }
  }
}

/* ---------- actors ---------- */
function moveTo(a, tx, ty, spd, dt) {
  const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
  if (d < 2) { a.vx = 0; a.vy = 0; return d; }
  const s = Math.min(spd, d / dt * 0.9);
  a.vx = dx / d * s; a.vy = dy / d * s;
  a.x += a.vx * dt; a.y += a.vy * dt;
  if (Math.abs(a.vx) > 8) a.face = a.vx > 0 ? 1 : -1;
  a.walk += dt * s * 0.055;
  return Math.hypot(tx - a.x, ty - a.y);
}

/* helpers keeping workers from walking through the market and workshops (tiny visibility graph over rect corners) */
let OBST = [], OBSTV = 0;
function segHitsRect(ax, ay, bx, by, r) {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dy = by - ay;
  for (let k = 0; k < 2; k++) {
    const p = k ? ay : ax, q = k ? dy : dx, lo = k ? r.y0 : r.x0, hi = k ? r.y1 : r.x1;
    if (Math.abs(q) < 1e-9) { if (p <= lo || p >= hi) return false; continue; }
    let u = (lo - p) / q, v = (hi - p) / q;
    if (u > v) { const tmp = u; u = v; v = tmp; }
    t0 = Math.max(t0, u); t1 = Math.min(t1, v);
    if (t0 >= t1) return false;
  }
  return true;
}
function planRoute(ax, ay, tx, ty) {
  const m = 20, E = [];
  for (const r of OBST) E.push({ x0: r.x0 - m + 0.5, y0: r.y0 - m + 0.5, x1: r.x1 + m - 0.5, y1: r.y1 + m - 0.5 });
  const free = (x1, y1, x2, y2) => { for (const e of E) if (segHitsRect(x1, y1, x2, y2, e)) return false; return true; };
  if (free(ax, ay, tx, ty)) return [];
  const N = [[ax, ay], [tx, ty]];
  for (const r of OBST) {
    for (const c of [[r.x0 - m, r.y0 - m], [r.x1 + m, r.y0 - m], [r.x1 + m, r.y1 + m], [r.x0 - m, r.y1 + m]]) {
      let ok = true;
      for (const e of E) if (c[0] > e.x0 && c[0] < e.x1 && c[1] > e.y0 && c[1] < e.y1) { ok = false; break; }
      if (ok) N.push(c);
    }
  }
  const n = N.length, d = new Array(n).fill(1e12), prev = new Array(n).fill(-1), done = new Array(n).fill(false);
  d[0] = 0;
  for (let it = 0; it < n; it++) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!done[i] && (u < 0 || d[i] < d[u])) u = i;
    if (u < 0 || d[u] >= 1e12) break;
    done[u] = true;
    if (u === 1) break;
    for (let v = 0; v < n; v++) {
      if (done[v]) continue;
      const nd = d[u] + Math.hypot(N[u][0] - N[v][0], N[u][1] - N[v][1]);
      if (nd < d[v] && free(N[u][0], N[u][1], N[v][0], N[v][1])) { d[v] = nd; prev[v] = u; }
    }
  }
  if (prev[1] < 0) return [];
  const pts = [];
  for (let v = prev[1]; v > 0; v = prev[v]) pts.unshift(N[v]);
  return pts;
}
function walkTo(a, tx, ty, spd, dt) {
  let rt = a.rt;
  if (!rt || rt.v !== OBSTV || rt.age > 0.8 || Math.abs(rt.tx - tx) > 30 || Math.abs(rt.ty - ty) > 30) {
    rt = a.rt = { tx, ty, v: OBSTV, age: 0, pts: planRoute(a.x, a.y, tx, ty) };
  }
  rt.age += dt;
  while (rt.pts.length && Math.hypot(rt.pts[0][0] - a.x, rt.pts[0][1] - a.y) < 7) rt.pts.shift();
  if (rt.pts.length) { moveTo(a, rt.pts[0][0], rt.pts[0][1], spd, dt); return Math.hypot(tx - a.x, ty - a.y); }
  return moveTo(a, tx, ty, spd, dt);
}

function updatePlayer(dt) {
  /* inertia and friction depend on the ground (05_physics.js); turning round is always quick so the controls stay crisp */
  const sf = surfaceAt(P.x, P.y), spd = pSpeed() * sf.sp * loadSpeedMult(), tx = inp.x * spd, ty = inp.y * spd, has = inp.x !== 0 || inp.y !== 0;
  let rate = has ? sf.acc : sf.dec;
  if (has && P.vx * tx + P.vy * ty < 0) rate *= 1.8;
  const acc = 1 - Math.exp(-dt * rate);
  P.vx += (tx - P.vx) * acc;
  P.vy += (ty - P.vy) * acc;
  if (!has && P.vx * P.vx + P.vy * P.vy < 4) { P.vx = 0; P.vy = 0; }
  P.x += P.vx * dt; P.y += P.vy * dt;
  slideCollide(P, 11, OBST);
  if (DSOL.length) slideCollide(P, 11, DSOL);   /* decorations (49_deco.js) */
  if (P.x < WORLD.x0 + 14 || P.x > WORLD.x1 - 14) { P.x = clamp(P.x, WORLD.x0 + 14, WORLD.x1 - 14); P.vx = 0; }
  if (P.y < WORLD.y0 + 14 || P.y > WORLD.y1 - 14) { P.y = clamp(P.y, WORLD.y0 + 14, WORLD.y1 - 14); P.vy = 0; }
  P.surf = sf.id;
  const sp = Math.hypot(P.vx, P.vy);
  updateStamina(dt, sp > 20);
  if ((sf.id === 'water' || sf.id === 'mud') && sp > 20) { P.rip = (P.rip || 0) - dt; if (P.rip <= 0) { P.rip = sf.id === 'mud' ? 0.22 : 0.16; fxRipple(P.x, P.y + 2, sf.id === 'mud', false); } }
  if (sp > 10) {
    P.walk += dt * sp * 0.055;
    if (Math.abs(P.vx) > 8) P.face = P.vx > 0 ? 1 : -1;
    P.dust -= dt;
    if (P.dust <= 0 && sp > 60 && sf.id !== 'water' && sf.id !== 'mud') {
      P.dust = 0.11;
      part(P.x - P.vx * 0.04, P.y, { vx: rnd(-10, 10), vy: rnd(-12, -4), life: 0.4, size: rnd(2.5, 4.5), color: 'rgba(120,90,50,.4)', kind: 'smoke', grow: 8 });
    }
  }
  P.still = sp < 22 ? P.still + dt : 0;
  P.swing = Math.max(0, P.swing - dt * 5);
  for (const it of P.carry) if (it.a < 1) it.a = Math.min(1, it.a + dt * 4.2);
  P.hcd -= dt;
  if (P.hcd <= 0 && P.carry.length < pCap()) {
    const hit = findRipe(P.x, P.y, pHRad(), null);
    if (hit) {
      harvest(P, hit.f, hit.t);
      P.sdir = Math.atan2(hit.t.y - P.y, hit.t.x - P.x);   /* the scythe sweeps toward what it cut */
      P.hcd = pHInt(); P.swing = 1; P.comboT = 0.7; P.combo = Math.min(P.combo + 1, 12);
      Sfx.play('pop', 1 + P.combo * 0.04);
    }
  }
  P.comboT -= dt; if (P.comboT <= 0) P.combo = 0;
  P.fullT = Math.max(0, P.fullT - dt);
}

function updateZones(dt) {
  const m = W.market;
  P.zone = null;
  if (dist(P.x, P.y, m.zx, m.zy) < m.zr) {
    P.zone = m;
    const sold = transfer(P, dt, () => doSell(P), 0.06);
    if (!sold && P.carry.length && P.fullT <= 0 && !P.carry.some(it => marketAccepts(it.t) || orderFor(it.t))) {
      const sk = sinkFor(P.carry[P.carry.length - 1].t);
      if (sk && sk.pr) { ftext(P.x, P.y - 78, sk.pr.name + L(' ждёт этот товар'), { color: '#ffe9a8', size: 14, life: 1.5 }); P.fullT = 2; }
    }
    return;
  }
  for (const pr of allProcs()) {
    if (!pr.st.built || dist(P.x, P.y, pr.zx, pr.zy) >= pr.zr) continue;
    P.zone = pr;
    const moved = transfer(P, dt, () => { if (doDeposit(P, pr)) { stoke(pr); return true; } return doCollect(P, pr); }, 0.05);
    if (!moved && P.fullT <= 0) {
      if (P.carry.some(it => it.t === pr.inType || it.t === pr.exType) && !P.carry.some(it => takes(pr, it.t))) { ftext(pr.zx, pr.zy - 52, L('Склад полон'), { color: '#ffb3a8', size: 14 }); P.fullT = 1.6; }
      else if (pr.exType && pr.st.in >= 1 && pr.st.in2 < 1) { const src = exSource(pr.exType); ftext(pr.zx, pr.zy - 52, L('Привези сюда: ') + ITEMS[pr.exType].n + (src ? ' (' + src.name + ')' : ''), { color: '#ffe9a8', size: 14, life: 1.6 }); P.fullT = 2.5; }
      else if (pr.st.out >= 1 && P.carry.length >= pCap()) { ftext(P.x, P.y - 70, L('Рюкзак полон'), { color: '#ffb3a8', size: 14 }); P.fullT = 1.6; }
    }
    return;
  }
}

/* ---------- pads (stand still to pay) ---------- */
function updatePads(dt) {
  for (const pd of W.pads) {
    const vis = pd.visible();
    pd.shown += ((vis ? 1 : 0) - pd.shown) * Math.min(1, dt * 8);
    if (!vis) { pd.active = false; continue; }
    const cost = pd.cost(), dd = dist(P.x, P.y, pd.x, pd.y);
    if (dd > pd.r + 18) pd.armed = true;          /* after a purchase, step off the plate to use it again */
    pd.active = dd < pd.r + 6 && pd.armed && P.still > 0.1;
    if (!pd.active) continue;
    let paid = S.pads[pd.id] || 0;
    if (S.money <= 0 || paid >= cost) continue;
    const pay = Math.min(S.money, cost - paid, Math.max(cost / 0.9, 60) * dt);
    S.money -= pay; paid += pay; S.pads[pd.id] = paid;
    pd.coinT -= dt;
    if (pd.coinT <= 0) {
      pd.coinT = 0.07;
      fly('coin', P.x, P.y - 30, pd, 0);
      Sfx.play('tick', 1 + clamp(paid / cost, 0, 1) * 0.8);
    }
    if (paid >= cost - 0.001) {
      S.pads[pd.id] = 0;
      fxPoof(pd.x, pd.y, 12);
      Sfx.play('buy');
      pd.armed = false;
      pd.buy();
      if (navigator.vibrate) { try { navigator.vibrate(20); } catch (e) { /* ignore */ } }
    }
  }
}

/* ---------- helpers (workers) ---------- */
function releaseTile(w) { if (w.tile && w.tile.res === w) w.tile.res = null; w.tile = null; }
function pickTile(f, w) {
  let best = null, bd = 1e12;
  for (const t of f.tiles) {
    if (!t.active || t.g < 1 || t.res) continue;
    const d = (t.x - w.x) * (t.x - w.x) + (t.y - w.y) * (t.y - w.y);
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}
function workerDeliver(w, dt) {
  if (!w.carry.length) { w.dest = null; return true; }
  const top = w.carry[w.carry.length - 1].t;
  if (!w.dest || w.dest.t !== top) {
    const s = routeFor(top, w.carry.reduce((k, it) => k + (it.t === top ? 1 : 0), 0));
    w.dest = s ? { t: top, kind: s.kind, pr: s.pr } : null;
    if (!w.dest) { w.carry.pop(); return !w.carry.length; }   /* nothing takes it: drop so the worker never freezes */
  }
  const d = w.dest, z = d.kind === 'market' ? W.market : d.pr;
  walkTo(w, z.zx + w.ox * 0.6, z.zy + w.oy * 0.6, wSpeed(), dt);
  if (dist(w.x, w.y, z.zx, z.zy) < z.zr * 0.85) {
    const n = transfer(w, dt, () => (d.kind === 'market' ? doSell(w, true) : doDeposit(w, d.pr)), 0.08);
    if (!n && d.kind === 'proc' && !takes(d.pr, top)) {   /* workshop is full: try the item's own workshop, else sell the surplus */
      const info = ITEM_CHAIN[top], own = info && info.st < 2 ? W.procs[info.ch][info.st] : null;
      w.dest = own && own !== d.pr && own.st.built && takes(own, top) ? { t: top, kind: 'proc', pr: own } : { t: top, kind: 'market' };
    }   /* workshop is full: sell the surplus instead */
  }
  if (!w.carry.length) { w.dest = null; return true; }   /* next load gets a fresh route (production mix) */
  return false;
}
function updateHarvester(w, dt) {
  const f = W.fields[w.ch], cap = wCap();
  if (w.st === 'seek') {
    if (w.carry.length >= cap) { releaseTile(w); w.st = 'deliver'; return; }
    const tile = pickTile(f, w);
    if (tile) { w.tile = tile; tile.res = w; w.st = 'go'; w.wait = 0; w.hcd = 0.18; return; }
    w.wait += dt;
    walkTo(w, f.home.x + w.ox, f.home.y + w.oy, wSpeed() * 0.6, dt);
    if (w.carry.length > 0 && w.wait > 1.2) w.st = 'deliver';
  } else if (w.st === 'go') {
    const t = w.tile;
    if (!t || t.g < 1 || !t.active) { releaseTile(w); w.st = 'seek'; return; }
    const d = walkTo(w, t.x, t.y + 6, wSpeed(), dt);
    if (d < 10) {
      w.swing = 1; w.hcd -= dt;
      if (w.hcd <= 0) { harvest(w, f, t); releaseTile(w); w.st = 'seek'; }
    }
  } else if (w.st === 'deliver') {
    if (workerDeliver(w, dt)) w.st = 'seek';
  }
}
function updateCourier(w, dt) {
  const pr = W.procs[w.ch][w.role === 'c1' ? 0 : 1], cap = cCap();
  if (w.st === 'idle') {
    walkTo(w, pr.zx + w.ox, pr.zy + 22 + w.oy * 0.4, cSpeed() * 0.6, dt);
    if (pr.st.built && pr.st.out >= 1) { w.st = 'load'; w.wait = 0; }
  } else if (w.st === 'load') {
    walkTo(w, pr.zx + w.ox * 0.4, pr.zy + w.oy * 0.4, cSpeed(), dt);
    if (dist(w.x, w.y, pr.zx, pr.zy) < pr.zr * 0.85) {
      const got = transfer(w, dt, () => doCollect(w, pr), 0.07);
      if (w.carry.length >= cap) w.st = 'deliver';
      else if (got) w.wait = 0;
      else {
        w.wait += dt;
        if (w.carry.length > 0 && w.wait > 3) w.st = 'deliver';
        else if (w.carry.length === 0 && w.wait > 4) w.st = 'idle';
      }
    }
  } else if (w.st === 'deliver') {
    if (workerDeliver(w, dt)) { w.st = 'idle'; w.wait = 0; }
  }
}
/* workers get tired: after a stretch of work they sit down and wait for the player to come by and cheer them on.
   Left alone they get back up after WORK_NAP seconds, so the farm never stops, it only slows down. Managers never tire. */
const WORK_SPELL = [70, 130], WORK_NAP = 150, CHEER_R = 75;
function workerTire(w, dt) {
  if (w.role === 'm') return false;
  if (w.rest) {
    w.restT += dt;
    if (Math.hypot(P.x - w.x, P.y - w.y) < CHEER_R || w.restT > WORK_NAP) {
      const cheered = w.restT <= WORK_NAP;
      w.rest = false; w.work = 0; w.tire = rnd(WORK_SPELL[0], WORK_SPELL[1]);
      if (cheered) { rushAdd(0.06); S.stats.cheered = (S.stats.cheered | 0) + 1; ftext(w.x, w.y - 50, L('Снова за работу!'), { color: '#c8ffb0', size: 13, life: 1.2 }); fxConfetti(w.x, w.y - 30, 8); Sfx.play('pop'); }
      return false;
    }
    return true;
  }
  w.work = (w.work || 0) + dt;
  if (w.tire === undefined) w.tire = rnd(WORK_SPELL[0] * 0.5, WORK_SPELL[1]);   /* staggered so they do not all stop at once */
  if (w.work > w.tire) {
    w.rest = true; w.restT = 0;
    ftext(w.x, w.y - 50, L('Устал… помоги!'), { color: '#ffd9a8', size: 13, life: 1.4 });
    if (!S.stats.restTip) { S.stats.restTip = 1; toast(L('Работник устал: подойди к нему, чтобы он снова взялся за дело'), 'good'); }
  }
  return false;
}
function updateWorkers(dt) {
  for (const w of W.workers) {
    if (w.spawn < 1) w.spawn = Math.min(1, w.spawn + dt * 3);
    w.swing = Math.max(0, w.swing - dt * 5);
    if (workerTire(w, dt)) continue;
    for (const it of w.carry) if (it.a < 1) it.a = Math.min(1, it.a + dt * 4.2);
    if (w.role === 'h') updateHarvester(w, dt); else if (w.role === 'm') updateManager(w, dt); else updateCourier(w, dt);
  }
}

/* ---------- market & customers ---------- */
function spawnCustomer() {
  const side = Math.random() < 0.5 ? -1 : 1;
  const cols = ['#5b8def', '#e0568f', '#38c26b', '#a56cf0', '#ff8a3d'];
  W.customers.push({
    id: nextId++, isP: false, x: side * rnd(230, 290), y: rnd(96, 150), vx: 0, vy: 0, face: -side, walk: 0, st: 'in', t: 0,
    tx: rnd(-40, 40), ty: 46, side, carry: [], col: cols[rndi(0, 4)], skin: rndi(0, 3), spawn: 1, swing: 0,
  });
}
function updateMarket(dt) {
  const m = W.market;
  m.bounce = Math.max(0, m.bounce - dt * 5);
  m.comboT -= dt; if (m.comboT <= 0) m.combo = 0;
  m.pendT += dt;
  if (m.pend > 0 && m.pendT >= 0.3) {
    ftext(m.x, m.y - 80, '+' + fmt(m.pend), { color: '#ffe066', size: 20, life: 1.1 });
    coinsToHud(Math.min(7, 1 + (m.pendN >> 1)), m.x, m.y - 40);
    m.pend = 0; m.pendN = 0; m.pendT = 0;
  }
  for (let i = W.customers.length - 1; i >= 0; i--) {
    const c = W.customers[i];
    if (c.st === 'in') { if (moveTo(c, c.tx, c.ty, 90, dt) < 6) { c.st = 'buy'; c.t = 0; } }
    else if (c.st === 'buy') {
      c.t += dt; c.vx = 0; c.vy = 0;
      if (c.t > 0.9) { c.st = 'out'; part(c.x, c.y - 50, { vy: -30, life: 0.8, size: 6, color: '#ff5b7a', kind: 'heart' }); }
    } else if (moveTo(c, c.side * 320, 150, 100, dt) < 8 || Math.abs(c.x) > 300) W.customers.splice(i, 1);
  }
}

/* ---------- customers with orders: bring what they ask for yourself, get a tip ---------- */
const ORDER_SPOTS = [[-104, 40], [104, 40], [-164, 74]];
const ORD = { t: 12 };
const ordersOn = () => S.ch[0].procs[1].built || S.prestiges > 0;
const orderMax = () => 1 + (S.ch[1].unlocked ? 1 : 0) + (S.ch[2].unlocked ? 1 : 0);
/* order kinds: normal; rush - half the patience, double the tip, a small fine if it runs out; bulk - two goods at once, 1.6x tip.
   Rush and bulk orders start with the second district and grow more common with every district and region. */
const ORDER_KIND = { normal: { tip: 1, pat: 1 }, rush: { tip: 2, pat: 0.5 }, bulk: { tip: 1.6, pat: 1.3 } };
const orderDone = o => o.got >= o.n && (!o.t2 || o.got2 >= o.n2);
function orderFor(t) {
  for (const o of W.orders) if (o.st === 'wait' && ((o.t === t && o.got < o.n) || (o.t2 === t && o.got2 < o.n2))) return o;
  return null;
}
function orderTip(o) {
  const val = o.n * ITEMS[o.t].v + (o.t2 ? o.n2 * ITEMS[o.t2].v : 0), k = ORDER_KIND[o.kind || 'normal'];
  return Math.round(Math.max(val * priceMult() * 2, inc.rate * 12, 30) * pval('ptip') * decoTip() * wxTip() * k.tip * regionMod('tip'));
}
function orderKind() {
  if (!S.ch[1].unlocked) return 'normal';   /* the first field only ever gets plain orders */
  const n = S.ch.filter(c => c.unlocked).length, rg = S.rg | 0, r = Math.random();
  const rush = Math.min(0.3, 0.04 * n + 0.04 * rg), bulk = Math.min(0.28, 0.03 * n + 0.04 * rg);
  return r < rush ? 'rush' : r < rush + bulk ? 'bulk' : 'normal';
}
function orderTypes() {
  const out = [];
  CHAINS.forEach((c, i) => {
    if (!S.ch[i].unlocked) return;
    const w = 1 + i;                                    /* newer districts are asked for more often */
    out.push([c.crop, w]);
    if (S.ch[i].procs[0].built) out.push([c.it1, 2 * w]);
    if (S.ch[i].procs[1].built) out.push([c.it2, 3 * w]);
  });
  if (W.ev) out.push(['sufgan', 10]);   /* everyone wants doughnuts at Hanukkah */
  return out.filter(([t]) => !W.orders.some(o => (o.t === t || o.t2 === t) && o.st !== 'out'));
}
function newOrder(kind) {
  const spot = ORDER_SPOTS.findIndex((s, k) => !W.orders.some(o => o.spot === k));
  const types = orderTypes();
  if (spot < 0 || !types.length) return null;
  let r = Math.random() * types.reduce((a, x) => a + x[1], 0), t = types[0][0];
  for (const [tt, w] of types) { r -= w; if (r <= 0) { t = tt; break; } }
  kind = kind || orderKind();
  let n = clamp(Math.round(pCap() * rnd(0.3, 0.65)), 4, 40), t2 = null, n2 = 0;
  if (kind === 'bulk') {
    const rest = types.filter(([tt]) => tt !== t);
    if (rest.length) { t2 = rest[rndi(0, rest.length - 1)][0]; n = Math.max(3, Math.round(n * 0.6)); n2 = Math.max(3, Math.round(n * 0.8)); }
    else kind = 'normal';
  }
  const sx = ORDER_SPOTS[spot][0] < 0 ? -1 : 1, cols = ['#5b8def', '#e0568f', '#38c26b', '#a56cf0', '#ff8a3d', '#2bb5a0'];
  const o = {
    id: nextId++, isP: false, x: sx * rnd(300, 340), y: rnd(110, 160), vx: 0, vy: 0, face: -sx, walk: 0, spawn: 1, swing: 0, carry: [],
    col: cols[rndi(0, cols.length - 1)], skin: rndi(0, 3), spot, t, n, got: 0, t2, n2, got2: 0, kind, st: 'in', pat: 0,
    patMax: (75 + (n + n2) * 2.5) * (1 + 0.2 * plvl('ptip')) * ORDER_KIND[kind].pat * regionMod('pat'), side: sx, pop: 0,
  };
  o.pat = o.patMax;
  W.orders.push(o);
  const what = n + ' × ' + ITEMS[t].n + (t2 ? ' + ' + n2 + ' × ' + ITEMS[t2].n : '');
  toast((kind === 'rush' ? L('⚡ Срочный заказ: ') : kind === 'bulk' ? L('📦 Большой заказ: ') : L('Покупатель ждёт у рынка: ')) + what, 'good');
  Sfx.play('pop');
  return o;
}
function orderProgress(t, a) {
  const o = orderFor(t);
  if (!o) return;
  if (o.t === t && o.got < o.n) o.got++; else o.got2++;
  o.pop = 1;
  if (!orderDone(o)) return;
  const tip = orderTip(o);
  addMoney(tip, a || P);
  if (!a) rushAdd(0.15);
  S.stats.orders = (S.stats.orders | 0) + 1; dq('order', 1);
  if (o.kind === 'rush') S.stats.ordRush = (S.stats.ordRush | 0) + 1;
  if (o.kind === 'bulk') S.stats.ordBulk = (S.stats.ordBulk | 0) + 1;
  o.st = 'out';
  ftext(o.x, o.y - 96, '+$' + fmt(tip) + L(' чаевые'), { color: '#ffe066', size: 20, life: 1.6 });
  coinsToHud(7, o.x, o.y - 50); fxConfetti(o.x, o.y - 60, 16);
  for (let i = 0; i < 3; i++) part(o.x + rnd(-10, 10), o.y - 50, { vy: -rnd(25, 45), life: 1, size: 6, color: '#ff5b7a', kind: 'heart' });
  Sfx.play('goal');
}
function updateOrders(dt) {
  if (ordersOn()) {
    ORD.t -= dt;
    if (ORD.t <= 0) {
      ORD.t = rnd(22, 40);
      if (W.orders.filter(o => o.st !== 'out').length < orderMax()) newOrder();
    }
  }
  for (let i = W.orders.length - 1; i >= 0; i--) {
    const o = W.orders[i], sp = ORDER_SPOTS[o.spot];
    o.pop = Math.max(0, o.pop - dt * 4);
    if (o.st === 'in') { if (moveTo(o, sp[0], sp[1], 95, dt) < 5) { o.st = 'wait'; o.face = sp[0] < 0 ? 1 : -1; } }
    else if (o.st === 'wait') {
      o.vx = 0; o.vy = 0; o.pat -= dt;
      if (o.pat <= 0) {
        o.st = 'out'; o.sad = true; ftext(o.x, o.y - 80, L('Не дождался…'), { color: '#ffb3a8', size: 14, life: 1.4 });
        if (o.kind === 'rush') {   /* a missed rush order costs a small fine: never more than 1% of the money */
          const fine = Math.round(Math.min(orderTip(o) * 0.1, S.money * 0.01));
          if (fine > 0) { S.money -= fine; ftext(o.x, o.y - 100, L('Штраф −$') + fmt(fine), { color: '#ff8a7a', size: 14, life: 1.6 }); }
          S.stats.ordMiss = (S.stats.ordMiss | 0) + 1;
        }
      }
    } else if (moveTo(o, o.side * 340, 150, 105, dt) < 8 || Math.abs(o.x) > 330) W.orders.splice(i, 1);
  }
}

/* ---------- managers: take a waiting order of their district, get or make the goods, hand them over ---------- */
function doSellOrder(a, o) {
  const it = takeOne(a, t => t === o.t);
  if (!it) return false;
  const v = ITEMS[it.t].v * priceMult() * fairMult(it.t);
  addMoney(v, a);
  S.stats.sold++; dq('sell', 1, it.t); evSold(it.t); S.stats.soldBy[it.t] = (S.stats.soldBy[it.t] | 0) + 1;
  const top = stackTop(a);
  fly(it.t, top.x, top.y, { x: o.x, y: o.y - 34 }, 0);
  Sfx.play('coin', 1.15);
  orderProgress(it.t, a);
  return true;
}
function mgrHarvest(w, dt, spd) {
  const f = W.fields[w.ch];
  if (!w.tile || w.tile.res !== w || w.tile.g < 1 || !w.tile.active) {
    releaseTile(w);
    const tl = pickTile(f, w);
    if (!tl) { walkTo(w, f.home.x + w.ox, f.home.y + w.oy, spd * 0.6, dt); return; }
    w.tile = tl; tl.res = w; w.hcd = 0.15;
  }
  if (walkTo(w, w.tile.x, w.tile.y + 6, spd, dt) < 10) {
    w.swing = 1; w.hcd -= dt;
    if (w.hcd <= 0) { harvest(w, f, w.tile); releaseTile(w); }
  }
}
/* move one step towards having n items of type t: collect it, or make it by feeding the workshop upstream */
function mgrFetch(w, t, n, dt, spd) {
  const info = ITEM_CHAIN[t];
  if (info.st === 0) { mgrHarvest(w, dt, spd); return; }
  const pr = W.procs[w.ch][info.st - 1];
  const holdsIn = w.carry.some(c => c.t === pr.inType);
  if (pr.st.out >= 1 || pr.st.in >= 1 || holdsIn) {
    releaseTile(w);
    if (walkTo(w, pr.zx + w.ox * 0.4, pr.zy + w.oy * 0.4, spd, dt) < pr.zr * 0.8) {
      transfer(w, dt, () => doDeposit(w, pr) || (w.carry.filter(c => c.t === t).length < n && doCollect(w, pr)), 0.07);
    }
    return;
  }
  mgrFetch(w, pr.inType, n, dt, spd);   /* workshop is idle: bring it what it needs */
}
function updateManager(w, dt) {
  const spd = wSpeed() * 1.1, cap = wCap();
  let o = w.ord;
  if (o && (o.st !== 'wait' || W.orders.indexOf(o) < 0)) { if (o.mg === w) o.mg = null; o = w.ord = null; w.st = 'idle'; }
  if (!o) {
    o = W.orders.find(x => x.st === 'wait' && !x.mg && !x.t2 && ITEM_CHAIN[x.t] && ITEM_CHAIN[x.t].ch === w.ch);   /* bulk orders are the player's job */
    if (o) { o.mg = w; w.ord = o; w.st = 'get'; ftext(w.x, w.y - 62, L('Заказ: ') + ITEMS[o.t].n, { color: '#ffe9a8', size: 13, life: 1.3 }); }
  }
  if (!o) {
    releaseTile(w);
    if (w.carry.length) {   /* leftovers from a finished order go to the market */
      const m = W.market;
      if (walkTo(w, m.zx + w.ox * 0.5, m.zy + w.oy * 0.5, spd, dt) < m.zr * 0.85) transfer(w, dt, () => doSell(w, true), 0.08);
      return;
    }
    const h = mgrHome(w.ch);
    walkTo(w, h.x, h.y, spd * 0.6, dt);
    return;
  }
  const t = o.t, have = w.carry.filter(c => c.t === t).length, need = o.n - o.got - have;
  if (w.st === 'go' || need <= 0 || (o.pat < 10 && have > 0) || (w.carry.length >= cap && have > 0)) {
    w.st = 'go'; releaseTile(w);
    if (walkTo(w, o.x - o.side * 24, o.y + 8, spd, dt) < 18) {
      transfer(w, dt, () => doSellOrder(w, o), 0.08);
      if (!w.carry.some(c => c.t === t)) w.st = 'get';
    }
    return;
  }
  if (w.carry.length >= cap) { w.carry.length = 0; return; }   /* stuck with unrelated goods: never freeze */
  mgrFetch(w, t, have + need, dt, spd);
}

/* ---------- fair: one product sells at triple price for a short while ---------- */
const FAIR = { t: 150, item: null, left: 0, dur: 45 };
const fairMult = t => (FAIR.left > 0 && FAIR.item === t ? 3 : 1);
function startFair(t) {
  if (!t) {
    const types = [];
    CHAINS.forEach((c, i) => {
      if (!S.ch[i].unlocked) return;
      if (S.ch[i].procs[0].built) types.push(c.it1);
      if (S.ch[i].procs[1].built) types.push(c.it2);
    });
    if (!types.length) return false;
    t = types[rndi(0, types.length - 1)];
  }
  FAIR.item = t; FAIR.left = FAIR.dur;
  banner(L('Ярмарка!'), ITEMS[t].n + L(' продаётся втрое дороже'));
  toast(L('Ярмарка: ') + ITEMS[t].n + L(' ×3 на ') + FAIR.dur + L(' с. Неси на рынок!'), 'good');
  Sfx.play('boost');
  return true;
}
function updateFair(dt) {
  if (FAIR.left > 0) { FAIR.left = Math.max(0, FAIR.left - dt); if (FAIR.left === 0) FAIR.item = null; return; }
  if (!ordersOn() || !known(1)) return;
  FAIR.t -= dt;
  if (FAIR.t <= 0 && paceAsk('fair')) { FAIR.t = rnd(150, 240); startFair(); }
}

/* ---------- crates & boosts ---------- */
function insideRects(x, y, rects, m) {
  for (const r of rects) if (x > r.x0 - m && x < r.x1 + m && y > r.y0 - m && y < r.y1 + m) return true;
  return false;
}
function spawnCrate() {
  const rects = obstacleRects();
  const types = ['speed', 'income', 'income', 'grow', 'work', 'cash', 'cash'];
  for (let n = 0; n < 14; n++) {
    const a = rnd(TAU), d = rnd(130, 280);
    const x = clamp(P.x + Math.cos(a) * d, WORLD.x0 + 40, WORLD.x1 - 40), y = clamp(P.y + Math.sin(a) * d, WORLD.y0 + 40, WORLD.y1 - 40);
    if (insideRects(x, y, rects, 34) || nearPads(x, y)) continue;
    const cr = { id: nextId++, x, y, life: 30, type: types[rndi(0, types.length - 1)], t: 0 }; crateDrop(cr); W.crates.push(cr);
    toast(L('Упал бонус-ящик! Беги за ним'), 'bonus');
    Sfx.play('whoosh');
    return;
  }
}
function nearPads(x, y) { for (const p of W.pads) if (p.shown > 0.5 && dist(x, y, p.x, p.y) < p.r + 24) return true; return false; }
function applyBoost(type) {
  const b = BOOSTS[type];
  S.stats.crates++; dq('crate', 1);
  Sfx.play('boost');
  if (type === 'cash') {
    const amt = Math.max(60, Math.round(inc.rate * 45));
    giftMoney(amt);
    ftext(P.x, P.y - 80, '+' + fmt(amt), { color: '#ffe066', size: 22, life: 1.3 });
    coinsToHud(8, P.x, P.y - 30);
    toast(b.ic + ' ' + b.name + ': +' + fmt(amt), 'bonus');
  } else {
    BO[type] = Math.max(BO[type], b.dur);
    toast(b.ic + ' ' + b.name + '!', 'bonus');
  }
  fxConfetti(P.x, P.y - 20, 30);
}
function updateCrates(dt) {
  if (S.runEarned > 60 && played(215)) {
    GAME.crateT -= dt;
    if (GAME.crateT <= 0 && !paceUrgent()) {
      GAME.crateT = uval('bonus') * rnd(0.8, 1.25);
      if (W.crates.length < 1) spawnCrate();
    }
  }
  for (let i = W.crates.length - 1; i >= 0; i--) {
    const c = W.crates[i];
    updateCrateFall(c, dt);
    c.t += dt; c.life -= dt;
    if (dist(P.x, P.y, c.x, c.y) < 30) { applyBoost(c.type); W.crates.splice(i, 1); continue; }
    if (c.life <= 0) W.crates.splice(i, 1);
  }
}
function updateBoosts(dt) { for (const k in BO) if (BO[k] > 0) BO[k] = Math.max(0, BO[k] - dt); }

/* ---------- economy bookkeeping ---------- */
function updateInc(dt) {
  inc.t += dt;
  if (inc.t >= 1) {
    inc.rate += (inc.acc / inc.t - inc.rate) * (1 - Math.exp(-1 / 10));
    S.autoRate += (inc.work / inc.t - S.autoRate) * (1 - Math.exp(-1 / 45));
    inc.acc = 0; inc.work = 0; inc.t = 0;
  }
}

/* ---------- fx update ---------- */
function updateFx(dt) {
  for (let i = FX.parts.length - 1; i >= 0; i--) {
    const p = FX.parts[i];
    p.age += dt;
    if (p.age >= p.life) { FX.parts[i] = FX.parts[FX.parts.length - 1]; FX.parts.pop(); continue; }
    p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.size += p.grow * dt;
    if (p.y > p.gy && p.vy > 0) { p.y = p.gy; p.vy *= -p.bn; p.vx *= 0.55; p.vr *= 0.5; if (p.vy > -12) { p.vy = 0; p.g = 0; p.vx = 0; p.vr = 0; } }   /* lands and bounces */
  }
  for (let i = FX.texts.length - 1; i >= 0; i--) {
    const t = FX.texts[i];
    t.age += dt; t.y += t.vy * dt; t.vy *= Math.exp(-dt * 2.2);
    if (t.age >= t.life) FX.texts.splice(i, 1);
  }
  for (let i = FX.fly.length - 1; i >= 0; i--) { const f = FX.fly[i]; f.age += dt; if (f.age >= f.dur) FX.fly.splice(i, 1); }
  for (let i = FX.coins.length - 1; i >= 0; i--) {
    const c = FX.coins[i];
    c.age += dt;
    if (c.age >= c.dur) { FX.coins.splice(i, 1); UI.bump(); }
  }
  FX.shake *= Math.exp(-dt * 7);
  if (FX.shake < 0.2) FX.shake = 0;
}
function updateTrees(dt) {
  let dead = false;
  for (const t of W.trees) {
    if (!t.falling) continue;
    if (t.fallDelay > 0) { t.fallDelay -= dt; continue; }
    if (t.fall === 0) { part(t.x, t.y - 14, { vx: rnd(-30, 30), vy: -rnd(30, 80), g: 200, life: 0.7, size: 4, color: '#4cbf57', kind: 'dot' }); part(t.x, t.y - 20, { vx: rnd(-30, 30), vy: -rnd(30, 80), g: 200, life: 0.7, size: 3, color: '#2f8f46', kind: 'dot' }); }
    t.fall += dt * 2.4;
    if (t.fall >= 1) { t.dead = true; dead = true; }
  }
  if (dead) W.trees = W.trees.filter(t => !t.dead);
}

/* ---------- main step ---------- */
function update(dt) {
  T.t += dt; S.time += dt;
  OBST = obstacleRects(); if (OBSTV !== OBST.length) decoSync();   /* a district opened: its decorations show again */
  OBSTV = OBST.length;
  updatePlayer(dt);
  updateZones(dt);
  updatePads(dt);
  paceTick(dt); updateWx(dt);   /* storms, heat, rain (06_weather.js) */
  updateFields(dt);
  updateAnimals(dt); updateBabies(dt);
  updateSky(dt);
  updatePests(dt);   /* crows and the fox (07_pests.js) */
  masteryTick(dt);
  updatePlacing(); updateRush(dt); updateDog(dt); updateGoldFx(dt);   /* 05_rush.js, 07_dog.js, 47_album.js */
  ambTick(dt);   /* birds, crickets, ovens (07_sky.js) */
  updateProcs(dt);
  updateWorkers(dt);
  updateMarket(dt);
  updateOrders(dt);
  updateFair(dt);
  updateCrates(dt);
  updateBoosts(dt);
  updateInc(dt);
  updateGoals(dt);
  updateTrees(dt);
  updateFx(dt);
}

/* ---------- prestige & reset ---------- */
function resetRuntime() {
  if (typeof miniClose === 'function') miniClose();   /* a new farm or a loaded save never keeps a mini-game open */
  P.stam = 1; P.tiredShown = false;
  pestsReset(); wxReset(); paceReset(); babyReset(); rushReset(); dogReset(); GF.on = false; placeStop(); decoSync();
  ORD.t = 12; FAIR.t = 150; FAIR.left = 0; FAIR.item = null;
  for (const k in BO) BO[k] = 0;
  P.x = -110; P.y = 56; P.vx = P.vy = 0; P.carry = []; P.hcd = 0; P.tcd = 0;
  inc.acc = inc.work = inc.t = inc.rate = 0;
  FX.parts.length = 0; FX.texts.length = 0; FX.fly.length = 0; FX.coins.length = 0;
  GAME.crateT = 45;
}
function doPrestige() {
  const gain = prestigeGain();
  if (gain < 1) return false;
  const old = S;
  S = newState();
  S.gold = old.gold + gain; S.prestiges = old.prestiges + 1; S.sound = old.sound; S.intro = true;
  if (old.mix) S.mix = old.mix.map(m => m.slice());   /* the player's production mix survives a new farm */
  S.perk = Object.assign({}, old.perk || {}); S.gspent = old.gspent | 0;
  S.prem = Object.assign({}, old.prem || {}); S.gbuy = old.gbuy | 0;   /* purchases are never lost */
  if (old.daily) S.daily = old.daily;
  S.name = old.name || '';
  S.seen = old.seen || {};
  S.appBuild = old.appBuild || 0;
  S.lv = old.lv || 1; S.xp = old.xp || 0; S.ltn = old.ltn | 0; S.rg = old.rg | 0;
  S.mgs = old.mgs || {}; S.mgDay = old.mgDay || { d: '', key: '' };   /* mini-game stars stay with the player */   /* the region (farm look) is kept on a new farm too */
  S.alb = old.alb || {}; S.albMiss = old.albMiss | 0; S.fit = old.fit || 'farmer'; S.fitGot = old.fitGot || {}; S.dogMet = old.dogMet | 0; S.deco = old.deco || []; S.decoBag = old.decoBag || {}; S.decoSeen = old.decoSeen | 0; S.baby = old.baby || {}; S.raised = old.raised || {};   /* the book, the wardrobe and the dog move along */
  S.ev = old.ev || null;
  S.life = old.life || {}; S.ach = old.ach || {}; S.vib = old.vib !== false; S.music = old.music !== false; S.notif = old.notif !== false; S.notifAsked = !!old.notifAsked;
  S.money = pval('pstart');
  S.totalEarned = old.totalEarned; S.time = old.time;
  S.goal = 4;
  resetRuntime();
  buildWorld();
  saveGame();
  boardPush(true);
  return gain;
}

/* >>> 05_physics.js */
/* ===== 05 physics: surfaces under the feet, friction and inertia, sliding along walls, small physical juice =====
   One surface lookup per frame for the player; nothing here allocates in the hot path. */

/* how each ground type feels: sp = top speed factor, acc = how fast you speed up, dec = how fast you stop */
const SURF = {
  grass: { id: 'grass', sp: 1,    acc: 13, dec: 10 },
  path:  { id: 'path',  sp: 1.1,  acc: 15, dec: 12 },   /* packed earth: firm and quick */
  wet:   { id: 'wet',   sp: 1.02, acc: 9,  dec: 5 },    /* rain-soaked path: slippery, you slide on */
  field: { id: 'field', sp: 0.94, acc: 12, dec: 11 },   /* soft crop beds */
  straw: { id: 'straw', sp: 0.96, acc: 12, dec: 11 },
  water: { id: 'water', sp: 0.7,  acc: 6,  dec: 4 },    /* wading: slow to start, drifts on */
  mud:   { id: 'mud',   sp: 0.58, acc: 5,  dec: 14 },   /* sticky: slow to start, stops at once */
};

/* the three mud pools of a pigsty: the same spots paintPen paints, worked out once */
function mudPools(f) {
  if (f._mud) return f._mud;
  const w = f.x1 - f.x0, h = f.y1 - f.y0;
  f._mud = [[-0.45, 0.3, 26], [0.25, -0.3, 22], [0.5, 0.35, 16]].map(([mx, my, mr]) => ({ x: f.cx + mx * w / 2, y: f.cy + my * h / 2, rx: mr, ry: mr * 0.55 }));
  return f._mud;
}
const inEll = (x, y, e, pad) => ((x - e.x) / (e.rx + pad)) ** 2 + ((y - e.y) / (e.ry + pad)) ** 2 < 1;

function surfaceAt(x, y) {
  for (const f of W.fields) {
    if (x < f.x0 || x > f.x1 || y < f.y0 || y > f.y1 || !S.ch[f.ch].unlocked) continue;
    const an = f.c.animal;
    if (an === 'fish') { const rx = (f.x1 - f.x0) / 2, ry = (f.y1 - f.y0) / 2; if (((x - f.cx) / rx) ** 2 + ((y - f.cy) / ry) ** 2 < 1) return SURF.water; return SURF.grass; }
    if (an === 'pig') { for (const m of mudPools(f)) if (inEll(x, y, m, 0)) return SURF.mud; return SURF.field; }
    if (an === 'hen') return SURF.straw;
    if (an) return SURF.grass;
    return SURF.field;
  }
  if (inPond(x, y, -6)) return SURF.water;
  for (const p of PATHS) for (let j = 0; j < p.length - 1; j++) if (distSeg(x, y, p[j], p[j + 1]) < 18) return regionNow().mods.wet ? SURF.wet : SURF.path;
  return SURF.grass;
}

/* push a moving circle out of rectangles and cancel only the part of its velocity that goes into the wall,
   so it slides along walls and rounds corners instead of sticking. Two passes settle corners. */
function slideCollide(a, rad, rects) {
  for (let pass = 0; pass < 2; pass++) {
    let hit = false;
    for (const r of rects) {
      const cx = clamp(a.x, r.x0, r.x1), cy = clamp(a.y, r.y0, r.y1);
      let nx = a.x - cx, ny = a.y - cy;
      const d2 = nx * nx + ny * ny;
      if (d2 >= rad * rad) continue;
      hit = true;
      if (d2 > 1e-6) { const d = Math.sqrt(d2); nx /= d; ny /= d; a.x = cx + nx * rad; a.y = cy + ny * rad; }
      else {   /* centre inside the box: leave by the nearest side */
        const l = a.x - r.x0, rr = r.x1 - a.x, t = a.y - r.y0, b = r.y1 - a.y, m = Math.min(l, rr, t, b);
        nx = m === l ? -1 : m === rr ? 1 : 0; ny = nx ? 0 : m === t ? -1 : 1;
        if (nx) a.x = nx < 0 ? r.x0 - rad : r.x1 + rad; else a.y = ny < 0 ? r.y0 - rad : r.y1 + rad;
      }
      const vn = a.vx * nx + a.vy * ny;
      if (vn < 0) { a.vx -= vn * nx; a.vy -= vn * ny; }
    }
    if (!hit) break;
  }
}

/* rings on water and mud, splashes of mud; rate-limited by the caller */
function fxRipple(x, y, mud, big) {
  part(x, y, { kind: 'ring', life: big ? 0.9 : 0.7, size: big ? 5 : 3, grow: big ? 26 : 18, color: mud ? 'rgba(70,45,25,.55)' : 'rgba(255,255,255,.7)' });
  if (mud) for (let i = 0; i < (big ? 4 : 2); i++) part(x, y - 2, { vx: rnd(-40, 40), vy: rnd(-70, -30), g: 300, life: rnd(0.35, 0.6), size: rnd(1.6, 2.8), color: '#5c4128', gy: y + rnd(-2, 4), bn: 0.2 });
}

/* crates fall from the sky and settle with a couple of soft bounces */
function crateDrop(c) { c.z = 70; c.vz = 0; c.sq = 0; }
function updateCrateFall(c, dt) {
  if (!(c.z > 0) && !c.vz) { c.sq = Math.max(0, (c.sq || 0) - dt * 4); return; }
  c.vz -= 900 * dt; c.z += c.vz * dt;
  if (c.z <= 0) {
    c.z = 0;
    const imp = -c.vz;
    if (imp > 60) { c.vz = imp * 0.36; c.sq = Math.min(1, imp / 380); fxPoof(c.x, c.y, imp > 200 ? 4 : 2); }
    else c.vz = 0;
  }
  c.sq = Math.max(0, (c.sq || 0) - dt * 4);
}

/* >>> 05_rush.js */
/* ===== 05 rush: the harvest rush =====
   Everything the player does by hand charges a meter: cutting, feeding workshops, selling, orders, chasing pests off,
   cheering workers on. When it is full a button lights up and the player picks the moment: 12 seconds of a wide, fast
   scythe, quick feet, no weight, and double pay for everything sold by hand. Workers never charge it and never profit from it.
   Loads are measured against the backpack, so about eight full trips fill the meter at any stage of the game.
   Not saved: a reload starts with an empty meter. */
const RUSH_DUR = 12, RUSH_FADE = 25;
const RUSH = { v: 0, on: false, left: 0, idle: 0, earned: 0, trail: 0, ready: false };
const rushOn = () => RUSH.on;
function rushReset() { RUSH.v = 0; RUSH.on = false; RUSH.left = 0; RUSH.idle = 0; RUSH.earned = 0; RUSH.ready = false; }
function rushAdd(k) {
  if (RUSH.on || !S || !played(110)) return;
  RUSH.idle = 0;
  RUSH.v = Math.min(1, RUSH.v + k * (life('rush') ? 1 : 2));   /* the very first one comes quickly, to show what it is */
  if (RUSH.v >= 1 && !RUSH.ready) {
    RUSH.ready = true; Sfx.play('goal'); buzz('ok');
    ftext(P.x, P.y - 84, L('Аврал готов!'), { color: '#ffd23f', size: 19, life: 1.6 });
    if (!life('rush')) toast(L('Нажми на молнию: 12 секунд скорости и двойной оплаты!'), 'bonus');
  }
}
const rushLoad = k => rushAdd(k / Math.max(1, pCap()));   /* k: share of the meter that one full backpack gives */
function rushStart() {
  if (RUSH.on) return false;
  if (!RUSH.ready) { toast(L('Работай своими руками: коси, носи и продавай, и молния зарядится')); return false; }
  Object.assign(RUSH, { on: true, left: RUSH_DUR, earned: 0, ready: false, v: 1 });
  P.stam = 1; dq('rush', 1);
  banner(L('АВРАЛ!'), L('Скорость и двойная оплата'), '');
  Sfx.play('boost'); buzz('big'); FX.shake = 6; fxConfetti(P.x, P.y - 30, 26);
  return true;
}
function updateRush(dt) {
  if (MINI.open) return;
  if (RUSH.on) {
    RUSH.left -= dt; RUSH.v = Math.max(0, RUSH.left / RUSH_DUR);
    RUSH.trail -= dt;
    if (RUSH.trail <= 0 && P.vx * P.vx + P.vy * P.vy > 900) {
      RUSH.trail = 0.05;
      part(P.x + rnd(-7, 7), P.y - rnd(2, 26), { vx: -P.vx * 0.12 + rnd(-10, 10), vy: rnd(-26, -6), life: rnd(0.35, 0.6), size: rnd(2, 4), color: Math.random() < 0.5 ? '#ffd23f' : '#fff3b0' });
    }
    if (RUSH.left <= 0) {
      RUSH.on = false; RUSH.v = 0; RUSH.idle = 0;
      if (RUSH.earned > 0) toast(L('Аврал принёс ещё +$') + fmt(RUSH.earned), 'bonus');
    }
    return;
  }
  RUSH.idle += dt;
  if (!RUSH.ready && RUSH.idle > RUSH_FADE && RUSH.v > 0) RUSH.v = Math.max(0, RUSH.v - dt * 0.01);   /* cools slowly when nothing is done by hand; a full one waits */
}

/* ---------- the button ---------- */
let rushSig = '';
function rushHud() {
  const b = $('bRush'); if (!b) return;
  const show = running && played(110), p = Math.round(RUSH.v * 100);
  const sig = show + '|' + p + '|' + RUSH.on + '|' + RUSH.ready;
  if (sig === rushSig) return;
  rushSig = sig;
  b.classList.toggle('show', show); b.classList.toggle('ready', RUSH.ready); b.classList.toggle('run', RUSH.on);
  b.style.setProperty('--p', p);
  $('rushT').textContent = RUSH.on ? String(Math.ceil(RUSH.left)) : '';
  document.body.classList.toggle('rushing', RUSH.on);
}

/* >>> 06_goals.js */
/* ===== 06 goals: the guided path through the game ===== */
const GOALS = [];
function goal(o) { GOALS.push(o); }
const zoneOf = o => ({ x: o.zx, y: o.zy });
const fieldC = i => ({ x: W.fields[i].cx, y: W.fields[i].cy });
function padPos(id) { const p = padById(id); return p ? { x: p.x, y: p.y } : null; }
const stat = (a, k) => (S.stats[a][k] | 0);

/* where the player should go next while handling chain i by hand */
function chainHint(i) {
  const procs = W.procs[i];
  if (P.carry.length) {
    const s = sinkFor(P.carry[P.carry.length - 1].t);
    if (s) return s.kind === 'market' ? zoneOf(W.market) : zoneOf(s.pr);
  }
  if (procs[1].st.built && procs[1].st.out > 0) return zoneOf(procs[1]);
  if (procs[0].st.built && procs[0].st.out > 0) return zoneOf(procs[0]);
  return fieldC(i);
}

goal({ t: () => L('Беги по полю: коса срезает спелую пшеницу сама'), done: () => S.stats.harvested >= 10, prog: () => [S.stats.harvested, 10], tg: () => fieldC(0), r: 0 });
goal({ t: () => L('Отнеси урожай на рынок и продай'), done: () => stat('soldBy', 'wheat') >= 10, prog: () => [stat('soldBy', 'wheat'), 10], tg: () => chainHint(0), r: 10 });
goal({ t: () => L('Встань на плиту «Сборщик»: помощник за $') + fmt(upgCost('hh0')), done: () => lvl('hh0') >= 1, tg: () => padPos('phh0'), r: 15 });
goal({ t: () => L('Открой «Улучшения» и прокачай рюкзак или скорость'), done: () => lvl('cap') + lvl('spd') + lvl('hrate') + lvl('hrad') >= 1, tg: () => null, ui: 'shop', r: 25 });
goal({ t: () => L('Накопи $') + fmt(CHAINS[0].cost1) + L(' и построй мельницу'), done: () => S.ch[0].procs[0].built, tg: () => padPos('b1_0'), r: 40 });
goal({ t: () => L('Неси пшеницу на мельницу, забирай муку'), done: () => stat('made', 'flour') >= 8, prog: () => [stat('made', 'flour'), 8], tg: () => chainHint(0), r: 40 });
goal({ t: () => L('Продай муку: она втрое дороже пшеницы'), done: () => stat('soldBy', 'flour') >= 8, prog: () => [stat('soldBy', 'flour'), 8], tg: () => chainHint(0), r: 50 });
goal({ t: () => L('Накопи $') + fmt(CHAINS[0].cost2) + L(' и построй пекарню'), done: () => S.ch[0].procs[1].built, tg: () => padPos('b2_0'), r: 120 });
goal({ t: () => L('Муку в пекарню, хлеб на рынок'), done: () => stat('soldBy', 'bread') >= 10, prog: () => [stat('soldBy', 'bread'), 10], tg: () => chainHint(0), r: 150 });
goal({ t: () => L('Найми курьера: он возит муку в пекарню'), done: () => lvl('hc1_0') >= 1, tg: () => padPos('phc1_0'), r: 150 });
goal({ t: () => L('Найми грузчика: он возит хлеб на рынок'), done: () => lvl('hc2_0') >= 1, tg: () => padPos('phc2_0'), r: 250 });
goal({ t: () => L('Найми троих сборщиков'), done: () => lvl('hh0') >= 3, prog: () => [lvl('hh0'), 3], tg: () => padPos('phh0'), r: 250 });
goal({ t: () => L('Накопи $') + fmt(CHAINS[1].unlock) + L(' и открой «') + CHAINS[1].name + '»', done: () => S.ch[1].unlocked, tg: () => padPos('u1'), r: 1500 });
goal({ t: () => L('Построй «') + CHAINS[1].n1 + '»: $' + fmt(CHAINS[1].cost1), done: () => S.ch[1].procs[0].built, tg: () => padPos('b1_1'), r: 3000 });
goal({ t: () => L('Построй «') + CHAINS[1].n2 + '»: $' + fmt(CHAINS[1].cost2), done: () => S.ch[1].procs[1].built, tg: () => padPos('b2_1'), r: 8000 });
goal({ t: () => L('Накопи $') + fmt(CHAINS[2].unlock) + L(' и открой «') + CHAINS[2].name + '»', done: () => S.ch[2].unlocked, tg: () => padPos('u2'), r: 30000 });
goal({ t: () => L('Построй «') + CHAINS[2].n1 + '»: $' + fmt(CHAINS[2].cost1), done: () => S.ch[2].procs[0].built, tg: () => padPos('b1_2'), r: 60000 });
goal({ t: () => L('Построй «') + CHAINS[2].n2 + '»: $' + fmt(CHAINS[2].cost2), done: () => S.ch[2].procs[1].built, tg: () => padPos('b2_2'), r: 150000 });
goal({ t: () => L('Накопи $') + fmt(CHAINS[3].unlock) + L(' и открой «') + CHAINS[3].name + '»', done: () => S.ch[3].unlocked, tg: () => padPos('u3'), r: 480000 });
goal({ t: () => L('Построй «') + CHAINS[3].n1 + '»: $' + fmt(CHAINS[3].cost1), done: () => S.ch[3].procs[0].built, tg: () => padPos('b1_3'), r: 900000 });
goal({ t: () => L('Построй «') + CHAINS[3].n2 + '»: $' + fmt(CHAINS[3].cost2), done: () => S.ch[3].procs[1].built, tg: () => padPos('b2_3'), r: 2500000 });
goal({ t: () => L('Накопи $') + fmt(CHAINS[4].unlock) + L(' и открой «') + CHAINS[4].name + '»', done: () => S.ch[4].unlocked, tg: () => padPos('u4'), r: 6000000 });
goal({ t: () => L('Построй «') + CHAINS[4].n1 + '»: $' + fmt(CHAINS[4].cost1), done: () => S.ch[4].procs[0].built, tg: () => padPos('b1_4'), r: 12000000 });
goal({ t: () => L('Построй «') + CHAINS[4].n2 + '»: $' + fmt(CHAINS[4].cost2), done: () => S.ch[4].procs[1].built, tg: () => padPos('b2_4'), r: 30000000 });
goal({ t: () => L('Накопи $') + fmt(CHAINS[5].unlock) + L(' и открой «') + CHAINS[5].name + '»', done: () => S.ch[5].unlocked, tg: () => padPos('u5'), r: 60000000 });
goal({ t: () => L('Построй «') + CHAINS[5].n1 + '»: $' + fmt(CHAINS[5].cost1), done: () => S.ch[5].procs[0].built, tg: () => padPos('b1_5'), r: 120000000 });
goal({ t: () => L('Построй «') + CHAINS[5].n2 + '»: $' + fmt(CHAINS[5].cost2), done: () => S.ch[5].procs[1].built, tg: () => padPos('b2_5'), r: 300000000 });
goal({ t: () => L('Заработай $') + fmt(PRESTIGE_BASE * 100) + L(' за одну ферму: это 10 золотых колосьев'), done: () => prestigeGain() >= 10, prog: () => [S.runEarned, PRESTIGE_BASE * 100], tg: () => null, r: 0 });

function goalInfo() {
  const g = GOALS[S.goal];
  if (!g) { if (!S.lt) S.lt = ltMake(); return Object.assign(ltInfo(S.lt), { xp: ltXp() }); }
  return { text: g.t(), prog: g.prog ? g.prog() : null, tg: g.tg ? g.tg() : null, ui: g.ui, xp: goalXp(S.goal) };
}

let goalBusy = false;
function updateGoals(dt) {
  GAME.goalT -= dt;
  if (GAME.goalT > 0) return;
  GAME.goalT = 0.25;
  let paid = 0, n = 0, xp = 0;
  if (!GOALS[S.goal]) { ltTick(); return; }
  while (GOALS[S.goal] && GOALS[S.goal].done() && n < 8) {
    const g = GOALS[S.goal];
    const r = Math.round(Math.max(g.r || 0, g.r ? inc.rate * 15 : 0) * (S.prestiges > 0 ? 0.4 : 1));
    if (r > 0) giftMoney(r);
    paid += r; xp += goalXp(S.goal); n++; S.goal++;
  }
  if (n) {
    Sfx.play('goal');
    fxConfetti(P.x, P.y - 30, 22);
    toast(L('Задание выполнено') + (paid > 0 ? ': +$' + fmt(paid) : '!'), 'good');
    UI.goalPulse();
    addXP(xp);
  }
}

/* >>> 06_level.js */
/* ===== 06 level: the player's level grows with every finished task (story tasks, endless tasks, daily quests, achievements) ===== */
const LV_MAX = 99, LV_BONUS = 0.02;
const xpNeed = l => Math.round(80 * Math.pow(1.16, l - 1));
const lvMult = () => 1 + LV_BONUS * (((S && S.lv) || 1) - 1);
const goalXp = i => 20 + i * 3;
const ltXp = () => 50 + 5 * (S.lv || 1);
const XP_DAILY = 25, XP_ACH = 40;
const TITLES = [[1, () => L('Новичок')], [3, () => L('Фермер')], [6, () => L('Мельник')], [10, () => L('Пекарь')], [15, () => L('Кондитер')],
  [20, () => L('Мастер')], [30, () => L('Купец')], [40, () => L('Магнат')], [55, () => L('Барон')], [75, () => L('Хлебный король')], [99, () => L('Хлебный император')]];
function lvTitle(l) { let t = TITLES[0][1]; for (const [a, f] of TITLES) if (l >= a) t = f; return t(); }
const newTitleAt = l => TITLES.some(([a]) => a === l && a > 1);
const lvCoins = l => Math.round(Math.max(100 * l, inc.rate * 45));

/* ---------- XP and level-ups ---------- */
function addXP(n, quiet) {
  S.lv = S.lv || 1; S.xp = S.xp || 0;
  if (!n || S.lv >= LV_MAX) return;
  S.xp += Math.round(n);
  if (!quiet) xpFly(Math.round(n));
  const ups = [];
  while (S.lv < LV_MAX && S.xp >= xpNeed(S.lv)) {
    S.xp -= xpNeed(S.lv); S.lv++;
    const coins = quiet ? 0 : lvCoins(S.lv);
    if (!quiet) { giftMoney(coins); if (S.lv % 5 === 0) S.gbuy = (S.gbuy | 0) + 1; }
    ups.push({ l: S.lv, coins });
  }
  if (S.lv >= LV_MAX) S.xp = 0;
  if (ups.length && !quiet) lvUp(ups);
  lvHud();
}
function lvUp(ups) {
  const last = ups[ups.length - 1];
  setTimeout(() => {
    const b = $('bLevel'); if (b) { b.classList.remove('lvup'); void b.offsetWidth; b.classList.add('lvup'); }
    fxConfetti(P.x, P.y - 40, 46); Sfx.play('unlock'); buzz('ok');
    if (INTRO.off) banner(L('Новый уровень!'), L('Уровень ') + last.l + ' · ' + lvTitle(last.l));
    else for (const u of ups) introQueue('lv' + u.l, () => lvCard(u.l, u.coins), 0.2);
  }, 900);
  saveGame();
}
/* stars fly from the player to the level badge */
function xpFly(n) {
  const b = $('bLevel'); if (!b || !b.animate) return;
  const r = b.getBoundingClientRect(), s = worldToScreen(P.x, P.y - 40);
  const bx = r.left + r.width / 2, by = r.top + r.height / 2;
  ftext(P.x, P.y - 70, '+' + n + ' XP', { color: '#ffe066', size: 18, life: 1.3 });
  const k = Math.min(7, 3 + Math.floor(n / 50));
  for (let i = 0; i < k; i++) {
    const e = document.createElement('div'); e.className = 'xpf'; e.textContent = '⭐';
    e.style.left = s.x + 'px'; e.style.top = s.y + 'px';
    document.body.appendChild(e);
    const dx = bx - s.x, dy = by - s.y, jx = rnd(-46, 46), jy = rnd(-70, -30);
    const a = e.animate([
      { transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 },
      { transform: 'translate(calc(-50% + ' + jx + 'px), calc(-50% + ' + jy + 'px)) scale(1.25)', opacity: 1, offset: 0.3 },
      { transform: 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) scale(.5)', opacity: 0.85 },
    ], { duration: 820 + i * 80, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'forwards' });
    a.onfinish = () => { e.remove(); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); if (i === k - 1) Sfx.play('tick'); };
  }
}
function lvHud() {
  const b = $('bLevel'); if (!b || !S) return;
  const l = S.lv || 1, p = l >= LV_MAX ? 100 : Math.round((S.xp || 0) / xpNeed(l) * 100);
  setText('lvNum', String(l));
  if (UI.last.lvP !== p) { UI.last.lvP = p; b.style.setProperty('--p', p); }
}

/* ---------- endless tasks once the story is done ---------- */
const LT_KINDS = ['sell', 'harvest', 'earn', 'orders', 'upg', 'sell', 'crates'];
const upgSum = () => UPG.reduce((a, u) => a + lvl(u.id), 0);
const upgLeft = () => UPG.some(u => upgVisible(u) && lvl(u.id) < u.max);
const ltRound = v => { const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, v))) - 1)); return Math.ceil(v / p) * p; };
function ltTop() {   /* the product this farm sells most of: highest district, the stage the mix favours */
  for (let i = CHAINS.length - 1; i >= 0; i--) {
    const c = S.ch[i]; if (!c.unlocked) continue;
    const st = [CHAINS[i].crop, CHAINS[i].it1, CHAINS[i].it2], ok = [true, c.procs[0].built, c.procs[0].built && c.procs[1].built];
    const mix = (S.mix && S.mix[i]) || [0, 0, 100];
    let best = 0; for (let k = 1; k < 3; k++) if (ok[k] && mix[k] >= mix[best]) best = k;
    return { i, t: st[best] };
  }
  return { i: 0, t: CHAINS[0].crop };
}
function ltCur(t) {
  switch (t.kind) {
    case 'sell': return stat('soldBy', t.item);
    case 'harvest': return S.stats.harvested;
    case 'earn': return S.runEarned;
    case 'orders': return S.stats.orders | 0;
    case 'upg': return upgSum();
    case 'crates': return S.stats.crates | 0;
    case 'region': return S.runEarned;
  }
  return 0;
}
function ltMake() {
  const n = S.ltn | 0, l = S.lv || 1;
  if (n > 0 && n % RG_EVERY === 0) return { kind: 'region', n: regionGoal(), base: S.runEarned };   /* a region challenge (06_regions.js) */
  for (let k = 0; k < LT_KINDS.length; k++) {
    const kind = LT_KINDS[(n + k) % LT_KINDS.length];
    if (kind === 'orders' && !ordersOn()) continue;
    if (kind === 'upg' && !upgLeft()) continue;
    const t = { kind, n: 1 };
    if (kind === 'sell') { const tp = ltTop(); t.item = tp.t; t.ch = tp.i; t.n = 10 + 2 * Math.min(l, 40); }
    else if (kind === 'harvest') { t.ch = ltTop().i; t.n = 40 + 5 * Math.min(l, 60); }
    else if (kind === 'earn') t.n = ltRound(Math.max(500, inc.rate * 150));
    else if (kind === 'orders') t.n = 3 + Math.floor(l / 8);
    else if (kind === 'upg') t.n = 3 + Math.floor(l / 15);
    else if (kind === 'crates') t.n = 2 + Math.floor(l / 25);
    t.base = ltCur(t);
    return t;
  }
  return { kind: 'earn', n: 500, base: S.runEarned };
}
function ltInfo(t) {
  const prog = [Math.min(t.n, Math.max(0, ltCur(t) - t.base)), t.n];
  switch (t.kind) {
    case 'sell': return { text: L('Продай: ') + ITEMS[t.item].n.toLowerCase(), prog, tg: chainHint(t.ch) };
    case 'harvest': return { text: L('Собери урожай'), prog, tg: fieldC(t.ch) };
    case 'earn': return { text: L('Заработай $') + fmt(t.n), prog, tg: null };
    case 'orders': return { text: L('Выполни заказы покупателей'), prog, tg: W.orders.length ? { x: W.orders[0].x, y: W.orders[0].y } : zoneOf(W.market) };
    case 'upg': return { text: L('Купи уровни улучшений'), prog, tg: null, ui: 'shop' };
    case 'crates': return { text: L('Подбери бонус-ящики'), prog, tg: W.crates.length ? { x: W.crates[0].x, y: W.crates[0].y } : null };
    case 'region': return { text: L('Испытание: открой «') + regionNext().name + '»', prog, tg: null };
  }
  return { text: '', prog, tg: null };
}
function ltTick() {
  if (!S.lt) S.lt = ltMake();
  const t = S.lt;
  if (ltCur(t) - t.base < t.n) return false;
  if (t.kind === 'region') { S.ltn = (S.ltn | 0) + 1; S.lt = null; regionDone(); Sfx.play('goal'); fxConfetti(P.x, P.y - 30, 30); addXP(ltXp() * 2); return true; }
  const r = Math.round(Math.max(100 * (S.lv || 1), inc.rate * 20));
  giftMoney(r);
  S.ltn = (S.ltn | 0) + 1; S.lt = null;
  Sfx.play('goal'); fxConfetti(P.x, P.y - 30, 22);
  toast(L('Задание выполнено') + ': +$' + fmt(r), 'good');
  UI.goalPulse();
  addXP(ltXp());
  return true;
}

/* old saves: give the level their progress has already earned, without rewards */
function lvSeed() {
  let xp = 0;
  for (let i = 0; i < Math.min(S.goal, GOALS.length); i++) xp += goalXp(i);
  for (let p = 0; p < (S.prestiges | 0); p++) for (let i = 4; i < GOALS.length; i++) xp += goalXp(i);
  xp += XP_ACH * Object.keys(S.ach || {}).length;
  S.lv = 1; S.xp = 0;
  addXP(xp, true);
}

/* ---------- level card (after a level-up) and level window (tap the badge) ---------- */
function sceneLevel(l) {
  return (c, t) => {
    const g = c.createRadialGradient(150, 80, 10, 150, 80, 190);
    g.addColorStop(0, '#fff3c4'); g.addColorStop(0.5, '#ffcf5a'); g.addColorStop(1, '#f08a24');
    c.fillStyle = g; c.fillRect(0, 0, IW, IH);
    c.save(); c.translate(150, 80); c.rotate(t * 0.35);
    for (let k = 0; k < 16; k++) { c.rotate(TAU / 16); c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-10, -150); c.lineTo(10, -150); c.closePath(); c.fill(); }
    c.restore();
    for (let k = 0; k < 10; k++) {   /* stars burst out and fall back */
      const q = iloop(t + k * 0.21, 2.1), a = k * 0.63 + 0.3, d = 30 + q * 110;
      c.save(); c.globalAlpha = 1 - q; txt(c, '⭐', 150 + Math.cos(a) * d, 80 + Math.sin(a) * d * 0.6 + q * q * 30, 12 + 8 * (1 - q), '#000', null); c.restore();
    }
    const pop = t < 0.6 ? 0.4 + ie(t / 0.6) * 0.75 - Math.sin(t / 0.6 * Math.PI) * 0.1 : 1 + Math.sin(t * 3) * 0.04;
    c.save(); c.translate(150, 80); c.scale(pop, pop);
    circ(c, 0, 4, 46, 'rgba(120,60,0,.25)');
    circ(c, 0, 0, 46, '#b86e0c'); circ(c, 0, 0, 41, '#ffd23f'); circ(c, 0, 0, 33, '#fff2b8');
    txt(c, String(l), 0, 2, l > 9 ? 30 : 36, '#8a4b00', null);
    c.restore();
    iTag(c, lvTitle(l), 150, 144, '#8a4b00');
  };
}
function lvCard(l, coins) {
  const steps = [['💰', '+$' + fmt(coins)], ['📈', L('Доход +2% навсегда · всего +') + Math.round(LV_BONUS * (l - 1) * 100) + '%']];
  if (l % 5 === 0) steps.push(['🌟', L('+1 золотой колос')]);
  if (newTitleAt(l)) steps.push(['🏷️', L('Новое звание: ') + lvTitle(l)]);
  if (l < LV_MAX) steps.push(['🎯', L('До следующего уровня: ') + xpNeed(l) + ' XP']);
  return { tag: L('Новый уровень!'), title: '⭐ ' + L('Уровень ') + l, scene: sceneLevel(l), steps };
}
function openLevel() {
  const l = S.lv || 1, need = xpNeed(l), p = l >= LV_MAX ? 100 : Math.round((S.xp || 0) / need * 100);
  let ahead = '';
  for (let k = l + 1; k <= Math.min(LV_MAX, l + 6); k++) {
    const extra = (k % 5 === 0 ? ' · 🌟' : '') + (newTitleAt(k) ? ' · «' + lvTitle(k) + '»' : '');
    ahead += '<div class="lvrow' + (k % 5 === 0 || newTitleAt(k) ? ' lvhi' : '') + '"><b>' + k + '</b><span>+$' + fmt(lvCoins(k)) + ' · +2%' + extra + '</span></div>';
  }
  showModal('⭐ ' + L('Уровень ') + l + ' · ' + lvTitle(l),
    '<div class="lvbar"><i style="width:' + p + '%"></i><span>' + (l >= LV_MAX ? L('Максимальный уровень!') : fmt(S.xp || 0) + ' / ' + fmt(need) + ' XP') + '</span></div>' +
    '<p class="how">' + L('Бонус уровня: +') + Math.round(LV_BONUS * (l - 1) * 100) + L('% ко всем продажам навсегда') + '</p>' +
    '<h3 class="lvh">' + L('Как получить опыт') + '</h3>' +
    '<div class="lvrow"><b>🎯</b><span>' + L('Задания на карточке сверху: ') + '+' + (GOALS[S.goal] ? goalXp(S.goal) : ltXp()) + ' XP</span></div>' +
    '<div class="lvrow"><b>📅</b><span>' + L('Ежедневные задания: ') + '+' + XP_DAILY + ' XP</span></div>' +
    '<div class="lvrow"><b>🏆</b><span>' + L('Достижения: ') + '+' + XP_ACH + ' XP</span></div>' +
    (l < LV_MAX ? '<h3 class="lvh">' + L('Награды впереди') + '</h3>' + ahead : ''),
    [{ label: L('Отлично!'), cls: 'main' }]);
}

/* >>> 06_regions.js */
/* ===== 06 regions: farm levels. After every few endless tasks comes a region challenge. Finishing it opens the next
   region: a new look for the whole farm (ground tint and weather) and a bigger challenge each time. ===== */
/* mods: plant / animal growth speed, workshop heat build-up, market prices, order tips, customer patience, wet paths.
   Each region helps something and hurts something else, so the player shifts priorities instead of waiting. */
const REGIONS = [
  { id: 'meadow', name: L('Летний луг'),        tint: null,                       weather: null,   ic: '🌻', mods: {} },
  { id: 'snow',   name: L('Зимняя ферма'),      tint: 'rgba(190,220,255,.26)',    weather: 'snow',  ic: '❄️', mods: { plant: 0.9, heat: 0.6, tip: 1.25, pat: 1.1 } },
  { id: 'desert', name: L('Оазис в пустыне'),   tint: 'rgba(255,184,90,.24)',     weather: 'sand',  ic: '🏜️', mods: { plant: 0.75, animal: 0.85, heat: 1.4, price: 1.1 } },
  { id: 'rain',   name: L('Дождливые холмы'),   tint: 'rgba(60,84,120,.22)',      weather: 'rain',  ic: '🌧️', mods: { plant: 1.25, heat: 0.7, pat: 0.85, wet: true } },
];
const regionMod = k => { const v = regionNow().mods[k]; return v === undefined ? 1 : v; };
/* growth speed factor for a field: plants and animals react differently */
const regionGrow = f => regionMod(f.c.animal ? 'animal' : 'plant');
const pct = v => (v > 1 ? '+' : '−') + Math.round(Math.abs(v - 1) * 100) + '%';
/* a short line describing what the region changes, for the banner, the challenge and the menu */
function regionModText(r) {
  const m = (r || regionNow()).mods, out = [];
  if (m.plant) out.push(L('Урожай растёт ') + pct(m.plant));
  if (m.animal) out.push(L('Животные ') + pct(m.animal));
  if (m.heat) out.push(m.heat < 1 ? L('Печи остывают быстрее') : L('Печи перегреваются быстрее'));
  if (m.price) out.push(L('Цены ') + pct(m.price));
  if (m.tip) out.push(L('Чаевые ') + pct(m.tip));
  if (m.pat) out.push(m.pat > 1 ? L('Покупатели терпеливее') : L('Покупатели спешат'));
  if (m.wet) out.push(L('Скользкие дороги'));
  return out.length ? out.join(' · ') : L('Без особенностей');
}
const RG_EVERY = 6;   /* one region challenge after every 6 endless tasks */
const rgIdx = k => (((S && S.rg) | 0) + k) % REGIONS.length;
const regionNow = () => REGIONS[Math.abs(rgIdx(0))];
const regionNext = () => REGIONS[Math.abs(rgIdx(1))];
/* earnings target: grows with income and with every region opened, so each region asks more */
const regionGoal = () => ltRound(Math.max(1000, inc.rate * 240) * (1 + 0.5 * (S.rg | 0)));

/* the region task is a normal endless task that pays more and opens the next region */
function regionDone() {
  S.rg = (S.rg | 0) + 1;
  const r = Math.round(Math.max(500 * (S.lv || 1), inc.rate * 60));
  giftMoney(r * 2);
  const nx = regionNow();
  setTimeout(() => banner(L('Новая область!'), nx.ic + ' ' + nx.name + ' — ' + regionModText(nx)), 600);
  if (typeof saveGame === 'function') saveGame();
}

/* the weather is drawn in screen space, from the clock alone: a few hundred cheap particles per frame at most */
function drawWeather(c, t) {
  const r = regionNow();
  if (!r.weather || !vw || !vh) return;
  const N = r.weather === 'rain' ? 46 : 60;
  c.save();
  if (r.weather === 'snow') {
    c.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < N; i++) {
      const x = (hash2(i, 3, 17) * vw + Math.sin(t * 0.8 + i) * 14 + vw * 4) % vw;
      const y = (hash2(i, 4, 18) * vh + t * (28 + hash2(i, 5, 19) * 22)) % vh;
      c.beginPath(); c.arc(x, y, 1.6 + hash2(i, 6, 20) * 2.2, 0, TAU); c.fill();
    }
  } else if (r.weather === 'sand') {
    c.fillStyle = 'rgba(245,213,154,.32)';
    for (let i = 0; i < N; i++) {
      const x = (hash2(i, 7, 21) * vw * 2 - t * (150 + hash2(i, 8, 22) * 90) + vw * 6) % (vw + 60) - 30;
      const y = hash2(i, 9, 23) * vh;
      c.fillRect(x, y, 14 + hash2(i, 10, 24) * 10, 2);
    }
  } else if (r.weather === 'rain') {
    c.strokeStyle = 'rgba(190,215,255,.4)'; c.lineWidth = 1.2; c.beginPath();
    for (let i = 0; i < N; i++) {
      const x = (hash2(i, 11, 25) * vw + t * 90) % vw, y = (hash2(i, 12, 26) * vh + t * 520) % vh;
      c.moveTo(x, y); c.lineTo(x - 7, y + 14);
    }
    c.stroke();
  }
  c.restore();
}
/* the tint of the current region, over the whole farm (screen space, under the coins and the joystick) */
function drawRegionTint(c) {
  const r = regionNow();
  if (!r.tint) return;
  c.fillStyle = r.tint; c.fillRect(0, 0, vw, vh);
}

/* >>> 06_weather.js */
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

/* >>> 07_animals.js */
/* ===== 07 animals: lifelike animals in their pens =====
   Every animal has a heading and a speed. It steers toward what it wants (a grazing spot, a mud pool, the herd)
   and away from what it must not touch (neighbours, the fence, the trough), and it can only turn so fast, so
   heavy animals swing round in wide, slow arcs and hens dart about. Each species has its own behaviour states:
     idle   - stands and looks around (horses toss their heads)
     graze  - head down: cows and sheep crop the grass and creep forward, hens peck and scratch, pigs root
     walk   - to a new spot; trot - horses (and hens) break into a faster gait
     rest   - lies down (sits, for hens) and dozes
     wallow - pigs roll in a mud pool and come out muddy
   Fish swim on smooth curves with a turning radius and drift between strokes.
   tl.x / tl.y follow the animal; tl.hx / tl.hy stay the home slot. Nothing here is saved. */

const SPECIES = {
  hen:   { sp: 22, fast: 44, turn: 7,   acc: 9,   space: 16, coh: 0,    amax: 110, rad: 6,
           st: { idle: 0.2, graze: 0.45, walk: 0.27, trot: 0.04, rest: 0.04 }, dur: { idle: [0.6, 2], graze: [1.5, 4], walk: [0.6, 1.8], trot: [0.4, 0.9], rest: [4, 9] }, reach: 45 },
  cow:   { sp: 12, fast: 12, turn: 1.6, acc: 2.2, space: 30, coh: 0.35, amax: 30, rad: 12,
           st: { idle: 0.2, graze: 0.47, walk: 0.24, rest: 0.09 }, dur: { idle: [2, 5], graze: [4, 10], walk: [2, 5], rest: [8, 16] }, reach: 90 },
  sheep: { sp: 15, fast: 15, turn: 2.4, acc: 3,   space: 24, coh: 0.5,  amax: 40, rad: 10,
           st: { idle: 0.2, graze: 0.47, walk: 0.26, rest: 0.07 }, dur: { idle: [1.5, 4], graze: [3, 8], walk: [1.5, 4], rest: [6, 12] }, reach: 70 },
  pig:   { sp: 13, fast: 13, turn: 2.6, acc: 3,   space: 26, coh: 0,    amax: 35, rad: 11,
           st: { idle: 0.18, graze: 0.34, walk: 0.24, wallow: 0.17, rest: 0.07 }, dur: { idle: [1.5, 4], graze: [3, 7], walk: [1.5, 4], wallow: [5, 10], rest: [6, 12] }, reach: 90 },
  horse: { sp: 24, fast: 58, turn: 1.7, acc: 2.4, space: 40, coh: 0.15, amax: 100, rad: 14,
           st: { idle: 0.25, graze: 0.33, walk: 0.26, trot: 0.13, rest: 0.03 }, dur: { idle: [2, 5], graze: [3, 8], walk: [2, 5], trot: [2, 4], rest: [6, 12] }, reach: 200 },
  fish:  { sp: 22, fast: 40, turn: 1.8, acc: 2,   space: 18, coh: 0,    amax: 60, rad: 5 },
};
const aRand = (a, b) => a + Math.random() * (b - a);
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
let animalFx = 0;   /* particles the animals may still start this frame */

/* the area an animal may walk in: inside the fence */
function penBox(f) { return f._box || (f._box = { x0: f.x0 + 10, x1: f.x1 - 10, y0: f.y0 + 8, y1: f.y1 - 8 }); }
/* the water trough sits on the top edge of cow, sheep and horse pens (same spot as paintPen) */
function troughRect(f) {
  if (f._tr !== undefined) return f._tr;
  const an = f.c.animal;
  if (an !== 'cow' && an !== 'sheep' && an !== 'horse') return (f._tr = null);
  const tx = f.ent === 'e' ? f.x0 + 10 : f.x1 - 50, ty = f.y0 - 4;
  return (f._tr = { x0: tx - 4, y0: ty - 2, x1: tx + 44, y1: ty + 14 });
}
/* a few lush spots per pasture where the herd likes to graze; fixed per pen */
function grazePatches(f) {
  if (f._gp) return f._gp;
  const b = penBox(f), out = [];
  for (let i = 0; i < 3; i++) out.push({ x: lerp(b.x0 + 30, b.x1 - 30, hash2(f.ch, i, 31)), y: lerp(b.y0 + 30, b.y1 - 20, hash2(f.ch, i, 47)) });
  return (f._gp = out);
}
const pondR = f => f._pr || (f._pr = { rx: (f.x1 - f.x0) / 2 - 20, ry: (f.y1 - f.y0) / 2 - 18 });
function clampPond(f, a) {
  const r = pondR(f), dx = (a.x - f.cx) / r.rx, dy = (a.y - f.cy) / r.ry, d = Math.hypot(dx, dy);
  if (d > 1) { a.x = f.cx + dx / d * r.rx; a.y = f.cy + dy / d * r.ry; }
}

function animalInit(tl, kind) {
  const h = Math.random() * TAU;
  tl.an = { x: tl.hx, y: tl.hy, h, s: 0, vx: 0, vy: 0, face: Math.cos(h) >= 0 ? 1 : -1, st: 'idle', t: Math.random() * 2,
    tx: tl.hx, ty: tl.hy, gz: 0, lie: 0, mud: 0, toss: 0, look: 0, lookT: 0, scr: 0, wn: 0, wk: Math.random() * TAU, moving: false, kind };
  return tl.an;
}

function pickState(sp) {
  let r = Math.random();
  for (const k in sp.st) { r -= sp.st[k]; if (r <= 0) return k; }
  return 'idle';
}
/* where the next walk goes: depends on the species and on what the animal is about to do */
function pickTarget(f, a, sp, herd) {
  const b = penBox(f);
  if (a.st === 'wallow') { const m = mudPools(f), p = m[Math.floor(Math.random() * m.length)]; a.tx = p.x + aRand(-p.rx, p.rx) * 0.4; a.ty = p.y + aRand(-p.ry, p.ry) * 0.4; return; }
  let cx = a.x, cy = a.y, r = sp.reach;
  if (a.kind === 'cow' || a.kind === 'sheep') {   /* herds drift between grazing patches, staying near each other */
    const gp = grazePatches(f), p = gp[Math.floor(Math.random() * gp.length)];
    cx = herd.n > 1 ? lerp(p.x, herd.x, 0.5) : p.x; cy = herd.n > 1 ? lerp(p.y, herd.y, 0.5) : p.y; r = 40;
  } else if (a.st === 'trot') r = sp.reach * 1.4;
  for (let k = 0; k < 4; k++) {   /* horses that trot want somewhere well away from where they stand */
    const ang = Math.random() * TAU, d = Math.sqrt(Math.random()) * r;
    a.tx = clamp(cx + Math.cos(ang) * d, b.x0 + 6, b.x1 - 6); a.ty = clamp(cy + Math.sin(ang) * d * 0.8, b.y0 + 6, b.y1 - 6);
    if (a.st !== 'trot' || Math.hypot(a.tx - a.x, a.ty - a.y) > 100) break;
  }
}

function updateAnimals(dt) {
  animalFx = 6;
  for (const f of W.fields) {
    const kind = f.c.animal;
    if (!kind || !S.ch[f.ch].unlocked) continue;
    const sp = SPECIES[kind], live = f._live || (f._live = []);
    live.length = 0;
    for (const t of f.tiles) if (t.active) live.push(t);
    if (!live.length) continue;
    const herd = f._herd || (f._herd = { x: 0, y: 0, n: 0 });   /* the herd's centre, for cohesion */
    herd.x = 0; herd.y = 0; herd.n = live.length;
    for (const t of live) { const a = t.an || animalInit(t, kind); herd.x += a.x; herd.y += a.y; }
    herd.x /= herd.n; herd.y /= herd.n;
    if (kind === 'fish') for (const t of live) stepFish(f, t, sp, live, dt);
    else { const box = penBox(f), tr = troughRect(f); for (const t of live) stepAnimal(f, t, sp, box, tr, live, herd, dt); }
  }
}

function stepAnimal(f, tl, sp, box, tr, live, herd, dt) {
  const a = tl.an;
  a.t -= dt;
  if (a.t <= 0) {   /* the next thing to do */
    a.st = pickState(sp); a.t = aRand(sp.dur[a.st][0], sp.dur[a.st][1]);
    if (a.st === 'walk' || a.st === 'trot' || a.st === 'wallow') pickTarget(f, a, sp, herd);
    else { a.tx = a.x; a.ty = a.y; }
  }
  const st = a.st, kind = a.kind;
  /* --- where it wants to go, and how fast --- */
  let dx = 0, dy = 0, want = 0;
  if (st === 'walk' || st === 'trot' || (st === 'wallow' && a.lie < 0.5)) {
    const ex = a.tx - a.x, ey = a.ty - a.y, d = Math.hypot(ex, ey);
    if (d > 4) { dx = ex / d; dy = ey / d; want = (st === 'trot' ? sp.fast : sp.sp) * Math.min(1, d / 30 + 0.25); }   /* slows down on arrival */
    else if (st !== 'wallow') { a.st = 'graze'; a.t = aRand(sp.dur.graze[0], sp.dur.graze[1]); }
  } else if (st === 'graze' && (kind === 'cow' || kind === 'sheep' || kind === 'horse')) { dx = Math.cos(a.h); dy = Math.sin(a.h); want = sp.sp * 0.12; }   /* crops grass and creeps forward */
  /* personal space: a push away from close neighbours, stronger the closer they are */
  for (const o of live) {
    if (o === tl) continue;
    const ox = a.x - o.x, oy = a.y - o.y, d2 = ox * ox + oy * oy, r = sp.space;
    if (d2 < r * r && d2 > 1e-4) { const d = Math.sqrt(d2), k = (r - d) / r; dx += ox / d * k * 1.6; dy += oy / d * k * 1.6; if (want < sp.sp * 0.5) want = Math.max(want, sp.sp * 0.5 * k); }
  }
  /* herd cohesion: cows and sheep drift back toward the herd when they stray */
  if (sp.coh && herd.n > 2) {
    const hx = herd.x - a.x, hy = herd.y - a.y, d = Math.hypot(hx, hy), far = 50 + herd.n * 4;
    if (d > far) { dx += hx / d * sp.coh * Math.min(1, (d - far) / 60); dy += hy / d * sp.coh * Math.min(1, (d - far) / 60); if (want < sp.sp * 0.6 && st !== 'rest') want = sp.sp * 0.6; }
  }
  /* the fence: steer away before reaching it */
  const m = 18;
  if (a.x < box.x0 + m) dx += (box.x0 + m - a.x) / m * 1.5;
  if (a.x > box.x1 - m) dx -= (a.x - box.x1 + m) / m * 1.5;
  if (a.y < box.y0 + m) dy += (box.y0 + m - a.y) / m * 1.5;
  if (a.y > box.y1 - m) dy -= (a.y - box.y1 + m) / m * 1.5;
  /* the trough: steer round it */
  if (tr) {
    const cx = clamp(a.x, tr.x0, tr.x1), cy = clamp(a.y, tr.y0, tr.y1), ox = a.x - cx, oy = a.y - cy, d = Math.hypot(ox, oy), r = sp.rad + 14;
    if (d < r && d > 1e-3) { dx += ox / d * (r - d) / r * 2; dy += oy / d * (r - d) / r * 2; }
  }
  /* --- turn toward the wish, only so fast; big turns are made almost on the spot --- */
  const wl = Math.hypot(dx, dy);
  if (wl > 0.05 && want > 0.5) {
    const err = angDiff(Math.atan2(dy, dx), a.h), mx = sp.turn * dt;
    a.h += clamp(err, -mx, mx);
    want *= Math.max(0.25, Math.cos(Math.min(Math.abs(err), Math.PI / 2)));
  } else want = 0;
  if (a.lie > 0.3) want = 0;   /* gets up before walking */
  /* mud slows everything; pigs love it and get muddy */
  let inMud = false;
  if (kind === 'pig') { for (const p of mudPools(f)) if (inEll(a.x, a.y, p, 0)) { inMud = true; break; } }
  if (inMud) want *= 0.5;
  /* hens move in quick hops: their speed pulses with each step */
  if (kind === 'hen' && want > 0) want *= 0.45 + 1.1 * Math.max(0, Math.sin(a.wk * 1.3));
  a.s += clamp((want - a.s) * Math.min(1, dt * sp.acc), -sp.amax * dt, sp.amax * dt);   /* body mass: no sudden jumps in speed */
  a.vx = Math.cos(a.h) * a.s; a.vy = Math.sin(a.h) * a.s;
  a.x += a.vx * dt; a.y += a.vy * dt;
  /* --- hard limits: no overlap, never through the trough or the fence --- */
  const minD = sp.space * 0.5;
  for (const o of live) {
    if (o === tl) continue;
    const ox = a.x - o.x, oy = a.y - o.y, d = Math.hypot(ox, oy);
    if (d < minD && d > 1e-3) {
      const k = (minD - d) / 2 / d, oa = o.an;
      a.x += ox * k; a.y += oy * k; oa.x -= ox * k; oa.y -= oy * k;
      oa.x = clamp(oa.x, box.x0, box.x1); oa.y = clamp(oa.y, box.y0, box.y1); o.x = oa.x; o.y = oa.y;
    }
  }
  if (tr) collideCircle(a, 9, [tr]);
  a.x = clamp(a.x, box.x0, box.x1); a.y = clamp(a.y, box.y0, box.y1);
  /* --- body language --- */
  a.moving = a.s > 2.5;
  const c = Math.cos(a.h);
  if (Math.abs(c) > 0.25 && (a.moving || a.s > 0.5)) a.face = c > 0 ? 1 : -1;   /* no flicker when walking up or down */
  a.wk += dt * (2.5 + a.s * (kind === 'horse' ? 0.22 : 0.35));
  const down = st === 'graze' || (st === 'wallow' && inMud) ? 1 : 0;
  a.gz += (down - a.gz) * Math.min(1, dt * 2.5);
  const lie = st === 'rest' || (st === 'wallow' && inMud) ? 1 : 0;
  a.lie += (lie - a.lie) * Math.min(1, dt * 1.6);
  if (st === 'idle') { a.lookT -= dt; if (a.lookT <= 0) { a.lookT = aRand(0.8, 2.2); a.look = aRand(-1, 1); } } else a.look *= Math.max(0, 1 - dt * 3);
  if (kind === 'horse') { if (st === 'idle' && a.toss <= 0 && Math.random() < dt * 0.25) a.toss = 1; a.toss = Math.max(0, a.toss - dt * 1.6); }
  if (kind === 'hen') {   /* scratch the straw now and then while pecking */
    if (st === 'graze' && a.scr <= 0 && Math.random() < dt * 0.4) a.scr = 1;
    if (a.scr > 0) { a.scr = Math.max(0, a.scr - dt * 1.8); if (a.scr > 0.9 && animalFx > 0 && Math.random() < 0.3) { animalFx--; part(a.x - a.face * 6, a.y + 5, { vx: -a.face * rnd(20, 50), vy: rnd(-50, -20), g: 260, life: 0.4, size: 1.4, color: '#c99a4a', gy: a.y + 7, bn: 0.3 }); } }
  }
  if (kind === 'pig') {
    if (inMud) { a.mud = Math.min(1, a.mud + dt * 0.5); if (animalFx > 0 && Math.random() < dt * (a.lie > 0.5 ? 0.9 : 1.8)) { animalFx--; fxRipple(a.x, a.y + 3, true, a.lie > 0.5); } }
    else a.mud = Math.max(0, a.mud - dt * 0.015);   /* dries off slowly */
    if (st === 'graze' && animalFx > 0 && Math.random() < dt * 0.5) { animalFx--; part(a.x + a.face * 15, a.y + 3, { vx: a.face * rnd(5, 30), vy: rnd(-40, -15), g: 240, life: 0.4, size: 1.6, color: '#7a5a3a', gy: a.y + 5, bn: 0.2 }); }
  }
  tl.x = a.x; tl.y = a.y;
}

/* fish: always swimming; the heading wanders smoothly, the pond edge bends the path back inside */
function stepFish(f, tl, sp, live, dt) {
  const a = tl.an, r = pondR(f);
  a.wn = clamp(a.wn + (Math.random() - 0.5) * dt * 4, -0.9, 0.9);   /* a slowly changing wish to curve */
  let turn = a.wn;
  /* look ahead: if the path would leave the pond, bend toward the middle */
  const lx = a.x + Math.cos(a.h) * 34, ly = a.y + Math.sin(a.h) * 34, q = Math.hypot((lx - f.cx) / r.rx, (ly - f.cy) / r.ry);
  if (q > 0.82) { const err = angDiff(Math.atan2(f.cy - a.y, f.cx - a.x), a.h); turn = Math.sign(err) * Math.min(1, (q - 0.82) * 4 + 0.5); }
  /* keep a little space from the other fish */
  for (const o of live) {
    if (o === tl) continue;
    const ox = a.x - o.x, oy = a.y - o.y, d2 = ox * ox + oy * oy;
    if (d2 < sp.space * sp.space && d2 > 1e-4) turn += angDiff(Math.atan2(oy, ox), a.h) > 0 ? 0.4 : -0.4;
  }
  a.h += clamp(turn, -1, 1) * sp.turn * dt;
  /* strokes and glides: speed swells and fades */
  a.t -= dt;
  if (a.t <= 0) { a.t = aRand(1, 3); a.st = Math.random() < 0.25 ? 'dart' : 'swim'; }
  const want = a.st === 'dart' ? sp.fast : sp.sp * (0.45 + 0.55 * Math.max(0, Math.sin(a.wk * 0.5)));
  a.s += clamp((want - a.s) * Math.min(1, dt * sp.acc), -sp.amax * dt, sp.amax * dt);
  a.vx = Math.cos(a.h) * a.s; a.vy = Math.sin(a.h) * a.s;
  a.x += a.vx * dt; a.y += a.vy * dt;
  const minD = sp.space * 0.5;   /* never on top of each other */
  for (const o of live) {
    if (o === tl) continue;
    const ox = a.x - o.x, oy = a.y - o.y, d = Math.hypot(ox, oy);
    if (d < minD && d > 1e-3) { const k = (minD - d) / 2 / d, oa = o.an; a.x += ox * k; a.y += oy * k; oa.x -= ox * k; oa.y -= oy * k; clampPond(f, oa); o.x = oa.x; o.y = oa.y; }
    else if (d <= 1e-3) { a.x += minD * 0.5; }
  }
  clampPond(f, a);
  a.wk += dt * (3 + a.s * 0.2); a.moving = true;
  a.face = Math.cos(a.h) >= 0 ? 1 : -1;
  if (animalFx > 0 && a.st === 'dart' && Math.random() < dt * 0.8) { animalFx--; fxRipple(a.x, a.y - 4, false, false); }
  tl.x = a.x; tl.y = a.y;
}

/* >>> 07_babies.js */
/* ===== 07 babies: chicks, calves, lambs, piglets and foals =====
   Now and then a baby is born in an open animal pen (one at a time in each; fish keep to themselves). It trots after its
   mother and every minute or so wants something: milk, a brush or a cuddle. The player stands by it for a second to give it.
   After BABY_CARES of them it is grown: coins, and the pen works 2 % faster for good, for up to BABY_MAX raised there.
   Nothing bad happens to one that has to wait: it just stays small. Workers never look after babies.
   S.baby: { ch: { n: name, c: cares, w: seconds until it wants something } }, S.raised: { ch: count }. Kept on a new farm. */
const BABY_CARES = 4, BABY_MAX = 10, BABY_BONUS = 0.02, BABY_NEAR = 48, BABY_TIME = 1;
const BABY_NAMES = [L('Пушок'), L('Кнопка'), L('Ириска'), L('Орешек'), L('Плюша'), L('Зефирка'), L('Пончик'), L('Карамелька'), L('Веснушка'), L('Топтыжка'), L('Крошка'), L('Булочка'), L('Клёпа'), L('Соня'), L('Черничка'), L('Персик')];
const BABY_WANT = ['milk', 'brush', 'hug', 'milk'];
const BABY = { t: 60, live: {} };   /* live: where each baby is; only the care it got is saved */
const babyPen = i => CHAINS[i].animal && CHAINS[i].animal !== 'fish' && S.ch[i].unlocked;
const raised = ch => (S && S.raised && S.raised[ch]) | 0;
const herdMult = ch => 1 + BABY_BONUS * Math.min(BABY_MAX, raised(ch));
const babyName = b => BABY_NAMES[(b.n | 0) % BABY_NAMES.length];
const babyWants = b => !!b && b.w <= 0;
function babyReset() { BABY.t = 60; BABY.live = {}; }
function babyLive(ch) {
  let a = BABY.live[ch];
  if (!a) { const f = W.fields[ch]; a = BABY.live[ch] = { x: f.cx, y: f.cy, vx: 0, vy: 0, face: 1, wk: 0, ox: 20, oy: 14, t: 0, k: 0, hop: 0, joy: 0, wait: 0, mom: null }; const m = f.tiles.find(t => t.active); if (m) { a.x = m.x + 18; a.y = m.y + 10; } }
  return a;
}
function babyBorn(ch) {
  if (ch === undefined) {
    const c = []; for (let i = 0; i < CHAINS.length; i++) if (babyPen(i) && !S.baby[i]) c.push(i);
    if (!c.length) return false;
    c.sort((a, b) => raised(a) - raised(b)); ch = Math.random() < 0.6 ? c[0] : c[rndi(0, c.length - 1)];   /* pens with few raised ones come first */
  }
  const b = S.baby[ch] = { n: rndi(0, BABY_NAMES.length - 1), c: 0, w: 6 };
  delete BABY.live[ch]; const a = babyLive(ch); a.joy = 2;
  fxPoof(a.x, a.y, 8); babyHearts(a, 5); Sfx.play('goal');
  toast('🍼 ' + CHAINS[ch].name + ': ' + L('родился малыш ') + babyName(b) + '!', 'bonus');
  return true;
}
function babyHearts(a, n) { for (let i = 0; i < n; i++) part(a.x + rnd(-12, 12), a.y - 22, { vx: rnd(-14, 14), vy: rnd(-52, -26), life: rnd(0.7, 1.2), size: rnd(4, 6.5), color: '#ff5b7a', kind: 'heart' }); }
function babyCare(ch) {
  const b = S.baby[ch], a = babyLive(ch); if (!b) return;
  b.c++; b.w = rnd(50, 80); a.k = 0; a.joy = 3; a.hop = 1; a.wait = 0;
  babyHearts(a, 7); Sfx.play('pop'); buzz('ok'); addXP(4, true); rushAdd(0.06);
  if (b.c < BABY_CARES) { ftext(a.x, a.y - 46, babyName(b) + ' ' + '♥'.repeat(b.c) + '♡'.repeat(BABY_CARES - b.c), { color: '#ffd0dc', size: 16, life: 1.5 }); return; }
  /* grown up */
  delete S.baby[ch]; delete BABY.live[ch];
  S.raised[ch] = raised(ch) + 1; lifeAdd('baby', 1);
  const v = Math.round(Math.max(60 + 20 * (S.lv || 1), inc.rate * 30));
  giftMoney(v); coinsToHud(9, a.x, a.y - 20); fxConfetti(a.x, a.y - 30, 36); Sfx.play('unlock');
  banner(babyName(b) + ' ' + L('вырастает!'), '+$' + fmt(v) + (raised(ch) <= BABY_MAX ? ' · ' + CHAINS[ch].name + ' +2% ' + L('навсегда') : ''), '');
  saveGame();
}
function updateBabies(dt) {
  if (MINI.open || !S.baby) return;
  let any = false;
  for (let ch = 0; ch < CHAINS.length; ch++) {
    if (!babyPen(ch)) continue;
    any = true;
    const b = S.baby[ch]; if (b) stepBaby(ch, b, dt);
  }
  if (!any) return;
  BABY.t -= dt;
  if (BABY.t <= 0) BABY.t = babyBorn() ? rnd(150, 240) : 30;
}
function stepBaby(ch, b, dt) {
  const f = W.fields[ch], a = babyLive(ch), box = penBox(f), dp = Math.hypot(P.x - a.x, P.y - a.y);
  a.hop = Math.max(0, a.hop - dt * 1.6); a.joy = Math.max(0, a.joy - dt);
  if (b.w > 0) { b.w -= dt; if (b.w <= 0) { b.w = 0; a.wait = 0; } }
  const want = babyWants(b);
  if (want) {
    a.wait += dt;
    if (dp < BABY_NEAR) { a.k += dt / BABY_TIME; if (a.k >= 1) { babyCare(ch); return; } } else a.k = Math.max(0, a.k - dt);
  }
  /* where to: the player who brings something, or a spot beside its mother */
  let tx, ty, sp = 34, stop = 6;
  if (want && dp < 170) { const sd = P.x + 34 > box.x1 - 8 ? -1 : P.x - 34 < box.x0 + 8 ? 1 : a.x >= P.x ? 1 : -1; tx = P.x + sd * 32; ty = P.y + 5; sp = 74; stop = 5; }   /* beside the player, never hidden behind him */
  else {
    if (!a.mom || !a.mom.active) a.mom = f.tiles.find(t => t.active) || null;
    a.t -= dt; if (a.t <= 0) { a.t = rnd(1.5, 5); a.ox = rnd(-34, 34); a.oy = rnd(8, 24); if (Math.random() < 0.3) a.hop = 1; }
    tx = (a.mom ? a.mom.x : f.cx) + a.ox; ty = (a.mom ? a.mom.y : f.cy) + a.oy;
    if (Math.hypot(tx - a.x, ty - a.y) > 70) sp = 58;
  }
  tx = clamp(tx, box.x0 + 8, box.x1 - 8); ty = clamp(ty, box.y0 + 22, box.y1 - 2);   /* clear of the fence and the trough */
  const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy), v = d > stop ? sp * Math.min(1, d / 24) : 0, q = Math.min(1, dt * 6);
  a.vx += ((d > 0.1 ? dx / d * v : 0) - a.vx) * q; a.vy += ((d > 0.1 ? dy / d * v : 0) - a.vy) * q;
  a.x = clamp(a.x + a.vx * dt, box.x0 + 4, box.x1 - 4); a.y = clamp(a.y + a.vy * dt, box.y0 + 18, box.y1);
  const s = Math.hypot(a.vx, a.vy); a.moving = s > 5; a.wk += dt * s * 0.32;
  if (Math.abs(a.vx) > 4) a.face = a.vx > 0 ? 1 : -1; else if (want && dp < 90) a.face = P.x > a.x ? 1 : -1;
}
/* the arrow: only for one that has just started to want something, and not across the whole map */
function babyTarget() {
  if (!S.baby) return null;
  let best = null, bd = 800;
  for (const k in S.baby) { if (!babyPen(k) || !babyWants(S.baby[k])) continue; const a = babyLive(k); if (a.wait > 30) continue; const d = Math.hypot(a.x - P.x, a.y - P.y); if (d < bd) { bd = d; best = a; } }
  return best;
}
function babyTap(wx, wy) {
  for (const k in S.baby || {}) { if (!babyPen(k)) continue; const a = babyLive(k); if (Math.hypot(wx - a.x, wy - a.y + 10) < 24) { a.hop = 1; a.joy = 2; babyHearts(a, 2); Sfx.play('pop'); ftext(a.x, a.y - 44, babyName(S.baby[k]), { color: '#ffd0dc', size: 16, life: 1.2 }); return true; } }
  return false;
}

/* ---------- drawing ---------- */
const BABY_LOOK = {
  hen:   { b: '#ffd84a', d: '#f0b51e', leg: '#f08a24', chick: true },
  cow:   { b: '#fdfaf4', d: '#4a3a34', leg: '#e9e0d6', nose: '#f6b7b0', spots: true, ear: '#4a3a34' },
  sheep: { b: '#fffdf6', d: '#e8e2d2', leg: '#5a4a44', head: '#6b5850', ear: '#5a4a44', wool: true },
  pig:   { b: '#ffc0cb', d: '#ee98a8', leg: '#ee98a8', nose: '#f28ba0', ear: '#ee98a8', curl: true },
  horse: { b: '#c98a52', d: '#7a4a26', leg: '#a86f3e', nose: '#e8c39c', ear: '#a86f3e', mane: true, tall: 4 },
};
function drawBaby(c, kind, a, b, t) {
  const L0 = BABY_LOOK[kind], z = (0.64 + 0.07 * b.c), hop = Math.sin(a.hop * Math.PI) * 9, sw = a.moving ? Math.sin(a.wk * 2.2) * 2.6 : 0, up = L0.tall || 0;
  ell(c, a.x, a.y + 1, 11 * z, 3.6 * z, 'rgba(18,48,14,.2)');
  c.save(); c.translate(a.x, a.y - hop - (a.moving ? Math.abs(Math.sin(a.wk * 2.2)) * 1.6 : 0)); c.scale(a.face * z, z); c.lineCap = 'round';
  const eye = (x, y) => { if (a.joy > 0) { c.strokeStyle = '#2b1b0e'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y + 0.6, 2, Math.PI, 0); c.stroke(); } else { circ(c, x, y, 2.1, '#2b1b0e'); circ(c, x + 0.7, y - 0.8, 0.8, '#fff'); } };
  if (L0.chick) {
    c.strokeStyle = L0.leg; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-3, -4); c.lineTo(-3 + sw, 0); c.moveTo(3, -4); c.lineTo(3 - sw, 0); c.stroke();
    ell(c, -1, -9, 10, 8, L0.b); circ(c, 5, -17, 7, L0.b);
    const fl = a.joy > 0 || a.hop > 0 ? Math.sin(t * 26) * 4 : 0; ell(c, -4, -10 - Math.abs(fl) * 0.4, 5.4, 3.6 + fl * 0.4, L0.d);
    c.strokeStyle = L0.d; c.lineWidth = 1.6; c.beginPath(); c.moveTo(4, -23); c.lineTo(2, -27); c.moveTo(5, -23.5); c.lineTo(6, -27.5); c.stroke();
    c.fillStyle = '#f08a24'; c.beginPath(); c.moveTo(11, -18.5); c.lineTo(16, -16.4); c.lineTo(11, -14.4); c.closePath(); c.fill();
    circ(c, 4.5, -13.8, 1.7, 'rgba(255,120,90,.55)'); eye(7.6, -18.4);
  } else {
    c.strokeStyle = L0.leg; c.lineWidth = 3.6; c.beginPath();
    for (const [x, s] of [[-7, 1], [-3.5, -1], [4, 1], [7, -1]]) { c.moveTo(x, -8 - up); c.lineTo(x + sw * s, -1); } c.stroke();
    const wag = Math.sin(t * (a.joy > 0 ? 20 : 5)) * 2;
    c.strokeStyle = L0.d; c.lineWidth = L0.mane ? 4 : 2.2; c.beginPath(); if (L0.curl) c.arc(-12.5, -14 + wag * 0.3, 2.6, 0, 5); else { c.moveTo(-10, -13 - up); c.quadraticCurveTo(-15, -12 - up, -14 + wag, -5 - up); } c.stroke();
    ell(c, -1, -11 - up, 11, 7, L0.b);
    if (L0.wool) for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; circ(c, -1 + Math.cos(q) * 8.6, -11.5 + Math.sin(q) * 5, 4, i % 2 ? L0.b : '#f6f0e2'); }
    if (L0.spots) { ell(c, -5, -13, 4, 3, L0.d); ell(c, 2.5, -8.6, 2.8, 2, L0.d); }
    const hx = 10, hy = -21 - up, hc = L0.head || L0.b;
    if (L0.mane) { c.strokeStyle = L0.b; c.lineWidth = 7; c.beginPath(); c.moveTo(6, -13 - up); c.lineTo(9, -20 - up); c.stroke(); }
    c.fillStyle = L0.ear; c.beginPath(); c.ellipse(hx - 6.5, hy - 3 - (L0.mane ? 4 : 0), L0.mane ? 2.4 : 4.6, L0.mane ? 4.6 : 2.6, L0.mane ? -0.3 : 0.5, 0, TAU); c.fill();
    circ(c, hx, hy, 8, hc);
    if (L0.spots) ell(c, hx - 2.4, hy - 3.6, 4.2, 3.6, L0.d);
    if (L0.wool) { circ(c, hx - 2, hy - 7, 4, L0.b); circ(c, hx + 2.6, hy - 7.4, 3.4, L0.b); }
    if (L0.mane) { c.strokeStyle = L0.d; c.lineWidth = 3.4; c.beginPath(); c.moveTo(hx + 1, hy - 8); c.quadraticCurveTo(hx - 8, hy - 5, hx - 7, hy + 6); c.stroke(); }
    if (L0.nose) { ell(c, hx + 5.4, hy + 2.6, 4.6, 3.6, L0.nose); circ(c, hx + 4.6, hy + 2.4, 0.8, 'rgba(90,40,40,.7)'); circ(c, hx + 7.2, hy + 2.4, 0.8, 'rgba(90,40,40,.7)'); } else ell(c, hx + 6, hy + 2, 2.4, 1.7, '#3a2c28');
    if (L0.head) { circ(c, hx + 2.6, hy - 1.4, 3, '#fff'); eye(hx + 3, hy - 1.4); } else eye(hx + 2.6, hy - 1.6);
    circ(c, hx - 0.6, hy + 3.4, 1.7, 'rgba(255,110,120,.4)');
  }
  c.restore();
  if (babyWants(b)) drawBabyWish(c, a, b, t, 28 + up);
}
function drawBabyWish(c, a, b, t, h) {
  const x = a.x + 2, y = a.y - h - 22 + Math.sin(t * 4) * 2, w = BABY_WANT[b.c % BABY_WANT.length];
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x - 5, y + 12); c.lineTo(x, y + 20); c.lineTo(x + 5, y + 12); c.fill(); circ(c, x, y, 14.5, '#fff'); c.strokeStyle = '#ff8fa8'; c.lineWidth = 2.2; c.stroke();
  if (a.k > 0) { c.strokeStyle = '#ff4f78'; c.lineWidth = 4.4; c.beginPath(); c.arc(x, y, 14.5, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, a.k)); c.stroke(); }
  if (w === 'milk') { rr(c, x - 4.6, y - 3.6, 9.2, 12.6, 3); c.fillStyle = '#d9efff'; c.fill(); rr(c, x - 4.6, y + 1, 9.2, 8, 3); c.fillStyle = '#ffffff'; c.fill(); c.strokeStyle = '#6fa8d6'; c.lineWidth = 1.3; rr(c, x - 4.6, y - 3.6, 9.2, 12.6, 3); c.stroke(); c.fillStyle = '#ffb35c'; rr(c, x - 3.6, y - 6.6, 7.2, 3.4, 1); c.fill(); circ(c, x, y - 8, 2, '#ff8f6b'); }
  else if (w === 'brush') { rr(c, x - 8, y - 5, 16, 5.4, 2.4); c.fillStyle = '#b8743a'; c.fill(); c.strokeStyle = '#f0c24a'; c.lineWidth = 1.7; c.beginPath(); for (let i = -3; i <= 3; i++) { c.moveTo(x + i * 2.2, y + 1); c.lineTo(x + i * 2.2, y + 6.5); } c.stroke(); }
  else { c.fillStyle = '#ff4f78'; c.beginPath(); c.moveTo(x, y + 8); c.bezierCurveTo(x - 14, y - 1, x - 6, y - 11, x, y - 4); c.bezierCurveTo(x + 6, y - 11, x + 14, y - 1, x, y + 8); c.fill(); }
}
/* above the pen: how many were raised here */
function drawHerdSigns(c) {
  for (let i = 0; i < CHAINS.length; i++) {
    if (!raised(i) || !babyPen(i)) continue;
    const f = W.fields[i], x = f.cx + 68, y = f.y0 - 22; if (!inView(x, y, 60)) continue;
    rr(c, x - 25, y - 8, 50, 16, 8); c.fillStyle = 'rgba(20,32,24,.72)'; c.fill();
    c.fillStyle = '#ff6f8e'; c.beginPath(); c.moveTo(x - 15, y + 5); c.bezierCurveTo(x - 24, y - 1, x - 19, y - 7, x - 15, y - 2.6); c.bezierCurveTo(x - 11, y - 7, x - 6, y - 1, x - 15, y + 5); c.fill();
    txt(c, Math.min(BABY_MAX, raised(i)) + '/' + BABY_MAX, x + 7, y + 0.5, 10.5, '#fff', null);
  }
}

/* >>> 07_dog.js */
/* ===== 07 dog: the farm dog =====
   A puppy moves in a few minutes after the mill is built. He trots after the player, sits down when nothing happens, and earns his keep:
   he runs at crows and foxes and holds them up (chasing them off stays the player's job), and every few minutes he smells
   something buried and leads the way. Dig it up for coins, or for a golden find that is still missing from the book.
   A tap pets him. Nothing here is saved except S.dogMet and the lifetime counters. */
const DOG = { on: false, isDog: true, x: 0, y: 0, vx: 0, vy: 0, face: 1, walk: 0, st: 'sit', still: 0, bark: 0, happy: 0, petCd: 0, rt: null };
const TREAS = { on: false, x: 0, y: 0, left: 0, dig: 0, t: 90 };
const DIG_TIME = 1, TREAS_LIFE = 75, DOG_HOLD = 9;
const dogHome = () => (S.ch[0].procs[0].built && played(275)) || S.prestiges > 0 || S.dogMet;
function dogReset() { DOG.on = false; DOG.rt = null; DOG.bark = DOG.happy = DOG.petCd = 0; TREAS.on = false; TREAS.t = 90; TREAS.dig = 0; }
function dogArrive() {
  Object.assign(DOG, { on: true, x: P.x - 60, y: P.y + 14, vx: 0, vy: 0, st: 'sit', still: 0, rt: null });
  collideCircle(DOG, 9, OBST);
  if (S.dogMet) return;
  S.dogMet = 1; DOG.happy = 3; fxPoof(DOG.x, DOG.y, 8); Sfx.play('bark');
  setTimeout(() => { if (running) { toast('🐶 ' + L('На ферме новый друг: пёс Бублик! Погладь его'), 'bonus'); } }, 2600);
}
function dogPet() {
  DOG.happy = 2.5; Sfx.play('bark'); buzz('ok');
  for (let i = 0; i < 4; i++) part(DOG.x + rnd(-12, 12), DOG.y - 26, { vx: rnd(-10, 10), vy: rnd(-46, -24), life: rnd(0.7, 1.1), size: rnd(4, 6), color: '#ff5b7a', kind: 'heart' });
  if (DOG.petCd <= 0) { DOG.petCd = 60; rushAdd(0.1); lifeAdd('pet', 1); }
}
/* where to bury it: any free patch of meadow a short run away */
function treasSpawn() {
  for (let n = 0; n < 40; n++) {
    const d = W.decor[rndi(0, W.decor.length - 1)]; if (!d) return false;
    const r = Math.hypot(d.x - P.x, d.y - P.y);
    if (r < 220 || r > 640 || Math.abs(d.x) > WORLD.x1 - 60 || Math.abs(d.y) > WORLD.y1 - 60) continue;
    if (nearPads(d.x, d.y) || insideRects(d.x, d.y, OBST, 30)) continue;
    Object.assign(TREAS, { on: true, x: d.x, y: d.y, left: TREAS_LIFE, dig: 0 });
    toast('🐾 ' + L('Бублик учуял клад! Беги за ним и копай'), 'bonus'); Sfx.play('bark'); DOG.bark = 1.2;
    return true;
  }
  return false;
}
function treasTake() {
  TREAS.on = false; TREAS.t = rnd(150, 230) * (hasDeco('kennel') ? 0.7 : 1);
  lifeAdd('dig', 1); rushAdd(0.2); DOG.happy = 3; Sfx.play('unlock'); buzz('ok'); FX.shake = 4;
  for (let i = 0; i < 14; i++) part(TREAS.x, TREAS.y, { vx: rnd(-90, 90), vy: rnd(-190, -70), g: 480, life: rnd(0.6, 1), size: rnd(2, 4.5), color: i % 3 ? '#8a5a2b' : '#ffd23f', gy: TREAS.y + rnd(0, 10), bn: 0.35 });
  const miss = ALB_ITEMS.filter(t => {
    if (albHas(t)) return false;
    const k = ITEM_CHAIN[t], c = S.ch[k.ch]; return c.unlocked && (k.st === 0 || c.procs[k.st - 1].built);
  });
  if (miss.length && Math.random() < 0.35) { goldFind(miss[rndi(0, miss.length - 1)]); return; }
  const v = Math.round(Math.max(60 + 25 * (S.lv || 1), inc.rate * 30));
  giftMoney(v); coinsToHud(9, TREAS.x, TREAS.y - 10);
  ftext(TREAS.x, TREAS.y - 40, '+$' + fmt(v), { color: '#ffe066', size: 22, life: 1.6 });
  toast('💰 ' + L('Клад! ') + '+$' + fmt(v), 'bonus');
}
function updateTreasure(dt) {
  if (!TREAS.on) {
    if (!known(1)) return;
    TREAS.t -= dt;
    if (TREAS.t <= 0 && paceAsk('dig')) TREAS.t = treasSpawn() ? 0 : 10;
    return;
  }
  TREAS.left -= dt;
  if (TREAS.left <= 0) { TREAS.on = false; TREAS.t = rnd(120, 180); return; }
  if (Math.hypot(P.x - TREAS.x, P.y - TREAS.y) < 40) {
    TREAS.dig += dt;
    if (Math.random() < dt * 22) part(TREAS.x + rnd(-8, 8), TREAS.y, { vx: rnd(-60, 60), vy: rnd(-130, -50), g: 420, life: 0.6, size: rnd(2, 4), color: '#8a5a2b', gy: TREAS.y + 5, bn: 0.3 });
    if (TREAS.dig >= DIG_TIME) treasTake();
  } else TREAS.dig = Math.max(0, TREAS.dig - dt);
}
function updateDog(dt) {
  if (!dogHome()) return;
  if (!DOG.on) dogArrive();
  if (MINI.open) return;
  updateTreasure(dt);
  DOG.bark = Math.max(0, DOG.bark - dt); DOG.happy = Math.max(0, DOG.happy - dt); DOG.petCd = Math.max(0, DOG.petCd - dt);
  const dp = Math.hypot(P.x - DOG.x, P.y - DOG.y);
  if (dp > 1100 && !TREAS.on) { DOG.x = P.x - 50; DOG.y = P.y + 10; collideCircle(DOG, 9, OBST); fxPoof(DOG.x, DOG.y, 6); return; }
  let tx, ty, stop = 10, sp = Math.max(190, pSpeed() * 1.12), job = '';
  const pt = pestTarget();
  if (pt && Math.hypot(pt.x - DOG.x, pt.y - DOG.y) < 700) { tx = pt.x + (DOG.x < pt.x ? -34 : 34); ty = pt.y + 4; job = 'guard'; }
  else if (TREAS.on) { tx = TREAS.x - 26; ty = TREAS.y + 2; job = 'dig'; }
  else { const s = P.face || 1; tx = P.x - s * 44; ty = P.y + 12; stop = DOG.st === 'sit' ? 74 : 16; if (dp < 130) sp = Math.min(sp, 150 + dp); }
  const d = Math.hypot(tx - DOG.x, ty - DOG.y);
  if (d > stop) {
    walkTo(DOG, tx, ty, sp, dt); collideCircle(DOG, 8, OBST);
    DOG.st = 'run'; DOG.still = 0;
  } else {
    DOG.vx = DOG.vy = 0; DOG.still += dt;
    DOG.st = job === 'dig' ? 'dig' : job === 'guard' ? 'guard' : 'sit';
    if (job === 'guard') { DOG.face = pt.x > DOG.x ? 1 : -1; if (DOG.bark <= 0) { DOG.bark = 1.3; Sfx.play('bark'); } }
    else if (job === 'dig') { DOG.face = 1; if (Math.random() < dt * 9) part(DOG.x + 14, DOG.y, { vx: rnd(-90, -30), vy: rnd(-90, -40), g: 420, life: 0.5, size: rnd(1.5, 3), color: '#8a5a2b', gy: DOG.y + 5, bn: 0.3 }); if (DOG.bark <= 0) { DOG.bark = 4; if (dp < 500) Sfx.play('bark'); } }
    else if (dp > 4) DOG.face = P.x > DOG.x ? 1 : -1;
  }
}
/* pests near a barking dog hesitate, for a while: crows peck at half speed, the fox waits up to DOG_HOLD seconds */
const dogNear = (x, y) => DOG.on && DOG.st === 'guard' && Math.hypot(DOG.x - x, DOG.y - y) < 110;

function drawTreasure(c, t) {
  const x = TREAS.x, y = TREAS.y, p = TREAS.dig / DIG_TIME;
  ell(c, x, y + 3, 19, 8, '#6f4520'); ell(c, x, y, 17, 7.5, '#94622f'); ell(c, x - 4, y - 2, 8, 3, '#b07a41');
  c.strokeStyle = '#d9382c'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 7, y - 5); c.lineTo(x + 7, y + 3); c.moveTo(x + 7, y - 5); c.lineTo(x - 7, y + 3); c.stroke();
  star(c, x + 11, y - 12, 5 + Math.sin(t * 5) * 2, t); c.fillStyle = '#fff3b0'; c.fill();
  if (p > 0) { c.strokeStyle = 'rgba(20,32,24,.5)'; c.lineWidth = 6; c.beginPath(); c.arc(x, y - 34, 11, 0, TAU); c.stroke(); c.strokeStyle = '#ffd23f'; c.lineWidth = 4; c.beginPath(); c.arc(x, y - 34, 11, -Math.PI / 2, -Math.PI / 2 + TAU * p); c.stroke(); }
}
function drawDog(c, o, t) {
  const run = o.st === 'run', sit = o.st === 'sit', dig = o.st === 'dig', w = o.walk * 8, up = run ? Math.abs(Math.sin(w)) * 3 : 0;
  const A = '#c98242', B = '#f7e3c4', D = '#8a5226';
  ell(c, o.x, o.y + 1, 14, 4.5, 'rgba(18,48,14,.2)');
  c.save(); c.translate(o.x, o.y - up); c.scale(o.face, 1); c.lineCap = 'round';
  /* tail: wags faster when happy */
  const wag = Math.sin(t * (o.happy > 0 ? 24 : 9)) * (o.happy > 0 ? 6 : 3), bx = sit ? -8 : -10, by = sit ? -5 : -12;
  c.strokeStyle = A; c.lineWidth = 4; c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo(bx - 7, by - 3, bx - 6 + wag * 0.5, by - 11 + Math.abs(wag) * 0.3); c.stroke();
  /* legs */
  c.strokeStyle = B; c.lineWidth = 3.6;
  const l = run ? Math.sin(w) * 5 : dig ? Math.sin(t * 22) * 3 : 0;
  c.beginPath();
  if (sit) { c.moveTo(5, -8); c.lineTo(6, -1); c.moveTo(1, -7); c.lineTo(2, -1); c.moveTo(-6, -2); c.lineTo(-1, -1); }
  else { c.moveTo(-7, -7); c.lineTo(-7 - l, -1); c.moveTo(-4, -7); c.lineTo(-4 + l, -1); c.moveTo(6, -7); c.lineTo(6 + l, -1); c.moveTo(9, -7); c.lineTo(9 - l, -1); }
  c.stroke();
  /* body */
  if (sit) { c.save(); c.translate(-1, -9); c.rotate(-0.75); ell(c, 0, 0, 10.5, 7, A); ell(c, 4, 2, 6, 4, B); c.restore(); }
  else { ell(c, 0, -10, 12, 6.6, A); ell(c, 3, -7.5, 8, 3.4, B); }
  /* head */
  const hx = sit ? 7 : 12, hy = (sit ? -23 : dig ? -10 + Math.sin(t * 11) * 2 : -18) - (o.bark > 0.9 ? 2 : 0);
  c.fillStyle = '#e0413a'; rr(c, hx - 7, hy + 5, 11, 3.4, 1.7); c.fill(); circ(c, hx - 1, hy + 9.4, 1.9, '#ffd23f');
  circ(c, hx, hy, 8, A); ell(c, hx + 5, hy + 2.6, 5.6, 4, B);
  ell(c, hx - 5.5, hy + 0.5, 3.2, 6.6, D);
  circ(c, hx + 9.6, hy + 0.8, 1.9, '#2b1b0e');
  if (o.happy > 0) { c.strokeStyle = '#2b1b0e'; c.lineWidth = 1.4; c.beginPath(); c.arc(hx + 2.6, hy - 1.4, 1.9, Math.PI, 0); c.stroke(); } else { circ(c, hx + 2.6, hy - 1.8, 1.5, '#2b1b0e'); circ(c, hx + 3.1, hy - 2.3, 0.5, '#fff'); }
  if (o.bark > 0.9) ell(c, hx + 7, hy + 6.4, 3, 2.4, '#8a2f2f'); else if (o.happy > 0 || run) { c.fillStyle = '#ff7f8f'; rr(c, hx + 4, hy + 5, 3.2, 5.2, 1.6); c.fill(); }
  c.restore();
}

/* >>> 07_draw.js */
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

/* >>> 07_ground.js */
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

/* >>> 07_pests.js */
/* ===== 07 pests: crows by day, a fox at night =====
   Crows land on a ripe crop field and peck the crop away, one plant every few seconds. A fox comes out at night and
   creeps toward an animal pen to carry off what the animals made. Neither one ever leaves on its own early: the
   player runs over to chase it off (workers do not), and gets a small reward for it. Both wait while a mini-game is
   open, and neither appears before the second district opens, so the first minutes stay calm.
   Fixed small pools, no per-frame allocation. */
const CROW_N = 3, CROW_PECK = 4.5, CROW_EAT = 4, SCARE_R = 90, FOX_STEAL = 3;
const PEST = {
  crows: [0, 1, 2].map(() => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, st: 'in', f: null, t: null, peck: 0, ph: 0, face: 1 })),
  flock: { on: false, eaten: 0, paid: false, f: null, landed: false },
  fox: { on: false, x: 0, y: 0, vx: 0, st: 'sneak', f: null, t: 0, face: 1, ph: 0, gone: 0 },
  crowT: 70, foxT: -1, foxNight: false, scared: 0,
};
const pestsOn = () => !!(S && S.ch[1] && S.ch[1].unlocked);
function pestsReset() {
  for (const c of PEST.crows) c.on = false;
  PEST.flock.on = false; PEST.fox.on = false; PEST.crowT = 70; PEST.foxT = -1; PEST.foxNight = false;
}
const pestReward = k => Math.round(Math.max(15 + 6 * (S.lv || 1), inc.rate * k));
function pestPay(x, y, k, msg) {
  const v = pestReward(k);
  giftMoney(v); coinsToHud(6, x, y); ftext(x, y - 30, '+' + fmt(v), { color: '#ffd23f', size: 17 });
  S.stats.scared = (S.stats.scared | 0) + 1; lifeAdd('guard', 1); rushAdd(0.15); PEST.scared++;
  toast(msg, 'good'); buzz('ok');
}

/* ---------- crows ---------- */
function ripeIn(f, x, y) {   /* the ripe plant nearest to (x, y) that no other crow has picked */
  let best = null, bd = 1e12;
  for (const t of f.tiles) {
    if (!t.active || t.g < 1 || PEST.crows.some(c => c.on && c.t === t)) continue;
    const d = (t.x - x) * (t.x - x) + (t.y - y) * (t.y - y);
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}
function spawnCrows(fi) {
  const cand = fi !== undefined ? [W.fields[fi]] : W.fields.filter(f => !f.c.animal && S.ch[f.ch].unlocked && f.tiles.filter(t => t.active && t.g >= 1).length >= 3 &&
    Math.hypot(f.cx - P.x, f.cy - P.y) > 220);
  const f = cand[Math.floor(Math.random() * cand.length)];
  if (!f || PEST.flock.on) return false;
  const n = 2 + (Math.random() < 0.4 ? 1 : 0), a = rnd(TAU);
  Object.assign(PEST.flock, { on: true, eaten: 0, paid: false, f, landed: false });
  for (let i = 0; i < CROW_N; i++) {
    const c = PEST.crows[i];
    c.on = i < n; if (!c.on) continue;
    c.x = f.cx + Math.cos(a) * 520 + rnd(-40, 40); c.y = f.cy + Math.sin(a) * 360 + rnd(-40, 40); c.z = 120;
    c.st = 'in'; c.f = f; c.t = null; c.peck = 0; c.ph = rnd(TAU); c.vx = c.vy = 0;
  }
  Sfx.play('caw');
  return true;
}
function crowsLeave() {
  const fl = PEST.flock;
  for (const c of PEST.crows) if (c.on && c.st !== 'off') {
    const a = Math.atan2(c.y - P.y, c.x - P.x) + rnd(-0.4, 0.4);
    c.st = 'off'; c.vx = Math.cos(a) * 260; c.vy = Math.sin(a) * 200; c.t = null;
  }
  fl.on = false;
}
function updateCrows(dt) {
  const fl = PEST.flock;
  if (!fl.on && WX.type !== 'storm') {
    PEST.crowT -= dt * (SKY.gold > 0.2 ? 1.6 : SKY.night > 0.3 ? 0 : 1);   /* busiest at the golden hour, asleep at night */
    if (PEST.crowT <= 0 && paceAsk('crow')) { PEST.crowT = rnd(60, 100); spawnCrows(); }
  }
  let alive = 0;
  for (const c of PEST.crows) {
    if (!c.on) continue;
    alive++; c.ph += dt;
    if (c.st === 'off') {
      c.x += c.vx * dt; c.y += c.vy * dt; c.z += 90 * dt; c.face = c.vx > 0 ? 1 : -1;
      if (c.z > 260) c.on = false;
      continue;
    }
    /* the player comes close: the whole flock takes off */
    if (Math.hypot(c.x - P.x, c.y - P.y) < SCARE_R && c.z < 60) {
      if (!fl.paid && fl.landed) { fl.paid = true; pestPay(c.x, c.y, 6, L('Вороны улетели!')); }
      Sfx.play('caw'); crowsLeave();
      for (let i = 0; i < 6; i++) part(c.x, c.y - 8, { vx: rnd(-70, 70), vy: rnd(-90, -20), g: 120, life: rnd(0.5, 0.9), size: rnd(1.8, 3), color: '#2b2730' });
      continue;
    }
    if (!c.t || c.t.g < 1) { c.t = ripeIn(c.f, c.x, c.y); c.peck = 0; if (!c.t) { if (!PEST.crows.some(o => o.on && o.t)) crowsLeave(); continue; } }
    const tx = c.t.x + 7, ty = c.t.y + 4, d = Math.hypot(tx - c.x, ty - c.y);
    if (d > 3) {   /* fly (or hop) to the plant */
      const sp = c.z > 1 ? 190 : 60, m = Math.min(1, d / (sp * dt));
      c.x += (tx - c.x) / d * sp * dt * m; c.y += (ty - c.y) / d * sp * dt * m;
      if (Math.abs(tx - c.x) > 1) c.face = tx > c.x ? 1 : -1;
      c.z = Math.max(0, Math.min(c.z, d * 0.35));
      c.st = c.z > 1 ? 'in' : 'hop';
    } else {
      c.z = 0; c.st = 'peck'; c.peck += (dogNear(c.x, c.y) ? 0.5 : 1) * (scareNear(c.x, c.y) ? 0.5 : 1) * dt;
      if (!fl.landed) { fl.landed = true; toast(L('Вороны клюют урожай! Беги прогони их'), 'warn'); }
      if (c.peck >= CROW_PECK) {
        const t = c.t; t.g = 0; t.shake = 0.3; c.t = null; c.peck = 0; fl.eaten++;
        S.stats.pecked = (S.stats.pecked | 0) + 1;
        for (let i = 0; i < 4; i++) part(t.x, t.y - 4, { kind: 'stalk', vx: rnd(-50, 50), vy: rnd(-90, -40), g: 380, life: rnd(0.6, 0.9), size: rnd(2.5, 4), rot: rnd(TAU), vr: rnd(-12, 12), color: c.f.c.col, gy: t.y + 6, bn: 0.4 });
        if (fl.eaten >= CROW_EAT) { Sfx.play('caw'); crowsLeave(); }
      }
    }
  }
  if (!alive) fl.on = false;
}

/* ---------- fox ---------- */
function spawnFox(fi) {
  const cand = fi !== undefined ? [W.fields[fi]] : W.fields.filter(f => f.c.animal && f.c.animal !== 'fish' && S.ch[f.ch].procs[0].built);
  const f = cand[Math.floor(Math.random() * cand.length)];
  if (!f || PEST.fox.on) return false;
  const fx = PEST.fox, side = f.cx - WORLD.x0 > WORLD.x1 - f.cx ? -1 : 1;   /* it comes out of the woods on the side with room to sneak */
  Object.assign(fx, { on: true, st: 'sneak', f, t: 0, ph: 0, gone: 0, held: 0, face: -side });
  fx.x = clamp(f.cx + side * 560, WORLD.x0 + 30, WORLD.x1 - 30); fx.y = clamp(f.cy + rnd(-160, 160), WORLD.y0 + 30, WORLD.y1 - 30);
  toast(L('Лиса крадётся к загону! Догони и прогони её'), 'warn');
  Sfx.play('yip'); buzz('ok');
  return true;
}
function updateFox(dt) {
  const fx = PEST.fox;
  if (SKY.night > 0.6) {
    if (!PEST.foxNight) { PEST.foxNight = true; PEST.foxT = Math.random() < 0.85 ? rnd(6, 30) : -1; }   /* most nights, a while after dark */
    if (PEST.foxT > 0) { PEST.foxT -= dt; if (PEST.foxT <= 0) { if (paceBusy()) PEST.foxT = 1; else { PEST.foxT = -1; spawnFox(); } } }   /* the night is short: it only waits for the others to finish */
  } else if (SKY.night < 0.2) PEST.foxNight = false;
  if (!fx.on) return;
  fx.ph += dt;
  if (fx.st === 'flee') {
    fx.x += fx.vx * dt; fx.gone += dt;
    if (fx.gone > 2.6 || fx.x < WORLD.x0 - 40 || fx.x > WORLD.x1 + 40) fx.on = false;
    return;
  }
  if (Math.hypot(fx.x - P.x, fx.y - P.y) < SCARE_R + 10) {
    pestPay(fx.x, fx.y, 15, L('Лиса убежала! Животные целы'));
    Sfx.play('yip'); foxFlee(); return;
  }
  if (dogNear(fx.x, fx.y) && (fx.held || 0) < DOG_HOLD) { fx.held = (fx.held || 0) + dt; return; }   /* the dog holds it up: time to run over */
  const f = fx.f, tx = clamp(fx.x, f.x0 - 18, f.x1 + 18), ty = clamp(fx.y, f.y0 - 18, f.y1 + 18), d = Math.hypot(tx - fx.x, ty - fx.y);
  if (fx.st === 'sneak') {
    if (d > 4) { const sp = 46; fx.x += (tx - fx.x) / d * sp * dt; fx.y += (ty - fx.y) / d * sp * dt; if (Math.abs(tx - fx.x) > 1) fx.face = tx > fx.x ? 1 : -1; }
    else { fx.st = 'steal'; fx.t = 0; }
  } else if (fx.st === 'steal') {
    fx.t += dt;
    if (fx.t >= FOX_STEAL) {
      let n = 0;
      for (const t of f.tiles) if (n < 3 && t.active && t.g >= 1) { t.g = 0; t.shake = 0.4; n++; }
      S.stats.foxStole = (S.stats.foxStole | 0) + n;
      toast(n ? L('Лиса утащила добычу из загона') : L('Лиса ушла ни с чем'), n ? 'warn' : '');
      fx.st = 'gone'; foxFlee();
    }
  }
}
function foxFlee() {
  const fx = PEST.fox, dir = fx.x < P.x ? -1 : 1;
  fx.st = 'flee'; fx.vx = dir * 300; fx.face = dir; fx.gone = 0;
  for (let i = 0; i < 5; i++) part(fx.x, fx.y, { vx: rnd(-40, 40), vy: rnd(-30, -8), life: 0.5, size: rnd(3, 6), color: 'rgba(150,110,70,.45)', kind: 'smoke', grow: 10 });
}

function updatePests(dt) {
  if (!pestsOn() || MINI.open) return;
  updateCrows(dt);
  updateFox(dt);
}
/* what the player should run to first, for the arrow and the bot */
function pestTarget() {
  const fx = PEST.fox;
  if (fx.on && fx.st !== 'flee') return fx;
  if (PEST.flock.on && PEST.flock.landed) for (const c of PEST.crows) if (c.on && c.st !== 'off') return c;
  return null;
}

/* ---------- drawing ---------- */
function drawCrow(c, o, t) {
  const fly = o.z > 1 || o.st === 'off', y = o.y - o.z;
  ell(c, o.x, o.y + 1, fly ? 5 : 7, 2.2, 'rgba(0,0,0,' + (fly ? 0.1 : 0.2) + ')');
  c.save(); c.translate(o.x, y); c.scale(o.face * 1.2, 1.2);
  const flap = fly ? Math.sin(o.ph * 22) : 0, peck = o.st === 'peck' ? Math.max(0, Math.sin(o.ph * 9)) * 4 : 0;
  c.fillStyle = '#26232b';
  /* tail, body, head, beak */
  c.beginPath(); c.moveTo(-6, -6); c.lineTo(-13, -3); c.lineTo(-12, -8); c.closePath(); c.fill();
  ell(c, -1, -7, 7.5, 5, '#26232b');
  ell(c, 6, -11 + peck, 4.2, 4, '#2f2b35');
  c.fillStyle = '#e8b33a'; c.beginPath(); c.moveTo(9.5, -11.5 + peck); c.lineTo(14, -10 + peck); c.lineTo(9.5, -9 + peck); c.closePath(); c.fill();
  circ(c, 7, -12 + peck, 0.9, '#fff');
  /* wing: folded, or beating */
  c.fillStyle = '#3b3644'; c.beginPath(); c.moveTo(-5, -9); c.quadraticCurveTo(0, -9 - 12 * flap, 5, -9); c.quadraticCurveTo(0, -5, -5, -9); c.fill();
  if (!fly) { c.strokeStyle = '#e8b33a'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-1, -2.5); c.lineTo(-2, 1); c.moveTo(2, -2.5); c.lineTo(2, 1); c.stroke(); }
  c.restore();
}
function drawFox(c, o) {
  const run = o.st === 'flee' ? 3 : o.st === 'sneak' ? 1 : 0, leg = Math.sin(o.ph * (run > 1 ? 26 : 11)) * (run ? 3 : 0), low = o.st === 'sneak' ? 2 : 0;
  ell(c, o.x, o.y + 2, 21, 5, 'rgba(0,0,0,.2)');
  c.save(); c.translate(o.x, o.y); c.scale(o.face * 1.35, 1.35);
  c.strokeStyle = '#8a3c12'; c.lineWidth = 2.4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-7, -6 + low); c.lineTo(-7 + leg, 1); c.moveTo(7, -6 + low); c.lineTo(7 - leg, 1); c.stroke();
  /* bushy tail with a white tip */
  const sw = Math.sin(o.ph * 6) * 3;
  c.fillStyle = '#e0702a'; c.beginPath(); c.moveTo(-9, -9 + low); c.quadraticCurveTo(-22, -16 + sw, -27, -8 + sw); c.quadraticCurveTo(-20, -2 + sw, -9, -5 + low); c.fill();
  circ(c, -26, -8 + sw, 3.2, '#fff4e6');
  ell(c, 0, -9 + low, 11, 6, '#e8782e');
  ell(c, 1, -6.5 + low, 7, 3, '#fbe3c8');
  /* head, ears, snout */
  const hy = -13 + low * 1.5;
  ell(c, 11, hy, 5.5, 4.8, '#e8782e');
  c.fillStyle = '#c85a1c'; c.beginPath(); c.moveTo(8, hy - 3); c.lineTo(9, hy - 10); c.lineTo(12, hy - 4); c.moveTo(12, hy - 4); c.lineTo(14, hy - 10); c.lineTo(15, hy - 3); c.fill();
  c.fillStyle = '#fbe3c8'; c.beginPath(); c.moveTo(14, hy - 1); c.lineTo(21, hy + 1.5); c.lineTo(14, hy + 3); c.closePath(); c.fill();
  circ(c, 21, hy + 1.3, 1.3, '#2b1d14'); circ(c, 13.5, hy - 1.5, 1.1, '#2b1d14');
  if (o.st === 'steal') { const b = Math.sin(o.ph * 14) * 1.5; c.fillStyle = '#fff'; ell(c, 20, hy + 4 + b, 2.6, 2, '#fff6e0'); }
  c.restore();
}
/* after the night tint: a fox's eyes catch the lamplight */
function drawPestGlow(c) {
  const fx = PEST.fox;
  if (!fx.on || SKY.night < 0.3 || !inView(fx.x, fx.y, 40)) return;
  const low = fx.st === 'sneak' ? 2 : 0, hy = fx.y + (-13 + low * 1.5 - 1.5) * 1.35, ex = fx.x + fx.face * 13.5 * 1.35;
  c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = SKY.night * (0.7 + 0.3 * Math.sin(fx.ph * 3));
  circ(c, ex, hy, 3, 'rgba(255,220,90,.5)'); circ(c, ex, hy, 1.4, '#fff3b0');
  c.restore();
}

/* >>> 07_sky.js */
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

/* >>> 08_mastery.js */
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

/* >>> 08_mini.js */
/* ===== 08 mini-games: tap a workshop (or stand at an animal pen and tap it) to work the craft yourself =====
   Each building gets a game about what it really does:
     mill   - hold the millstone, release when the flour is fine enough; wind changes the pace; flick stones out first
     oven   - keep the oven in its heat window and pull each loaf when it is golden (more loaves later)
     vat    - set the heat (the pot follows slowly), skim the foam before it boils over, do not scorch
     press  - hold to build pressure in the flow band, do not burst the press, swap the jug before it overflows
     spin   - the same with thread tension and spools (spinning mill, tailor)
     smoke  - stoke the fire, move items between racks so they cure evenly, pull them before they dry out
     hive   - calm the bees with smoke (not too much), take full frames only while they are calm, chase off wasps
     pen    - gather eggs, milk, wool... calmly: fast tapping spooks the animals, a cranky one kicks, eggs crack
   Every game runs ~30-36 s in three stages that tighten windows and add hazards. Mistakes cost points and a short
   setback; clean streaks raise the payout (up to +50 %). Closing early pays nothing. Each building: 60 s cooldown.
   All drawing happens in a 100 x 100 space on the game's own small canvas. */
const MG_COOLDOWN = 60;
const MG_TITLE = {
  mill: () => L('Мели зерно'), oven: () => L('Выпекай'), vat: () => L('Вари и снимай пену'), press: () => L('Дави без перегрузки'),
  spin: () => L('Пряди нить'), smoke: () => L('Копти ровно'), hive: () => L('Успокой пчёл и собери мёд'), pen: () => L('Собери, не пугая животных'),
};
const MG_HINT = {
  mill: () => L('Держи жернов, отпусти в зелёной зоне. Убирай камни'),
  oven: () => L('Держи огонь в зелёной зоне, доставай румяное'),
  vat: () => L('Огонь справа, пену снимай пальцем'),
  press: () => L('Держи давление в зелёной зоне, меняй банку'),
  spin: () => L('Держи натяжение ровным, меняй катушку'),
  smoke: () => L('Подкидывай дрова, двигай сырое, снимай готовое'),
  hive: () => L('Дым успокаивает пчёл, но не перестарайся'),
  pen: () => L('Не торопись: частые касания пугают. Гладь животных'),
};
/* which game each workshop plays: by district and stage; the style is only a fallback */
const MG_CRAFT = {
  wheat: ['mill', 'oven'], berry: ['vat', 'oven'], pumpkin: ['press', 'oven'], flowers: ['hive', 'oven'], cocoa: ['vat', 'oven'],
  sunflower: ['oven', 'press'], hens: ['vat', 'oven'], cows: ['vat', 'oven'], sheep: ['spin', 'spin'], fish: ['smoke', 'press'],
  pigs: ['smoke', 'oven'], horses: ['mill', 'press'],
};
const MG_STYLE = { windmill: 'mill', house: 'oven', stand: 'oven', cauldron: 'vat', vat: 'vat', barn: 'vat', press: 'press', smoke: 'smoke', hives: 'hive' };
function craftOf(pr) {
  if (pr.pen) return pr.f && pr.f.c.animal === 'hen' ? 'chutes' : 'pen';   /* the coop: eggs come down chutes */
  const c = CHAINS[pr.ch], m = c && MG_CRAFT[c.id];
  return (m && m[pr.k]) || MG_STYLE[pr.style] || 'oven';
}
const MINI = { open: false, done: false, pr: null, kind: '', st: null, cv: null, c: null, raf: 0, last: 0, box: null };

/* ---------- shared pieces ---------- */
function mgBase(dur, goal) { return { time: dur, dur, e: 0, stage: 0, pts: 0, goal, streak: 0, best: 0, bad: 0, fl: null, stall: 0, hold: false }; }
function mgFlash(st, s, good) { st.fl = { t: 1, s, good }; }
function mgGood(st, pts, s) { st.pts += pts; st.streak++; st.best = Math.max(st.best, st.streak); if (s) mgFlash(st, s, true); }
function mgBad(st, pts, s, stall) { st.pts = Math.max(0, st.pts - pts); st.streak = 0; st.bad++; st.hold = false; if (stall) st.stall = Math.max(st.stall, stall); mgFlash(st, s, false); }
/* the clock and the stages; true when time is up */
function mgTick(st, dt) {
  st.time -= dt; st.e += dt;
  const sg = st.e < st.dur / 3 ? 0 : st.e < st.dur * 2 / 3 ? 1 : 2;
  if (sg > st.stage) { st.stage = sg; mgFlash(st, L('Этап ') + (sg + 1) + L(': быстрее!'), true); }
  if (st.fl) { st.fl.t -= dt; if (st.fl.t <= 0) st.fl = null; }
  if (st.stall > 0) st.stall = Math.max(0, st.stall - dt);
  return st.time <= 0;
}
const inR = (x, y, cx, cy, r) => (x - cx) * (x - cx) + (y - cy) * (y - cy) < r * r;
function mgText(c, s, x, y, size, col, align) { c.font = 'bold ' + size + 'px system-ui, sans-serif'; c.textAlign = align || 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y); }
function mgBtn(c, x, y, r, col, on) { circ(c, x, y + 0.8, r, 'rgba(0,0,0,.18)'); circ(c, x, y, r * (on ? 0.94 : 1), col); circ(c, x - r * 0.3, y - r * 0.35, r * 0.35, 'rgba(255,255,255,.35)'); }
/* a vertical gauge with a green band and a value marker */
function mgGauge(c, x, y0, y1, v, lo, hi, w) {
  w = w || 5; const h = y1 - y0, Y = t => y1 - h * clamp(t, 0, 1);
  c.fillStyle = 'rgba(0,0,0,.15)'; rr(c, x - w / 2, y0, w, h, w / 2); c.fill();
  if (hi > lo) { c.fillStyle = '#6fd36a'; c.fillRect(x - w / 2, Y(hi), w, Y(lo) - Y(hi)); }
  c.fillStyle = v > hi ? '#ff5b4a' : v >= lo ? '#2f8a4d' : '#7a4a22'; rr(c, x - w / 2 - 1.5, Y(v) - 1.2, w + 3, 2.4, 1.2); c.fill();
}
function mgHud(c, st, kind) {
  c.fillStyle = 'rgba(255,255,255,.75)'; rr(c, 2, 2, 96, 9, 4); c.fill();
  mgText(c, Math.ceil(Math.max(0, st.time)) + ' s', 7, 6.7, 4.2, '#2b2420', 'left');
  mgText(c, L('Очки: ') + (Math.round(st.pts * 10) / 10) + ' / ' + st.goal, 50, 6.7, 4.2, '#2b2420');
  if (st.streak >= 2) mgText(c, L('Серия ×') + st.streak, 93, 6.7, 4, '#c25a12', 'right');
  if (st.fl) { c.globalAlpha = clamp(st.fl.t * 2, 0, 1); c.fillStyle = st.fl.good ? 'rgba(47,138,77,.92)' : 'rgba(200,60,45,.92)'; rr(c, 18, 13, 64, 8, 4); c.fill(); mgText(c, st.fl.s, 50, 17.2, 4.2, '#fff'); c.globalAlpha = 1; }
  if (st.e < 6) {   /* the hint shrinks to fit: English and Hebrew can run longer */
    const h = MG_HINT[kind](); c.font = 'bold 3.3px system-ui, sans-serif'; const sz = Math.min(3.3, 3.3 * 88 / Math.max(1, c.measureText(h).width));
    c.fillStyle = 'rgba(255,250,240,.9)'; rr(c, 4, 92, 92, 7, 3); c.fill(); mgText(c, h, 50, 95.6, sz, '#7a4a22');
  }
  if (st.stall > 0) { c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(0, 22, 100, 70); }
}
const MG_LIQ = { jam: '#d6334a', choco: '#6b3b22', mayo: '#fff1b0', cheese: '#f4d77a' };

/* ---------- the games ---------- */
const MG = {
  mill: {
    bands: [[0.62, 0.88], [0.68, 0.86], [0.72, 0.84]],
    init(cx) { const st = Object.assign(mgBase(32, 7), { out: cx.out, fine: 0, wind: 1, gust: 0, stone: false, ang: 0, H: 0 }); return st; },
    batch(st) { st.fine = 0; st.stone = st.stage >= 1 && Math.random() < (st.stage === 1 ? 0.3 : 0.45); },
    update(st, dt) {
      if (mgTick(st, dt)) return true;
      st.gust = Math.max(0, st.gust - dt);
      if (st.stage >= 1 && !st.gust && Math.random() < dt * 0.25 * st.stage) st.gust = 1.5;
      st.wind = (1 + 0.25 * Math.sin(st.e * 1.3)) * (st.gust ? 1.6 : 1);
      if (st.stall || !st.hold) { st.H = Math.max(0, st.H - dt * 0.35); return false; }   /* resting stones cool down */
      if (st.stone) { mgBad(st, 0.5, L('Камень! Жернов треснул'), 1.5); MG.mill.batch(st); return false; }
      st.fine += dt * 0.36 * st.wind * (1 + 0.25 * st.stage); st.ang += dt * 4 * st.wind;
      st.H += dt * (0.2 + 0.08 * st.stage) * st.wind;
      if (st.H >= 1) { mgBad(st, 0.4, L('Жернова перегрелись!'), 1.5); st.H = 0.55; return false; }
      if (st.fine > 1.15) { mgBad(st, 0.3, L('Перемолото!'), 1); MG.mill.batch(st); }
      return false;
    },
    down(st, x, y) {
      if (st.stall) return;
      if (st.stone && inR(x, y, 80, 32, 10)) { st.stone = false; st.pts += 0.1; mgFlash(st, L('Камень убран'), true); return; }
      if (inR(x, y, 88, 84, 9)) { MG.mill.bag(st); return; }
      if (inR(x, y, 45, 62, 27)) st.hold = true;
    },
    up(st) { st.hold = false; },   /* letting go pauses the stones so they can cool */
    bag(st) {
      if (st.fine < 0.25) { mgFlash(st, L('Ещё рано'), false); return; }
      st.hold = false;
      const [lo, hi] = MG.mill.bands[st.stage];
      if (st.fine >= lo && st.fine <= hi) mgGood(st, 1, L('Мешок: ') + ITEMS[st.out].n + '!');
      else { st.pts += 0.35; st.streak = 0; mgFlash(st, st.fine < lo ? L('Крупно') : L('Мелковато'), false); }
      MG.mill.batch(st);
    },
    draw(c, st) {
      const [lo, hi] = MG.mill.bands[st.stage];
      c.fillStyle = '#e9dcc0'; rr(c, 16, 36, 58, 50, 6); c.fill();
      c.save(); c.translate(45, 62); c.rotate(st.ang);
      circ(c, 0, 0, 24, '#a3a9a5'); circ(c, 0, 0, 20, '#c4cac6'); c.strokeStyle = '#8a908c'; c.lineWidth = 1.2;
      for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(k) * 20, Math.sin(k) * 20); c.stroke(); }
      circ(c, 0, 0, 4, '#6b625c'); c.restore();
      if (st.hold) circ(c, 45, 62, 26, 'rgba(255,255,255,.12)');
      c.fillStyle = '#9b6a3a'; c.beginPath(); c.moveTo(70, 24); c.lineTo(90, 24); c.lineTo(84, 40); c.lineTo(76, 40); c.closePath(); c.fill();   /* hopper */
      drawItem(c, 'wheat', 80, 28, 0.4);
      if (st.stone) { ell(c, 80, 32, 5, 3.6, '#7d8380'); ell(c, 79, 31, 2.4, 1.5, '#a3a9a5'); }
      mgGauge(c, 95, 44, 74, st.fine / 1.15, lo / 1.15, hi / 1.15, 4);
      mgBtn(c, 88, 84, 8, '#e9dcc0', false); drawItem(c, st.out, 88, 84, 0.45);   /* tap the sack to bag the flour */
      /* millstone heat */
      c.fillStyle = 'rgba(0,0,0,.15)'; rr(c, 22, 88, 46, 3, 1.5); c.fill();
      c.fillStyle = st.H > 0.75 ? '#ff3b2a' : st.H > 0.5 ? '#ff9d2e' : '#ffd23f'; rr(c, 22, 88, 46 * clamp(st.H, 0, 1), 3, 1.5); c.fill();
      mgText(c, L('Нагрев'), 18, 89.5, 3, '#7a4a22', 'right');
      /* wind vane: arrows that grow with the wind */
      mgText(c, '≋', 10, 28, 6 + st.wind * 3, st.gust ? '#2f6fd6' : '#5a8fd6');
      mgText(c, L('Ветер'), 10, 34, 3, '#5a6b7a');
    },
  },
  oven: {
    bands: [[0.42, 0.72], [0.48, 0.7], [0.52, 0.68]],
    init(cx) { return Object.assign(mgBase(35, 9), { out: cx.out, T: 0.35, slots: [{ b: 0, ch: 0, w: 0 }, { b: 0, ch: 0, w: 0.6 }] }); },
    xs: n => (n === 2 ? [33, 67] : [22, 50, 78]),
    update(st, dt) {
      if (mgTick(st, dt)) return true;
      if (st.stage === 2 && st.slots.length < 3) st.slots.push({ b: 0, ch: 0, w: 0.5 });
      const [lo, hi] = MG.oven.bands[st.stage];
      st.T = clamp(st.T + (st.hold && !st.stall ? 0.55 : -[0.12, 0.16, 0.2][st.stage]) * dt, 0, 1);
      for (const s of st.slots) {
        if (s.w > 0) { s.w = Math.max(0, s.w - dt); continue; }
        if (st.T >= lo) s.b += dt * 0.2 * (1 + 0.15 * st.stage) * (st.T > hi ? 1.3 : 1);
        if (st.T > hi) s.ch += (st.T - hi) * 2.2 * dt;
        if (s.b > 1.45 || s.ch > 1) { mgBad(st, 0.3, L('Сгорело!')); s.b = 0; s.ch = 0; s.w = 0.8; }
      }
      return false;
    },
    down(st, x, y) {
      if (st.stall) return;
      if (inR(x, y, 15, 82, 12)) { st.hold = true; return; }
      const xs = MG.oven.xs(st.slots.length);
      st.slots.forEach((s, k) => {
        if (s.w > 0 || !inR(x, y, xs[k], 52, 12)) return;
        if (s.b >= 0.85 && s.b <= 1.08 && s.ch < 0.3) mgGood(st, 1, L('Румяный!'));
        else if (s.b >= 0.7 && s.b <= 1.2 && s.ch < 0.6) { st.pts += 0.6; st.streak = 0; mgFlash(st, L('Сойдёт'), false); }
        else mgBad(st, 0, s.b < 0.7 ? L('Сырое!') : L('Подгорело!'));
        s.b = 0; s.ch = 0; s.w = 0.6;
      });
    },
    up(st) { st.hold = false; },
    draw(c, st) {
      const [lo, hi] = MG.oven.bands[st.stage];
      c.fillStyle = '#b5513f'; rr(c, 8, 30, 84, 46, 8); c.fill(); c.fillStyle = '#2b1d18'; rr(c, 12, 36, 76, 34, 6); c.fill();
      c.fillStyle = 'rgba(255,' + Math.round(140 + 60 * (1 - st.T)) + ',60,' + (0.15 + st.T * 0.35) + ')'; rr(c, 12, 36, 76, 34, 6); c.fill();   /* glow */
      const xs = MG.oven.xs(st.slots.length);
      st.slots.forEach((s, k) => {
        if (s.w > 0) return;
        drawItem(c, st.out, xs[k], 52, 0.75);
        const raw = clamp(1 - s.b / 0.85, 0, 1) * 0.55, dark = clamp(s.ch + Math.max(0, s.b - 1.08) * 2, 0, 0.85);
        if (raw > 0.02) { c.fillStyle = 'rgba(255,248,230,' + raw + ')'; circ(c, xs[k], 52, 9, c.fillStyle); }
        if (dark > 0.02) circ(c, xs[k], 52, 9, 'rgba(40,20,10,' + dark + ')');
        c.strokeStyle = s.b >= 0.85 && s.b <= 1.08 ? '#ffd23f' : 'rgba(255,255,255,.4)'; c.lineWidth = 1.6; c.beginPath(); c.arc(xs[k], 52, 11, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(s.b / 1.08, 0, 1)); c.stroke();
      });
      /* temperature gauge along the top of the oven */
      c.fillStyle = 'rgba(0,0,0,.25)'; rr(c, 14, 24, 72, 4, 2); c.fill(); c.fillStyle = '#6fd36a'; c.fillRect(14 + 72 * lo, 24, 72 * (hi - lo), 4);
      c.fillStyle = st.T > hi ? '#ff3b2a' : '#fff'; rr(c, 14 + 72 * st.T - 1, 22.5, 2, 7, 1); c.fill();
      mgBtn(c, 15, 82, 9, st.hold ? '#ff8a3d' : '#e0442f', st.hold);
      c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(15, 76); c.quadraticCurveTo(20, 82, 17, 87); c.lineTo(13, 87); c.quadraticCurveTo(10, 82, 15, 76); c.fill();
      mgText(c, L('Жар'), 30, 82, 3.6, '#7a4a22', 'left');
    },
  },
  vat: {
    init(cx) { const st = Object.assign(mgBase(34, 9), { out: cx.out, set: 0.4, temp: 0.3, p: 0, sc: 0, foam: [], drag: false, mid: 0.55, need: 0, stir: false, sa: 0, spoon: 0 }); return st; },
    band(st) { const w = [0.26, 0.2, 0.15][st.stage]; return [st.mid - w / 2, st.mid + w / 2]; },
    batch(st) { st.p = 0; st.sc = 0; st.foam.length = 0; st.mid = 0.4 + Math.random() * 0.3; },
    update(st, dt) {
      if (mgTick(st, dt)) return true;
      if (st.stage === 2) st.mid = clamp(st.mid + Math.sin(st.e * 1.1) * dt * 0.05, 0.3, 0.75);   /* the recipe wanders late on */
      st.temp += (st.set - st.temp) * dt * 0.6;   /* the pot answers slowly */
      if (st.stall) return false;
      const [lo, hi] = MG.vat.band(st);
      if (st.temp >= lo && st.temp <= hi) st.p += dt * 0.11 * (1 + 0.2 * st.stage);
      st.need = Math.min(1.2, st.need + dt * (0.18 + 0.06 * st.stage));   /* the berries settle and stick unless stirred */
      if (st.need >= 1) st.sc += dt * 0.5;
      if (st.temp > hi) st.sc += (st.temp - hi) * dt * 2.5;
      if (st.sc >= 1) { mgBad(st, 0.6, L('Пригорело!'), 1); MG.vat.batch(st); return false; }
      if (Math.random() < dt * st.temp * (0.9 + 0.6 * st.stage)) st.foam.push({ x: 28 + Math.random() * 36, y: 50 + Math.random() * 14, r: 1.5 });
      for (const f of st.foam) f.r = Math.min(5, f.r + dt * 1.2);
      if (st.foam.length > 6) { mgBad(st, 0.4, L('Убежало!'), 0.8); st.foam.length = 0; st.p = Math.max(0, st.p - 0.15); }
      if (st.p >= 1) { mgGood(st, 2, L('Партия готова!')); MG.vat.batch(st); }
      return false;
    },
    down(st, x, y) {
      if (x > 78 && y > 22 && y < 90) { st.drag = true; st.set = clamp(1 - (y - 26) / 60, 0, 1); return; }
      if (st.stall) return;
      const i = st.foam.findIndex(f => inR(x, y, f.x, f.y - 10, f.r + 3));
      if (i >= 0) { st.foam.splice(i, 1); st.pts += 0.08; return; }
      if (((x - 46) / 30) ** 2 + ((y - 50) / 16) ** 2 < 1) { st.stir = true; st.sa = Math.atan2(y - 50, x - 46); }   /* start stirring */
    },
    move(st, x, y) {
      if (st.drag) { st.set = clamp(1 - (y - 26) / 60, 0, 1); return; }
      if (!st.stir) return;
      const a = Math.atan2(y - 50, x - 46); let d = a - st.sa; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
      st.sa = a; st.spoon = a; st.need = Math.max(0, st.need - Math.abs(d) * 0.09);
    },
    up(st) { st.drag = false; st.stir = false; },
    draw(c, st) {
      const [lo, hi] = MG.vat.band(st), liq = MG_LIQ[st.out] || '#e9b46a';
      ell(c, 46, 80, 32, 6, 'rgba(0,0,0,.2)'); c.fillStyle = '#8a949d'; rr(c, 16, 40, 60, 40, 10); c.fill();
      ell(c, 46, 42, 30, 9, '#5d666e'); ell(c, 46, 43, 27, 7.5, liq);
      for (const f of st.foam) { circ(c, f.x, f.y - 10, f.r, 'rgba(255,255,255,.9)'); circ(c, f.x - f.r * 0.3, f.y - 10 - f.r * 0.3, f.r * 0.3, '#fff'); }
      if (st.sc > 0.05) ell(c, 46, 47, 18, 4, 'rgba(40,20,10,' + clamp(st.sc, 0, 0.8) + ')');
      c.strokeStyle = '#9b6a3a'; c.lineWidth = 2; c.beginPath(); c.moveTo(46 + Math.cos(st.spoon) * 16, 43 + Math.sin(st.spoon) * 5); c.lineTo(46 + Math.cos(st.spoon) * 8, 22); c.stroke();   /* the spoon */
      if (st.need > 0.7) mgText(c, L('Мешай!'), 46, 31, 4.4, st.need >= 1 ? '#c83c2d' : '#c25a12');
      /* thickness of the batch */
      c.fillStyle = 'rgba(0,0,0,.2)'; rr(c, 20, 84, 52, 3.5, 1.7); c.fill(); c.fillStyle = '#ffd23f'; rr(c, 20, 84, 52 * clamp(st.p, 0, 1), 3.5, 1.7); c.fill();
      drawItem(c, st.out, 76, 85.5, 0.3);
      /* heat slider: the knob is what you set, the bar shows the pot */
      mgGauge(c, 88, 26, 86, st.temp, lo, hi, 6);
      const ky = 86 - 60 * st.set; circ(c, 88, ky, 4.2, '#e0442f'); circ(c, 88, ky, 2, '#fff');
      mgText(c, L('Огонь'), 88, 22, 3.2, '#7a4a22');
    },
  },
  press: {
    bands: [[0.5, 0.8], [0.55, 0.78], [0.58, 0.75]],
    init(cx) { return Object.assign(mgBase(35, 7), { out: cx.out, P: 0, jug: 0, over: 0, spin: !!cx.spin, ang: 0, slack: 0 }); },
    update(st, dt) {
      if (mgTick(st, dt)) return true;
      const tough = [1, 1.3, 1.6][st.stage], [lo, hi] = MG.press.bands[st.stage];
      st.P = clamp(st.P + (st.hold && !st.stall ? 0.55 * tough : -0.6) * dt, 0, 1);
      if (st.stall) return false;
      if (st.stage >= 1 && Math.random() < dt * 0.15 * st.stage) { st.P = Math.min(1, st.P + 0.22); mgFlash(st, st.spin ? L('Узелок!') : st.out === 'oil' ? L('Скачок давления!') : L('Твёрдый комок!'), false); }
      if (st.spin && !st.hold && st.P < 0.25 && st.jug > 0.05) {   /* no tension at all: the thread goes slack and tangles */
        st.slack += dt; if (st.slack > 1.5) { st.slack = 0; st.jug *= 0.85; mgBad(st, 0.2, L('Нить провисла!')); }
      } else st.slack = 0;
      if (st.P >= 0.97) { mgBad(st, 0.5, st.spin ? L('Нить порвалась!') : L('Пресс сорвало!'), 1.4); st.P = 0.2; st.jug *= 0.6; return false; }
      const flow = st.P < lo ? Math.max(0, (st.P - 0.25) / (lo - 0.25)) * 0.5 : st.P <= hi ? 1 : 0.4;
      st.jug += flow * dt * 0.22; st.ang += flow * dt * 6;
      if (st.jug > 1) { st.jug = 1; st.over += dt; if (st.over > 0.6) { st.over = 0; st.pts = Math.max(0, st.pts - 0.1); st.streak = 0; mgFlash(st, st.spin ? L('Катушка полна!') : L('Переливается!'), false); } }
      return false;
    },
    down(st, x, y) {
      if (st.stall) return;
      if (!st.spin && inR(x, y, 84, 46, 8)) { st.P = Math.max(0, st.P - 0.3); st.hold = false; mgFlash(st, L('Сброс давления'), true); return; }   /* relief valve */
      if (inR(x, y, 84, 76, 12)) {
        if (st.jug >= 0.9) mgGood(st, 1, st.spin ? L('Катушка готова!') : L('Полная банка!'));
        else if (st.jug >= 0.5) { st.pts += 0.4; st.streak = 0; mgFlash(st, L('Неполная'), false); }
        else { mgFlash(st, L('Ещё рано'), false); return; }
        st.jug = 0; st.over = 0; return;
      }
      if (x < 72 && y > 24) st.hold = true;
    },
    up(st) { st.hold = false; },
    draw(c, st) {
      const [lo, hi] = MG.press.bands[st.stage], liq = st.spin ? '#e9e2d2' : MG_LIQ[st.out] || (st.out === 'oil' ? '#f2c230' : '#e9a040');
      if (st.spin) {   /* spinning wheel and thread */
        c.strokeStyle = '#7a4a22'; c.lineWidth = 2.2; c.beginPath(); c.arc(36, 56, 22, 0, TAU); c.stroke();
        for (let k = 0; k < 6; k++) { const a = st.ang + k * TAU / 6; c.beginPath(); c.moveTo(36, 56); c.lineTo(36 + Math.cos(a) * 22, 56 + Math.sin(a) * 22); c.stroke(); }
        c.strokeStyle = st.P > hi ? '#ff5b4a' : '#fff'; c.lineWidth = 0.8 + st.P * 1.4; c.beginPath(); c.moveTo(58, 56); c.lineTo(78, 70); c.stroke();
      } else {   /* screw press with two plates */
        const g = 30 - st.P * 14;
        c.fillStyle = '#7a4a22'; c.fillRect(18, 30, 4, 52); c.fillRect(62, 30, 4, 52); c.fillRect(18, 28, 48, 5);
        c.fillStyle = '#a3a9a5'; c.fillRect(40, 33, 4, 20 + (30 - g)); c.fillStyle = '#c4cac6'; rr(c, 24, 50 + (30 - g) * 0.6, 36, 5, 2); c.fill();
        ell(c, 42, 74, 16, 5, liq); ell(c, 42, 73, 12, 3, 'rgba(255,255,255,.3)');
        if (st.P >= lo && st.P <= hi) for (let k = 0; k < 3; k++) circ(c, 66 + k * 3, 74 + ((st.e * 30 + k * 7) % 8), 1, liq);
      }
      /* the jug (or spool) to swap */
      mgBtn(c, 84, 76, 10, '#fff', false);
      c.fillStyle = liq; const fh = 14 * clamp(st.jug, 0, 1); c.fillRect(79, 83 - fh, 10, fh); c.strokeStyle = '#7a4a22'; c.lineWidth = 1; c.strokeRect(79, 69, 10, 14);
      if (st.jug >= 0.9) mgText(c, '✓', 84, 63, 6, '#2f8a4d');
      /* pressure / tension gauge */
      c.fillStyle = 'rgba(0,0,0,.15)'; rr(c, 14, 22, 60, 4, 2); c.fill(); c.fillStyle = '#6fd36a'; c.fillRect(14 + 60 * lo, 22, 60 * (hi - lo), 4);
      c.fillStyle = '#ff5b4a'; c.fillRect(14 + 60 * 0.95, 22, 3, 4);
      c.fillStyle = '#2b2420'; rr(c, 14 + 60 * st.P - 1, 20.5, 2, 7, 1); c.fill();
      mgText(c, st.spin ? L('Натяжение') : L('Давление'), 80, 24, 3.2, '#7a4a22');
      if (!st.spin) { mgBtn(c, 84, 46, 7, st.P > 0.85 ? '#ff5b4a' : '#8a949d', false); mgText(c, L('Клапан'), 84, 56, 3, '#7a4a22'); }
    },
  },
  smoke: {
    init(cx) { return Object.assign(mgBase(36, 9), { out: cx.out, F: 0.4, racks: [0, 1, 2].map(() => ({ c: 0, ch: 0 })) }); },
    ys: [74, 56, 38],
    update(st, dt) {
      if (mgTick(st, dt)) return true;
      st.F = clamp(st.F - [0.07, 0.09, 0.11][st.stage] * dt, 0, 1);
      if (st.stage >= 1 && Math.random() < dt * 0.12 * st.stage) { st.F = Math.min(1, st.F + 0.2); mgFlash(st, L('Сквозняк раздул огонь!'), false); }
      if (st.stall) return false;
      st.racks.forEach((it, k) => {
        const smoke = st.F * [1, 0.72, 0.48][k], heat = st.F * [1, 0.6, 0.35][k];
        it.c += dt * 0.16 * smoke * (1 + 0.15 * st.stage);
        if (heat > 0.78) it.ch += (heat - 0.78) * dt * 2.5;
        if (it.c > 1.45 || it.ch > 1) { mgBad(st, 0.3, it.ch > 1 ? L('Обуглилось!') : L('Пересушено!')); st.racks[k] = { c: 0, ch: 0 }; }
      });
      return false;
    },
    down(st, x, y) {
      if (st.stall) return;
      if (inR(x, y, 15, 84, 12)) { st.F = Math.min(1, st.F + 0.17); return; }
      const k = MG.smoke.ys.findIndex(ry => Math.abs(y - ry) < 8 && x > 30 && x < 74);
      if (k < 0) return;
      const it = st.racks[k];
      if (it.c >= 1) {
        if (it.c <= 1.25 && it.ch < 0.3) mgGood(st, 1, L('Готово!'));
        else { st.pts += 0.4; st.streak = 0; mgFlash(st, L('Неровно'), false); }
        st.racks[k] = { c: 0, ch: 0 };
      } else { const up = (k + 1) % 3, t = st.racks[up]; st.racks[up] = it; st.racks[k] = t; }   /* raw: move it one rack up (the top one goes down) */
    },
    draw(c, st) {
      c.fillStyle = '#6b5a4a'; rr(c, 24, 26, 56, 60, 5); c.fill(); c.fillStyle = '#3a2f27'; rr(c, 28, 30, 48, 52, 4); c.fill();
      for (let k = 0; k < 4; k++) { c.globalAlpha = st.F * 0.35; circ(c, 40 + k * 8, 34 + ((st.e * 12 + k * 13) % 40), 5, '#d9d2cc'); }
      c.globalAlpha = 1;
      st.racks.forEach((it, k) => {
        const y = MG.smoke.ys[k];
        c.fillStyle = '#9b6a3a'; c.fillRect(30, y + 5, 44, 1.6);
        drawItem(c, st.out, 52, y, 0.6);
        const raw = clamp(1 - it.c, 0, 1) * 0.5; if (raw > 0.02) circ(c, 52, y, 7, 'rgba(255,240,230,' + raw + ')');
        const dark = clamp(it.ch + Math.max(0, it.c - 1.25) * 2, 0, 0.85); if (dark > 0.02) circ(c, 52, y, 7, 'rgba(30,15,5,' + dark + ')');
        c.fillStyle = 'rgba(0,0,0,.3)'; rr(c, 62, y - 1.5, 10, 3, 1.5); c.fill();
        c.fillStyle = it.c >= 1 && it.c <= 1.25 ? '#ffd23f' : '#fff'; rr(c, 62, y - 1.5, 10 * clamp(it.c / 1.25, 0, 1), 3, 1.5); c.fill();
      });
      mgBtn(c, 15, 84, 9, '#7a4a22', false);
      c.fillStyle = '#ff9d2e'; c.beginPath(); c.moveTo(15, 84 - 6 - st.F * 6); c.quadraticCurveTo(21, 84, 17, 88); c.lineTo(13, 88); c.quadraticCurveTo(9, 84, 15, 84 - 6 - st.F * 6); c.fill();
      mgText(c, L('Дрова'), 15, 96 - 4, 3, '#7a4a22');
      if (st.F > 0.78) mgText(c, L('Жарко внизу!'), 52, 90, 3.4, '#c83c2d');
    },
  },
  hive: {
    xs: [22, 41, 60, 79],
    init() { return Object.assign(mgBase(32, 10), { A: 0.3, S: 0, away: 0, frames: [0, 1, 2, 3].map(() => ({ f: 0.2 + Math.random() * 0.4 })), wasp: null }); },
    update(st, dt) {
      if (mgTick(st, dt)) return true;
      st.A = clamp(st.A + dt * (0.03 + 0.03 * st.stage) + (st.wasp ? dt * 0.12 : 0), 0, 1);
      st.S = Math.max(0, st.S - dt * 0.25);
      if (st.away > 0) st.away -= dt;
      else for (const fr of st.frames) fr.f = Math.min(1.3, fr.f + dt * 0.11 * (1 + 0.15 * st.stage));
      if (st.stage >= 1 && !st.wasp && Math.random() < dt * 0.15 * st.stage) st.wasp = { x: 10 + Math.random() * 80, y: 30 + Math.random() * 20, t: 4 };
      if (st.wasp) { st.wasp.t -= dt; st.wasp.x += Math.sin(st.e * 3) * dt * 20; if (st.wasp.t <= 0) st.wasp = null; }
      return false;
    },
    down(st, x, y) {
      if (st.stall) return;
      if (inR(x, y, 15, 84, 12)) {
        st.S += 0.3; st.A = Math.max(0, st.A - 0.25);
        if (st.S > 0.9) { mgBad(st, 0.3, L('Слишком много дыма: пчёлы улетели!')); st.away = 3; st.S = 0.5; }
        return;
      }
      if (st.wasp && inR(x, y, st.wasp.x, st.wasp.y, 8)) { st.wasp = null; st.pts += 0.2; mgFlash(st, L('Оса прогнана'), true); return; }
      if (x > 10 && x < 90 && y > 30 && y < 78) st.A = Math.min(1, st.A + 0.05);   /* every poke at the hive disturbs the bees */
      const k = MG.hive.xs.findIndex(fx => Math.abs(x - fx) < 8 && y > 36 && y < 72);
      if (k < 0) return;
      const fr = st.frames[k];
      if (fr.f < 0.8) { st.A = Math.min(1, st.A + 0.1); st.streak = 0; mgFlash(st, L('Мало мёда'), false); return; }
      if (st.A >= 0.5) { mgBad(st, 0.5, L('Ужалила!')); st.A = Math.min(1, st.A + 0.2); return; }
      mgGood(st, 1, st.streak >= 2 ? L('Мёд!') : ''); fr.f = 0; st.A = Math.min(1, st.A + 0.08);
    },
    draw(c, st) {
      c.fillStyle = '#e8c15a'; rr(c, 12, 32, 76, 44, 4); c.fill();
      st.frames.forEach((fr, k) => {
        const x = MG.hive.xs[k]; c.fillStyle = '#7a4a22'; c.fillRect(x - 7, 36, 14, 36);
        c.fillStyle = '#fff3c4'; c.fillRect(x - 6, 37, 12, 34);
        const h = 34 * clamp(fr.f, 0, 1); c.fillStyle = fr.f >= 0.8 ? '#f2a516' : '#f7cf6a'; c.fillRect(x - 6, 71 - h, 12, h);
        if (fr.f >= 0.8) mgText(c, '✓', x, 33, 4, '#2f8a4d');
      });
      const n = st.away > 0 ? 2 : Math.round(4 + st.A * 14);   /* bees: more and busier when angry */
      for (let i = 0; i < n; i++) { const a = st.e * (2 + st.A * 6) + i * 1.7; circ(c, 50 + Math.cos(a) * (20 + (i % 5) * 6), 54 + Math.sin(a * 1.3) * 14, 1.2, '#2b2420'); }
      if (st.wasp) mgText(c, '🐝', st.wasp.x, st.wasp.y, 7, '#000');
      /* calm meter and smoke meter */
      c.fillStyle = 'rgba(0,0,0,.15)'; rr(c, 30, 81, 56, 3.5, 1.7); c.fill();
      c.fillStyle = st.A >= 0.5 ? '#ff5b4a' : '#6fd36a'; rr(c, 30, 81, 56 * st.A, 3.5, 1.7); c.fill(); c.fillStyle = '#2b2420'; c.fillRect(30 + 28, 80, 0.8, 5.5);
      mgText(c, L('Пчёлы злятся'), 58, 88, 3, '#7a4a22');
      mgBtn(c, 15, 84, 9, '#a3a9a5', false); circ(c, 15, 78 - st.S * 5, 2 + st.S * 3, 'rgba(240,240,240,.85)');
      mgText(c, L('Дым'), 15, 92, 3, '#7a4a22');
      if (st.away > 0) mgText(c, L('Пчёлы улетели…'), 50, 28, 3.6, '#c83c2d');
    },
  },
  pen: {
    EMO: { hen: '🐔', cow: '🐄', sheep: '🐑', pig: '🐖', horse: '🐴', fish: '🐟' },
    init(cx) {
      const st = Object.assign(mgBase(30, 12), { an: cx.an || 'hen', crop: cx.out, A: 0, items: [], spawn: 0.4, animals: [] });
      for (let i = 0; i < 5; i++) st.animals.push({ x: 15 + Math.random() * 70, y: 35 + Math.random() * 45, vx: 0, vy: 0, angry: 0 });
      return st;
    },
    update(st, dt) {
      if (mgTick(st, dt)) return true;
      st.A = Math.max(0, st.A - dt * 0.35);
      for (const a of st.animals) {
        if (Math.random() < dt * 0.8) { a.vx = (Math.random() - 0.5) * 16 * (1 + st.A); a.vy = (Math.random() - 0.5) * 10 * (1 + st.A); }
        a.x = clamp(a.x + a.vx * dt, 10, 90); a.y = clamp(a.y + a.vy * dt, 32, 86); a.angry = Math.max(0, a.angry - dt);
      }
      if (st.stage >= 1 && Math.random() < dt * 0.15 * st.stage) { const a = st.animals[Math.floor(Math.random() * st.animals.length)]; a.angry = 3; }
      if (st.A > 0.75) { mgBad(st, 0.5, L('Испугались!'), 1); st.items.length = 0; st.A = 0.4; }
      st.spawn -= dt;
      if (st.spawn <= 0 && !st.stall) {
        st.spawn = [0.9, 0.7, 0.55][st.stage];
        const a = st.animals[Math.floor(Math.random() * st.animals.length)], fragile = st.an === 'hen';
        st.items.push({ x: clamp(a.x + (Math.random() - 0.5) * 10, 8, 92), y: clamp(a.y + 6, 34, 88), life: (fragile ? [5, 4, 3] : [7, 6, 5])[st.stage], bad: st.stage === 2 && Math.random() < 0.2 });
      }
      for (const it of st.items) it.life -= dt;
      st.items = st.items.filter(it => it.life > 0);
      return false;
    },
    down(st, x, y) {
      if (st.stall) return;
      const i = st.items.findIndex(it => inR(x, y, it.x, it.y, 6));
      if (i >= 0) {
        const it = st.items[i]; st.items.splice(i, 1); st.A += 0.12;
        if (it.bad) { mgBad(st, 0.5, st.an === 'hen' ? L('Битое яйцо!') : L('Испорчено!')); return; }
        if (st.animals.some(a => a.angry > 0 && inR(it.x, it.y, a.x, a.y, 14))) { mgBad(st, 1, L('Брыкается!'), 0.8); return; }
        mgGood(st, 1, st.streak > 0 && st.streak % 5 === 4 ? L('Отлично!') : '');
        return;
      }
      const a = st.animals.find(q => inR(x, y, q.x, q.y, 7));
      if (a) { st.A = Math.max(0, st.A - 0.2); a.angry = 0; mgFlash(st, L('Спокойно…'), true); }
      else st.A += 0.1;   /* a jab at nothing still startles them */
    },
    draw(c, st) {
      c.fillStyle = st.an === 'fish' ? '#4aa3df' : st.an === 'pig' ? '#a98560' : st.an === 'hen' ? '#d9b779' : '#86c75a'; rr(c, 4, 28, 92, 62, 6); c.fill();
      for (const it of st.items) {
        c.globalAlpha = it.life < 1.2 ? 0.45 + 0.55 * Math.abs(Math.sin(it.life * 8)) : 1;
        drawItem(c, st.crop, it.x, it.y, 0.42);
        if (it.bad) { c.strokeStyle = '#5c4128'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(it.x - 3, it.y - 3); c.lineTo(it.x, it.y); c.lineTo(it.x - 1, it.y + 3); c.stroke(); circ(c, it.x, it.y, 4.5, 'rgba(90,110,60,.35)'); }
        c.globalAlpha = 1;
      }
      for (const a of st.animals) {
        mgText(c, MG.pen.EMO[st.an] || '🐔', a.x, a.y, 9, '#000');
        if (a.angry > 0) mgText(c, '💢', a.x + 5, a.y - 6, 5, '#000');
      }
      c.fillStyle = 'rgba(0,0,0,.15)'; rr(c, 22, 24, 56, 3, 1.5); c.fill();
      c.fillStyle = st.A > 0.55 ? '#ff5b4a' : '#6fd36a'; rr(c, 22, 24, 56 * clamp(st.A / 0.75, 0, 1), 3, 1.5); c.fill();
      mgText(c, L('Тревога'), 14, 25.5, 3, '#7a4a22');
    },
  },
};
MG.spin = { bands: MG.press.bands, init: cx => MG.press.init(Object.assign({}, cx, { spin: true })), update: (st, dt) => MG.press.update(st, dt), down: (st, x, y) => MG.press.down(st, x, y), up: st => MG.press.up(st), draw: (c, st) => MG.press.draw(c, st) };

/* ---------- opening, playing and finishing ---------- */
const MG_CSS = '#mini{position:fixed;inset:0;z-index:25;display:none;align-items:center;justify-content:center;padding:14px;background:rgba(14,32,20,.7)}' +
  '#mini.on{display:flex}#mini .mgb{width:min(92vw,460px);background:#fffaf0;border-radius:18px;padding:12px;box-shadow:0 10px 30px rgba(0,0,0,.35);color:#2b2420;font-family:system-ui,sans-serif}' +
  '#mini .mgt{display:flex;align-items:center;gap:8px;margin-bottom:6px}#mini .mgt b{flex:1;font-size:16px}#mini .mgt button{border:0;background:#eadfc8;border-radius:10px;width:34px;height:34px;font-size:16px;cursor:pointer}' +
  '#mini canvas{width:100%;height:auto;aspect-ratio:1/1;display:block;border-radius:12px;background:linear-gradient(#bfe6ff,#e9f7d6);touch-action:none}' +
  '#mini .mgs{font-style:normal;color:#e0a100;font-weight:800;font-size:13px;white-space:nowrap}#mini .mgnew{color:#c25a12;font-weight:800;min-height:1.2em}' +
  '#mini .mgr{margin-top:10px;text-align:center;font-size:15px;line-height:1.5}#mini .mgr button{margin-top:8px;border:0;background:#2f8a4d;color:#fff;border-radius:12px;padding:10px 18px;font-size:15px;cursor:pointer}';

function miniEl() {
  if (MINI.box) return MINI.box;
  const st = document.createElement('style'); st.textContent = MG_CSS; document.head.appendChild(st);
  const box = document.createElement('div'); box.id = 'mini';
  box.innerHTML = '<div class="mgb"><div class="mgt"><b></b><i class="mgs"></i><button type="button" aria-label="close">✕</button></div><canvas></canvas><div class="mgr"></div></div>';
  document.body.appendChild(box);
  box.querySelector('button').addEventListener('click', miniClose);
  const cv = box.querySelector('canvas'); MINI.cv = cv; MINI.c = cv.getContext('2d');
  /* pointer in the game's 100 x 100 space: down (tap or start of a hold/drag), move while held, up */
  const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100]; };
  const live = () => MINI.open && !MINI.done && MINI.st;
  cv.addEventListener('pointerdown', e => { if (!live()) return; try { cv.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } const g = MG[MINI.kind]; if (g.down) g.down(MINI.st, ...pt(e)); e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!live() || e.buttons === 0) return; const g = MG[MINI.kind]; if (g.move) g.move(MINI.st, ...pt(e)); });
  const up = e => { if (!live()) return; const g = MG[MINI.kind]; if (g.up) g.up(MINI.st, ...pt(e)); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('lostpointercapture', up);
  MINI.box = box; return box;
}

/* a tap on the farm: a workshop that is built and not on cooldown opens its game */
function onWorldTap(cx, cy) {
  if (!running || !S || UI.shopOpen || MINI.open || $('modal').classList.contains('on')) return;
  const wx = (cx - cam.sx) / cam.zoom + cam.x, wy = (cy - cam.sy) / cam.zoom + cam.y;
  if (PLC.on) { decoTap(wx, wy); return; }
  if (DOG.on && Math.hypot(wx - DOG.x, wy - (DOG.y - 12)) < 26) { dogPet(); return; }
  if (babyTap(wx, wy)) return;
  let best = null, bd = 1e9;
  for (const pr of allProcs()) {
    if (!pr.st.built) continue;
    const f = pr.fp;
    if (wx < f.x0 - 12 || wx > f.x1 + 12 || wy < f.y0 - 70 || wy > f.y1 + 12) continue;
    const d = Math.hypot(wx - (f.x0 + f.x1) / 2, wy - (f.y0 + f.y1) / 2);
    if (d < bd) { bd = d; best = pr; }
  }
  if (best) { openMini(best); return; }
  if (decoTap(wx, wy)) return;
  /* an animal pen: only when the player stands at it, so a tap meant for walking does not open it */
  for (const f of W.fields) {
    if (!f.c.animal || !S.ch[f.ch].unlocked || wx < f.x0 - 10 || wx > f.x1 + 10 || wy < f.y0 - 10 || wy > f.y1 + 10) continue;
    const px = clamp(P.x, f.x0, f.x1), py = clamp(P.y, f.y0, f.y1);
    if (Math.hypot(P.x - px, P.y - py) > 120) { toast(L('Подойди к загону, чтобы ухаживать за животными')); return; }
    openMini(penTarget(f)); return;
  }
}
/* a pen is played like a workshop: same cooldown store, key 'ch_f' */
function penTarget(f) { return { pen: true, ch: f.ch, k: 'f', f, name: CHAINS[f.ch].name, style: 'pen', outType: f.c.crop, zx: f.cx, zy: f.cy }; }

function openMini(pr) {
  const key = pr.ch + '_' + pr.k, now = Date.now(), last0 = (S.mg && S.mg[key]) || 0, last = last0 > now ? 0 : last0, wait = MG_COOLDOWN * 1000 - (now - last);   /* a clock set back never locks a workshop */
  if (wait > 0) { toast(L('Скоро снова: ') + Math.ceil(wait / 1000) + ' s'); return; }
  const box = miniEl();
  MINI.open = true; MINI.done = false; MINI.pr = pr; MINI.kind = craftOf(pr);
  MINI.st = MG[MINI.kind].init({ out: pr.outType || (pr.c && pr.c.it1) || 'bread', an: pr.pen ? pr.f.c.animal : null });
  const rec = mgRec(key);
  box.querySelector('b').textContent = pr.name + ' · ' + MG_TITLE[MINI.kind]() + (key === mgFeatured() ? ' · ×2' : '');
  box.querySelector('.mgs').textContent = starText(rec ? rec.s | 0 : 0) + (rec && rec.b ? '  ' + L('Рекорд: ') + rec.b + '%' : '');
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
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h);
  if (!MINI.done && MINI.st) { c.save(); c.setTransform(w / 100, 0, 0, h / 100, 0, 0); g.draw(c, MINI.st); mgHud(c, MINI.st, MINI.kind); c.restore(); }
  else if (MINI.done && MINI.res) { MINI.res.t = (MINI.res.t || 0) + dt; c.save(); c.setTransform(w / 100, 0, 0, h / 100, 0, 0); drawMgResult(c, MINI.res); c.restore(); }
  if (MINI.open) MINI.raf = requestAnimationFrame(miniFrame);
}

function miniFinish() {
  MINI.done = true;
  const st = MINI.st, q = clamp(st.pts / st.goal, 0, 1), pr = MINI.pr;
  /* early on income is tiny, so a level-based floor keeps the games worth playing; the score scales it all the way;
     a clean streak adds up to +50 % */
  const bonus = Math.min(0.5, 0.08 * st.best);
  const key = pr.ch + '_' + pr.k, feat = key === mgFeatured() ? 2 : 1, ms = mgRecord(key, st, q);
  const reward = Math.round(Math.max(10, Math.max(30 + 20 * (S.lv || 1), inc.rate * 30) * q * (1 + bonus)) * feat), xp = Math.round((2 + 10 * q) * (1 + bonus)) + 5 * ms.newStars;
  giftMoney(reward); addXP(xp, true);
  tend(pr);   /* tending the workshop cools it down (05_load.js) */
  S.mg = S.mg || {}; S.mg[pr.ch + '_' + pr.k] = Date.now(); saveGame();
  MINI.res = { q, reward, xp, bonus, best: st.best, stars: ms.s, pct: ms.pct, feat, newStars: ms.newStars, rec: ms.best, isRec: ms.record, t: 0 };
  S.stats.mgPlayed = (S.stats.mgPlayed | 0) + 1;
  const r = MINI.box.querySelector('.mgr');
  r.innerHTML = '<div></div><div class="mgnew"></div><button type="button">' + L('Закрыть') + '</button>';
  r.children[0].textContent = L('Результат: ') + ms.pct + '%' + (bonus > 0 ? ' · ' + L('серия +') + Math.round(bonus * 100) + '%' : '') + (feat > 1 ? ' · ×2' : '') + '.  ' + L('Заработано: ') + fmt(reward) + ' · XP +' + xp;
  r.children[1].textContent = ms.mastered ? (pr.pen ? L('Три звезды! Животные работают на 10% быстрее') : L('Три звезды! Мастерская работает на 10% быстрее'))
    : ms.newStars ? L('Новая звезда!') : ms.record ? L('Новый рекорд: ') + ms.pct + '%' : ms.s < 3 ? L('До следующей звезды: ') + [50, 80, 100][ms.s] + '%' + (ms.s === 2 ? L(', не больше 3 ошибок') : '') : '';
  r.querySelector('button').addEventListener('click', miniClose);
  MINI.box.querySelector('.mgs').textContent = '';
  if (ms.newStars) { Sfx.play('goal'); fxConfetti(pr.zx || pr.x, (pr.zy || pr.y) - 40, 18); }
  if (q >= 0.8) toast(L('Отличная работа!'), 'good');
}

function miniClose() {
  if (!MINI.open) return;
  MINI.open = false; MINI.st = null; cancelAnimationFrame(MINI.raf);
  if (MINI.box) MINI.box.classList.remove('on');
}

/* >>> 08_mini2.js */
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

/* >>> 08_ui.js */
/* ===== 08 ui: HUD, shop sheet, modals ===== */
const UI = {
  tg: null, coinX: 44, coinY: 36, camOx: 0, camOy: 0, dm: 0, tab: 'hero', shopOpen: false, mode: '1',
  sig: '', t: 0, last: {}, hintOn: true, shopHint: false,
  bump() {
    const b = $('moneyBox'); if (!b) return;
    const n = performance.now();
    if (n - (UI.bumpT || 0) < 120) return;
    UI.bumpT = n; b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
  },
  goalPulse() { const g = $('goal'); if (!g) return; g.classList.remove('done'); void g.offsetWidth; g.classList.add('done'); },
};
const TABS = [['hero', L('Герой')], ['farm', L('Ферма')], ['team', L('Команда')], ['biz', L('Бизнес')], ['gold', L('Золото')], ['prem', L('💎 Магазин')]];

function setText(id, v) {
  if (UI.last[id] === v) return;
  UI.last[id] = v;
  const e = $(id); if (e) e.textContent = v;
}
/* at most two toasts at a time; the same message again refreshes instead of stacking */
function toast(msg, kind) {
  const box = $('toasts'); if (!box) return;
  for (const o of [...box.children]) if (o.textContent === msg) o.remove();
  const d = document.createElement('div');
  d.className = 'toast ' + (kind || ''); d.textContent = msg;
  box.appendChild(d);
  while (box.children.length > 2) box.removeChild(box.firstChild);
  setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 3200);
}
/* big news gets the stage: the toasts step back while it shows */
function banner(title, sub, img) {   /* img: a picture above the title; '' only lifts the banner clear of the player */
  const b = $('banner'); if (!b) return;
  b.innerHTML = '<b></b><span></span>';
  b.firstChild.textContent = title; b.lastChild.textContent = sub || '';
  if (img) { const i = document.createElement('img'); i.alt = ''; i.src = img; b.prepend(i); }
  b.classList.toggle('hi', img !== undefined);
  b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
  document.body.classList.add('bannering'); clearTimeout(banner.t); banner.t = setTimeout(() => document.body.classList.remove('bannering'), 2500);
}

/* ---------- modal ---------- */
function showModal(title, body, buttons) {
  const box = $('mbox');
  box.innerHTML = '<h2></h2><div class="mb"></div><div class="mbtns"></div>';
  box.querySelector('h2').textContent = title;
  box.querySelector('.mb').innerHTML = body;
  const bt = box.querySelector('.mbtns');
  buttons.forEach(b => {
    const el = document.createElement('button');
    el.className = 'mbtn ' + (b.cls || '');
    el.textContent = b.label;
    el.addEventListener('click', () => { if (!b.keep) hideModal(); if (b.fn) b.fn(); });
    bt.appendChild(el);
  });
  $('modal').classList.add('on');
}
function hideModal() { $('modal').classList.remove('on'); }

/* installed app version, so it is clear which build is on the phone */
function appVer() {
  const a = window.BREAD_APP;
  return a && a.build ? L('<br>Версия: <b>') + 'v' + (a.version || '1.0.0') + ' · build ' + a.build + '</b>' : '';
}
function openMenu() {
  const on = S.sound;
  showModal(L('Меню'),
    langButtons() +
    L('<p class="how"><b>Как играть.</b> Беги по полю: коса срезает спелый урожай. Неси его на рынок. Копи монеты и вставай на светящиеся плиты, чтобы строить, нанимать помощников и открывать районы. В «Улучшениях» всё качается за монеты.</p>') +
    L('<p class="how">Стой на плите, пока она наполнится. Бонус-ящики дают ускорения. Прогресс сохраняется сам.</p>') +
    L('<p class="how">Нажми на цех, чтобы сыграть в мини-игру и заработать. Печи и котлы греются без присмотра: заглядывай к ним, иначе подгорит. Тяжёлые мешки замедляют. ⚡ Срочные заказы платят вдвое, 📦 большие просят два товара. Каждая область меняет правила.</p>') +
    '<p class="stat">' + regionNow().ic + ' <b>' + regionNow().name + '</b>: ' + regionModText() + '</p>' +
    L('<p class="stat">Уровень: <b>') + (S.lv || 1) + ' · ' + lvTitle(S.lv || 1) + L('</b><br>Всего заработано: <b>$') + fmt(S.totalEarned) + L('</b><br>Время в игре: <b>') + fmtDur(S.time) + L('</b><br>Золотых колосьев: <b>') + S.gold + L('</b><br>Сохранение: <b>') + cloudLine() + '</b>' + appVer() + '</p>',
    [
      ...(Monet.mode === 'demo' ? [{ label: EV.preview ? L('Выключить предпросмотр Хануки') : '🕎 ' + L('Предпросмотр Хануки (видишь только ты)'), fn: () => { EV.preview = !EV.preview; EV.shown = false; evTick(); } }] : []),
      { label: '🏆 ' + L('Достижения') + ' ' + achCount().join('/'), fn: () => setTimeout(openAch, 0) },
      { label: '📖 ' + L('Книга фермера'), fn: () => setTimeout(openAlbum, 0) },
      { label: L('Таблица лидеров'), fn: () => setTimeout(openBoard, 0) },
      ...(xferOn() ? [{ label: L('Перенести на другой телефон'), fn: () => setTimeout(xferMake, 0) }, { label: L('У меня есть код'), fn: () => setTimeout(xferAsk, 0) }] : []),
      { label: '💾 ' + L('Резервная копия'), fn: () => setTimeout(bkMake, 0) },
      { label: '📥 ' + L('Восстановить из копии'), fn: () => setTimeout(bkAsk, 0) },
      { label: on ? L('Звук: включён') : L('Звук: выключен'), keep: true, fn: () => { toggleSound(); openMenu(); } },
      { label: S.music !== false ? L('Музыка: включена') : L('Музыка: выключена'), keep: true, fn: () => { Sfx.init(); S.music = S.music === false; Sfx.music(S.music); saveGame(); openMenu(); } },
      ...(notifPlug() ? [{ label: S.notif !== false ? L('Уведомления: включены') : L('Уведомления: выключены'), keep: true, fn: () => { S.notif = S.notif === false; if (!S.notif) notifClear(); else { S.notifAsked = false; notifAsk(); } saveGame(); openMenu(); } }] : []),
      ...(canBuzz() ? [{ label: S.vib !== false ? L('Вибрация: включена') : L('Вибрация: выключена'), keep: true, fn: () => { S.vib = S.vib === false; if (S.vib) buzz('ok'); saveGame(); openMenu(); } }] : []),
      { label: L('Сбросить прогресс'), cls: 'danger', fn: () => setTimeout(confirmReset, 0) },
      { label: L('Закрыть'), cls: 'main' },
    ]);
}
/* ---------- leaderboard screen (data comes from the shared db; names are other people's input, so only textContent) ---------- */
function boardNote(box, text) {
  const p = document.createElement('p'); p.className = 'note'; p.textContent = text; box.appendChild(p);
}
function boardRow(rank, r, p, isMe) {
  const row = document.createElement('div');
  row.className = 'row' + (isMe ? ' me' : '') + (typeof rank === 'number' && rank <= 3 ? ' top' : '');
  const rk = document.createElement('span'); rk.className = 'rk'; rk.textContent = String(rank);
  const nm = document.createElement('span'); nm.className = 'nm';
  const name = p && typeof p.name === 'string' ? p.name : '';
  nm.textContent = isMe ? (name ? name + L(' (ты)') : L('Ты')) : (name || L('Игрок'));
  const sc = document.createElement('span'); sc.className = 'sc';
  const g = document.createElement('b'); g.textContent = '★ ' + r.gold;
  sc.appendChild(g); sc.appendChild(document.createTextNode('$' + fmt(r.earned)));
  row.appendChild(rk); row.appendChild(nm); row.appendChild(sc);
  return row;
}
function openBoard() {
  showModal(L('Таблица лидеров'), nameBox() + L('<p class="how">Сначала золотые колосья, потом всего заработано.</p><div class="lb"></div>'), [{ label: L('Закрыть'), cls: 'main' }]);
  const box = document.querySelector('#mbox .lb');
  nameInit(box);
  boardNote(box, L('Загружаю…'));
  boardLoad(box);
}
async function boardLoad(box) {
  const clear = () => { box.textContent = ''; };
  if (!Cloud.db || !Cloud.uid) { clear(); boardNote(box, window.Capacitor ? L('Таблица лидеров появится, когда игра подключится к интернету.') : L('Таблица работает, когда игра открыта в Claude под твоим аккаунтом. В этом окне её не видно.')); return; }
  let rows, ps = {}, owner = false;
  try {
    const snap = await Promise.race([
      Cloud.db.collection('board').orderBy('rank', 'desc').limit(50).get(),
      new Promise((_, rej) => setTimeout(() => rej({ code: 'timeout' }), 10000)),
    ]);
    const num = (v, max) => (typeof v === 'number' && isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);
    rows = snap.docs.map(d => { const o = d.data() || {}; return { id: d.id, gold: num(o.gold, 9999), earned: num(o.earned, 1e15) }; });
    rows.sort((a, b) => b.gold - a.gold || b.earned - a.earned);
    if (Cloud.user) {
      try { ps = await Cloud.user.profiles(rows.map(r => r.id)); } catch (e) { ps = {}; }
      try { owner = await Cloud.user.isOwner(); } catch (e) { owner = false; }
    }
  } catch (e) {
    if (box.isConnected) { clear(); boardNote(box, L('Не удалось загрузить таблицу. Закрой окно и открой её ещё раз.')); }
    return;
  }
  if (!box.isConnected) return;
  clear();
  const me = Cloud.uid;
  rows.forEach((r, i) => box.appendChild(boardRow(i + 1, r, ps[r.id], r.id === me)));
  if (!rows.some(r => r.id === me) && S.intro && !Board.off) {
    if (rows.length) { const gp = document.createElement('div'); gp.className = 'gap'; gp.textContent = '···'; box.appendChild(gp); }
    box.appendChild(boardRow('·', { gold: S.gold || 0, earned: Math.floor(S.totalEarned || 0) }, null, true));
  }
  if (!box.children.length) boardNote(box, L('Пока здесь никого нет.'));
  if (Board.off) boardNote(box, L('Ты видишь таблицу, но твой результат в неё не записывается: у твоего доступа нет права записи.'));
  else if (owner) boardNote(box, L('Друзья появятся здесь, если поделиться страницей и дать им доступ «Contributor» (может изменять данные).'));
}
function confirmReset() {
  showModal(L('Начать с нуля?'), L('<p class="how">Все деньги, постройки, помощники и золотые колосья будут удалены. Это нельзя отменить.</p>'), [
    { label: L('Да, сбросить'), cls: 'danger', fn: () => resetAll() },
    { label: L('Отмена'), cls: 'main' },
  ]);
}
function toggleSound() { S.sound = !S.sound; Sfx.set(S.sound); syncSoundBtn(); }
function syncSoundBtn() { const b = $('bSound'); if (b) b.textContent = S.sound ? '🔊' : '🔇'; }

function openPrestige() {
  const g = prestigeGain();
  if (g < 1) { toast(L('Заработай $') + fmt(PRESTIGE_BASE) + L(' за ферму, и получишь первый колос'), 'warn'); return; }
  showModal(L('Новая ферма?'),
    L('<p class="how">Ты получишь <b>+') + g + L('</b> золотых колосьев. Каждый даёт <b>+') + Math.round(PRESTIGE_BONUS * 100) + L('%</b> ко всему доходу навсегда.</p><p class="how">Деньги, постройки, помощники и улучшения сбросятся. Золото останется.</p>'),
    [{ label: L('Начать заново'), cls: 'gold', fn: () => { const got = doPrestige(); if (got) { setShop(false); banner(L('Новая ферма!'), '+' + got + L(' золотых колосьев')); Sfx.play('unlock'); fxConfetti(P.x, P.y - 40, 50); camSnap(); } } },
     { label: L('Ещё поиграю'), cls: 'main' }]);
}
function showOffline(sec, gain) {
  showModal(L('С возвращением!'),
    L('<p class="how">Тебя не было <b>') + fmtDur(sec) + L('</b>. Команда продолжала работать и заработала:</p><p class="big">$') + fmt(gain) + '</p>',
    adsOn() ? [{ label: L('📺 Удвоить: +$') + fmt(gain), cls: 'gold', fn: () => showAd(() => { giftMoney(gain); toast(L('Ещё +$') + fmt(gain) + '!', 'good'); coinsToHud(8, P.x, P.y - 40); }) }, { label: L('Забрать'), cls: 'main' }]
      : [{ label: L('Отлично!'), cls: 'gold' }]);
}

/* ---------- shop ---------- */
function setShop(open) {
  UI.shopOpen = open;
  document.body.classList.toggle('shop', open);
  const sh = $('sheet');
  sh.classList.toggle('open', open);
  $('bShop').classList.toggle('hide', open);
  if (open) { renderShop(); }
  layoutCam();
}
function layoutCam() {
  const sh = $('sheet');
  if (!UI.shopOpen) { UI.camOx = 0; UI.camOy = 0; return; }
  if (window.innerWidth >= 900) { UI.camOx = -(sh.offsetWidth + 16) / 2; UI.camOy = 0; }
  else { UI.camOx = 0; UI.camOy = (64 - sh.offsetHeight) / 2; }
}
function shopEntries() {
  const out = [], tab = UI.tab;
  if (tab === 'hero' || tab === 'biz') {
    UPG.filter(u => u.tab === tab && upgVisible(u)).forEach(u => out.push({ t: 'u', u }));
  } else if (tab === 'farm' || tab === 'team') {
    if (tab === 'team') {
      out.push({ t: 'sec', text: L('Вся команда') });
      UPG.filter(u => u.tab === 'team' && u.ch === undefined).forEach(u => out.push({ t: 'u', u }));
    }
    for (let i = CHAINS.length - 1; i >= 0; i--) {   /* newest district first: that is where the player is busy */
      const c = CHAINS[i];
      if (!S.ch[i].unlocked) continue;
      const list = UPG.filter(u => u.tab === tab && u.ch === i && upgVisible(u));
      const mix = tab === 'farm' && S.ch[i].procs[0].built;
      if (list.length || mix) out.push({ t: 'sec', text: c.ic + ' ' + c.name });
      if (mix) out.push({ t: 'mix', i, b2: S.ch[i].procs[1].built });
      list.forEach(u => out.push({ t: 'u', u }));
    }
  }
  return out;
}
const entryKey = e => e.t === 'sec' ? e.text : e.t === 'mix' ? 'mix' + e.i + (e.b2 ? 'b' : '') : e.u.id;
const MIXCOL = ['#8cc152', '#f2b52e', '#e0703a'];
const iconCache = {};
function itemIcon(t) {
  if (!iconCache[t]) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 56;
    drawItem(cv.getContext('2d'), t, 28, 28, 2.6);
    iconCache[t] = cv.toDataURL();
  }
  return iconCache[t];
}
const chainItems = c => [c.crop, c.it1, c.it2];
function mixCardHtml(i, b2) {
  const c = CHAINS[i], its = chainItems(c);
  let h = '<div class="mixc" data-ch="' + i + L('"><div class="mxh"><b>Что продавать</b><span class="mxv"></span></div><div class="mxbar">');
  for (let k = 0; k < 3; k++) h += '<i style="background:' + MIXCOL[k] + '"></i>';
  h += '</div>';
  for (let k = 0; k < 3; k++) {
    const note = k === 1 ? c.n1 : k === 2 ? (b2 ? c.n2 + (c.ex2 ? ' + ' + ITEMS[c.ex2].n.toLowerCase() : '') : L('нужна «') + c.n2 + '»') : L('сразу с поля');
    h += '<div class="mxr' + (k === 2 && !b2 ? ' off' : '') + '"><img alt="" src="' + itemIcon(its[k]) + '"><div class="mxn">' + ITEMS[its[k]].n + '<small>$' + fmt(ITEMS[its[k]].v) + ' · ' + note + '</small></div>' +
      '<input type="range" min="0" max="100" step="5" data-k="' + k + '" style="--c:' + MIXCOL[k] + '"><span class="mxp"></span></div>';
  }
  h += L('<div class="mxf">Помощники делят урожай в этой пропорции. Сырьё продаётся сразу, переработка дороже, но медленнее.</div></div>');
  return h;
}
function refreshMix(card) {
  const i = +card.dataset.ch, m = mixOf(i), c = CHAINS[i], its = chainItems(c);
  const bars = card.querySelectorAll('.mxbar i'), rows = card.querySelectorAll('.mxr');
  for (let k = 0; k < 3; k++) {
    bars[k].style.width = m[k] + '%';
    const inp = rows[k].querySelector('input');
    if (document.activeElement !== inp || !UI.mixDrag) inp.value = m[k];
    inp.style.setProperty('--p', m[k] + '%');
    rows[k].querySelector('.mxp').textContent = m[k] + '%';
  }
  /* product 2 cannot be made yet: its share is sold as product 1 */
  const b2 = S.ch[i].procs[1].built, eff = b2 ? m : [m[0], m[1] + m[2], 0];
  const per = (eff[0] * ITEMS[its[0]].v + eff[1] * ITEMS[its[1]].v + eff[2] * ITEMS[its[2]].v) / 100 * priceMult();
  card.querySelector('.mxv').textContent = '≈ $' + fmt(per) + L(' с 1 шт. урожая');
}
/* move one slider; the other two shares shrink or grow in proportion so the total stays 100% */
function mixMove(i, k, v) {
  const m = mixOf(i).slice();
  v = clamp(Math.round(v / 5) * 5, 0, 100);
  const a = (k + 1) % 3, b = (k + 2) % 3, rest = 100 - v, s = m[a] + m[b];
  let va;
  if (s <= 0) va = Math.round(rest / 2 / 5) * 5;
  else va = Math.round(rest * m[a] / s / 5) * 5;
  va = clamp(va, 0, rest);
  m[k] = v; m[a] = va; m[b] = rest - va;
  setMix(i, m);
}
function planBuy(u) {
  const l0 = lvl(u.id), room = u.max - l0;
  if (room <= 0) return { n: 0, cost: 0 };
  if (UI.mode === '1') return { n: 1, cost: u.costF(l0) };
  if (UI.mode === '10') { const n = Math.min(10, room); let c = 0; for (let i = 0; i < n; i++) c += u.costF(l0 + i); return { n, cost: c }; }
  let c = 0, n = 0;
  while (n < room) { const x = u.costF(l0 + n); if (c + x > S.money) break; c += x; n++; }
  return n === 0 ? { n: 1, cost: u.costF(l0) } : { n, cost: c };
}
function renderShop() {
  const tabs = $('tabs');
  const showGold = S.ch[1].unlocked || S.gold > 0 || S.prestiges > 0;
  if (UI.tab === 'gold' && !showGold) UI.tab = 'hero';
  if (UI.tab === 'prem' && !monetOn()) UI.tab = 'hero';
  tabs.innerHTML = '';
  TABS.forEach(([id, name]) => {
    if (id === 'gold' && !showGold) return;
    if (id === 'prem' && !monetOn()) return;
    const b = document.createElement('button');
    b.className = 'tab' + (UI.tab === id ? ' on' : ''); b.textContent = name; b.dataset.tab = id;
    tabs.appendChild(b);
  });
  $('modes').style.display = UI.tab === 'gold' || UI.tab === 'prem' ? 'none' : '';
  const list = $('list');
  list.scrollTop = 0;
  if (UI.tab === 'prem') { list.innerHTML = premHtml(); UI.sig = 'prem'; refreshPrem(); return; }
  if (UI.tab === 'gold') {
    const g = prestigeGain();
    list.innerHTML = '<div class="gold"><div class="gbig">🌟 ' + S.gold + L('</div><div class="gcap">золотых колосьев · +') + Math.round(PRESTIGE_BONUS * S.gold * 100) + L('% к доходу</div>') +
      L('<p>Начни новую ферму, и каждый колос навсегда добавит <b>+') + Math.round(PRESTIGE_BONUS * 100) + L('%</b> ко всему доходу. Деньги, постройки и улучшения сбросятся, золото останется.</p>') +
      L('<div class="gnext">Сейчас можно получить: <b>+') + g + '</b></div>' +
      L('<div class="gneed">Заработано на этой ферме: $') + fmt(S.runEarned) + L('<br>Следующий колос при $') + fmt((g + 1) * (g + 1) * PRESTIGE_BASE) + '</div>' +
      '<button class="buy bigb' + (g < 1 ? ' no' : '') + L('" id="bPrestige">Начать новую ферму</button></div>') +
      L('<div class="sec">Золотая лавка · свободно 🌟 <span id="gFree"></span></div>') +
      L('<div class="gnote">Покупки остаются навсегда, на всех новых фермах. Бонус +') + Math.round(PRESTIGE_BONUS * 100) + L('% за каждый колос при этом не уменьшается.</div>') +
      PERKS.map(p => '<div class="card perk" data-perk="' + p.id + '"><div class="ic">' + p.ic + '</div><div class="mid"><div class="nm">' + p.name + '<span class="lv"></span></div><div class="ef"></div><div class="bar"><i></i></div></div><button class="buy gb"><b></b></button></div>').join('');
    UI.sig = 'gold';
    refreshShop();
    return;
  }
  const items = shopEntries();
  UI.sig = UI.tab + '|' + items.map(entryKey).join(',');
  let html = '';
  items.forEach(e => {
    if (e.t === 'sec') html += '<div class="sec">' + e.text + '</div>';
    else if (e.t === 'mix') html += mixCardHtml(e.i, e.b2);
    else html += '<div class="card" data-id="' + e.u.id + '"><div class="ic">' + e.u.ic + '<em>?</em></div><div class="mid"><div class="nm">' + e.u.name + '<span class="lv"></span></div><div class="ef"></div><div class="bar"><i></i></div></div><button class="buy"><i class="coin s"></i><b></b></button></div>';
  });
  if (!html) html = L('<div class="empty">Пока улучшать нечего. Строй и открывай новое!</div>');
  list.innerHTML = html;
  refreshShop();
}
function refreshShop() {
  if (!UI.shopOpen) return;
  if (UI.tab === 'prem') { refreshPrem(); return; }
  if (UI.tab === 'gold') {
    const b = $('bPrestige'); if (b) b.classList.toggle('no', prestigeGain() < 1);
    setText('gFree', String(goldFree()));
    $('list').querySelectorAll('.perk').forEach(card => {
      const p = PERKM[card.dataset.perk], l = plvl(p.id), maxed = l >= p.max;
      card.querySelector('.lv').textContent = L('ур. ') + l + '/' + p.max;
      card.querySelector('.ef').textContent = p.desc + ': ' + (maxed ? p.f(p.val(l)) + L(' · максимум') : p.f(p.val(l)) + '' + ARW + '' + p.f(p.val(l + 1)));
      card.querySelector('.bar i').style.width = (l / p.max * 100) + '%';
      const btn = card.querySelector('.buy');
      if (maxed) { btn.className = 'buy gb done'; btn.querySelector('b').textContent = L('МАКС'); }
      else { btn.className = 'buy gb' + (goldFree() >= perkCost(p.id) ? '' : ' no'); btn.querySelector('b').textContent = '🌟 ' + perkCost(p.id); }
    });
    return;
  }
  const items = shopEntries();
  const sig = UI.tab + '|' + items.map(entryKey).join(',');
  if (sig !== UI.sig) { const st = $('list').scrollTop; renderShop(); $('list').scrollTop = st; return; }
  $('list').querySelectorAll('.mixc').forEach(refreshMix);
  $('list').querySelectorAll('.card[data-id]').forEach(card => {
    const u = UPGM[card.dataset.id], l = lvl(u.id), maxed = l >= u.max, plan = planBuy(u);
    card.querySelector('.lv').textContent = u.hire ? l + '/' + u.max : L('ур. ') + l + '/' + u.max;
    card.querySelector('.ef').textContent = u.hire ? u.desc + (maxed ? L(' · максимум') : '') : maxed ? u.f(u.val(l)) + L(' · максимум') : u.f(u.val(l)) + '' + ARW + '' + u.f(u.val(l + plan.n));
    card.querySelector('.bar i').style.width = (l / u.max * 100) + '%';
    card.classList.toggle('nw', !seen(upgKey(u.id)) && !maxed);
    const btn = card.querySelector('.buy');
    if (maxed) { btn.className = 'buy done'; btn.querySelector('b').textContent = L('МАКС'); btn.querySelector('.coin').style.display = 'none'; }
    else {
      btn.className = 'buy' + (S.money >= plan.cost ? '' : ' no');
      btn.querySelector('.coin').style.display = '';
      btn.querySelector('b').textContent = (plan.n > 1 ? '×' + plan.n + ' ' : '') + fmt(plan.cost);
    }
  });
}
/* bought: the card bounces, the new value flies up, and a sparkle shows on the farm */
function upgPop(card, u, n) {
  card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop');
  const f = document.createElement('div'); f.className = 'flt';
  f.textContent = u.hire ? '+' + n : u.f(u.val(lvl(u.id)));
  card.appendChild(f); setTimeout(() => f.remove(), 950);
  const tg = u.ch !== undefined && u.tab === 'farm' ? W.fields[u.ch] : null;
  const x = tg ? tg.cx : P.x, y = tg ? tg.cy - 40 : P.y - 60;
  fxConfetti(x, y, 10);
  ftext(x, y - 20, u.ic + ' ' + (u.hire ? '+' + n : u.f(u.val(lvl(u.id)))), { color: '#e8ffd9', size: 18, life: 1.3 });
}
function hasAffordable() {
  for (const p of PERKS) if (plvl(p.id) < p.max && goldFree() >= perkCost(p.id)) return true;
  for (const u of UPG) {
    if (!upgVisible(u) || upgMaxed(u.id)) continue;
    if (S.money >= upgCost(u.id)) return true;
  }
  return false;
}

/* ---------- boosts chips ---------- */
function updateChips() {
  const box = $('boosts');
  let sig = '';
  for (const k in BO) if (BO[k] > 0) sig += k + Math.ceil(BO[k]);
  if (FAIR.left > 0) sig += 'fair' + FAIR.item + Math.ceil(FAIR.left);
  const wx = wxChip(); sig += wx;
  if (sig === UI.last.chips) return;
  UI.last.chips = sig;
  let html = wx;
  if (FAIR.left > 0) html += L('<div class="chip">🎪 Ярмарка: ') + ITEMS[FAIR.item].n + ' ×3<b>' + Math.ceil(FAIR.left) + '</b></div>';
  for (const k in BO) if (BO[k] > 0) html += '<div class="chip">' + BOOSTS[k].ic + ' ' + BOOSTS[k].name + '<b>' + Math.ceil(BO[k]) + '</b></div>';
  box.innerHTML = html;
}

/* ---------- per-frame ---------- */
function uiSlow() {
  evTick();
  dailyTick();
  introTick();
  achCheck();
  fitCheck(); albHud();
  setText('rate', '+' + fmt(inc.rate) + L('/с'));
  const gi = goalInfo();
  UI.tg = gi.tg;
  const gt = $('goalText');
  let txt2 = gi.text;
  if (gi.prog) txt2 += ' (' + fmt(gi.prog[0]) + '/' + fmt(gi.prog[1]) + ')';
  setText('goalText', txt2);
  setText('goalLbl', L('ЗАДАНИЕ') + (gi.xp ? ' · ⭐ +' + gi.xp + ' XP' : ''));
  lvHud();
  const gp = gi.prog ? clamp(gi.prog[0] / gi.prog[1], 0, 1) : 0;
  const bar = $('goalBar'); if (bar) bar.style.width = (gp * 100) + '%';
  $('bShop').classList.toggle('pulse', gi.ui === 'shop' && !UI.shopOpen);
  $('shopDot').style.display = hasAffordable() ? 'block' : 'none';
  updateChips();
  $('bAdHud').classList.toggle('on', !!adOffer());
  const coin = $('moneyBox').querySelector('.coin');
  if (coin) { const r = coin.getBoundingClientRect(); UI.coinX = r.left + r.width / 2; UI.coinY = r.top + r.height / 2; }
  if (UI.shopOpen) refreshShop();
  if (UI.hintOn && (S.stats.harvested > 0 || S.time > 30)) { UI.hintOn = false; $('hint').classList.add('off'); }
}
function uiFrame(dt) {
  UI.dm += (S.money - UI.dm) * Math.min(1, dt * 10);
  if (Math.abs(S.money - UI.dm) < 0.5) UI.dm = S.money;
  setText('money', fmt(UI.dm));
  rushHud();
  UI.t += dt;
  if (UI.t > 0.25) { UI.t = 0; uiSlow(); }
}

function uiInit() {
  i18nDom();
  document.addEventListener('click', e => { const b = e.target.closest('.langs .lg'); if (b) setLang(b.dataset.lang); });
  $('bShop').addEventListener('click', () => { Sfx.init(); setShop(true); });
  $('bAdHud').addEventListener('click', () => { Sfx.init(); adIncomeBoost(); });
  $('bClose').addEventListener('click', () => setShop(false));
  $('bSound').addEventListener('click', () => { Sfx.init(); toggleSound(); });
  $('bMenu').addEventListener('click', () => { Sfx.init(); openMenu(); });
  $('bLevel').addEventListener('click', e => { e.stopPropagation(); Sfx.init(); openLevel(); });
  $('bRush').addEventListener('click', () => { Sfx.init(); rushStart(); });
  $('bBook').addEventListener('click', () => { Sfx.init(); openAlbum(S.albNew ? 'gold' : S.fitNew ? 'fit' : known(2) && !S.decoSeen ? 'deco' : 'gold'); });
  decoBind();
  $('bEvent').addEventListener('click', () => { Sfx.init(); openEvent(); });
  $('modal').addEventListener('click', e => { if (e.target === $('modal')) hideModal(); });
  $('tabs').addEventListener('click', e => {
    const b = e.target.closest('.tab'); if (!b) return;
    UI.tab = b.dataset.tab; renderShop();
  });
  $('modes').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    UI.mode = b.dataset.m;
    $('modes').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    refreshShop();
  });
  $('list').addEventListener('click', e => {
    if (e.target.closest('#bPrestige')) { openPrestige(); return; }
    if (e.target.closest('#bAd')) { if (BO.ad <= 0) adIncomeBoost(); return; }
    if (e.target.closest('#bRestore')) { monetRestore(); return; }
    const pb = e.target.closest('.pbuy');
    if (pb) { monetBuy(pb.closest('.prm').dataset.prod); return; }
    const ic = e.target.closest('.card[data-id] .ic');
    if (ic) { Sfx.init(); introExplain(UPGM[ic.closest('.card').dataset.id]); return; }
    const btn = e.target.closest('.buy'); if (!btn) return;
    const pc = btn.closest('.perk');
    if (pc) {
      if (buyPerk(pc.dataset.perk)) { Sfx.play('buy'); saveGame(); fxConfetti(P.x, P.y - 40, 14); }
      else { Sfx.play('err'); btn.classList.remove('shake'); void btn.offsetWidth; btn.classList.add('shake'); }
      refreshShop(); return;
    }
    const card = btn.closest('.card'); if (!card || !card.dataset.id) return;
    const u = UPGM[card.dataset.id];
    if (upgMaxed(u.id)) return;
    const plan = planBuy(u);
    if (S.money < plan.cost) { Sfx.play('err'); btn.classList.remove('shake'); void btn.offsetWidth; btn.classList.add('shake'); return; }
    for (let i = 0; i < plan.n; i++) buyUpg(u.id, false);
    Sfx.play('buy');
    upgPop(card, u, plan.n);
    introUpg(u);
    if (navigator.vibrate) { try { navigator.vibrate(12); } catch (er) { /* ignore */ } }
    refreshShop();
  });
  $('list').addEventListener('input', e => {
    const inp = e.target.closest('.mixc input'); if (!inp) return;
    const card = inp.closest('.mixc');
    UI.mixDrag = true;
    mixMove(+card.dataset.ch, +inp.dataset.k, +inp.value);
    refreshMix(card);
    card.querySelectorAll('input').forEach(x => { if (x !== inp) x.value = mixOf(+card.dataset.ch)[+x.dataset.k]; });
  });
  $('list').addEventListener('change', e => {
    const inp = e.target.closest('.mixc input'); if (!inp) return;
    UI.mixDrag = false; inp.value = mixOf(+inp.closest('.mixc').dataset.ch)[+inp.dataset.k];
    Sfx.play('tick'); saveGame();
  });
  window.addEventListener('resize', () => { resize(); layoutCam(); });
  syncSoundBtn();
}

/* >>> 09_intro.js */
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

/* >>> 09_pace.js */
/* ===== 09 pace: one thing at a time =====
   Crows, the fox, treasure, the weather and the fair used to start whenever their own timer ran out, often together.
   Now a timer that runs out only asks for its turn: an event starts when no other one is running and PACE_GAP seconds of
   peace have passed, and the one that has waited longest goes first. Bonus crates may still drop in between, but not
   while there is something to rescue. A rush is never interrupted by a new event.
   New things also arrive step by step with the districts, and each explains itself once with a card (09_intro.js):
   the opening - mini-games, the rush, crates, the dog, golden finds, about a minute apart; 2nd district - crows, treasure, the fair; 3rd - rain, storms, decorations; 4th - heat waves; animal pens - fox, babies.
   Cards about things that are not urgent keep PACE_CARD seconds apart. Not saved, apart from S.seen. */
const PACE_GAP = 25, PACE_CARD = 45;
const PACE = { gap: 0, card: 0, want: {} };
const known = n => !!(S.ch[n] && S.ch[n].unlocked) || S.prestiges > 0;   /* a second farm knows it all */
const played = s => S.time >= s || known(1);   /* the opening: seconds of play, or the second district if the player is quicker */
const paceUrgent = () => PEST.flock.on || (PEST.fox.on && PEST.fox.st !== 'flee') || WX.type === 'storm' || WX.type === 'heat';
const paceBusy = () => paceUrgent() || !!WX.type || TREAS.on || FAIR.left > 0;
function paceReset() { PACE.gap = 0; PACE.card = 0; PACE.want = {}; }
function paceTick(dt) {
  if (PACE.card > 0) PACE.card -= dt;
  if (paceBusy()) PACE.gap = PACE_GAP; else if (PACE.gap > 0) PACE.gap -= dt;
  for (const k in PACE.want) PACE.want[k] += dt;
}
/* an event asks to start; asking again every frame keeps its place in the queue */
function paceAsk(k) {
  if (PACE.want[k] === undefined) PACE.want[k] = 0;
  if (RUSH.on || PACE.gap > 0 || paceBusy()) return false;
  for (const o in PACE.want) if (o !== k && PACE.want[o] > PACE.want[k]) return false;
  delete PACE.want[k];
  return true;
}
/* a card that can wait: true at most once every PACE_CARD seconds, in a quiet moment */
function paceCard() {
  if (PACE.card > 0 || RUSH.on || paceUrgent() || UI.shopOpen || MINI.open || PLC.on) return false;
  PACE.card = PACE_CARD;
  return true;
}

/* ---------- scenes ---------- */
const iTap = (c, x, y, t) => { const p = iloop(t, 1.3), k = p < 0.4 ? 1 - p / 0.4 * 0.2 : 0.8 + (p - 0.4) / 0.6 * 0.2; c.strokeStyle = 'rgba(255,255,255,' + (1 - p).toFixed(2) + ')'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 8 + p * 20, 0, TAU); c.stroke(); txt(c, '👆', x + 4, y + 13, 26 * k, '#fff', null); };
const iShade = (c, col) => { c.fillStyle = col; c.fillRect(0, 0, IW, IH); };
const iDog = (x, y, st, happy) => ({ x, y, face: 1, walk: T.t, st, bark: 0, happy: happy ? 1 : 0 });
const iBig = (c, x, y, s, fn) => { c.save(); c.translate(x, y); c.scale(s, s); fn(); c.restore(); };
const PSCENE = {
  mini: (c, t) => { iBg(c); iProc(c, 0, 0, 110, 128, 0.95, t); iTap(c, 112, 84, t); const p = iloop(t, 2.6); iPop(c, 205, 120, p); for (let i = 0; i < 3; i++) { star5(c, 185 + i * 30, 66 - (i === 1 ? 8 : 0), 12); c.fillStyle = p * 3.4 > i + 0.4 ? '#ffc21a' : 'rgba(255,255,255,.6)'; c.fill(); } },
  rush: (c, t) => { iBg(c); iSoil(c, 200, 124, 160, CHAINS[0].crop, t); const x = 60 + iloop(t, 1.5) * 200; for (let i = 1; i < 6; i++) circ(c, x - i * 13, 112 - i % 2 * 9, 6 - i, 'rgba(255,210,63,.8)'); ell(c, x, 130, 34, 13, 'rgba(255,210,63,.35)'); iMan(c, x, 132, HERO, true, 1, [CHAINS[0].it2, CHAINS[0].it2, CHAINS[0].it2], 1.2); circ(c, 38, 40, 23, '#fff'); circ(c, 38, 40, 20, '#ffc72c'); txt(c, '⚡', 38, 41, 24, '#7a3d00', null); iTag(c, '×2', 38, 70, '#ff8a3d'); },
  dog: (c, t) => { iBg(c); iMan(c, 105, 134, HERO, false, 1, [], 1.25); iBig(c, 185, 134, 1.7, () => drawDog(c, iDog(0, 0, 'sit', true), t)); const p = iloop(t, 1.6); txt(c, '❤️', 196 + Math.sin(t * 3) * 5, 74 - p * 26, 18 * (1 - p * 0.5), '#fff', null); },
  dig: (c, t) => { iBg(c); const p = iloop(t, 3.4); iBig(c, 180, 132, 1.5, () => { const k = [TREAS.x, TREAS.y, TREAS.dig]; TREAS.x = TREAS.y = 0; TREAS.dig = p > 0.5 ? Math.min(1, (p - 0.5) * 3) : 0; drawTreasure(c, t); [TREAS.x, TREAS.y, TREAS.dig] = k; }); iBig(c, 120, 136, 1.5, () => drawDog(c, iDog(0, 0, 'dig'), t)); const x = 260 - 50 * ie(Math.min(1, p * 2)); iMan(c, x, 138, HERO, p < 0.5, -1, [], 1.15); if (p > 0.83) iPop(c, 180, 100, (p - 0.83) * 5.8, 1.4); },
  gold: (c, t) => { iBg(c); iMan(c, 80, 136, HERO, false, 1, [], 1.25); c.save(); c.translate(195, 74); c.rotate(t * 0.5); c.fillStyle = 'rgba(255,214,80,.4)'; for (let i = 0; i < 10; i++) { c.rotate(TAU / 10); c.beginPath(); c.moveTo(0, 0); c.lineTo(78, -11); c.lineTo(78, 11); c.closePath(); c.fill(); } c.restore(); circ(c, 195, 74, 41, '#ffc72c'); circ(c, 195, 74, 36, '#fff8dc'); c.drawImage(goldIcon([CHAINS[0].crop, CHAINS[0].it2, CHAINS[1].it2][Math.floor(t / 1.2) % 3], true), 165, 44 + Math.sin(t * 3) * 2, 60, 60); iTag(c, '+1%', 195, 126, '#2fa35a'); },
  deco: (c, t) => { iBg(c); iBig(c, 82, 136, 1.05, () => drawDeco(c, 'gazebo', 0, 0)); iBig(c, 222, 140, 1.05, () => drawDeco(c, 'fountain', 0, 0)); iBig(c, 158, 146, 1.2, () => drawDeco(c, 'flowers', 0, 0)); iBig(c, 278, 132, 1.1, () => drawDeco(c, 'lantern', 0, 0)); iTag(c, '+1%', 158, 40, '#e0568f'); },
  crow: (c, t) => { iBg(c); iSoil(c, 105, 126, 170, CHAINS[0].crop, t); const p = iloop(t, 3.6), off = p > 0.62 ? (p - 0.62) / 0.38 : 0; [[60, 0], [112, 1.3], [158, 2.2]].forEach(([x, h]) => iBig(c, x - off * 60, 122 - off * 130, 1.45, () => drawCrow(c, { x: 0, y: 0, z: off ? 5 : 0, st: off ? 'off' : 'peck', ph: t + h, face: off ? -1 : 1 }, t))); iMan(c, 285 - 90 * ie(Math.min(1, p / 0.62)), 138, HERO, p < 0.62, -1, [], 1.15); if (off) iPop(c, 200, 92, off, 1.2); },
  fox: (c, t) => { iBg(c); iSoil(c, 215, 126, 150, CHAINS.find(x => x.animal === 'hen').crop, t); iShade(c, 'rgba(20,34,80,.5)'); circ(c, 38, 28, 13, '#fff6d0'); circ(c, 44, 24, 12, '#5f7fa8'); const p = iloop(t, 3.8), f = p > 0.6; iBig(c, f ? 105 - (p - 0.6) * 420 : 30 + p * 125, 140, 1.5, () => drawFox(c, { x: 0, y: 0, st: f ? 'flee' : 'sneak', ph: t, face: f ? -1 : 1 })); if (p > 0.4) iMan(c, 285 - Math.min(1, (p - 0.4) * 5) * 105, 142, HERO, p < 0.6, -1, [], 1.1); },
  storm: (c, t) => { iBg(c); iSoil(c, 165, 122, 210, CHAINS[0].crop, t); const p = iloop(t, 4), k = clamp((p - 0.3) / 0.25, 0, 1); iShade(c, 'rgba(28,42,74,.36)'); if (k > 0) { rr(c, 58, 94, 214 * k, 40, 6); c.fillStyle = 'rgba(62,142,208,.88)'; c.fill(); for (let i = 0; i < 6 * k; i++) { c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(66 + i * 35, 94, 12, 40); } } c.strokeStyle = 'rgba(210,228,255,.7)'; c.lineWidth = 1.6; c.beginPath(); for (let i = 0; i < 34; i++) { const y = (i * 47 + t * 330) % 175 - 10, x = (i * 71 - t * 90 % 330 + 660) % 330; c.moveTo(x, y); c.lineTo(x - 5, y + 11); } c.stroke(); txt(c, '⛈️', 255, 30, 34, '#fff', null); iMan(c, 20 + 34 * Math.min(1, p * 4), 146, HERO, p < 0.25, 1, [], 1.1); if (k >= 1) txt(c, '✓', 165, 112, 30, '#fff', 'rgba(20,60,100,.8)'); },
  heat: (c, t) => { iBg(c); iShade(c, 'rgba(255,150,40,.24)'); circ(c, 262, 28, 20 + Math.sin(t * 3) * 2, '#ffd23f'); iProc(c, 0, 1, 130, 130, 0.95, t); const p = iloop(t, 4), h = p < 0.6 ? 0.3 + p : Math.max(0.05, 0.9 - (p - 0.6) * 4); c.fillStyle = 'rgba(20,32,24,.75)'; rr(c, 90, 20, 80, 13, 6); c.fill(); c.fillStyle = h > 0.6 ? '#ff5b3a' : h > 0.35 ? '#ffb02e' : '#5bd46b'; rr(c, 92, 22, Math.max(6, 76 * h), 9, 4); c.fill(); iMan(c, 285 - 70 * ie(clamp((p - 0.3) / 0.3, 0, 1)), 142, HERO, p > 0.3 && p < 0.6, -1, [], 1.15); },
  baby: (c, t) => { iBg(c); const p = iloop(t, 3.4), hap = p > 0.6; iBig(c, 175, 138, 2.1, () => drawBaby(c, 'cow', { x: 0, y: 0, face: -1, wk: 0, moving: false, hop: hap ? iloop(t, 0.6) : 0, joy: hap ? 1 : 0, k: hap ? 0 : clamp((p - 0.3) / 0.3, 0, 1) }, { n: 0, c: 0, w: hap ? 9 : 0 }, t)); iMan(c, 40 + 60 * ie(Math.min(1, p / 0.3)), 142, HERO, p < 0.3, 1, [], 1.25); if (hap) for (let i = 0; i < 3; i++) txt(c, '❤️', 150 + i * 26, 80 - iloop(t + i * 0.4, 1.2) * 34, 14, '#fff', null); },
};
const pcard = (ic, title, scene, steps) => () => ({ tag: L('Новое!'), title: ic + ' ' + title, scene: PSCENE[scene], steps });
/* old: how to tell that a player from before these cards has already met it */
INTROS.push(
  { id: 'p_crow', when: () => PEST.flock.on && PEST.flock.landed, delay: 0.2, old: () => (S.stats.scared | 0) + (S.stats.pecked | 0) > 0, card: pcard('🐦‍⬛', L('Вороны'), 'crow', [['🌾', L('Вороны прилетают клевать спелый урожай')], ['🏃', L('Беги к ним: улетят, как только подойдёшь')], ['💰', L('За это дают монеты')]]) },
  { id: 'p_fox', when: () => PEST.fox.on && PEST.fox.st === 'sneak', delay: 0.6, old: () => (S.stats.foxStole | 0) > 0, card: pcard('🦊', L('Лиса'), 'fox', [['🌙', L('Ночью лиса крадётся к загонам')], ['🐶', L('Бублик лает и задерживает её')], ['🏃', L('Прогони её, пока она не утащила добычу')]]) },
  { id: 'p_storm', when: () => WX.type === 'storm', delay: 1.6, old: () => life('wx') > 0, card: pcard('⛈️', L('Гроза'), 'storm', [['⚠️', L('Сначала предупреждение, потом молнии бьют по урожаю')], ['🏃', L('Постой на каждом мигающем поле: оно накроется')], ['🌱', L('После дождя всё растёт быстрее')]]) },
  { id: 'p_heat', when: () => WX.type === 'heat', delay: 1.6, old: () => life('wx') > 1, card: pcard('🥵', L('Жара'), 'heat', [['🔥', L('Печи греются втрое быстрее')], ['🏃', L('Подойди к печи, чтобы она остыла')], ['💰', L('В жару покупатели дают больше чаевых')]]) },
  { id: 'p_baby', when: () => { for (const k in S.baby) if (babyPen(k) && babyWants(S.baby[k])) return true; return false; }, delay: 0.3, old: () => life('baby') > 0, card: pcard('🍼', L('Малыш'), 'baby', [['💭', L('Облачко показывает, чего он хочет')], ['🧍', L('Постой рядом секунду')], ['📈', L('После четырёх раз он вырастет, а загон станет работать быстрее')]]) },
  { id: 'p_dig', when: () => TREAS.on, delay: 1, old: () => life('dig') > 0, card: pcard('🐾', L('Клад'), 'dig', [['🐶', L('Бублик учуял клад: беги за ним')], ['⛏️', L('Постой на месте клада, чтобы выкопать')], ['💰', L('Внутри монеты или золотая находка')]]) },
  { id: 'p_mini', when: () => S.ch[0].procs[0].built && played(100) && paceCard(), delay: 0.3, old: () => (S.stats.mgPlayed | 0) > 0, card: pcard('🎮', L('Мини-игры'), 'mini', [['👆', L('Нажми на любой цех, чтобы сыграть')], ['⭐', L('Три звезды: цех работает на 10% быстрее')], ['💰', L('Каждая игра приносит монеты')]]) },
  { id: 'p_rush', when: () => RUSH.ready && paceCard(), delay: 0.4, old: () => life('rush') > 0, card: pcard('⚡', L('Аврал'), 'rush', [['🧺', L('Работа своими руками заряжает молнию')], ['⚡', L('Нажми на неё: 12 секунд скорости')], ['💰', L('Всё, что продашь сам, стоит вдвое больше')]]) },
  { id: 'p_dog', when: () => DOG.on && paceCard(), delay: 0.3, old: () => S.dogMet && known(1), card: pcard('🐶', L('Пёс Бублик'), 'dog', [['🐾', L('Бублик теперь живёт на ферме и ходит за тобой')], ['❤️', L('Нажми на него, чтобы погладить')]]) },
  { id: 'p_gold', when: () => albCount() > 0 && paceCard(), delay: 3, old: () => albCount() > 0, card: pcard('📖', L('Золотые находки'), 'gold', [['✨', L('Изредка попадаются золотые товары')], ['📈', L('Каждый новый: +1% к доходу навсегда')], ['📖', L('Все они в книге фермера внизу экрана')]]) },
  { id: 'p_deco', when: () => (S.ch[2].procs[0].built || S.prestiges > 0) && paceCard(), delay: 0.5, old: () => !!S.decoSeen, card: pcard('🏡', L('Украшения'), 'deco', [['📖', L('Открой книгу фермера, вкладка «Декор»')], ['🌿', L('Ставь украшения на любую свободную траву')], ['💰', L('Уютная ферма: покупатели дают больше чаевых')]]) },
);

/* >>> 40_monet.js */
/* ===== 40 monetization: rewarded ads + premium shop =====
   Real only inside the mobile app: Capacitor with the AdMob and RevenueCat (Purchases) plugins,
   ids injected by the app build as window.BREAD_APP (see app/monet.config.json).
   On the Claude page the owner gets a labelled demo mode (free pretend purchases) to try the screens;
   other players in a browser see none of it. Bought ears only feed the Golden shop: they never raise
   the leaderboard or the +20% income bonus, so the leaderboard stays fair. */
const PROD = [
  { id: 'income_x2', kind: 'perm', flag: 'x2', ic: '🏆', name: L('Золотой амбар'), desc: L('Весь доход ×2 навсегда, на всех фермах'), demo: '$2.99' },
  { id: 'managers', kind: 'perm', flag: 'mgr', ic: '👔', name: L('Все управляющие'), desc: L('Управляющий в каждом районе бесплатно, на всех фермах'), demo: '$3.99' },
  { id: 'ears_10', kind: 'ears', n: 10, ic: '🌟', name: L('Горсть колосьев'), desc: L('+10 колосьев для Золотой лавки'), demo: '$0.99' },
  { id: 'ears_60', kind: 'ears', n: 60, ic: '🌾', name: L('Сноп колосьев'), desc: L('+60 колосьев для Золотой лавки'), demo: '$4.99' },
];
const PRODM = {}; PROD.forEach(p => { PRODM[p.id] = p; });
const AD_BOOST = 300;   /* seconds of x2 income for one rewarded ad */
const Monet = { mode: 'off', ads: false, iap: false, busy: false, price: {}, store: [], admob: null, rc: null, cfg: null, adReady: false, plat: 'web', onReward: null };

const monetOn = () => Monet.mode !== 'off';
const adsOn = () => Monet.mode === 'demo' || (Monet.ads && Monet.adReady);
const adOffer = () => adsOn() && BO.ad <= 0 && running && (S.ch[0].procs[1].built || S.prestiges > 0);

async function monetInit() {
  const C = window.Capacitor, cfg = window.BREAD_APP;
  try {
    if (C && C.isNativePlatform && C.isNativePlatform() && cfg) {
      Monet.mode = 'app'; Monet.cfg = cfg; Monet.plat = C.getPlatform();
      const plug = n => (C.Plugins && C.Plugins[n]) || (C.registerPlugin ? C.registerPlugin(n) : null);
      await Promise.all([adsInit(plug('AdMob')), iapInit(plug('Purchases'))]);
    } else if (/[?&]shopdemo\b/.test(location.search)) Monet.mode = 'demo';
    else if (window.claude && typeof window.claude.use === 'function') {
      const user = await window.claude.use('user');
      if (user && typeof user.isOwner === 'function' && await user.isOwner()) Monet.mode = 'demo';
    }
  } catch (e) { /* stays off */ }
  monetChanged();
}
async function adsInit(AdMob) {
  if (!AdMob || !Monet.cfg.admob) return;
  const a = Monet.cfg.admob;
  try {
    await AdMob.initialize({ initializeForTesting: !!a.test });
    try {   /* GDPR / privacy consent form where the law asks for one */
      const ci = await AdMob.requestConsentInfo();
      if (ci && ci.isConsentFormAvailable && ci.status === 'REQUIRED') await AdMob.showConsentForm();
    } catch (e) { /* no form needed */ }
    AdMob.addListener('onRewardedVideoAdReward', () => adRewarded());
    AdMob.addListener('onRewardedVideoAdDismissed', () => { Monet.busy = false; adPrepare(); });
    Monet.admob = AdMob; Monet.ads = true;
    adPrepare();
  } catch (e) { Monet.ads = false; }
}
async function adPrepare() {
  if (!Monet.admob) return;
  const a = Monet.cfg.admob;
  Monet.adReady = false;
  try {
    await Monet.admob.prepareRewardVideoAd({ adId: Monet.plat === 'ios' ? a.rewardedIos : a.rewardedAndroid, isTesting: !!a.test });
    Monet.adReady = true;
  } catch (e) { setTimeout(adPrepare, 60000); }
  monetChanged();
}
function adRewarded() {
  const f = Monet.onReward; Monet.onReward = null;
  if (f) f();
}
/* show a rewarded ad, then call onReward once if the player watched it */
function showAd(onReward) {
  if (Monet.busy) return;
  if (Monet.mode === 'demo') {
    showModal(L('Демо-реклама'), L('<p class="how">В приложении здесь покажется короткий ролик (15–30 с), и за него игрок получит награду. Сейчас это демо: награда сразу.</p>'),
      [{ label: L('Получить награду'), cls: 'gold', fn: onReward }, { label: L('Отмена'), cls: 'main' }]);
    return;
  }
  if (!Monet.adReady) { toast(L('Реклама загружается, попробуй через минуту'), 'warn'); return; }
  Monet.busy = true; Monet.onReward = onReward;
  paused = true;   /* the game waits while the ad plays */
  Monet.admob.showRewardVideoAd().then(r => { if (r && (r.amount !== undefined || r.type)) adRewarded(); })
    .catch(() => toast(L('Реклама сейчас недоступна'), 'warn'))
    .finally(() => { Monet.busy = false; paused = false; Monet.adReady = false; adPrepare(); });
}
function adIncomeBoost() {
  showAd(() => {
    BO.ad = AD_BOOST;
    banner(L('Доход ×2!'), L('на ') + Math.round(AD_BOOST / 60) + L(' минут'));
    Sfx.play('boost'); fxConfetti(P.x, P.y - 30, 30);
    refreshShop();
  });
}

async function iapInit(Purchases) {
  const r = Monet.cfg.revenuecat || {};
  const key = Monet.plat === 'ios' ? r.iosKey : r.androidKey;
  if (!Purchases || !key) return;
  try {
    await Purchases.configure({ apiKey: key });
    Monet.rc = Purchases; Monet.iap = true;
    const res = await Purchases.getProducts({ productIdentifiers: PROD.map(p => p.id), type: 'NON_SUBSCRIPTION' });
    Monet.store = (res && res.products) || [];
    Monet.store.forEach(p => { Monet.price[p.identifier] = p.priceString; });
    const ci = await Purchases.getCustomerInfo();
    applyEnt(ci && ci.customerInfo);
  } catch (e) { Monet.iap = !!Monet.rc; }
}
/* permanent purchases come back from the store (new phone, full reset) */
function applyEnt(ci) {
  if (!ci) return;
  const act = (ci.entitlements && ci.entitlements.active) || {}, tx = ci.nonSubscriptionTransactions || [];
  let changed = false;
  for (const p of PROD) {
    if (p.kind !== 'perm') continue;
    const owned = !!act[p.id] || tx.some(t => t.productIdentifier === p.id);
    if (owned && !S.prem[p.flag]) { S.prem[p.flag] = true; changed = true; }
  }
  if (changed) { syncWorkers(true); saveGame(); }
}
function grant(p) {
  if (p.kind === 'perm') { S.prem[p.flag] = true; banner(p.name + '!', p.desc); syncWorkers(true); }
  else { S.gbuy = (S.gbuy | 0) + p.n; banner('+' + p.n + ' 🌟', L('Потрать их в «Золотой лавке»')); }
  Sfx.play('unlock'); fxConfetti(P.x, P.y - 40, 50);
  saveGame(); cloudPush(true);
  refreshShop();
}
async function monetBuy(id) {
  const p = PRODM[id];
  if (!p || Monet.busy || (p.kind === 'perm' && S.prem[p.flag])) return;
  if (Monet.mode === 'demo') {
    showModal(L('Демо-покупка'), L('<p class="how">В приложении здесь откроется оплата Google Play или App Store (') + p.demo + L('). Сейчас это демо для проверки: покупка бесплатная и действует только в твоей игре.</p>'),
      [{ label: L('Купить (демо)'), cls: 'gold', fn: () => grant(p) }, { label: L('Отмена'), cls: 'main' }]);
    return;
  }
  const sp = Monet.store.find(x => x.identifier === id);
  if (!Monet.rc || !sp) { toast(L('Магазин пока недоступен'), 'warn'); return; }
  Monet.busy = true;
  try {
    const r = await Monet.rc.purchaseStoreProduct({ product: sp });
    grant(p);
    if (r && r.customerInfo) applyEnt(r.customerInfo);
  } catch (e) {
    if (!(e && (e.userCancelled || e.code === '1' || e.code === 1))) toast(L('Покупка не прошла. Деньги не списаны.'), 'warn');
  }
  Monet.busy = false;
  refreshShop();
}
async function monetRestore() {
  if (Monet.mode === 'demo') { toast(L('Демо: в приложении здесь вернутся прошлые покупки'), 'good'); return; }
  if (!Monet.rc) return;
  try { const r = await Monet.rc.restorePurchases(); applyEnt(r && r.customerInfo); toast(premX2() || premMgr() ? L('Покупки восстановлены') : L('Покупок для восстановления нет'), 'good'); }
  catch (e) { toast(L('Не удалось связаться с магазином'), 'warn'); }
  refreshShop();
}
const priceOf = p => (Monet.mode === 'demo' ? p.demo : Monet.price[p.id] || '…');

/* ---- UI: premium tab body, HUD button, refresh ---- */
function premHtml() {
  let h = '';
  if (Monet.mode === 'demo') h += L('<div class="gnote demo">Демо-режим: его видишь только ты. В приложении здесь будут настоящая реклама и оплата.</div>');
  if (Monet.mode === 'demo' || Monet.ads) {
    h += L('<div class="sec">Бесплатно за рекламу</div>') +
      L('<div class="card prm" id="adCard"><div class="ic">📺</div><div class="mid"><div class="nm">Доход ×2</div><div class="ef"></div></div><button class="buy gb" id="bAd"><b></b></button></div>');
  }
  if (Monet.mode === 'demo' || Monet.iap) {
    h += L('<div class="sec">Покупки</div>') + PROD.map(p => '<div class="card prm" data-prod="' + p.id + '"><div class="ic">' + p.ic + '</div><div class="mid"><div class="nm">' + p.name + '</div><div class="ef">' + p.desc + '</div></div><button class="buy gb pbuy"><b></b></button></div>').join('') +
      L('<button class="lnk" id="bRestore">Восстановить покупки</button>') +
      L('<div class="gnote">Купленные колосья идут только в «Золотую лавку» и не меняют таблицу лидеров.</div>');
  }
  return h || L('<div class="empty">Магазин пока недоступен</div>');
}
function refreshPrem() {
  const ab = $('bAd');
  if (ab) {
    const on = BO.ad > 0;
    ab.className = 'buy gb' + (on || !adsOn() ? ' done' : '');
    ab.querySelector('b').textContent = on ? fmtDur(BO.ad) : adsOn() ? L('Смотреть') : L('Загрузка…');
    $('adCard').querySelector('.ef').textContent = on ? L('Действует ещё ') + fmtDur(BO.ad) : L('Короткий ролик, и ') + Math.round(AD_BOOST / 60) + L(' минут весь доход ×2');
  }
  $('list').querySelectorAll('.prm[data-prod]').forEach(card => {
    const p = PRODM[card.dataset.prod], btn = card.querySelector('.buy');
    const owned = p.kind === 'perm' && !!S.prem[p.flag];
    btn.className = 'buy gb pbuy' + (owned ? ' done' : '');
    btn.querySelector('b').textContent = owned ? L('Куплено') : priceOf(p);
  });
}
function monetChanged() {
  const b = $('bAdHud');
  if (b) b.classList.toggle('on', !!adOffer());
  if (UI.shopOpen) renderShop();
}

/* >>> 44_event.js */
/* ===== 44 seasonal event: Hanukkah (Ханука) =====
   During the eight nights a doughnut stand opens beside the market and bakes sufganiyot from flour (+ jam once the berry
   district is open). Helpers bring the ingredients; the player sells the doughnuts, which are worth a lot, and fills
   holiday tasks. A hanukkiah by the market lights one more candle each night. Dates from hebcal.com. */
const HANUKKAH = [['2026-12-04', '2026-12-12'], ['2027-12-24', '2028-01-01'], ['2028-12-12', '2028-12-20']];
const EV = { on: false, night: 0, id: '', preview: false, shown: false };
const EV_TASKS = [[20, 2], [100, 4], [300, 8]];   /* doughnuts sold, golden ears */
const STAND = { x: 150, y: -46, w: 84, h: 40, zx: 152, zy: 20 };   /* right of the market, clear of pads and future buildings */
const daysBetween = (a, b) => { const p = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((p(b) - p(a)) / 864e5); };

function evWindow() {
  const t = dayKey();
  if (/[?&]event=hanukkah\b/.test(location.search) || EV.preview) return { id: 'preview', night: 3 };
  for (const [a, b] of HANUKKAH) if (t >= a && t <= b) return { id: a.slice(0, 4), night: Math.min(8, daysBetween(a, t) + 1) };
  return null;
}
/* doughnuts are worth more than the best product the player makes now */
function evValue() {
  for (let i = CHAINS.length - 1; i >= 0; i--) {
    const c = CHAINS[i], s = S.ch[i];
    if (s.procs[1].built) return Math.round(ITEMS[c.it2].v * 1.5);
    if (s.procs[0].built) return Math.round(ITEMS[c.it1].v * 1.5);
  }
  return 60;
}
function makeStand() {
  const st = S.ev.stand;
  return {
    ch: -1, k: 0, c: { press: '#5b8def' }, x: STAND.x, y: STAND.y, w: STAND.w, h: STAND.h, zx: STAND.zx, zy: STAND.zy, zr: 46,
    st, inType: 'flour', outType: 'sufgan', inCap: 60, outCap: 100, exType: S.ch[1].unlocked ? 'jam' : null, exCap: 60,
    style: 'stand', name: L('Пончиковая'), hs: null, ev: true,
    ang: 0, working: false, spawn: 0, pulse: 0, smokeT: 0, full: 0,
    fp: { x0: STAND.x - STAND.w / 2, y0: STAND.y - STAND.h / 2, x1: STAND.x + STAND.w / 2, y1: STAND.y + STAND.h / 2 },
  };
}
/* all workshops the game loops over, the stand included while the event runs */
const allProcs = () => { const a = W.procs.flat(); if (W.ev) a.push(W.ev); return a; };

function evTick() {
  const w = evWindow();
  EV.on = !!w; EV.night = w ? w.night : 0;
  ITEMS.sufgan.v = evValue();
  if (!w) { if (W.ev) W.ev = null; const b0 = $('bEvent'); if (b0) b0.style.display = 'none'; return; }
  if (!S.ev || S.ev.id !== w.id) S.ev = { id: w.id, sold: 0, got: [], stand: { built: true, in: 0, in2: 0, out: 0, prog: 0 } };
  if (!W.ev) {
    W.ev = makeStand();
    W.trees = W.trees.filter(t => t.ch >= 0 || (dist(t.x, t.y, STAND.x, STAND.y) > 80 && dist(t.x, t.y, STAND.zx, STAND.zy) > 85));   /* room for the stand */
  }
  W.ev.exType = S.ch[1].unlocked ? 'jam' : null;
  if (running && !EV.shown) {   /* once per session, as soon as the player is in the game */
    EV.shown = true;
    setTimeout(() => { banner(L('Ханука!'), L('Пончиковая открылась у рынка')); Sfx.play('unlock'); }, 900);
  }
  /* holiday tasks pay out by themselves */
  EV_TASKS.forEach(([n, ears], i) => {
    if (S.ev.got[i] || S.ev.sold < n) return;
    S.ev.got[i] = 1; S.gbuy = (S.gbuy | 0) + ears;
    const cash = Math.round(Math.max(500, incomeNow() * 120 * (i + 1)));
    giftMoney(cash);
    banner('🕎 ' + L('Задание Хануки!'), '+' + ears + ' 🌟 · +$' + fmt(cash)); fxConfetti(P.x, P.y - 40, 40); Sfx.play('unlock');
    saveGame();
  });
  const b = $('bEvent'); if (b) b.style.display = '';
}
function evSold(t) { if (t === 'sufgan' && S.ev && EV.on) S.ev.sold++; }
function openEvent() {
  const n = EV.night;
  let h = '<div class="evhero">🕎 <b>' + L('Ночь ') + n + L(' из 8') + '</b></div>' +
    '<p class="how">' + L('Праздник огней! Каждый вечер на ханукии у рынка загорается новая свеча.') + '</p>' +
    '<p class="how">' + L('Пончиковая у рынка печёт суфганийот из муки') + (S.ch[1].unlocked ? L(' и джема') : '') + L('. Помощники сами приносят продукты, а ты продаёшь пончики на рынке: сейчас один стоит $') + fmt(ITEMS.sufgan.v) + '.</p>' +
    '<div class="dsec">' + L('Задания Хануки') + '</div>';
  EV_TASKS.forEach(([target, ears], i) => {
    const got = S.ev.got[i], f = clamp(S.ev.sold / target, 0, 1);
    h += '<div class="dq' + (got ? ' cl' : '') + '"><div class="ic">🍩</div><div class="mid"><div class="nm">' + L('Продай пончики') + '</div><div class="bar"><i style="width:' + (f * 100) + '%"></i></div><div class="ef">' + Math.min(S.ev.sold, target) + ' / ' + target + '</div></div>' +
      (got ? '<span class="dok">✓</span>' : '<span class="drew">+' + ears + ' 🌟</span>') + '</div>';
  });
  showModal('🕎 ' + L('Ханука'), h, [{ label: L('Закрыть'), cls: 'main' }]);
}

/* >>> 45_daily.js */
/* ===== 45 daily: login gift with a 7-day streak, and 3 daily quests =====
   Kept in S.daily, which survives a new farm. Dates are the phone's local calendar days. */
const dayKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const prevDay = k => { const [y, m, d] = k.split('-').map(Number); return dayKey(new Date(y, m - 1, d - 1)); };
const dailyOn = () => S.goal >= 5 || S.prestiges > 0;   /* after the first steps of the tutorial */
const DQ_BONUS_EARS = 2;

function dailyState() {
  const t = dayKey(), d = S.daily;
  const avail = d.last !== t;
  const day = avail ? (d.last === prevDay(t) ? (d.streak % 7) + 1 : 1) : Math.max(1, d.streak);
  return { avail, day, today: t };
}
const incomeNow = () => Math.max(inc.rate || 0, S.autoRate || 0, 1);
function dailyGift(day) {
  return { money: Math.round(Math.max(300 * day, incomeNow() * (60 + 30 * day))), ears: day === 7 ? 3 : 0 };
}
function claimDaily(mult) {
  const st = dailyState();
  if (!st.avail) return;
  const g = dailyGift(st.day);
  S.daily.last = st.today; S.daily.streak = st.day;
  giftMoney(g.money * mult);
  if (g.ears) S.gbuy = (S.gbuy | 0) + g.ears;
  banner(L('День ') + st.day + '!', '+$' + fmt(g.money * mult) + (g.ears ? ' · +' + g.ears + ' 🌟' : ''));
  coinsToHud(10, P.x, P.y - 40); fxConfetti(P.x, P.y - 40, 30); Sfx.play('unlock');
  saveGame(); openDaily();
}

/* ---- quests ---- */
const QK = {
  sell:    { ic: '🧺', t: () => L('Продай товары') },
  harvest: { ic: '🌾', t: () => L('Собери урожай') },
  order:   { ic: '🙋', t: () => L('Выполни заказы покупателей') },
  earn:    { ic: '💰', t: () => L('Заработай деньги') },
  crate:   { ic: '🎁', t: () => L('Открой бонус-ящики') },
  rush:    { ic: '⚡', t: () => L('Устрой авралы') },
  upg:     { ic: '⬆️', t: () => L('Купи улучшения') },
  make:    { ic: '🏭', t: q => L('Сделай: ') + ITEMS[q.t].n },
};
function seeded(str) { let h = 2166136261; for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296; }
function pickQuests(day) {
  const k = S.ch.filter(c => c.unlocked).length, rate = incomeNow();
  const lastBuilt = (() => { for (let i = CHAINS.length - 1; i >= 0; i--) { if (S.ch[i].procs[1].built) return CHAINS[i].it2; if (S.ch[i].procs[0].built) return CHAINS[i].it1; } return null; })();
  const pool = [
    { k: 'sell', n: 120 * k },
    { k: 'harvest', n: 90 * k },
    { k: 'earn', n: Math.round(Math.max(2000, rate * 900)) },
    { k: 'crate', n: 3 },
    { k: 'rush', n: 3 },
    { k: 'upg', n: 4 + k },
  ];
  if (lastBuilt) pool.push({ k: 'make', n: 30 * k, t: lastBuilt });   /* only products made in a workshop */
  if (ordersOn()) pool.push({ k: 'order', n: 2 + k });
  const r = seeded(day + ':' + S.prestiges);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, 3).map((q, i) => ({ k: q.k, n: q.n, t: q.t || null, got: 0, done: false, claimed: false, r: Math.round(Math.max(400, rate * (150 + 60 * i))) }));
}
function ensureQuests() {
  const t = dayKey();
  const early = S.daily.qday === t && !S.daily.qon && dailyOn() && !S.daily.q.some(q => q.got > 0);   /* picked during the tutorial: pick again */
  if (S.daily.qday === t && S.daily.q.length && !early) return;
  S.daily.qday = t; S.daily.bonus = false; S.daily.q = pickQuests(t); S.daily.qon = dailyOn();
}
/* progress hook, called from the game logic */
function dq(kind, v, t) {
  lifeAdd(kind, v, t);
  const d = S.daily;
  if (!d || !d.q || !d.q.length) return;
  for (const q of d.q) {
    if (q.done || q.k !== kind || (q.t && q.t !== t)) continue;
    q.got += v;
    if (q.got >= q.n) {
      q.got = q.n; q.done = true;
      if (dailyOn()) { toast(L('Задание дня выполнено! Забери награду') + ' 🎁', 'good'); Sfx.play('goal'); }
    }
  }
}
function claimQuest(i) {
  const q = S.daily.q[i];
  if (!q || !q.done || q.claimed) return;
  q.claimed = true;
  giftMoney(q.r); coinsToHud(7, P.x, P.y - 40); Sfx.play('coin', 1.2);
  addXP(XP_DAILY);
  if (S.daily.q.every(x => x.claimed) && !S.daily.bonus) {
    S.daily.bonus = true; S.gbuy = (S.gbuy | 0) + DQ_BONUS_EARS;
    banner(L('Все задания дня!'), '+' + DQ_BONUS_EARS + ' 🌟'); fxConfetti(P.x, P.y - 40, 40); Sfx.play('unlock');
  }
  saveGame(); openDaily();
}
const dailyPending = () => dailyOn() && (dailyState().avail || S.daily.q.some(q => q.done && !q.claimed));

/* ---- screen ---- */
function openDaily() {
  ensureQuests();
  const st = dailyState(), g = dailyGift(st.day);
  let h = '<div class="dsec">' + L('Подарок за вход') + ' · ' + L('день ') + st.day + L(' из 7') + '</div><div class="days">';
  for (let d = 1; d <= 7; d++) {
    const cls = d < st.day || (!st.avail && d === st.day) ? 'done' : d === st.day ? 'now' : '';
    h += '<div class="dday ' + cls + '"><b>' + d + '</b><span>' + (d === 7 ? '🌟' : '💰') + '</span></div>';
  }
  h += '</div>';
  if (st.avail) {
    h += '<div class="dgift">+$' + fmt(g.money) + (g.ears ? ' · +' + g.ears + ' 🌟' : '') + '</div><div class="drow2"><button class="buy gb dg-claim"><b>' + L('Забрать') + '</b></button>' +
      (adsOn() ? '<button class="buy dg-ad"><b>📺 ×2</b></button>' : '') + '</div>';
  } else h += '<p class="dnext">' + L('Следующий подарок завтра. Не пропускай дни: на 7-й день колосья!') + '</p>';
  h += '<div class="dsec">' + L('Задания дня') + '</div>';
  S.daily.q.forEach((q, i) => {
    const K = QK[q.k], f = clamp(q.got / q.n, 0, 1);
    const prog = q.k === 'earn' ? '$' + fmt(q.got) + ' / $' + fmt(q.n) : Math.floor(q.got) + ' / ' + q.n;
    const btn = q.claimed ? '<span class="dok">✓</span>' : q.done ? '<button class="buy gb dq-claim" data-i="' + i + '"><b>+$' + fmt(q.r) + '</b></button>' : '<span class="drew">+$' + fmt(q.r) + '</span>';
    h += '<div class="dq' + (q.claimed ? ' cl' : '') + '"><div class="ic">' + K.ic + '</div><div class="mid"><div class="nm">' + K.t(q) + '</div><div class="bar"><i style="width:' + (f * 100) + '%"></i></div><div class="ef">' + prog + '</div></div>' + btn + '</div>';
  });
  h += '<p class="dnext">' + (S.daily.bonus ? '✓ ' : '') + L('Все 3 задания: ') + '+' + DQ_BONUS_EARS + ' 🌟. ' + L('Новые задания каждый день.') + '</p>';
  showModal(L('Ежедневно'), h, [{ label: L('Закрыть'), cls: 'main' }]);
}
function dailyInit() {
  if (!S.daily || !S.daily.q) S.daily = { last: '', streak: 0, qday: '', q: [], bonus: false };
  ensureQuests();
  document.addEventListener('click', e => {
    if (e.target.closest('.dg-claim')) { claimDaily(1); return; }
    if (e.target.closest('.dg-ad')) { showAd(() => claimDaily(2)); return; }
    const qb = e.target.closest('.dq-claim');
    if (qb) claimQuest(+qb.dataset.i);
  });
  $('bDaily').addEventListener('click', () => { Sfx.init(); openDaily(); });
}
/* every few seconds: new day, HUD button, first gift of the day pops up by itself */
function dailyTick() {
  if (!S.daily) return;
  if (running && dailyOn() && !S.notifAsked && notifPlug()) notifAsk();
  ensureQuests();
  const b = $('bDaily');
  b.style.display = dailyOn() ? '' : 'none';
  b.classList.toggle('dot', dailyPending());
  if (!UI.dailyAuto && running && dailyOn() && dailyState().avail && !$('modal').classList.contains('on') && !UI.shopOpen) {
    UI.dailyAuto = true;
    setTimeout(() => { if (dailyState().avail && !$('modal').classList.contains('on') && !UI.shopOpen) openDaily(); }, 600);
  }
}

/* >>> 46_ach.js */
/* ===== 46 achievements: lifetime goals in tiers, paid in golden ears for the Golden shop =====
   Lifetime counters live in S.life (they survive a new farm; S.stats does not). */
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
const life = k => ((S.life && S.life[k]) || 0);
const lifeMade = t => ((S.life && S.life.made && S.life.made[t]) || 0);
/* family: id, icon, name, what counts, how to read the target, tiers [target, ears] */
const ACHF = [
  { id: 'sell', ic: '🧺', n: () => L('Торговец'), d: () => L('Продай товары'), v: () => life('sell'), tiers: [[100, 1], [1000, 2], [10000, 3], [100000, 5]] },
  { id: 'harv', ic: '🌾', n: () => L('Земледелец'), d: () => L('Собери урожай'), v: () => life('harvest'), tiers: [[100, 1], [1000, 2], [10000, 3], [100000, 5]] },
  { id: 'ord', ic: '🙋', n: () => L('Любимец покупателей'), d: () => L('Выполни заказы покупателей'), v: () => life('order'), tiers: [[5, 1], [25, 2], [100, 4], [500, 6]] },
  { id: 'rich', ic: '💰', n: () => L('Богач'), d: () => L('Заработай за всё время'), v: () => S.totalEarned || 0, money: true, tiers: [[1e4, 1], [1e6, 2], [1e8, 3], [1e10, 5], [1e12, 8]] },
  { id: 'crate', ic: '🎁', n: () => L('Счастливчик'), d: () => L('Открой бонус-ящики'), v: () => life('crate'), tiers: [[5, 1], [25, 2], [100, 4]] },
  { id: 'upg', ic: '⬆️', n: () => L('Прокачка'), d: () => L('Купи улучшения'), v: () => life('upg'), tiers: [[10, 1], [50, 2], [200, 3], [1000, 5]] },
  { id: 'dist', ic: '🗺️', n: () => L('Первооткрыватель'), d: () => L('Открой районы'), v: () => Math.max(life('dist'), S.ch.filter(c => c.unlocked).length), tiers: [[2, 1], [4, 3], [6, 6]] },
  { id: 'mgr', ic: '👔', n: () => L('Большой начальник'), d: () => L('Найми управляющих'), v: () => Math.max(life('mgr'), CHAINS.filter((c, i) => mgrOwned(i)).length), tiers: [[1, 2], [3, 4], [6, 8], [10, 12]] },
  { id: 'gold', ic: '🌟', n: () => L('Золотая жатва'), d: () => L('Начни новую ферму'), v: () => S.prestiges || 0, tiers: [[1, 2], [5, 4], [20, 8]] },
  { id: 'loyal', ic: '📅', n: () => L('Верный фермер'), d: () => L('Дней подряд с подарком'), v: () => Math.max(life('streak'), (S.daily && S.daily.streak) || 0), tiers: [[3, 2], [7, 4]] },
  { id: 'guard', ic: '🦊', n: () => L('Сторож'), d: () => L('Прогони ворон и лис'), v: () => life('guard'), tiers: [[5, 1], [25, 2], [100, 4]] },
  { id: 'star', ic: '⭐', n: () => L('Мастер на все руки'), d: () => L('Собери звёзды в мини-играх'), v: () => (S.mgs ? mgStarTotal() : 0), tiers: [[5, 1], [20, 3], [45, 5], [90, 10]] },
  { id: 'rush', ic: '⚡', n: () => L('Ударник'), d: () => L('Устрой авралы'), v: () => life('rush'), tiers: [[3, 1], [25, 2], [100, 4]] },
  { id: 'dig', ic: '🐾', n: () => L('Кладоискатель'), d: () => L('Выкопай клады'), v: () => life('dig'), tiers: [[1, 1], [10, 2], [50, 4]] },
  { id: 'alb', ic: '📖', n: () => L('Коллекционер'), d: () => L('Собери золотые находки'), v: () => albCount(), tiers: [[3, 1], [12, 3], [24, 5], [36, 10]] },
  { id: 'deco', ic: '🏡', n: () => L('Дизайнер'), d: () => L('Набери уют украшениями'), v: () => decoScore(), tiers: [[5, 1], [20, 3], [50, 5], [100, 10]] },
  { id: 'wx', ic: '⛈️', n: () => L('Повелитель погоды'), d: () => L('Спаси урожай от грозы или печи от жары'), v: () => life('wx'), tiers: [[2, 1], [12, 3], [40, 5]] },
  { id: 'baby', ic: '🐣', n: () => L('Заботливые руки'), d: () => L('Вырасти малышей'), v: () => life('baby'), tiers: [[1, 1], [10, 3], [30, 5]] },
  { id: 'fair', ic: '🎪', n: () => L('Ярмарочный день'), d: () => L('Продай товары на ярмарке'), v: () => life('fair'), tiers: [[50, 1], [500, 3]] },
  ...CHAINS.map((c, i) => ({ id: 'make' + i, ic: c.ic, n: () => L('Мастер: ') + ITEMS[c.it2].n, d: () => L('Сделай: ') + ITEMS[c.it2].n, v: () => lifeMade(c.it2), tiers: [[[1000, 500, 500, 300, 200, 100, 100, 80, 60, 50][i] || 50, [2, 2, 3, 3, 4, 5, 5, 6, 6, 7][i] || 7]] })),
];
const achId = (f, i) => f.id + '_' + i;
const achDone = (f, i) => !!(S.ach && S.ach[achId(f, i)]);
function achAllDone() { if (!S.ach) S.ach = {}; for (const f of ACHF) f.tiers.forEach((t, i) => { S.ach[achId(f, i)] = 1; }); }   /* tests: keep achievement ears out of their sums */
const achCount = () => { let a = 0, b = 0; for (const f of ACHF) for (let i = 0; i < f.tiers.length; i++) { b++; if (achDone(f, i)) a++; } return [a, b]; };

/* lifetime counters: fed from the same hook as the daily quests */
function lifeAdd(kind, v, t) {
  const L2 = S.life || (S.life = {});
  if (kind === 'make') { const m = L2.made || (L2.made = {}); m[t] = (m[t] || 0) + v; return; }
  if (kind === 'earn') return;   /* totalEarned already counts it */
  L2[kind] = (L2[kind] || 0) + v;
  if (kind === 'sell' && t && fairMult(t) > 1) L2.fair = (L2.fair || 0) + v;
}
/* a few times a second: unlock what is reached, pay the ears, one message for a batch */
function achCheck() {
  if (!S.ach) S.ach = {};
  const L2 = S.life || (S.life = {});
  L2.dist = Math.max(L2.dist || 0, S.ch.filter(c => c.unlocked).length);
  L2.mgr = Math.max(L2.mgr || 0, CHAINS.filter((c, i) => mgrOwned(i)).length);
  L2.streak = Math.max(L2.streak || 0, (S.daily && S.daily.streak) || 0);
  const got = [];
  for (const f of ACHF) {
    const v = f.v();
    f.tiers.forEach(([target, ears], i) => {
      if (achDone(f, i) || v < target) return;
      S.ach[achId(f, i)] = 1; S.gbuy = (S.gbuy | 0) + ears;
      got.push({ name: f.n() + (f.tiers.length > 1 ? ' ' + ROMAN[i] : ''), ears });
    });
  }
  if (!got.length) return;
  const ears = got.reduce((a, x) => a + x.ears, 0);
  if (got.length === 1) toast('🏆 ' + got[0].name + ' · +' + ears + ' 🌟', 'good');
  else toast('🏆 ' + L('Новые достижения: ') + got.length + ' · +' + ears + ' 🌟', 'good');
  Sfx.play('goal'); buzz('ok');
  addXP(XP_ACH * got.length);
  saveGame();
}
function openAch() {
  const [a, b] = achCount();
  let h = '<p class="how">' + L('Награды — золотые колосья для «Золотой лавки».') + ' ' + a + ' / ' + b + '</p><div class="achs">';
  for (const f of ACHF) {
    const v = f.v(), n = f.tiers.length;
    let i = 0; while (i < n && achDone(f, i)) i++;
    const all = i >= n, ti = all ? n - 1 : i, [target, ears] = f.tiers[ti];
    const fmtv = x => (f.money ? '$' + fmt(x) : fmt(Math.floor(x)));
    const stars = f.tiers.map((t, k) => '<i class="' + (achDone(f, k) ? 'on' : '') + '"></i>').join('');
    h += '<div class="dq ach' + (all ? ' cl' : '') + '"><div class="ic">' + f.ic + '</div><div class="mid"><div class="nm">' + f.n() + (n > 1 ? ' ' + ROMAN[ti] : '') + ' <span class="tiers">' + stars + '</span></div>' +
      '<div class="bar"><i style="width:' + (all ? 100 : clamp(v / target, 0, 1) * 100) + '%"></i></div><div class="ef">' + f.d() + ': ' + fmtv(Math.min(v, target)) + ' / ' + fmtv(target) + '</div></div>' +
      (all ? '<span class="dok">✓</span>' : '<span class="drew">+' + ears + ' 🌟</span>') + '</div>';
  }
  showModal(L('Достижения'), h + '</div>', [{ label: L('Закрыть'), cls: 'main' }]);
}

/* >>> 47_album.js */
/* ===== 47 album: golden finds =====
   Now and then the player cuts or picks up a golden one: every product has a golden twin to collect.
   A new find adds 1 % to all income for good, a full district page adds golden ears. Finding one again pays coins.
   Only what the player handles himself can be golden. The book is kept on a new farm. */
const ALB_ITEMS = []; CHAINS.forEach(c => ALB_ITEMS.push(c.crop, c.it1, c.it2));
const ALB_BONUS = 0.01, ALB_SET_EARS = 3, ALB_FIRST = 25, ALB_NEW = 1 / 320, ALB_DUP = 1 / 1100;
const albHas = t => !!(S && S.alb && S.alb[t]);
function albCount() { let n = 0; if (S && S.alb) for (const k in S.alb) n++; return n; }
const albMult = () => 1 + ALB_BONUS * albCount();
const GF = { on: false, t: '', age: 0, fresh: false };   /* the find being shown over the player */
/* chance per item handled: a fresh one gets likelier the longer the wait (S.albMiss), so nobody is left without */
function goldRoll(t) {
  if (ITEM_CHAIN[t] === undefined || ITEM_CHAIN[t].ch < 0) return;
  S.albMiss = (S.albMiss | 0) + 1;
  const fresh = !albHas(t);
  if (albCount() === 0) { if (S.albMiss >= ALB_FIRST && played(330)) goldFind(t); return; }   /* the first one soon, to show what it is */
  const ch = fresh ? ALB_NEW * (0.5 + Math.min(3, S.albMiss / 400)) : ALB_DUP;
  if (Math.random() < ch) goldFind(t);
}
function goldFind(t) {
  const fresh = !albHas(t);
  S.alb = S.alb || {}; S.alb[t] = Math.min(9999, (S.alb[t] | 0) + 1);
  Object.assign(GF, { on: !fresh, t, age: 0, fresh });   /* a new one is shown large in the banner */
  fxConfetti(P.x, P.y - 60, fresh ? 34 : 14); buzz('ok');
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; part(P.x, P.y - 70, { vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, life: 0.6, size: 3, color: '#ffe066' }); }
  if (!fresh) {
    const v = Math.round(Math.max(40 + 10 * (S.lv || 1), inc.rate * 15));
    giftMoney(v); coinsToHud(6, P.x, P.y - 50); Sfx.play('goal');
    toast(L('Снова золотая находка: ') + ITEMS[t].n + ' · +$' + fmt(v), 'bonus');
    return;
  }
  S.albMiss = 0; S.albNew = 1;
  lifeAdd('gold', 1); Sfx.play('unlock'); addXP(15, true);
  banner(L('Золотая находка!'), ITEMS[t].n + ' · +1% ' + L('к доходу навсегда'), goldImg(t, true));
  const c = CHAINS[ITEM_CHAIN[t].ch];
  if (albHas(c.crop) && albHas(c.it1) && albHas(c.it2)) {
    S.gbuy = (S.gbuy | 0) + ALB_SET_EARS;
    setTimeout(() => { banner(L('Страница собрана!'), c.name + ' · +' + ALB_SET_EARS + ' 🌟'); Sfx.play('unlock'); fxConfetti(P.x, P.y - 40, 40); }, 2700);
  }
  saveGame();
}
/* golden twin of an item, or its dark outline while it is not found yet; painted once per item */
const goldCache = {};
function goldIcon(t, found) {
  const k = t + (found ? 1 : 0);
  if (!goldCache[k]) {
    const cv2 = document.createElement('canvas'); cv2.width = cv2.height = 72;
    const c = cv2.getContext('2d'); drawItem(c, t, 36, 36, 3.3);
    c.globalCompositeOperation = 'source-atop';
    if (found) {
      const m = document.createElement('canvas'); m.width = m.height = 72; m.getContext('2d').drawImage(cv2, 0, 0);   /* the item's own shape, to cut the tint to */
      c.globalCompositeOperation = 'color'; c.fillStyle = '#ffb800'; c.fillRect(0, 0, 72, 72);
      c.globalCompositeOperation = 'destination-in'; c.drawImage(m, 0, 0);
      c.globalCompositeOperation = 'source-atop';
      const g = c.createLinearGradient(10, 6, 60, 66); g.addColorStop(0, 'rgba(255,250,200,.75)'); g.addColorStop(0.45, 'rgba(255,200,40,.35)'); g.addColorStop(1, 'rgba(210,130,0,.45)');
      c.fillStyle = g; c.fillRect(0, 0, 72, 72);
    } else { c.fillStyle = '#b9c7ae'; c.fillRect(0, 0, 72, 72); }
    goldCache[k] = cv2;
  }
  return goldCache[k];
}
const goldUrl = {};
const goldImg = (t, found) => { const k = t + (found ? 1 : 0); return goldUrl[k] || (goldUrl[k] = goldIcon(t, found).toDataURL()); };
function updateGoldFx(dt) { if (GF.on) { GF.age += dt; if (GF.age > 2.2) GF.on = false; } }
function drawGoldFind(c) {
  if (!GF.on) return;
  const a = GF.age, k = easeBack(Math.min(1, a / 0.4)), al = a > 1.8 ? 1 - (a - 1.8) / 0.4 : 1, x = P.x, y = P.y - 118 - Math.min(14, a * 10);
  c.save(); c.globalAlpha = Math.max(0, al); c.translate(x, y); c.scale(k, k);
  c.save(); c.rotate(a * 0.8); c.fillStyle = 'rgba(255,220,90,.35)';
  for (let i = 0; i < 8; i++) { c.rotate(TAU / 8); c.beginPath(); c.moveTo(0, 0); c.lineTo(46, -8); c.lineTo(46, 8); c.closePath(); c.fill(); }
  c.restore();
  circ(c, 0, 0, 25, 'rgba(255,250,225,.92)'); c.strokeStyle = '#ffc21a'; c.lineWidth = 3; c.stroke();
  c.drawImage(goldIcon(GF.t, true), -21, -21, 42, 42);
  c.restore();
}

/* ---------- the book: two pages, finds and outfits ---------- */
function openAlbum(tab) {
  const fit = tab === 'fit', deco = tab === 'deco', n = albCount();
  let h = '<div class="atabs"><button data-a="gold" class="' + (fit || deco ? '' : 'on') + '">' + L('Находки') + ' ' + n + '/' + ALB_ITEMS.length + '</button><button data-a="fit" class="' + (fit ? 'on' : '') + '">' + L('Наряды') + ' ' + fitCount() + '/' + FITS.length + '</button><button data-a="deco" class="' + (deco ? 'on' : '') + '">' + L('Декор') + '</button></div>';
  if (fit) h += fitHtml(); else if (deco) h += decoHtml();
  else {
    h += '<p class="how">' + L('Золотые товары попадаются, когда ты сам косишь и забираешь товар из цехов. Каждый новый: +1% к доходу навсегда. Страница: ') + '+' + ALB_SET_EARS + ' 🌟</p><div class="albt">' + L('Бонус к доходу: ') + '<b>+' + Math.round(n * ALB_BONUS * 100) + '%</b></div>';
    CHAINS.forEach((c, i) => {
      const its = [c.crop, c.it1, c.it2], open = S.ch[i].unlocked || its.some(albHas), full = its.every(albHas);
      h += '<div class="albr' + (full ? ' full' : '') + '"><div class="albn">' + (open ? c.ic + ' ' + c.name : '🔒 ' + L('Новый район')) + (full ? ' ✓' : '') + '</div><div class="albi">' +
        its.map(t => '<div class="' + (albHas(t) ? 'on' : '') + '"><img alt="" src="' + goldImg(t, albHas(t)) + '"><span>' + (albHas(t) || open ? ITEMS[t].n : '?') + '</span>' + (S.alb && S.alb[t] > 1 ? '<em>×' + S.alb[t] + '</em>' : '') + '</div>').join('') + '</div></div>';
    });
  }
  showModal(L('Книга фермера'), h, [{ label: L('Закрыть'), cls: 'main' }]);
  if (fit) { S.fitNew = 0; fitPaint(); } else if (deco) { S.decoSeen = 1; decoPaint(); } else S.albNew = 0;
}
document.addEventListener('click', e => {
  const t = e.target.closest('.atabs button'); if (t) { openAlbum(t.dataset.a); return; }
  const d = e.target.closest('.decoc'); if (d) { decoPick(d.dataset.d); return; }
  const f = e.target.closest('.fitc'); if (f) fitWear(f.dataset.f);
});
let albSig = '';
function albHud() {
  const b = $('bBook'); if (!b) return;
  const dn = known(2) && !S.decoSeen, sig = (running && (albCount() > 0 || fitCount() > 1 || known(2))) + '|' + !!(S.albNew || S.fitNew || dn);
  if (sig === albSig) return;
  albSig = sig;
  b.classList.toggle('show', sig.startsWith('true')); b.classList.toggle('dot', !!(S.albNew || S.fitNew || dn));
}

/* >>> 47_notif.js */
/* ===== 47 notifications (mobile app only): local reminders planned on the phone, no server =====
   When the app goes to the background: "your farm earned $X" in 3 hours, and "the daily gift is waiting" at a
   friendly hour. Both are cancelled when the player comes back. Uses @capacitor/local-notifications. */
const NOTIF_IDS = [101, 102];
const notifPlug = () => {
  const C = window.Capacitor;
  return C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.LocalNotifications ? C.Plugins.LocalNotifications : null;
};
const notifOn = () => !!notifPlug() && S && S.notif !== false;
/* ask Android/iOS for permission once, after the tutorial, not on the first screen */
async function notifAsk() {
  const N = notifPlug();
  if (!N || S.notifAsked || !dailyOn()) return;
  S.notifAsked = true; saveGame();
  try { const p = await N.checkPermissions(); if (p && p.display !== 'granted') await N.requestPermissions(); } catch (e) { /* no permission: no reminders */ }
}
function atHour(d, h) { const x = new Date(d); x.setHours(h, 0, 0, 0); return x; }
/* next good time for the gift reminder: 18:00 today if the gift is still open and that is 1 h+ away, else 10:00 tomorrow */
function giftTime(now) {
  if (dailyState().avail) { const e = atHour(now, 18); if (e - now > 3600e3) return e; }
  const t = new Date(now); t.setDate(t.getDate() + 1); return atHour(t, 10);
}
function notifPlan(now) {
  const list = [];
  const gain = offlineGain(3 * 3600);
  if (gain >= 100) list.push({ id: 101, title: L('Ферма работает без тебя'), body: L('Команда уже заработала $') + fmt(gain) + L('. Загляни забрать!'), schedule: { at: new Date(+now + 3 * 3600e3) } });
  if (dailyOn()) {
    const nd = dailyState().avail ? dailyState().day : (S.daily.streak % 7) + 1;
    list.push({ id: 102, title: L('Ежедневный подарок ждёт') + ' 🎁', body: L('День ') + nd + L(' из 7') + (nd === 7 ? ' · ' + L('сегодня золотые колосья!') : ''), schedule: { at: giftTime(now) } });
  }
  return list;
}
async function notifSchedule() {
  const N = notifPlug();
  if (!N) return;
  try {
    await N.cancel({ notifications: NOTIF_IDS.map(id => ({ id })) });
    if (!notifOn() || !running) return;
    const list = notifPlan(new Date());
    if (list.length) await N.schedule({ notifications: list });
  } catch (e) { /* not allowed or not available: the game works without */ }
}
async function notifClear() {
  const N = notifPlug();
  if (!N) return;
  try { await N.cancel({ notifications: NOTIF_IDS.map(id => ({ id })) }); } catch (e) { /* nothing planned */ }
}

/* >>> 48_fire.js */
/* ===== 48 Firebase backend for the mobile app =====
   The Claude page has its own database; the app has none, so it uses Firebase (anonymous sign-in + Firestore).
   This file wraps Firebase in the same small interface as the Claude db (doc().get/set, collection().orderBy().limit().get(),
   user.id/profiles/isOwner), so the cloud-save and leaderboard code in 50_main / 08_ui works unchanged.
   Only used when window.BREAD_APP.firebase is filled in (see app/monet.config.json and app/README.md). */
const FB_VER = '10.12.2';
const fbImport = u => (window.__fireImport ? window.__fireImport(u) : import(u));   /* tests swap in a fake */
async function fireOpen(cfg) {
  const base = 'https://www.gstatic.com/firebasejs/' + FB_VER + '/';
  const [A, Au, F] = await Promise.all([fbImport(base + 'firebase-app.js'), fbImport(base + 'firebase-auth.js'), fbImport(base + 'firebase-firestore.js')]);
  const app = A.initializeApp(cfg);
  const auth = Au.getAuth(app);
  if (Au.authStateReady) await auth.authStateReady();   /* the same anonymous player comes back after a restart */
  if (!auth.currentUser) await Au.signInAnonymously(auth);
  const uid = auth.currentUser.uid;
  const fs = F.getFirestore(app);
  const path = p => (p.indexOf('data/users/') === 0 ? 'saves/' + p.split('/')[2] : p);   /* private save lives at saves/<uid> */
  const names = {};
  const doc = p => {
    const r = F.doc(fs, path(p));
    return {
      get: async () => { const s = await F.getDoc(r); return { exists: s.exists(), data: () => s.data() }; },
      set: b => F.setDoc(r, b),
      delete: () => F.deleteDoc(r),
    };
  };
  const collection = name => {
    let ord = null, lim = 50;
    const q = {
      orderBy: (f, d) => { ord = [f, d || 'asc']; return q; },
      limit: n => { lim = n; return q; },
      get: async () => {
        const parts = [F.collection(fs, name)];
        if (ord) parts.push(F.orderBy(ord[0], ord[1]));
        parts.push(F.limit(lim));
        const s = await F.getDocs(F.query.apply(null, parts));
        const docs = s.docs.map(d => ({ id: d.id, data: () => d.data() }));
        for (const d of docs) { const n = d.data().name; if (typeof n === 'string' && n) names[d.id] = cleanName(n); }
        return { docs };
      },
    };
    return q;
  };
  const user = {
    id: async () => uid,
    profiles: async ids => { const o = {}; for (const i of ids) if (names[i]) o[i] = { name: names[i] }; return o; },
    isOwner: async () => false,
  };
  return { db: { doc, collection }, user };
}
/* player names are typed by players and shown to everyone: short, letters/digits/space/_- only, always rendered as text */
function cleanName(s) {
  return String(s || '').replace(/[^\p{L}\p{N} _\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
}

/* ---- moving the game to another phone with a one-time code ---- */
const XFER_AB = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const XFER_TTL = 24 * 3600 * 1000;
const xferOn = () => Cloud.kind === 'fb' && !!Cloud.db;
function newCode() { let s = ''; const a = new Uint32Array(8); crypto.getRandomValues(a); for (const v of a) s += XFER_AB[v % XFER_AB.length]; return s; }
async function xferMake() {
  const code = newCode();
  try {
    S.saved = Date.now(); saveGame();
    await Cloud.db.doc('transfer/' + code).set({ v: 1, json: JSON.stringify(S), t: Date.now() });
  } catch (e) { toast(L('Нет связи с облаком. Проверь интернет.'), 'warn'); return; }
  showModal(L('Код переноса'),
    '<p class="how">' + L('На новом телефоне открой игру, Меню → «У меня есть код» и введи:') + '</p><p class="xcode">' + code + '</p><p class="how">' + L('Код работает 24 часа и только один раз.') + '</p>',
    [{ label: L('Готово'), cls: 'main' }]);
}
function xferAsk() {
  showModal(L('У меня есть код'),
    '<p class="how">' + L('Введи код со старого телефона. Игра на этом телефоне будет заменена.') + '</p><input id="xIn" class="xin" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false">',
    [{ label: L('Загрузить'), cls: 'gold', keep: true, fn: xferUse }, { label: L('Отмена'), cls: 'main' }]);
  setTimeout(() => { const i = $('xIn'); if (i) i.focus(); }, 250);
}
async function xferUse() {
  const i = $('xIn'), code = (i ? i.value : '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== 8) { toast(L('Код из 8 знаков'), 'warn'); return; }
  try {
    const ref = Cloud.db.doc('transfer/' + code), snap = await ref.get();
    const o = snap.exists ? snap.data() : null;
    if (!o || typeof o.json !== 'string' || Date.now() - (o.t || 0) > XFER_TTL) { toast(L('Код не найден или устарел'), 'warn'); return; }
    const sv = JSON.parse(o.json);
    if (!sv || sv.v !== 1 || !sv.ch) { toast(L('Код не найден или устарел'), 'warn'); return; }
    try { await ref.delete(); } catch (e) { /* expires anyway */ }
    sv.saved = Date.now();
    loadSave(sv); saveGame(); cloudPush(true); boardPush(true);
    hideModal();
    banner(L('Игра перенесена!'), L('Накоплено $') + fmt(S.money));
  } catch (e) { toast(L('Нет связи с облаком. Проверь интернет.'), 'warn'); }
}

/* ---- leaderboard name (app only; on Claude names come from accounts) ---- */
function nameBox() {
  if (Cloud.kind !== 'fb') return '';
  return '<div class="nbox"><input id="nIn" class="xin nin" maxlength="16" placeholder="' + L('Твоё имя') + '" value=""><button class="buy gb" id="nSave"><b>' + L('Сохранить') + '</b></button></div>';
}
function nameInit(box) {
  const i = $('nIn'); if (!i) return;
  i.value = S.name || '';
  $('nSave').addEventListener('click', () => {
    S.name = cleanName(i.value); i.value = S.name;
    saveGame(); Board.sig = ''; boardPush(true);
    toast(L('Имя сохранено'), 'good');
    setTimeout(() => boardLoad(box), 800);
  });
}

/* ---- backup code: works offline, survives uninstalling or a new phone (paste it back in Menu) ---- */
const BK_PRE = 'BREAD1.';
function b64enc(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
function b64dec(s) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
async function zipBytes(u8, dir) {
  const st = new Blob([u8]).stream().pipeThrough(dir ? new CompressionStream('gzip') : new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(st).arrayBuffer());
}
async function bkCode() {
  S.saved = Date.now(); saveGame();
  const raw = new TextEncoder().encode(JSON.stringify(S));
  try { return BK_PRE + 'z' + b64enc(await zipBytes(raw, true)); } catch (e) { return BK_PRE + 'p' + b64enc(raw); }
}
async function bkParse(code) {
  code = String(code || '').replace(/\s+/g, '');
  if (!code.startsWith(BK_PRE)) return null;
  try {
    const kind = code[BK_PRE.length], body = b64dec(code.slice(BK_PRE.length + 1));
    const sv = JSON.parse(new TextDecoder().decode(kind === 'z' ? await zipBytes(body, false) : body));
    return sv && sv.v === 1 && sv.ch ? sv : null;
  } catch (e) { return null; }
}
function bkCopy() {
  const t = $('bkOut'); if (!t) return;
  const done = () => toast(L('Код скопирован'), 'good');
  const old = () => { t.focus(); t.select(); try { document.execCommand('copy'); done(); } catch (e) { toast(L('Выдели код и скопируй вручную'), 'warn'); } };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t.value).then(done, old); else old();
}
async function bkMake() {
  const code = await bkCode();
  showModal(L('Резервная копия'),
    '<p class="how">' + L('Скопируй код и сохрани в заметках или отправь себе. Вставь его после переустановки или на другом телефоне: Меню → «Восстановить из копии».') + '</p><textarea id="bkOut" class="xin bk" readonly></textarea>',
    [{ label: L('Скопировать'), cls: 'gold', keep: true, fn: bkCopy }, { label: L('Готово'), cls: 'main' }]);
  $('bkOut').value = code;
}
function bkAsk() {
  showModal(L('Восстановить из копии'),
    '<p class="how">' + L('Вставь код резервной копии. Игра на этом телефоне будет заменена.') + '</p><textarea id="bkIn" class="xin bk" autocomplete="off" spellcheck="false"></textarea>',
    [{ label: L('Восстановить'), cls: 'gold', keep: true, fn: bkUse }, { label: L('Отмена'), cls: 'main' }]);
  setTimeout(() => { const i = $('bkIn'); if (i) i.focus(); }, 250);
}
async function bkUse() {
  const sv = await bkParse($('bkIn') ? $('bkIn').value : '');
  if (!sv) { toast(L('Код не подходит. Скопируй его целиком.'), 'warn'); return; }
  sv.saved = Date.now();
  loadSave(sv); saveGame(); cloudPush(true); boardPush(true);
  hideModal();
  banner(L('Игра восстановлена!'), L('Накоплено $') + fmt(S.money));
}

/* >>> 48_outfits.js */
/* ===== 48 outfits: looks for the farmer, unlocked by playing (never sold) =====
   S.fit: what is worn, S.fitGot: what is unlocked. Both are kept on a new farm. Looks change nothing in the economy. */
const FITS = [
  { id: 'farmer', n: () => L('Фермер'), d: () => L('Твой первый наряд'), v: () => 1, t: 1, o: { body: '#2f8f5b', trim: '#1f6e44', pants: '#3b5ba5', hat: 'straw' } },
  { id: 'baker', n: () => L('Пекарь'), d: () => L('Достигни 5 уровня'), v: () => S.lv || 1, t: 5, o: { body: '#ffffff', trim: '#ff8a5c', pants: '#5b6a86', hat: 'chef' } },
  { id: 'cowboy', n: () => L('Ковбой'), d: () => L('Прогони ворон и лис'), v: () => life('guard'), t: 10, o: { body: '#b5482f', trim: '#6b3a1e', pants: '#3f5f94', hat: 'cowboy' } },
  { id: 'winter', n: () => L('Зимний'), d: () => L('Забери подарок 3 дня подряд'), v: () => Math.max(life('streak'), (S.daily && S.daily.streak) || 0), t: 3, o: { body: '#d6394c', trim: '#ffffff', pants: '#2f4570', hat: 'beanie' } },
  { id: 'pirate', n: () => L('Пират'), d: () => L('Выкопай клады'), v: () => life('dig'), t: 8, o: { body: '#f3f3f3', trim: '#c0283a', pants: '#2b2b38', hat: 'pirate' } },
  { id: 'gent', n: () => L('Джентльмен'), d: () => L('Выполни заказы покупателей'), v: () => life('order'), t: 40, o: { body: '#39324f', trim: '#e3b23c', pants: '#26213a', hat: 'top' } },
  { id: 'flower', n: () => L('Летний венок'), d: () => L('Устрой авралы'), v: () => life('rush'), t: 25, o: { body: '#ff9ac1', trim: '#ffffff', pants: '#6bb7d9', hat: 'wreath' } },
  { id: 'wizard', n: () => L('Волшебник'), d: () => L('Собери 15 звёзд в мини-играх'), v: () => mgStarTotal(), t: 15, o: { body: '#5b3fa8', trim: '#ffd23f', pants: '#3b2a75', hat: 'wizard' } },
  { id: 'king', n: () => L('Король'), d: () => L('Начни новую ферму'), v: () => S.prestiges || 0, t: 1, o: { body: '#a3203a', trim: '#ffe9b0', pants: '#4a2a6b', hat: 'crown' } },
  { id: 'gold', n: () => L('Золотой фермер'), d: () => L('Собери все золотые находки'), v: () => albCount(), t: 36, o: { body: '#ffc21a', trim: '#fff3b0', pants: '#d99a00', hat: 'goldstraw' } },
];
const FITM = {}; FITS.forEach(f => { FITM[f.id] = f; f.o.pill = true; });
const fitGot = id => id === 'farmer' || !!(S.fitGot && S.fitGot[id]);
function fitCount() { let n = 0; for (const f of FITS) if (fitGot(f.id)) n++; return n; }
const heroLook = () => (FITM[S && S.fit] || FITS[0]).o;
/* a few times a second with the HUD: a newly earned look is announced once */
function fitCheck() {
  if (!running) return;
  S.fitGot = S.fitGot || {};
  for (const f of FITS) {
    if (fitGot(f.id) || f.v() < f.t) continue;
    S.fitGot[f.id] = 1; S.fitNew = 1;
    toast('👕 ' + L('Новый наряд: ') + f.n() + '. ' + L('Он в книге фермера'), 'bonus'); Sfx.play('goal');
    return;
  }
}
function fitWear(id) {
  if (!fitGot(id)) { Sfx.play('err'); return; }
  S.fit = id; Sfx.play('pop'); fxPoof(P.x, P.y - 10, 10); saveGame(); openAlbum('fit');
}
function fitHtml() {
  return '<p class="how">' + L('Наряды открываются за игру. Нажми, чтобы надеть.') + '</p><div class="fits">' + FITS.map(f => {
    const g = fitGot(f.id), on = (S.fit || 'farmer') === f.id;
    return '<button class="fitc' + (g ? '' : ' lock') + (on ? ' on' : '') + '" data-f="' + f.id + '"><canvas width="132" height="140"></canvas><b>' + f.n() + '</b><span>' + (on ? L('Надет') : g ? L('Надеть') : f.d() + ' · ' + fmt(Math.min(f.v(), f.t)) + '/' + f.t) + '</span></button>';
  }).join('') + '</div>';
}
function fitPaint() {
  document.querySelectorAll('.fitc[data-f]').forEach(b => {
    const c = b.querySelector('canvas').getContext('2d'), f = FITM[b.dataset.f];
    c.setTransform(2.35, 0, 0, 2.35, 66, 136);
    drawPerson(c, { x: 0, y: 0, vx: 0, vy: 0, face: 1, walk: 0, id: 0, swing: 0 }, Object.assign({}, f.o, { pill: false }));
    if (!fitGot(f.id)) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(120,140,115,.82)'; c.fillRect(0, 0, 132, 140); }
  });
}
/* hats: drawn over the head, b = how far the head has bobbed up, f = facing */
const HATS = {
  straw(c, b) { ell(c, 0, -36.5 - b, 14, 4.6, '#e2b13a'); ell(c, 0, -37.2 - b, 13, 3.8, '#f4c542'); c.fillStyle = '#ffd966'; rr(c, -7.6, -45 - b, 15.2, 9, 5); c.fill(); c.fillStyle = '#d94b3a'; rr(c, -7.8, -39 - b, 15.6, 3, 1.5); c.fill(); },
  goldstraw(c, b) { ell(c, 0, -36.5 - b, 15, 4.8, '#d99a00'); ell(c, 0, -37.2 - b, 14, 4, '#ffc21a'); c.fillStyle = '#ffdf6b'; rr(c, -7.6, -45 - b, 15.2, 9, 5); c.fill(); c.fillStyle = '#fff6cf'; rr(c, -7.8, -39 - b, 15.6, 3, 1.5); c.fill(); star(c, 5, -43 - b, 4.5 + Math.sin(T.t * 4) * 1.5, T.t); c.fillStyle = '#fff'; c.fill(); },
  chef(c, b) { circ(c, -5.5, -45 - b, 5.6, '#f1f1ee'); circ(c, 5.5, -45 - b, 5.6, '#f1f1ee'); circ(c, 0, -47.5 - b, 6.6, '#fff'); c.fillStyle = '#fff'; rr(c, -8, -43 - b, 16, 8, 2); c.fill(); c.fillStyle = '#d5dad3'; c.fillRect(-8, -37 - b, 16, 1.8); },
  cowboy(c, b) { c.fillStyle = '#7a4a22'; c.beginPath(); c.moveTo(-16, -40 - b); c.quadraticCurveTo(-9, -34 - b, 0, -34.5 - b); c.quadraticCurveTo(9, -34 - b, 16, -40 - b); c.quadraticCurveTo(10, -31.5 - b, 0, -31.8 - b); c.quadraticCurveTo(-10, -31.5 - b, -16, -40 - b); c.fill(); c.fillStyle = '#93602f'; c.beginPath(); c.moveTo(-8, -35 - b); c.lineTo(-7, -46 - b); c.quadraticCurveTo(-3, -48 - b, 0, -45 - b); c.quadraticCurveTo(3, -48 - b, 7, -46 - b); c.lineTo(8, -35 - b); c.closePath(); c.fill(); c.fillStyle = '#ffd23f'; c.fillRect(-8, -38.5 - b, 16, 2.4); },
  beanie(c, b) { c.fillStyle = '#d6394c'; c.beginPath(); c.arc(0, -35 - b, 9, Math.PI, 0); c.closePath(); c.fill(); c.fillStyle = '#fff'; rr(c, -9.6, -37 - b, 19.2, 4.6, 2.3); c.fill(); circ(c, 0, -45 - b, 3.6, '#fff'); },
  pirate(c, b, f) { c.fillStyle = '#c0283a'; c.beginPath(); c.arc(0, -34 - b, 9.2, Math.PI, 0); c.closePath(); c.fill(); for (const [x, y] of [[-4, -38], [2, -40], [5, -36.5]]) circ(c, x, y - b, 1.1, '#fff'); c.fillStyle = '#c0283a'; c.beginPath(); c.moveTo(-f * 8, -35 - b); c.lineTo(-f * 15, -32 - b); c.lineTo(-f * 13, -37.5 - b); c.closePath(); c.fill(); circ(c, f * 1.6 + 2.9 * f, -31.5 - b, 2.7, '#1d1d26'); c.strokeStyle = '#1d1d26'; c.lineWidth = 1; c.beginPath(); c.moveTo(-8.5, -33.5 - b); c.lineTo(8.5, -33 - b); c.stroke(); },
  top(c, b) { ell(c, 0, -37 - b, 12.5, 3.2, '#1d1930'); c.fillStyle = '#2b2542'; rr(c, -7.5, -51 - b, 15, 14, 2); c.fill(); c.fillStyle = '#e3b23c'; c.fillRect(-7.5, -41 - b, 15, 2.8); },
  wreath(c, b) { const col = ['#ff6fa5', '#ffd23f', '#fff', '#a56cf0', '#ff8a5c']; for (let i = 0; i < 7; i++) { const x = -9 + i * 3, y = -37 - b - Math.sin(i / 6 * Math.PI) * 3; circ(c, x, y + 1, 2.6, '#4caf50'); circ(c, x, y, 2.2, col[i % 5]); circ(c, x, y, 0.8, '#fff3b0'); } },
  wizard(c, b, f) { ell(c, 0, -37 - b, 14, 3.8, '#3b2a75'); c.fillStyle = '#5b3fa8'; c.beginPath(); c.moveTo(-9, -37 - b); c.quadraticCurveTo(-3, -48 - b, -f * 4, -57 - b); c.quadraticCurveTo(4, -48 - b, 9, -37 - b); c.closePath(); c.fill(); star5(c, 0, -43 - b, 3); c.fillStyle = '#ffd23f'; c.fill(); },
  crown(c, b) { c.fillStyle = '#ffc21a'; c.beginPath(); c.moveTo(-9, -36 - b); c.lineTo(-10, -47 - b); c.lineTo(-5, -42 - b); c.lineTo(0, -49 - b); c.lineTo(5, -42 - b); c.lineTo(10, -47 - b); c.lineTo(9, -36 - b); c.closePath(); c.fill(); c.fillStyle = '#e09a00'; c.fillRect(-9, -38.5 - b, 18, 2.6); circ(c, 0, -41.5 - b, 1.7, '#e63950'); circ(c, -5.5, -40.5 - b, 1.2, '#47a7ff'); circ(c, 5.5, -40.5 - b, 1.2, '#38c26b'); },
};

/* >>> 49_deco.js */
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

/* >>> 50_main.js */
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

})();
