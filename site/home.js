/* Arbor · accueil du site (v3) : l'arbre du hero pousse une fois puis se manipule, la graine suit le défilement,
   une carte se retourne et se glisse, le bento et les états répondent au pointeur et au clic.
   Sans dépendance : défilement lu à chaque image demandée (requestAnimationFrame), Three.js chargé seulement à
   l'approche de la section, après un test WebGL. Sans WebGL : dessin fixe. Mouvement réduit : tout est déjà grand. */
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = (t) => 1 - Math.pow(1 - t, 3);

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
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const webgl = () => { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); };

/* 1. Hero v3 : la lumière suit le pointeur (Grok), l'invite ouvre l'app sur ce sujet (Zaro), boutons aimantés */
(function heroV3() {
  const hero = document.querySelector('.v3-hero'); if (!hero) return;
  if (fine && !reduce) {
    let q = false, mx = 70, my = 30;
    hero.addEventListener('pointermove', (e) => { const r = hero.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width * 100; my = (e.clientY - r.top) / r.height * 100;
      if (!q) { q = true; requestAnimationFrame(() => { q = false; hero.style.setProperty('--mx', `${mx}%`); hero.style.setProperty('--my', `${my}%`); }); } });
    document.querySelectorAll('[data-magnet]').forEach((b) => {
      b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${((e.clientX - r.left) / r.width - 0.5) * 10}px, ${((e.clientY - r.top) / r.height - 0.5) * 8}px)`; });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; });
    });
  }
  const form = document.getElementById('v3Ask'), input = document.getElementById('v3Q');
  if (!form) return;
  const go = (v) => { const base = form.dataset.app || '../index.html#/'; location.href = v ? `${base}explorer/${encodeURIComponent(v)}` : base; };
    // une suggestion s'écrit dans l'invite (une fois, au clic), puis l'invite attend que tu valides
  let typing = 0, wanted = '';
  form.addEventListener('submit', (e) => { e.preventDefault(); if (wanted) { typing++; input.value = wanted; wanted = ''; } go(input.value.trim()); });
  input.addEventListener('input', () => { typing++; wanted = ''; });
  document.querySelectorAll('.v3-chips [data-q]').forEach((c) => c.addEventListener('click', () => {
    const t = c.dataset.q, id = ++typing; wanted = t; input.focus();
    if (reduce) { input.value = t; return; }
    let i = 0; input.value = '';
    const step = () => { if (id !== typing) return; input.value = t.slice(0, ++i); if (i < t.length) setTimeout(step, 18); else wanted = ''; };
    step();
  }));
})();

/* 2. Ton arbre de savoir dans le hero (exemple illustratif) : il pousse une fois, puis on le fait tourner à la main
   (Spline), avec un élan qui s'amortit ; survol = nom et état de la notion ; pastilles = un état mis en avant. */
(function heroTree() {
  const box = document.querySelector('.v3-tree'); if (!box) return;
  const sec = box.closest('section'), tip = box.querySelector('.t3-tip'), keys = [...sec.querySelectorAll('.t3-k')];
  const STATE = { m: 'maîtrisée', f: 'fragile, elle revient bientôt', d: 'à découvrir' };
  let tree = null, sel = null, queued = false, turn = 0, vel = 0, drag = null, coasting = false;
  const draw = () => { queued = false; if (tree) { tree.setTurn(turn); tree.render(0); } };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  const setHi = (s) => { if (tree) { tree.highlight(s); ask(); } };
  keys.forEach((k) => {
    k.addEventListener('click', () => { sel = sel === k.dataset.s ? null : k.dataset.s; keys.forEach((o) => o.setAttribute('aria-pressed', String(o.dataset.s === sel))); setHi(sel); });
    if (fine) { k.addEventListener('pointerenter', () => setHi(k.dataset.s)); k.addEventListener('pointerleave', () => setHi(sel)); }
  });
  const local = (e) => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const showTip = (x, y) => {
    const h = tree.pick(x, y);
    if (h) { tip.querySelector('b').textContent = h.n.name; tip.querySelector('span').textContent = `${h.n.chName} · ${STATE[h.n.s]}`;
      const tx = Math.max(-12, Math.min(h.x, box.clientWidth - tip.offsetWidth - 24)); tip.style.transform = `translate(${tx}px, ${Math.max(70, h.y)}px)`; tip.classList.add('on'); }
    else tip.classList.remove('on');
  };
  const coast = () => { // élan : décroît puis s'arrête (pas de boucle permanente)
    if (drag || Math.abs(vel) < 0.0004) { coasting = false; return; }
    coasting = true; turn += vel; vel *= 0.93; tree.setTurn(turn); tree.render(0); requestAnimationFrame(coast);
  };
  box.addEventListener('pointerdown', (e) => {
    if (!tree) return; drag = { x: e.clientX, t: turn, lx: e.clientX, lt: performance.now() }; vel = 0;
    box.setPointerCapture(e.pointerId); box.classList.add('drag', 'used');
  });
  box.addEventListener('pointermove', (e) => {
    if (!tree) return;
    if (drag) { const dx = e.clientX - drag.x; turn = drag.t + (reduce ? 0 : dx * 0.008); const now = performance.now(); vel = (e.clientX - drag.lx) * 0.008 / Math.max(1, (now - drag.lt) / 16); drag.lx = e.clientX; drag.lt = now; tip.classList.remove('on'); ask(); return; }
    const [x, y] = local(e); if (fine && !reduce) tree.setPointer(x / box.clientWidth * 2 - 1, y / box.clientHeight * 2 - 1); showTip(x, y); ask();
  });
  const end = (e) => { if (!drag) return; const moved = Math.abs(e.clientX - drag.x) > 4; drag = null; box.classList.remove('drag');
    if (!moved) { const [x, y] = local(e); showTip(x, y); ask(); } else if (!reduce && !coasting) requestAnimationFrame(coast); };
  box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
  box.addEventListener('pointerleave', () => { if (!tree || drag) return; tree.setPointer(0, 0); tree.pick(-1e4, -1e4); tip.classList.remove('on'); ask(); });
  box.addEventListener('keydown', (e) => { if (!tree) return; if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { turn += e.key === 'ArrowLeft' ? -0.25 : 0.25; box.classList.add('used'); ask(); e.preventDefault(); } });
  const start = async () => {
    if (!webgl()) return;
    let THREE, mod;
    try { [THREE, mod] = await Promise.all([import('../js/vendor/three.module.min.js'), import('../js/tree3d.js')]); } catch (e) { return; }
    try { tree = mod.mountTree(THREE, { container: box, data: TREE_DATA, still: true }); } catch (e) { tree = null; return; }
    box.prepend(tree.canvas); box.classList.add('gl'); box.tabIndex = 0; box.setAttribute('aria-roledescription', 'objet 3D à faire tourner avec les flèches');
    tree.highlight(sel);
    new ResizeObserver(() => { if (tree) { tree.resize(); ask(); } }).observe(box);
    if (reduce) { tree.setGrowth(1); box.dataset.grown = '1'; ask(); return; }
    const t0 = performance.now(), D = 2200; // Éclore : l'arbre pousse une fois, en tournant d'un quart
    const grow = (t) => { const p = Math.min(1, (t - t0) / D), k = 1 - Math.pow(1 - p, 3); tree.setGrowth(0.04 + 0.96 * k); if (!drag) turn = -0.9 + 0.9 * k; tree.setTurn(turn); tree.render(0);
      if (p < 1) requestAnimationFrame(grow); else box.dataset.grown = '1'; };
    requestAnimationFrame(grow);
  };
  const go = () => (window.requestIdleCallback ? requestIdleCallback(start, { timeout: 900 }) : setTimeout(start, 200));
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
})();

/* 3. Essai : retourner la carte puis la glisser (Quizlet, CapWords). Ressort à l'arrêt, sortie du côté choisi. */
(function deck() {
  const root = document.getElementById('v3Deck'); if (!root) return;
  const cards = [...root.querySelectorAll('.v3-card')], done = root.querySelector('.v3-done'), acts = root.querySelector('.v3-acts');
  let i = 0, score = [0, 0];
  const lay = () => cards.forEach((c, j) => { const k = j - i; c.style.setProperty('--k', String(Math.max(0, k))); c.classList.toggle('top', k === 0); c.classList.toggle('gone', k < 0); c.tabIndex = k === 0 ? 0 : -1; c.setAttribute('aria-hidden', String(k !== 0)); });
  const top = () => cards[i];
  const flip = () => { const c = top(); if (c) c.classList.toggle('open'); };
  const grade = (g) => {
    const c = top(); if (!c) return; score[g]++;
    c.classList.add(g ? 'to-yes' : 'to-no'); c.style.setProperty('--o', '1');
    c.style.transform = reduce ? '' : `translate3d(${g ? 140 : -140}%, -6%, 0) rotate(${g ? 14 : -14}deg)`;
    c.style.opacity = '0';
    setTimeout(() => { c.style.transform = ''; c.style.opacity = ''; c.classList.remove('to-yes', 'to-no', 'open'); c.style.removeProperty('--o'); i++; lay();
      if (i >= cards.length) { acts.hidden = true; done.hidden = false; done.querySelector('b').textContent = `${score[1]} sue${score[1] > 1 ? 's' : ''}, ${score[0]} à revoir`; done.querySelector('.v3-again').focus(); }
      else top().focus({ preventScroll: true }); }, reduce ? 0 : 320);
  };
  cards.forEach((c) => {
    c.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); } else if (e.key === 'ArrowRight') grade(1); else if (e.key === 'ArrowLeft') grade(0); });
    let d = null;
    c.addEventListener('pointerdown', (e) => { if (c !== top()) return; d = { x: e.clientX, y: e.clientY, m: false }; c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', (e) => {
      if (!d) return; const dx = e.clientX - d.x, dy = (e.clientY - d.y) * 0.3; if (Math.abs(dx) > 6) d.m = true; if (!d.m) return;
      c.classList.add('drag'); const o = Math.min(1, Math.abs(dx) / 120);
      c.classList.toggle('to-yes', dx > 0); c.classList.toggle('to-no', dx < 0); c.style.setProperty('--o', o.toFixed(2)); c.dataset.lab = dx > 0 ? 'Je savais' : 'À revoir';
      c.style.transform = reduce ? '' : `translate3d(${dx}px, ${dy}px, 0) rotate(${dx * 0.06}deg)`;
    });
    const up = (e) => { if (!d) return; const dx = e.clientX - d.x, moved = d.m; d = null; c.classList.remove('drag');
      if (!moved) { flip(); return; }
      if (Math.abs(dx) > 110) grade(dx > 0 ? 1 : 0);
      else { c.style.transform = ''; c.classList.remove('to-yes', 'to-no'); c.style.removeProperty('--o'); } };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  });
  root.querySelector('.v3-flip').addEventListener('click', flip);
  root.querySelectorAll('[data-g]').forEach((b) => b.addEventListener('click', () => grade(Number(b.dataset.g))));
  root.querySelector('.v3-again').addEventListener('click', () => { i = 0; score = [0, 0]; done.hidden = true; acts.hidden = false; lay(); top().focus(); });
  lay();
})();

/* 4. Bento de verre (Phantom) : la carte s'incline et ses objets flottent en profondeur, selon le pointeur */
(function bento() {
  if (!fine || reduce) return;
  document.querySelectorAll('.v3-tile').forEach((t) => {
    const fl = [...t.querySelectorAll('.fl')];
    t.addEventListener('pointerenter', () => t.classList.add('live'));
    t.addEventListener('pointermove', (e) => { const r = t.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      t.style.setProperty('--ry', `${x * 6}deg`); t.style.setProperty('--rx', `${-y * 6}deg`);
      fl.forEach((f) => { const d = Number(f.dataset.d || 20); f.style.setProperty('--tx', `${x * d}px`); f.style.setProperty('--ty', `${y * d}px`); }); });
    t.addEventListener('pointerleave', () => { t.classList.remove('live'); ['--rx', '--ry'].forEach((v) => t.style.removeProperty(v)); fl.forEach((f) => { f.style.removeProperty('--tx'); f.style.removeProperty('--ty'); }); });
  });
})();

/* 5. États : des cartes qui se retournent (sweetgreen, Framer) */
document.querySelectorAll('.v3-fc').forEach((b) => b.addEventListener('click', () => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'))));
