const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  p.on('pageerror', e => console.log('ERR', e.message, e.stack.split('\n').slice(0,2).join(' | ')));
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ path: require('path').join(__dirname, '..', 'node_modules/three/build/three.min.js'), contentType: 'application/javascript' }));
  await p.route('https://fonts.googleapis.com/**', r => r.abort());
  await p.goto('file://' + require('path').join(__dirname, '..', 'dist', 'map.html')); await p.waitForTimeout(6000);
  await p.evaluate(()=>{ for (const l of ['water','clouds','weather']) document.querySelector(`#looks [data-look=${l}]`).click(); });
  console.log('quality', await p.evaluate(()=>document.querySelector('#qlvl').textContent + ' ' + [...document.querySelectorAll('#qseg .on')].map(b=>b.textContent)));
  await p.evaluate(()=>document.querySelector('#qseg [data-q=low]').click());
  console.log('low', await p.evaluate(()=>[localStorage.getItem('artheria-quality'), __map.uniforms ? 1:0]));
  await p.evaluate(()=>document.querySelector('#qseg [data-q=auto]').click());
  // campaign
  await p.evaluate(()=>{ const e=document.querySelector('#wday'); e.value=200; e.dispatchEvent(new Event('input')); document.querySelector('#wset').click(); document.querySelector('#wnext').click(); });
  console.log('camp', await p.evaluate(()=>[document.querySelector('#wcamp').textContent, localStorage.getItem('artheria-campaign')]));
  // private notes, secrets, stable ids
  const r = await p.evaluate(async ()=>{ const b=__map.D.burgs.find(x=>x[1]==='La Orilla'); __map.openTown(b); await new Promise(r=>setTimeout(r,800));
    const G=__map.genTown(b); const k=G.bl.findIndex(B=>B.kind==='Tavern'); [...document.querySelectorAll('#tside .trow')].find(x=>x.textContent.includes(G.bl[k].name)).click(); await new Promise(r=>setTimeout(r,300));
    [...document.querySelectorAll('#tside button')].find(x=>/Game location/.test(x.textContent)).click(); await new Promise(r=>setTimeout(r,300));
    const nt=[...document.querySelectorAll('#tside textarea')][0]; nt.value='Owner fences stolen goods'; nt.dispatchEvent(new Event('change'));
    const sec=[...document.querySelectorAll('#tside .npcl.dm')].map(x=>x.textContent);
    return [sec.slice(0,2), localStorage.getItem('artheria-sites'), (localStorage.getItem('artheria-private')||'').slice(0,300)]; });
  console.log(JSON.stringify(r, null, 1));
  await p.evaluate(()=>{ [...document.querySelectorAll('#tside button')].find(b=>/Interior/.test(b.textContent)).click(); });
  await p.waitForTimeout(500);
  await p.evaluate(()=>{ const ta=document.querySelector('#iside textarea'); ta.value='Hidden ledger behind the bar'; ta.dispatchEvent(new Event('input')); });
  await p.waitForTimeout(800);
  console.log('room', await p.evaluate(()=>(localStorage.getItem('artheria-private')||'').match(/room[^\]]*\]/)?.[0]));
  await p.screenshot({ path: require('path').join(__dirname, 'out', 'priv.png') });
  await b.close();
})();
