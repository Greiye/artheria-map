  // ---------------------------------------------------------------- picking: the map point under a screen point
  const ray = new THREE.Raycaster(), tmpV = new THREE.Vector3();
  function pick(sx, sy) {
    const t = uniforms.uT.value; if (t > 0.05 && t < 0.95) return null;
    ray.setFromCamera(new THREE.Vector2(sx / vw * 2 - 1, -sy / vh * 2 + 1), cam);
    let hn = 0, ll = null;
    for (let it = 0; it < 4; it++) {
      const disp = uniforms.uDisp.value * hn;
      if (t <= 0.05) {
        const o = ray.ray.origin, d = ray.ray.direction; if (Math.abs(d.z) < 1e-6) return null;
        const k = (disp - o.z) / d.z; if (k < 0) return null;
        const x = o.x + d.x * k, y = o.y + d.y * k;
        ll = [view.lon + x / R, view.lat + y / R];
      } else {
        const sph = new THREE.Sphere(new THREE.Vector3(0, 0, -R), R + disp);
        if (!ray.ray.intersectSphere(sph, tmpV)) return null;
        const n2 = tmpV.clone().add(new THREE.Vector3(0, 0, R)).normalize(), c = Math.cos(view.lat), s = Math.sin(view.lat);
        const ny = n2.y * c + n2.z * s, nz = -n2.y * s + n2.z * c;
        ll = [view.lon + Math.atan2(n2.x, nz), Math.asin(clamp(ny, -1, 1))];
      }
      const m = T.fromLL(ll[0], ll[1]);
      if (m[0] < 0 || m[1] < 0 || m[0] > MAPW || m[1] > MAPH) return null;
      hn = hnAt(m[0], m[1]);
      if (it === 3) return m;
    }
    return null;
  }

