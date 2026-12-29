/* Arbor · accueil du site : l'invite ouvre l'app sur le sujet, l'arbre 3D grandit avec la scène « #savoir » puis se
   manipule, une carte se retourne et se glisse. Le mouvement lié au défilement est dans site-anim.js (GSAP).
   Three.js n'est chargé qu'à l'approche de la scène, après un test WebGL. Sans WebGL : image fixe. */
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Exemple illustratif, dit sur la page. */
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

/* 1. L'invite ouvre l'app sur ce sujet */
(function invite() {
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

/* 2. L'arbre de savoir : sa croissance suit la scène (évènement « arbre » envoyé par site-anim.js), on le tourne à la
   main avec un élan qui s'amortit, survol = nom de la notion, pastille = un état mis en avant et expliqué. */
(function arbre() {
  const box = document.querySelector('.v3-tree'); if (!box) return;
  const sec = box.closest('section'), tip = box.querySelector('.t3-tip'), keys = [...sec.querySelectorAll('.t3-k')];
  const STATE = { m: 'maîtrisée', f: 'fragile, elle revient bientôt', d: 'à découvrir' };
  const dit = sec.querySelector('.t3-dit'), repos = dit.textContent;
  let tree = null, sel = null, auto = null, pousse = 1, queued = false, turn = 0, vel = 0, drag = null, coasting = false;
  const draw = () => { queued = false; if (tree) { tree.setTurn(turn); tree.render(0); } };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  const setHi = (s0) => { const s = s0 || auto; if (tree) { tree.highlight(s); ask(); } };
  keys.forEach((k) => {
    k.addEventListener('click', () => { sel = sel === k.dataset.s ? null : k.dataset.s; keys.forEach((o) => o.setAttribute('aria-pressed', String(o.dataset.s === sel))); dit.textContent = sel ? k.dataset.dit : repos; setHi(sel); });
    if (fine) { k.addEventListener('pointerenter', () => setHi(k.dataset.s)); k.addEventListener('pointerleave', () => setHi(sel)); }
  });
  // la scène dit où en est la pousse (0 à 1) et quel état montrer ; le choix fait à la main garde la priorité
  addEventListener('arbre', (e) => { pousse = e.detail.pousse; auto = e.detail.etat || null; box.dataset.grown = pousse.toFixed(2); if (tree) { tree.setGrowth(pousse); setHi(sel); ask(); } });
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
    try { tree = mod.mountTree(THREE, { container: box, data: TREE_DATA, still: true, preserve: !!window.gardeImage, colors: { m: '#34A874', f: '#D8623A', d: '#B9E0CB' }, feuille: 1.55, dim: '#D5E5DB' }); } catch (e) { tree = null; return; }
    box.prepend(tree.canvas); box.classList.add('gl'); box.tabIndex = 0; box.setAttribute('aria-roledescription', 'objet 3D à faire tourner avec les flèches');
    if (window.arbreScene) { pousse = window.arbreScene.pousse; auto = window.arbreScene.etat || null; }
    tree.setGrowth(pousse); box.dataset.grown = pousse.toFixed(2); setHi(sel);
    new ResizeObserver(() => { if (tree) { tree.resize(); ask(); } }).observe(box);
    ask();
  };
  if (!('IntersectionObserver' in window)) { start(); return; }
  new IntersectionObserver((es, o) => { if (es.some((e) => e.isIntersecting)) { o.disconnect(); start(); } }, { rootMargin: '900px 0px' }).observe(sec);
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
