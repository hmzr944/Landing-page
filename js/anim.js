/* Arbor 3.1 · mouvement de l'application avec GSAP (skills officiels gsap-core, gsap-performance).
   Chaque mouvement a une raison :
   - changement d'écran : les blocs arrivent dans l'ordre de lecture (cascade courte), pour montrer la structure ;
   - étape suivante d'un parcours : le contenu glisse vers la gauche, pour dire « on avance » ;
   - fenêtre : animée par js/motion.js (une seule source de mouvement par élément) ;
   - message (toast) : il monte depuis le bas, sans rebond (le rebond est réservé à la marque et aux réussites).
   Seulement transform et opacité, durées courtes (0,3 à 0,5 s), une seule fois, nettoyées à la fin (clearProps).
   Jamais d'état caché persistant : sans GSAP (hors ligne) ou si le mouvement réduit est demandé, rien ne change. */
(function () {
  // mode calme d'Arbor = même effet que « réduire les animations » (docs/motion-design-system.md, règle 5)
  const reduit = () => (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) || document.documentElement.classList.contains('calm');
  const g = () => (window.gsap && !reduit() ? window.gsap : null);
  // courbes et durées lues dans les tokens de styles.css (docs/motion-design-system.md) : aucune courbe GSAP prédéfinie
  const tok = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const ms = (n, d) => (parseFloat(tok(n)) || d) / 1000;
  const px = (n, d) => parseFloat(tok(n)) || d;
  const bez = (n) => {
    const m = /cubic-bezier\(([^)]+)\)/.exec(tok(n)); if (!m) return (t) => 1 - Math.pow(1 - t, 3); // repli si le token manque : sortie douce
    const [x1, y1, x2, y2] = m[1].split(',').map(Number);
    return (t) => { if (t <= 0 || t >= 1) return t; let u = t;
      for (let k = 0; k < 8; k++) { const x = 3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u - t;
        const dx = 3 * (1 - u) * (1 - u) * x1 + 6 * (1 - u) * u * (x2 - x1) + 3 * u * u * (1 - x2); if (Math.abs(x) < 1e-5 || !dx) break; u -= x / dx; }
      return 3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u; };
  };
  const BLOCS = '.d2-head, .card, .b-card, .sp-tile, .door, .org-card, .next-step, .hub-kpi, .learn-rail, .learn-stage, :scope > section > .sec, .sec, .kt-card, .today > *';
  let derniereCle = null, attente = null;

  function entrer(app) {
    const G = g(); if (!G) return;
    const cle = location.hash.split('?')[0];
    const memeEcran = cle === derniereCle;
    derniereCle = cle;
    const stage = app.querySelector('.learn-stage');
    // Même parcours : la carte « Apprendre » est animée par js/learn.js (enchainer) et styles.css (mo-step, mo-just),
    // seulement au changement d'étape. Ici, la rejouer à chaque rendu faisait glisser la question et les choix
    // à chaque réponse (tests/motion-system.js, L8) : une seule source de mouvement par élément.
    if (memeEcran && stage) return;
    if (memeEcran) return; // simple mise à jour : rien ne bouge
    const els = [...app.querySelectorAll(BLOCS)].filter((el) => !el.closest('.card .card, .b-card .b-card') && el.offsetParent !== null).slice(0, 16);
    if (!els.length) return;
    G.fromTo(els, { opacity: 0, y: px('--mo-shift', 8) }, { opacity: 1, y: 0, duration: ms('--d-sheet', 420), ease: bez('--ease-out-expo'), stagger: ms('--mo-stagger', 40), clearProps: 'opacity,transform', overwrite: 'auto' });
  }

  function init() {
    const app = document.getElementById('app');
    if (!app || !window.MutationObserver) return;
    new MutationObserver(() => { cancelAnimationFrame(attente); attente = requestAnimationFrame(() => entrer(app)); }).observe(app, { childList: true });
    // fenêtres : animées par js/motion.js seulement (éclosion depuis le point touché, ou panneau du bas sur téléphone).
    // L'audit motion de décembre 2026 a trouvé les deux moteurs sur la même modale : une seule source par élément.
    // messages
    const toasts = document.querySelector('.toasts');
    if (toasts) new MutationObserver((muts) => {
      const G = g(); if (!G) return;
      muts.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) G.fromTo(n, { opacity: 0, y: px('--mo-shift-lg', 22) }, { opacity: 1, y: 0, duration: ms('--d-enter', 280), ease: bez('--ease-out'), clearProps: 'opacity,transform' }); }));
    }).observe(toasts, { childList: true });
    entrer(app);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
