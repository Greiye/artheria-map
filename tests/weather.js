const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1500, height: 900 } });
  p.on('pageerror', e => console.log('ERR', e.message, e.stack.split('\n').slice(0,3).join(' | ')));
  p.on('console', m => { if (m.type()==='error' || m.type()==='warning') console.log('CE', m.text().slice(0,400)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ path: require('path').join(__dirname, '..', 'node_modules/three/build/three.min.js'), contentType: 'application/javascript' }));
  await p.route('https://fonts.googleapis.com/**', r => r.abort());
  await p.goto('file://' + require('path').join(__dirname, '..', 'dist', 'map.html')); await p.waitForTimeout(7000);
  const t1=Date.now(); console.log('ev', await p.evaluate(()=>{ for (const l of ['water','clouds','weather']) document.querySelector(`#looks [data-look=${l}]`).click(); return 1; }), Date.now()-t1);
  console.log('wxtime', await p.evaluate(()=>{ const t=performance.now(); document.querySelector('#wday').dispatchEvent(new Event('input')); return performance.now()-t; }));
  await p.evaluate(()=>document.querySelector('#looks [data-look=weather]').click());
  const day = +(process.argv[2]||150);
  await p.evaluate((d)=>{ const e=document.querySelector('#wday'); e.value=d; e.dispatchEvent(new Event('input')); }, day);
  await p.waitForTimeout(1500);
  console.log(await p.evaluate(()=>document.querySelector('#wdate').textContent+' | '+document.querySelector('#forecast').innerText.split('\n').slice(0,12).join(' / ')));
  await p.evaluate(()=>document.querySelector('#wroll').click()); console.log(await p.evaluate(()=>document.querySelector('#wroll-o').innerText));
  const t0=Date.now(); await p.evaluate(()=>window.__map && 0); 
  await p.screenshot({ path: require('path').join(__dirname, 'out', 'wx_'+day+'.png') });
  if (process.argv[3]) { await p.evaluate(()=>{ __map.setD(0.12); }); await p.waitForTimeout(5000); await p.screenshot({ path: require('path').join(__dirname, 'out', 'wx_close.png') }); }
  await b.close();
})();
