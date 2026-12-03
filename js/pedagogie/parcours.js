/* Moteur de parcours d'une notion (Arbor 3) : exemple concret → explication → exemple résolu (débutant) → pratique
   guidée avec retour immédiat → transfert → bilan. Fondements : docs/arbor-3-recherche.md (Dunlosky 2013, Sweller 2003,
   Kalyuga 2007, Rosenshine 2012, Hattie et Timperley 2007).
   Machine à états pure et déterministe : pas de DOM, pas de réseau, pas d'IA, pas de hasard. Les règles pédagogiques
   sont ici, dans le code, et testées (tests/parcours.js) ; elles ne dépendent d'aucune consigne donnée à un modèle.

   Règles :
   R1 Ordre : un exemple concret (la situation, montrée comme un cas, sans rien faire deviner), puis l'explication,
      puis compréhension, application, transfert, bilan. La fiche est contrôlée par V-ordre-01 à 04.
   R2 Niveau déclaré, pas deviné : « je découvre » → explication simple ; « j'ai déjà des bases » → standard.
   R7 Exemple résolu (Sweller ; inversion d'expertise, Kalyuga) : pour qui découvre, une représentation « étape par
      étape » (sinon « exemple ») de la fiche est montrée juste après l'explication, avant toute question. Pour qui a
      déjà des bases, elle est omise : l'exemple résolu aide le débutant et ralentit celui qui sait déjà.
   R3 Erreur qui porte une confusion connue, pas encore traitée : remède (une autre représentation), puis la question
      de contrôle de cette confusion.
   R4 Deuxième erreur sur la notion (réussites intercalées comprises), hors confusion traitée par R3 : changement de méthode, c'est-à-dire une représentation pas encore
      montrée (d'un autre type si possible) et, si l'explication était standard, l'explication simple.
   R5 Après une erreur, une question de la réserve du même ensemble, jamais déjà posée. Réserve vide : le moteur le
      dit (« épuisée ») et passe à la suite, la notion est « à reprendre ». Il n'invente jamais de question.
   R6 Une explication libre sans jugement du serveur n'est pas notée et ne compte pas comme preuve.
   R8 Positionnement (Arbor 3) : qui déclare « j'ai déjà des bases » répond d'abord à une question d'application,
      présentée comme une mesure. Réussie : l'explication et les questions de compréhension sont épargnées (inversion
      d'expertise, Kalyuga 2007 ; placement adaptatif des tuteurs, tutor-mcp). Ratée : explication simple, puis
      exemple résolu, comme pour qui découvre ; aucune pénalité, c'est une information.
   R9 Maîtrise avant le bilan (Bloom ; seuil 0,95 des tuteurs cognitifs, OATutor) : la probabilité que la notion soit
      acquise est suivie à chaque réponse (traçage bayésien, js/pedagogie/moteur.js). Si elle reste sous 0,95 à la fin,
      jusqu'à deux questions de la réserve sont ajoutées. Le bilan donne cette estimation, jamais comme une preuve.
   R10 Exemple qui s'efface (Renkl ; Sweller et al. 2019 ; skill digital-worked-example-sequence) : après l'exemple
      résolu de R7, deux écrans. D'abord une auto-explication : « Quel principe justifie la dernière étape ? », la bonne
      réponse étant l'idée clé de la fiche la plus proche de l'étape, les autres les confusions connues. Puis le même
      raisonnement sans sa dernière étape, à retrouver. Ce sont des exercices guidés : retour immédiat, aucune preuve.
   Chaque décision est inscrite au journal (sans contenu personnel), pour la mesure. */
