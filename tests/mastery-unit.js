/* États de maîtrise (js/mastery.js) sans navigateur : règles contre la fausse maîtrise.
   Lancer depuis la racine :  node tests/mastery-unit.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.resolve(__dirname, '..');
const ctx = vm.createContext({ Intl, console });
ctx.window = ctx; // comme dans le navigateur : window.SRS est visible sous le nom SRS
ctx.Flags = { on: () => false }; // Arbor 1 : « mémorisée » vaut « maîtrisée » (la pratique est testée à part)
for (const f of ['js/srs.js', 'js/mastery.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
const { Mastery } = ctx;
let failed = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ' : ' + extra : ''}`); if (!ok) failed++; };
const DAY = 86400000, NOW = new Date('2026-12-09T12:00:00Z').getTime();
// notion révisée hier avec une mémoire solide (stabilité 40 j), deux rappels justes espacés de 20 jours
const solide = (extra = {}) => ({ id: 'n', children: [], srs: { s: 40, d: 5, reps: 5, lapses: 0, last: NOW - DAY, due: NOW + 30 * DAY, lastG: 3, ...extra },
  ev: { recall: ['2026-11-18', '2026-12-08'], lastOkAt: NOW - DAY, mis: [] } });

check('MU1 mémoire solide et rappels espacés : maîtrisée', Mastery.stateOf(solide(), true, NOW) === 'mastered', Mastery.stateOf(solide(), true, NOW));
const illu = solide({ illusions: 1, illusionAt: NOW - 10 * DAY });
check('MU2 « certain » puis faux il y a 10 jours : jamais maîtrisée, même stabilité remontée', Mastery.stateOf(illu, true, NOW) === 'fragile', Mastery.stateOf(illu, true, NOW));
check('MU3 la raison affichée nomme la certitude démentie', /certain/.test(Mastery.reasonOf(illu, 'fragile', NOW)));
const ancienne = solide({ illusions: 1, illusionAt: NOW - 45 * DAY });
check('MU4 certitude démentie il y a plus de 30 jours, rappels réussis depuis : maîtrisée à nouveau', Mastery.stateOf(ancienne, true, NOW) === 'mastered');
const serres = solide(); serres.ev.recall = ['2026-12-05', '2026-12-08'];
check('MU5 deux rappels à 3 jours d’écart ne prouvent pas la maîtrise', Mastery.stateOf(serres, true, NOW) !== 'mastered', Mastery.stateOf(serres, true, NOW));
const confus = solide(); confus.ev.mis = [{ at: NOW - 1000, label: 'confond masse et poids' }];
check('MU6 une confusion repérée après le dernier succès bloque « maîtrisée »', Mastery.stateOf(confus, true, NOW) !== 'mastered');
const lecon = { id: 'n', children: [], lessonDone: true };
check('MU7 terminer une leçon ne rend jamais une notion maîtrisée', Mastery.stateOf(lecon, true, NOW) === 'seen');

console.log(failed ? `\n${failed} test(s) en échec` : '\nTous les tests passent');
process.exit(failed ? 1 : 0);
