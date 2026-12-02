/* ===== 06 regions: farm levels. After every few endless tasks comes a region challenge. Finishing it opens the next
   region: a new look for the whole farm (ground tint and weather) and a bigger challenge each time. ===== */
/* mods: plant / animal growth speed, workshop heat build-up, market prices, order tips, customer patience, wet paths.
   Each region helps something and hurts something else, so the player shifts priorities instead of waiting. */
const REGIONS = [
  { id: 'meadow', name: L('Летний луг'),        tint: null,                       weather: null,   ic: '🌻', mods: {} },
  { id: 'snow',   name: L('Зимняя ферма'),      tint: 'rgba(190,220,255,.26)',    weather: 'snow',  ic: '❄️', mods: { plant: 0.8, heat: 0.6, tip: 1.25, pat: 1.1 } },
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
