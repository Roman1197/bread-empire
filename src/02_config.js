/* ===== 02 config: world, items, production chains, boosts ===== */
const WORLD = { x0: -1500, y0: -1250, x1: 1500, y1: 1250 };   /* west and east wings hold the animal districts; horses in the north-east, pigs in the south */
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
  egg:       { n: L('Яйца'),       v: 64000000 },
  mayo:      { n: L('Майонез'),    v: 225000000 },
  sandwich:  { n: L('Сэндвичи'),   v: 780000000 },
  milk:      { n: L('Молоко'),     v: 1100000000 },
  cheese:    { n: L('Сыр'),        v: 3900000000 },
  pizza:     { n: L('Пицца'),      v: 13600000000 },
  wool:      { n: L('Шерсть'),     v: 19500000000 },
  yarn:      { n: L('Пряжа'),      v: 68000000000 },
  sweater:   { n: L('Свитер'),     v: 240000000000 },
  fish:      { n: L('Рыба'),       v: 345000000000 },
  smoked:    { n: L('Копчёная рыба'), v: 1200000000000 },
  canned:    { n: L('Консервы'),   v: 4250000000000 },
  pork:      { n: L('Свинина'),   v: 16000000000000 },
  sausage:   { n: L('Колбаса'),    v: 55000000000000 },
  hotdog:    { n: L('Хот-доги'),   v: 240000000000000 },
  oat:       { n: L('Овёс'),       v: 150000000000000 },
  flakes:    { n: L('Хлопья'),     v: 500000000000000 },
  granola:   { n: L('Мюсли'),      v: 2000000000000000 },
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
    pads: { h: [-178, -45], c1: [-395, -144], c2: [-195, -160] },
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
    pads: { h: [178, -45], c1: [395, -144], c2: [195, -160], unlock: [140, 100] },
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
  /* ---- animal districts: the "field" is a pen (or a pond), each tile holds an animal that produces ---- */
  {
    id: 'hens', name: L('Птичий двор'), short: L('Курицы'), ic: '🐔', animal: 'hen',
    crop: 'egg', it1: 'mayo', it2: 'sandwich',
    n1: L('Майонезный цех'), n2: L('Сэндвичная'), s1: 'vat', s2: 'house', vat: { body: '#e9e2cf', band: '#b9ae93', liq: '#fff3b8', dark: '#cbbd8e' },
    ex2: 'bread',   /* a sandwich = mayonnaise + bread from the bakery */
    hs: { wall: '#fff6dc', roof: '#e8a33d', trim: '#9a5f17' },
    grow: 34, r1: 1.3, r2: 1.0, unlock: 11000000000, cost1: 16500000000, cost2: 60000000000, cs: 110000000,
    field: { cx: -1180, cy: -400, ent: 'e' },
    b1: { x: -1270, y: -134, w: 110, h: 48, zx: -1270, zy: -60 },
    b2: { x: -1040, y: -134, w: 120, h: 50, zx: -1040, zy: -60 },
    pads: { h: [-930, -400], c1: [-1385, -60], c2: [-930, -60], unlock: [-820, -60] },
    cover: { x0: -1400, y0: -620, x1: -950, y1: -10 }, col: '#f5d77a', vest: '#ffb347',
  },
  {
    id: 'cows', name: L('Молочная ферма'), short: L('Коровы'), ic: '🐄', animal: 'cow',
    crop: 'milk', it1: 'cheese', it2: 'pizza',
    n1: L('Сыроварня'), n2: L('Пиццерия'), s1: 'barn', s2: 'house', barn: '#c9433a',
    ex2: 'flour',   /* pizza = cheese + flour */
    hs: { wall: '#fff1e0', roof: '#c0392b', trim: '#7b241c' },
    grow: 38, r1: 1.3, r2: 1.0, unlock: 195000000000, cost1: 290000000000, cost2: 1070000000000, cs: 1950000000,
    field: { cx: -1180, cy: 450, ent: 'e' },
    b1: { x: -1270, y: 150, w: 110, h: 48, zx: -1270, zy: 224 },
    b2: { x: -1040, y: 150, w: 120, h: 50, zx: -1040, zy: 224 },
    pads: { h: [-930, 450], c1: [-1385, 224], c2: [-930, 224], unlock: [-820, 224] },
    cover: { x0: -1400, y0: 60, x1: -950, y1: 640 }, col: '#f4f4f4', vest: '#3d7bd9',
  },
  {
    id: 'sheep', name: L('Овечье пастбище'), short: L('Овцы'), ic: '🐑', animal: 'sheep',
    crop: 'wool', it1: 'yarn', it2: 'sweater',
    n1: L('Прядильня'), n2: L('Ателье'), s1: 'barn', s2: 'house', barn: '#5b7fb5',
    hs: { wall: '#eef2ff', roof: '#6a5acd', trim: '#3f3590' },
    grow: 42, r1: 1.3, r2: 1.0, unlock: 3400000000000, cost1: 5100000000000, cost2: 18700000000000, cs: 34000000000,
    field: { cx: 1180, cy: -400, ent: 'w' },
    b1: { x: 1270, y: -134, w: 110, h: 48, zx: 1270, zy: -60 },
    b2: { x: 1040, y: -134, w: 120, h: 50, zx: 1040, zy: -60 },
    pads: { h: [930, -400], c1: [1385, -60], c2: [930, -60], unlock: [820, -60] },
    cover: { x0: 950, y0: -620, x1: 1400, y1: -10 }, col: '#e8e8f0', vest: '#8e6bd8',
  },
  {
    id: 'fish', name: L('Рыбный пруд'), short: L('Рыба'), ic: '🐟', animal: 'fish',
    crop: 'fish', it1: 'smoked', it2: 'canned',
    n1: L('Коптильня'), n2: L('Консервный завод'), s1: 'smoke', s2: 'press', press: '#7aa6c2',
    ex2: 'oil',   /* canned fish in sunflower oil */
    hs: { wall: '#e6f4fb', roof: '#2f7fb0', trim: '#1d4f70' },
    grow: 46, r1: 1.3, r2: 1.0, unlock: 60000000000000, cost1: 90000000000000, cost2: 330000000000000, cs: 600000000000,
    field: { cx: 1180, cy: 450, ent: 'w' },
    b1: { x: 1270, y: 150, w: 110, h: 48, zx: 1270, zy: 224 },
    b2: { x: 1040, y: 150, w: 120, h: 50, zx: 1040, zy: 224 },
    pads: { h: [930, 450], c1: [1385, 224], c2: [930, 224], unlock: [820, 224] },
    cover: { x0: 950, y0: 60, x1: 1400, y1: 640 }, col: '#4aa3df', vest: '#2bb5a0',
  },
  {
    id: 'pigs', name: L('Свинарник'), short: L('Свиньи'), ic: '🐖', animal: 'pig',
    crop: 'pork', it1: 'sausage', it2: 'hotdog',
    n1: L('Колбасный цех'), n2: L('Закусочная'), s1: 'barn', s2: 'house', barn: '#8e4f3e',
    ex2: 'bread',   /* a hot dog = sausage + bread from the bakery */
    hs: { wall: '#ffe9e4', roof: '#b5513f', trim: '#6e2f23' },
    grow: 50, r1: 1.3, r2: 1.0, unlock: 250000000000000, cost1: 400000000000000, cost2: 1500000000000000, cs: 20000000000000,
    field: { cx: 0, cy: 1000, ent: 'n' },
    b1: { x: -150, y: 745, w: 110, h: 48, zx: -150, zy: 821 },
    b2: { x: 150, y: 750, w: 120, h: 50, zx: 150, zy: 826 },
    pads: { h: [-250, 1000], c1: [-268, 821], c2: [268, 826], unlock: [0, 1160] },
    cover: { x0: -330, y0: 690, x1: 330, y1: 1130 }, col: '#f2a0a0', vest: '#c2572f',
  },
  {
    id: 'horses', name: L('Конный двор'), short: L('Лошади'), ic: '🐴', animal: 'horse',
    crop: 'oat', it1: 'flakes', it2: 'granola',
    n1: L('Мельница овса'), n2: L('Мюсли-бар'), s1: 'windmill', s2: 'press', press: '#c98b4a',
    ex2: 'honey',   /* muesli bars sweetened with honey */
    hs: { wall: '#f6eadb', roof: '#8b5a2b', trim: '#5a3a1a' },
    grow: 56, r1: 1.3, r2: 1.0, unlock: 1500000000000000, cost1: 4000000000000000, cost2: 15000000000000000, cs: 160000000000000,
    field: { cx: 1180, cy: -1000, ent: 'w' },
    b1: { x: 1270, y: -734, w: 110, h: 48, zx: 1270, zy: -660 },
    b2: { x: 1040, y: -734, w: 120, h: 50, zx: 1040, zy: -660 },
    pads: { h: [930, -1000], c1: [1385, -660], c2: [930, -660], unlock: [820, -660] },
    cover: { x0: 950, y0: -1132, x1: 1400, y1: -620 }, col: '#c9a06b', vest: '#7a4a22',
  },
];

