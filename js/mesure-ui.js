/* Écran « Ce que tu as retenu » (#/mesure) : sondes de rétention à J+7 et J+30, une à la fois, puis résultats locaux.
   La logique est dans js/pedagogie/mesure.js ; rien ne quitte l'appareil. Une sonde ne touche ni aux révisions (FSRS)
   ni à l'estimation de maîtrise : elle mesure, elle n'entraîne pas. */
(function () {
  function render(app, d) {
    const notions = d.notions(), dues = Mesure.dues(notions);
    const res = Mesure.resultats(notions), ab = window.Flags && Flags.on('mesure_ab');
    if (dues.length) {
      const x = dues[0];
      app.innerHTML = `<section class="learn"><aside class="learn-rail"><p class="learn-eyebrow">Ce que tu as retenu</p><h1 class="learn-title">Vérification de mémoire</h1>
        <p class="muted small">${dues.length} vérification${dues.length > 1 ? 's' : ''} à faire. Une minute chacune, sans aide : c’est ce qui dit vraiment ce qui reste.</p></aside>
        <article class="learn-stage card" aria-live="polite"><p class="learn-eyebrow">${x.jours} jours après l’avoir apprise</p>
        <h2 class="learn-q">Sans regarder, écris ce que tu te rappelles de « ${d.esc(x.n.title)} ».</h2>
        <form class="learn-free" id="sdForm"><textarea class="input" name="r" rows="5" placeholder="Ce dont tu te souviens…" aria-label="Ce dont tu te souviens"></textarea>
        <div class="learn-actions"><button class="btn">Valider</button><button type="button" class="btn ghost" id="sdRien">Je ne me rappelle plus</button></div></form>
        <div id="sdOut" role="status"></div></article></section>`;
      const done = (texte) => {
        const r = Mesure.noter(x.n, x.k, texte);
        d.journal({ nid: x.n.id, activity: 'sonde', sonde: x.k, couverts: r.couverts, total: r.total, cond: x.n.mesure.cond || null });
        d.saved();
        app.querySelector('#sdForm').hidden = true;
        app.querySelector('#sdOut').innerHTML = `<div class="learn-fb non_note"><b>${r.couverts} idée${r.couverts > 1 ? 's' : ''} clé${r.couverts > 1 ? 's' : ''} sur ${r.total}</b>
          <p class="fb-ok">${d.ic('check-circle')} Estimation par mots-clés, enregistrée pour la mesure. Elle ne change ni tes révisions ni ta progression.</p>
          ${Mesure.criteresDe(x.n).length ? `<p class="fb-gap">${d.ic('book-open')} Les idées clés : ${Mesure.criteresDe(x.n).map(d.esc).join(' ; ')}.</p>` : ''}
          <div class="learn-actions"><button type="button" class="btn" id="sdNext" autofocus>Continuer ${d.ic('arrow-right')}</button></div></div>`;
        app.querySelector('#sdNext').onclick = () => render(app, d);
      };
      app.querySelector('#sdForm').onsubmit = (e) => { e.preventDefault(); done(e.target.elements.r.value); };
      app.querySelector('#sdRien').onclick = () => done('');
      return;
    }
    const ligne = (c, l) => { const x = res.par[c]; if (!x) return ''; return `<tr><th>${l}</th><td class="num">${x.notions}</td><td class="num">${x.j7.n ? `${res.taux(x.j7)} % (${x.j7.n})` : '–'}</td><td class="num">${x.j30.n ? `${res.taux(x.j30)} % (${x.j30.n})` : '–'}</td></tr>`; };
    app.innerHTML = `<div class="d2 sp"><header class="d2-head"><div><p class="d2-eyebrow">Mesure</p><h1>Ce que tu as retenu</h1>
      <p class="d2-sub">Sept jours puis trente jours après avoir appris une notion, Arbor te demande de la rappeler sans aide. C’est la seule façon honnête de savoir ce qui reste.</p></div></header>
      <section class="card mesure-card">
        ${Object.keys(res.par).length ? `<table class="mesure-t"><thead><tr><th></th><th>Notions suivies</th><th>Retenues à 7 jours</th><th>Retenues à 30 jours</th></tr></thead><tbody>
          ${ab ? ligne('A', 'Lecture seule') + ligne('B', 'Mode actif') : ''}${ligne('—', 'Toutes')}</tbody></table>
          <p class="muted small">${ab ? (res.assez ? `Écart à 7 jours, mode actif moins lecture : ${res.ecartJ7 > 0 ? '+' : ''}${res.ecartJ7} points.` : `Comparaison en cours : une différence n’est annoncée qu’à partir de ${res.min} vérifications par méthode, seuil fixé avant de regarder les données.`) : 'Aucune vérification à faire aujourd’hui.'}</p>`
        : '<p class="muted">Les vérifications commencent sept jours après la première notion apprise.</p>'}
        <p class="muted small">${d.ic('lock-simple')} Ces résultats restent sur cet appareil.</p>
      </section></div>`;
  }
  window.MesureUI = { render };
})();
