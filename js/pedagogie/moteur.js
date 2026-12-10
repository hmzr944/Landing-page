/* Moteur d'apprentissage Arbor 3 : ce que l'apprenant sait probablement, et ce qu'Arbor lui fait faire ensuite.
   Pur et déterministe (pas de DOM, pas de réseau, pas d'IA, pas de hasard), utilisé dans le navigateur et testé par
   tests/moteur.js. Fondements et sources : docs/arbor-3-moteur.md.

   1. Estimation de la maîtrise : traçage bayésien des connaissances (BKT, Corbett et Anderson, 1995), le modèle des
      tuteurs cognitifs, repris par OATutor (UC Berkeley, CAHLR) et tutor-mcp. Chaque réponse met à jour la probabilité
      que la notion soit acquise, P(L), selon la chance de deviner (QCM) et l'erreur d'inattention.
   2. Choix de l'activité suivante (comme le sélecteur d'action de tutor-mcp) :
        P(L) < 0,30 découvrir (exemple concret puis explication) · < 0,70 s'exercer · < 0,85 consolider par un rappel
        espacé · sinon transférer à une situation nouvelle, puis entretenir (FSRS). Une révision due passe avant tout :
        on retrouve ce qu'on est en train d'oublier (récupération espacée, Dunlosky et al. 2013 ; Cepeda et al. 2006).
   3. Maîtrise avant d'avancer (Bloom 1968 ; méta-analyse de Kulik, Kulik et Bangert-Drowns 1990 ; EEF : + 5 mois) :
      une notion n'est proposée que si celles qui la précèdent dans le chapitre sont acquises (P(L) ≥ 0,85) ou
      prouvées dans le temps. Sinon, Arbor propose d'abord de consolider la notion fragile, et dit laquelle.
   4. Fausses certitudes (« certain » puis faux) : corrigées en priorité. L'effet d'hypercorrection (Butterfield et
      Metcalfe, 2001) montre qu'une erreur commise avec assurance, suivie d'un retour, est mieux corrigée ensuite.
   Une estimation n'est jamais une preuve : la maîtrise affichée reste celle des preuves (Mastery, Evidence). */
