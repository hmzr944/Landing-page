/* Arbor · site : mouvement local, sans CDN (complète site.js, qui dépend de GSAP).
   - Tarifs : les cartes montent l'une après l'autre, leurs coches s'allument, les prix comptent jusqu'à leur valeur.
   - [data-rise] : montée douce à l'entrée dans l'écran, une seule fois.
   Transform et opacité seulement ; mouvement réduit : tout est visible tout de suite, rien ne compte. */
(function () {
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const voir = (els, fn) => {
    if (!els.length) return;
    if (calme || !('IntersectionObserver' in window)) { els.forEach((e) => fn(e)); return; }
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); fn(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    els.forEach((e) => io.observe(e));
  };
  const entrer = (el) => { el.classList.remove('v3-in-wait'); if (!calme) el.classList.add('v3-in'); };

  function init() {
    const cartes = [...document.querySelectorAll('.v3s-prices .price')];
    cartes.forEach((c, i) => {
      c.style.setProperty('--i', i);
      c.querySelectorAll('li').forEach((li, j) => li.style.setProperty('--j', j));
      if (!calme) c.classList.add('v3-in-wait');
    });
    voir(cartes, entrer); // le texte des prix n'est jamais réécrit : la bascule mois / année reste seule maîtresse
    const rises = [...document.querySelectorAll('[data-rise]')];
    rises.forEach((r) => { if (!calme) r.classList.add('v3-in-wait'); });
    voir(rises, entrer);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
