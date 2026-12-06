/* Arbor · « De la graine à l'arbre de savoir » en Three.js (repris du prototype, prototypes/arbor-site).
   Matériaux mats, aucune sphère, une lumière sève. Rendu seulement à la demande : le défilement pilote chaque image.
   mountSeed(THREE, { container }) → { canvas, setK(k), resize(), render(), dispose() } */
export function mountSeed(THREE, opts) {
  const { container } = opts;
  const W = () => container.clientWidth, H = () => container.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(W(), H()); renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, W() / H(), 0.1, 60);
  scene.add(new THREE.HemisphereLight(0xdff5ea, 0x1a140f, 1.15));
  const key = new THREE.DirectionalLight(0xfff4e6, 1.7); key.position.set(3, 6, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0x7fe3c8, 2.8); rim.position.set(-3.5, 3, -4); scene.add(rim);
  const mat = (c, r = 0.88) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0 });
  const geos = [], mats = [];
  const track = (o) => { o.traverse((m) => { if (m.geometry) geos.push(m.geometry); if (m.material) mats.push(m.material); }); return o; };

  // wood slice (the brand's cernes) : top face with rings drawn in a canvas texture, bark side
  const ringTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
    const rad = g.createRadialGradient(256, 256, 10, 256, 256, 256); rad.addColorStop(0, '#E6CFA6'); rad.addColorStop(1, '#D4B585');
    g.fillStyle = rad; g.fillRect(0, 0, 512, 512); g.strokeStyle = 'rgba(122,82,44,.45)';
    for (let r = 14; r < 250; r += 13 + (r % 7)) { g.lineWidth = 1.2 + (r % 3) * 0.5; g.beginPath();
      for (let t = 0; t <= 64; t++) { const a = t / 64 * Math.PI * 2, rr = r + Math.sin(a * 3 + r) * 2.2; g[t ? 'lineTo' : 'moveTo'](256 + Math.cos(a) * rr, 256 + Math.sin(a) * rr); } g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const slice = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.05, 0.46, 72),
    [mat(0x4a3324, 0.95), new THREE.MeshStandardMaterial({ map: ringTex, roughness: 0.9 }), mat(0x3a2a1e)]);
  slice.position.y = -0.23; scene.add(track(slice));

  // seed : two lathe halves that part
  const prof = []; for (let i = 0; i <= 18; i++) { const t = i / 18; prof.push(new THREE.Vector2(Math.max(0.001, Math.sin(Math.PI * t) * 0.34 * (1 - 0.4 * t)), t - 0.5)); }
  const hA = new THREE.Mesh(new THREE.LatheGeometry(prof, 28, 0, Math.PI), mat(0x9a7652));
  const hB = new THREE.Mesh(new THREE.LatheGeometry(prof, 28, Math.PI, Math.PI), mat(0x84633f));
  const seed = new THREE.Group(); seed.add(hA, hB); seed.rotation.z = 1.15; seed.position.set(0.05, 0.22, 0); scene.add(track(seed));

  // stem : a tube revealed by draw range
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.15, 0), new THREE.Vector3(0.1, 0.8, 0.02), new THREE.Vector3(-0.12, 1.6, 0.06), new THREE.Vector3(0.06, 2.45, 0)]);
  const sg = new THREE.TubeGeometry(curve, 90, 0.06, 12, false), stem = new THREE.Mesh(sg, mat(0x3f8f5f)); scene.add(track(stem));
  const total = sg.index.count;

  // leaves : curved shape, veins as lines on the surface, notions as flat discs at the vein tips
  const lift = (x, y) => -x * x * 0.7 - y * y * 0.1 + 0.006;
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(0.38, 0.18, 0.6, 0.6, 0, 1.15); sh.bezierCurveTo(-0.6, 0.6, -0.38, 0.18, 0, 0);
  const lg = new THREE.ShapeGeometry(sh, 28), pa = lg.attributes.position;
  for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i); pa.setZ(i, lift(x, y) - 0.006); }
  lg.computeVertexNormals();
  const halfW = (y) => 0.4 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, y / 1.15))), 0.8);
  const veinPts = [];
  const seg = (x1, y1, x2, y2, n = 6) => { for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n;
    const p = (t) => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]; const [ax, ay] = p(a), [bx, by] = p(b);
    veinPts.push(ax, ay, lift(ax, ay), bx, by, lift(bx, by)); } };
  seg(0, 0.02, 0, 1.08, 10);
  const tips = [];
  [0.26, 0.46, 0.66, 0.84].forEach((y) => [-1, 1].forEach((s) => { const ty = Math.min(1.05, y + 0.16), tx = s * halfW(ty) * 0.78; seg(0, y, tx, ty, 5); tips.push([tx, ty]); }));
  const vg = new THREE.BufferGeometry(); vg.setAttribute('position', new THREE.Float32BufferAttribute(veinPts, 3));
  const veinCount = veinPts.length / 3;
  const STATE_COL = [0x4CD787, 0xE0A43A, 0xCFE3D8]; // maîtrisée, fragile, à découvrir
  const disc = new THREE.CircleGeometry(0.045, 20);
  const leaves = [0x2BC795, 0x1E7A57].map((c, i) => {
    const g = new THREE.Group(), body = new THREE.Group();
    const m = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ color: c, roughness: 0.82, side: THREE.DoubleSide }));
    const vm = new THREE.LineBasicMaterial({ color: 0xB8FFDD, transparent: true, opacity: 0 });
    const veins = new THREE.LineSegments(vg, vm);
    const dots = tips.map(([x, y], j) => { const d = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ color: STATE_COL[(j + i) % 3], side: THREE.DoubleSide }));
      d.position.set(x, y, lift(x, y) + 0.004); d.scale.setScalar(0.001); body.add(d); return d; });
    body.add(m, veins); body.rotation.z = i ? 0.95 : -0.95; body.rotation.y = i ? 0.5 : -0.5;
    g.add(body); scene.add(track(g));
    return { g, vm, veins, dots };
  });

  const cl = (v) => Math.max(0, Math.min(1, v)), ease = (t) => 1 - Math.pow(1 - t, 3);
  let K = 0;
  function frameCam() {
    // the camera rises with the plant and turns a little : the seed is seen up close, the leaves from a step back
    const g = ease(cl(K / 0.7)), a = -0.35 + K * 0.5, d = 6.4 + g * 3.6 + (W() / H() < 1 ? 2.5 : 0), look = 0.35 + g * 1.55;
    cam.position.set(Math.sin(a) * d, look + 1 + g * 0.3, Math.cos(a) * d); cam.lookAt(0, look, 0);
  }
  function setK(k) {
    K = cl(k);
    const o = ease(cl(K / 0.3)); hA.position.x = -o * 0.14; hB.position.x = o * 0.14; hA.rotation.y = -o * 0.5; hB.rotation.y = o * 0.5;
    const s = ease(cl((K - 0.12) / 0.4)); stem.visible = s > 0; sg.setDrawRange(0, Math.max(0, Math.floor(total * s / 3) * 3));
    const tip = curve.getPoint(Math.max(0.02, s)), l = ease(cl((K - 0.4) / 0.3));
    const v = cl((K - 0.7) / 0.22);
    leaves.forEach((lf, i) => { lf.g.position.copy(tip); lf.g.scale.setScalar(Math.max(0.001, l * 1.55));
      lf.vm.opacity = v; lf.veins.geometry.setDrawRange(0, Math.floor(veinCount * v / 2) * 2);
      lf.dots.forEach((d, j) => d.scale.setScalar(Math.max(0.001, ease(cl((K - 0.8 - j * 0.012 - i * 0.02) / 0.1))))); });
    frameCam(); render();
  }
  function render() { renderer.render(scene, cam); }
  function resize() { renderer.setSize(W(), H()); cam.aspect = W() / H(); cam.updateProjectionMatrix(); frameCam(); render(); }
  function dispose() { geos.forEach((g) => g.dispose()); mats.forEach((m) => (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose())); vg.dispose(); disc.dispose(); ringTex.dispose(); renderer.dispose(); renderer.domElement.remove(); }
  setK(0);
  return { canvas: renderer.domElement, setK, resize, render, dispose };
}
