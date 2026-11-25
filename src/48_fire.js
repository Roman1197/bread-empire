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
