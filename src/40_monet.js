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
