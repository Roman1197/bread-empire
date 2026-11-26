# Хлебная империя: mobile app and monetization

The app is the same game (`../index.html`) inside a native shell built with **Capacitor**.
In the app the game turns on two ways to earn money:

| What | How the player pays | Who pays you |
|---|---|---|
| **Rewarded ads**: "Доход ×2 на 5 минут", "Удвоить ночной доход" | Watches a 15–30 s video, only when they choose to | Google **AdMob**, monthly to your bank account |
| **In-app purchases**: Золотой амбар (×2 income forever), Все управляющие, 10 and 60 golden ears | Google Play / App Store payment | Google / Apple, minus their fee (15% under the small-business tiers), monthly to your bank account |

Purchases go through **RevenueCat** (free until about $2,500 of monthly revenue), which checks receipts for you, so no server of your own is needed.

The game never forces ads on the player and never sells a leaderboard place: bought ears only feed the «Золотая лавка».

Products the game expects (create them with exactly these ids):

| Product id | Type | In the game |
|---|---|---|
| `income_x2` | one-time, **non-consumable** | Золотой амбар: all income ×2 forever |
| `managers` | one-time, **non-consumable** | Все управляющие: a free manager in every district, forever |
| `ears_10` | one-time, **consumable** | Горсть колосьев: +10 ears |
| `ears_60` | one-time, **consumable** | Сноп колосьев: +60 ears |

---

## 1. Try the app on your Android phone (nothing to install on a computer)

Every push to `main` builds the app on GitHub.

1. On the phone, open the repo on GitHub → **Releases** → the newest one (marked **Latest**), e.g. `v1.0.0-build18`.
2. Tap `bread-empire-v…-build….apk` and open it. Before a release appears, GitHub installs it on an emulator over the previous release and checks the app data survives, so it installs over your current version and keeps your progress. Always take the highest build number: Android never installs an older build over a newer one.
3. Android asks to allow installing from this source: allow it once.

This test build shows Google's **test ads** (labelled "Test Ad") and earns nothing. Purchases stay hidden until step 3 is done.

If a build fails, open the red run and read the step that failed.

## 2. Ads: AdMob

1. Create an account at admob.google.com and add your bank details under **Payments**.
2. **Apps → Add app** → Android → "not published yet" → name «Хлебная империя».
3. In that app: **Ad units → Add → Rewarded**. Copy the **App ID** (`ca-app-pub-…~…`) and the **ad unit id** (`ca-app-pub-…/…`).
4. Put them in `app/monet.config.json`: `androidAppId` and `rewardedAndroid`, and set `"test": false` **only for the build you publish**. Never tap your own real ads; that can get the account banned. Keep `"test": true` while you test.
5. AdMob asks for an `app-ads.txt` file on your developer website (the site you list in Google Play). It can go on sakuramma.com or any site you own.

The game shows Google's consent form automatically where the law requires one (EU/UK).

## 3. Purchases: Google Play + RevenueCat

1. Google Play Console (play.google.com/console): one-time $25 registration and identity check. Personal accounts must run a **closed test** with a group of testers for about two weeks before the first public release; Play Console shows the exact rule.
2. Create the app, upload a first build (step 5), then **Monetize → Products → In-app products** and create the three products above with your prices.
3. Set up a **payments profile** (bank account, tax info) in Play Console.
4. revenuecat.com → new project → **Add app → Google Play**, connect it with the service-account key RevenueCat's guide walks you through.
5. In RevenueCat add the three products, and mark `income_x2` and `managers` **non-consumable**.
6. Copy the **public Google SDK key** (`goog_…`) into `app/monet.config.json` → `revenuecat.androidKey`. This key is meant to ship inside apps.

Push, and the next build has a working shop. Test purchases with a Play Console **license tester** account so no real money moves.

## 3b. Cloud save, leaderboard and moving to a new phone: Firebase (free)

Without this the app still works, but saves stay on the phone and there is no leaderboard.

