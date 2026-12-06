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
  // interactif, sans boucle : la tranche s'incline vers le pointeur ; la survoler refait pousser la pousse
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const hero = spr.closest('section'); let last = 0;
    hero.addEventListener('pointermove', (e) => { const r = hero.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      spr.style.transform = `perspective(1200px) rotateY(${x * 8}deg) rotateX(${-y * 6}deg) translate3d(${x * 14}px, ${y * 10}px, 0)`; });
    hero.addEventListener('pointerleave', () => { spr.style.transform = ''; });
    spr.addEventListener('pointerenter', () => { if (performance.now() - last > 2500) { last = performance.now(); grow(); } });
  }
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
    try { [THREE, mod] = await Promise.all([import('../js/vendor/three.module.min.js'), import('../js/seed3d.js')]); } catch (e) { return; }
    try { seed = mod.mountSeed(THREE, { container: box }); } catch (e) { seed = null; return; }
    box.prepend(seed.canvas); box.classList.add('gl'); apply();
    new ResizeObserver(() => { if (seed) { seed.resize(); seed.setK(reduce ? 1 : progress()); } }).observe(box);
  };
  let started = false;
  new IntersectionObserver(([e]) => { if (e.isIntersecting && !started) { started = true; start(); } }, { rootMargin: '600px 0px' }).observe(sec);
})();

/* 3. Ton arbre de savoir (exemple illustratif, dit sur la page) : la croissance suit le défilement, le pointeur fait
   tourner l'arbre et nomme la notion survolée, les pastilles mettent un état en avant. Rendu à la demande seulement. */
const TREE_DATA = {
  chapters: [
    { id: 'cellule', name: 'La cellule', r0: 0.17, r1: 0.05, t0: 0.2, t1: 0.55,
      path: [[-0.05, 2.3, 0], [-0.9, 2.85, 0.15], [-1.9, 3.3, 0.3], [-2.8, 3.95, 0.35]],
      twigs: [{ from: 0.45, path: [[-1.75, 4.0, 0.7], [-1.9, 4.7, 0.9]] }, { from: 0.75, path: [[-2.5, 3.5, -0.45], [-3.1, 3.7, -0.9]] }],
      notions: [['La membrane', 'm'], ['Le noyau', 'm'], ['La mitochondrie', 'm'], ['Le cytoplasme', 'm'], ['La mitose', 'f'], ['La méiose', 'd'], ['Les organites', 'm']] },
    { id: 'ecologie', name: 'Écologie', r0: 0.16, r1: 0.045, t0: 0.28, t1: 0.62,
      path: [[0.0, 3.3, 0], [0.9, 3.8, -0.1], [1.9, 4.3, -0.25], [2.85, 4.95, -0.3]],
      twigs: [{ from: 0.4, path: [[1.5, 4.9, 0.3], [1.55, 5.6, 0.5]] }, { from: 0.72, path: [[2.5, 4.45, 0.55], [3.05, 4.5, 1.0]] }],
      notions: [['Les écosystèmes', 'm'], ['Les chaînes alimentaires', 'f'], ['La biodiversité', 'd'], ['La photosynthèse', 'm'], ['Le cycle du carbone', 'f'], ['Les niches', 'd'], ['Les populations', 'm']] },
    { id: 'genetique', name: 'Génétique', r0: 0.13, r1: 0.04, t0: 0.34, t1: 0.66,
      path: [[0.1, 4.9, 0], [0.45, 5.65, 0.1], [0.35, 6.4, 0.2], [0.6, 7.15, 0.15]],
      twigs: [{ from: 0.35, path: [[-0.5, 6.1, 0.1], [-0.95, 6.6, 0.2]] }, { from: 0.6, path: [[1.1, 6.6, -0.2], [1.45, 7.0, -0.35]] }],
      notions: [['L’ADN', 'f'], ['Les gènes', 'm'], ['L’hérédité', 'd'], ['Les allèles', 'm'], ['Les mutations', 'f'], ['La transcription', 'd']] },
  ],
};
(function treeSection() {
  const box = document.querySelector('.h2-tree .t3'); if (!box) return;
  const sec = box.closest('section'), tip = box.querySelector('.t3-tip'), keys = [...sec.querySelectorAll('.t3-k')];
  const STATE = { m: 'maîtrisée', f: 'fragile, elle revient bientôt', d: 'à découvrir' };
  let tree = null, sel = null, queued = false, growth = reduce ? 1 : 0.05;
  const draw = () => { queued = false; if (tree) tree.render(0); };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  const progress = () => { const r = sec.getBoundingClientRect(), vh = innerHeight; return Math.max(0, Math.min(1, (vh - r.top) / (vh * 0.9))); };
  const onScroll = () => { if (!tree || reduce) return; const p = progress(); growth = Math.max(growth, 0.05 + p * 0.95); tree.setGrowth(growth); tree.setTurn((p - 0.5) * 0.44); ask(); };
  const setHi = (s) => { if (tree) { tree.highlight(s); ask(); } };
  keys.forEach((k) => {
    k.addEventListener('click', () => { sel = sel === k.dataset.s ? null : k.dataset.s; keys.forEach((o) => o.setAttribute('aria-pressed', String(o.dataset.s === sel))); setHi(sel); });
    k.addEventListener('pointerenter', () => setHi(k.dataset.s));
    k.addEventListener('pointerleave', () => setHi(sel));
  });
  const local = (e) => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const showTip = (e) => {
    if (!tree) return;
    const [x, y] = local(e), h = tree.pick(x, y);
    if (!reduce && e.pointerType === 'mouse') tree.setPointer(x / box.clientWidth * 2 - 1, y / box.clientHeight * 2 - 1);
    if (h) { tip.querySelector('b').textContent = h.n.name; tip.querySelector('span').textContent = `${h.n.chName} · ${STATE[h.n.s]}`;
      tip.style.transform = `translate(${h.x}px, ${h.y}px)`; tip.classList.add('on'); } else tip.classList.remove('on');
    ask();
  };
  box.addEventListener('pointermove', showTip);
  box.addEventListener('pointerdown', showTip);
  box.addEventListener('pointerleave', () => { if (!tree) return; tree.setPointer(0, 0); tree.pick(-1e4, -1e4); tip.classList.remove('on'); ask(); });
  const start = async () => {
    const probe = document.createElement('canvas');
    if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) return;
    let THREE, mod;
    try { [THREE, mod] = await Promise.all([import('../js/vendor/three.module.min.js'), import('../js/tree3d.js')]); } catch (e) { return; }
    try { tree = mod.mountTree(THREE, { container: box, data: TREE_DATA, still: true }); } catch (e) { tree = null; return; }
    box.prepend(tree.canvas); box.classList.add('gl');
    tree.setGrowth(growth); tree.highlight(sel); onScroll(); ask();
    addEventListener('scroll', onScroll, { passive: true });
    new ResizeObserver(() => { if (tree) { tree.resize(); ask(); } }).observe(box);
  };
  let started = false;
  new IntersectionObserver(([e]) => { if (e.isIntersecting && !started) { started = true; start(); } }, { rootMargin: '500px 0px' }).observe(box);
})();
