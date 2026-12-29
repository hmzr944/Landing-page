/* Arbor 4 · rendus 3D avec three.js (skills cloudai-x/threejs-skills : fundamentals, materials, shaders, animation,
   interaction, performance).
   Deux scènes, une seule technique, peu coûteuse :
   - « trio » : les trois feuilles translucides de l'introduction (mousse, menthe, pêche), qui respirent et suivent le
     doigt ou la souris ;
   - « canopee » : des feuilles qui flottent derrière la carte du jour, avec du pollen qui monte.
   Chaque feuille est une forme plate (ShapeGeometry) peinte par un petit shader : dégradé le long de la feuille, base
   qui s'efface, bord adouci, nervure claire. Aucune texture, une dizaine d'appels de dessin au plus.
   Performance : densité de pixels limitée à 2, rendu en pause hors de l'écran ou onglet caché, une seule image fixe
   si le mouvement réduit est demandé. Sans WebGL ou sans réseau (three.js vient de jsDelivr), l'image de repli
   déjà présente dans la page reste affichée : rien ne casse. */
(function () {
  const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
  let threeP = null;
  const charger = () => (threeP = threeP || import(THREE_URL).catch((e) => { threeP = null; throw e; }));
  const reduit = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const webgl = () => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } };

  const VERT = `varying vec2 vUv; varying vec2 vP;
    void main() { vUv = uv; vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  // dégradé de la base vers la pointe, base effacée, bord doux, nervure centrale claire
  const FRAG = `uniform vec3 uA; uniform vec3 uB; uniform float uAlpha; uniform float uTime; uniform float uFade;
    varying vec2 vUv; varying vec2 vP;
    void main() {
      float t = clamp(vP.y, 0.0, 1.0);
      float hw = 0.36 * pow(sin(3.14159 * t), 0.85) + 1e-3;
      float e = abs(vP.x) / hw;
      vec3 c = mix(uA, uB, smoothstep(0.0, 1.0, t + 0.12 * sin(uTime * 0.6 + vP.x * 3.0)));
      c += 0.10 * (1.0 - smoothstep(0.0, 0.06, abs(vP.x))) * smoothstep(0.1, 0.9, t);
      c = mix(c, vec3(1.0), 0.18 * smoothstep(0.55, 1.0, e));
      float a = uAlpha * (1.0 - smoothstep(0.82, 1.0, e)) * mix(1.0, smoothstep(0.0, 0.55, t), uFade);
      gl_FragColor = vec4(c, a);
    }`;
  const POLLEN_VERT = `uniform float uTime; uniform float uSize; attribute float aSeed; varying float vA;
    void main() {
      vec3 p = position;
      p.y = mod(p.y + uTime * (0.06 + aSeed * 0.08) + 2.0, 4.0) - 2.0;
      p.x += 0.12 * sin(uTime * 0.5 + aSeed * 12.0);
      vA = 0.35 + 0.5 * aSeed;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = uSize * (0.6 + aSeed) / -mv.z;
      gl_Position = projectionMatrix * mv;
    }`;
  const POLLEN_FRAG = `uniform vec3 uC; varying float vA;
    void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uC, vA * (1.0 - smoothstep(0.15, 0.5, d))); }`;

  // Palette Nature (les mêmes teintes que les visuels de l'introduction)
  const C = { mousse: ['#2E9E68', '#4CC48C'], menthe: ['#BFEBD8', '#8ED9B6'], peche: ['#DDF1E4', '#FFD9B8'], sauge: ['#9FD3B4', '#E6F4EA'], ambre: ['#E9D3A2', '#FFE2BE'] };

  function feuille(T, geo, [a, b], { alpha = 0.85, fade = 1 } = {}) {
    const m = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: T.DoubleSide,
      uniforms: { uA: { value: new T.Color(a) }, uB: { value: new T.Color(b) }, uAlpha: { value: alpha }, uTime: { value: 0 }, uFade: { value: fade } } });
    return new T.Mesh(geo, m);
  }
  function formeFeuille(T) {
    const s = new T.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(0.5, 0.22, 0.46, 0.78, 0, 1);
    s.bezierCurveTo(-0.46, 0.78, -0.5, 0.22, 0, 0);
    return new T.ShapeGeometry(s, 32);
  }

  function construire(T, kind) {
    const scene = new T.Scene(), geo = formeFeuille(T), leaves = [];
    const add = (cols, o) => { const m = feuille(T, geo, cols, o); m.position.set(o.x, o.y, o.z || 0); m.rotation.z = o.r; m.scale.setScalar(o.s); m.userData = { ...o, phase: Math.random() * 6.28 }; scene.add(m); leaves.push(m); return m; };
    if (kind === 'trio') {
      add(C.menthe, { x: -0.18, y: -0.62, z: -0.2, r: 0.5, s: 0.95, alpha: 0.7 });
      add(C.peche, { x: 0.12, y: -0.72, z: -0.1, r: -0.55, s: 1.45, alpha: 0.78 });
      add(C.mousse, { x: 0.05, y: -0.78, z: 0.1, r: 1.2, s: 0.98, alpha: 0.9 });
    } else {
      const pos = [[1.3, -0.4, 0.5, 1.2], [1.9, 0.2, -0.3, 0.9], [0.9, 0.5, -0.9, 0.7], [2.3, -0.7, 0.9, 1.1], [1.55, 0.9, -1.6, 0.6], [0.45, -0.8, 0.2, 0.55], [2.6, 0.6, -0.7, 0.75]];
      const pal = [C.mousse, C.menthe, C.peche, C.sauge, C.ambre, C.menthe, C.sauge];
      pos.forEach(([x, y, r, s], i) => add(pal[i], { x, y, z: -i * 0.05, r, s, alpha: i ? 0.7 : 0.88, fade: 0.8 }));
    }
    // pollen (scène large seulement : l'introduction garde un fond uni)
    const n = kind === 'trio' ? 0 : 60, p = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * (kind === 'trio' ? 3.4 : 6) + (kind === 'trio' ? 0 : 1.2); p[i * 3 + 1] = Math.random() * 4 - 2; p[i * 3 + 2] = Math.random() * -1.5; seed[i] = Math.random(); }
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(p, 3)); pg.setAttribute('aSeed', new T.BufferAttribute(seed, 1));
    const pm = new T.ShaderMaterial({ vertexShader: POLLEN_VERT, fragmentShader: POLLEN_FRAG, transparent: true, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uSize: { value: 26 * Math.min(2, window.devicePixelRatio || 1) }, uC: { value: new T.Color(kind === 'trio' ? '#FFE6C4' : '#FFFFFF') } } });
    if (n) scene.add(new T.Points(pg, pm));
    return { scene, leaves, pm, dispose: () => { geo.dispose(); pg.dispose(); pm.dispose(); leaves.forEach((l) => l.material.dispose()); } };
  }

  /* host : l'élément qui reçoit le canevas (position relative ou absolue). Retourne un objet { stop() }. */
  function monter(host, kind = 'canopee') {
    const h = { stop() { this.dead = true; } };
    if (!host || !webgl()) return h;
    charger().then((T) => {
      if (h.dead || !host.isConnected) return;
      const canvas = document.createElement('canvas');
      canvas.className = 's3d'; canvas.setAttribute('aria-hidden', 'true');
      const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      renderer.setClearColor(0x000000, 0);
      const cam = new T.PerspectiveCamera(kind === 'trio' ? 35 : 40, 1, 0.1, 20);
      cam.position.set(0, kind === 'trio' ? 0.1 : 0, kind === 'trio' ? 4.2 : 4.6);
      const w = construire(T, kind), base = { y: kind === 'trio' ? 0.1 : 0 };
      const taille = () => {
        const r = host.getBoundingClientRect(); if (!r.width || !r.height) return;
        renderer.setSize(r.width, r.height, false); cam.aspect = r.width / r.height;
        // la canopée reste ancrée à droite de la carte, quelle que soit sa largeur
        if (kind !== 'trio') {
          // carte étroite (téléphone) : les feuilles débordent en haut à droite, loin du texte
          const etroit = cam.aspect < 1.1;
          cam.position.x = etroit ? 0.35 : Math.max(0, 1.2 - (cam.aspect - 1) * 0.55);
          base.y = etroit ? -0.55 : 0;
          host.style.opacity = etroit ? '.7' : '';
          cam.position.y = base.y;
        }
        cam.updateProjectionMatrix();
      };
      host.appendChild(canvas); taille();
      host.classList.add('s3d-on');
      const ro = 'ResizeObserver' in window ? new ResizeObserver(taille) : null; ro && ro.observe(host);
      // pointeur et inclinaison : la scène suit doucement (amorti)
      const cible = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
      const bouge = (e) => { const r = host.getBoundingClientRect(); cible.x = ((e.clientX - r.left) / r.width - 0.5) * 2; cible.y = ((e.clientY - r.top) / r.height - 0.5) * 2; };
      const incline = (e) => { if (e.gamma == null) return; cible.x = Math.max(-1, Math.min(1, e.gamma / 30)); cible.y = Math.max(-1, Math.min(1, (e.beta - 45) / 30)); };
      window.addEventListener('pointermove', bouge, { passive: true });
      window.addEventListener('deviceorientation', incline, { passive: true });
      let visible = true; const io = 'IntersectionObserver' in window ? new IntersectionObserver(([e]) => { visible = e.isIntersecting; }) : null; io && io.observe(host);
      const clock = new T.Clock(); const entree = performance.now();
      const frame = () => {
        if (h.dead || !host.isConnected) { stop(); return; }
        if (!visible || document.hidden) return;
        const t = clock.getElapsedTime(), k = Math.min(1, (performance.now() - entree) / 1400), ek = 1 - Math.pow(1 - k, 3);
        cur.x += (cible.x - cur.x) * 0.05; cur.y += (cible.y - cur.y) * 0.05;
        w.leaves.forEach((m, i) => {
          const u = m.userData;
          m.material.uniforms.uTime.value = t;
          // respiration : chaque feuille oscille autour de sa base, décalée des autres (chevauchement)
          m.rotation.z = u.r + Math.sin(t * 0.7 + u.phase) * 0.05 + cur.x * 0.06 * (i + 1) / w.leaves.length;
          m.rotation.y = cur.x * 0.25; m.rotation.x = -cur.y * 0.18;
          m.position.y = u.y + Math.sin(t * 0.9 + u.phase) * 0.03 - (1 - ek) * 0.4;
          m.scale.setScalar(u.s * (0.85 + 0.15 * ek));
          m.material.uniforms.uAlpha.value = (u.alpha || 0.85) * ek;
        });
        w.pm.uniforms.uTime.value = t;
        cam.position.y = base.y - cur.y * 0.08;
        renderer.render(w.scene, cam);
      };
      function stop() { renderer.setAnimationLoop(null); ro && ro.disconnect(); io && io.disconnect(); window.removeEventListener('pointermove', bouge); window.removeEventListener('deviceorientation', incline); w.dispose(); renderer.dispose(); canvas.remove(); }
      h.stop = () => { h.dead = true; stop(); };
      if (reduit()) { clock.start(); w.leaves.forEach((m) => { m.material.uniforms.uAlpha.value = m.userData.alpha || 0.85; }); renderer.render(w.scene, cam); }
      else renderer.setAnimationLoop(frame);
    }).catch(() => { /* hors ligne : l'image de repli reste */ });
    return h;
  }

  window.Scene3D = { monter, charger };
})();
