const fs=require('fs'), zlib=require('zlib');
const World=require('./world_node.js');
const j=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const D=World.fromAzgaar(j); console.log(D.W,D.H,D.mi, D.verts.length);
const raw=Buffer.from(JSON.stringify(D)); const b64=zlib.deflateSync(raw,{level:9}).toString('base64');
fs.writeFileSync(require('path').join(__dirname,'..','data','world.b64'),b64); console.log('raw',raw.length,'b64',b64.length);
let t=Date.now(); const T=World.build(D); console.log('build ms',Date.now()-t, T.NX, T.NY, T.TOP, T.lonlat(0,0), T.fromLL(...T.lonlat(100,200)));
