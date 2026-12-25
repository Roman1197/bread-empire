# Хлебная империя (Bread Empire)

A mobile-first idle/tycoon browser game. You run around a farm, harvest crops, process them in workshops, sell the goods at the market, hire helpers, buy upgrades and open new districts.

**Districts (production chains)**

| District | Crop | Workshop 1 | Workshop 2 |
|---|---|---|---|
| 🌾 Пшеничное поле | wheat | Мельница → flour | Пекарня → bread |
| 🍓 Ягодная поляна | berries | Джемоварня → jam | Кондитерская → cake (jam + flour) |
| 🎃 Тыквенная ферма | pumpkins | Пресс для пюре → purée | Пирожковая → pie |
| 🌸 Цветочный луг | flowers | Пасека → honey | Медовая пекарня → honey cake |
| 🍫 Какао-плантация | cocoa | Шоколадный чан → chocolate | Конфетная фабрика → truffles (chocolate + honey) |
| 🌻 Подсолнечное поле | sunflowers | Сушилка семечек → seeds | Маслобойня → sunflower oil |

Features: helpers (harvesters, couriers, loaders), customers with orders at the market (bring what they ask for yourself and get a tip), managers per district who fill those orders automatically (expensive, or all at once in the premium shop), a per-district production mix (how much of the harvest is sold raw or processed into each product), bonus crates, offline income, prestige ("golden ears", +20% income each, also spent in the golden-ear shop on permanent perks), fairs (one product sells ×3 for 45 s), cloud save and a shared leaderboard.

## Structure

```
src/00_head.html   HTML shell and CSS
src/01_core.js     helpers, sound
src/01_i18n.js     languages: Russian, English, Hebrew (right-to-left); L() translates
src/01_i18n_dict.js generated dictionaries (from i18n/)
src/02_config.js   world, items, chains, balance numbers
src/03_state.js    save state, upgrades, production mix
src/04_world.js    world layout: fields, workshops, pads, trees
src/05_logic.js    simulation: harvesting, workshops, helpers, market, prestige
src/06_goals.js    guided task list
src/06_level.js    player levels (XP from tasks) and endless tasks
src/06_regions.js  farm regions: region challenges every 6 endless tasks; weather, ground tint and modifiers (growth, heat, prices, tips, patience, wet paths)
src/05_load.js     carry weight and stamina, workshop heat and burning, second-ingredient shortages and market buy-in
src/05_physics.js  ground surfaces (path, grass, field, water, mud), inertia and friction, sliding along walls, bounces, ripples
src/07_sky.js      the day: golden hour, night with lit windows, lamp posts, fireflies and the player's lantern, dawn (7-minute cycle)
src/07_animals.js  lifelike animals: heading-based steering with turn limits, species behaviours (graze, rest, trot, wallow, peck), herds, fish swimming
src/05_rush.js     the rush: hand work charges a meter, 12 s of speed and double pay
src/06_weather.js  storms, heat waves and gentle rain
src/09_pace.js     one event at a time; first-time cards for the newer features
src/07_babies.js   baby animals to raise in the pens
src/07_dog.js      the farm dog and buried treasure
src/47_album.js    golden finds and the farmer's book
src/48_outfits.js  outfits unlocked by playing
src/49_deco.js     decorations the player buys and places on the farm
src/08_mini.js     craft mini-games part 1 (mill, oven, jam vat, press, spinning, smokehouse, hive, animal pen), shared rules, payout
src/08_mini2.js    part 2: pumpkin sorting, roasting, mayonnaise whisk, egg chutes, cheese moulds, sausage stuffing, oat rollers, muesli bars, can sealing
src/07_draw.js     canvas rendering
src/08_ui.js       HUD, shop, leaderboard, modals
src/48_fire.js     Firebase backend for the app (cloud save, leaderboard names, transfer code)
src/44_event.js    seasonal event: Hanukkah (dates 2026-2028), doughnut stand, hanukkiah, holiday tasks
src/47_notif.js    app notifications (local reminders)
src/46_ach.js      achievements (lifetime counters, tiers, ear rewards)
src/45_daily.js    daily gift (7-day streak) and 3 daily quests
src/40_monet.js    rewarded ads + premium shop (active in the mobile app; demo for the owner on Claude)
src/50_main.js     loop, saving, cloud save, leaderboard sync, boot
src/99_tail.html   closing tags
i18n/              translations: keys.json, tr.py, gen.py (python3 i18n/gen.py)
build.js           concatenates src/ into index.html (single self-contained file)
test/              Playwright tests and the economy-simulation bot
app/               mobile app (Capacitor): config, build scripts, icons, guide
docs/privacy.html  privacy policy template for the stores
.github/workflows/android.yml  builds the Android app on every push
```

