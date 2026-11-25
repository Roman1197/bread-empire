const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  p.on('console', m => console.log('console:', m.text()));
  await p.setContent('<canvas id=c width=100 height=100></canvas><script>document.title="ok"; console.log("hello", typeof AudioContext, devicePixelRatio)</script>');
  console.log(await p.title());
  await p.screenshot({ path: '/tmp/smoke.png' });
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
