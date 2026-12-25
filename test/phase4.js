/* phase 4 audit: saves (fresh, legacy, damaged, backup code), prestige, Hanukkah mode, languages, a long soak, region balance */
const { chromium } = require('playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const URL = 'file:///home/claude/game/index.html?debug';
async function open(b, q, lang) {
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  if (lang) await ctx.addInitScript(l => { try { localStorage.setItem('bread-empire-lang', l); } catch (e) {} }, lang);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL + (q || ''), { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(400);
  await p.click('#bPlay', { force: true }); await p.waitForTimeout(300);
  await p.evaluate(() => { const G = __g; G.S.daily.last = G.dayKey(); G.achAllDone(); G.setPaused(true); G.S.intro = true; });
  return { p, ctx, errs, g: (f, a) => p.evaluate(f, a) };
}
/* every number anywhere in the save must be finite */
const SCAN = `(function scan(o, path, bad) { if (o === null || o === undefined) return bad; if (typeof o === 'number') { if (!isFinite(o)) bad.push(path); return bad; }
  if (typeof o === 'object') for (const k in o) scan(o[k], path + '.' + k, bad); return bad; })`;
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  /* ---------- saves and prestige ---------- */
  {
    const { p, errs, g } = await open(b);
    const r = await g(SCAN => {
      const G = __g, out = {}, scan = eval(SCAN), dt = 1 / 30;
      const fresh = G.newState();
      out.fresh = fresh.rg === 0 && fresh.mg && typeof fresh.mg === 'object' && ['burned', 'bought', 'ordRush', 'ordBulk', 'ordMiss'].every(k => fresh.stats[k] === 0);
      /* a legacy save: none of the new fields */
      const old = JSON.parse(JSON.stringify(G.S)); delete old.rg; delete old.mg; delete old.lv; delete old.xp; delete old.seen;
      for (const k of ['burned', 'bought', 'ordRush', 'ordBulk', 'ordMiss']) delete old.stats[k]; delete old.upg.stam;
      old.money = 5000; old.ch[1].unlocked = true;
      G.loadSave(old); G.setPaused(true);
      out.legacy = G.S.rg === 0 && G.S.lv >= 1 && G.S.mg && G.S.money === 5000 && (G.S.upg.stam | 0) === 0;
      for (let k = 0; k < 900; k++) G.update(dt);
      out.legacyNaN = scan(G.S, 'S', []);
      /* a damaged save */
      const bad = JSON.parse(JSON.stringify(G.S));
      bad.rg = -7; bad.mg = { '0_0': Date.now() + 9e9, '0_1': 'x', '1_0': Date.now() - 1000 }; bad.upg.stam = 999; bad.upg.spd = -4; bad.money = null; bad.lv = 400; bad.stats.burned = 'lots';
      G.loadSave(bad); G.setPaused(true);
      out.damaged = { rg: G.S.rg, region: G.regionNow().id, mg: Object.keys(G.S.mg), stam: G.S.upg.stam, spd: G.S.upg.spd, money: G.S.money, lv: G.S.lv, burned: G.S.stats.burned };
      for (let k = 0; k < 300; k++) G.update(dt);
      out.damagedNaN = scan(G.S, 'S', []);
      return out;
    }, SCAN);
    ok(r.fresh, 'a fresh save has every new field with its default');
    ok(r.legacy && !r.legacyNaN.length, 'a legacy save loads, gets defaults and runs 30 s cleanly ' + r.legacyNaN.join(','));
    const d = r.damaged;
    ok(d.rg === 0 && d.region === 'meadow', 'a broken region number is repaired');
    ok(d.mg.length === 1 && d.mg[0] === '1_0', 'cooldowns from the future or junk are dropped, real ones kept');
    ok(d.stam === 10 && d.spd === 0 && d.money === 0 && d.lv === 99 && d.burned === 0, 'levels, money and stats are clamped (' + JSON.stringify(d) + ')');
    ok(!r.damagedNaN.length, 'the repaired save runs cleanly');
    /* backup code round trip keeps the new fields */
    const bk = await g(async () => {
      const G = __g, S = G.S; S.rg = 2; S.mg = { '0_0': Date.now() - 2000 }; S.upg.stam = 3; S.lv = 17; S.stats.ordRush = 4; S.money = 777;
      const code = await G.bkCode(); const sv = await G.bkParse(code);
      G.resetAll(); G.setPaused(true);
      const blank = { rg: G.S.rg, stam: G.S.upg.stam | 0 };
      sv.saved = Date.now(); G.loadSave(sv); G.setPaused(true);
      return { code: code.slice(0, 7), blank, rg: G.S.rg, mg: !!G.S.mg['0_0'], stam: G.S.upg.stam, lv: G.S.lv, rush: G.S.stats.ordRush, money: G.S.money };
    });
    ok(bk.code === 'BREAD1.' && bk.blank.rg === 0 && bk.rg === 2 && bk.mg && bk.stam === 3 && bk.lv === 17 && bk.rush === 4 && bk.money === 777, 'a BREAD1 backup code keeps region, cooldowns, stamina, level and stats ' + JSON.stringify(bk));
    /* prestige keeps region and level; a mini-game open at that moment is closed */
    const pr = await g(() => {
      const G = __g, S = G.S; S.totalEarned = 1e15; S.runEarned = 1e15; S.rg = 2; S.lv = 30; S.upg.stam = 5;
      const w = G.W.procs[0][0]; w.st.built = true; S.mg = {}; G.openMini(w);
      const was = G.MINI.open, m0 = S.money;
      const gain = G.doPrestige();
      return { gain, was, open: G.MINI.open, rg: G.S.rg, lv: G.S.lv, stam: G.S.upg.stam | 0, stam1: G.P.stam, box: document.querySelector('#mini.on') ? 1 : 0 };
    });
    ok(pr.gain > 0 && pr.rg === 2 && pr.lv === 30, 'prestige keeps the region and the level');
    ok(pr.stam === 0, 'prestige resets the run upgrades (stamina)');
    ok(pr.was && !pr.open && !pr.box, 'a mini-game open at prestige is closed');
    /* the clock set back: a cooldown in the future does not lock the workshop */
    const clk = await g(() => { const G = __g; const w = G.W.procs[0][0]; w.st.built = true; G.S.mg = { '0_0': Date.now() + 3600e3 }; G.openMini(w); const o = G.MINI.open; G.miniClose(); return o; });
    ok(clk, 'a cooldown stamped in the future (clock set back) does not lock the workshop');
    /* closing early pays nothing and sets no cooldown */
    const early = await g(() => { const G = __g; const w = G.W.procs[0][0]; G.S.mg = {}; const m0 = G.S.money; G.openMini(w); G.miniClose(); return { paid: G.S.money - m0, cd: !!G.S.mg['0_0'] }; });
    ok(early.paid === 0 && !early.cd, 'closing a mini-game early pays nothing and sets no cooldown');
    ok(!errs.length, 'no errors in the save checks ' + errs.join(' | '));
  }
  /* ---------- a long soak with everything on, in the rain, then the region economy ---------- */
  {
    const { p, errs, g } = await open(b);
    const r = await g(SCAN => {
      const G = __g, S = G.S, scan = eval(SCAN), dt = 1 / 30, out = {};
      const setup = rg => {
        G.resetAll(); G.setPaused(true); G.S.intro = true; const S = G.S; S.daily.last = G.dayKey(); S.money = 1e18; S.rg = rg;
        for (let i = 0; i < G.CHAINS.length; i++) { const u = G.W.pads.find(q => q.id === 'u' + i); if (u && u.visible()) u.buy();
          for (let n = 0; n < 6; n++) G.buyUpg('hh' + i, true);
          for (const k of [0, 1]) { const pd = G.W.pads.find(q => q.id === 'b' + (k + 1) + '_' + i); if (pd && pd.visible()) pd.buy(); }
          for (const u of ['plots', 'grow', 'rate1_' + i, 'rate2_' + i]) for (let n = 0; n < 8; n++) G.buyUpg(u.length > 6 ? u : u + i, false);
          for (const role of ['hc1_', 'hc2_']) for (let n = 0; n < 4; n++) G.buyUpg(role + i, true);
        }
        S.money = 0;
      };
      /* soak: 10 minutes in the rain with every system running */
      setup(3); let maxParts = 0, maxOrders = 0, kinds = {};
      for (let k = 0; k < 30 * 600; k++) {
        G.update(dt);
        if (k % 30 === 0) { maxParts = Math.max(maxParts, G.FX.parts.length); for (const o of G.W.orders) kinds[o.kind] = 1; maxOrders = Math.max(maxOrders, G.W.orders.length); }
        if (k === 30 * 200) { const w = G.W.procs[2][1]; G.S.mg = {}; G.openMini(w); }
        if (k === 30 * 230) G.miniClose();
      }
      out.soakNaN = scan(G.S, 'S', []); out.maxParts = maxParts; out.kinds = Object.keys(kinds); out.earned = G.S.runEarned; out.burned = G.S.stats.burned;
      /* region economy: same farm, five minutes, each region */
      out.reg = {};
      for (let rg = 0; rg < 4; rg++) { setup(rg); for (const w of G.W.workers) { w.tire = 1e9; w.rest = false; }   /* region effects only: keep the team working */
        for (let k = 0; k < 30 * 300; k++) { G.WX.t = 1e9; G.update(dt); } out.reg[G.regionNow().id] = G.S.runEarned; }
      return out;
    }, SCAN);
    console.log(JSON.stringify({ maxParts: r.maxParts, kinds: r.kinds, burned: r.burned, reg: r.reg }));
    ok(!r.soakNaN.length, 'a 10-minute soak with everything on stays clean ' + r.soakNaN.slice(0, 5).join(','));
    ok(r.maxParts <= 701, 'particles stay under the cap (' + r.maxParts + ')');
    ok(r.earned > 0, 'the soak farm earns money');
    const base = r.reg.meadow, rat = Object.fromEntries(Object.entries(r.reg).map(([k, v]) => [k, +(v / base).toFixed(2)]));
    ok(Object.values(rat).every(x => x >= 0.8 && x <= 1.25), 'every region earns within -20%..+25% of the meadow with a full farm ' + JSON.stringify(rat));
    ok(!errs.length, 'no errors in the soak ' + errs.join(' | '));
  }
  /* ---------- Hanukkah mode with the new systems ---------- */
  {
    const { p, errs, g } = await open(b, '&event=hanukkah');
    const r = await g(() => {
      const G = __g, S = G.S, dt = 1 / 30; S.money = 1e15;
      for (let i = 0; i < 4; i++) { S.ch[i].unlocked = true; S.ch[i].procs[0].built = S.ch[i].procs[1].built = true; }
      G.buildWorld && G.buildWorld();
      G.setPaused(false); let bulk = 0, rush = 0, suf = 0;
      for (let k = 0; k < 40; k++) { G.W.orders.length = 0; const o = G.newOrder(k % 2 ? 'bulk' : 'rush'); if (o) { if (o.kind === 'bulk') bulk++; if (o.kind === 'rush') rush++; if (o.t === 'sufgan' || o.t2 === 'sufgan') suf++; } }
      for (let k = 0; k < 30 * 60; k++) G.update(dt);
      return { ev: !!G.W.ev, bulk, rush, suf };
    });
    ok(r.ev, 'the Hanukkah event is on');
    ok(r.bulk > 0 && r.rush > 0, 'rush and bulk orders work during the event (' + r.suf + ' asked for doughnuts)');
    ok(!errs.length, 'no errors in event mode ' + errs.join(' | '));
  }
  /* ---------- English and Hebrew: the new text is translated ---------- */
  for (const lang of ['en', 'he']) {
    const { p, errs, g } = await open(b, '', lang);
    const r = await g(() => {
      const G = __g; const t = [];
      for (let rg = 0; rg < 4; rg++) { G.S.rg = rg; t.push(G.regionNow().name, G.regionModText()); }
      t.push(G.L ? '' : ''); return t.join(' | ');
    });
    await p.click('#bMenu', { force: true }); await p.waitForTimeout(300);
    const menu = (await p.textContent('#mbox')).replace('Русский', '');   /* the language button names itself */
    ok(!/[А-Яа-яЁё]/.test(r), lang + ': region names and effects have no Russian left: ' + r.slice(0, 90) + '…');
    ok(!/[А-Яа-яЁё]/.test(menu), lang + ': the menu has no Russian left');
    ok(!errs.length, lang + ': no errors ' + errs.join(' | '));
  }
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS');
})();
