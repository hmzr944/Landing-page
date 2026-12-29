/* Arbor 3 · « Apprendre une notion » : l'écran du moteur de parcours (js/pedagogie/parcours.js).
   Exemple concret → Explication → (exemple résolu si l'on découvre) → Compréhension → Application → Transfert → Bilan.
   Rien n'est à deviner : l'apprenant déclare où il en est, puis voit un cas expliqué avant de s'exercer. L'ordre, la remédiation et les preuves
   viennent du moteur ; cet écran ne fait qu'afficher et transmettre les réponses.
   - Notion avec fiche : les réussites sont enregistrées dans le journal (activité « fiche ») et comptent pour la
     maîtrise v2 (application, transfert).
   - Démonstration (#/apprendre/demo) : fiche d'essai fabriquée, rien n'est enregistré, et l'écran le dit.
   Une fiche n'est servie que si le validateur l'accepte (statut « reference » ou « generee_validee ») ; une fiche
   « en relecture » n'est servie qu'en démonstration, avec son étiquette. */
(function () {
  let S = null; // { st, fiche, ctx, demo, fb, ordre, sid, nid }
  const ETAPES = [['situation', 'Exemple'], ['explication', 'Explication'], ['comprehension', 'Compréhension'], ['application', 'Application'], ['transfert', 'Transfert'], ['bilan', 'Bilan']];
  const ENS_LABEL = { comprehension: 'Compréhension', comprehension_reserve: 'Compréhension', controle: 'Vérifier une confusion', application: 'Application', application_reserve: 'Application', transfert: 'Transfert : autre contexte', transfert_reserve: 'Transfert : autre contexte' };
  const REP_LABEL = { exemple: 'Exemple', etapes: 'Étape par étape', analogie: 'Analogie', contre_exemple: 'Contre-exemple', schema: 'Schéma' };
  const STATUT = {
    reference: ['Fiche relue', 'seal-check'], generee_validee: ['Générée et vérifiée', 'shield-check'],
    en_relecture: ['En relecture', 'hourglass'], brouillon: ['Brouillon', 'pencil-simple'],
  };

  function etapeCourante(e) {
    if (e.type === 'situation') return 'situation';
    if (e.type === 'autoexplication' || e.type === 'completion') return 'explication';
    if (e.type === 'explication' || e.type === 'representation') return S.lastEns ? Parcours.baseOf(S.lastEns) : 'explication';
    if (e.type === 'item') return Parcours.baseOf(e.ens);
    if (e.type === 'epuise') return e.ens;
    return 'bilan';
  }

  async function charger(view, d) {
    if (view.demo) {
      const r = await fetch('assets/fiches/demo-levier.json');
      return { fiche: await r.json(), demo: true };
    }
    const node = d.node(view.sid, view.nid);
    return { fiche: node && node.fiche, demo: false, node };
  }

  async function render(app, view, d) {
    if (!S || S.key !== view.key) {
      app.innerHTML = `<section class="learn"><p class="muted">Chargement…</p></section>`;
      let c;
      try { c = await charger(view, d); } catch (e) { c = { fiche: null }; }
      const verdict = c.fiche ? FicheValidateur.valider(c.fiche, { jeu: null, shaJeu: null }) : null;
      // hors jeu 3a fourni, le contrôle de chevauchement n'est pas vérifiable : on ne retient ici que la forme et l'ordre
      const bloquants = verdict ? verdict.bloquants.filter((b) => !/^V-chevauchement/.test(b.regle)) : [];
      const servable = c.fiche && !bloquants.length && (c.demo || ['reference', 'generee_validee'].includes(c.fiche.meta.statut));
      if (!servable && !c.demo && c.node && window.Universel) return construire(app, view, d, c.node);
      if (!servable) {
        app.innerHTML = `<section class="learn learn-empty card"><h1>Pas encore de parcours pour cette notion</h1>
          <p>Arbor ne sert un parcours que depuis une fiche vérifiée : situation, explication, confusions et exercices fondés sur les sources. ${c.fiche ? 'La fiche de cette notion ne passe pas les contrôles.' : ''}</p>
          <p class="muted">En attendant, la notion reste en <b>mode lecture</b> : fiche, révisions espacées et rappel. Sa mémoire est suivie, mais pas sa compréhension.</p>
          <a class="btn" href="${d.back(view)}">${d.ic('arrow-left')} Retour</a></section>`;
        return;
      }
      S = { key: view.key, view, fiche: c.fiche, demo: c.demo, st: Parcours.creer(c.fiche, { compte: !!d.compte }), fb: null, ordre: null, lastEns: null };
    }
    paint(app, d);
  }

  /* Construire le parcours guidé d'une notion : niveau, intention, puis fiche écrite par le serveur et contrôlée ici */
  function construire(app, view, d, node) {
    const s = d.subject(view.sid), prof = (s && s.profil) || {};
    const lectureSeule = !d.compte && window.Flags && Flags.on('mesure_ab') && window.Mesure && Mesure.condition(node.id) === 'A';
    if (lectureSeule && d.mesureDebut) d.mesureDebut(view.sid, view.nid);
    // Choix en pastilles (boutons radio natifs : clavier, lecteurs d'écran, et f.elements[name].value inchangé)
    const sel = (name, legend, opts, cur) => `<fieldset class="build-chips"><legend>${legend}</legend>${opts.map(([v, l]) => `<label class="build-chip"><input type="radio" name="${name}" value="${v}" ${v === cur ? 'checked' : ''} /><span>${l}</span></label>`).join('')}</fieldset>`;
    app.innerHTML = `<section class="learn learn-empty card build"><span class="build-orb" aria-hidden="true">${d.ic('tree')}</span><p class="learn-eyebrow">Parcours guidé</p><h1>${d.esc(node.title)}</h1>
      <p class="build-lead">Une situation concrète, une explication à ton niveau, les confusions courantes, puis des exercices d’application et de transfert. Tout vient de tes notes ou d’une source ouverte, citée.</p>
      ${d.compte ? `<form class="build-form" id="buildForm">
        ${sel('niveau', 'Ton niveau', [['debutant', 'Je découvre'], ['intermediaire', 'J’ai des bases'], ['avance', 'Je veux approfondir']], prof.niveau || 'debutant')}
        ${sel('intention', 'Ton intention', [['comprendre', 'Comprendre vraiment'], ['examen', 'Réussir un examen'], ['pratique', 'M’en servir au travail'], ['curiosite', 'Par curiosité']], prof.intention || 'comprendre')}
        <button class="btn big">${d.ic('sparkle')}Construire le parcours</button><p class="hint" id="buildMsg" role="status"></p></form>`
        : `<p class="muted">Le parcours complet demande un compte (Réglages, puis Compte). En attendant, Arbor te fait travailler la notion activement : tu écris d’abord ce que tu sais, puis tu lis, puis tu réponds à des « pourquoi » tirés du texte.</p>
        ${lectureSeule ? '' : `<button type="button" class="btn" data-actif="go">${d.ic('lightning')}Apprendre en mode actif</button>`}`}
      <a class="btn ghost" href="${d.back(view)}">${d.ic('arrow-left')} Retour</a></section>`;
    const go = app.querySelector('[data-actif="go"]');
    if (go) go.onclick = () => actif(app, view, d, node);
    const f = app.querySelector('#buildForm');
    if (!f) return;
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      const msg = f.querySelector('#buildMsg'), btn = f.querySelector('button.big');
      btn.disabled = true;
      const profil = { niveau: f.elements.niveau.value, intention: f.elements.intention.value };
      if (s) s.profil = { ...(s.profil || {}), ...profil };
      try {
        await Universel.construireFiche(s, node, { profil, onStatus: (m) => { msg.textContent = m; } });
        d.saved();
        S = null; render(app, view, d);
      } catch (e) {
        // jamais d'impasse : la cause en clair, un nouvel essai, et le mode actif (sans serveur) pour avancer tout de suite
        msg.innerHTML = `<span class="build-err">${d.esc(e.message)}</span>${e.detail ? `<small class="build-detail">Détail technique : ${d.esc(e.detail)}</small>` : ''}`;
        btn.disabled = false; btn.innerHTML = `${d.ic('arrow-clockwise')}Réessayer`;
        if (!f.querySelector('[data-actif="go"]')) {
          const alt = document.createElement('button'); alt.type = 'button'; alt.className = 'btn ghost'; alt.dataset.actif = 'go';
          alt.innerHTML = `${d.ic('lightning')}Apprendre en mode actif, sans attendre`;
          alt.onclick = () => actif(app, view, d, node); f.appendChild(alt);
        }
      }
    };
  }

  function rail(e, d) {
    const cur = etapeCourante(e), idx = ETAPES.findIndex(([k]) => k === cur);
    const f = S.fiche, [lab, icn] = STATUT[f.meta.statut] || ['', 'info'];
    const b = Parcours.bilan(S.st);
    const outils = `<button type="button" class="btn sm" data-learn-tool="cp" aria-haspopup="dialog">${d.ic('chats-circle')}Demander au compagnon</button>
        <button type="button" class="btn sm ghost" data-learn-tool="focus" aria-pressed="${focusOn()}">${d.ic(focusOn() ? 'corners-in' : 'corners-out')}${focusOn() ? 'Quitter le plein écran' : 'Plein écran'}</button>`;
    if (window.V2 && V2.on()) return `<header class="learn-rail a-lecon">
      <div class="al-t"><a class="icon-btn" href="${d.back(S.view)}" aria-label="Quitter la leçon">${d.ic('x')}</a><h1 class="learn-title">${d.esc(f.meta.notion)}</h1><div class="learn-tools">${outils}</div></div>
      <ol class="learn-steps">${ETAPES.map(([k, l], i) => `<li class="${i < idx ? 'done' : i === idx ? 'now' : ''}" ${i === idx ? 'aria-current="step"' : ''}><span class="ls-dot" aria-hidden="true"></span><span class="ls-l">${l}</span></li>`).join('')}</ol>
      ${S.demo ? '<p class="al-n">Fiche d’essai. Rien n’est enregistré.</p>' : ''}</header>`;
    return `<aside class="learn-rail">
      <p class="learn-eyebrow">${S.demo ? 'Démonstration' : 'Apprendre'}</p>
      <h1 class="learn-title">${d.esc(f.meta.notion)}</h1>
      <p class="prov-chip">${d.ic(icn)} ${S.demo ? 'Fiche d’essai fabriquée' : lab}</p>
      <ol class="learn-steps" style="--grow:${(Math.max(0, idx) / (ETAPES.length - 1)).toFixed(3)}">${ETAPES.map(([k, l], i) => `<li class="${i < idx ? 'done' : i === idx ? 'now' : ''}" ${i === idx ? 'aria-current="step"' : ''}><span class="ls-dot">${i < idx ? d.ic('check') : i + 1}</span>${l}</li>`).join('')}</ol>
      <dl class="learn-meta">
        <div><dt>Explication</dt><dd>${S.st.niveau === 'simple' ? 'simple' : 'standard'}</dd></div>
        <div><dt>Remèdes</dt><dd class="num">${b.remedes}</dd></div>
        <div><dt>Changements de méthode</dt><dd class="num">${b.changements}</dd></div>
        ${b.p != null ? `<div title="Traçage bayésien : une estimation, pas une preuve"><dt>Maîtrise estimée</dt><dd class="num">${Math.round(b.p * 100)} %</dd></div>` : ''}
      </dl>
      ${S.demo ? '<p class="learn-note">Rien n’est enregistré pendant la démonstration.</p>' : ''}
      <div class="learn-tools">
        ${outils}
      </div>
    </aside>`;
  }

  /* V2 : ce que mesure le parcours, replié sous la leçon */
  function details(d) {
    const b = Parcours.bilan(S.st), [lab] = STATUT[S.fiche.meta.statut] || [''];
    return `<details class="a-pli learn-details"><summary>Détails du parcours</summary><dl class="learn-meta">
      <div><dt>Source</dt><dd class="prov-chip">${S.demo ? 'Fiche d’essai fabriquée' : lab}</dd></div>
      <div><dt>Explication</dt><dd>${S.st.niveau === 'simple' ? 'simple' : 'standard'}</dd></div>
      <div><dt>Remèdes</dt><dd class="num">${b.remedes}</dd></div><div><dt>Changements de méthode</dt><dd class="num">${b.changements}</dd></div>
      ${b.p != null ? `<div><dt>Maîtrise estimée</dt><dd class="num">${Math.round(b.p * 100)} %</dd></div>` : ''}</dl>
      ${S.demo ? '<p class="learn-note">Rien n’est enregistré pendant la démonstration.</p>' : ''}</details>`;
  }

  function itemHtml(e, d) {
    const it = e.item, t = it.type || 'choix', done = !!S.fb;
    const raison = e.raison && e.raison.controle ? `<p class="learn-why">${d.ic('magnifying-glass')} On vérifie que la confusion « ${d.esc(e.raison.controle)} » est levée.</p>`
      : e.raison && e.raison.reserve ? `<p class="learn-why">${d.ic('arrows-clockwise')} Une autre question, pour t’exercer encore.</p>`
      : e.raison && e.raison.positionnement ? `<p class="learn-why">${d.ic('compass')} On vérifie tes bases : si tu réussis, on passe directement à l’application, sans relire ce que tu sais déjà.</p>`
      : e.raison && e.raison.maitrise != null ? `<p class="learn-why">${d.ic('target')} Maîtrise estimée à ${e.raison.maitrise} % : une question de plus pour la consolider avant le bilan.</p>` : '';
    let corps = '';
    if (t === 'choix') {
      corps = `<div class="learn-choices">${it.choix.map((c, i) => {
        const etat = !done ? '' : c.juste ? 'ok' : S.fb.rep === i ? 'ko' : 'off';
        return `<button type="button" class="learn-choice ${etat}" data-learn="choix" data-i="${i}" ${done ? 'disabled' : ''}><span class="lc-key">${'ABCD'[i]}</span>${d.esc(c.texte)}</button>`;
      }).join('')}</div>`;
    } else if (t === 'courte') {
      corps = `<form class="learn-short" data-learn-form="courte"><input class="input" name="r" autocomplete="off" placeholder="Ta réponse" ${done ? 'disabled' : ''} aria-label="Ta réponse" /><button class="btn" ${done ? 'disabled' : ''}>Valider</button></form>`;
    } else if (t === 'ordre') {
      S.ordre = S.ordre || it.etapes.map((_, i) => i).reverse();
      corps = `<ol class="learn-order">${S.ordre.map((k, i) => `<li><span>${d.esc(it.etapes[k])}</span>${done ? '' : `<span class="lo-btns"><button type="button" class="icon-btn sm" data-learn="up" data-i="${i}" aria-label="Monter" ${i === 0 ? 'disabled' : ''}>${d.ic('caret-up')}</button><button type="button" class="icon-btn sm" data-learn="down" data-i="${i}" aria-label="Descendre" ${i === S.ordre.length - 1 ? 'disabled' : ''}>${d.ic('caret-down')}</button></span>`}</li>`).join('')}</ol>
        ${done ? '' : '<button type="button" class="btn" data-learn="ordre">Valider l’ordre</button>'}`;
    } else if (t === 'numerique') {
      corps = `<form class="learn-short" data-learn-form="courte"><input class="input" name="r" inputmode="decimal" autocomplete="off" placeholder="${it.unite ? `Ta valeur, avec son unité (${d.esc(it.unite)})` : 'Ta valeur'}" ${done ? 'disabled' : ''} aria-label="Ta réponse" /><button class="btn" ${done ? 'disabled' : ''}>Valider</button></form>`;
    } else if (t === 'justifie') {
      const j = S.just || {};
      corps = `<p class="learn-step">${j.choix == null ? 'Ta décision' : 'Parce que…'}</p>
        <div class="learn-choices">${(j.choix == null ? it.choix : it.principes).map((c, i) => {
          const etat = !done ? '' : c.juste ? 'ok' : (j.choix == null ? S.fb.rep.choix : S.fb.rep.principe) === i ? 'ko' : 'off';
          return `<button type="button" class="learn-choice ${etat}" data-learn="${j.choix == null ? 'just-choix' : 'just-principe'}" data-i="${i}" ${done ? 'disabled' : ''}><span class="lc-key">${'ABCD'[i]}</span>${d.esc(c.texte)}</button>`;
        }).join('')}</div>${j.choix != null && !done ? `<p class="muted small">Décision choisie : <b>${d.esc(it.choix[j.choix].texte)}</b></p>` : ''}`;
    } else if (t === 'libre') {
      corps = `<form class="learn-free" data-learn-form="libre"><textarea class="input" name="r" rows="5" placeholder="Explique avec tes mots" ${done ? 'disabled' : ''} aria-label="Ton explication"></textarea>
        <p class="muted small">${d.compte ? 'Ton explication sera jugée sur une grille, à partir des sources.' : 'Sans compte, une explication libre n’est pas notée : elle t’entraîne, mais ne compte pas comme preuve.'}</p>
        <button class="btn" ${done ? 'disabled' : ''}>Envoyer</button></form>`;
    }
    return `<p class="learn-eyebrow">${e.raison && e.raison.positionnement ? 'Vérifions tes bases' : ENS_LABEL[e.ens] || ''}</p>${raison}<h2 class="learn-q">${d.esc(it.q)}</h2>${corps}${done ? feedback(d) : ''}`;
  }

  /* Retour en trois temps (FicheCorrection.retour) : ce qui est juste, ce qui manque, ce qu'on fait ensuite */
  function feedback(d) {
    const c = S.fb.correction;
    const conf = c.confusion && (S.fiche.confusions || []).find((x) => x.id === c.confusion);
    const suiv = S.st.file[S.st.pos + 1] || {};
    const r = FicheCorrection.retour(c, Parcours.courant(S.st).item || {}, { confusionLibelle: conf && conf.libelle, suite: conf ? 'remede' : suiv.raison && suiv.raison.reserve ? 'reserve' : 'continuer' });
    return `<div class="learn-fb ${c.outcome}" role="status">
      <b>${r.titre}</b>
      ${r.juste ? `<p class="fb-ok">${d.ic('check-circle')} ${d.esc(r.juste)}</p>` : ''}
      ${r.manque ? `<p class="fb-gap">${d.ic(conf ? 'lightbulb' : 'arrow-bend-down-right')} ${d.esc(r.manque)}</p>` : ''}
      ${r.suite ? `<p class="fb-next">${d.ic('arrow-right')} ${d.esc(r.suite)}</p>` : ''}
      <button type="button" class="btn" data-learn="next" autofocus>Continuer ${d.ic('arrow-right')}</button></div>`;
  }

  /* Un raisonnement écrit « 1. … 2. … 3. … » se lit mieux en liste. Le texte lui-même n'est pas modifié. */
  function texteLu(texte, d) {
    const p = String(texte || '').trim().split(/(?:^|\s)(?=\d\.\s)/).filter(Boolean);
    const suite = p.length > 1 && p.every((x, i) => x.startsWith(`${i + 1}. `));
    return suite ? `<ol class="learn-text a-etapes">${p.map((x) => `<li>${d.esc(x.replace(/^\d+\.\s/, ''))}</li>`).join('')}</ol>` : `<p class="learn-text">${d.esc(texte)}</p>`;
  }

  function stage(e, d) {
    const f = S.fiche;
    if (e.type === 'situation') return `<p class="learn-eyebrow">Un exemple concret</p><p class="learn-lead">${d.esc(e.texte)}</p>
      <p class="learn-goal">${d.ic('target')} Ce que cet exemple va te faire comprendre : <b>${d.esc(String(e.question || '').replace(/,?\s*(d[’']après toi|selon toi|à ton avis),?/gi, '').replace(/\s{2,}/g, ' '))}</b></p>
      <fieldset class="learn-level"><legend>Où en es-tu sur cette notion ?</legend>
      <div class="learn-actions"><button type="button" class="btn" data-learn="sait-pas">Je découvre</button><button type="button" class="btn ghost" data-learn="sait">J’ai déjà des bases</button></div>
      <p class="muted small">Si tu découvres, Arbor ajoute un exemple résolu pas à pas avant les exercices. Si tu as des bases, une question les vérifie d’abord.</p></fieldset>`;
    if (e.type === 'explication') return `<p class="learn-eyebrow">Explication · ${e.niveau === 'simple' ? 'simple' : 'standard'}</p>
      ${e.raison && e.raison.methode ? `<p class="learn-why">${d.ic('shuffle')} On reprend plus simplement.</p>` : ''}
      ${window.V2 && V2.on() ? texteLu(e.texte, d) : `<p class="learn-text">${d.esc(e.texte)}</p>`}${window.Visuels ? Visuels.pour(f.meta.id) : ''}
      <div class="learn-key"><p class="learn-idea">${d.esc(e.idee)}</p><ul>${e.elements.map((x) => `<li>${d.esc(x)}</li>`).join('')}</ul></div>
      ${e.glossaire.length ? `<details class="learn-glo"><summary>Glossaire (${e.glossaire.length})</summary><dl>${e.glossaire.map((g) => `<dt>${d.esc(g.terme)}</dt><dd>${d.esc(g.explication)}</dd>`).join('')}</dl></details>` : ''}
      <div class="learn-actions"><button type="button" class="btn" data-learn="next">S’exercer ${d.ic('arrow-right')}</button></div>`;
    if (e.type === 'representation') {
      const r = e.rep || {};
      const why = e.raison && e.raison.confusion ? `Pour défaire la confusion « ${d.esc(e.raison.confusion)} »` : e.raison && e.raison.resolu ? 'Avant de t’exercer, voici le raisonnement complet sur un cas.' : 'Une autre façon de voir';
      return `<p class="learn-eyebrow">${e.raison && e.raison.resolu ? 'Exemple résolu, pas à pas' : REP_LABEL[r.type] || 'Représentation'}</p><p class="learn-why">${d.ic('shuffle')} ${why}</p>
        ${window.V2 && V2.on() ? texteLu(r.texte, d) : `<p class="learn-text">${d.esc(r.texte || '')}</p>`}${r.limite ? `<p class="learn-limit"><b>Limite de cette image :</b> ${d.esc(r.limite)}</p>` : ''}
        <div class="learn-actions"><button type="button" class="btn" data-learn="next">Continuer ${d.ic('arrow-right')}</button></div>`;
    }
    if (e.type === 'item') return itemHtml(e, d);
    if (e.type === 'autoexplication' || e.type === 'completion') { // R10 : exercices guidés, sans preuve
      const g = S.guide;
      const ch = `<div class="learn-choices">${e.choix.map((c, i) => { const etat = !g ? '' : i === e.juste ? 'ok' : g.rep === i ? 'ko' : 'off'; return `<button type="button" class="learn-choice ${etat}" data-learn="guide" data-i="${i}" ${g ? 'disabled' : ''}><span class="lc-key">${'ABC'[i]}</span>${d.esc(c)}</button>`; }).join('')}</div>`;
      const fb = g ? `<div class="learn-fb ${g.juste ? 'juste' : 'faux'}" role="status"><b>${g.juste ? 'Juste' : 'Pas tout à fait'}</b>${g.juste ? '' : `<p class="fb-gap">${d.ic('arrow-bend-down-right')} ${e.type === 'autoexplication' ? 'Le principe' : 'L’étape'} : ${d.esc(g.attendu)}.</p>`}<p class="fb-next">${d.ic('arrow-right')} ${e.type === 'autoexplication' ? 'Maintenant, le même raisonnement avec une étape en moins.' : 'À toi maintenant, sans exemple.'}</p><button type="button" class="btn" data-learn="next" autofocus>Continuer ${d.ic('arrow-right')}</button></div>` : '';
      if (e.type === 'autoexplication') return `<p class="learn-eyebrow">Comprendre l’exemple</p><p class="learn-why">${d.ic('lightbulb')} Expliquer pourquoi une étape est juste aide à la retenir.</p>
        <h2 class="learn-q">Quel principe justifie la dernière étape : « ${d.esc(e.etape)} » ?</h2>${ch}${fb}`;
      return `<p class="learn-eyebrow">À toi de compléter</p><p class="learn-why">${d.ic('steps')} Le même raisonnement, avec une étape en moins.</p>
        <ol class="learn-fade">${e.etapes.map((x) => `<li>${d.esc(x)}</li>`).join('')}<li class="fade-gap">?</li></ol><h2 class="learn-q">Quelle est l’étape qui manque ?</h2>${ch}${fb}`;
    }
    if (e.type === 'epuise') return `<p class="learn-eyebrow">${ENS_LABEL[e.ens] || ''}</p><h2 class="learn-q">Plus de question de réserve ici</h2>
      <p class="learn-text">Arbor n’invente pas de question quand les ressources vérifiées sont épuisées. La notion est marquée <b>à reprendre</b>${d.compte ? ' ; tu peux aussi en parler avec Pousse.' : '.'}</p>
      <div class="learn-actions"><button type="button" class="btn" data-learn="next">Continuer ${d.ic('arrow-right')}</button></div>`;
    const b = Parcours.bilan(S.st);
    const ligne = (k, l) => { const x = b.par[k]; return `<li><span>${l}</span><b class="num">${x ? `${x.juste}/${x.total}` : '–'}</b></li>`; };
    return `<p class="learn-eyebrow">Bilan</p><h2 class="learn-q">${b.aReprendre ? 'Notion à reprendre' : 'Notion appliquée et transférée'}</h2>
      <ul class="learn-sum">${ligne('comprehension', 'Compréhension')}${ligne('application', 'Application')}${ligne('transfert', 'Transfert')}</ul>
      <p class="learn-text">${b.aReprendre ? `Ce qui reste fragile reviendra en révision.${b.epuise.length ? ` Réserve épuisée : ${b.epuise.join(', ')}.` : ''}` : 'La mémoire se confirme ensuite par les révisions espacées : deux rappels justes à au moins 7 jours d’écart.'}</p>
      ${b.p != null ? `<p class="learn-est">${d.ic('chart-line-up')} Maîtrise estimée : <b class="num">${Math.round(b.p * 100)} %</b>${b.positionnement === 'reussi' ? ' · bases vérifiées, explication épargnée' : b.positionnement === 'echoue' ? ' · bases à reprendre, explication simple suivie' : ''}. <span class="muted">Une estimation à partir de tes réponses, pas encore une preuve : elle se confirme dans le temps.</span></p>` : ''}
      ${!S.demo && d.rappelJour && !S.rappel ? ((S.rappel = true), d.rappelJour(S.view.sid, S.view.nid), '') : ''}
      <p class="muted small">${S.demo ? 'Démonstration : rien n’a été enregistré.' : 'Tes réponses sont enregistrées sur cet appareil comme preuves datées. La notion revient en révision aujourd’hui même, un peu plus tard.'}</p>
      <div class="learn-actions"><a class="btn" href="${d.back(S.view)}">Terminer</a></div>`;
  }

  function paint(app, d) {
    try { if (localStorage.getItem('arbor:learn-focus') === '1' && !focusOn()) document.documentElement.classList.add('learn-focus'); } catch (x) { /* rien */ }
    const e = Parcours.courant(S.st);
    if (e.type === 'item') S.lastEns = e.ens;
    const idx = Math.max(0, ETAPES.findIndex(([k]) => k === etapeCourante(e)));
    app.innerHTML = `<section class="learn">${rail(e, d)}<article class="learn-stage card" aria-live="polite">${barre(idx / (ETAPES.length - 1))}${stage(e, d)}</article>${window.V2 && V2.on() ? details(d) : ''}</section>`;
    if (window.Visuels) Visuels.brancher(app);
    const f = app.querySelector('[autofocus]'); if (f) f.focus({ preventScroll: cleDe(e) !== vu.cle });
    enchainer(app, S.key + '|' + cleDe(e), idx / (ETAPES.length - 1));
    bind(app, d);
    const tf = app.querySelector('[data-learn-tool="focus"]'); if (tf) tf.onclick = () => { setFocus(!focusOn()); paint(app, d); };
    const tc = app.querySelector('[data-learn-tool="cp"]'); if (tc) tc.onclick = () => cpOpen(d, tc);
  }

  /* ---------- Mode focus : l'écran ne garde que la notion (barre latérale et barre du haut masquées) ---------- */
  const focusOn = () => document.documentElement.classList.contains('learn-focus');
  function setFocus(on) {
    document.documentElement.classList.toggle('learn-focus', on);
    try { localStorage.setItem('arbor:learn-focus', on ? '1' : ''); } catch (e) { /* rien */ }
  }
  addEventListener('hashchange', () => { if (!/^#\/apprendre\//.test(location.hash)) { document.documentElement.classList.remove('learn-focus'); cpClose(); } });
  addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    if (document.getElementById('learnCp') && !document.getElementById('learnCp').hidden) { cpClose(true); return; }
    if (focusOn() && !document.querySelector('.modal-bg.show, dialog[open]')) { setFocus(false); const b = document.querySelector('[data-learn-tool="focus"]'); if (b) { b.setAttribute('aria-pressed', 'false'); b.innerHTML = b.innerHTML.replace('Quitter le plein écran', 'Plein écran'); } }
  });

  /* ---------- Compagnon contextuel : un panneau à côté de la notion en cours ----------
     Il cherche d'abord dans le sujet de la notion, puis dans les autres cours, numérote ses sources,
     et (avec un compte) demande une explication fondée sur ces seuls passages. Sans source : il le dit. */
  let cpFrom = null;
  function cpClose(restore) {
    const el = document.getElementById('learnCp'); if (!el || el.hidden) return;
    el.classList.remove('open'); el.hidden = true;
    if (restore && cpFrom && document.contains(cpFrom)) cpFrom.focus();
  }
  function cpOpen(d, from) {
    cpFrom = from || null;
    let el = document.getElementById('learnCp');
    if (!el) {
      el = document.createElement('aside'); el.id = 'learnCp'; el.className = 'learn-cp';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-labelledby', 'learnCpH');
      document.body.appendChild(el);
    }
    const notion = S.fiche.meta.notion;
    el.innerHTML = `<header class="lcp-h"><span class="lcp-seed" aria-hidden="true">${d.ic('plant', true)}</span>
        <div><h2 id="learnCpH">Compagnon Arbor</h2><p>Sur « ${d.esc(notion)} »</p></div>
        <button type="button" class="icon-btn" data-lcp="close" aria-label="Fermer le compagnon">${d.ic('x')}</button></header>
      <form class="lcp-ask"><label class="sr-only" for="lcpQ">Ta question</label>
        <textarea id="lcpQ" class="input" name="q" rows="2">Explique-moi ${d.esc(notion)} avec un exemple</textarea>
        <button class="btn">${d.ic('paper-plane-tilt')}Demander</button></form>
      <div class="lcp-chips">${['Pourquoi est-ce important ?', 'Quelle erreur fait-on souvent ?', 'Donne-moi un autre exemple'].map((x) => `<button type="button" class="lcp-chip" data-lcp-q="${d.esc(x)}">${d.esc(x)}</button>`).join('')}</div>
      <div class="lcp-out" aria-live="polite"><p class="lcp-hint">${d.ic('book-open')} Le compagnon répond seulement à partir de tes cours et cite ses sources.</p></div>`;
    el.hidden = false; requestAnimationFrame(() => el.classList.add('open'));
    const f = el.querySelector('form'), ta = el.querySelector('textarea');
    el.querySelector('[data-lcp="close"]').onclick = () => cpClose(true);
    el.querySelectorAll('[data-lcp-q]').forEach((b) => { b.onclick = () => { ta.value = `${b.dataset.lcpQ} (${notion})`; f.requestSubmit(); }; });
    f.onsubmit = (ev) => { ev.preventDefault(); cpAsk(d, el, ta.value.trim(), notion); };
    ta.focus(); ta.select();
  }
  async function cpAsk(d, el, q, notion) {
    const out = el.querySelector('.lcp-out');
    if (!q) return;
    const st = d.state ? d.state() : null;
    let res = st && window.Spaces ? Spaces.chercher(st, `${q} ${notion}`) : [];
    // sources du sujet en cours d'abord
    if (S.view && S.view.sid) res = [...res.filter((r) => r.s.id === S.view.sid), ...res.filter((r) => r.s.id !== S.view.sid)];
    res = res.slice(0, 5);
    const srcs = res.map((r, i) => `<li><span class="lcp-n">${i + 1}</span><a href="#/s/${r.s.id}/${r.n.id}">${d.esc(r.s.title)} › <b>${d.esc(r.n.title)}</b></a>${r.extrait ? `<q>${d.esc(r.extrait)}</q>` : ''}</li>`).join('');
    if (!res.length) {
      out.innerHTML = `<div class="lcp-card"><p><b>${d.ic('info')} Rien dans tes cours sur cette question.</b></p><p>Le compagnon ne répond qu’à partir de sources. ${S.demo ? 'Cette démonstration n’a pas de cours derrière elle : l’explication à l’écran est sa seule source.' : 'Ajoute un document dans Explorer pour l’alimenter.'}</p>${S.demo ? '' : `<a class="btn sm ghost" href="#/explorer">${d.ic('compass')}Ajouter une source</a>`}</div>`;
      return;
    }
    out.innerHTML = `<p class="lcp-label">${res.length} source${res.length > 1 ? 's' : ''} dans tes cours</p><ol class="lcp-srcs">${srcs}</ol>${d.compte ? `<p class="lcp-wait">${d.ic('hourglass')} Le compagnon lit ces passages…</p>` : `<p class="lcp-hint">${d.ic('info')} Avec un compte, le compagnon rédige aussi une explication à partir de ces passages.</p>`}`;
    if (!d.compte || !window.Universel) return;
    try {
      const r = await Universel.compagnon(q, res, `Parcours en cours sur « ${notion} »`);
      const w = out.querySelector('.lcp-wait'); if (w) w.remove();
      const num = (c) => { const i = c.ref ? res.findIndex((x) => x.s.id === c.ref.sid && x.n.id === c.ref.nid) : -1; return i >= 0 ? i + 1 : null; };
      out.insertAdjacentHTML('afterbegin', r.repond
        ? `<article class="lcp-card lcp-ai"><p class="lcp-label">${d.ic('sparkle')} Réponse fondée sur tes cours</p><p>${d.esc(r.reponse)}</p>
            ${(r.citations || []).map((c) => `<blockquote>${d.esc(c.extrait)}${num(c) ? ` <sup class="lcp-n">${num(c)}</sup>` : ''}</blockquote>`).join('')}
            ${r.exercice ? `<div class="lcp-ex"><b>${d.ic('barbell')} À toi</b><p>${d.esc(r.exercice)}</p>${r.attendu ? `<details><summary>Réponse attendue</summary><p>${d.esc(r.attendu)}</p></details>` : ''}</div>` : ''}</article>`
        : `<article class="lcp-card"><p><b>${d.ic('info')} Information absente de tes sources</b></p><p>${d.esc(r.absent || '')}</p></article>`);
    } catch (x) {
      const w = out.querySelector('.lcp-wait'); if (w) w.outerHTML = `<p class="lcp-err">${d.ic('warning-circle')} ${d.esc(x.message)}</p>`;
    }
  }

  /* ---------- Motion pédagogique (docs/motion-design-system.md, § 4) ----------
     Le mouvement sert la continuité du parcours, jamais la décoration :
     - nouvelle étape : la carte revient en haut de l'écran (sinon on arrive au milieu de la question sur téléphone),
       le focus va sur la question (clavier, lecteur d'écran), le contenu entre en léger décalé, la barre avance ;
     - réponse : le retour apparaît sous les choix, la réponse fausse choisie secoue une fois, la bonne s'éclaire.
     Mode calme et « réduire les animations » : mêmes repères (défilement instantané, focus, couleurs), sans mouvement. */
  let vu = { cle: null, p: 0, fb: false };
  const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('calm');
  const cleDe = (e) => [e.type, e.ens || '', e.item ? (e.item.id || e.item.q || '') : '', e.etape || '', String(e.texte || e.q || '').slice(0, 48)].join(':');
  // bas de la zone réellement visible : la barre de navigation du bas flotte au-dessus du contenu sur téléphone
  const basVisible = () => { const n = document.querySelector('.bottom-nav'); const r = n && n.getBoundingClientRect(); return r && r.height && getComputedStyle(n).display !== 'none' && r.top < innerHeight ? r.top : innerHeight; };
  const barre = (p) => `<div class="learn-progress" aria-hidden="true"><span style="--p1:${p.toFixed(3)}"></span></div>`;
  function enchainer(app, cle, p) {
    const st = app.querySelector('.learn-stage'); if (!st) return;
    const fb = !!st.querySelector('.learn-fb');
    const premiere = vu.cle == null || cle.split('|')[0] !== vu.cle.split('|')[0];
    const nouvelle = cle !== vu.cle;
    if (nouvelle && !premiere) window.scrollTo({ top: 0, behavior: 'instant' }); // une nouvelle étape se lit depuis le haut
    const bar = st.querySelector('.learn-progress');
    if (bar) bar.firstElementChild.style.setProperty('--p0', (premiere ? p : vu.p).toFixed(3));
    if (nouvelle && !premiere) {
      if (bar && p !== vu.p) bar.classList.add('mo-move');
      st.classList.add('mo-step');
      const top = st.getBoundingClientRect().top, marge = parseFloat(getComputedStyle(st).scrollMarginTop) || 0;
      if (top < marge - 1 || top > innerHeight * 0.55) st.scrollIntoView({ block: 'start', behavior: calme() ? 'auto' : 'smooth' });
      if (!st.querySelector('[autofocus]')) {
        const h = st.querySelector('.learn-q') || st.querySelector('.learn-eyebrow');
        if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
      }
    } else if (!nouvelle && fb && !vu.fb) {
      st.querySelectorAll('.learn-fb, .learn-choice.ko, .learn-choice.ok').forEach((x) => x.classList.add('mo-just'));
      // le retour et son bouton « Continuer » doivent tenir au-dessus de la barre de navigation flottante (téléphone)
      const feuille = st.querySelector('.learn-fb');
      // téléphone (V2) : le retour est une feuille fixe en bas ; on remonte les réponses pour qu'aucune ne reste dessous
      if (getComputedStyle(feuille).position === 'fixed') {
        const bons = [...st.querySelectorAll('.learn-choice.ok, .learn-choice.ko')], haut = innerHeight - feuille.offsetHeight - 24;
        const b = Math.max(0, ...bons.map((x) => x.getBoundingClientRect().bottom));
        if (b > haut) window.scrollBy({ top: b - haut, behavior: calme() ? 'auto' : 'smooth' });
        vu = { cle, p, fb }; return;
      }
      const r = feuille.getBoundingClientRect(), bas = basVisible();
      if (r.bottom > bas) window.scrollBy({ top: Math.min(r.bottom - bas + 12, r.top - (parseFloat(getComputedStyle(st).scrollMarginTop) || 0)), behavior: calme() ? 'auto' : 'smooth' });
    }
    vu = { cle, p, fb };
  }

  /* ---------- Mode actif sans fiche (js/pedagogie/actif.js) ---------- */
  let A = null;
  function actif(app, view, d, node) {
    A = { view, node, etapes: ModeActif.generer(node, d.notions ? d.notions(view.sid) : []), i: 0, fb: null, justes: 0, total: 0 };
    peindreActif(app, d);
  }
  function peindreActif(app, d) {
    const e = A.etapes[A.i], n = A.node, fb = A.fb;
    const suite = `<div class="learn-actions"><button type="button" class="btn" data-a="next" autofocus>Continuer ${d.ic('arrow-right')}</button></div>`;
    let corps = '';
    if (e.type === 'rappel') {
      corps = `<p class="learn-eyebrow">D’abord, de mémoire</p><h2 class="learn-q">${d.esc(e.q)}</h2>
        ${fb ? `<div class="learn-fb non_note" role="status"><b>Ce que tu as retrouvé</b><p class="fb-ok">${d.ic('check-circle')} ${fb.couverture.couverts} idée${fb.couverture.couverts > 1 ? 's' : ''} clé${fb.couverture.couverts > 1 ? 's' : ''} sur ${fb.couverture.total} (estimation par mots-clés, pas une note).</p>${fb.couverture.manquants.length ? `<p class="fb-gap">${d.ic('arrow-bend-down-right')} À retrouver dans le texte : ${fb.couverture.manquants.slice(0, 3).map(d.esc).join(' ; ')}.</p>` : ''}${suite}</div>`
          : `<form class="learn-free" data-a-form><textarea class="input" name="r" rows="4" placeholder="Même quelques mots : chercher dans sa mémoire fait déjà apprendre." aria-label="Ce que tu sais"></textarea><div class="learn-actions"><button class="btn">Comparer avec le cours</button><button type="button" class="btn ghost" data-a="skip">Je ne sais rien encore</button></div></form>`}`;
    } else if (e.type === 'texte') {
      corps = `<p class="learn-eyebrow">Le cours</p><h2 class="learn-q">${d.esc(n.title)}</h2>${e.texte ? `<p class="learn-text">${d.esc(e.texte)}</p>` : ''}
        ${e.points.length ? `<div class="learn-key"><ul>${e.points.map((x) => `<li>${d.esc(x)}</li>`).join('')}</ul></div>` : ''}
        <div class="learn-actions"><button type="button" class="btn" data-a="next">Je m’exerce ${d.ic('arrow-right')}</button></div>`;
    } else if (e.type === 'pourquoi') {
      const r = fb && FicheCorrection.retour({ outcome: fb.outcome, attendu: fb.attendu }, {}, {});
      corps = `<p class="learn-eyebrow">Explique</p><h2 class="learn-q">${d.esc(e.q)}</h2>
        ${fb ? `<div class="learn-fb ${fb.outcome}" role="status"><b>${r.titre}</b>${fb.outcome === 'juste' ? `<p class="fb-ok">${d.ic('check-circle')} D’après le cours : ${d.esc(e.attendu)}.</p>` : `<p class="fb-gap">${d.ic('arrow-bend-down-right')} D’après le cours : ${d.esc(e.attendu)}.</p>`}<p class="fb-next">${d.ic('arrow-right')} ${fb.outcome === 'juste' ? 'On continue.' : 'Elle reviendra en révision.'}</p>${suite}</div>`
          : `<form class="learn-short" data-a-form><input class="input" name="r" autocomplete="off" placeholder="Parce que…" aria-label="Ta réponse" /><button class="btn">Valider</button></form>`}`;
    } else if (e.type === 'discrimination') {
      corps = `<p class="learn-eyebrow">Ne pas confondre</p><h2 class="learn-q">Cette phrase parle de quelle notion ?</h2><blockquote class="learn-quote">${d.esc(e.phrase)}</blockquote>
        <div class="learn-choices">${e.choix.map((c, i) => { const etat = !fb ? '' : i === e.juste ? 'ok' : fb.rep === i ? 'ko' : 'off'; return `<button type="button" class="learn-choice ${etat}" data-a="choix" data-i="${i}" ${fb ? 'disabled' : ''}><span class="lc-key">${'AB'[i]}</span>${d.esc(c)}</button>`; }).join('')}</div>
        ${fb ? `<div class="learn-fb ${fb.outcome}" role="status"><b>${fb.outcome === 'juste' ? 'Juste' : 'Pas tout à fait'}</b>${fb.outcome === 'juste' ? '' : `<p class="fb-gap">${d.ic('arrow-bend-down-right')} Elle parle de « ${d.esc(e.choix[e.juste])} ».</p>`}${suite}</div>` : ''}`;
    } else {
      if (!A.fini) { A.fini = true; if (d.rappelJour) d.rappelJour(A.view.sid, A.view.nid); }
      corps = `<p class="learn-eyebrow">Bilan</p><h2 class="learn-q">Notion travaillée activement</h2>
        <ul class="learn-sum"><li><span>Réponses justes</span><b class="num">${A.justes}/${A.total}</b></li></ul>
        <p class="learn-text">Elle revient en révision aujourd’hui même, un peu plus tard : retrouver une notion le jour où on l’a apprise aide à la retenir.</p>
        <p class="muted small">Le parcours complet (exemple concret, exemple résolu, confusions, transfert) n’est pas encore disponible pour cette notion.</p>
        <div class="learn-actions"><a class="btn" href="${d.back(A.view)}">Terminer</a></div>`;
    }
    app.innerHTML = `<section class="learn"><aside class="learn-rail"><p class="learn-eyebrow">Mode actif</p><h1 class="learn-title">${d.esc(n.title)}</h1>
      <ol class="learn-steps">${A.etapes.map((x, k) => `<li class="${k < A.i ? 'done' : k === A.i ? 'now' : ''}"><span class="ls-dot">${k < A.i ? d.ic('check') : k + 1}</span>${{ rappel: 'De mémoire', texte: 'Le cours', pourquoi: 'Explique', discrimination: 'Ne pas confondre', fin: 'Bilan' }[x.type]}</li>`).join('')}</ol></aside>
      <article class="learn-stage card" aria-live="polite">${barre(A.i / Math.max(1, A.etapes.length - 1))}${corps}</article></section>`;
    const fo = app.querySelector('[autofocus]'); if (fo) fo.focus({ preventScroll: 'actif:' + A.node.id + '|' + A.i !== vu.cle });
    enchainer(app, 'actif:' + A.node.id + '|' + A.i, A.i / Math.max(1, A.etapes.length - 1));
    const rep = (v) => {
      const c = ModeActif.corriger(e, v);
      A.fb = { ...c, rep: v };
      if (c.preuve) { A.total++; if (c.outcome === 'juste') A.justes++; d.record({ sid: A.view.sid, nid: A.view.nid, activity: 'actif', outcome: c.outcome, type: c.type, niveau: c.niveau, contexte: e.type }); }
      peindreActif(app, d);
    };
    app.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.a;
      if (k === 'next' || k === 'skip') { A.fb = null; A.i = Math.min(A.i + 1, A.etapes.length - 1); peindreActif(app, d); return; }
      if (k === 'choix') rep(Number(b.dataset.i));
    }));
    const f = app.querySelector('[data-a-form]');
    if (f) f.addEventListener('submit', (ev) => { ev.preventDefault(); const v = f.elements.r.value.trim(); if (v) rep(v); });
  }

  function enregistrer(d, preuve) {
    if (S.demo || !preuve) return;
    d.record({ sid: S.view.sid, nid: S.view.nid, activity: 'fiche', outcome: preuve.outcome, contexte: preuve.contexte, niveau: preuve.niveau, item: preuve.item_id, confusion: preuve.confusion,
      confusionLabel: preuve.confusion ? ((S.fiche.confusions || []).find((c) => c.id === preuve.confusion) || {}).libelle : undefined });
  }
  function repondre(app, d, rep) {
    const r = Parcours.repondre(S.st, rep);
    S.fb = { correction: r.correction, rep };
    enregistrer(d, r.preuve);
    paint(app, d);
  }

  function bind(app, d) {
    app.querySelectorAll('[data-learn]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.learn;
      if (k === 'sait' || k === 'sait-pas') { Parcours.ouvrir(S.st, { sait: k === 'sait' }); paint(app, d); return; }
      if (k === 'next') { S.fb = null; S.ordre = null; S.just = null; S.guide = null; Parcours.avancer(S.st); paint(app, d); return; }
      if (k === 'guide') { const r = Parcours.guider(S.st, Number(b.dataset.i)); S.guide = { ...r, rep: Number(b.dataset.i) }; paint(app, d); return; }
      if (k === 'just-choix') { S.just = { choix: Number(b.dataset.i) }; paint(app, d); return; }
      if (k === 'just-principe') return repondre(app, d, { choix: S.just.choix, principe: Number(b.dataset.i) });
      if (k === 'choix') return repondre(app, d, Number(b.dataset.i));
      if (k === 'up' || k === 'down') { const i = Number(b.dataset.i), j = k === 'up' ? i - 1 : i + 1; [S.ordre[i], S.ordre[j]] = [S.ordre[j], S.ordre[i]]; paint(app, d); return; }
      if (k === 'ordre') return repondre(app, d, S.ordre.slice());
    }));
    app.querySelectorAll('[data-learn-form]').forEach((f) => f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const v = f.elements.r.value.trim(); if (!v) return;
      if (f.dataset.learnForm === 'courte') return repondre(app, d, v);
      // explication libre : jugée par le serveur avec un compte, sinon non notée (Q6)
      let jugement = null;
      if (d.compte && d.juger) { try { jugement = await d.juger(S.fiche, Parcours.courant(S.st).item, v); } catch (e) { jugement = null; } }
      return repondre(app, d, jugement ? { jugement } : v);
    }));
  }

  window.Learn = { render, reset: () => { S = null; } };
})();
