/* Arbor 3 · mode actif sans fiche (js/pedagogie/actif.js). Lancer depuis la racine :  node tests/actif.js */
const path = require('path');
const A = require(path.join(path.resolve(__dirname, '..'), 'js/pedagogie/actif.js'));
let failed = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ' : ' + extra : ''}`); if (!ok) failed++; };

const mito = { id: 'm', title: 'Les mitochondries', notes: 'Les mitochondries produisent l’énergie de la cellule parce qu’elles réalisent la respiration cellulaire. La respiration cellulaire consomme du glucose et du dioxygène afin de fabriquer de l’ATP. Elles possèdent leur propre ADN.', keyPoints: ['Les mitochondries produisent l’ATP', 'Elles réalisent la respiration cellulaire'] };
const chloro = { id: 'c', title: 'Les chloroplastes', notes: 'Les chloroplastes réalisent la photosynthèse dans les cellules végétales. La photosynthèse fabrique du glucose et libère du dioxygène grâce à la lumière.', keyPoints: ['La photosynthèse fabrique du glucose'] };
const adn = { id: 'a', title: 'L’ADN', notes: 'L’ADN porte l’information génétique sous forme de séquences de bases.', keyPoints: [] };

const e = A.generer(mito, [mito, chloro, adn]);
const types = e.map((x) => x.type);
check('A01 l’ordre : rappel libre AVANT le texte, puis questions « pourquoi », discrimination, fin', types[0] === 'rappel' && types[1] === 'texte' && types.includes('pourquoi') && types.includes('discrimination') && types[types.length - 1] === 'fin', types.join(' '));
const pq = e.filter((x) => x.type === 'pourquoi');
check('A02 une phrase « A parce que B » devient « Pourquoi A ? », avec B comme réponse attendue', /^Pourquoi les mitochondries produisent l’énergie de la cellule \?$/.test(pq[0].q) && /respiration cellulaire/.test(pq[0].attendu), pq[0].q);
check('A03 « afin de » devient une question de but', pq.some((x) => /^Dans quel but/.test(x.q)), pq.map((x) => x.q).join(' | '));
const ok = A.corriger(pq[0], 'Parce qu’elles font la respiration cellulaire.');
check('A04 la réponse qui contient la cause est juste : une réponse construite vérifiée sans IA (niveau 3)', ok.outcome === 'juste' && ok.niveau === 3 && ok.preuve);
check('A05 une réponse sans la cause est fausse, et la cause attendue est donnée', A.corriger(pq[0], 'Je ne sais pas').outcome === 'faux' && /respiration/.test(A.corriger(pq[0], 'x').attendu));
const rap = A.corriger(e[0], 'Elles produisent de l’ATP pour la cellule.');
check('A06 le rappel libre n’est jamais une preuve : une estimation de ce qu’il couvre', rap.outcome === 'non_note' && !rap.preuve && rap.couverture.total === 2 && rap.couverture.couverts >= 1, JSON.stringify(rap.couverture));
check('A07 la voisine confusable est celle qui partage le plus de termes (chloroplastes, pas l’ADN)', A.voisine(mito, [mito, chloro, adn]) === chloro);
const dis = e.filter((x) => x.type === 'discrimination');
check('A08 discrimination : une phrase de chaque notion, sans le titre qui donnerait la réponse', dis.length === 2 && dis.every((d) => !/mitochondries|chloroplastes/i.test(d.phrase)), dis.map((d) => d.phrase).join(' | '));
check('A09 aucune voisine assez proche : pas de discrimination inventée', A.generer(adn, [adn, mito]).every((x) => x.type !== 'discrimination'));
check('A10 notion sans phrase causale : pas de question « pourquoi » inventée', A.generer(adn, []).every((x) => x.type !== 'pourquoi'));

console.log(failed ? `\n${failed} échec(s)` : '\nTous les tests passent');
process.exit(failed ? 1 : 0);
