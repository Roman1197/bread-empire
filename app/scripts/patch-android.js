/* Run after `npx cap add android`: AdMob app id, portrait lock, version numbers. Safe to run again. */
const fs = require('fs'), path = require('path');
const app = path.join(__dirname, '..');
const cfg = JSON.parse(fs.readFileSync(path.join(app, 'monet.config.json'), 'utf8'));
const pkg = JSON.parse(fs.readFileSync(path.join(app, 'package.json'), 'utf8'));

const mf = path.join(app, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
let x = fs.readFileSync(mf, 'utf8');
const meta = '<meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="' + cfg.admob.androidAppId + '"/>';
if (/com\.google\.android\.gms\.ads\.APPLICATION_ID/.test(x)) x = x.replace(/<meta-data android:name="com\.google\.android\.gms\.ads\.APPLICATION_ID"[^>]*\/>/, meta);
else x = x.replace(/<application([^>]*)>/, m => m + '\n        ' + meta);
if (!/android\.permission\.POST_NOTIFICATIONS/.test(x)) x = x.replace(/<\/manifest>/, '    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n</manifest>');   /* Android 13+: allow reminders */
if (!/android:screenOrientation=/.test(x)) x = x.replace(/<activity\b/, '<activity android:screenOrientation="portrait"');
fs.writeFileSync(mf, x);

const gf = path.join(app, 'android', 'app', 'build.gradle');
let g = fs.readFileSync(gf, 'utf8');
const code = parseInt(process.env.VERSION_CODE || '1', 10);
g = g.replace(/versionCode \d+/, 'versionCode ' + code).replace(/versionName "[^"]*"/, 'versionName "' + pkg.version + '"');
fs.writeFileSync(gf, g);
console.log('android patched: AdMob app id ' + cfg.admob.androidAppId + ', portrait, version ' + pkg.version + ' (' + code + ')');
