/* Copies the built game (../index.html) into www/ and injects the ads/purchases settings as window.BREAD_APP. */
const fs = require('fs'), path = require('path');
const app = path.join(__dirname, '..');
const cfg = JSON.parse(fs.readFileSync(path.join(app, 'monet.config.json'), 'utf8'));
const pkg = JSON.parse(fs.readFileSync(path.join(app, 'package.json'), 'utf8'));
const pub = {   /* only what the game needs at runtime: no secrets live here, RevenueCat public keys are meant for apps */
  admob: { test: !!cfg.admob.test, rewardedAndroid: cfg.admob.rewardedAndroid, rewardedIos: cfg.admob.rewardedIos },
  revenuecat: { androidKey: cfg.revenuecat.androidKey || '', iosKey: cfg.revenuecat.iosKey || '' },
  firebase: cfg.firebase && cfg.firebase.apiKey ? cfg.firebase : null,
  build: parseInt(process.env.VERSION_CODE || '0', 10) || 0, version: pkg.version,   /* lets the game say "updated, progress kept" */   /* web config is public by design; security is in firestore.rules */
};
let html = fs.readFileSync(path.join(app, '..', 'index.html'), 'utf8');
const tag = '<script>window.BREAD_APP=' + JSON.stringify(pub) + ';</script>\n';
const at = html.indexOf('<script');
if (at < 0) throw new Error('index.html has no <script> tag');
html = html.slice(0, at) + tag + html.slice(at);
fs.mkdirSync(path.join(app, 'www'), { recursive: true });
fs.writeFileSync(path.join(app, 'www', 'index.html'), html);
console.log('www/index.html written (' + (html.length / 1024).toFixed(1) + ' KB), test ads: ' + pub.admob.test + ', purchases: ' + (pub.revenuecat.androidKey ? 'on' : 'off until a RevenueCat key is set') + ', cloud: ' + (pub.firebase ? 'Firebase ' + pub.firebase.projectId : 'off until Firebase is set'));
