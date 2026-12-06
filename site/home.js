/* Arbor · accueil du site (directions v2) : la pousse du hero grandit une fois, puis la graine suit le défilement.
   Sans dépendance : défilement lu à chaque image demandée (requestAnimationFrame), Three.js chargé seulement à
   l'approche de la section, après un test WebGL. Sans WebGL : dessin fixe. Mouvement réduit : tout est déjà grand. */
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = (t) => 1 - Math.pow(1 - t, 3);

/* 1. Hero : sprite 4 × 4 images, de la tranche nue à la pousse */
(function hero() {
  const spr = document.getElementById('hSprite'); if (!spr) return;
  const frame = (p) => { const f = Math.min(15, Math.round(p * 15)); spr.style.backgroundPosition = `${(f % 4) * 100 / 3}% ${Math.floor(f / 4) * 100 / 3}%`; };
  if (reduce) { frame(1); return; }
  frame(0);
  const grow = () => { const t0 = performance.now() + 250, D = 1300;
    const tick = (t) => { const p = Math.max(0, Math.min(1, (t - t0) / D)); frame(ease(p)); if (p < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick); };
  const im = new Image(); im.src = 'img/hero_sprite.webp';
  (im.decode ? im.decode() : Promise.resolve()).then(grow, grow);
})();

/* 2. La graine */
(function seedSection() {
  const sec = document.getElementById('graine'); if (!sec) return;
  const box = sec.querySelector('.h2-gl'), steps = [...sec.querySelectorAll('.h2-step')], segs = [...sec.querySelectorAll('.h2-prog i')];
  const caps = sec.querySelector('.h2-caps');
  let seed = null, cur = 0, queued = false;
  const progress = () => { const r = sec.getBoundingClientRect(), span = sec.offsetHeight - innerHeight; return span > 0 ? Math.max(0, Math.min(1, -r.top / span)) : 0; };
  const show = (p) => {
    const i = p < 0.4 ? 0 : p < 0.7 ? 1 : 2;
    if (i !== cur) { cur = i; steps.forEach((s, j) => s.classList.toggle('on', j === i)); }
    segs.forEach((g, j) => { const a = [0, 0.4, 0.7][j], b = [0.4, 0.7, 1][j]; g.style.transform = `scaleX(${Math.max(0, Math.min(1, (p - a) / (b - a)))})`; });
    caps.classList.toggle('on', p >= 0.55);
  };
  const apply = () => { queued = false; const p = progress(); show(p); if (seed) seed.setK(reduce ? 1 : p); };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(apply); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  apply();
  const start = async () => {
    const probe = document.createElement('canvas');
    if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) return;
    let THREE, mod;
    try { [THREE, mod] = await Promise.all([import('./vendor/three.module.min.js'), import('./seed3d.js')]); } catch (e) { return; }
    try { seed = mod.mountSeed(THREE, { container: box }); } catch (e) { seed = null; return; }
    box.prepend(seed.canvas); box.classList.add('gl'); apply();
    new ResizeObserver(() => { if (seed) { seed.resize(); seed.setK(reduce ? 1 : progress()); } }).observe(box);
  };
  let started = false;
  new IntersectionObserver(([e]) => { if (e.isIntersecting && !started) { started = true; start(); } }, { rootMargin: '600px 0px' }).observe(sec);
})();