(function (root) {
  const req = (n, g) => (typeof module !== 'undefined' && module.exports ? require(n) : root[g]);
  const K = req('./correction.js', 'FicheCorrection');
  const M = req('./moteur.js', 'Moteur');

  const ENSEMBLES = ['comprehension', 'application', 'transfert'];
  const baseOf = (ens) => (ens === 'controle' ? 'comprehension' : String(ens).replace(/_reserve$/, ''));

  function creer(fiche, opts = {}) {
    const Q = fiche.questions || {};
    const file = [{ type: 'situation' }, { type: 'explication', niveau: null }];
    ENSEMBLES.forEach((ens) => (Q[ens] || []).forEach((q) => file.push({ type: 'item', ens, id: q.id })));
    file.push({ type: 'bilan' });
    return {
      fiche, niveau: opts.niveau || 'standard', file, pos: 0, poses: new Set(), remedies: new Set(), montrees: new Set(),
      erreurs: 0, epuise: new Set(), resultats: [], journal: [], fini: false, compte: !!opts.compte,
      bkt: M.depart('inconnu'), extra: 0, positionnement: opts.positionnement !== false,
    };
  }

  const itemPar = (st, ens, id) => {
    if (ens === 'controle') return ((st.fiche.confusions || []).find((c) => c.controle && c.controle.id === id) || {}).controle;
    return ((st.fiche.questions || {})[ens] || []).find((q) => q.id === id);
  };
  const log = (st, quoi, detail = {}) => st.journal.push({ quoi, etape: st.pos, ...detail });
  const inserer = (st, steps) => { st.file.splice(st.pos + 1, 0, ...steps); };

  /* Écran courant : tout ce qu'il faut pour l'afficher */
  function courant(st) {
    const s = st.file[st.pos], f = st.fiche;
    if (!s) return { type: 'bilan', ...bilan(st) };
    if (s.type === 'situation') return { type: 'situation', texte: f.situation.texte, question: f.situation.question_ouverture };
    if (s.type === 'explication') {
      const niv = s.niveau || st.niveau, x = (f.explication || {})[niv] || {};
      return { type: 'explication', niveau: niv, texte: x.texte, idee: f.idee_centrale, elements: f.elements_cles || [], glossaire: f.glossaire || [], raison: s.raison || null };
    }
    if (s.type === 'representation') return { type: 'representation', rep: (f.representations || []).find((r) => r.id === s.id), raison: s.raison };
    if (s.type === 'item') return { type: 'item', ens: s.ens, item: itemPar(st, s.ens, s.id), raison: s.raison || null };
    if (s.type === 'autoexplication' || s.type === 'completion') return { ...s };
    if (s.type === 'epuise') return { type: 'epuise', ens: s.ens };
    return { type: 'bilan', ...bilan(st) };
  }

  function avancer(st) {
    const suiv = st.file[st.pos + 1];
    if (suiv && suiv.type === 'bilan' && st.bkt.n > 0 && st.bkt.p < M.PARAMS.seuils.maitrise && st.extra < 2) { // R9
      const Q = st.fiche.questions || {};
      const res = ['application_reserve', 'comprehension_reserve', 'transfert_reserve'].flatMap((e) => (Q[e] || []).map((q) => ({ e, q })))
        .find((x) => !st.poses.has(x.q.id) && !st.file.some((y) => y.id === x.q.id));
      if (res) { st.extra++; inserer(st, [{ type: 'item', ens: res.e, id: res.q.id, raison: { maitrise: Math.round(st.bkt.p * 100) } }]); log(st, 'pratique_maitrise', { p: st.bkt.p }); }
    }
    if (st.pos < st.file.length - 1) st.pos++;
    if (st.file[st.pos] && st.file[st.pos].type === 'bilan') st.fini = true;
    return courant(st);
  }

  /* R2 : réponse à la question d'ouverture. sait = l'apprenant pense savoir répondre */
  function ouvrir(st, { sait } = {}) {
    st.niveau = sait ? 'standard' : 'simple';
    const ex = st.file.find((x) => x.type === 'explication' && !x.niveau);
    if (ex) ex.niveau = st.niveau;
    log(st, 'niveau', { niveau: st.niveau });
    st.bkt = M.depart(sait ? 'bases' : 'decouvre');
    if (sait && st.positionnement !== false) { // R8 : une question d'application d'abord, comme mesure
      const app = st.file.find((x) => x.type === 'item' && x.ens === 'application');
      if (app && ex) {
        st.file.splice(st.file.indexOf(app), 1);
        st.file.splice(st.file.indexOf(ex), 0, { ...app, raison: { positionnement: true } });
        log(st, 'positionnement', { item: app.id });
      }
    }
    if (!sait) { // R7
      const reps = st.fiche.representations || [];
      const r = reps.find((x) => x.type === 'etapes') || reps.find((x) => x.type === 'exemple');
      if (r && ex) {
        st.montrees.add(r.id);
        const guides = r.type === 'etapes' ? fondu(st, r) : []; // R10
        st.file.splice(st.file.indexOf(ex) + 1, 0, { type: 'representation', id: r.id, raison: { resolu: true } }, ...guides);
        log(st, 'exemple_resolu', { representation: r.id });
        if (guides.length) log(st, 'fondu', { etapes: guides.length });
      }
    }
    return avancer(st);
  }

  /* R10 : étapes d'une représentation « étapes » (« 1. … 2. … »), principe le plus proche, distracteurs */
  const decouper = (t) => String(t || '').split(/\s*\d+[.)]\s+/).map((x) => x.trim().replace(/\.$/, '')).filter(Boolean);
  const motsDe = (t) => new Set(K.norm(t).split(' ').filter((w) => w.length >= 5).map((w) => w.slice(0, 6)));
  function fondu(st, r) {
    const etapes = decouper(r.texte), f = st.fiche, cles = f.elements_cles || [], confs = (f.confusions || []).map((c) => c.libelle).filter(Boolean);
    if (etapes.length < 3 || !cles.length || !confs.length) return [];
    const derniere = etapes[etapes.length - 1], md = motsDe(derniere);
    const score = (c) => [...motsDe(c)].filter((w) => md.has(w)).length;
    const principe = [...cles].sort((a, b) => score(b) - score(a))[0];
    const melange = (arr, graine) => arr.map((x, i) => ({ x, k: (i * 7 + graine) % 5 })).sort((a, b) => a.k - b.k).map((o) => o.x);
    const choixP = melange([principe, ...confs.slice(0, 2)], etapes.length);
    const autres = [confs[0], (f.representations || []).find((x) => x.type === 'contre_exemple')?.texte?.split(/[:.]/)[0]].filter(Boolean);
    const choixE = melange([derniere, ...autres.slice(0, 2)], etapes.length + 1);
    return [
      { type: 'autoexplication', id: `${r.id}-ae`, etape: derniere, choix: choixP, juste: choixP.indexOf(principe) },
      { type: 'completion', id: `${r.id}-co`, etapes: etapes.slice(0, -1), choix: choixE, juste: choixE.indexOf(derniere) },
    ];
  }
  /* Réponse à un écran guidé de R10 : retour immédiat, aucune preuve ; une erreur garde la bonne réponse visible */
  function guider(st, i) {
    const s = st.file[st.pos];
    if (!s || (s.type !== 'autoexplication' && s.type !== 'completion')) throw new Error('aucun exercice guidé en cours');
    const juste = Number(i) === s.juste;
    log(st, 'guide', { ecran: s.type, juste });
    return { juste, attendu: s.choix[s.juste] };
  }

  function representationNouvelle(st, preferTypeDiff) {
    const reps = st.fiche.representations || [];
    const vues = reps.filter((r) => st.montrees.has(r.id));
    const libres = reps.filter((r) => !st.montrees.has(r.id));
    if (!libres.length) return null;
    const typesVus = new Set(vues.map((r) => r.type));
    return (preferTypeDiff && libres.find((r) => !typesVus.has(r.type))) || libres[0];
  }

  /* Réponse à l'écran « item » courant. Renvoie la correction, les preuves et l'écran suivant. */
  function repondre(st, reponse) {
    const s = st.file[st.pos];
    if (!s || s.type !== 'item') throw new Error('aucune question en cours');
    const item = itemPar(st, s.ens, s.id);
    const corr = K.corriger(item, reponse, s.ens);
    st.poses.add(s.id);
    const preuve = corr.outcome === 'non_note' ? null : { item_id: s.id, ens: s.ens, contexte: corr.contexte, type: corr.type, evalue: item.evalue, outcome: corr.outcome, niveau: corr.niveau, confusion: corr.confusion };
    if (preuve) st.resultats.push(preuve);
    if (corr.outcome === 'non_note') log(st, 'non_note', { item: s.id });
    const pos = !!(s.raison && s.raison.positionnement);
    if (corr.outcome === 'juste' || corr.outcome === 'faux') {
      st.bkt = M.observer(st.bkt, { correct: corr.outcome === 'juste', type: item && item.type === 'choix' ? 'qcm' : item && item.type === 'vrai_faux' ? 'vraifaux' : 'construit', apprentissage: !pos });
    }
    if (pos) { positionner(st, corr.outcome === 'juste'); return { correction: corr, preuve }; }
    if (corr.outcome !== 'juste' && corr.outcome !== 'non_note') remedier(st, s, corr);
    return { correction: corr, preuve };
  }

  /* R8 : issue du positionnement */
  function positionner(st, reussi) {
    const reste = st.file.slice(st.pos + 1);
    if (reussi) {
      st.file = st.file.slice(0, st.pos + 1).concat(reste.filter((x) => !(x.type === 'explication' && !x.raison) && !(x.type === 'item' && x.ens === 'comprehension')));
      log(st, 'positionnement_reussi', {});
      return;
    }
    st.niveau = 'simple';
    const ex = reste.find((x) => x.type === 'explication' && !x.raison);
    if (ex) {
      ex.niveau = 'simple';
      const reps = st.fiche.representations || [];
      const r = reps.find((x) => x.type === 'etapes' && !st.montrees.has(x.id)) || reps.find((x) => x.type === 'exemple' && !st.montrees.has(x.id));
      if (r) { st.montrees.add(r.id); st.file.splice(st.file.indexOf(ex) + 1, 0, { type: 'representation', id: r.id, raison: { resolu: true } }); }
    }
    log(st, 'positionnement_echoue', { niveau: 'simple' });
  }

  function remedier(st, s, corr) {
    const conf = corr.confusion && (st.fiche.confusions || []).find((c) => c.id === corr.confusion);
    const ajout = [];
    if (conf && !st.remedies.has(conf.id)) { // R3
      st.remedies.add(conf.id);
      if (conf.remede && !st.montrees.has(conf.remede)) { ajout.push({ type: 'representation', id: conf.remede, raison: { confusion: conf.libelle } }); st.montrees.add(conf.remede); }
      if (conf.controle && !st.poses.has(conf.controle.id)) ajout.push({ type: 'item', ens: 'controle', id: conf.controle.id, raison: { controle: conf.libelle } });
      log(st, 'remede', { confusion: conf.id });
      inserer(st, ajout);
      return;
    }
    st.erreurs++;
    if (!conf && corr.outcome === 'faux') log(st, 'erreur_non_diagnostiquee', { item: s.id });
    if (st.erreurs >= 2) { // R4
      const r = representationNouvelle(st, true);
      if (r) { st.montrees.add(r.id); ajout.push({ type: 'representation', id: r.id, raison: { methode: true } }); }
      if (st.niveau === 'standard') { st.niveau = 'simple'; ajout.push({ type: 'explication', niveau: 'simple', raison: { methode: true } }); }
      log(st, 'changement_methode', { representation: r ? r.id : null, niveau: st.niveau });
      st.erreurs = 0;
    }
    // R5 : réserve du même ensemble
    const base = baseOf(s.ens), res = ((st.fiche.questions || {})[`${base}_reserve`] || []).find((q) => !st.poses.has(q.id) && !st.file.some((x) => x.id === q.id));
    if (res) ajout.push({ type: 'item', ens: `${base}_reserve`, id: res.id, raison: { reserve: true } });
    else if (!st.epuise.has(base)) { st.epuise.add(base); ajout.push({ type: 'epuise', ens: base }); log(st, 'epuisement', { ens: base }); }
    inserer(st, ajout);
  }

  function bilan(st) {
    const par = {};
    st.resultats.forEach((r) => { const k = r.contexte; par[k] = par[k] || { juste: 0, total: 0 }; par[k].total++; if (r.outcome === 'juste') par[k].juste++; });
    const dernier = (ctx) => [...st.resultats].reverse().find((r) => r.contexte === ctx);
    const reussi = (ctx) => { const d = dernier(ctx); return !!(d && d.outcome === 'juste'); };
    return {
      par, epuise: [...st.epuise], aReprendre: st.epuise.size > 0 || !reussi('application') || !reussi('transfert'),
      application: reussi('application'), transfert: reussi('transfert'), niveau: st.niveau,
      remedes: st.journal.filter((j) => j.quoi === 'remede').length, changements: st.journal.filter((j) => j.quoi === 'changement_methode').length,
      // Estimation (traçage bayésien) : une probabilité, jamais une preuve
      p: st.bkt && st.bkt.n ? st.bkt.p : null, maitriseEstimee: !!(st.bkt && st.bkt.n && st.bkt.p >= M.PARAMS.seuils.maitrise),
      positionnement: st.journal.some((j) => j.quoi === 'positionnement_reussi') ? 'reussi' : st.journal.some((j) => j.quoi === 'positionnement_echoue') ? 'echoue' : null,
    };
  }

  const api = { creer, courant, avancer, ouvrir, repondre, guider, bilan, baseOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Parcours = api;
})(typeof window !== 'undefined' ? window : globalThis);