/* the farmer's book pays up to +36 % income (47_album.js): from the third district on, everything costs more,
   so the pace stays as it was (bot: first new farm after about 3.3 hours of play) */
CHAINS.forEach((c, i) => { if (i > 1) for (const k of ['unlock', 'cost1', 'cost2']) c[k] = +(c[k] * 2).toPrecision(2); if (i > 1) c.cs *= 1.5; });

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
  /* west wing: hens and cows */
  [[-300, -144], [-600, -150], [-880, -60]],
  [[-880, -60], [-1385, -60]],
  [[-880, -60], [-880, 224]],
  [[-880, 224], [-1385, 224]],
  /* the south pigsty and the north-east horse paddock */
  [[0, 368], [0, 700]],
  [[-300, 700], [300, 700]],
  [[880, -60], [880, -660]],
  [[880, -660], [930, -660]],
  /* east wing: sheep and fish */
  [[300, -144], [600, -150], [880, -60]],
  [[880, -60], [1385, -60]],
  [[880, -60], [880, 224]],
  [[880, 224], [1385, 224]],
];

/* worker roles (per chain). base price is multiplied by chain scale */
const ROLES = {
  /* a small team on purpose: the farm needs the player's hands, workers only help (old saves are refunded above the cap) */
  h:  { name: L('Сборщик'), max: 3, base: 40,  g: 1.9, ic: '🧑‍🌾' },
  c1: { name: L('Курьер'),  max: 2, base: 250, g: 1.9, ic: '🚚' },
  c2: { name: L('Грузчик'), max: 2, base: 800, g: 1.9, ic: '📦' },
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
