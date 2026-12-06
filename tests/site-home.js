/* Accueil du site, directions v2 (site/home.css, site/home.js, site/seed3d.js).
   - Aucune largeur qui déborde, du téléphone au grand écran ; le hero tient sans zoom (texte lisible).
   - La graine : le texte change avec le défilement, les légendes apparaissent vers la fin.
   - Aucun lien vide (href="#") dans les nouvelles sections.
   - Mouvement réduit : la pousse du hero est déjà sortie.
   Lancer depuis la racine du dépôt :  node tests/site-home.js   (Playwright requis). */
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
  const URL0 = `http://localhost:${server.address().port}/site/index.html`;
  const b = await chromium.launch();
  for (const [w, h] of [[390, 844], [768, 1024], [1366, 768], [1920, 1080]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } }); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(URL0); await p.waitForTimeout(800);
    const m = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, fs: parseFloat(getComputedStyle(document.querySelector('.h2-copy h1')).fontSize),
      lead: parseFloat(getComputedStyle(document.querySelector('.h2-lead')).fontSize), zoom: getComputedStyle(document.body).zoom }));
    check(`${w} px : pas de débordement horizontal`, m.sw <= w, `${m.sw}`);
    check(`${w} px : titre et texte lisibles (titre ≥ 40 px, texte ≥ 16 px)`, m.fs >= 40 && m.lead >= 16, `${m.fs} / ${m.lead}`);
    // la graine : début, milieu, fin
    const at = async (k) => { await p.evaluate((k) => { const s = document.getElementById('graine'); scrollTo(0, s.offsetTop + k * (s.offsetHeight - innerHeight)); }, k); await p.waitForTimeout(450);
      return p.evaluate(() => ({ i: [...document.querySelectorAll('.h2-step')].findIndex((s) => s.classList.contains('on')), caps: document.querySelector('.h2-caps').classList.contains('on') })); };
    const a = await at(0.1), c = await at(0.95);
    check(`${w} px : la graine suit le défilement (étape 1 puis 3, légendes à la fin)`, a.i === 0 && !a.caps && c.i === 2 && c.caps, JSON.stringify([a, c]));
    check(`${w} px : aucune erreur JS`, !errs.length, errs.join(' | '));
    await ctx.close();
  }
  {
    const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } }); const p = await ctx.newPage(); await p.goto(URL0);
    const empty = await p.evaluate(() => [...document.querySelectorAll('[class^="h2-"] a, [class^="v3-"] a')].filter((a) => !a.getAttribute('href') || a.getAttribute('href') === '#').length);
    check('Nouvelles sections : aucun lien vide', empty === 0, `${empty}`);
    await ctx.close();
  }
  {
    const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' }); const p = await ctx.newPage(); await p.goto(URL0); await p.waitForTimeout(300);
    await p.waitForTimeout(2500);
    const g = await p.evaluate(() => document.querySelector('.v3-tree').dataset.grown);
    check('Mouvement réduit : l’arbre du hero est déjà grand, sans pousse animée', g === '1', String(g));
    await ctx.close();
  }
  // v3 : on manipule l'accueil, pas seulement on le fait défiler
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(URL0); await p.waitForTimeout(3500);
    // l'arbre se fait tourner à la main
    const tr = await p.locator('.v3-tree').boundingBox();
    const before = await p.locator('.v3-tree canvas').screenshot();
    await p.mouse.move(tr.x + tr.width * 0.3, tr.y + tr.height * 0.5); await p.mouse.down();
    await p.mouse.move(tr.x + tr.width * 0.75, tr.y + tr.height * 0.5, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(900);
    const after = await p.locator('.v3-tree canvas').screenshot();
    check('V1 l’arbre du hero tourne quand on le glisse', !before.equals(after) && await p.evaluate(() => document.querySelector('.v3-tree').classList.contains('used')));
    // une suggestion s'écrit dans l'invite ; valider ouvre l'app sur Explorer avec ce sujet
    await p.click('.v3-chips [data-q="Les fractions"]'); await p.waitForFunction(() => document.getElementById('v3Q').value === 'Les fractions', null, { timeout: 4000 }).catch(() => {});
    check('V2 une suggestion s’écrit dans l’invite', await p.inputValue('#v3Q') === 'Les fractions');
    const nav = p.waitForURL(/index\.html#\/explorer\//, { timeout: 5000 }).then(() => p.url()).catch(() => '');
    await p.click('.v3-go'); const u = await nav;
    check('V3 l’invite ouvre Arbor Web sur Explorer avec la question', /#\/explorer\/Les%20fractions$/.test(u), u);
    await p.goto(URL0 + '#essai'); await p.waitForTimeout(1200);
    // carte : clic = retourner ; glisser à droite = je savais
    await p.locator('#essai').scrollIntoViewIfNeeded();
    const top = p.locator('.v3-card.top'); await top.click(); await p.waitForTimeout(300);
    check('V4 cliquer la carte la retourne (réponse visible)', await top.evaluate((c) => c.classList.contains('open')));
    const cb = await top.boundingBox();
    await p.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2); await p.mouse.down(); await p.mouse.move(cb.x + cb.width / 2 + 220, cb.y + cb.height / 2, { steps: 10 }); await p.mouse.up(); await p.waitForTimeout(500);
    check('V5 glisser la carte à droite passe à la suivante', /subduction/.test(await p.locator('.v3-card.top .v3-q').textContent()));
    await p.click('.v3-no'); await p.waitForTimeout(450); await p.click('.v3-yes'); await p.waitForTimeout(450);
    check('V6 fin du paquet : bilan juste (2 sues, 1 à revoir)', await p.locator('.v3-done').isVisible() && /2 sues, 1 à revoir/.test(await p.locator('.v3-done b').textContent()));
    // états : une carte se retourne
    await p.locator('.v3-fc').first().click();
    check('V7 une carte d’état se retourne (bouton à état)', await p.getAttribute('.v3-fc >> nth=0', 'aria-pressed') === 'true');
    check('V8 aucune erreur JS', !errs.length, errs.join(' | '));
    await ctx.close();
  }
  await b.close(); server.close();
  console.log(failed ? `\n${failed} échec(s)` : '\nTous les tests passent'); process.exit(failed ? 1 : 0);
})();
