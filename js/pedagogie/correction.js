/* Correction d'un item de fiche, sans IA : QCM, réponse courte, mise en ordre ; Arbor 3 (fiche v2) : valeur numérique
   avec unité et marge, choix justifié par un principe, et pour l'explication libre sans compte une couverture des idées
   clés par mots-clés, montrée comme une estimation (jamais une preuve).
   Chaque correction donne aussi un retour en trois temps (Hattie et Timperley 2007 ; Shute 2008 ; skill
   ai-feedback-design-principles) : ce qui est juste, ce qui manque ou la confusion nommée, puis ce qu'on fait ensuite.
   Jamais de compliment avant une erreur, jamais la réponse à la place de l'apprenant quand une autre question suit.
   L'explication libre n'est jamais corrigée ici : sans jugement du serveur, elle n'est « pas notée » et ne produit
   aucune preuve (décision Q6).
   Niveau de preuve d'une réussite (échelle de js/evidence.js) :
   - QCM : 2 (reconnue) ; un QCM d'application vaut 3, jamais 4 (décision Q2) ;
   - réponse courte, mise en ordre : 3 (restituée) ; 4 (appliquée) si l'item évalue l'application ;
   - explication libre jugée juste par le serveur : 3, ou 4 si l'item évalue l'application.
   Contexte : la place de l'item (compréhension, application, transfert). Deux contextes d'application réussis à un
   niveau d'au moins 4 donnent « transférée » dans Evidence. */
