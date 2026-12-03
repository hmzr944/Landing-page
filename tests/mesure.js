/* Arbor 3 · mesure intégrée (js/pedagogie/mesure.js). Lancer depuis la racine :  node tests/mesure.js */
const path = require('path');
const M = require(path.join(path.resolve(__dirname, '..'), 'js/pedagogie/mesure.js'));
let failed = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ' : ' + extra : ''}`); if (!ok) failed++; };
const D = 864e5, t0 = Date.UTC(2026, 11, 1);
const notion = (id, extra = {}) => ({ id, title: id, keyPoints: ['La poulie fixe change la direction de la force', 'La poulie mobile divise l’effort par deux'], ...extra });

check('S01 le tirage est déterministe : même notion, même condition', M.condition('n123') === M.condition('n123'));
const ids = Array.from({ length: 400 }, (_, i) => `notion-${i}`), nA = ids.filter((i) => M.condition(i) === 'A').length;
check('S02 le tirage est équilibré (entre 40 et 60 % de A sur 400 notions)', nA > 160 && nA < 240, `${nA} A`);
const a = notion('a'); M.demarrer(a, t0, false);
check('S03 interrupteur éteint : départ des sondes, mais aucune condition tirée', a.mesure.t0 === t0 && !a.mesure.cond);
const b = notion('b'); M.demarrer(b, t0, true);
check('S04 interrupteur allumé : la condition est tirée et enregistrée sur la notion', ['A', 'B'].includes(b.mesure.cond));
M.demarrer(a, t0 + 5 * D, false);
check('S05 un nouvel apprentissage ne repousse jamais le départ des sondes', a.mesure.t0 === t0);
check('S06 aucune sonde avant J+7', M.dues([a], t0 + 6 * D).length === 0);
const d7 = M.dues([a], t0 + 7 * D);
check('S07 à J+7 : une sonde de rétention due', d7.length === 1 && d7[0].k === 'j7');
const r = M.noter(a, 'j7', 'Elle change la direction de la force.', t0 + 7 * D);
check('S08 la sonde est notée par mots-clés : idées retrouvées sur idées clés, « retenue » dès la moitié', r.couverts === 1 && r.total === 2 && r.retenue, JSON.stringify(r));
check('S09 une sonde faite ne revient pas ; à J+30 vient la seconde', M.dues([a], t0 + 8 * D).length === 0 && M.dues([a], t0 + 30 * D)[0].k === 'j30');
check('S10 une notion sans idée clé n’a pas de sonde (rien à noter honnêtement)', M.dues([{ id: 'x', keyPoints: [], mesure: { t0 } }], t0 + 40 * D).length === 0);
// résultats par condition, et seuil fixé à l'avance
const many = [];
for (let i = 0; i < 60; i++) { const n = notion(`m${i}`, { mesure: { t0, cond: i % 2 ? 'B' : 'A' } }); M.noter(n, 'j7', i % 2 ? 'change la direction de la force' : 'je ne sais plus', t0 + 7 * D); many.push(n); }
const res = M.resultats(many);
check('S11 résultats par condition : taux de rappel à J+7, A contre B', res.taux(res.par.A.j7) === 0 && res.taux(res.par.B.j7) === 100 && res.ecartJ7 === 100);
const peu = M.resultats(many.slice(0, 10));
check('S12 moins de 20 sondes par condition : aucune conclusion annoncée', !peu.assez && peu.ecartJ7 === null);

console.log(failed ? `\n${failed} échec(s)` : '\nTous les tests passent');
process.exit(failed ? 1 : 0);