## Mobile app and monetization

See **[app/README.md](app/README.md)**: test APK from GitHub Actions, AdMob rewarded ads, in-app purchases via Google Play + RevenueCat, signing and the store checklist.

## Build

```
node build.js          # writes index.html and build/game.js
node --check build/game.js
```

Open `index.html` in a browser. Add `?debug` to the URL to expose `window.__g` for tests.

## Backend

There is no separate server. Cloud save and the leaderboard use the database built into the Claude artifact platform (`window.claude.use('db')`, `use('user')`):

- `data/users/{id}/save` holds each player's private save.
- `board/{id}` holds each player's public leaderboard entry (golden ears and earnings, no names or e-mails).

In the mobile app the same code talks to Firebase instead (see app/README.md, step 3b). Without either, the game runs offline with `localStorage` only.

## Tests

Tests need Node, Playwright and Chrome (`/usr/bin/google-chrome`).

```
cd test
node smoke.js      # boots and plays briefly
node flow.js       # touch input, reload, offline income, unlocks
node cloud.js      # cloud save (mocked db)
node board.js      # leaderboard (mocked db)
node stages.js     # districts, old-save migration
node animals.js    # animal districts (cows, sheep, hens, fish, pigs, horses): produce and sell
node phase4.js    # save audit (fresh, legacy, damaged, backup code), prestige, Hanukkah mode, EN/HE text, 10-min soak, region economy
node phase3.js    # rush and bulk orders, region modifiers
node load.js      # weight slows, stamina drains and returns, ovens burn when neglected, managers keep them steady, shortages are bought in
node physics.js   # player inertia per surface, quick turning, wall sliding, crate bounce, stalks, ripples
node behave.js    # each species: turn limit, smooth speed, trot, toss, peck, wallow, rest, flock
node wander.js     # animals wander their pens: no overlaps, no trough, no rows, update cost
node sky.js       # day phases, lamp placement, night cost, camera flight to a new district, toast/banner layout, living title
node workers.js   # smaller teams (3/2/2), refund for old saves, tired workers wait for the player, managers never tire
node crafts.js    # each workshop plays its craft; sensible play wins, frantic tapping loses; stages and hazards; tap vs drag; pens; payout
node regions.js    # region challenge: opens the next region, raises the goal, saved
node intro.js      # intro cards for each new district and upgrade
node level.js      # player levels from tasks
node mix.js        # production mix routing and UI
node cake.js       # cake = jam + flour (second ingredient)
node orders.js     # customers with orders
node next.js       # golden-ear shop, fairs, truffles = chocolate + honey
node event.js      # Hanukkah event: dates, stand, tasks, preview
node notif.js      # app notifications (mocked plugin)
node music.js      # background music and vibration switches
node veh.js        # tractor and carts
node ach.js        # achievements: tiers, ears, lifetime counters
node fire.js       # app cloud via Firebase (mocked): backup, names, transfer code
node daily.js      # daily gift and daily quests
node lang.js       # languages, right-to-left, no untranslated text
node managers.js   # managers fill their district's orders
node monet.js      # ads and purchases: hidden on web, demo mode, app mode with mocked plugins
node bot.js 9000 0.12 q 1 600 '' '' all   # economy bot: time to build every district
```

## Translations

All Russian text in `src/` is wrapped in `L('...')`. To add a new text: write it in Russian with `L()`, add its English and Hebrew to `i18n/extra.py` (`EXTRA = {'Русский': ('English', 'עברית')}`), run `python3 i18n/gen.py`, then `node build.js`. `test/lang.js` fails if any Russian text shows up in English or Hebrew.

## Seasonal event

Hanukkah runs on the real dates (table `HANUKKAH` in `src/44_event.js`, from hebcal.com; add later years there). Preview any day with `?event=hanukkah`, or from the menu in the owner's demo mode.
