/* Site v3 : pages Tarifs, Télécharger, Mobile et Documentation (site/site-v3.css, site/site-v3.js).
   Chaque interaction est jouée pour de vrai : bascule mois/année, calculateur, clavier d'essai, fenêtre et téléphone
   à faire pivoter, écrans en arc, choix du téléphone, recherche dans la documentation. Plus : mouvement réduit,
   aucune boucle décorative, aucune erreur JavaScript, aucun débordement.
   Lancer depuis la racine du dépôt :  node tests/site-v3.js   (Playwright requis). */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((q, r) => {
  const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': T[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});
let failed = 0;
const check = (n, ok, x = '') => { console.log(`${ok ? '✓' : '✗'} ${n}${x ? ' : ' + x : ''}`); if (!ok) failed++; };
(async () => {
  await new Promise((r) => server.listen(0, r));
  const B = `http://localhost:${server.address().port}/site/`;
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.route(/unpkg|fontshare|fonts\.(googleapis|gstatic)|api\.github\.com/, (r) => r.fulfill({ status: 404, body: '' }));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));

  // Tarifs
  await p.goto(B + 'tarifs.html'); await p.waitForTimeout(400);
  const plus = () => p.textContent('.price:nth-child(2) .price-tag');
  check('V01 tarifs : au mois par défaut, Learning Plus à 6,99 €', /6,99 €/.test(await plus()));
  await p.click('[data-period="y"]'); await p.waitForTimeout(100);
  check('V02 tarifs : à l’année, Learning Plus à 59 € et 4,92 € par mois ; Business à 84 € par an', /59 €/.test(await plus()) && /4,92 €/.test(await plus()) && /84 €/.test(await p.textContent('.featured-price .price-tag')));
  check('V03 tarifs : la bascule dit son état (aria-pressed)', (await p.getAttribute('[data-period="y"]', 'aria-pressed')) === 'true' && (await p.getAttribute('[data-period="m"]', 'aria-pressed')) === 'false');
  await p.fill('#calcN', '25'); await p.dispatchEvent('#calcN', 'input');
  const o1 = await p.textContent('#calcOut'), on1 = await p.$$eval('#calcCrowd i.on', (x) => x.length);
  check('V04 calculateur : 25 personnes = 175 € HT par mois, 2 100 € par an, 25 points allumés', /175 €/.test(o1) && /2\s100 €/.test(o1) && on1 === 25, `${o1} / ${on1}`);
  await p.fill('#calcN', '230'); await p.dispatchEvent('#calcN', 'input');
  check('V05 calculateur : au-delà de 200, offre Entreprise sur devis (aucun prix inventé)', /Sur devis/.test(await p.textContent('#calcOut')) && !/€/.test(await p.textContent('#calcOut')));
  const anim = await p.evaluate(() => getComputedStyle(document.body, '::before').animationName);
  check('V06 aucune boucle décorative : l’aurore du fond ne tourne plus', anim === 'none', anim);

  // Télécharger
  await p.goto(B + 'telecharger.html'); await p.waitForTimeout(400);
  await p.click('#kb [data-k="6"]');
  check('V07 clavier d’essai : la touche 6 ouvre « Ma connaissance »', /Ma connaissance/.test(await p.textContent('.v3s-screen')));
  await p.focus('#kb'); await p.keyboard.press('2');
  check('V08 clavier d’essai : taper 2 au clavier ouvre « Explorer »', /Explorer/.test(await p.textContent('.v3s-screen')) && (await p.getAttribute('#kb [data-k="2"]', 'aria-pressed')) === 'true');
  const ry = () => p.$eval('.v3s-win-in', (e) => e.style.getPropertyValue('--ry'));
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(100);
  const r0 = await ry(); const box = await p.$eval('.v3s-win', (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await p.mouse.move(box[0], box[1]); await p.mouse.down(); await p.mouse.move(box[0] + 120, box[1], { steps: 6 });
  const r1 = await ry(); await p.mouse.up();
  check('V09 fenêtre : on la fait pivoter en la glissant', r0 !== r1 && parseFloat(r1) > parseFloat(r0), `${r0} -> ${r1}`);
  check('V10 les installateurs restent intacts (cartes Windows et macOS, état de version)', (await p.$$('#dl [data-os]')).length === 2 && !!(await p.getAttribute('#dl', 'data-state')));

  // Mobile
  await p.goto(B + 'mobile.html'); await p.waitForTimeout(400);
  const act = () => p.$eval('#arc', (a) => [...a.querySelectorAll('.v3s-slide')].findIndex((s) => s.classList.contains('on')));
  const a0 = await act(); await p.click('.v3s-arc-b[data-d="1"]'); const a1 = await act();
  check('V11 écrans en arc : le bouton suivant avance d’un écran', a1 === a0 + 1, `${a0} -> ${a1}`);
  await p.focus('#arc'); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft');
  check('V12 écrans en arc : flèches du clavier', (await act()) === a1 - 2);
  const arc = await p.$eval('#arc', (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  const a2 = await act(); await p.mouse.move(arc[0], arc[1]); await p.mouse.down(); await p.mouse.move(arc[0] - 220, arc[1], { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(50);
  check('V13 écrans en arc : glisser vers la gauche montre l’écran suivant', (await act()) > a2, `${a2} -> ${await act()}`);
  check('V14 écrans en arc : seul l’écran actif est exposé aux lecteurs d’écran', (await p.$$eval('#arc .v3s-slide[aria-hidden="false"]', (x) => x.length)) === 1);
  const s0 = await p.$eval('.v3s-spin-in', (e) => e.style.getPropertyValue('--ry'));
  await p.focus('.v3s-spin'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight');
  check('V15 téléphone : tourne au clavier (flèches), on peut voir son dos', parseFloat(await p.$eval('.v3s-spin-in', (e) => e.style.getPropertyValue('--ry'))) - parseFloat(s0) === 60);
  await p.click('[data-os-tab="android"]');
  check('V16 choix du téléphone : Android montre ses étapes, iPhone masqué', await p.isVisible('[data-os-pane="android"]') && !(await p.isVisible('[data-os-pane="ios"]')));

  // Documentation
  await p.goto(B + 'docs/reviser.html'); await p.waitForTimeout(300);
  await p.keyboard.press('/');
  check('V17 documentation : « / » place le curseur dans la recherche', await p.evaluate(() => document.activeElement && document.activeElement.id === 'docFind'));
  await p.keyboard.type('donnees');
  const hits = await p.$$eval('#docFindList [role="option"] a', (as) => as.map((a) => a.getAttribute('href')));
  check('V18 documentation : la recherche ignore les accents et trouve la page', hits.includes('donnees.html'), hits.join(','));
  await p.keyboard.press('Enter'); await p.waitForURL(/donnees\.html/);
  check('V19 documentation : Entrée ouvre la page trouvée', /donnees\.html$/.test(p.url()));
  check('V20 aucune erreur JavaScript', !errs.length, errs.join(' | '));
  await ctx.close();

  // Téléphone et mouvement réduit
  for (const rm of ['no-preference', 'reduce']) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: rm });
    await c.route(/unpkg|fontshare|fonts\.(googleapis|gstatic)|api\.github\.com/, (r) => r.fulfill({ status: 404, body: '' }));
    const q = await c.newPage(); const over = [];
    for (const pg of ['tarifs', 'telecharger', 'mobile', 'docs/index']) { await q.goto(B + pg + '.html'); await q.waitForTimeout(300); const o = await q.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 1) over.push(`${pg} +${o}`); }
    check(`V21 390 px (${rm}) : aucun débordement horizontal`, !over.length, over.join(' '));
    if (rm === 'reduce') {
      await q.goto(B + 'tarifs.html'); await q.waitForTimeout(200);
      const tr = await q.$eval('.v3s-thumb', (e) => getComputedStyle(e).transitionDuration);
      check('V22 mouvement réduit : la pastille se pose sans glisser', /^0s/.test(tr), tr);
    }
    await c.close();
  }
  await b.close(); server.close();
  console.log(failed ? `\n${failed} échec(s)` : '\nTous les tests passent');
  process.exit(failed ? 1 : 0);
})();
