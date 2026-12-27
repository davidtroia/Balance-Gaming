// Renders raw-Q/J/T.png (transparent) from render.html. Serve this folder with
// three@0.170 installed in ./node_modules (npm i three@0.170), e.g.
//   python3 -m http.server 8765 &  node shoot.js [Q,J,T] [outDir]
const { chromium } = require('playwright');
const OUT = process.argv[3] || '/tmp/royals';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  p.on('console', m => console.log(m.text())); p.on('pageerror', e => console.log('ERR', e.message));
  for (const s of (process.argv[2]||'Q,J,T').split(',')) {
    await p.goto(`http://localhost:${process.env.PORT||8765}/render.html?sym=${s}&px=1024`);
    await p.waitForFunction(() => window.DONE, null, { timeout: 120000 });
    const data = await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png'));
    require('fs').writeFileSync(`${OUT}/raw-${s}.png`, Buffer.from(data.split(',')[1], 'base64'));
  }
  await b.close();
})();
