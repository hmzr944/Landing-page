/* Visuels à manipuler, attachés à une fiche précise. Une image n'entre ici que si elle fait comprendre la notion.
   Chaque visuel applique la vraie relation enseignée par la fiche ; il se manipule au doigt, à la souris et au clavier. */
(function () {
  /* Levier : poids × distance (pierre, appui) = effort × distance (main, appui). Barre de 2 m, pierre de 80 kg. */
  const L = 2, P = 80;
  const effort = (d) => (P * d) / (L - d);
  function levier() {
    return `<figure class="vis-levier"><svg viewBox="0 0 640 250" role="img" aria-labelledby="visLT"><title id="visLT">Une barre posée sur un rondin : la pierre est à gauche, la main appuie à droite</title>
        <path class="v-sol" d="M20 214H620"/><g class="v-barre"><path class="v-trait" d="M60 150H580"/><path class="v-pierre" d="M64 146l-14-34 20-32 40-8 26 24 2 50Z"/><path class="v-fleche" d="M560 60v70m-11-14 11 16 11-16"/></g>
        <circle class="v-appui" r="26" cy="186"/><text class="v-t" x="96" y="50">80 kg</text><text class="v-t v-eff" x="560" y="44" text-anchor="middle"></text></svg>
      <label for="visL">Déplace le rondin sous la barre</label><input id="visL" type="range" min="20" max="100" step="5" value="40" />
      <figcaption aria-live="polite"></figcaption></figure>`;
  }
  function brancher(racine) {
    const f = racine.querySelector('.vis-levier'); if (!f) return;
    const r = f.querySelector('input'), ap = f.querySelector('.v-appui'), t = f.querySelector('.v-eff'), c = f.querySelector('figcaption');
    const maj = () => {
      const d = r.value / 100, e = Math.round(effort(d)), cm = Math.round(d * 100);
      ap.setAttribute('cx', 60 + (d / L) * 520); t.textContent = `${e} kg`;
      r.setAttribute('aria-valuetext', `Rondin à ${cm} centimètres de la pierre, effort de ${e} kilos`);
      c.textContent = d >= 1 ? 'Rondin au milieu : il faut appuyer autant que pèse la pierre. Le levier n’aide plus.' : `Rondin à ${cm} cm de la pierre : appuyer comme pour ${e} kg suffit à en soulever 80.`;
    };
    r.addEventListener('input', maj); maj();
  }
  const PAR_FICHE = { 'essai-levier': levier };
  window.Visuels = { pour: (id) => (PAR_FICHE[id] ? PAR_FICHE[id]() : ''), brancher, effort };
})();
