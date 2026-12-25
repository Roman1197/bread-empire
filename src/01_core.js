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
