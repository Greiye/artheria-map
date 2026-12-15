const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1300, height: 800 } });
  p.on('pageerror', e => console.log('ERR', e.message));
  p.on('console', m => { if (m.type()==='error' && !/ERR_FAILED/.test(m.text())) console.log('CE', m.text().slice(0,500)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ path: require('path').join(__dirname, '..', 'node_modules/three/build/three.min.js'), contentType: 'application/javascript' }));
  await p.route('https://fonts.googleapis.com/**', r => r.abort());
  const t0=Date.now(); await p.goto('file://' + require('path').join(__dirname, '..', 'dist', 'map.html')); await p.waitForTimeout(7000);
  await p.evaluate(()=>{ for (const l of ['water','clouds','weather']) document.querySelector(`#looks [data-look=${l}]`).click(); });
  console.log('trees', await p.evaluate(()=>__map.treeCount()));
  // find a forest: Kahope area? pick a temperate forest cell
  const pos = await p.evaluate(()=>{ const D=__map.D; const b=D.burgs.find(b=>[6,8,9].includes(D.cells.b[b[8]]) && b[6]<2); return [b[2]+6, b[3]+4, b[1]]; });
  console.log(pos);
  for (const [k, name] of [[0.35,'trees_mid'],[0.08,'trees_close']]) {
    await p.evaluate(([x,y,k])=>{ __map.flyTo(x,y); __map.setD(k); }, [pos[0],pos[1],k]);
    await p.waitForTimeout(8000); await p.evaluate(()=>__map.updateDetail()); await p.waitForTimeout(4000);
    console.log(name, await p.evaluate(()=>__map.treeInst()));
    await p.screenshot({ path: name+'.png') });
  }
  await b.close();
})();