(function (root) {
  const P = {
    // P(L0) : probabilité d'avoir déjà la notion avant toute réponse, selon ce que l'apprenant a déclaré
    init: { decouvre: 0.1, bases: 0.4, inconnu: 0.2 },
    learn: 0.2,   // P(T) : chance d'apprendre à chaque occasion d'entraînement
    slip: 0.1,    // P(S) : erreur d'inattention alors que la notion est acquise
    // P(G) : chance de réussir sans savoir, selon le type de réponse
    // « aide » : réponse juste obtenue avec un indice ou un guidage du tuteur, preuve plus faible qu'une réponse seule
    guess: { qcm: 0.25, vraifaux: 0.5, construit: 0.05, rappel: 0.1, aide: 0.5, defaut: 0.2 },
    seuils: { decouvrir: 0.3, pratiquer: 0.7, consolider: 0.85, maitrise: 0.95 },
  };
  const clamp = (x) => Math.min(0.999, Math.max(0.001, x));

  /* Une observation : correct (vrai/faux), type de réponse, et si c'était une occasion d'apprendre (exercice avec
     retour) ou une simple mesure (positionnement, épreuve) : une mesure ne fait pas progresser à elle seule. */
  function observer(bkt, { correct, type = 'defaut', apprentissage = true, at = 0 } = {}) {
    const b = { p: bkt && typeof bkt.p === 'number' ? bkt.p : P.init.inconnu, n: (bkt && bkt.n) || 0, ok: (bkt && bkt.ok) || 0 };
    const g = P.guess[type] != null ? P.guess[type] : P.guess.defaut, s = P.slip;
    const pc = correct ? (1 - s) * b.p + g * (1 - b.p) : s * b.p + (1 - g) * (1 - b.p);
    let post = correct ? ((1 - s) * b.p) / pc : (s * b.p) / pc;
    if (apprentissage) post = post + (1 - post) * P.learn;
    return { p: Math.round(clamp(post) * 1000) / 1000, n: b.n + 1, ok: b.ok + (correct ? 1 : 0), at: at || (bkt && bkt.at) || 0 };
  }
  const depart = (niveau) => ({ p: P.init[niveau] != null ? P.init[niveau] : P.init.inconnu, n: 0, ok: 0, at: 0 });

  /* Type de réponse d'une observation enregistrée (journal) */
  function typeDe(o) {
    if (!o) return 'defaut';
    if (o.aide && o.aide !== 'autonome') return 'aide';
    if (o.type === 'choix' || o.type === 'qcm' || (o.activity === 'diagnostic' && !o.niveau)) return 'qcm';
    if (o.type === 'vrai_faux') return 'vraifaux';
    if (o.activity === 'rappel') return 'rappel';
    if (Number(o.niveau) >= 4 || ['reponse_courte', 'courte', 'ordre', 'explication', 'numerique', 'justifie', 'libre'].includes(o.type)) return 'construit';
    return 'defaut';
  }
  /* Une observation du journal met-elle à jour l'estimation ? (juste ou faux seulement : « partiel », « non noté »,
     « non documenté » ne disent rien de sûr) */
  function depuisObservation(bkt, o) {
    if (!o || (o.outcome !== 'juste' && o.outcome !== 'faux')) return bkt || null;
    return observer(bkt || depart('inconnu'), { correct: o.outcome === 'juste', type: typeDe(o), apprentissage: o.activity !== 'diagnostic', at: o.at || 0 });
  }

  /* Estimation d'une notion travaillée avant le moteur (pas encore de bkt) : reprise de ses réponses passées, les
     réussites puis les erreurs (prudent : la dernière impression est la moins favorable). Une mémoire prouvée dans le
     temps vaut au moins le seuil de consolidation. Marquée « reprise » pour être dite comme telle. */
  function estimation(n, prouvee) {
    if (n && n.bkt && typeof n.bkt.p === 'number') return n.bkt;
    const ev = (n && n.ev) || {}, ok = Math.min(+ev.ok || 0, 12), miss = Math.min(+ev.miss || 0, 12);
    if (!ok && !miss && !prouvee) return null;
    let b = depart('inconnu');
    for (let i = 0; i < ok; i++) b = observer(b, { correct: true, type: 'rappel' });
    for (let i = 0; i < miss; i++) b = observer(b, { correct: false, type: 'rappel' });
    if (prouvee) b = { ...b, p: Math.max(b.p, P.seuils.consolider + 0.05) };
    return { ...b, reprise: true };
  }

  /* Activité suivante pour UNE notion. n : nœud (bkt, srs, ev). ctx : { du (révision due), confusion, transfert (déjà
     réussi), prouvee (mémoire prouvée) }. Renvoie { action, libelle, pourquoi, p }. */
  const LIBELLES = {
    rappeler: 'Retrouver de mémoire', remedier: 'Lever une confusion', decouvrir: 'Découvrir avec un exemple',
    pratiquer: 'S’exercer', consolider: 'Consolider par un rappel', transferer: 'L’appliquer à un cas nouveau', entretenir: 'Entretenir',
  };
  function action(n, ctx = {}) {
    const b = estimation(n, ctx.prouvee), p = b ? b.p : null, pct = p == null ? null : Math.min(99, Math.round(p * 100)); // une estimation n'atteint jamais 100 %
    const out = (a, why) => ({ action: a, libelle: LIBELLES[a], pourquoi: why, p });
    if (ctx.du) return out('rappeler', 'La révision est due : retrouver maintenant ce qu’on commence à oublier coûte le moins et ancre le plus.');
    if (ctx.confusion) return out('remedier', `Une confusion est repérée (${ctx.confusion}) : on la travaille avant d’aller plus loin.`);
    if (ctx.fausseCertitude) return out('remedier', 'Une réponse donnée avec assurance était fausse : c’est le meilleur moment pour la corriger.');
    if (p == null || (b.n === 0 && p < P.seuils.decouvrir)) return out('decouvrir', 'Pas encore travaillée : un exemple concret, puis l’explication, avant toute question.');
    if (p < P.seuils.decouvrir) return out('decouvrir', `Maîtrise estimée à ${pct} % : on reprend avec un exemple résolu avant de s’exercer.`);
    if (p < P.seuils.pratiquer) return out('pratiquer', `Maîtrise estimée à ${pct} % : des questions variées avec un retour immédiat.`);
    if (p < P.seuils.consolider) return out('consolider', `Maîtrise estimée à ${pct} % : un rappel sans aide, plus tard, la fera tenir.`);
    if (!ctx.transfert) return out('transferer', `Maîtrise estimée à ${pct} % : reste à l’utiliser dans une situation nouvelle.`);
    return out('entretenir', `Maîtrise estimée à ${pct} %${ctx.prouvee ? ', prouvée dans le temps' : ''} : des rappels de plus en plus espacés suffisent.`);
  }

  /* Maîtrise avant d'avancer. ordre : notions d'un chapitre dans l'ordre du cours. Une notion est « acquise » si
     P(L) ≥ 0,85 ou si sa mémoire est prouvée (preuves espacées). Renvoie la première notion fragile qui précède cible,
     ou null si la voie est libre. Une notion jamais travaillée qui précède n'est pas un blocage : elle est proposée
     d'abord, dans l'ordre du cours. */
  function prerequisFragile(ordre, cible, estAcquise) {
    const i = ordre.indexOf(cible);
    for (let k = 0; k < i; k++) {
      const n = ordre[k];
      if (!estAcquise(n)) return n;
    }
    return null;
  }
  const acquise = (n, prouvee) => { const b = estimation(n, prouvee); return !!(prouvee || (b && b.p >= P.seuils.consolider)); };

  /* Bilan de calibration (métacognition, EEF ; guide IES 2007, recommandation 6) : l'apprenant sait-il ce qu'il sait ?
     obs : observations avec confidence ('sait' | 'hesite' | 'devine') et outcome. */
  function calibration(obs) {
    const avec = (obs || []).filter((o) => o && o.confidence && (o.outcome === 'juste' || o.outcome === 'faux'));
    if (avec.length < 5) return { n: avec.length, assez: false };
    const sur = avec.filter((o) => o.confidence === 'sait');
    const fausses = sur.filter((o) => o.outcome === 'faux').length;
    const doutes = avec.filter((o) => o.confidence !== 'sait');
    const sousEstime = doutes.filter((o) => o.outcome === 'juste').length;
    return { n: avec.length, assez: true, certitudes: sur.length, fausses, sousEstime, doutes: doutes.length,
      surconfiance: sur.length ? Math.round((fausses / sur.length) * 100) : 0 };
  }

  const api = { PARAMS: P, observer, depart, typeDe, depuisObservation, estimation, action, LIBELLES, prerequisFragile, acquise, calibration };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Moteur = api;
})(typeof window !== 'undefined' ? window : globalThis);
