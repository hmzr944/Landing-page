/* Mode actif sans fiche (Arbor 3, mission 4b) : une notion sans fiche vérifiée n'est plus seulement lue.
   Généré par règles, sans IA ni compte, à partir du texte de la notion (cours importé, notes, source ouverte) :
   1. Rappel libre d'amorce AVANT de voir le texte : « Sans regarder, écris ce que tu sais de… » (récupération,
      Roediger et Karpicke 2006 ; guide IES 2007, recommandation 5). Estimation par mots-clés, jamais une note.
   2. Le texte de la notion, avec ses points clés.
   3. Interrogation élaborative tirée des phrases causales du texte (« parce que », « donc », « afin de », « permet
      de ») : « Pourquoi… ? » (Dunlosky et al. 2013 ; guide IES 2007, recommandation 7). Corrigée par les mots porteurs
      de la cause attendue : une réponse construite vérifiable sans IA.
   4. Discrimination entre deux notions voisines qui partagent des termes : « Cette phrase parle de A ou de B ? ».
      C'est le cas où l'entrelacement aide le plus (Brunmair et Richter 2019 ; skill study-strategy-selector).
   Pur et déterministe : tests/actif.js. Le message honnête reste : le parcours complet n'est pas encore disponible. */
(function (root) {
  const req = (n, g) => (typeof module !== 'undefined' && module.exports ? require(n) : root[g]);
  const K = req('./correction.js', 'FicheCorrection');
  const nettoyer = (t) => String(t || '').replace(/==/g, '').replace(/\*\*/g, '').replace(/^#+\s*/gm, '').replace(/\s+/g, ' ').trim();
  const phrases = (t) => nettoyer(t).split(/(?<=[.!?…])\s+(?=[A-ZÀ-Ý«"(])/u).map((x) => x.trim()).filter((x) => x.length >= 25 && x.length <= 320);
  const sansPoint = (x) => x.replace(/[.!?…]+$/, '').trim();
  const minus = (x) => (x ? x.charAt(0).toLowerCase() + x.slice(1) : x);

  /* Questions « pourquoi » : la cause (ou le but, la conséquence) devient la réponse attendue */
  const MOTIFS = [
    { re: /^(.{12,}?)\s*,?\s+parce qu(?:e|’|')\s*(.{8,})$/i, q: (a) => `Pourquoi ${minus(a)} ?` },
    { re: /^(.{12,}?)\s*,?\s+car\s+(.{8,})$/i, q: (a) => `Pourquoi ${minus(a)} ?` },
    { re: /^(.{12,}?)\s*,?\s+afin d(?:e|’|')\s*(.{8,})$/i, q: (a) => `Dans quel but ${minus(a)} ?` },
    { re: /^(.{12,}?)\s*,?\s+(?:ce qui|cela)\s+(?:permet|explique|entraîne|provoque)\s+(.{8,})$/i, q: (a) => `Qu’est-ce que cela entraîne : ${minus(a)} ?` },
    { re: /^(.{12,}?)\s*,\s*(?:donc|c’est pourquoi|c'est pourquoi)\s+(.{8,})$/i, q: (a) => `Qu’est-ce qui en découle : ${minus(a)} ?` },
    { re: /^(.{6,}?)\s+permet(?:tent)? d(?:e|’|')\s*(.{8,})$/i, q: (a) => `À quoi sert ${minus(a)} ?` },
  ];
  function pourquoi(texte, max = 2) {
    const out = [];
    for (const ph of phrases(texte)) {
      for (const m of MOTIFS) {
        const r = sansPoint(ph).match(m.re);
        if (r && r[1].split(' ').length >= 3) { out.push({ type: 'pourquoi', q: m.q(r[1]), attendu: r[2], source: ph }); break; }
      }
      if (out.length >= max) break;
    }
    return out;
  }

  /* Mots porteurs d'une notion (pour trouver une voisine confusable) */
  const VIDES = new Set(['dans', 'avec', 'pour', 'plus', 'moins', 'sont', 'elle', 'elles', 'cette', 'entre', 'leur', 'leurs', 'mais', 'donc', 'comme', 'aussi', 'tout', 'tous', 'sans', 'sous', 'vers', 'dont', 'peut', 'fait', 'faire', 'notion', 'importante', 'cours', 'exemple', 'concret', 'expliquee']);
  const mots = (t) => new Set(K.norm(t).split(' ').filter((w) => w.length >= 5 && !VIDES.has(w)));
  const texteDe = (n) => [n.notes, (n.keyPoints || []).join('. '), n.explain].filter(Boolean).join(' ');
  function voisine(n, autres) {
    const a = mots(texteDe(n));
    let best = null, score = 0;
    (autres || []).forEach((m) => {
      if (!m || m === n || m.id === n.id) return;
      const b = mots(texteDe(m)); let k = 0; b.forEach((w) => { if (a.has(w)) k++; });
      if (k > score) { score = k; best = m; }
    });
    return score >= 2 ? best : null;
  }
  /* Une phrase de A et une de B qui ne citent pas le titre de leur propre notion (sinon la réponse est donnée) */
  function discrimination(n, v) {
    if (!v) return [];
    const sans = (ph, titre) => !K.norm(ph).includes(K.norm(titre)) && ph.length <= 220;
    const pa = phrases(texteDe(n)).find((ph) => sans(ph, n.title)), pb = phrases(texteDe(v)).find((ph) => sans(ph, v.title));
    return [pa && { type: 'discrimination', phrase: pa, choix: [n.title, v.title], juste: 0 }, pb && { type: 'discrimination', phrase: pb, choix: [n.title, v.title], juste: 1 }].filter(Boolean);
  }

  /* Les étapes du mode actif pour une notion. autres : les autres notions du même cours. */
  function generer(n, autres = []) {
    const kp = (n.keyPoints || []).filter(Boolean).slice(0, 4);
    const criteres = kp.length ? kp : phrases(texteDe(n)).slice(0, 3);
    const etapes = [];
    if (criteres.length) etapes.push({ type: 'rappel', q: `Sans regarder, écris ce que tu sais déjà de « ${n.title} ».`, criteres });
    etapes.push({ type: 'texte', texte: nettoyer(n.notes || n.explain || ''), points: kp });
    pourquoi(texteDe(n)).forEach((x) => etapes.push(x));
    discrimination(n, voisine(n, autres)).forEach((x) => etapes.push(x));
    etapes.push({ type: 'fin' });
    return etapes;
  }

  /* Correction d'une étape. rappel : estimation, jamais une preuve ; pourquoi : couverture de la cause attendue ;
     discrimination : choix. Renvoie { outcome, preuve (bool), couverture?, attendu } */
  function corriger(e, reponse) {
    if (e.type === 'rappel') {
      const cv = K.couverture(e.criteres, reponse);
      return { outcome: 'non_note', preuve: false, couverture: cv, attendu: e.criteres.join(' ; ') };
    }
    if (e.type === 'pourquoi') {
      const cv = K.couverture([e.attendu], reponse);
      return { outcome: cv.couverts ? 'juste' : 'faux', preuve: true, type: 'courte', niveau: cv.couverts ? 3 : 0, attendu: e.attendu };
    }
    if (e.type === 'discrimination') {
      const ok = Number(reponse) === e.juste;
      return { outcome: ok ? 'juste' : 'faux', preuve: true, type: 'vrai_faux', niveau: ok ? 2 : 0, attendu: e.choix[e.juste] };
    }
    return { outcome: 'non_note', preuve: false };
  }

  const api = { generer, corriger, pourquoi, voisine, discrimination, phrases };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ModeActif = api;
})(typeof window !== 'undefined' ? window : globalThis);
