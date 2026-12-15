const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1500, height: 900 } });
  p.on('pageerror', e => console.log('ERR', e.message, e.stack.split('\n').slice(0,3).join(' | ')));
  p.on('console', m => { if (m.type()==='error' && !/ERR_FAILED/.test(m.text())) console.log('CE', m.text().slice(0,300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ path: require('path').join(__dirname, '..', 'node_modules/three/build/three.min.js'), contentType: 'application/javascript' }));
  await p.route('https://fonts.googleapis.com/**', r => r.abort());
  await p.goto('file://' + require('path').join(__dirname, '..', 'dist', 'map.html')); await p.waitForTimeout(6000);
  await p.evaluate(()=>{ for (const l of ['water','clouds','weather']) document.querySelector(`#looks [data-look=${l}]`).click(); });
  // factions
  console.log('FAC', await p.evaluate(()=>document.querySelector('#facbox').innerText.slice(0,600).replace(/\n/g,' | ')));
  await p.evaluate(()=>{ document.querySelector('#toggles [data-layer=armies]').click(); document.querySelector('#modes [data-mode=diplomacy]').click(); const f=document.querySelector('#facsel'); f.value=14; f.dispatchEvent(new Event('change')); const y=document.querySelector('#year'); y.value=116; y.dispatchEvent(new Event('input')); });
  await p.waitForTimeout(2500);
  console.log('FAC116', await p.evaluate(()=>document.querySelector('#facbox').innerText.split('\n').filter(l=>/Relations|Enemy|Ally|At war|⚔ .*War/.test(l)).slice(0,6).join(' | ')));
  console.log('LEG', await p.evaluate(()=>document.querySelector('#legend').innerText.slice(0,300).replace(/\n/g,' | ')));
  await p.screenshot({ path: require('path').join(__dirname, 'out', 'fac.png') });
  // close-up tile timing
  const t = await p.evaluate(async ()=>{ __map.setD(0.05); await new Promise(r=>setTimeout(r,3000)); const t0=performance.now(); __map.updateDetail(); return [performance.now()-t0, __map.uniforms.uDetOn.value]; });
  console.log('TILE ms,detOn', t);
  await p.waitForTimeout(3000); await p.screenshot({ path: require('path').join(__dirname, 'out', 'tile.png') });
  // towns: one of each layout
  const info = await p.evaluate(()=>{ const out={}; for (const b of __map.D.burgs) { const G=__map.genTown(b); out[G.layout]=out[G.layout]||[]; if (out[G.layout].length<3) out[G.layout].push([b[0], b[1], Math.round(b[6]*1000), G.bl.length, (G.dist||[]).map(d=>d.key+':'+d.n).join(','), G.cbase]); } return out; });
  console.log(JSON.stringify(info));
  const cnt = await p.evaluate(()=>{ const c={}; for (const b of __map.D.burgs) { const G=__map.genTown(b); c[G.layout]=(c[G.layout]||0)+1; } return c; });
  console.log('layouts', JSON.stringify(cnt));
  for (const [lay, i] of [['grid',0],['linear',0],['radial',0]]) {
    const id = info[lay] && info[lay][i] && info[lay][i][0]; if (id==null) continue;
    await p.evaluate((id)=>{ const b=__map.D.burgs.find(x=>x[0]===id); __map.openTown(b); }, id);
    await p.waitForTimeout(1500); await p.screenshot({ path: require('path').join(__dirname, 'out', 'town_'+lay+'.png') });
  }
  // interior with floors + edit
  const r = await p.evaluate(async ()=>{ const b=__map.D.burgs.find(x=>x[1]==='La Orilla') || __map.D.burgs.find(x=>x[5]); __map.openTown(b); await new Promise(r=>setTimeout(r,800));
    const G=__map.genTown(b); const k=G.bl.findIndex(B=>B.kind==='Tavern'); [...document.querySelectorAll('#tside .trow')].find(x=>x.textContent.includes(G.bl[k].name)).click(); return [b[1], k, G.layout, G.dist.map(d=>d.name).join(', ')]; });
  console.log('town', r);
  await p.waitForTimeout(500);
  await p.evaluate(()=>{ const k=[...document.querySelectorAll('#tside button')].find(b=>/Interior/.test(b.textContent)); k.click(); });
  await p.waitForTimeout(800);
  console.log('floors', await p.evaluate(()=>document.querySelector('#ifloors').innerText.replace(/\n/g,' / ')), await p.evaluate(()=>document.querySelector('#iside').innerText.slice(0,200).replace(/\n/g,' | ')));
  await p.evaluate(()=>{ [...document.querySelectorAll('#ifloors button')][0].click(); });
  await p.waitForTimeout(500);
  await p.evaluate(()=>{ [...document.querySelectorAll('#iside button')].find(b=>/Edit furniture/.test(b.textContent)).click(); });
  const g = await p.$('#isvg .ff'); const bb = await g.boundingBox();
  await p.mouse.move(bb.x+bb.width/2, bb.y+bb.height/2); await p.mouse.down(); await p.mouse.move(bb.x+bb.width/2+60, bb.y+bb.height/2+30, {steps:5}); await p.mouse.up();
  await p.waitForTimeout(800);
  console.log('after drag', await p.evaluate(()=>[localStorage.getItem('artheria-interiors')?.slice(0,160), document.querySelector('#iside').innerText.slice(0,120).replace(/\n/g,' | ')]));
  await p.evaluate(()=>{ [...document.querySelectorAll('#iside .ipal button')].find(b=>/Rug/.test(b.textContent)).click(); const ta=document.querySelector('#iside textarea'); ta.value='Trapdoor under the rug'; ta.dispatchEvent(new Event('input')); });
  await p.waitForTimeout(800);
  await p.screenshot({ path: require('path').join(__dirname, 'out', 'interior.png') });
  await b.close();
})();
