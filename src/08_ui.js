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
  $('bBook').addEventListener('click', () => { Sfx.init(); openAlbum(S.albNew ? 'gold' : S.fitNew ? 'fit' : S.ch[1].unlocked && !S.decoSeen ? 'deco' : 'gold'); });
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
