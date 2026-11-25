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
  };
  const gap = { pop: 28, coin: 45, drop: 40, tick: 55, buy: 80, unlock: 200, goal: 200, boost: 200, err: 250, whoosh: 120 };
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
  return { init, play, set: v => { on = !!v; music(); }, music, playing: () => mRun };
})();
