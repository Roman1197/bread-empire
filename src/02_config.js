/* ===== 02 config: world, items, production chains, boosts ===== */
const WORLD = { x0: -780, y0: -960, x1: 780, y1: 760 };
const TILE = 44, COLS = 8, ROWS = 6;
const FONT = '"Nunito","Rubik",ui-rounded,"SF Pro Rounded","Segoe UI",system-ui,-apple-system,Roboto,sans-serif';

/* v = base sell price */
const ITEMS = {
  wheat:   { n: L('Пшеница'),  v: 2 },
  flour:   { n: L('Мука'),     v: 7 },
  bread:   { n: L('Хлеб'),     v: 24 },
  berry:   { n: L('Клубника'), v: 40 },
  jam:     { n: L('Джем'),     v: 140 },
  cake:    { n: L('Торт'),     v: 480 },
  pumpkin: { n: L('Тыква'),    v: 700 },
  puree:   { n: L('Пюре'),     v: 2400 },
  pie:     { n: L('Пирог'),    v: 8200 },
  flower:    { n: L('Цветы'),     v: 12000 },
  honey:     { n: L('Мёд'),       v: 42000 },
  medovik:   { n: L('Медовик'),   v: 145000 },
  cocoa:     { n: L('Какао'),     v: 210000 },
  choco:     { n: L('Шоколад'),   v: 735000 },
  truffle:   { n: L('Трюфели'),   v: 2500000 },
  sunflower: { n: L('Подсолнух'), v: 3600000 },
  seeds:     { n: L('Семечки'),   v: 12600000 },
  oil:       { n: L('Масло'),     v: 44000000 },
  sufgan:    { n: L('Пончики'),   v: 60 },   /* Hanukkah event only; price follows progress (44_event.js) */
};

/* Each chain: field (crop) -> building 1 (crop -> it1) -> building 2 (it1 [+ ex2] -> it2) -> market */
const CHAINS = [
  {
    id: 'wheat', name: L('Пшеничное поле'), short: L('Пшеница'), ic: '🌾',
    crop: 'wheat', it1: 'flour', it2: 'bread',
    n1: L('Мельница'), n2: L('Пекарня'), s1: 'windmill', s2: 'house',
    hs: { wall: '#f7e2b8', roof: '#c9533a', trim: '#8a3a28' },
    grow: 8, r1: 1.3, r2: 1.0, unlock: 0, cost1: 220, cost2: 1500, cs: 1,
    field: { cx: -390, cy: 40, ent: 'e' },
    b1: { x: -300, y: -218, w: 110, h: 48, zx: -300, zy: -144 },
    b2: { x: -100, y: -240, w: 120, h: 50, zx: -100, zy: -160 },
    pads: { h: [-175, 150], c1: [-395, -144], c2: [-195, -160] },
    cover: null, col: '#f2c230', vest: '#f08a24',
  },
  {
    id: 'berry', name: L('Ягодная поляна'), short: L('Ягоды'), ic: '🍓',
    crop: 'berry', it1: 'jam', it2: 'cake',
    n1: L('Джемоварня'), n2: L('Кондитерская'), s1: 'cauldron', s2: 'house',
    ex2: 'flour',   /* second ingredient of workshop 2: every cake takes 1 jam + 1 flour */
    hs: { wall: '#ffd9e8', roof: '#e0568f', trim: '#a82e63' },
    grow: 11, r1: 1.3, r2: 1.0, unlock: 8000, cost1: 12000, cost2: 45000, cs: 40,
    field: { cx: 390, cy: 40, ent: 'w' },
    b1: { x: 300, y: -218, w: 110, h: 48, zx: 300, zy: -144 },
    b2: { x: 100, y: -240, w: 120, h: 50, zx: 100, zy: -160 },
    pads: { h: [175, 150], c1: [395, -144], c2: [195, -160], unlock: [140, 100] },
    cover: { x0: 190, y0: -330, x1: 610, y1: 210 }, col: '#e63950', vest: '#e85d9a',
  },
  {
    id: 'pumpkin', name: L('Тыквенная ферма'), short: L('Тыквы'), ic: '🎃',
    crop: 'pumpkin', it1: 'puree', it2: 'pie',
    n1: L('Пресс для пюре'), n2: L('Пирожковая'), s1: 'press', s2: 'house',
    hs: { wall: '#ffe9b5', roof: '#a8632b', trim: '#6b3a18' },
    grow: 15, r1: 1.3, r2: 1.0, unlock: 150000, cost1: 220000, cost2: 1000000, cs: 1800,
    field: { cx: 0, cy: 500, ent: 'n' },
    b1: { x: -130, y: 235, w: 110, h: 48, zx: -130, zy: 311 },
    b2: { x: 130, y: 235, w: 120, h: 50, zx: 130, zy: 311 },
    pads: { h: [-230, 500], c1: [-225, 311], c2: [225, 311], unlock: [0, 215] },
    cover: { x0: -200, y0: 355, x1: 200, y1: 650 }, col: '#f58a1f', vest: '#2bb5a0',
  },
  {
    id: 'flowers', name: L('Цветочный луг'), short: L('Цветы'), ic: '🌸',
    crop: 'flower', it1: 'honey', it2: 'medovik',
    n1: L('Пасека'), n2: L('Медовая пекарня'), s1: 'hives', s2: 'house',
    hs: { wall: '#fff0b8', roof: '#c9871f', trim: '#8a5a12' },
    grow: 20, r1: 1.3, r2: 1.0, unlock: 2400000, cost1: 3500000, cost2: 15000000, cs: 25000,
    field: { cx: -530, cy: 585, ent: 'n' },
    b1: { x: -640, y: 285, w: 110, h: 48, zx: -640, zy: 361 },
    b2: { x: -420, y: 285, w: 120, h: 50, zx: -420, zy: 361 },
    pads: { h: [-312, 585], c1: [-530, 361], c2: [-325, 361], unlock: [-300, 232] },
    cover: { x0: -760, y0: 290, x1: -282, y1: 740 }, col: '#f2b52e', vest: '#d9961c',
  },
  {
    id: 'cocoa', name: L('Какао-плантация'), short: L('Какао'), ic: '🍫',
    crop: 'cocoa', it1: 'choco', it2: 'truffle',
    n1: L('Шоколадный чан'), n2: L('Конфетная фабрика'), s1: 'vat', s2: 'house',
    ex2: 'honey',   /* truffles = chocolate + honey from the apiary */
    hs: { wall: '#ead6c6', roof: '#6b3a2a', trim: '#43221a' },
    grow: 26, r1: 1.3, r2: 1.0, unlock: 30000000, cost1: 45000000, cost2: 170000000, cs: 400000,
    field: { cx: 530, cy: 585, ent: 'n' },
    b1: { x: 640, y: 285, w: 110, h: 48, zx: 640, zy: 361 },
    b2: { x: 420, y: 285, w: 120, h: 50, zx: 420, zy: 361 },
    pads: { h: [312, 585], c1: [530, 361], c2: [325, 361], unlock: [300, 232] },
    cover: { x0: 282, y0: 290, x1: 760, y1: 740 }, col: '#8c5a3c', vest: '#7b4fb8',
  },
  {
    id: 'sunflower', name: L('Подсолнечное поле'), short: L('Подсолнухи'), ic: '🌻',
    crop: 'sunflower', it1: 'seeds', it2: 'oil',
    n1: L('Сушилка семечек'), n2: L('Маслобойня'), s1: 'house', s2: 'press', press: '#e2b43a',
    hs: { wall: '#fff3c4', roof: '#d79a1e', trim: '#8a5a12' },
    grow: 30, r1: 1.3, r2: 1.0, unlock: 720000000, cost1: 1100000000, cost2: 4000000000, cs: 7000000,
    field: { cx: 0, cy: -760, ent: 's' },
    b1: { x: -150, y: -505, w: 120, h: 50, zx: -150, zy: -425 },
    b2: { x: 150, y: -500, w: 110, h: 48, zx: 150, zy: -426 },
    pads: { h: [-250, -760], c1: [-268, -425], c2: [268, -426], unlock: [0, -340] },
    cover: { x0: -330, y0: -940, x1: 330, y1: -385 }, col: '#f2c230', vest: '#e0a21a',
  },
];

