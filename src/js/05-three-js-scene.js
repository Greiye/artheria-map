  // ---------------------------------------------------------------- three.js scene
  const THREE = window.THREE;
  const canvas = $('#view'), stage = $('#stage');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  const maxTex = renderer.capabilities.maxTextureSize;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, 1, 1e6);
  const R = 1000;                                   // globe radius in scene units
  const box = new THREE.Vector4(D.geo.lonW * Math.PI / 180, D.geo.lonE * Math.PI / 180, D.geo.latN * Math.PI / 180, D.geo.latS * Math.PI / 180);

  // height texture: Azgaar units (0-100) in one byte per sample
  const hData = new Uint8Array(T.W * T.H); for (let k = 0; k < hData.length; k++) hData[k] = clamp(Math.round(T.grid[k] * 2.55), 0, 255);
  const hTex = new THREE.DataTexture(hData, T.W, T.H, THREE.RedFormat, THREE.UnsignedByteType);
  hTex.magFilter = hTex.minFilter = THREE.LinearFilter; hTex.needsUpdate = true;
  // the known world: land and the seas near it; open ocean far from any coast fades into fog, along a ragged, noisy edge
  const knownTex = (() => {
    const W = T.W, H = T.H, g = T.grid, d = new Float32Array(W * H), INF = 1e9;
    for (let k = 0; k < W * H; k++) d[k] = g[k] >= 20 ? 0 : INF;
    const a = 1, b = Math.SQRT2;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i; let v = d[k]; if (i > 0) v = Math.min(v, d[k - 1] + a); if (j > 0) { v = Math.min(v, d[k - W] + a); if (i > 0) v = Math.min(v, d[k - W - 1] + b); if (i < W - 1) v = Math.min(v, d[k - W + 1] + b); } d[k] = v; }
    for (let j = H - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) { const k = j * W + i; let v = d[k]; if (i < W - 1) v = Math.min(v, d[k + 1] + a); if (j < H - 1) { v = Math.min(v, d[k + W] + a); if (i < W - 1) v = Math.min(v, d[k + W + 1] + b); if (i > 0) v = Math.min(v, d[k + W - 1] + b); } d[k] = v; }
    const hs = (x, y) => { let h = (x * 374761393 + y * 668265263) ^ 0x5bd1e995; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
    const vn = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), p = hs(ix, iy), q = hs(ix + 1, iy), r = hs(ix, iy + 1), s = hs(ix + 1, iy + 1); return p + (q - p) * sx + (r - p) * sy + (p - q - r + s) * sx * sy; };
    const fbm = (x, y) => vn(x, y) * 0.55 + vn(x * 2.1, y * 2.1) * 0.28 + vn(x * 4.3, y * 4.3) * 0.17;
    const out = new Uint8Array(W * H), R0 = 45, R1 = 170;            // map px of sea kept clear beyond the coast, then the fog bank
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, x = i * T.CELL, y = j * T.CELL, dist = d[k] * T.CELL + (fbm(x / 140, y / 140) - 0.5) * 210 + (vn(x / 38 + 9, y / 38) - 0.5) * 50;
      const e = 1 - smooth(R0, R1, dist); out[k] = Math.round(clamp(e, 0, 1) * 255);
    }
    const tx = new THREE.DataTexture(out, W, H, THREE.RedFormat, THREE.UnsignedByteType); tx.magFilter = tx.minFilter = THREE.LinearFilter; tx.needsUpdate = true; return tx;
  })();

  // the game's view: which land the player has found (1 = found). Filled by 27b-game-view.js; the rest is drawn as a pale sketch
  const FW = GAME ? 512 : 1, FH = GAME ? Math.round(512 * MAPH / MAPW) : 1, foundData = new Uint8Array(FW * FH);
  const foundTex = new THREE.DataTexture(foundData, FW, FH, THREE.RedFormat, THREE.UnsignedByteType); foundTex.unpackAlignment = 1;
  foundTex.magFilter = foundTex.minFilter = THREE.LinearFilter; foundTex.needsUpdate = true;

  // the map picture: a whole-map base, plus a sharper window wherever you are zoomed in
  const BW = Math.min(GAME && Math.min(innerWidth, innerHeight) < 700 ? 2048 : 4096, maxTex), BH = Math.round(BW * MAPH / MAPW);
  const baseCv = document.createElement('canvas'); baseCv.width = BW; baseCv.height = BH;
  const baseTex = new THREE.CanvasTexture(baseCv); baseTex.flipY = false; baseTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const lightCv = document.createElement('canvas'); lightCv.width = 2048; lightCv.height = Math.round(2048 * MAPH / MAPW);
  { const c = lightCv.getContext('2d'), k = lightCv.width / MAPW; c.fillStyle = '#000'; c.fillRect(0, 0, lightCv.width, lightCv.height);
    for (const b of D.burgs) { const r = (1.2 + Math.sqrt(b[6]) * 1.4) * k, g = c.createRadialGradient(b[2] * k, b[3] * k, 0, b[2] * k, b[3] * k, r * 2.2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(b[2] * k, b[3] * k, r * 2.2, 0, 7); c.fill(); }
    c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 1.2 * k; c.setTransform(k, 0, 0, k, 0, 0); c.stroke(roadPath); }
  const lightTex = new THREE.CanvasTexture(lightCv); lightTex.flipY = false;
  const DW = Math.min(2048, maxTex), detCv = document.createElement('canvas'); detCv.width = DW; detCv.height = DW;
  const detTex = new THREE.CanvasTexture(detCv); detTex.flipY = false; detTex.anisotropy = baseTex.anisotropy;

  const GLSL_COMMON = `
    uniform vec4 uBox; uniform vec2 uView; uniform float uT, uR, uDisp, uTime, uWater, uClouds, uNight, uWxOn; uniform vec2 uSunLL; uniform sampler2D uWx;
    const float PI = 3.141592653589793;
    vec3 morph(vec2 ll, float hn, float under){
      float dl = mod(ll.x - uView.x + PI, 2.0 * PI) - PI;
      vec3 pf = vec3(uR * dl, uR * (ll.y - uView.y), hn * uDisp - under);
      vec3 n = vec3(cos(ll.y) * sin(dl), sin(ll.y), cos(ll.y) * cos(dl));
      float c = cos(uView.y), s = sin(uView.y);
      vec3 n2 = vec3(n.x, n.y * c - n.z * s, n.y * s + n.z * c);
      vec3 ps = n2 * (uR + hn * uDisp - under) - vec3(0.0, 0.0, uR);
      return mix(pf, ps, uT);
    }
    float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
    float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * vn(p); p *= 2.07; a *= 0.5; } return s; }
    float dayAt(vec2 ll){
      if (uNight < 0.5) return 1.0;
      vec3 p = vec3(cos(ll.y) * sin(ll.x), sin(ll.y), cos(ll.y) * cos(ll.x)), s = vec3(cos(uSunLL.y) * sin(uSunLL.x), sin(uSunLL.y), cos(uSunLL.y) * cos(uSunLL.x));
      return smoothstep(-0.10, 0.14, dot(p, s));
    }
    vec2 wxUv(vec2 ll){ return vec2((mod(ll.x - uBox.x + PI, 2.0 * PI) - PI) / (uBox.y - uBox.x), (ll.y - uBox.z) / (uBox.w - uBox.z)); }
    vec3 fogCol(vec2 ll){ vec2 dr = vec2(uTime * 0.0025, uTime * 0.0008) * uClouds; float n = fbm(ll * vec2(7.0, 10.0) + dr); float m = fbm(ll * vec2(19.0, 26.0) + 3.1 + dr * 1.7);
      return mix(vec3(0.905, 0.885, 0.845), vec3(0.74, 0.735, 0.72), smoothstep(0.35, 0.8, n * 0.75 + m * 0.35)); }
  `;
  const uniforms = {
    uBox: { value: box }, uView: { value: new THREE.Vector2() }, uT: { value: 0 }, uR: { value: R }, uDisp: { value: 18 },
    uH: { value: hTex }, uBase: { value: baseTex }, uDet: { value: detTex }, uDetRect: { value: new THREE.Vector4(0, 0, 1, 1) }, uDetOn: { value: 0 },
    uMode: { value: 1 }, uGrid: { value: 0 }, uTerr: { value: 0 }, uHexR: { value: HR }, uMapPx: { value: new THREE.Vector2(MAPW, MAPH) },
    uSun: { value: new THREE.Vector3(-0.5, 0.5, 0.7).normalize() }, uUvRect: { value: new THREE.Vector4(0, 0, 1, 1) }, uMicro: { value: 0 }, uTime: { value: 0 }, uWater: { value: 1 }, uClouds: { value: 1 }, uNight: { value: 0 }, uSunLL: { value: new THREE.Vector2() }, uLights: { value: lightTex }, uWx: { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) }, uWxOn: { value: 1 }, uHT: { value: hTex }, uTileOn: { value: 0 }, uBg: { value: new THREE.Color() }, uFade: { value: new THREE.Vector2(1, 1) }, uKnown: { value: knownTex }, uFound: { value: foundTex }, uFoundOn: { value: GAME ? 1 : 0 },
    uElev: { value: Array.from({ length: 12 }, (_, i) => new THREE.Vector3(...elevRGB(i + 1).map((v) => v / 255))) }
  };
  const terrH = `
    uniform sampler2D uH, uHT; uniform float uTerr, uTileOn; uniform vec4 uUvRect; uniform float uMicro;
    float heightAt(vec2 uv){
      float h = texture2D(uH, uv).r * 100.0;
      if (uTileOn > 0.5) { vec2 t = (uv - uUvRect.xy) / (uUvRect.zw - uUvRect.xy); float e = min(min(t.x, 1.0 - t.x), min(t.y, 1.0 - t.y)); h = mix(h, texture2D(uHT, t).r, smoothstep(0.0, 0.07, e)); }
      return h;
    }
    float terr(float h){ if (uTerr < 0.5 || h < 20.0) return h; float b = (h - 20.0) / 6.5; return 20.0 + (floor(b) + smoothstep(0.82, 1.0, fract(b))) * 6.5; }
  `;
  const mapMat = new THREE.ShaderMaterial({
    uniforms, extensions: { derivatives: true },
    vertexShader: GLSL_COMMON + terrH + `
      varying vec2 vUv; varying vec3 vW; varying vec2 vLL; varying float vH;
      void main(){
        vec2 u2 = mix(uUvRect.xy, uUvRect.zw, uv);
        vUv = u2;
        vec2 ll = vec2(mix(uBox.x, uBox.y, u2.x), mix(uBox.z, uBox.w, u2.y));
        float h = terr(heightAt(u2));
        if (uMicro > 0.0) {
          // fine relief that the source data is too coarse to hold: stronger in the mountains, none at sea, fading out at the tile's edge
          float e = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
          vec2 mp = u2 * vec2(1930.0, 958.0);
          float n = fbm(mp / 7.0) * 0.65 + fbm(mp / 2.2 + 7.3) * 0.35;
          h += n * (0.35 + max(h - 20.0, 0.0) * 0.035) * smoothstep(19.6, 22.0, h) * smoothstep(0.0, 0.14, e) * uMicro * 2.2;
        }
        vH = h;
        vec3 p = morph(ll, max(h - 20.0, 0.0) / 80.0, 0.0);
        vLL = ll; vW = p;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: GLSL_COMMON + terrH + `
      uniform sampler2D uBase, uDet, uLights, uKnown, uFound; uniform float uFoundOn; uniform vec4 uDetRect; uniform float uDetOn, uMode, uGrid, uHexR;
      uniform vec2 uMapPx; uniform vec3 uSun; uniform vec3 uElev[12];
      varying vec2 vUv; varying vec3 vW; varying vec2 vLL; varying float vH;
      float hexEdge(vec2 p){
        float q = (2.0 / 3.0 * p.x) / uHexR, r = (-1.0 / 3.0 * p.x + sqrt(3.0) / 3.0 * p.y) / uHexR, z = -q - r;
        float rx = floor(q + 0.5), ry = floor(r + 0.5), rz = floor(z + 0.5);
        float dx = abs(rx - q), dy = abs(ry - r), dz = abs(rz - z);
        if (dx > dy && dx > dz) rx = -ry - rz; else if (dy > dz) ry = -rx - rz;
        vec2 c = vec2(1.5 * uHexR * rx, sqrt(3.0) * uHexR * (ry + rx / 2.0));
        vec2 d = abs(p - c);
        float m = max(d.y, d.x * 0.8660254 + d.y * 0.5);
        return 0.8660254 * uHexR - m;
      }
      void main(){
        float hr = heightAt(vUv);
        float h = terr(hr);
        vec4 tex = texture2D(uBase, vUv);
        if (uDetOn > 0.5){ vec2 du = (vUv - uDetRect.xy) / (uDetRect.zw - uDetRect.xy); if (all(greaterThan(du, vec2(0.002))) && all(lessThan(du, vec2(0.998)))) tex = texture2D(uDet, du); }
        int bi = int(clamp(floor((h - 20.0) / 6.5), 0.0, 11.0));
        vec3 elev = uElev[bi];
        if (uTerr < 0.5) { float f = fract((h - 20.0) / 6.5); int bj = int(clamp(floor((h - 20.0) / 6.5) + 1.0, 0.0, 11.0)); elev = mix(uElev[bi], uElev[bj], smoothstep(0.3, 1.0, f) * 0.85); }
        vec3 landBase = uMode < 0.5 ? elev : vec3(0.93, 0.89, 0.78);
        vec3 land = mix(landBase, tex.rgb / max(tex.a, 1e-3), tex.a);
        float dep = clamp(hr / 20.0, 0.0, 1.0);
        vec3 sea = mix(vec3(0.36, 0.52, 0.58), vec3(0.62, 0.74, 0.74), dep * dep);
        if (uWater > 0.5) {
          // moving ripples, glints, and surf that breathes against the shore
          vec2 q = vLL * vec2(260.0, 300.0);
          float w1 = vn(q + vec2(uTime * 0.35, uTime * 0.22)), w2 = vn(q * 2.3 - vec2(uTime * 0.5, -uTime * 0.31));
          float rip = w1 * 0.6 + w2 * 0.4;
          sea *= 0.93 + 0.14 * rip;
          sea += vec3(0.9, 0.95, 1.0) * pow(smoothstep(0.72, 0.98, w2 * w1 * 1.6), 2.0) * 0.18;
          float surf = smoothstep(16.5, 19.8, hr) * (0.5 + 0.5 * sin(uTime * 1.3 - hr * 2.2 + w1 * 3.0));
          sea = mix(sea, vec3(0.93, 0.95, 0.92), surf * 0.35);
        }
        sea = mix(sea, tex.rgb / max(tex.a, 1e-3), tex.a * 0.85);
        float fw = max(fwidth(hr), 1e-3);
        float isLand = smoothstep(-fw, fw, hr - 20.0);
        vec3 col = mix(sea, land, isLand);
        col *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, fw * 1.6, abs(hr - 20.0)));            // the coast in ink
        // shading from the shape itself
        vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(n, cameraPosition - vW) < 0.0) n = -n;
        float lit = 0.62 + 0.55 * max(dot(n, normalize(uSun)), 0.0);
        col *= mix(1.0, lit, 0.5 + 0.5 * isLand);
        if (uTerr > 0.5 && isLand > 0.5) { float ff = fract((h - 20.0) / 6.5); col *= 1.0 - 0.18 * (1.0 - smoothstep(0.0, 0.04, ff)); }
        if (uClouds > 0.5 && uWxOn < 0.5) { float cs = fbm(vLL * vec2(9.0, 12.0) + vec2(uTime * 0.0025, uTime * 0.0008)); col *= 1.0 - 0.24 * smoothstep(0.52, 0.72, cs); }
        if (uWxOn > 0.5) {
          // weather: cloud shade, snow cover, fog and dust, then rain or snow falling in screen space, and lightning
          vec4 wx = texture2D(uWx, vUv);
          float cl = wx.r, wet = wx.g, tc = wx.b * 75.0 - 30.0, fa = wx.a, zf = smoothstep(4e-5, 5e-4, fwidth(vLL.x));
          float puff = fbm(vLL * vec2(140.0, 170.0) + vec2(uTime * 0.02, uTime * 0.006));
          col *= 1.0 - 0.3 * cl * (1.0 - zf * 0.5);
          col = mix(col, vec3(0.62, 0.66, 0.72) * lit, smoothstep(0.3, 0.9, wet) * 0.28);
          col = mix(col, vec3(0.97, 0.98, 1.0) * lit, smoothstep(1.5, -3.0, tc) * isLand * 0.72);
          float fog = fa < 0.5 ? fa * 2.0 : 0.0, dust = fa >= 0.5 ? (fa - 0.5) * 2.0 : 0.0;
          col = mix(col, vec3(0.88, 0.89, 0.9), fog * (0.55 + 0.35 * puff) * isLand);
          col = mix(col, vec3(0.82, 0.66, 0.44), dust * (0.5 + 0.4 * puff));
          col = mix(col, vec3(0.985, 0.985, 0.99) * mix(0.82, 1.0, puff), smoothstep(0.5, 1.0, cl * 0.75 + puff * 0.45) * 0.62 * zf);
          if (wet > 0.25) {
            vec2 fc = gl_FragCoord.xy; float pa = smoothstep(0.25, 0.75, wet) * (1.0 - zf * 0.35), pr = 0.0;
            if (tc > 1.0) { vec2 q = vec2(fc.x * 0.9 + fc.y * 0.22, (fc.y + uTime * 900.0) * 0.045); pr = smoothstep(0.76, 0.95, vn(q)) * (0.4 + 0.6 * vn(q * 0.3 + 4.0)); col = mix(col * (1.0 - 0.12 * pa), vec3(0.86, 0.9, 0.97), pr * pa * 0.9); }
            else { vec2 g = (fc + vec2(sin(uTime * 0.8 + fc.y * 0.02) * 6.0, uTime * 70.0)) / 7.0, id = floor(g), f = fract(g) - 0.5; vec2 o = vec2(h21(id), h21(id + 7.1)) - 0.5; pr = (1.0 - smoothstep(0.08, 0.2, length(f - o * 0.6))) * step(0.55, h21(id + 3.3)); col = mix(col, vec3(1.0), pr * pa * 0.95); }
            if (wet > 0.72 && tc > 16.0) { float fl = step(0.93, h21(vec2(floor(uTime * 2.5), floor(vLL.x * 30.0) + floor(vLL.y * 30.0) * 61.0))) * (0.6 + 0.4 * sin(uTime * 40.0)); col += vec3(0.55, 0.58, 0.7) * fl * smoothstep(0.72, 0.9, wet); }
          }
        }
        if (uGrid > 0.5) { vec2 pp = vUv * uMapPx; float e = hexEdge(pp); float w = fwidth(pp.x) * 0.9; col = mix(col, col * 0.62, (1.0 - smoothstep(0.0, w + 0.25, e)) * 0.7); }
        if (uFoundOn > 0.5) {
          float fd = smoothstep(0.3, 0.6, texture2D(uFound, vUv).r + (fbm(vLL * vec2(190.0, 230.0)) - 0.5) * 0.35);
          vec3 sketch = mix(vec3(dot(col, vec3(0.3, 0.59, 0.11))), vec3(0.90, 0.86, 0.76), 0.68);
          col = mix(sketch, col, fd);
        }
        // the edge of the known world dissolves into fog
        vec2 px = vUv * uMapPx; float ed = min(min(px.x, uMapPx.x - px.x), min(px.y, uMapPx.y - px.y));
        float kn = texture2D(uKnown, vUv).r + (fbm(vLL * vec2(260.0, 320.0)) - 0.5) * 0.35;
        float fogA = max(1.0 - smoothstep(0.0, 90.0, ed + (fbm(vLL * vec2(40.0, 55.0)) - 0.5) * 120.0), 1.0 - smoothstep(0.25, 0.7, kn));
        col = mix(col, fogCol(vLL) * (0.78 + 0.3 * max(dot(n, normalize(uSun)), 0.0)), fogA);
        float day = dayAt(vLL);
        if (day < 0.999) { float lt = texture2D(uLights, vUv).r * (1.0 - fogA); col = mix(col * vec3(0.13, 0.16, 0.27) + vec3(1.0, 0.72, 0.38) * lt * 1.4, col, day); }
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const fogMat = new THREE.ShaderMaterial({
    uniforms, extensions: { derivatives: true },
    vertexShader: GLSL_COMMON + `
      varying vec2 vLL; varying vec3 vW;
      void main(){ vec2 ll = vec2(uView.x + position.x, position.y); vLL = ll; vec3 p = morph(ll, 0.0, 2.5); vW = p; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: GLSL_COMMON + `
      uniform vec3 uSun, uBg; uniform vec2 uFade; varying vec2 vLL; varying vec3 vW;
      void main(){
        vec3 col = fogCol(vLL);
        vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(n, cameraPosition - vW) < 0.0) n = -n;
        col *= 0.78 + 0.3 * max(dot(n, normalize(uSun)), 0.0);
        float d = length(vW - cameraPosition);
        col = mix(col, col * vec3(0.16, 0.18, 0.28), 1.0 - dayAt(vLL));
        col = mix(col, uBg, smoothstep(uFade.x, uFade.y, d) * (1.0 - uT));
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  // the map patch: a dense grid over its lon/lat box (uv 0..1, v down)
  const small = Math.min(innerWidth, innerHeight) < 700;
  const SEGX = small ? 640 : 1100, SEGY = Math.round(SEGX * MAPH / MAPW);
  const mapGeo = new THREE.PlaneGeometry(1, 1, SEGX, SEGY);
  { const uv = mapGeo.attributes.uv.array; for (let i = 1; i < uv.length; i += 2) uv[i] = 1 - uv[i]; }
  const mapMesh = new THREE.Mesh(mapGeo, mapMat); mapMesh.frustumCulled = false; scene.add(mapMesh);
  const TS = small ? 256 : 384, htData = new Uint16Array(TS * TS), htTex = new THREE.DataTexture(htData, TS, TS, THREE.RedFormat, THREE.HalfFloatType);
  htTex.magFilter = htTex.minFilter = THREE.LinearFilter;
  const tileU = Object.assign({}, uniforms, { uUvRect: { value: new THREE.Vector4(0, 0, 1, 1) }, uMicro: { value: 1 }, uHT: { value: htTex }, uTileOn: { value: 1 } });
  // the close-up tile's own heights: interpolated from the cell centres at sub-pixel spacing in half floats, with river valleys cut in;
  // land and sea stay where the world map has them, so the coast does not move when the tile streams in
  const hf = THREE.DataUtils.toHalfFloat, rivSegs = []; for (const r of D.rivers) { const w = riverW(r[2]); for (let i = 1; i < r[3].length; i++) rivSegs.push([r[3][i - 1][0], r[3][i - 1][1], r[3][i][0], r[3][i][1], w]); }
  let tileKey = '';
  function buildTileHeights(x0, y0, x1, y1) {
    const key = [x0, y0, x1, y1].map((v) => v.toFixed(2)).join(','); if (key === tileKey) return; tileKey = key;
    const C = D.cells, cxs = T.cx, cys = T.cy, RR = 26, RR2 = RR * RR, gW = T.W, gH = T.H;
    const near = []; for (let k = 0; k < cxs.length; k++) if (cxs[k] > x0 - RR && cxs[k] < x1 + RR && cys[k] > y0 - RR && cys[k] < y1 + RR) near.push(k);
    const BS = 13, bw = Math.ceil((x1 - x0 + 2 * RR) / BS) + 1, bh = Math.ceil((y1 - y0 + 2 * RR) / BS) + 1, bk = Array.from({ length: bw * bh }, () => []);
    for (const k of near) bk[Math.floor((cys[k] - y0 + RR) / BS) * bw + Math.floor((cxs[k] - x0 + RR) / BS)].push(k);
    const segs = rivSegs.filter((s) => Math.max(s[0], s[2]) > x0 - 10 && Math.min(s[0], s[2]) < x1 + 10 && Math.max(s[1], s[3]) > y0 - 10 && Math.min(s[1], s[3]) < y1 + 10);
    const gS = (x, y) => { const gx = clamp(x / T.CELL, 0, gW - 1.001), gy = clamp(y / T.CELL, 0, gH - 1.001), i = Math.floor(gx), j = Math.floor(gy), fx = gx - i, fy = gy - j, g = T.grid; return (g[j * gW + i] * (1 - fx) + g[j * gW + i + 1] * fx) * (1 - fy) + (g[(j + 1) * gW + i] * (1 - fx) + g[(j + 1) * gW + i + 1] * fx) * fy; };
    const nb = Math.ceil(RR / BS), sb = Array.from({ length: bw * bh }, () => []);
    segs.forEach((s, n) => { const p0 = Math.max(0, Math.floor((Math.min(s[0], s[2]) - 7 - x0 + RR) / BS)), p1 = Math.min(bw - 1, Math.floor((Math.max(s[0], s[2]) + 7 - x0 + RR) / BS)), q0 = Math.max(0, Math.floor((Math.min(s[1], s[3]) - 7 - y0 + RR) / BS)), q1 = Math.min(bh - 1, Math.floor((Math.max(s[1], s[3]) + 7 - y0 + RR) / BS)); for (let q = q0; q <= q1; q++) for (let p = p0; p <= p1; p++) sb[q * bw + p].push(n); });
    for (let j = 0; j < TS; j++) {
      const y = y0 + (j + 0.5) / TS * (y1 - y0), bj = Math.floor((y - y0 + RR) / BS);
      for (let i = 0; i < TS; i++) {
        const x = x0 + (i + 0.5) / TS * (x1 - x0), bi = Math.floor((x - x0 + RR) / BS);
        let sw = 0, sh = 0, nd = Infinity, nc = -1;
        for (let q = bj - nb; q <= bj + nb; q++) { if (q < 0 || q >= bh) continue; for (let p = bi - nb; p <= bi + nb; p++) { if (p < 0 || p >= bw) continue; for (const k of bk[q * bw + p]) { const d2 = (cxs[k] - x) ** 2 + (cys[k] - y) ** 2; if (d2 < nd) { nd = d2; nc = k; } if (d2 >= RR2) continue; const f = 1 - d2 / RR2, w = f * f * f / (d2 + 4); sw += w; sh += w * C.h[k]; } } }
        const g = gS(x, y); let h = sw > 0 ? sh / sw : g;
        if (h >= 20) { let md = 1e9, mw = 1; for (const n of sb[bj * bw + bi]) { const s = segs[n]; const d = segDist2(x, y, s); if (d < md) { md = d; mw = s[4]; } } const vw2 = 2.5 + mw * 1.6; if (md < vw2) h -= (h - 20) * 0.32 * (1 - md / vw2) ** 2; }
        const land = nc >= 0 ? C.h[nc] >= 20 : g >= 20; if ((h >= 20) !== land) h = land ? 20.05 + (h - 20) * -0.1 : 19.95 - (h - 20) * 0.1;
        htData[j * TS + i] = hf(h);
      }
    }
    htTex.needsUpdate = true;
  }
  function segDist2(px, py, s) { const dx = s[2] - s[0], dy = s[3] - s[1], l = dx * dx + dy * dy; let t = l ? ((px - s[0]) * dx + (py - s[1]) * dy) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(px - s[0] - dx * t, py - s[1] - dy * t); }
  const tileMat = mapMat.clone(); tileMat.uniforms = tileU; tileMat.polygonOffset = true; tileMat.polygonOffsetFactor = -2; tileMat.polygonOffsetUnits = -8;
  const tileGeo = new THREE.PlaneGeometry(1, 1, small ? 160 : 256, small ? 160 : 256);
  { const uv = tileGeo.attributes.uv.array; for (let i = 1; i < uv.length; i += 2) uv[i] = 1 - uv[i]; }
  const tileMesh = new THREE.Mesh(tileGeo, tileMat); tileMesh.frustumCulled = false; tileMesh.visible = false; scene.add(tileMesh);
  // 3D trees on the close-up tile: instanced, placed on the same height field in the shader, so they sit on the ground as you move
  const treeU = Object.assign({}, tileU, { uTreeS: { value: R * (box.y - box.x) / MAPW } });
  const treeMat = new THREE.ShaderMaterial({
    uniforms: treeU,
    vertexShader: GLSL_COMMON + terrH + `
      uniform float uTreeS; uniform vec3 uSun; attribute vec4 aT; attribute vec3 aCol; varying vec3 vCol; varying float vL;
      float groundAt(vec2 u2){
        float h = terr(heightAt(u2));
        vec2 t = (u2 - uUvRect.xy) / (uUvRect.zw - uUvRect.xy); float e = min(min(t.x, 1.0 - t.x), min(t.y, 1.0 - t.y));
        vec2 mp = u2 * vec2(${MAPW.toFixed(1)}, ${MAPH.toFixed(1)}); float n = fbm(mp / 7.0) * 0.65 + fbm(mp / 2.2 + 7.3) * 0.35;
        return h + n * (0.35 + max(h - 20.0, 0.0) * 0.035) * smoothstep(19.6, 22.0, h) * smoothstep(0.0, 0.14, e) * uMicro * 2.2;
      }
      void main(){
        vec2 u2 = aT.xy, ll = vec2(mix(uBox.x, uBox.y, u2.x), mix(uBox.z, uBox.w, u2.y));
        float h = groundAt(u2);
        vec3 base = morph(ll, max(h - 20.0, 0.0) / 80.0, 0.0);
        float s = uTreeS * aT.z;
        vec3 p = base + vec3(position.x * s, -position.z * s, position.y * s);
        vec3 nn = normalize(vec3(normal.x, -normal.z, normal.y));
        vL = 0.55 + 0.6 * max(dot(nn, normalize(uSun)), 0.0); vCol = aCol;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: GLSL_COMMON + `uniform vec3 uSun; varying vec3 vCol; varying float vL;
      void main(){ vec3 c = vCol * vL; float day = uNight > 0.5 ? 0.35 : 1.0; gl_FragColor = vec4(c * day, 1.0); }`
  });
  treeMat.uniforms.uSun = uniforms.uSun;
  const MAXT = small ? 9000 : 24000;
  const mkTreeGeo = (g) => { const ig = new THREE.InstancedBufferGeometry(); ig.index = g.index; ig.attributes.position = g.attributes.position; ig.attributes.normal = g.attributes.normal;
    ig.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(MAXT * 4), 4)); ig.setAttribute('aCol', new THREE.InstancedBufferAttribute(new Float32Array(MAXT * 3), 3)); ig.instanceCount = 0; return ig; };
  // shapes in map-px units, y up: a cone for conifers, a trunk-less round crown for broadleaf, a squat ball for shrubs
  const coneG = new THREE.ConeGeometry(0.42, 1.5, 6); coneG.translate(0, 0.75, 0);
  const crownG = new THREE.IcosahedronGeometry(0.5, 0); crownG.translate(0, 0.85, 0);
  const trunkG = new THREE.CylinderGeometry(0.07, 0.09, 0.5, 5); trunkG.translate(0, 0.25, 0);
  const treeGeos = [mkTreeGeo(coneG), mkTreeGeo(crownG), mkTreeGeo(trunkG)];
  const treeMeshes = treeGeos.map((g) => { const m = new THREE.Mesh(g, treeMat); m.frustumCulled = false; m.visible = false; scene.add(m); return m; });
  const hexRGB = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  let treeKey = '';
  function buildTrees(x0, y0, x1, y1) {
    const key = [x0, y0, x1, y1].map((v) => v.toFixed(2)).join(','); if (key === treeKey) return; treeKey = key;
    const n = [0, 0, 0], w = x1 - x0;
    let all = []; TREES.each(x0, y0, x1, y1, (t) => all.push(t));
    const cap = Math.min(MAXT, QL[qLevel].trees); if (all.length > cap) { const k = cap / all.length; all = all.filter((t) => ((t * 2654435761) >>> 0) / 4294967296 < k); }
    const put = (g, t, scale, col) => { const i = n[g]++; if (i >= MAXT) return; const A = treeGeos[g].attributes.aT.array, C = treeGeos[g].attributes.aCol.array; A[i * 4] = TREES.X[t] / MAPW; A[i * 4 + 1] = TREES.Y[t] / MAPH; A[i * 4 + 2] = scale; A[i * 4 + 3] = 0; C.set(col, i * 3); };
    const sz = clamp(w / 160, 0.35, 1.1);                     // smaller trees when you are close, so a forest reads as many trees
    for (const t of all) {
      const k = TREES.K[t], s = TREES.S[t] * sz, jit = 0.85 + (((t * 40503) >>> 0) % 100) / 330, cols = TREE_COL[k].map(hexRGB);
      const col = cols[0].map((v) => v * jit);
      if (k === 1) put(0, t, s * 1.1, col);
      else { put(1, t, s * (k === 3 ? 0.6 : 1), col); if (k !== 3) put(2, t, s, [0.36, 0.27, 0.18]); }
    }
    treeGeos.forEach((g, i) => { g.instanceCount = Math.min(n[i], MAXT); g.attributes.aT.needsUpdate = true; g.attributes.aCol.needsUpdate = true; });
  }
  const showTrees = (on) => { for (const m of treeMeshes) m.visible = on; };
  // the fogged rest of the world: relative longitude (-pi..pi) and latitude, so it never tears behind you
  const fogGeo = new THREE.PlaneGeometry(2 * Math.PI, Math.PI * 0.98, 256, 128);
  const fogMesh = new THREE.Mesh(fogGeo, fogMat); fogMesh.frustumCulled = false; scene.add(fogMesh);
  const cloudMat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: GLSL_COMMON + `varying vec2 vLL; void main(){ vec2 ll = vec2(uView.x + position.x, position.y); vLL = ll; vec3 p = morph(ll, 0.0, -uR * 0.035); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: GLSL_COMMON + `varying vec2 vLL;
      void main(){
        float c = fbm(vLL * vec2(9.0, 12.0) + vec2(uTime * 0.0025, uTime * 0.0008));
        float a = smoothstep(0.52, 0.74, c) * 0.85;
        if (uWxOn > 0.5) { vec2 u = wxUv(vLL); if (all(greaterThan(u, vec2(0.0))) && all(lessThan(u, vec2(1.0)))) { float w = texture2D(uWx, u).r; float e = smoothstep(0.0, 0.06, min(min(u.x, 1.0 - u.x), min(u.y, 1.0 - u.y))); a = mix(a, smoothstep(0.45, 0.95, w * 0.8 + c * 0.45) * 0.92, e); } }
        a *= smoothstep(0.35, 0.9, uT) * max(uClouds, uWxOn);
        vec3 col = vec3(1.0) * mix(0.25, 1.0, dayAt(vLL));
        gl_FragColor = vec4(col, a);
      }`
  });
  const cloudMesh = new THREE.Mesh(new THREE.PlaneGeometry(2 * Math.PI, Math.PI * 0.98, 192, 96), cloudMat); cloudMesh.frustumCulled = false; scene.add(cloudMesh);

  // the same morph on the CPU, for labels and picking
  function morphCPU(lon, lat, hn, out) {
    const dl = ((lon - view.lon + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    const disp = uniforms.uDisp.value, t = uniforms.uT.value;
    const fx = R * dl, fy = R * (lat - view.lat), fz = hn * disp;
    const nx = Math.cos(lat) * Math.sin(dl), ny = Math.sin(lat), nz = Math.cos(lat) * Math.cos(dl), c = Math.cos(view.lat), s = Math.sin(view.lat);
    const n2y = ny * c - nz * s, n2z = ny * s + nz * c, r = R + hn * disp;
    out.set(lerp(fx, nx * r, t), lerp(fy, n2y * r, t), lerp(fz, n2z * r - R, t));
    return n2z;                                   // > 0 on the near side of the globe
  }
  const hnAt = (x, y) => { let h = T.elev(x, y); if (LAYERS.terrace && h >= 20) { const b = (h - 20) / 6.5; h = 20 + (Math.floor(b) + smooth(0.82, 1, b % 1)) * 6.5; } return Math.max(h - 20, 0) / 80; };

