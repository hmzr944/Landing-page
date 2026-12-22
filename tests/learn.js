/* Arbor 2 : écran « Apprendre une notion » (js/learn.js) dans le navigateur, sur ordinateur et téléphone.
   Démonstration (fiche d'essai fabriquée) et notion avec fiche : ordre des écrans, remède d'une confusion, preuves
   enregistrées sur la notion, refus d'une fiche non validée. Lancer :  node tests/learn.js   (Playwright requis) */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
let failed = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ' : ' + extra : ''}`); if (!ok) failed++; };
const LEVIER = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/fiches/essai-levier.json'), 'utf8'));

function etat(fiche) {
  const leaf = (id, title, extra = {}) => ({ id, title, notes: `${title} : notes.`, explain: '', keyPoints: [], exercises: [], srs: null, status: 'todo', collapsed: false, children: [], ...extra });
  const root = { id: 'rootlearn01', title: 'Physique', notes: '', explain: '', keyPoints: [], exercises: [], srs: null, status: 'todo', collapsed: false,
    children: [leaf('nlevier0001', 'Le levier', { fiche }), leaf('nsansfiche1', 'La poulie', { notes: 'Une poulie fixe change la direction de la force parce que la corde passe sur une roue qui tourne. Une poulie mobile divise l’effort par deux afin de soulever une charge lourde.', keyPoints: ['La poulie fixe change la direction de la force', 'La poulie mobile divise l’effort par deux'] })] };
  return { subjects: [{ id: 'subjlearn01', title: 'Physique', color: '#3451D1', icon: 'atom', createdAt: 1, updatedAt: Date.now(), root }],
    settings: { theme: 'light', mascot: false, newPerDay: 0 }, stats: { days: {}, calib: {} }, trophies: {}, xp: 0 };
}

(async () => {
  await new Promise((r) => server.listen(0, r));
  const URL0 = `http://localhost:${server.address().port}/index.html`;
  const browser = await chromium.launch();
  const ref = JSON.parse(JSON.stringify(LEVIER)); ref.meta.statut = 'generee_validee'; ref.meta.origine = 'serveur'; delete ref.meta.essai;
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    await ctx.addInitScript((d) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', 1); localStorage.clear(); localStorage.setItem('arbor:v1', d); localStorage.setItem('arbor:onboarded', '1'); } }, JSON.stringify(etat(ref)));
    const page = await ctx.newPage();
    const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    const tag = `${w}px`;
    const click = async (sel) => { await page.click(sel); await page.waitForTimeout(150); };
    const eyebrow = () => page.textContent('.learn-stage .learn-eyebrow');

    // Démonstration
    await page.goto(URL0 + '#/apprendre/demo'); await page.waitForSelector('.learn-stage');
    check(`L01 ${tag} démonstration : un exemple concret vient en premier (rien à deviner), étiquetée « fiche d’essai », rien n’est enregistré`, /exemple concret/i.test(await eyebrow()) && !/d’après toi/i.test(await page.textContent('.learn-stage')) && /essai/i.test(await page.textContent('.learn-rail')) && /Rien n’est enregistré/.test(await page.textContent('.learn-rail')));
    await click('[data-learn="sait-pas"]');
    check(`L02 ${tag} « je découvre » → explication simple`, /simple/i.test(await eyebrow()));
    await click('[data-learn="next"]');
    check(`L02b ${tag} puis un exemple résolu pas à pas, avant toute question (R7)`, /exemple résolu/i.test(await eyebrow()) && !(await page.$('[data-learn="choix"]')));
    await click('[data-learn="next"]');
    // R10 : auto-explication puis étape à retrouver (exercices guidés, sans preuve)
    check(`L02c ${tag} puis « quel principe justifie la dernière étape ? » (auto-explication, R10)`, /Comprendre l’exemple/.test(await eyebrow()) && /Quel principe justifie/.test(await page.textContent('.learn-q')));
    await click('[data-learn="guide"][data-i="0"]');
    check(`L02d ${tag} retour immédiat, puis l’annonce de la suite`, await page.isVisible('.learn-fb') && /une étape en moins/.test(await page.textContent('.learn-fb')));
    await click('[data-learn="next"]');
    check(`L02e ${tag} le même raisonnement sans sa dernière étape, à retrouver`, /À toi de compléter/.test(await eyebrow()) && (await page.$$('.learn-fade li')).length === 4);
    await click('[data-learn="guide"][data-i="0"]'); await click('[data-learn="next"]');
    await click('[data-learn="choix"][data-i="1"]'); // lq1 : choix porteur de la confusion c1
    check(`L03 ${tag} erreur portant une confusion : la confusion est nommée`, /confusion fréquente/.test(await page.textContent('.learn-fb')));
    await click('[data-learn="next"]');
    check(`L04 ${tag} puis son remède (contre-exemple) et la raison affichée`, /contre-exemple/i.test(await eyebrow()) && /défaire la confusion/.test(await page.textContent('.learn-why')));

    // Notion avec fiche validée : les preuves sont enregistrées sur la notion
    await page.goto(URL0 + '#/s/subjlearn01/nlevier0001'); await page.waitForTimeout(500);
    check(`L05 ${tag} la fiche d’une notion qui a un parcours propose « Apprendre cette notion »`, await page.isVisible('.learn-cta'));
    await click('.learn-cta'); await page.waitForSelector('.learn-stage');
    await click('[data-learn="sait"]');
    check(`L05b ${tag} « j’ai déjà des bases » → une question vérifie d’abord les bases (R8), avant toute explication`, /Vérifions tes bases/.test(await eyebrow()) && /si tu réussis, on passe directement/.test(await page.textContent('.learn-why')));
    let garde = 0;
    while (garde++ < 30) {
      if (await page.$('.learn-fb')) { await click('[data-learn="next"]'); continue; }
      const good = await page.$$eval('[data-learn="choix"]', () => null).catch(() => null);
      if (await page.$('[data-learn="choix"]')) {
        const i = await page.evaluate(() => { const q = document.querySelector('.learn-q').textContent; const f = JSON.parse(localStorage.getItem('arbor:v1')).subjects[0].root.children[0].fiche;
          const all = [...Object.values(f.questions).flat(), ...f.confusions.map((c) => c.controle)]; const it = all.find((x) => x.q === q); return it.choix.findIndex((c) => c.juste); });
        await click(`[data-learn="choix"][data-i="${i}"]`); continue;
      }
      if (await page.$('.learn-sum')) break;
      if (await page.$('[data-learn="next"]')) { await click('[data-learn="next"]'); continue; }
      break;
    }
    check(`L06 ${tag} parcours complet : bilan « appliquée et transférée »`, /appliquée et transférée/.test(await page.textContent('.learn-stage')));
    check(`L06b ${tag} le bilan donne la maîtrise estimée, présentée comme une estimation et pas une preuve`, /Maîtrise estimée : \d+ %/.test(await page.textContent('.learn-stage')) && /pas encore une preuve/.test(await page.textContent('.learn-stage')));
    const bkt = await page.evaluate(() => JSON.parse(localStorage.getItem('arbor:v1')).subjects[0].root.children[0].bkt);
    check(`L06c ${tag} l’estimation (traçage bayésien) est enregistrée sur la notion`, !!(bkt && bkt.n >= 2 && bkt.p > 0.5), JSON.stringify(bkt));
    const ev = await page.evaluate(() => JSON.parse(localStorage.getItem('arbor:v1')).subjects[0].root.children[0].ev);
    check(`L07 ${tag} preuves enregistrées sur la notion : application et transfert du jour`, !!(ev && ev.app && ev.app.length === 1 && ev.tr && ev.tr.length === 1), JSON.stringify(ev));

    // Notion sans fiche : mode lecture annoncé, aucun parcours inventé
    await page.goto(URL0 + '#/apprendre/subjlearn01/nsansfiche1'); await page.waitForTimeout(500);
    check(`L08 ${tag} notion sans fiche : aucun parcours inventé, mais le mode actif est proposé`, !(await page.$('.learn-stage')) && await page.isVisible('[data-actif="go"]'));
    await click('[data-actif="go"]');
    check(`L08b ${tag} mode actif : d’abord de mémoire, avant de voir le cours`, /D’abord, de mémoire/.test(await eyebrow()) && !/divise l’effort/.test(await page.textContent('.learn-stage')));
    await page.fill('.learn-stage textarea', 'Elle change la direction de la force.'); await click('.learn-stage form .btn');
    check(`L08c ${tag} le rappel libre donne une estimation par mots-clés, pas une note`, /1 idée clé sur 2/.test(await page.textContent('.learn-fb')) && /pas une note/.test(await page.textContent('.learn-fb')));
    await click('[data-a="next"]');
    check(`L08d ${tag} puis le cours`, /Le cours/.test(await eyebrow()) && /divise l’effort/.test(await page.textContent('.learn-stage')));
    await click('[data-a="next"]');
    check(`L08e ${tag} puis une question « pourquoi » tirée du texte`, /Pourquoi une poulie fixe change la direction de la force/.test(await page.textContent('.learn-q')));
    await page.fill('.learn-stage input', 'parce que la corde passe sur une roue'); await click('.learn-stage form .btn');
    check(`L08f ${tag} une réponse construite vérifiée sans IA`, /Juste/.test(await page.textContent('.learn-fb')));
    let g2 = 0; while (g2++ < 8 && !(await page.$('.learn-sum'))) { if (await page.$('[data-a="next"]')) await click('[data-a="next"]'); else if (await page.$('.learn-stage input')) { await page.fill('.learn-stage input', 'je ne sais pas'); await click('.learn-stage form .btn'); } else break; }
    const pl = await page.evaluate(() => JSON.parse(localStorage.getItem('arbor:v1')).subjects[0].root.children[1]);
    check(`L08g ${tag} bilan : réponses enregistrées comme preuves, et premier rappel prévu le jour même`, !!(pl.ev && pl.ev.ok >= 1) && pl.rappelJour > Date.now() && pl.rappelJour - Date.now() < 3600000 && !!pl.bkt, JSON.stringify({ ev: pl.ev, r: pl.rappelJour }));
    // Fiche non validée (brouillon) : refusée
    await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('arbor:v1')); s.subjects[0].root.children[0].fiche.meta.statut = 'brouillon'; localStorage.setItem('arbor:v1', JSON.stringify(s)); });
    await page.goto(URL0 + '#/'); await page.reload(); await page.goto(URL0 + '#/apprendre/subjlearn01/nlevier0001'); await page.waitForTimeout(600);
    check(`L09 ${tag} fiche en brouillon : jamais servie`, !(await page.$('.learn-stage')));
    if (w > 1000) {
      // 9 décembre 2026 (docs/arbor-web-relie-au-site.md) : dans le navigateur, la barre est la pastille du site, en haut ;
      // la barre latérale en verre reste celle de l'application installée.
      const box = await page.evaluate(() => { const t = document.querySelector('.topbar').getBoundingClientRect(); return { w: t.width, h: t.height, top: t.top }; });
      check(`L10 ${tag} Arbor Web sur ordinateur : la barre latérale V2, flottante, sur toute la hauteur (la pastille d’avant : tests/web-site-shell.js)`, box.w === 276 && box.h >= 860 && box.top === 12, JSON.stringify(box));
    }
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`L11 ${tag} aucun défilement horizontal`, over <= 0, String(over));
    check(`L12 ${tag} aucune erreur JavaScript`, !errors.length, errors.join(' | '));
    await ctx.close();
  }
  // Arbor 3 · mesure intégrée : sonde de rétention à J+7, hors révisions et hors estimation
  {
    const st = etat(LEVIER); const poulie = st.subjects[0].root.children[1];
    poulie.mesure = { t0: Date.now() - 8 * 864e5 }; poulie.srs = { s: 5, d: 5, last: Date.now() - 8 * 864e5, due: Date.now() + 864e5, reps: 1, lapses: 0 };
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    await ctx.addInitScript((d) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', 1); localStorage.clear(); localStorage.setItem('arbor:v1', d); localStorage.setItem('arbor:onboarded', '1'); } }, JSON.stringify(st));
    const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(URL0 + '#/progression'); await page.waitForTimeout(700);
    check('M01 Progression : une vérification de mémoire due est annoncée (J+7)', /1 vérification de mémoire à faire/.test(await page.textContent('.mesure-link')));
    await page.click('.mesure-link'); await page.waitForTimeout(400);
    check('M02 la sonde demande un rappel sans aide, 7 jours après', /7 jours après l’avoir apprise/.test(await page.textContent('.learn-stage')) && /Sans regarder/.test(await page.textContent('.learn-q')));
    await page.fill('#sdForm textarea', 'La poulie fixe change la direction de la force.'); await page.click('#sdForm .btn'); await page.waitForTimeout(300);
    check('M03 résultat : idées clés retrouvées, et il est dit que la mesure ne change ni les révisions ni la progression', /1 idée clé sur 2/.test(await page.textContent('#sdOut')) && /ne change ni tes révisions/.test(await page.textContent('#sdOut')));
    const pl = await page.evaluate(() => JSON.parse(localStorage.getItem('arbor:v1')).subjects[0].root.children[1]);
    check('M04 la sonde est enregistrée sur la notion, sans toucher à FSRS ni à l’estimation', pl.mesure.j7 && pl.mesure.j7.retenue && pl.srs.reps === 1 && !pl.bkt, JSON.stringify(pl.mesure));
    await page.click('#sdNext'); await page.waitForTimeout(300);
    check('M05 plus de sonde due : les résultats locaux, et « reste sur cet appareil »', /Retenues à 7 jours/.test(await page.textContent('#app')) && /100 % \(1\)/.test(await page.textContent('#app')) && /restent sur cet appareil/.test(await page.textContent('#app')));
    // interrupteur allumé : condition A → lecture seule, sans mode actif (l'ancienne méthode, pour comparer)
    await page.evaluate(() => localStorage.setItem('arbor:flags', JSON.stringify({ mesure_ab: true })));
    const condA = await page.evaluate(() => { for (let i = 0; i < 50; i++) { if (Mesure.condition(`x${i}`) === 'A') return `x${i}`; } return null; });
    await page.evaluate((id) => { const s = JSON.parse(localStorage.getItem('arbor:v1')); s.subjects[0].root.children[1].id = id; delete s.subjects[0].root.children[1].mesure; localStorage.setItem('arbor:v1', JSON.stringify(s)); }, condA);
    await page.goto(URL0 + '#/'); await page.reload(); await page.goto(URL0 + `#/apprendre/subjlearn01/${condA}`); await page.waitForTimeout(600);
    const m = await page.evaluate((id) => JSON.parse(localStorage.getItem('arbor:v1')).subjects[0].root.children[1].mesure, condA);
    check('M06 mesure A/B allumée, condition A : lecture seule (pas de mode actif), la condition est enregistrée, jamais affichée', !(await page.$('[data-actif="go"]')) && m && m.cond === 'A' && !/condition|A\/B/i.test(await page.textContent('#app')), JSON.stringify(m));
    check('M07 aucune erreur JavaScript', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  await browser.close(); server.close();
  console.log(failed ? `\n${failed} test(s) en échec` : '\nTous les tests passent');
  process.exit(failed ? 1 : 0);
})();
