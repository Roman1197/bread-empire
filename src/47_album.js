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
  if (albCount() === 0) { if (S.albMiss >= ALB_FIRST) goldFind(t); return; }   /* the first one soon, to show what it is */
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
  const dn = S.ch[1].unlocked && !S.decoSeen, sig = (running && (albCount() > 0 || fitCount() > 1 || S.ch[1].unlocked)) + '|' + !!(S.albNew || S.fitNew || dn);
  if (sig === albSig) return;
  albSig = sig;
  b.classList.toggle('show', sig.startsWith('true')); b.classList.toggle('dot', !!(S.albNew || S.fitNew || dn));
}
