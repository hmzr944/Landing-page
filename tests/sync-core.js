/* Règles de fusion de la synchronisation Learning (js/sync-core.js), sans navigateur.
   Lancer depuis la racine du dépôt :  node tests/sync-core.js */
const C = require('../js/sync-core.js');

let failed = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ' : ' + extra : ''}`); if (!ok) failed++; };
const clone = (x) => JSON.parse(JSON.stringify(x));
const node = (id, title, extra = {}) => ({ id, title, notes: '', explain: '', keyPoints: [], exercises: [], srs: null, status: 'todo', collapsed: false, children: [], ...extra });
const titles = (n) => [n.title, ...n.children.map(titles)].flat();
const find = (n, id) => (n.id === id ? n : n.children.map((c) => find(c, id)).find(Boolean));

function course() {
  const root = node('root0001', 'Volcans');
  root.children = [node('aaaa0001', 'Formation', { notes: 'Magma qui remonte.' }), node('bbbb0001', 'Types'), node('cccc0001', 'Risques')];
  return { id: 'sujet0001', title: 'Volcans', color: '#1E7A57', icon: 'leaf', createdAt: 1, updatedAt: 10, root };
}

// --- compteurs
check('C1 compteur : les progrès des deux appareils s’additionnent depuis la base', C.counter(10, 13, 15) === 18);
check('C2 compteur sans base (première synchro) : le plus grand, jamais le double', C.counter(undefined, 13, 15) === 15);
check('C3 statistiques du jour et calibration fusionnées comme des compteurs', (() => {
  const m = C.counters({ '2026-12-01': { reviews: 2 } }, { '2026-12-01': { reviews: 5 }, '2026-12-02': { reviews: 1 } }, { '2026-12-01': { reviews: 4 } });
  const c = C.counters({ 3: [1, 2] }, { 3: [2, 3] }, { 3: [1, 3] });
  return m['2026-12-01'].reviews === 7 && m['2026-12-02'].reviews === 1 && c[3][0] === 2 && c[3][1] === 4;
})());

// --- profil
{
  const base = { xp: 100, trophies: { a: { tier: 0, at: 5 } }, stats: { days: {}, counters: { lessons: 2 }, sessions: [{ at: 1, k: 'x' }] } };
  const l = clone(base); l.xp = 130; l.trophies.a = { tier: 1, at: 9 }; l.stats.counters.lessons = 3; l.stats.sessions.unshift({ at: 7, k: 'l' });
  const r = clone(base); r.xp = 120; r.trophies.b = { tier: 0, at: 8 }; r.stats.counters.lessons = 4; r.stats.sessions.unshift({ at: 6, k: 'r' });
  const m = C.mergeProfile(base, l, r);
  check('P1 profil : XP 100→130 ici et 100→120 ailleurs donne 150', m.xp === 150);
  check('P2 profil : trophées au palier le plus haut, union des deux appareils', m.trophies.a.tier === 1 && m.trophies.b && m.stats.counters.lessons === 5);
  check('P3 profil : historique des séances sans doublon, du plus récent au plus ancien', m.stats.sessions.map((s) => s.at).join(',') === '7,6,1');
}

// --- réglages
check('R1 réglages : la clé changée d’un seul côté gagne ; changée des deux côtés, cet appareil gagne',
  (() => { const m = C.mergeFlat({ dailyGoal: 15, newPerDay: 10, calm: false }, { dailyGoal: 20, newPerDay: 10, calm: true }, { dailyGoal: 15, newPerDay: 5, calm: false }); return m.dailyGoal === 20 && m.newPerDay === 5 && m.calm === true; })());

// --- cours
{
  const base = course();
  const l = clone(base), r = clone(base);
  l.root.children[0].notes = 'Magma qui remonte. Ajout du téléphone.';
  r.root.children.push(node('dddd0001', 'Éruptions célèbres'));
  r.root.children[1].keyPoints = ['Effusif', 'Explosif'];
  const m = C.mergeSubject(base, l, r).subject;
  check('S1 modifications de parties différentes : tout est gardé', find(m.root, 'aaaa0001').notes.includes('Ajout du téléphone') && find(m.root, 'dddd0001') && find(m.root, 'bbbb0001').keyPoints.length === 2);
}
{
  const base = course();
  const l = clone(base), r = clone(base);
  l.root.children[0].notes = 'Version écrite sur le téléphone.';
  r.root.children[0].notes = 'Version écrite sur l’ordinateur.';
  const { subject, conflicts } = C.mergeSubject(base, l, r, { when: '5 déc.' });
  const n = find(subject.root, 'aaaa0001').notes;
  check('S2 même note modifiée sur deux appareils : les deux versions sont gardées et le conflit est signalé', n.includes('téléphone') && n.includes('ordinateur') && conflicts.length === 1 && conflicts[0].field === 'notes');
}
{
  const base = course();
  const l = clone(base), r = clone(base);
  l.root.children = l.root.children.filter((c) => c.id !== 'cccc0001'); // supprimée ici, intacte ailleurs
  r.root.children = r.root.children.filter((c) => c.id !== 'bbbb0001'); // supprimée ailleurs, intacte ici
  const { subject, dropped } = C.mergeSubject(base, l, r);
  check('S3 partie supprimée d’un côté et intacte de l’autre : supprimée (et listée)', !find(subject.root, 'cccc0001') && !find(subject.root, 'bbbb0001') && dropped.length === 2);
}
{
  const base = course();
  const l = clone(base), r = clone(base);
  l.root.children = l.root.children.filter((c) => c.id !== 'cccc0001');
  r.root.children[2].notes = 'Lahars et nuées ardentes.';
  const m = C.mergeSubject(base, l, r).subject;
  check('S4 partie supprimée ici mais modifiée ailleurs : gardée (rien de nouveau n’est perdu)', find(m.root, 'cccc0001') && find(m.root, 'cccc0001').notes.startsWith('Lahars'));
}
{
  const base = course();
  base.root.children[0].srs = { s: 3, d: 5, last: 100, due: 200, reps: 1, lapses: 0 };
  const l = clone(base), r = clone(base);
  l.root.children[0].srs = { s: 6, d: 5, last: 300, due: 900, reps: 2, lapses: 0 };
  r.root.children[0].srs = { s: 25, d: 4, last: 500, due: 3000, reps: 3, lapses: 0 };
  r.root.children[0].ev = { n: 3, ok: 3, miss: 0, last: 500, recall: ['2026-12-04'] };
  l.root.children[0].ev = { n: 2, ok: 1, miss: 1, last: 300, recall: ['2026-12-03'] };
  base.root.children[0].ev = { n: 1, ok: 1, miss: 0, last: 100, recall: [] };
  const m = find(C.mergeSubject(base, l, r).subject.root, 'aaaa0001');
  check('S5 mémoire : la révision la plus récente l’emporte et le statut en découle', m.srs.last === 500 && m.status === 'done');
  check('S6 résumé des observations : compteurs additionnés depuis la base, jours de rappel réunis', m.ev.n === 4 && m.ev.ok === 3 && m.ev.miss === 1 && m.ev.recall.join() === '2026-12-03,2026-12-04');
}
{
  const base = course();
  const l = clone(base), r = clone(base);
  const moved = r.root.children.splice(2, 1)[0]; r.root.children[0].children.push(moved); // « Risques » déplacée sous « Formation »
  l.root.children.push(node('eeee0001', 'Surveillance'));
  const m = C.mergeSubject(base, l, r).subject;
  check('S7 déplacement d’un côté, ajout de l’autre : la partie est déplacée une seule fois, l’ajout gardé',
    find(m.root, 'aaaa0001').children.some((c) => c.id === 'cccc0001') && m.root.children.every((c) => c.id !== 'cccc0001') && find(m.root, 'eeee0001') && titles(m.root).filter((t) => t === 'Risques').length === 1);
}
{
  const base = course();
  const l = clone(base), r = clone(base);
  // déplacements croisés : A sous B ici, B sous A ailleurs → pas de boucle
  const a = l.root.children.splice(0, 1)[0]; l.root.children[0].children.push(a);
  const b = r.root.children.splice(1, 1)[0]; r.root.children[0].children.push(b);
  const m = C.mergeSubject(base, l, r).subject;
  const ids = []; (function go(n) { ids.push(n.id); n.children.forEach(go); })(m.root);
  check('S8 déplacements croisés : pas de boucle, chaque partie une seule fois', ids.length === 4 && new Set(ids).size === 4);
}
{
  const l = course(), r = course();
  l.root.children[1].notes = 'Notes du téléphone'; r.root.children.push(node('ffff0001', 'Ajoutée sur PC')); r.root.children[1].notes = 'Notes du PC';
  const { subject, conflicts } = C.mergeSubject(null, l, r);
  check('S9 première synchronisation (sans base) : union des parties, notes différentes toutes deux gardées', find(subject.root, 'ffff0001') && find(subject.root, 'bbbb0001').notes.includes('téléphone') && find(subject.root, 'bbbb0001').notes.includes('PC') && conflicts.length === 1);
}
{
  const base = course();
  const l = clone(base), r = clone(base);
  r.title = 'Volcanologie'; r.root.title = 'Volcanologie';
  const m = C.mergeSubject(base, l, r).subject;
  check('S10 titre du cours changé ailleurs seulement : repris ici', m.title === 'Volcanologie' && m.root.title === 'Volcanologie');
}
check('S11 fusion idempotente : fusionner un cours avec lui-même ne change rien', (() => { const s = course(); return C.same(C.mergeSubject(s, s, clone(s)).subject, s); })());
check('S12 deux copies indépendantes du même cours ont la même empreinte de contenu', (() => { const a = course(), b = course(); b.id = 'autre0001'; b.root.id = 'zzzz0001'; return C.contentKey(a) === C.contentKey(b) && C.hash(a) !== C.hash(b); })());

console.log(failed ? `\n${failed} test(s) en échec` : '\nTous les tests passent');
process.exit(failed ? 1 : 0);