(function (root) {
  const norm = (s) => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’'`]/g, ' ')
    .replace(/(\d),(\d)/g, '$1.$2').replace(/[^a-z0-9.]+/g, ' ').replace(/\s+/g, ' ').trim();
  const nombres = (s) => (String(s || '').replace(/(\d)[\s  ](?=\d{3}\b)/g, '$1').match(/\d+(?:[.,]\d+)?/g) || []).map((n) => Number(n.replace(',', '.')));
  const memes = (a, b) => a.length === b.length && [...a].sort().every((x, i) => x === [...b].sort()[i]);

  const typeOf = (item) => (item && item.type) || 'choix';
  const contexteOf = (ens) => (/^transfert/.test(ens) ? 'transfert' : /^application/.test(ens) ? 'application' : /^comprehension/.test(ens) ? 'comprehension' : ens === 'rappel' ? 'rappel' : ens || 'autre');

  function niveau(item, outcome) {
    if (outcome !== 'juste') return 0;
    const t = typeOf(item), app = item.evalue === 'application';
    if (t === 'choix') return app ? 3 : 2;
    return app ? 4 : 3; // réponse construite : courte, ordre, numérique, choix justifié, libre jugée
  }

  /* reponse : QCM → indice du choix ; courte → texte ; ordre → indices des étapes dans l'ordre donné ;
     libre → { jugement: { outcome, confusion? } } venu du serveur, sinon rien */
  function corriger(item, reponse, ens = '') {
    const t = typeOf(item);
    const base = { type: t, evalue: item.evalue, contexte: contexteOf(ens) };
    let outcome = 'faux', confusion = null, attendu = '';
    if (t === 'choix') {
      const c = (item.choix || [])[Number(reponse)];
      outcome = c && c.juste ? 'juste' : 'faux';
      confusion = c && !c.juste && c.confusion ? c.confusion : null;
      attendu = ((item.choix || []).find((x) => x.juste) || {}).texte || '';
    } else if (t === 'courte') {
      const r = norm(reponse), nr = nombres(reponse);
      const ok = r && (item.attendus || []).some((a) => {
        const na = nombres(a);
        if (na.length) return memes(na, nr) && norm(a).split(' ').filter((w) => !/^\d/.test(w) && w.length > 2).every((w) => r.includes(w));
        const x = norm(a);
        return r === x || (` ${r} `).includes(` ${x} `);
      });
      outcome = ok ? 'juste' : 'faux';
      attendu = (item.attendus || [])[0] || '';
    } else if (t === 'ordre') {
      const n = (item.etapes || []).length, r = Array.isArray(reponse) ? reponse.map(Number) : [];
      const exact = r.length === n && r.every((x, i) => x === i);
      outcome = exact ? 'juste' : r.length === n && r[0] === 0 && r[n - 1] === n - 1 ? 'partiel' : 'faux';
      attendu = (item.etapes || []).join(' → ');
      if (r.length === n && !exact) {
        const mal = r.map((x, i) => (x !== i ? (item.etapes || [])[x] : null)).filter(Boolean);
        return { ...base, outcome, niveau: 0, confusion: null, attendu, manque: `${mal.length} étape${mal.length > 1 ? 's' : ''} mal placée${mal.length > 1 ? 's' : ''} : « ${mal.slice(0, 2).join(' », « ')} »${mal.length > 2 ? '…' : ''}` };
      }
    } else if (t === 'numerique') {
      // « 12,5 m/s », « 12.5 », « environ 12 » : la valeur, puis l'unité si l'item en demande une
      const txt = String(reponse == null ? '' : reponse).replace(/\s+/g, ' ').trim();
      const m = txt.replace(/(\d)[\s  ](?=\d{3}\b)/g, '$1').match(/-?\d+(?:[.,]\d+)?/);
      const x = m ? Number(m[0].replace(',', '.')) : NaN, v = Number(item.valeur);
      const marge = item.marge == null ? 0 : /%$/.test(String(item.marge)) ? Math.abs(v) * parseFloat(item.marge) / 100 : Number(item.marge);
      const proche = Number.isFinite(x) && Math.abs(x - v) <= marge + 1e-9;
      const uniteDonnee = m ? norm(txt.slice(txt.indexOf(m[0]) + m[0].length)).replace(/^environ /, '') : '';
      const unites = [item.unite, ...(item.unites || [])].filter(Boolean).map(norm);
      const uniteOk = !unites.length || unites.some((u) => uniteDonnee === u || uniteDonnee.startsWith(u + ' '));
      outcome = proche && uniteOk ? 'juste' : proche ? 'partiel' : 'faux';
      attendu = `${item.valeur}${item.unite ? ' ' + item.unite : ''}`;
      if (proche && !uniteOk) return { ...base, outcome, niveau: 0, confusion: null, attendu, manque: uniteDonnee ? `l’unité attendue est « ${item.unite} »` : 'l’unité manque' };
    } else if (t === 'justifie') {
      // reponse : { choix, principe } ; la décision ET sa raison : bonne décision pour une mauvaise raison = partiel
      const r = reponse || {}, c = (item.choix || [])[Number(r.choix)], pr = (item.principes || [])[Number(r.principe)];
      const okC = !!(c && c.juste), okP = !!(pr && pr.juste);
      outcome = okC && okP ? 'juste' : okC ? 'partiel' : 'faux';
      confusion = (!okC && c && c.confusion) || (!okP && pr && pr.confusion) || null;
      attendu = `${((item.choix || []).find((x) => x.juste) || {}).texte || ''}, parce que ${((item.principes || []).find((x) => x.juste) || {}).texte || ''}`;
      if (okC && !okP) return { ...base, outcome, niveau: 0, confusion, attendu, juste: 'La décision est la bonne.', manque: 'la raison choisie ne la justifie pas' };
    } else if (t === 'libre') {
      const j = reponse && reponse.jugement;
      if (!j || !['juste', 'partiel', 'faux'].includes(j.outcome)) {
        // Sans jugement du serveur : pas de note ni de preuve, mais une estimation de ce que l'explication couvre
        const cv = couverture(item.grille || item.motscles || [], typeof reponse === 'string' ? reponse : (reponse && reponse.texte) || '');
        return { ...base, outcome: 'non_note', niveau: 0, confusion: null, attendu: item.reference || '', couverture: cv, note: 'Sans compte, une explication libre n’est pas notée : elle ne compte pas comme preuve.' };
      }
      outcome = j.outcome; confusion = j.confusion || null; attendu = item.reference || '';
    }
    return { ...base, outcome, niveau: niveau(item, outcome), confusion, attendu };
  }

  /* Couverture d'idées clés par mots-clés : chaque critère est « couvert » si au moins la moitié de ses mots porteurs
     (4 lettres ou plus, hors mots vides) apparaissent dans la réponse. Une estimation affichée comme telle. */
  const VIDES = new Set(['dans', 'avec', 'pour', 'plus', 'moins', 'sont', 'elle', 'elles', 'cette', 'entre', 'leur', 'leurs', 'mais', 'donc', 'comme', 'aussi', 'tout', 'tous', 'sans', 'sous', 'vers', 'chez', 'dont', 'etre', 'avoir', 'fait', 'faire', 'peut', 'quand', 'parce', 'ainsi', 'alors']);
  const mots = (t) => norm(t).replace(/\.(?!\d)/g, ' ').split(' ').filter(Boolean);
  const porteurs = (t) => [...new Set(mots(t).filter((w) => w.length >= 4 && !VIDES.has(w)))];
  const racine = (w) => w.replace(/(ements?|ations?|ment|ions?|ees?|es|s|e)$/, '').slice(0, 7);
  function couverture(criteres, texte) {
    const rr = new Set(mots(texte).filter((w) => w.length >= 4).map(racine));
    const res = (criteres || []).map((c) => { const ws = porteurs(c); const k = ws.filter((w) => rr.has(racine(w))).length; return { critere: c, couvert: ws.length > 0 && k / ws.length >= 0.5 }; });
    return { total: res.length, couverts: res.filter((x) => x.couvert).length, manquants: res.filter((x) => !x.couvert).map((x) => x.critere) };
  }

  /* Retour en trois temps, pour la leçon, la révision et le parcours.
     ctx : { confusionLibelle, confiance ('sait' | 'hesite' | 'devine'), suite ('reserve' | 'remede' | 'continuer'), explication } */
  function retour(corr, item = {}, ctx = {}) {
    const o = corr.outcome, fausseCertitude = o !== 'juste' && o !== 'non_note' && ctx.confiance === 'sait';
    const titre = o === 'juste' ? 'Juste' : o === 'partiel' ? 'Presque' : o === 'non_note' ? 'Non notée' : 'Pas tout à fait';
    let juste = '', manque = '', suite = '';
    if (o === 'juste') {
      juste = item.explication || (ctx.explication ? ctx.explication : 'C’est la bonne réponse.');
      suite = ctx.confiance === 'devine' || ctx.confiance === 'hesite' ? 'Tu as hésité : elle reviendra plus tard pour vérifier que c’est acquis.' : 'On continue.';
    } else if (o === 'non_note') {
      const cv = corr.couverture;
      juste = cv && cv.total ? `Ton explication couvre ${cv.couverts} idée${cv.couverts > 1 ? 's' : ''} clé${cv.couverts > 1 ? 's' : ''} sur ${cv.total} (estimation par mots-clés, pas une note).` : '';
      manque = cv && cv.manquants.length ? `À ajouter : ${cv.manquants.slice(0, 2).join(' ; ')}.` : '';
      suite = corr.note || '';
    } else {
      juste = corr.juste || '';
      manque = ctx.confusionLibelle ? `C’est une confusion fréquente : ${ctx.confusionLibelle}.` : corr.manque ? `${corr.manque.charAt(0).toUpperCase()}${corr.manque.slice(1)}.` : corr.attendu ? `Réponse attendue : ${corr.attendu}.` : '';
      suite = fausseCertitude ? 'Tu étais sûr de toi : prends le temps de lire la correction, cette question revient dans la séance.'
        : ctx.suite === 'remede' ? 'On va la regarder autrement, puis vérifier qu’elle est levée.'
        : ctx.suite === 'reserve' ? 'Une autre question pour t’exercer sur ce point.'
        : 'Elle reviendra en révision.';
    }
    return { titre, juste, manque, suite, fausseCertitude, duree: fausseCertitude ? 'longue' : 'normale' };
  }

  const api = { corriger, niveau, contexteOf, norm, nombres, couverture, retour };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FicheCorrection = api;
})(typeof window !== 'undefined' ? window : globalThis);
