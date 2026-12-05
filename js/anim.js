/* Arbor 3.1 · mouvement de l'application avec GSAP (skills officiels gsap-core, gsap-performance).
   Chaque mouvement a une raison :
   - changement d'écran : les blocs arrivent dans l'ordre de lecture (cascade courte), pour montrer la structure ;
   - étape suivante d'un parcours : le contenu glisse vers la gauche, pour dire « on avance » ;
   - fenêtre : elle se pose (léger zoom), pour dire « au-dessus de la page » ;
   - message (toast) : il monte depuis le bas, puis se range.
   Seulement transform et opacité, durées courtes (0,3 à 0,5 s), une seule fois, nettoyées à la fin (clearProps).
   Jamais d'état caché persistant : sans GSAP (hors ligne) ou si le mouvement réduit est demandé, rien ne change. */
(function () {
  // mode calme d'Arbor = même effet que « réduire les animations » (docs/motion-design-system.md, règle 5)
  const reduit = () => (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) || document.documentElement.classList.contains('calm');
  const g = () => (window.gsap && !reduit() ? window.gsap : null);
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
    G.fromTo(els, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out', stagger: 0.035, clearProps: 'opacity,transform', overwrite: 'auto' });
  }

  function init() {
    const app = document.getElementById('app');
    if (!app || !window.MutationObserver) return;
    new MutationObserver(() => { cancelAnimationFrame(attente); attente = requestAnimationFrame(() => entrer(app)); }).observe(app, { childList: true });
    // fenêtres
    const modal = document.getElementById('modal');
    if (modal) new MutationObserver(() => {
      const G = g(); if (!G || modal.hidden) return;
      const m = modal.querySelector('.modal');
      if (m) G.fromTo(m, { opacity: 0, scale: 0.96, y: 12 }, { opacity: 1, scale: 1, y: 0, duration: 0.38, ease: 'power3.out', clearProps: 'opacity,transform' });
    }).observe(modal, { attributes: true, attributeFilter: ['hidden'] });
    // messages
    const toasts = document.querySelector('.toasts');
    if (toasts) new MutationObserver((ms) => {
      const G = g(); if (!G) return;
      ms.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) G.fromTo(n, { opacity: 0, y: 16, scale: 0.98 }, { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: 'back.out(1.6)', clearProps: 'opacity,transform' }); }));
    }).observe(toasts, { childList: true });
    entrer(app);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
