const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1500, height: 900 } });
  p.on('pageerror', e => console.log('ERR', e.message, e.stack.split('\n').slice(0,3).join(' | ')));
  p.on('console', m => { if (m.type()==='error') console.log('CE', m.text().slice(0,300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ path: require('path').join(__dirname, '..', 'node_modules/three/build/three.min.js'), contentType: 'application/javascript' }));
  await p.route('https://fonts.googleapis.com/**', r => r.abort());
  await p.goto('file://' + require('path').join(__dirname, '..', 'dist', 'map.html')); await p.waitForTimeout(6000);
  console.log(await p.evaluate(()=>document.querySelectorAll('.evrow').length + ' ' + document.querySelector('#loading').className));
  await b.close();
})();
