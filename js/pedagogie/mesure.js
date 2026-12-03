/* Mesure intégrée (Arbor 3, mission 4a) : Arbor fait-il vraiment mieux apprendre ?
   Plan intra-sujet, randomisé par notion : chaque apprenant sert de propre témoin, notion par notion, ce qui donne un
   résultat avec quelques dizaines d'utilisateurs là où une comparaison entre groupes en demanderait des centaines.
   1. Tirage (seulement si l'interrupteur « mesure_ab » est allumé, éteint par défaut) : chaque notion reçoit une
      condition, A (lecture seule, l'ancienne méthode) ou B (mode actif). Déterministe à partir de l'identifiant de la
      notion, enregistré sur la notion, jamais montré à l'apprenant.
   2. Sondes de rétention différée à J+7 et J+30 après le premier apprentissage : rappel libre sans indice, noté par
      mots-clés. Hors du calcul FSRS et de l'estimation de maîtrise, pour ne fausser ni le planning ni le moteur.
   3. Résultats locaux par condition, avec la taille d'échantillon. Seuils fixés AVANT de regarder les données :
      une différence n'est annoncée qu'avec au moins 20 sondes par condition.
   Rien ne quitte l'appareil. Tests : tests/mesure.js. */
(function (root) {
  const req = (n, g) => (typeof module !== 'undefined' && module.exports ? require(n) : root[g]);
  const K = req('./correction.js', 'FicheCorrection');
  const DAY = 864e5;
  const SONDES = [{ k: 'j7', jours: 7 }, { k: 'j30', jours: 30 }];
  const MIN_PAR_CONDITION = 20; // fixé avant toute donnée

  // Hachage FNV-1a : même notion, même condition, sur tous les appareils
  function condition(id) {
    let h = 0x811c9dc5;
    for (const c of String(id || '')) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
    return h % 2 === 0 ? 'A' : 'B';
  }
  /* Premier apprentissage d'une notion : départ des sondes. ab : interrupteur allumé. Ne réécrit jamais un départ. */
  function demarrer(n, now = Date.now(), ab = false) {
    if (!n) return null;
    n.mesure = n.mesure || {};
    if (!n.mesure.t0) n.mesure.t0 = now;
    if (ab && !n.mesure.cond) n.mesure.cond = condition(n.id);
    return n.mesure;
  }
  const criteresDe = (n) => {
    const f = n.fiche, kp = (n.keyPoints || []).filter(Boolean);
    return (f && Array.isArray(f.elements_cles) && f.elements_cles.length ? f.elements_cles : kp).slice(0, 5);
  };
  /* Sondes dues : notions apprises, avec au moins une idée clé, dont l'échéance est passée et la sonde pas faite */
  function dues(notions, now = Date.now()) {
    const out = [];
    (notions || []).forEach((n) => {
      const m = n && n.mesure;
      if (!m || !m.t0 || !criteresDe(n).length) return;
      SONDES.forEach((s) => { if (!m[s.k] && now >= m.t0 + s.jours * DAY) out.push({ n, k: s.k, jours: s.jours }); });
    });
    return out.sort((a, b) => a.n.mesure.t0 - b.n.mesure.t0);
  }
  /* Résultat d'une sonde : part des idées clés retrouvées ; « retenue » si au moins la moitié */
  function noter(n, k, texte, now = Date.now()) {
    const cv = K.couverture(criteresDe(n), texte || '');
    const r = { at: now, couverts: cv.couverts, total: cv.total, retenue: cv.total > 0 && cv.couverts / cv.total >= 0.5 };
    n.mesure = n.mesure || {}; n.mesure[k] = r;
    return r;
  }
  /* Résultats par condition (A, B, et « sans tirage ») */
  function resultats(notions) {
    const par = {};
    (notions || []).forEach((n) => {
      const m = n && n.mesure; if (!m || !m.t0) return;
      const c = m.cond || '—';
      par[c] = par[c] || { notions: 0, j7: { n: 0, ok: 0 }, j30: { n: 0, ok: 0 } };
      par[c].notions++;
      SONDES.forEach((s) => { if (m[s.k]) { par[c][s.k].n++; if (m[s.k].retenue) par[c][s.k].ok++; } });
    });
    const taux = (x) => (x.n ? Math.round((x.ok / x.n) * 100) : null);
    const A = par.A, B = par.B;
    const assez = !!(A && B && A.j7.n >= MIN_PAR_CONDITION && B.j7.n >= MIN_PAR_CONDITION);
    return { par, taux, assez, ecartJ7: assez ? taux(B.j7) - taux(A.j7) : null, min: MIN_PAR_CONDITION };
  }

  const api = { condition, demarrer, dues, noter, resultats, criteresDe, SONDES, MIN_PAR_CONDITION };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Mesure = api;
})(typeof window !== 'undefined' ? window : globalThis);
