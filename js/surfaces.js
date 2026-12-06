/* Arbor · surfaces v2 (styles-v2.css).
   1. html.graphite : apparence sombre de l'application installée (Desktop). Posée quand Arbor tourne dans Tauri
      (html.is-desktop-app) et que le thème résolu est sombre (choix « Sombre », ou « Automatique » avec un système
      sombre). Suit les changements de réglage et de système. Aucun effet sur le site ni sur Business.
   2. Sève : voir plus bas. (La lumière qui suit le pointeur reste celle de js/app.js, « .glass::after » : une seule
      source par élément ; styles-v2.css ne fait que la teinter en graphite.) */
(function () {
  const root = document.documentElement;
  const darkMq = window.matchMedia('(prefers-color-scheme: dark)');

  function syncGraphite() {
    const t = root.dataset.theme;
    const dark = t === 'dark' || (!t && darkMq.matches);
    root.classList.toggle('graphite', root.classList.contains('is-desktop-app') && !root.classList.contains('in-org') && dark);
  }
  syncGraphite();
  new MutationObserver(syncGraphite).observe(root, { attributes: true, attributeFilter: ['data-theme', 'class'] });
  if (darkMq.addEventListener) darkMq.addEventListener('change', syncGraphite);

  /* Sève (Desktop) : l'anneau du jour et les barres de la semaine se remplissent au premier affichage de
        l'accueil, puis seulement au retour d'une séance de révision. Le reste du temps, la valeur est là tout de suite
        (un tableau de bord ouvert dix fois par jour ne rejoue pas son entrée). */
  let prev = location.hash, seveT = null, firstHome = true;
  function seve(on) {
    clearTimeout(seveT);
    if (on) { root.dataset.seve = '1'; seveT = setTimeout(() => { delete root.dataset.seve; }, 1600); }
    else delete root.dataset.seve;
  }
  const isHome = (h) => !h || h === '#' || h === '#/' || h === '#/accueil';
  if (isHome(location.hash)) { seve(true); firstHome = false; }
  addEventListener('hashchange', () => {
    const h = location.hash;
    if (isHome(h)) { seve(firstHome || /^#\/(reviser|s\/)/.test(prev)); firstHome = false; }
    prev = h;
  });

  window.Surfaces = { syncGraphite };
})();
