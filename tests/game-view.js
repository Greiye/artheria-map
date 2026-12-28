// The player's view for the TextTale game (dist/game/index.html?game in an iframe): shows only the places it is sent.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'dist', 'game'), out = path.join(__dirname, 'out');
const HOST = '<!doctype html><style>html,body{margin:0;height:100%}iframe{border:0;width:100%;height:100%}</style><script>window.got=[];addEventListener("message",e=>got.push(e.data));send=m=>document.querySelector("iframe").contentWindow.postMessage({to:"artheria-map",...m},location.origin)</script><iframe src="/map/index.html?game"></iframe>';
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const srv = http.createServer((q, r) => {
    const p = q.url.split('?')[0];
    if (p === '/') { r.setHeader('content-type', 'text/html'); return r.end(HOST); }
    const f = path.join(dir, path.basename(p)); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
    r.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : 'text/html'); r.end(fs.readFileSync(f));
  }).listen(0);
  const base = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [name, viewport] of [['desktop', { width: 1000, height: 640 }], ['phone', { width: 390, height: 560 }]]) {
    const p = await b.newPage({ viewport }), errs = [], outside = [];
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('request', (r) => { if (!r.url().startsWith(base) && !/^(blob|data):/.test(r.url())) outside.push(r.url()); });
    await p.goto(base); await p.waitForFunction(() => got.some((m) => m.type === 'ready'), null, { timeout: 90000 });
    const f = p.frames()[1];
    ok(await f.evaluate(() => [...document.querySelectorAll('.lbl,.rlbl,.pin')].every((e) => e.style.display === 'none')), name + ': no names before the game sends places');
    await p.evaluate(() => send({ type: 'show', pins: [{ id: 'a', label: 'Here <b>', at: [2300, 640], current: true, visited: true, more: 2 }, { id: 'b', label: 'Heard of', at: [2330, 625], visited: false }, { id: 'c', label: 'Same spot', at: [2300.5, 640], visited: true }], hint: { at: [2300, 640], bearing: 45 } }));
    await p.waitForTimeout(2500);
    const seen = await f.evaluate(() => [...document.querySelectorAll('.lbl,.rlbl,.pin')].filter((e) => e.style.display !== 'none').map((e) => e.textContent));
    ok(JSON.stringify(seen) === JSON.stringify(['Here <b>+2', 'Heard of', 'Same spot', '']), name + ': only the sent places show ' + JSON.stringify(seen));
    ok(await f.evaluate(() => ['#panel', '#ptog', '#title-hud', '#card', '#town'].every((s) => getComputedStyle(document.querySelector(s)).display === 'none')), name + ': no editor panels');
    ok(await f.evaluate(() => [...document.querySelectorAll('.pin.dot')].map((e) => e.textContent).join() === 'Same spot'), name + ': a name that would cover another becomes a dot');
    await p.screenshot({ path: path.join(out, 'game-' + name + '.png') });
    const at = await f.locator('.pin.here').boundingBox();
    await p.mouse.click(at.x + at.width / 2, at.y + 8); await p.waitForTimeout(200);
    ok(await p.evaluate(() => got.some((m) => m.type === 'open' && m.id === 'a')), name + ': tapping a place tells the game');
    const cx = viewport.width / 2, cy = viewport.height * 0.7;
    await p.mouse.click(cx, cy); await p.waitForTimeout(200);
    ok(!(await p.evaluate(() => got.some((m) => m.type === 'pick'))), name + ': a tap on the land does nothing by default');
    await p.evaluate(() => send({ type: 'pick', on: true })); await p.mouse.click(cx, cy); await p.waitForTimeout(200);
    const pk = await p.evaluate(() => got.find((m) => m.type === 'pick'));
    ok(pk && Math.abs(pk.at[0] - 2300) < 150 && Math.abs(pk.at[1] - 640) < 150, name + ': picking a spot returns its point ' + JSON.stringify(pk && pk.at));
    await p.keyboard.press('Escape'); await p.waitForTimeout(100);
    ok(await p.evaluate(() => got.some((m) => m.type === 'escape')), name + ': Escape reaches the game');
    ok(!errs.length, name + ': no page errors ' + errs.join(' | ')); ok(!outside.length, name + ': nothing loaded from other sites ' + outside.join(' '));
    await p.close();
  }
  await b.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
