/* Arbor · surfaces v2 (styles-v2.css) : la sève de l'accueil (interface précédente, ?flags=-v2). */
(function () {
  const root = document.documentElement;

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
})();
