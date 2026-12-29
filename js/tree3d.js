/* Arbor · « Ton arbre de savoir » en Three.js (repris du prototype prototypes/arbor-site).
   Arbor · « Ton arbre de savoir » in real-time Three.js.
   The tree grows out of the wood slice (the brand's cernes): trunk = subject, branches = chapters, leaves = notions.
   Leaf states: mastered (sève leaf, open), fragile (amber leaf), to discover (closed pale bud).
   mountTree(THREE, { container, data, onLabels }) → { setGrowth(p), setTurn(r), setPointer(x, y), highlight(state|null), pick(x, y), render(), resize(), dispose() }
*/
export function mountTree(THREE, opts) {
  const { container, data } = opts;
  const TAU = Math.PI * 2;
  const W = () => container.clientWidth, H = () => container.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !!opts.preserve, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.dpr || 2));
  renderer.setSize(W(), H());
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, W() / H(), 0.1, 100);
  const CAM = new THREE.Vector3(0.6, 5.8, 18.5), LOOK = new THREE.Vector3(0, 3.8, 0);
  cam.position.copy(CAM); cam.lookAt(LOOK);

  // light: soft sky from above, warm bounce from the wood, one key that casts the leaves' shadows on the slice
  scene.add(new THREE.HemisphereLight(0xdff5e6, 0x3a2a1a, 1.25));
  const key = new THREE.DirectionalLight(0xfff4e6, 2.6); key.position.set(5, 11, 6); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 9, bottom: -2, near: 1, far: 30 }); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fe8bd, 1.1); rim.position.set(-6, 4, -6); scene.add(rim);

  const world = new THREE.Group(); scene.add(world);
  const disposables = [];
  const keep = (x) => { disposables.push(x); return x; };
  const shadowed = (o) => { o.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; };
  const rnd = (s) => { const x = Math.sin(s) * 10000; return x - Math.floor(x); };

  // ---------- wood slice (cernes): canvas textures, same recipe as the validated scenes
  function ringTex() {
    const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
    const cx = N / 2 + 18, cy = N / 2 - 14; x.fillStyle = '#C9A273'; x.fillRect(0, 0, N, N);
    const gaps = [16, 18, 20, 23, 26, 30, 34, 38, 42, 46, 50, 52]; const R = []; let r = 14; for (const g of gaps) { r += g; R.push(r); }
    for (let i = R.length - 1; i >= -1; i--) {
      const rr = i < 0 ? 14 : Math.min(R[i], N / 2 - 4), t = i / R.length;
      x.beginPath();
      for (let k = 0; k <= 360; k++) { const a = k / 360 * TAU, w = 1 + 0.035 * (Math.sin(2 * a + i * 0.8) * 0.9 + Math.sin(3 * a + i * 1.7) * 0.6 + Math.sin(5 * a + i * 2.3) * 0.35);
        const px = cx + i * 2.5 + rr * w * Math.cos(a), py = cy - i * 1.5 + rr * w * 0.97 * Math.sin(a); k ? x.lineTo(px, py) : x.moveTo(px, py); }
      x.closePath(); x.fillStyle = i < 0 ? '#6E4A2A' : `hsl(${32 + 3 * Math.sin(i)}, ${42 + 6 * t}%, ${70 - 10 * t}%)`; x.fill();
      if (i >= 0) { x.strokeStyle = 'rgba(92,58,30,.7)'; x.lineWidth = 3.5 + Math.sin(i * 1.3); x.stroke(); }
    }
    for (let k = 0; k < 4000; k++) { const a = rnd(k) * TAU, d = rnd(k + 7) * N / 2; x.fillStyle = `rgba(80,50,25,${0.04 + rnd(k + 3) * 0.06})`; x.fillRect(cx + d * Math.cos(a), cy + d * Math.sin(a), 1 + rnd(k + 5) * 3, 1); }
    const tx = keep(new THREE.CanvasTexture(c)); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; return tx;
  }
  function barkTex() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const x = c.getContext('2d');
    x.fillStyle = '#7A5A3E'; x.fillRect(0, 0, 1024, 128);
    for (let k = 0; k < 260; k++) { x.fillStyle = `rgba(${60 + rnd(k + 2) * 50},${40 + rnd(k + 3) * 30},${24 + rnd(k + 4) * 18},${0.35 + rnd(k + 5) * 0.4})`; x.fillRect(rnd(k) * 1024, 0, 2 + rnd(k + 1) * 8, 128); }
    const tx = keep(new THREE.CanvasTexture(c)); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; return tx;
  }
  const bark = barkTex();
  // branch bark: streaks along the length of the tube (TubeGeometry: u runs along the branch, v around it)
  const twigBark = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d');
    x.fillStyle = '#7A5A3E'; x.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 140; k++) { x.fillStyle = `rgba(${50 + rnd(k + 2) * 50},${34 + rnd(k + 3) * 30},${20 + rnd(k + 4) * 18},${0.3 + rnd(k + 5) * 0.4})`; x.fillRect(rnd(k + 9) * 256, rnd(k) * 256, 40 + rnd(k + 6) * 200, 1 + rnd(k + 1) * 4); }
    const tx = keep(new THREE.CanvasTexture(c)); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(3, 1); return tx; })();
  const sliceG = new THREE.Group();
  {
    const face = ringTex();
    const geo = keep(new THREE.CylinderGeometry(3.1, 3.16, 0.7, 128, 1));
    const side = keep(new THREE.MeshStandardMaterial({ map: bark, roughness: 0.95, bumpMap: bark, bumpScale: 1.5 }));
    const top = keep(new THREE.MeshStandardMaterial({ map: face, roughness: 1, bumpMap: face, bumpScale: 0.6 }));
    const under = keep(new THREE.MeshStandardMaterial({ color: '#3B2A1C', roughness: 1 }));
    const m = new THREE.Mesh(geo, [side, top, under]); m.position.y = 0.35; sliceG.add(m);
    const rimG = keep(new THREE.TorusGeometry(3.08, 0.045, 10, 128)), rimM = keep(new THREE.MeshStandardMaterial({ color: '#7A5A3A', roughness: 0.9 }));
    const rr = new THREE.Mesh(rimG, rimM); rr.rotation.x = Math.PI / 2; rr.position.y = 0.7; sliceG.add(rr);
    // contact shadow under the slice (a soft radial, not a hard edge)
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    const ct = keep(new THREE.CanvasTexture(c));
    const cs = new THREE.Mesh(keep(new THREE.PlaneGeometry(9, 9)), keep(new THREE.MeshBasicMaterial({ map: ct, transparent: true, depthWrite: false })));
    cs.rotation.x = -Math.PI / 2; cs.position.y = 0.002; sliceG.add(cs);
  }
  world.add(shadowed(sliceG));

  // ---------- branches: tapered tubes that grow with drawRange
  const barkMat = keep(new THREE.MeshStandardMaterial({ map: twigBark, color: '#E8CFAE', roughness: 0.9 }));
  const branches = [];
  const RS = 10;
  function branch(points, r0, r1, t0, t1) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
    const TS = 48, geo = keep(new THREE.TubeGeometry(curve, TS, 1, RS, false));
    const pos = geo.attributes.position, P = new THREE.Vector3(), V = new THREE.Vector3();
    for (let s = 0; s <= TS; s++) {
      const u = s / TS; curve.getPointAt(u, P); const r = r0 + (r1 - r0) * Math.pow(u, 0.9);
      for (let k = 0; k <= RS; k++) { const i = s * (RS + 1) + k; V.fromBufferAttribute(pos, i).sub(P).multiplyScalar(r).add(P); pos.setXYZ(i, V.x, V.y, V.z); }
    }
    pos.needsUpdate = true; geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, barkMat); mesh.castShadow = true; mesh.receiveShadow = true;
    world.add(mesh);
    const b = { curve, mesh, TS, t0, t1, total: geo.index.count }; branches.push(b); return b;
  }
  // trunk + three chapters + twigs (scene units: the slice is ~6 wide)
  const trunk = branch([[0, 0.7, 0], [0.05, 1.8, 0.05], [-0.1, 3.0, 0], [0.05, 4.4, -0.05], [0.15, 5.6, 0]], 0.42, 0.12, 0, 0.32);
  const chapters = {};
  for (const ch of data.chapters) {
    const main = branch(ch.path, ch.r0, ch.r1, ch.t0, ch.t1);
    const twigs = (ch.twigs || []).map((tw) => {
      const at = main.curve.getPointAt(tw.from);
      const pts = [[at.x, at.y, at.z], ...tw.path];
      const t0 = ch.t0 + (ch.t1 - ch.t0) * tw.from;
      return branch(pts, ch.r0 * (1 - tw.from) * 0.7 + 0.02, 0.02, t0, t0 + 0.22);
    });
    chapters[ch.id] = Object.assign(main, { twigs });
  }
  // ---------- leaves: the logo's big leaf, extruded and curled; buds are the same shape, folded
  const leafShape = (() => {
    const s = new THREE.Shape(); s.moveTo(38.2, 9.4); s.bezierCurveTo(39.4, 3, 44.6, 0.6, 47.6, 1.4); s.bezierCurveTo(47.8, 8.2, 44, 12.6, 38.8, 12.2); s.closePath(); return s; })();
  const leafGeo = keep(new THREE.ExtrudeGeometry(leafShape, { depth: 0.6, bevelEnabled: true, bevelThickness: 0.35, bevelSize: 0.3, bevelSegments: 4, curveSegments: 24 }));
  leafGeo.translate(-38.5, -11.2, -0.3);   // pivot at the leaf's base, like the logo
  { const p = leafGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, p.getZ(i) + 0.018 * (x * x + y * y)); } leafGeo.computeVertexNormals(); }
  const COLORS = { m: '#3FB873', f: '#F2B93B', d: '#CFE3C4', ...(opts.colors || {}) };
  const mats = { m: keep(new THREE.MeshStandardMaterial({ color: COLORS.m, roughness: 0.62 })), f: keep(new THREE.MeshStandardMaterial({ color: COLORS.f, roughness: 0.6 })), d: keep(new THREE.MeshStandardMaterial({ color: COLORS.d, roughness: 0.7 })) };
  const base = { m: new THREE.Color(COLORS.m), f: new THREE.Color(COLORS.f), d: new THREE.Color(COLORS.d) };
  const dim = new THREE.Color(opts.dim || '#1D3A2C');
  const leaves = [];
  const up = new THREE.Vector3(0, 1, 0), tmpQ = new THREE.Quaternion();
  // spread a chapter's notions over its branch and twigs, alternating sides, from mid-branch to the tips
  const slots = [];
  for (const ch of data.chapters) {
    const b = chapters[ch.id], curves = [b, ...b.twigs], list = ch.notions;
    list.forEach((nn, i) => {
      const cb = curves[i % curves.length], j = Math.floor(i / curves.length), per = Math.ceil(list.length / curves.length);
      const u = per <= 1 ? 1 : 0.42 + 0.58 * (j / (per - 1));
      slots.push({ n: { name: nn[0], s: nn[1], id: nn[2], ch: ch.id, chName: ch.name }, b: cb, u: Math.min(0.99, u), side: i % 2 ? -1 : 1, z: (rnd(i * 13 + ch.id.length) - 0.5) * 0.9, roll: 0.2 + rnd(i * 7 + 3) * 0.9 });
    });
  }
  for (const sl of slots) {
    const { n, b } = sl;
    const P = b.curve.getPointAt(sl.u), T = b.curve.getTangentAt(sl.u);
    const holder = new THREE.Group(); holder.position.copy(P);
    const side = new THREE.Vector3().crossVectors(T, up).normalize(); if (side.lengthSq() < 0.01) side.set(1, 0, 0);
    if (sl.side < 0) side.negate();
    const dir = side.multiplyScalar(0.75).add(T.clone().multiplyScalar(0.35)).add(new THREE.Vector3(0, 0.5, sl.z)).normalize();
    tmpQ.setFromUnitVectors(new THREE.Vector3(1, -0.95, 0).normalize(), dir);
    const leaf = new THREE.Mesh(leafGeo, mats[n.s]); leaf.castShadow = true; leaf.receiveShadow = true;
    const sc = (n.s === 'd' ? 0.04 : 0.064) * (opts.feuille || 1) * (0.88 + rnd(sl.u * 31 + sl.z) * 0.24);
    leaf.scale.set(sc * (n.s === 'd' ? 0.55 : 1), -sc, sc);
    const spin = new THREE.Group(); spin.quaternion.copy(tmpQ); spin.rotateOnAxis(new THREE.Vector3(1, -0.95, 0).normalize(), sl.roll);
    spin.add(leaf); holder.add(spin); world.add(holder);
    holder.userData = { n, leaf, spin, t: Math.min(0.97, b.t0 + (b.t1 - b.t0) * sl.u + 0.04), sc, phase: rnd(sl.u * 97 + n.name.length) * TAU };
    leaf.userData.holder = holder;
    leaves.push(holder);
  }

  // pollen: a few matte motes drifting up through the crown (sève colour), only once the tree has grown
  const motes = (() => {
    const N = 70, g = keep(new THREE.BufferGeometry()), p = new Float32Array(N * 3), seed = [];
    for (let i = 0; i < N; i++) { seed.push([rnd(i + 1) * TAU, 0.8 + rnd(i + 2) * 3.2, rnd(i + 3)]); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d');
    const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.5, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
    const m = keep(new THREE.PointsMaterial({ size: 0.09, map: keep(new THREE.CanvasTexture(c)), color: '#9FE8BD', transparent: true, opacity: 0, depthWrite: false }));
    const pts = new THREE.Points(g, m); world.add(pts);
    return { g, p, seed, m, N };
  })();
  // ---------- state
  let growth = 1, turn = 0, ptr = [0, 0], ptrL = [0, 0], hi = null, hover = null;
  const ease = (t) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
  function apply(time = 0) {
    for (const b of branches) {
      const k = Math.max(0, Math.min(1, (growth - b.t0) / (b.t1 - b.t0)));
      const segs = Math.round(k * b.TS); b.mesh.geometry.setDrawRange(0, segs * RS * 6); b.mesh.visible = segs > 0;
    }
    for (const h of leaves) {
      const { t, sc, phase, spin } = h.userData; const k = ease((growth - t) / 0.12);
      const s = k <= 0 ? 0.0001 : 0.15 + 0.85 * k;                            // a leaf unfolds from a small bud, never from nothing
      const lift = hover === h ? 1.14 : 1;
      h.scale.setScalar(s * lift);
      h.visible = k > 0;
      h.rotation.z = opts.still ? 0 : Math.sin(time * 0.0011 + phase) * 0.05 * k;   // ambient: a breath of wind
    }
    { const { p, seed, m, N } = motes, tt = opts.still ? 0 : time * 0.00006;
      for (let i = 0; i < N; i++) { const [a, r, o] = seed[i], f = (o + tt) % 1;
        p[i * 3] = Math.cos(a + f * 2) * r; p[i * 3 + 1] = 3 + f * 5.2; p[i * 3 + 2] = Math.sin(a + f * 2) * r * 0.7; }
      motes.g.attributes.position.needsUpdate = true; m.opacity = 0.55 * Math.max(0, Math.min(1, (growth - 0.8) / 0.2)); }
    world.rotation.y = -0.35 + turn;
    ptrL[0] += (ptr[0] - ptrL[0]) * 0.08; ptrL[1] += (ptr[1] - ptrL[1]) * 0.08;
    cam.position.set(CAM.x + ptrL[0] * 0.9, CAM.y - ptrL[1] * 0.5, CAM.z); cam.lookAt(LOOK);
  }
  function labels() {
    if (!opts.onLabels) return;
    const out = {}; const v = new THREE.Vector3(); const w = W(), h = H();
    for (const ch of data.chapters) {
      const b = chapters[ch.id]; const k = Math.max(0, Math.min(1, (growth - b.t0) / (b.t1 - b.t0)));
      b.curve.getPointAt(Math.min(1, ch.labelAt ?? 1), v); v.applyMatrix4(world.matrixWorld).project(cam);
      out[ch.id] = { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, on: k > 0.85 };
    }
    opts.onLabels(out);
  }
  function render(time) { apply(time || performance.now()); world.updateMatrixWorld(); renderer.render(scene, cam); labels(); }
  function highlight(state) {
    hi = state;
    for (const [s, m] of Object.entries(mats)) m.color.copy(state && state !== s ? base[s].clone().lerp(dim, 0.86) : base[s]);
  }
  const ray = new THREE.Raycaster(), nd = new THREE.Vector2();
  function pick(x, y) {
    nd.set(x / W() * 2 - 1, -(y / H()) * 2 + 1); ray.setFromCamera(nd, cam);
    const hit = ray.intersectObjects(leaves.filter((h) => h.visible).map((h) => h.userData.leaf), false)[0];
    hover = hit ? hit.object.userData.holder : null;
    if (!hover) { // feuilles fines : la plus proche à l'écran, dans un rayon de 22 px (cible confortable au pointeur)
      let best = 22 * 22;
      for (const h of leaves) {
        if (!h.visible) continue;
        const v = h.getWorldPosition(new THREE.Vector3()).project(cam);
        const dx = (v.x + 1) / 2 * W() - x, dy = (1 - v.y) / 2 * H() - y, d = dx * dx + dy * dy;
        if (d < best) { best = d; hover = h; }
      }
    }
    if (!hover) return null;
    const v = hover.getWorldPosition(new THREE.Vector3()).project(cam);
    return { n: hover.userData.n, x: (v.x + 1) / 2 * W(), y: (1 - v.y) / 2 * H() };
  }
  function resize() { renderer.setSize(W(), H()); cam.aspect = W() / H(); cam.updateProjectionMatrix(); }
  function dispose() {
    for (const d of disposables) d.dispose && d.dispose();
    renderer.dispose(); renderer.domElement.remove();
  }
  return { setGrowth: (p) => { growth = p; }, setTurn: (r) => { turn = r; }, setPointer: (x, y) => { ptr = [x, y]; }, highlight, pick, render, resize, dispose, canvas: renderer.domElement };
}
