/* renders app/assets/*.png (icon + splash) with the game's own drawing code */
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await (await b.newContext({ locale: 'ru-RU' })).newPage();
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await p.goto('file:///home/claude/game/index.html?debug', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(400);
  const out = await p.evaluate(() => {
    const g = __g;
    const bg = (c, w, h) => {
      const gr = c.createRadialGradient(w / 2, h * 0.42, w * 0.05, w / 2, h / 2, w * 0.75);
      gr.addColorStop(0, '#a8e063'); gr.addColorStop(1, '#4f9a2f'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    };
    const art = (c, cx, cy, s) => {   /* sun disc, wheat sheaf, bread loaf, cake */
      c.fillStyle = 'rgba(255,236,140,.55)'; c.beginPath(); c.arc(cx, cy - 20 * s, 300 * s, 0, Math.PI * 2); c.fill();
      c.save(); c.shadowColor = 'rgba(30,60,20,.35)'; c.shadowBlur = 30 * s; c.shadowOffsetY = 14 * s;
      g.drawItem(c, 'wheat', cx - 150 * s, cy - 60 * s, 13 * s);
      g.drawItem(c, 'cake', cx + 150 * s, cy - 60 * s, 13 * s);
      g.drawItem(c, 'bread', cx, cy + 40 * s, 24 * s);
      c.restore();
    };
    const mk = (w, h, fn) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; fn(cv.getContext('2d'), w, h); return cv.toDataURL('image/png'); };
    return {
      'icon-only.png': mk(1024, 1024, (c, w, h) => { bg(c, w, h); art(c, w / 2, h / 2 + 20, 1); }),
      'icon-background.png': mk(1024, 1024, (c, w, h) => bg(c, w, h)),
      'icon-foreground.png': mk(1024, 1024, (c, w, h) => art(c, w / 2, h / 2 + 15, 0.62)),
      'splash.png': mk(2732, 2732, (c, w, h) => {
        bg(c, w, h); art(c, w / 2, h / 2 - 120, 1.25);
        c.fillStyle = '#fff'; c.font = '900 150px "Nunito",system-ui,sans-serif'; c.textAlign = 'center';
        c.shadowColor = 'rgba(30,60,20,.4)'; c.shadowBlur = 20; c.shadowOffsetY = 8;
        c.fillText('Хлебная империя', w / 2, h / 2 + 420);
      }),
    };
  });
  for (const [name, url] of Object.entries(out)) fs.writeFileSync('/home/claude/game/app/assets/' + name, Buffer.from(url.split(',')[1], 'base64'));
  fs.copyFileSync('/home/claude/game/app/assets/splash.png', '/home/claude/game/app/assets/splash-dark.png');
  console.log(fs.readdirSync('/home/claude/game/app/assets').join(' '));
  await b.close();
})();