/* decorative dirt paths (world coords) */
const PATHS = [
  [[0, 80], [-110, 62], [-214, 40]],
  [[0, 80], [-100, -160]],
  [[-100, -160], [-300, -144]],
  [[-300, -144], [-300, -96]],
  [[0, 80], [110, 62], [214, 40]],
  [[0, 80], [100, -160]],
  [[100, -160], [300, -144]],
  [[300, -144], [300, -96]],
  [[0, 80], [0, 368]],
  [[-130, 311], [130, 311]],
  [[0, 80], [-150, 150], [-330, 235], [-420, 361]],
  [[-420, 361], [-640, 361]],
  [[-530, 361], [-530, 440]],
  [[0, 80], [150, 150], [330, 235], [420, 361]],
  [[420, 361], [640, 361]],
  [[530, 361], [530, 440]],
  [[0, -25], [0, -425]],
  [[-150, -425], [150, -425]],
  [[0, -425], [0, -628]],
];

/* worker roles (per chain). base price is multiplied by chain scale */
const ROLES = {
  h:  { name: L('Сборщик'), max: 6, base: 40,  g: 1.9, ic: '🧑‍🌾' },
  c1: { name: L('Курьер'),  max: 4, base: 250, g: 1.9, ic: '🚚' },
  c2: { name: L('Грузчик'), max: 4, base: 800, g: 1.9, ic: '📦' },
};

/* timed boosts that crates give */
const BOOSTS = {
  speed:  { name: L('Турбо-ботинки'),  ic: '👟', dur: 25 },
  income: { name: L('Двойной доход'),  ic: '💰', dur: 30 },
  grow:   { name: L('Супер-рост'),     ic: '🌱', dur: 25 },
  work:   { name: L('Бодрая команда'), ic: '⚡', dur: 25 },
  cash:   { name: L('Мешок монет'),    ic: '👛', dur: 0 },
  ad:     { name: L('Доход ×2'),       ic: '📺', dur: 300 },
};

const SAVE_KEY = 'bread-empire-v1';
const PRESTIGE_BASE = 20000000;  /* runEarned for the first golden ear; n ears need n*n*PRESTIGE_BASE */
const PRESTIGE_BONUS = 0.2;    /* +20% income per golden ear */
