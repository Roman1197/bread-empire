/* monetization: hidden in a plain browser; demo mode; app mode with mocked AdMob + RevenueCat plugins */
const { chromium } = require('playwright');
let fails = 0;
const check = (ok, name, info) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + info : '')); };
const URL = 'file:///home/claude/game/index.html';
const MOCK = () => {
  window.__log = [];
  const L = {};
  const AdMob = {
    initialize: async o => { __log.push('init:' + o.initializeForTesting); },
    requestConsentInfo: async () => ({ status: 'NOT_REQUIRED', isConsentFormAvailable: false }),
    showConsentForm: async () => {},
    addListener: (ev, f) => { L[ev] = f; return { remove() {} }; },
    prepareRewardVideoAd: async o => { __log.push('prep:' + o.adId); },
    showRewardVideoAd: async () => { __log.push('show'); setTimeout(() => { L.onRewardedVideoAdReward && L.onRewardedVideoAdReward({}); L.onRewardedVideoAdDismissed && L.onRewardedVideoAdDismissed(); }, 50); return { type: 'coins', amount: 1 }; },
  };
  let owned = [];
  const Purchases = {
    configure: async o => { __log.push('rc:' + o.apiKey); },
    getProducts: async o => ({ products: o.productIdentifiers.map((id, i) => ({ identifier: id, priceString: ['₪11.90', '₪14.90', '₪3.90', '₪19.90'][i] })) }),
    getCustomerInfo: async () => ({ customerInfo: { entitlements: { active: {} }, nonSubscriptionTransactions: owned.map(p => ({ productIdentifier: p })) } }),
    purchaseStoreProduct: async o => {
      if (window.__cancel) { const e = new Error('cancelled'); e.userCancelled = true; throw e; }
      owned.push(o.product.identifier); __log.push('buy:' + o.product.identifier);
      return { productIdentifier: o.product.identifier, customerInfo: { entitlements: { active: {} }, nonSubscriptionTransactions: owned.map(p => ({ productIdentifier: p })) } };
    },
    restorePurchases: async () => ({ customerInfo: { entitlements: { active: {} }, nonSubscriptionTransactions: [{ productIdentifier: 'income_x2' }] } }),
  };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { AdMob, Purchases } };
  window.BREAD_APP = { admob: { test: true, rewardedAndroid: 'ca-app-pub-TEST/android', rewardedIos: 'ca-app-pub-TEST/ios' }, revenuecat: { androidKey: 'goog_TEST', iosKey: '' } };
};
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const mk = async (init) => {
    const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    if (init) await ctx.addInitScript(init);
    const p = await ctx.newPage();
    p.errs = [];
    p.on('pageerror', e => p.errs.push('PAGEERROR: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
    return p;
  };
  const start = async (p, url) => {
    await p.goto(url, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(500);
    await p.click('#bPlay', { force: true }); await p.waitForTimeout(300);
    await p.evaluate(() => { __g.achAllDone(); __g.S.daily.last = __g.dayKey(); });
    await p.evaluate(() => { const S = __g.S; S.ch[0].procs[0].built = true; S.ch[0].procs[1].built = true; S.ch[1].unlocked = true; });
    await p.waitForTimeout(400);
  };

  // ---- 1. plain browser: nothing
  const p1 = await mk();
  await start(p1, URL + '?debug');
  await p1.evaluate(() => __g.setShop(true)); await p1.waitForTimeout(200);
  const r1 = await p1.evaluate(() => ({ tab: !!document.querySelector('.tab[data-tab="prem"]'), hud: document.getElementById('bAdHud').classList.contains('on') }));
  check(!r1.tab && !r1.hud, '1 plain browser: no shop tab, no ad button', JSON.stringify(r1));

  // ---- 2. demo mode
  const p2 = await mk();
  await start(p2, URL + '?debug&shopdemo');
  const hud = await p2.evaluate(() => document.getElementById('bAdHud').classList.contains('on'));
  check(hud, '2a demo: ad button shown after the tutorial');
  await p2.click('#bAdHud', { force: true }); await p2.waitForTimeout(200);
  await p2.click('.mbtn.gold'); await p2.waitForTimeout(300);
  const r2 = await p2.evaluate(() => { const g = __g; return { ad: Math.round(g.BO.ad), hud: document.getElementById('bAdHud').classList.contains('on') }; });
  check(r2.ad >= 298 && !r2.hud, '2b demo ad gives 5 min x2 income and hides the button', JSON.stringify(r2));
  await p2.evaluate(() => __g.setShop(true)); await p2.waitForTimeout(200);
  await p2.click('.tab[data-tab="prem"]'); await p2.waitForTimeout(300);
  await p2.screenshot({ path: '/tmp/shots/prem_demo.png' });
  await p2.click('.prm[data-prod="ears_10"] .pbuy'); await p2.waitForTimeout(200); await p2.click('.mbtn.gold'); await p2.waitForTimeout(300);
  await p2.click('.prm[data-prod="income_x2"] .pbuy'); await p2.waitForTimeout(200); await p2.click('.mbtn.gold'); await p2.waitForTimeout(300);
  const r3 = await p2.evaluate(() => { const g = __g, S = g.S; return { gbuy: S.gbuy, gold: S.gold, free: g.goldFree(), x2: !!S.prem.x2, btn: document.querySelector('.prm[data-prod="income_x2"] .buy').textContent }; });
  check(r3.gbuy === 10 && r3.gold === 0 && r3.free === 10 && r3.x2 && r3.btn === 'Куплено', '2c demo purchases: ears for the shop only, x2 owned', JSON.stringify(r3));
  const r4 = await p2.evaluate(() => {
    const g = __g; g.BO.ad = 0;
    const S0 = g.S; S0.runEarned = g.PRESTIGE_BASE * 4; g.doPrestige();
    const a = { x2: !!g.S.prem.x2, gbuy: g.S.gbuy };
    return a;
  });
  check(r4.x2 && r4.gbuy === 10, '2d purchases survive a new farm', JSON.stringify(r4));
  await p2.evaluate(() => { window.confirm = () => true; });
  const r5 = await p2.evaluate(() => { __g.resetAll(); return { x2: !!__g.S.prem.x2, gbuy: __g.S.gbuy, gold: __g.S.gold, spent: __g.S.gspent }; });
  check(r5.x2 && r5.gbuy === 10 && r5.gold === 0 && r5.spent === 0, '2e purchases survive a full reset', JSON.stringify(r5));

  // ---- 3. app mode with mocked plugins
  const p3 = await mk(MOCK);
  await start(p3, URL + '?debug');
  await p3.waitForTimeout(300);
  const log0 = await p3.evaluate(() => __log.slice());
  check(log0.includes('init:true') && log0.includes('prep:ca-app-pub-TEST/android') && log0.includes('rc:goog_TEST'), '3a app: AdMob (test ads) and RevenueCat set up with Android ids', JSON.stringify(log0));
  await p3.evaluate(() => __g.setShop(true)); await p3.waitForTimeout(200);
  await p3.click('.tab[data-tab="prem"]'); await p3.waitForTimeout(300);
  const prices = await p3.$$eval('.prm[data-prod] .buy', x => x.map(e => e.textContent));
  check(prices.join(',') === '₪11.90,₪14.90,₪3.90,₪19.90', '3b store prices shown in local currency', prices.join(','));
  await p3.click('#bAd'); await p3.waitForTimeout(500);
  const r6 = await p3.evaluate(() => ({ ad: Math.round(__g.BO.ad), log: __log.filter(x => /show|prep/.test(x)).length }));
  check(r6.ad >= 298 && r6.log >= 3, '3c real-ad flow: shown, rewarded, next ad preloaded', JSON.stringify(r6));
  await p3.evaluate(() => { window.__cancel = true; });
  await p3.click('.prm[data-prod="ears_60"] .pbuy'); await p3.waitForTimeout(400);
  const r7 = await p3.evaluate(() => ({ gbuy: __g.S.gbuy | 0, toast: document.getElementById('toasts').textContent }));
  check(r7.gbuy === 0 && !/не прошла/.test(r7.toast), '3d cancelled purchase: nothing granted, no error message', JSON.stringify(r7));
  await p3.evaluate(() => { window.__cancel = false; });
  await p3.click('.prm[data-prod="ears_60"] .pbuy'); await p3.waitForTimeout(400);
  await p3.click('#bRestore'); await p3.waitForTimeout(400);
  const r8 = await p3.evaluate(() => ({ gbuy: __g.S.gbuy, x2: !!__g.S.prem.x2 }));
  check(r8.gbuy === 60 && r8.x2, '3e purchase grants ears; restore brings back the permanent x2', JSON.stringify(r8));
  await p3.screenshot({ path: '/tmp/shots/prem_app.png' });

  // offline popup offers doubling
  const r9 = await p3.evaluate(() => { const g = __g; g.S.autoRate = 100; g.setShop(false); g.applyOffline(3600); return document.getElementById('mbox').textContent; });
  check(/Удвоить/.test(r9), '4 offline earnings can be doubled with an ad', r9.slice(0, 90));

  const errs = [...p1.errs, ...p2.errs, ...p3.errs];
  check(errs.length === 0, '5 no page errors', errs.join('\n'));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
