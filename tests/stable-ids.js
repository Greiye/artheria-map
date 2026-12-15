const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ path: require('path').join(__dirname, '..', 'node_modules/three/build/three.min.js'), contentType: 'application/javascript' }));
  await p.route('https://fonts.googleapis.com/**', r => r.abort());
  await p.addInitScript(()=>{ localStorage.setItem('artheria-npcs', JSON.stringify([['2-134_-150-0',{name:'Moved Keeper',role:'Tavern keeper'}]])); localStorage.setItem('artheria-private', JSON.stringify([['salt','abc'],['npc.2-134_-150-0','note survives a moved building']])); localStorage.setItem('artheria-quality','low'); });
  await p.goto('file://' + require('path').join(__dirname, '..', 'dist', 'map.html')); await p.waitForTimeout(6000);
  await p.evaluate(()=>{ for (const l of ['water','clouds','weather']) document.querySelector(`#looks [data-look=${l}]`).click(); });
  const r = await p.evaluate(async ()=>{ const b=__map.D.burgs.find(x=>x[1]==='La Orilla'); __map.openTown(b); await new Promise(r=>setTimeout(r,800));
    const G=__map.genTown(b); const k=G.bl.findIndex(B=>B.kind==='Tavern'); [...document.querySelectorAll('#tside .trow')].find(x=>x.textContent.includes(G.bl[k].name)).click(); await new Promise(r=>setTimeout(r,300));
    return [...document.querySelectorAll('#tside .tselbox .npc')].slice(0,1).map(x=>x.innerText.replace(/\n/g,' | ')); });
  console.log(r, await p.evaluate(()=>document.querySelector('#qlvl').textContent+'|'+document.querySelector('#qseg .on').textContent));
  await b.close();
})();
