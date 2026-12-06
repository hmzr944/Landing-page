/* Arbor · « Ton arbre » en 3D, dans Ma connaissance, à la demande (bouton « Vue 3D »).
   Construit à partir des VRAIES données du sujet : le tronc est le sujet, chaque branche un chapitre, chaque feuille une
   notion. Couleur d'une feuille = état mesuré par Mastery (aucune donnée inventée) :
     m · maîtrisée ou exercée  ·  f · fragile ou à réviser  ·  d · en cours, découverte ou à découvrir.
   Chargé seulement au clic (Three.js ~ 680 Ko), après un test WebGL. Rendu à la demande : la pousse « Éclore » joue une
   fois (1,6 s), puis l'image ne se redessine qu'au pointeur. Mouvement réduit : l'arbre apparaît déjà grand.
   La vue « Plan » (SVG) reste la référence accessible au clavier et aux lecteurs d'écran. */
import * as THREE from './vendor/three.module.min.js';
import { mountTree } from './tree3d.js';

const MAX_CH = 6, MAX_N = 10;
const rnd = (s) => { const x = Math.sin(s) * 10000; return x - Math.floor(x); };
export const KIND = (st) => (['mastered', 'exercised'].includes(st) ? 'm' : ['fragile', 'due'].includes(st) ? 'f' : 'd');

/* Disposition procédurale : branches alternées gauche/droite le long du tronc, de plus en plus hautes et courtes */
export function layout(groups) {
  const N = Math.min(groups.length, MAX_CH);
  return {
    chapters: groups.slice(0, N).map((g, k) => {
      const y = N === 1 ? 3.4 : 2.2 + (k / (N - 1)) * 3.0;
      const side = k % 2 ? -1 : 1, a = (rnd(k * 5 + 1) - 0.5) * 0.9;
      const L = 2.9 - (k / Math.max(1, N - 1)) * 0.9;
      const top = N > 2 && k === N - 1;                 // la dernière branche monte, comme une cime
      const dx = top ? 0.18 * side : side * Math.cos(a), dz = top ? 0 : Math.sin(a) * 0.7;
      const P = (t, up) => [dx * L * t, y + up, dz * L * t];
      const path = top ? [[0.05, y, 0], [0.25 * side, y + 0.7, 0.1], [0.3 * side, y + 1.4, 0.15], [0.5 * side, y + 2.1, 0.1]]
        : [[0, y, 0], P(0.32, 0.5), P(0.66, 0.95), P(1, 1.5)];
      const ns = g.ns.slice(0, MAX_N);
      const twigs = ns.length > 4 ? [0.45, 0.75].map((f, i) => {
        const b = [path[0][0] + (path[3][0] - path[0][0]) * f, path[0][1] + (path[3][1] - path[0][1]) * f, path[0][2] + (path[3][2] - path[0][2]) * f];
        const s2 = i ? -1 : 1;
        return { from: f, path: [[b[0] + 0.15 * side, b[1] + 0.55, b[2] + 0.35 * s2], [b[0] + 0.25 * side, b[1] + 1.05, b[2] + 0.6 * s2]] };
      }) : [];
      return { id: `c${k}`, name: g.title, r0: 0.17 - k * 0.012, r1: 0.045, t0: 0.2 + k * 0.05, t1: 0.56 + k * 0.05, path, twigs,
        notions: ns.map((n) => [n.title, KIND(n.state), n.id]) };
    }),
  };
}

const STATE = { m: 'maîtrisée', f: 'fragile, à revoir bientôt', d: 'en cours ou à découvrir' };
let current = null;

/* box : conteneur vide ; groups : [{ title, ns: [{ id, title, state }] }] ; onOpen(id) : ouvrir une notion */
export function open(box, groups, { onOpen } = {}) {
  close();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  box.innerHTML = '<div class="t3-tip" role="status"><b></b><span></span></div>';
  const tip = box.querySelector('.t3-tip');
  const tree = mountTree(THREE, { container: box, data: layout(groups), still: true, dpr: matchMedia('(max-width: 767px)').matches ? 1.5 : 2 });
  tree.canvas.setAttribute('aria-hidden', 'true');
  let queued = false, growth = reduce ? 1 : 0, hover = null;
  const draw = () => { queued = false; if (!box.isConnected) { close(); return; } tree.render(0); };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  tree.setGrowth(growth); ask();
  if (!reduce) { // Éclore : une seule pousse, puis plus rien ne bouge sans toi
    const t0 = performance.now(), D = 1600;
    const step = (t) => { if (!box.isConnected) return; const p = Math.min(1, (t - t0) / D); growth = 1 - Math.pow(1 - p, 3); tree.setGrowth(growth); tree.render(0); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  const local = (e) => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const onMove = (e) => {
    const [x, y] = local(e);
    if (!reduce && e.pointerType === 'mouse') { tree.setPointer(x / box.clientWidth * 2 - 1, y / box.clientHeight * 2 - 1); tree.setTurn((x / box.clientWidth - 0.5) * 0.5); }
    const h = tree.pick(x, y); hover = h;
    if (h) { tip.querySelector('b').textContent = h.n.name; tip.querySelector('span').textContent = `${h.n.chName} · ${STATE[h.n.s]}`;
      tip.classList.add('on'); const tx = Math.max(-12, Math.min(h.x, box.clientWidth - tip.offsetWidth - 24));
      tip.style.transform = `translate(${tx}px, ${Math.max(70, h.y)}px)`; box.style.cursor = 'pointer'; }
    else { tip.classList.remove('on'); box.style.cursor = ''; }
    ask();
  };
  const onLeave = () => { tree.setPointer(0, 0); tree.pick(-1e4, -1e4); hover = null; tip.classList.remove('on'); ask(); };
  const onClick = (e) => { onMove(e); if (hover && hover.n.id && onOpen) onOpen(hover.n.id); };
  box.addEventListener('pointermove', onMove);
  box.addEventListener('pointerleave', onLeave);
  box.addEventListener('click', onClick);
  const ro = new ResizeObserver(() => { tree.resize(); ask(); }); ro.observe(box);
  current = {
    highlight: (s) => { tree.highlight(s); ask(); },
    dispose: () => { ro.disconnect(); box.removeEventListener('pointermove', onMove); box.removeEventListener('pointerleave', onLeave); box.removeEventListener('click', onClick); tree.dispose(); },
  };
  return current;
}
export function close() { if (current) { try { current.dispose(); } catch (e) { /* déjà libéré */ } current = null; } }
