/* Arbor 3 : moteur d'apprentissage (js/pedagogie/moteur.js). Traçage bayésien, choix de l'activité suivante,
   maîtrise avant d'avancer, calibration. Lancer depuis la racine :  node tests/moteur.js */
const path = require('path');
const M = require(path.join(path.resolve(__dirname, '..'), 'js/pedagogie/moteur.js'));
let failed = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ' : ' + extra : ''}`); if (!ok) failed++; };
const suite = (b, seq, type) => seq.reduce((x, c) => M.observer(x, { correct: c, type }), b);

// 1. Traçage bayésien (Corbett et Anderson 1995), formules identiques à OATutor et tutor-mcp
{
  const b0 = M.depart('decouvre');
  const b1 = M.observer(b0, { correct: true, type: 'qcm' });
  // P(L|juste) = 0,9×0,1 / (0,9×0,1 + 0,25×0,9) = 0,2857 ; + apprentissage : 0,2857 + 0,7143×0,2 = 0,4286
  check('M01 une réponse juste à un QCM : postérieur bayésien exact (0,429)', Math.abs(b1.p - 0.429) < 0.001, String(b1.p));
  const b2 = M.observer(b0, { correct: true, type: 'construit' });
  check('M02 une réponse construite juste pèse plus qu’un QCM juste (on devine moins)', b2.p > b1.p, `${b2.p} > ${b1.p}`);
  const bf = M.observer(M.depart('bases'), { correct: false, type: 'construit' });
  check('M03 une erreur fait baisser l’estimation', bf.p < 0.4, String(bf.p));
  const mesure = M.observer(b0, { correct: true, type: 'construit', apprentissage: false });
  check('M04 une mesure (positionnement) ne compte pas comme une occasion d’apprendre', mesure.p < b2.p);
  const qcm6 = suite(M.depart('decouvre'), [true, true, true, true, true, true], 'qcm');
  check('M05 six QCM justes d’affilée suffisent à dépasser 0,95 (seuil des tuteurs cognitifs)', qcm6.p >= 0.95, String(qcm6.p));
  const alt = suite(M.depart('decouvre'), [true, false, true, false, true, false], 'qcm');
  check('M06 une alternance juste/faux reste loin de la maîtrise', alt.p < 0.7, String(alt.p));
  check('M07 compte des réponses et des réussites', qcm6.n === 6 && qcm6.ok === 6 && alt.ok === 3);
}

// 2. Observations du journal
{
  check('M08 « partiel », « non noté », « non documenté » ne changent pas l’estimation', M.depuisObservation({ p: 0.5, n: 1, ok: 1 }, { outcome: 'partiel' }).p === 0.5 && M.depuisObservation(null, { outcome: 'non_documente' }) === null);
  check('M09 type de réponse : choix → QCM, rappel → rappel, niveau 4 → construite', M.typeDe({ type: 'choix' }) === 'qcm' && M.typeDe({ activity: 'rappel' }) === 'rappel' && M.typeDe({ niveau: 4 }) === 'construit');
  const d = M.depuisObservation(null, { outcome: 'juste', activity: 'diagnostic' });
  check('M10 un diagnostic mesure sans faire apprendre', d.p < M.observer(M.depart('inconnu'), { correct: true, type: 'qcm' }).p);
  { // refonte pédagogique : une réponse juste obtenue avec un indice pèse moins qu'une réponse seule (OATutor : pas de crédit plein)
    const seul = M.depuisObservation({ p: 0.3, n: 1, ok: 0 }, { outcome: 'juste', activity: 'socratique' });
    const aide = M.depuisObservation({ p: 0.3, n: 1, ok: 0 }, { outcome: 'juste', activity: 'socratique', aide: 'indice' });
    check('M10b réussite aidée (indice) : estimation relevée, mais moins qu’une réussite autonome', aide.p > 0.3 && aide.p < seul.p, `${aide.p} < ${seul.p}`);
  }
}

// 3. Activité suivante (sélecteur d'action, seuils 0,30 / 0,70 / 0,85)
{
  const a = (p, ctx) => M.action(p == null ? {} : { bkt: { p, n: 3, ok: 2 } }, ctx).action;
  check('M11 jamais travaillée → découvrir (exemple puis explication)', a(null) === 'decouvrir');
  check('M12 0,2 → découvrir ; 0,5 → s’exercer ; 0,8 → consolider ; 0,9 → transférer', a(0.2) === 'decouvrir' && a(0.5) === 'pratiquer' && a(0.8) === 'consolider' && a(0.9) === 'transferer');
  check('M13 transfert déjà réussi → entretenir', a(0.97, { transfert: true }) === 'entretenir');
  check('M14 une révision due passe avant tout', a(0.97, { du: true, transfert: true }) === 'rappeler');
  check('M15 une confusion ou une fausse certitude se traite avant d’avancer', a(0.9, { confusion: 'force et travail' }) === 'remedier' && a(0.9, { fausseCertitude: true }) === 'remedier');
  const r = M.action({ bkt: { p: 0.52, n: 4, ok: 2 } });
  check('M16 chaque décision est expliquée, avec l’estimation en pourcentage', /52 %/.test(r.pourquoi) && r.libelle === 'S’exercer', r.pourquoi);
}

// 4. Maîtrise avant d'avancer (Bloom ; Kulik et al. 1990)
{
  const a = { id: 'a', bkt: { p: 0.9 } }, b = { id: 'b', bkt: { p: 0.5 } }, c = { id: 'c' };
  const ordre = [a, b, c];
  const acq = (n) => M.acquise(n, false);
  check('M17 la première notion fragile qui précède est signalée', M.prerequisFragile(ordre, c, acq) === b);
  check('M18 voie libre quand tout ce qui précède est acquis', M.prerequisFragile(ordre, b, acq) === null);
  check('M19 une mémoire prouvée dans le temps compte comme acquise, même sans estimation', M.acquise({ id: 'x' }, true) && !M.acquise({ id: 'x' }, false));
}

// 5. Calibration (métacognition)
{
  const o = (confidence, outcome) => ({ confidence, outcome });
  const c = M.calibration([o('sait', 'faux'), o('sait', 'juste'), o('sait', 'faux'), o('hesite', 'juste'), o('devine', 'faux'), o('sait', 'juste')]);
  check('M20 calibration : fausses certitudes et sous-estimations comptées', c.assez && c.fausses === 2 && c.sousEstime === 1 && c.surconfiance === 50, JSON.stringify(c));
  check('M21 moins de 5 réponses avec confiance : pas de conclusion', !M.calibration([o('sait', 'faux')]).assez);
}

// 6. Notions travaillées avant le moteur : estimation reprise des réponses passées
{
  check('M22 sans réponse ni preuve : aucune estimation (on ne prétend rien)', M.estimation({ ev: null }, false) === null);
  const prouvee = M.estimation({ ev: { ok: 2, miss: 0 } }, true);
  check('M23 mémoire prouvée dans le temps : au moins le seuil de consolidation, et marquée « reprise »', prouvee.p >= 0.85 && prouvee.reprise, JSON.stringify(prouvee));
  check('M24 une notion maîtrisée et transférée n’est jamais renvoyée à « découvrir »', M.action({ ev: { ok: 3, miss: 0 } }, { prouvee: true, transfert: true }).action === 'entretenir');
  const fragile = M.estimation({ ev: { ok: 1, miss: 3 } }, false);
  check('M25 plus d’erreurs que de réussites : estimation basse', fragile.p < 0.3, String(fragile.p));
}

// 7. Business : la même estimation à partir des preuves d'un collaborateur (OrgInsight.person)
{
  global.window = { Moteur: M };
  require(path.join(path.resolve(__dirname, '..'), 'js/org-insight.js'));
  const I = global.window.OrgInsight;
  const ev = (o, at, extra = {}) => ({ user_id: 'u1', knowledge_id: 'k1', outcome: o, at: new Date(Date.UTC(2026, 10, at)).toISOString(), activity: 'diagnostic', ...extra });
  const p = I.person('u1', [ev('faux', 1), ev('juste', 3, { activity: 'simulation', level: 4 }), ev('juste', 9, { activity: 'simulation', level: 4 })], [{ id: 'k1', title: 'Délai de retour' }]);
  check('M26 Business : chaque connaissance d’un collaborateur a son estimation, calculée sur ses preuves dans l’ordre', typeof p.items[0].p === 'number' && p.items[0].p > 0.5, String(p.items[0].p));
  const q = I.person('u1', [ev('juste', 1), ev('faux', 3, { activity: 'simulation', level: 4 })], [{ id: 'k1', title: 'Délai de retour' }]);
  check('M27 Business : une erreur récente fait baisser l’estimation', q.items[0].p < p.items[0].p, `${q.items[0].p} < ${p.items[0].p}`);
}

console.log(failed ? `\n${failed} échec(s)` : '\nTous les tests passent');
process.exit(failed ? 1 : 0);