1. console.firebase.google.com → **Add project** (Google Analytics can be off). The free **Spark** plan is enough.
2. **Build → Authentication → Get started → Sign-in method → Anonymous → Enable.** Players don't create accounts; each phone gets a private id.
3. **Build → Firestore Database → Create database** (production mode, a region near your players, e.g. `europe-west`).
4. **Firestore → Rules**: replace everything with the contents of `app/firestore.rules` and **Publish**. These rules let each player touch only their own save and leaderboard row.
5. **Project settings → Your apps → Web (`</>`)** → register the app (no hosting) and copy `apiKey`, `authDomain`, `projectId`, `appId` into `app/monet.config.json` → `firebase`. This web config is public by design; the rules are what protect the data.
6. Push. In the app, the menu (☰) now shows **Перенести на другой телефон / У меня есть код**, and the leaderboard lets players pick a name (16 letters max, shown as plain text).

What players get: the save is backed up to the cloud and restored after a restart; on a new phone they move the game with an 8-character code (valid 24 hours, works once); a global leaderboard of all app players.

## 3c. Notifications and vibration (nothing to set up)

The app plans two reminders on the phone itself when the player leaves the game: "your farm earned $X" after 3 hours, and "your daily gift is waiting" at 18:00 (or 10:00 next day). They are cancelled when the player comes back. Android asks for notification permission once, after the tutorial. Players can turn notifications, music and vibration off in the menu. Plugins: `@capacitor/local-notifications`, `@capacitor/haptics` (already in `package.json`).

## 4. Signing for Google Play

Google Play needs a signed `.aab` file. The workflow builds one automatically once these four repository secrets exist (GitHub → Settings → Secrets and variables → Actions):

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_B64` | your upload keystore file, base64-encoded |
| `ANDROID_KEYSTORE_PASSWORD` | its password |
| `ANDROID_KEY_ALIAS` | the key alias |
| `ANDROID_KEY_PASSWORD` | the key password |

Create a keystore once (Android Studio: Build → Generate Signed Bundle → Create new, or `keytool -genkey -v -keystore upload.keystore -alias upload -keyalg RSA -keysize 2048 -validity 10000`) and keep it and its passwords safe. With Play App Signing (the default), Google holds the real signing key, and a lost upload key can be reset.

Then: Actions → newest run → artifact **bread-empire-google-play-aab** → upload it in Play Console. Each build gets a higher version code automatically.

## 5. Store listing checklist

- **Privacy policy URL**: required because of ads. A template is in `docs/privacy.html`; fill in your e-mail and host it (a public GitHub Pages site, Google Sites, or your own site).
- **Data safety form**: declare that ads (AdMob) collect device identifiers, that purchases are processed by Google Play / RevenueCat, and (with Firebase on) that game progress, an anonymous user id and an optional player name are stored in the cloud (Firebase), the name being shown publicly on the leaderboard.
- **Target audience**: choose 13+ unless you want to target children (child-directed apps fall under stricter ad rules).
- **Content rating** questionnaire, screenshots (phone portrait), short and full description, the icon from `app/assets`.
- **App id** `com.roman1197.breadempire` (in `capacitor.config.json`) is permanent after the first upload: change it now if you want another.

## 6. iPhone (App Store)

Needs a Mac with Xcode and the Apple Developer Program (yearly fee). On the Mac: `cd app && npm install && npm run ios:init && npm run ios:open`, then in Xcode add `GADApplicationIdentifier` (your iOS AdMob app id) to `Info.plist`. Create the same three products in App Store Connect and add the iOS app in RevenueCat (`iosKey`). Apple requires its own payment system for in-game items, which RevenueCat already uses.

## 7. Building on your own computer (optional)

Android Studio (bundles Java 21) and Node 22:

```
cd app
npm install --legacy-peer-deps
npm run android:init     # first time: creates android/
npm run android:open     # opens Android Studio; Run ▶ on a phone or emulator
npm run android:sync     # after every game change
```

## Notes

- **Saves in the app**: on the phone, plus Firebase cloud backup once step 3b is done. The Claude page keeps its own separate save and leaderboard.
- **Languages**: the app picks Russian, English or Hebrew from the phone's language; players can switch in the menu. Write the store listing in all three.
- **Money and taxes**: payouts are income. Check with an accountant how to report it (in Israel, for example, as עוסק פטור or מורשה). This guide is not legal or tax advice.
- **Prices** are set in Play Console per country; the game shows whatever the store returns, in the player's currency.
