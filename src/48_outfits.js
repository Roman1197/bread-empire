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
